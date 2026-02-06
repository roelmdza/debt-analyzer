const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export const REPORT_TYPES = {
  DEBTOR_SUMMARY: 'debtor-summary',
  EXPENSES_BY_CATEGORY: 'expenses-by-category'
};

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json();
  if (!response.ok) {
    const error = data?.error || 'Request failed';
    throw new Error(error);
  }
  return data;
}

export async function getDebtors() {
  const data = await request('/debtors');
  return data.debtors || [];
}

export async function createDebtor(payload) {
  const data = await request('/debtors', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return data.debtor;
}

export async function updateDebtor(id, payload) {
  const data = await request(`/debtors/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
  return data.debtor;
}

export async function deleteDebtor(id) {
  await request(`/debtors/${id}`, { method: 'DELETE' });
}

export async function getStatements() {
  const data = await request('/statements');
  return data.statements || [];
}

export async function deleteStatement(id) {
  await request(`/statements/${id}`, { method: 'DELETE' });
}

export async function getManualTransactions(statementId) {
  const data = await request(`/manual-transactions?statementId=${statementId}`);
  return data.manualTransactions || [];
}

export async function createManualTransaction(payload) {
  const data = await request('/manual-transactions', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return data.manualTransaction;
}

export async function deleteManualTransaction(id) {
  await request(`/manual-transactions/${id}`, { method: 'DELETE' });
}

export async function uploadStatement(file) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_URL}/statements/upload`, {
    method: 'POST',
    body: formData
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Upload failed');
  }

  return data;
}

export async function extractStatement(statementId, file) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_URL}/statements/${statementId}/extract`, {
    method: 'POST',
    body: formData
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Extraction failed');
  }
  return data;
}

export async function getStatementTransactions(statementId) {
  const data = await request(`/statements/${statementId}/transactions`);
  return data.transactions || [];
}

export async function createAssignment(transactionId, payload) {
  const data = await request(`/transactions/${transactionId}/assignments`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return data.assignment;
}

export async function deleteAssignment(id) {
  await request(`/assignments/${id}`, { method: 'DELETE' });
}

export async function getStatementReport(statementId) {
  return await request(`/reports/statement/${statementId}`);
}

export async function getReportSummary(filters) {
  return await request('/reports/summary', {
    method: 'POST',
    body: JSON.stringify(filters || {})
  });
}

export async function getReport(payload) {
  return await request('/reports', {
    method: 'POST',
    body: JSON.stringify(payload || {})
  });
}
