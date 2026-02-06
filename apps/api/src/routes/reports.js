import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../db.js';
import {
  generateDebtorSummaryReport,
  generateExpensesByCategoryReport,
  generateReport,
  reportRequestSchema,
  summaryFiltersSchema
} from '../services/reports.js';

const router = Router();

const categoryFiltersSchema = z.object({
  statementIds: z.array(z.string().uuid()).optional()
});

function sendReportError(res, error) {
  return res.status(500).json({ error: error?.message || 'Failed to generate report' });
}

router.post('/', async (req, res) => {
  const parsed = reportRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  try {
    const report = await generateReport(parsed.data);
    return res.json(report);
  } catch (error) {
    return sendReportError(res, error);
  }
});

router.post('/summary', async (req, res) => {
  const parsed = summaryFiltersSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  try {
    const report = await generateDebtorSummaryReport(parsed.data);
    return res.json(report);
  } catch (error) {
    return sendReportError(res, error);
  }
});

router.post('/categories', async (req, res) => {
  const parsed = categoryFiltersSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  try {
    const report = await generateExpensesByCategoryReport(parsed.data);
    return res.json(report);
  } catch (error) {
    return sendReportError(res, error);
  }
});

router.get('/statement/:id', async (req, res) => {
  const statementId = req.params.id;

  const { data: transactions, error: txnError } = await supabase
    .from('transactions')
    .select('id, amount')
    .eq('statement_id', statementId);

  if (txnError) {
    return res.status(500).json({ error: txnError.message });
  }

  const transactionIds = transactions.map((txn) => txn.id);
  const { data: assignments, error: assignmentError } = await supabase
    .from('assignments')
    .select('id, transaction_id, debtor_id, amount')
    .in('transaction_id', transactionIds.length ? transactionIds : ['00000000-0000-0000-0000-000000000000']);

  if (assignmentError) {
    return res.status(500).json({ error: assignmentError.message });
  }

  const { data: debtors, error: debtorError } = await supabase
    .from('debtors')
    .select('id, name');

  if (debtorError) {
    return res.status(500).json({ error: debtorError.message });
  }

  const debtorMap = new Map(debtors.map((debtor) => [debtor.id, debtor.name]));
  const totals = {};

  assignments.forEach((assignment) => {
    const name = debtorMap.get(assignment.debtor_id) || 'Sin nombre';
    totals[name] = (totals[name] || 0) + Number(assignment.amount || 0);
  });

  const assignedSum = assignments.reduce((sum, assignment) => sum + Number(assignment.amount || 0), 0);
  const statementTotal = transactions.reduce((sum, txn) => sum + Number(txn.amount || 0), 0);
  const unassigned = Number((statementTotal - assignedSum).toFixed(2));

  const summary = Object.entries(totals)
    .map(([name, amount]) => ({ name, amount: Number(amount.toFixed(2)) }))
    .sort((a, b) => b.amount - a.amount);

  return res.json({
    statementId,
    totals: summary,
    unassigned,
    statementTotal: Number(statementTotal.toFixed(2))
  });
});

router.get('/debtor/:id', async (req, res) => {
  const debtorId = req.params.id;

  const { data: assignments, error } = await supabase
    .from('assignments')
    .select('amount')
    .eq('debtor_id', debtorId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const total = assignments.reduce((sum, assignment) => sum + Number(assignment.amount || 0), 0);
  return res.json({ debtorId, total: Number(total.toFixed(2)) });
});

export default router;
