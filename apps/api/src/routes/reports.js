import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../db.js';

const router = Router();

const summarySchema = z.object({
  statementIds: z.array(z.string().uuid()).optional(),
  debtorIds: z.array(z.string().uuid()).optional()
});

router.post('/summary', async (req, res) => {
  const parsed = summarySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const statementFilter = (parsed.data.statementIds || []).filter(Boolean);
  const debtorFilter = (parsed.data.debtorIds || []).filter(Boolean);

  const { data: debtors, error: debtorError } = await supabase
    .from('debtors')
    .select('id, name');

  if (debtorError) {
    return res.status(500).json({ error: debtorError.message });
  }

  let assignmentsQuery = supabase.from('assignments').select('id, transaction_id, debtor_id, amount');
  if (debtorFilter.length > 0) {
    assignmentsQuery = assignmentsQuery.in('debtor_id', debtorFilter);
  }

  const { data: assignments, error: assignmentError } = await assignmentsQuery;
  if (assignmentError) {
    return res.status(500).json({ error: assignmentError.message });
  }

  let manualQuery = supabase
    .from('manual_transactions')
    .select('id, statement_id, debtor_id, txn_date, description, amount');
  if (debtorFilter.length > 0) {
    manualQuery = manualQuery.in('debtor_id', debtorFilter);
  }
  if (statementFilter.length > 0) {
    manualQuery = manualQuery.in('statement_id', statementFilter);
  }
  const { data: manualEntries, error: manualError } = await manualQuery;
  if (manualError) {
    return res.status(500).json({ error: manualError.message });
  }

  const assignmentTransactionIds = Array.from(
    new Set(assignments.map((assignment) => assignment.transaction_id))
  );

  if (assignmentTransactionIds.length === 0 && manualEntries.length === 0) {
    const selectedDebtorsList =
      debtorFilter.length > 0
        ? debtors.filter((debtor) => debtorFilter.includes(debtor.id))
        : debtors;

    const debtorsSummary = selectedDebtorsList.map((debtor) => ({
      debtorId: debtor.id,
      name: debtor.name,
      totalAssigned: 0,
      transactions: []
    }));

    return res.json({
      debtors: debtorsSummary,
      totals: {
        totalAssigned: 0
      },
      meta: {
        statementCount: statementFilter.length,
        debtorCount: selectedDebtorsList.length,
        assignmentCount: 0,
        manualCount: 0,
        transactionCount: 0
      }
    });
  }

  let transactions = [];
  if (assignmentTransactionIds.length > 0) {
    const { data: txnRows, error: txnError } = await supabase
      .from('transactions')
      .select('id, statement_id, txn_date, description, amount')
      .in('id', assignmentTransactionIds)
      .order('txn_date', { ascending: true });

    if (txnError) {
      return res.status(500).json({ error: txnError.message });
    }

    transactions = txnRows;
  }

  const statementFilterSet = statementFilter.length > 0 ? new Set(statementFilter) : null;
  const filteredTransactions = statementFilterSet
    ? transactions.filter((txn) => statementFilterSet.has(txn.statement_id))
    : transactions;

  const allowedTransactionIds = new Set(filteredTransactions.map((txn) => txn.id));
  const filteredAssignments = statementFilterSet
    ? assignments.filter((assignment) => allowedTransactionIds.has(assignment.transaction_id))
    : assignments;

  const debtorMap = new Map(debtors.map((debtor) => [debtor.id, debtor]));
  const selectedDebtors = debtorFilter.length > 0 ? new Set(debtorFilter) : null;
  const transactionMap = new Map(filteredTransactions.map((txn) => [txn.id, txn]));

  const debtorSummaries = new Map();
  let totalAssigned = 0;
  let assignmentCount = 0;

  filteredAssignments.forEach((assignment) => {
    if (selectedDebtors && !selectedDebtors.has(assignment.debtor_id)) {
      return;
    }

    const debtor = debtorMap.get(assignment.debtor_id);
    const txn = transactionMap.get(assignment.transaction_id);
    if (!debtor || !txn) {
      return;
    }

    const entry =
      debtorSummaries.get(debtor.id) || {
        debtorId: debtor.id,
        name: debtor.name,
        totalAssigned: 0,
        transactions: []
      };

    const amount = Number(assignment.amount || 0);
    entry.totalAssigned += amount;
    entry.transactions.push({
      entryId: assignment.id,
      source: 'statement',
      assignmentId: assignment.id,
      transactionId: txn.id,
      txn_date: txn.txn_date,
      description: txn.description,
      amount
    });

    debtorSummaries.set(debtor.id, entry);
    totalAssigned += amount;
    assignmentCount += 1;
  });

  manualEntries.forEach((entry) => {
    if (selectedDebtors && !selectedDebtors.has(entry.debtor_id)) {
      return;
    }

    const debtor = debtorMap.get(entry.debtor_id);
    if (!debtor) {
      return;
    }

    const summary =
      debtorSummaries.get(debtor.id) || {
        debtorId: debtor.id,
        name: debtor.name,
        totalAssigned: 0,
        transactions: []
      };

    const amount = Number(entry.amount || 0);
    summary.totalAssigned += amount;
    summary.transactions.push({
      entryId: entry.id,
      source: 'manual',
      txn_date: entry.txn_date,
      description: entry.description,
      amount
    });

    debtorSummaries.set(debtor.id, summary);
    totalAssigned += amount;
  });

  const selectedDebtorsList =
    selectedDebtors?.size > 0
      ? debtors.filter((debtor) => selectedDebtors.has(debtor.id))
      : debtors;

  selectedDebtorsList.forEach((debtor) => {
    if (debtorSummaries.has(debtor.id)) return;
    debtorSummaries.set(debtor.id, {
      debtorId: debtor.id,
      name: debtor.name,
      totalAssigned: 0,
      transactions: []
    });
  });

  const debtorsSummary = Array.from(debtorSummaries.values())
    .map((entry) => ({
      ...entry,
      totalAssigned: Number(entry.totalAssigned.toFixed(2)),
      transactions: entry.transactions.sort((a, b) =>
        String(a.txn_date).localeCompare(String(b.txn_date))
      )
    }))
    .sort((a, b) => b.totalAssigned - a.totalAssigned);

  return res.json({
    debtors: debtorsSummary,
    totals: {
      totalAssigned: Number(totalAssigned.toFixed(2))
    },
    meta: {
      statementCount: statementFilterSet ? statementFilter.length : new Set(filteredTransactions.map((txn) => txn.statement_id)).size,
      debtorCount: selectedDebtorsList.length,
      assignmentCount,
      manualCount: manualEntries.length,
      transactionCount: filteredTransactions.length
    }
  });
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
