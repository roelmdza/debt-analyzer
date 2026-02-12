import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { supabase } from '../db.js';
import { extractStatement } from '../services/extraction.js';
import { normalizeTransactionCategory } from '../services/transaction-categories.js';
import { parseDate } from '../utils/dates.js';

const router = Router();

const uploadDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir });

function resolveCategory(txn = {}) {
  return (
    normalizeTransactionCategory({
      rawCategory: txn.category,
      description: txn.description,
      merchant: txn.merchant,
      amount: txn.amount
    }) || 'Otros'
  );
}

router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('statements')
    .select('*')
    .order('statement_date', { ascending: false });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ statements: data });
});

router.post('/', async (req, res) => {
  return res.status(405).json({ error: 'Use /statements/upload with a PDF file' });
});

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Missing PDF file' });
    }

    const mode = process.env.EXTRACTION_MODE || 'gemini';
    const { statement, transactions } = await extractStatement({
      filePath: req.file.path,
      mode,
      geminiApiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL
    });

    const { data: created, error: createError } = await supabase
      .from('statements')
      .insert({
        period_start: parseDate(statement?.periodStart) || null,
        period_end: parseDate(statement?.periodEnd) || null,
        statement_date: parseDate(statement?.statementDate) || null,
        card_name: statement?.cardName || null,
        balance: statement?.balance ?? null,
        credit_limit: statement?.creditLimit ?? null,
        currency: statement?.currency || 'USD'
      })
      .select('*')
      .single();

    if (createError) {
      return res.status(500).json({ error: createError.message });
    }

    const mapped = (transactions || []).map((txn) => ({
      statement_id: created.id,
      txn_date: parseDate(txn.date),
      description: txn.description,
      amount: txn.amount,
      currency: txn.currency || statement?.currency || 'USD',
      merchant: txn.merchant || null,
      category: resolveCategory(txn)
    }));

    let inserted = [];
    if (mapped.length > 0) {
      const { data: insertedRows, error: insertError } = await supabase
        .from('transactions')
        .insert(mapped)
        .select('*');

      if (insertError) {
        return res.status(500).json({ error: insertError.message });
      }

      inserted = insertedRows;
    }

    const normalizedInserted = (inserted || []).map((txn) => ({
      ...txn,
      category: resolveCategory(txn)
    }));

    return res.status(201).json({ statement: created, transactions: normalizedInserted });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('statements')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (error) {
    return res.status(404).json({ error: error.message });
  }

  return res.json({ statement: data });
});

router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('statements').delete().eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(204).send();
});

router.post('/:id/extract', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Missing PDF file' });
    }

    const mode = process.env.EXTRACTION_MODE || 'gemini';
    const { statement, transactions } = await extractStatement({
      filePath: req.file?.path,
      mode,
      geminiApiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL
    });

    if (statement) {
      const updates = {
        period_start: statement.periodStart || null,
        period_end: statement.periodEnd || null,
        statement_date: statement.statementDate || null,
        card_name: statement.cardName || null,
        balance: statement.balance ?? null,
        credit_limit: statement.creditLimit ?? null,
        currency: statement.currency || 'USD'
      };

      const { error: updateError } = await supabase
        .from('statements')
        .update(updates)
        .eq('id', req.params.id);

      if (updateError) {
        return res.status(500).json({ error: updateError.message });
      }
    }

    await supabase
      .from('transactions')
      .delete()
      .eq('statement_id', req.params.id);

    const mapped = (transactions || []).map((txn) => ({
      statement_id: req.params.id,
      txn_date: txn.date,
      description: txn.description,
      amount: txn.amount,
      currency: txn.currency || statement?.currency || 'USD',
      merchant: txn.merchant || null,
      category: resolveCategory(txn)
    }));

    let inserted = [];
    if (mapped.length > 0) {
      const { data: insertedRows, error: insertError } = await supabase
        .from('transactions')
        .insert(mapped)
        .select('*');

      if (insertError) {
        return res.status(500).json({ error: insertError.message });
      }

      inserted = insertedRows;
    }

    const normalizedInserted = (inserted || []).map((txn) => ({
      ...txn,
      category: resolveCategory(txn)
    }));

    return res.json({ statement, transactions: normalizedInserted });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.get('/:id/transactions', async (req, res) => {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, assignments(*)')
    .eq('statement_id', req.params.id)
    .order('txn_date', { ascending: true });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const normalizedTransactions = (data || []).map((txn) => ({
    ...txn,
    category: resolveCategory(txn)
  }));

  return res.json({ transactions: normalizedTransactions });
});

export default router;
