import { z } from 'zod';
import { supabase } from '../db.js';
import { normalizeTransactionCategory } from './transaction-categories.js';

export const REPORT_TYPES = {
  DEBTOR_SUMMARY: 'debtor-summary',
  EXPENSES_BY_CATEGORY: 'expenses-by-category'
};

const filtersSchema = z
  .object({
    statementIds: z.array(z.string().uuid()).optional(),
    debtorIds: z.array(z.string().uuid()).optional()
  })
  .default({});

export const summaryFiltersSchema = filtersSchema;
export const reportRequestSchema = z.object({
  type: z.nativeEnum(REPORT_TYPES),
  filters: filtersSchema.optional()
});

function normalizeIdList(ids = []) {
  return Array.from(new Set((ids || []).filter(Boolean)));
}

function normalizeFilters(raw = {}) {
  return {
    statementIds: normalizeIdList(raw.statementIds),
    debtorIds: normalizeIdList(raw.debtorIds)
  };
}

async function fetchDebtors() {
  const { data, error } = await supabase.from('debtors').select('id, name');
  if (error) throw error;
  return data || [];
}

async function fetchAssignments(debtorFilter) {
  let query = supabase.from('assignments').select('id, transaction_id, debtor_id, amount');
  if (debtorFilter.length > 0) {
    query = query.in('debtor_id', debtorFilter);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function fetchManualTransactions(statementFilter, debtorFilter) {
  let query = supabase
    .from('manual_transactions')
    .select('id, statement_id, debtor_id, txn_date, description, amount');

  if (debtorFilter.length > 0) {
    query = query.in('debtor_id', debtorFilter);
  }
  if (statementFilter.length > 0) {
    query = query.in('statement_id', statementFilter);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function fetchTransactionsByIds(transactionIds) {
  if (transactionIds.length === 0) return [];

  const { data, error } = await supabase
    .from('transactions')
    .select('id, statement_id, txn_date, description, amount')
    .in('id', transactionIds)
    .order('txn_date', { ascending: true });

  if (error) throw error;
  return data || [];
}

async function fetchStatementTransactions(statementFilter) {
  let query = supabase
    .from('transactions')
    .select('id, statement_id, txn_date, description, amount, merchant, category')
    .order('txn_date', { ascending: true });

  if (statementFilter.length > 0) {
    query = query.in('statement_id', statementFilter);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

function toFixedNumber(value) {
  return Number(Number(value || 0).toFixed(2));
}

export async function generateDebtorSummaryReport(filters = {}) {
  const normalizedFilters = normalizeFilters(filters);
  const statementFilter = normalizedFilters.statementIds;
  const debtorFilter = normalizedFilters.debtorIds;

  const [debtors, assignments, manualEntries] = await Promise.all([
    fetchDebtors(),
    fetchAssignments(debtorFilter),
    fetchManualTransactions(statementFilter, debtorFilter)
  ]);

  const assignmentTransactionIds = normalizeIdList(
    assignments.map((assignment) => assignment.transaction_id)
  );

  const transactions = await fetchTransactionsByIds(assignmentTransactionIds);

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

  const selectedDebtorsList =
    selectedDebtors?.size > 0
      ? debtors.filter((debtor) => selectedDebtors.has(debtor.id))
      : debtors;

  const debtorSummaries = new Map(
    selectedDebtorsList.map((debtor) => [
      debtor.id,
      {
        debtorId: debtor.id,
        name: debtor.name,
        totalAssigned: 0,
        transactions: []
      }
    ])
  );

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
      amount: toFixedNumber(amount)
    });

    debtorSummaries.set(debtor.id, entry);
    totalAssigned += amount;
    assignmentCount += 1;
  });

  let manualCount = 0;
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
      amount: toFixedNumber(amount)
    });

    debtorSummaries.set(debtor.id, summary);
    totalAssigned += amount;
    manualCount += 1;
  });

  const debtorsSummary = Array.from(debtorSummaries.values())
    .map((entry) => ({
      ...entry,
      totalAssigned: toFixedNumber(entry.totalAssigned),
      transactions: entry.transactions.sort((a, b) =>
        String(a.txn_date).localeCompare(String(b.txn_date))
      )
    }))
    .sort((a, b) => b.totalAssigned - a.totalAssigned);

  const includedStatementIds = new Set();
  filteredTransactions.forEach((txn) => {
    if (txn.statement_id) includedStatementIds.add(txn.statement_id);
  });
  manualEntries.forEach((entry) => {
    if (selectedDebtors && !selectedDebtors.has(entry.debtor_id)) {
      return;
    }
    if (entry.statement_id) includedStatementIds.add(entry.statement_id);
  });

  return {
    type: REPORT_TYPES.DEBTOR_SUMMARY,
    debtors: debtorsSummary,
    totals: {
      totalAssigned: toFixedNumber(totalAssigned)
    },
    meta: {
      statementCount: statementFilter.length > 0 ? statementFilter.length : includedStatementIds.size,
      debtorCount: selectedDebtorsList.length,
      assignmentCount,
      manualCount,
      transactionCount: filteredTransactions.length
    }
  };
}

export async function generateExpensesByCategoryReport(filters = {}) {
  const normalizedFilters = normalizeFilters(filters);
  const statementFilter = normalizedFilters.statementIds;
  const transactions = await fetchStatementTransactions(statementFilter);

  const categoryMap = new Map();
  let totalExpenses = 0;
  let expenseTransactionCount = 0;
  let ignoredNonExpenseCount = 0;

  transactions.forEach((txn) => {
    const amount = Number(txn.amount || 0);
    if (amount <= 0) {
      ignoredNonExpenseCount += 1;
      return;
    }

    const categoryName = normalizeTransactionCategory({
      rawCategory: txn.category,
      description: txn.description,
      merchant: txn.merchant,
      amount
    });
    const categoryEntry =
      categoryMap.get(categoryName) || {
        category: categoryName,
        totalAmount: 0,
        transactionCount: 0,
        transactions: []
      };

    categoryEntry.totalAmount += amount;
    categoryEntry.transactionCount += 1;
    categoryEntry.transactions.push({
      transactionId: txn.id,
      statementId: txn.statement_id,
      txn_date: txn.txn_date,
      description: txn.description,
      merchant: txn.merchant,
      amount: toFixedNumber(amount)
    });

    categoryMap.set(categoryName, categoryEntry);
    totalExpenses += amount;
    expenseTransactionCount += 1;
  });

  const categories = Array.from(categoryMap.values())
    .map((entry) => ({
      ...entry,
      totalAmount: toFixedNumber(entry.totalAmount),
      percentage:
        totalExpenses > 0 ? Number(((entry.totalAmount / totalExpenses) * 100).toFixed(2)) : 0,
      transactions: entry.transactions.sort((a, b) =>
        String(a.txn_date).localeCompare(String(b.txn_date))
      )
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const includedStatementIds = new Set(
    transactions.map((txn) => txn.statement_id).filter(Boolean)
  );

  return {
    type: REPORT_TYPES.EXPENSES_BY_CATEGORY,
    categories,
    totals: {
      totalExpenses: toFixedNumber(totalExpenses),
      transactionCount: expenseTransactionCount,
      categoryCount: categories.length
    },
    meta: {
      statementCount: statementFilter.length > 0 ? statementFilter.length : includedStatementIds.size,
      ignoredNonExpenseCount
    }
  };
}

export async function generateReport({ type, filters = {} }) {
  if (type === REPORT_TYPES.DEBTOR_SUMMARY) {
    return generateDebtorSummaryReport(filters);
  }
  if (type === REPORT_TYPES.EXPENSES_BY_CATEGORY) {
    return generateExpensesByCategoryReport(filters);
  }

  throw new Error(`Unsupported report type: ${type}`);
}
