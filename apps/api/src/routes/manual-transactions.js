import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../db.js';
import { parseDate } from '../utils/dates.js';

const router = Router();

const manualSchema = z.object({
  statementId: z.string().uuid(),
  debtorId: z.string().uuid(),
  description: z.string().min(1),
  amount: z.number(),
  txnDate: z.string().optional()
});

router.get('/', async (req, res) => {
  const statementId = req.query.statementId;
  if (!statementId) {
    return res.status(400).json({ error: 'Missing statementId' });
  }

  const { data, error } = await supabase
    .from('manual_transactions')
    .select('*')
    .eq('statement_id', statementId)
    .order('txn_date', { ascending: false });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ manualTransactions: data || [] });
});

router.post('/', async (req, res) => {
  const parsed = manualSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const { statementId, debtorId, description, amount, txnDate } = parsed.data;
  const payload = {
    statement_id: statementId,
    debtor_id: debtorId,
    description,
    amount
  };
  if (txnDate) {
    payload.txn_date = parseDate(txnDate);
  }
  const { data, error } = await supabase
    .from('manual_transactions')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(201).json({ manualTransaction: data });
});

router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('manual_transactions').delete().eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(204).send();
});

export default router;
