import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createAssignment,
  createDebtor,
  deleteAssignment,
  deleteDebtor,
  getDebtors,
  getStatementReport,
  getStatementTransactions,
  getStatements,
  updateDebtor,
  uploadStatement
} from './api.js';

const currencyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'USD'
});

function formatCurrency(value) {
  return currencyFormatter.format(Number(value || 0));
}

function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{status}</span>;
}

function TransactionRow({ transaction, debtors, onAddAssignment, onDeleteAssignment }) {
  const [debtorId, setDebtorId] = useState('');
  const [mode, setMode] = useState('amount');
  const [value, setValue] = useState('');

  const assignedTotal = (transaction.assignments || []).reduce(
    (sum, assignment) => sum + Number(assignment.amount || 0),
    0
  );

  const remaining = Number((transaction.amount - assignedTotal).toFixed(2));
  const status = remaining === 0 ? 'asignado' : assignedTotal !== 0 ? 'parcial' : 'pendiente';

  const handleAdd = async () => {
    if (!debtorId || !value) return;
    const payload =
      mode === 'percent'
        ? { debtorId, percent: Number(value) }
        : { debtorId, amount: Number(value) };
    await onAddAssignment(transaction.id, payload);
    setValue('');
  };

  return (
    <div className="transaction-row">
      <div className="transaction-main">
        <div>
          <div className="transaction-title">{transaction.description}</div>
          <div className="transaction-meta">
            {transaction.txn_date} · {transaction.merchant || 'Sin merchant'} ·{' '}
            {transaction.category || 'Sin categoria'}
          </div>
        </div>
        <div className="transaction-amount">{formatCurrency(transaction.amount)}</div>
      </div>
      <div className="transaction-status">
        <StatusPill status={status} />
        <div className="transaction-balance">
          Asignado: {formatCurrency(assignedTotal)} · Pendiente: {formatCurrency(remaining)}
        </div>
      </div>
      <div className="transaction-assignments">
        <div className="assignment-list">
          {(transaction.assignments || []).map((assignment) => {
            const debtorName = debtors.find((debtor) => debtor.id === assignment.debtor_id)?.name;
            return (
              <div key={assignment.id} className="assignment-item">
                <div>
                  <div className="assignment-name">{debtorName || 'Deudor'}</div>
                  <div className="assignment-meta">
                    {assignment.percent ? `${assignment.percent}%` : 'Monto fijo'}
                  </div>
                </div>
                <div className="assignment-actions">
                  <span className="assignment-amount">{formatCurrency(assignment.amount)}</span>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => onDeleteAssignment(assignment.id)}
                  >
                    Quitar
                  </button>
                </div>
              </div>
            );
          })}
          {transaction.assignments?.length === 0 && (
            <div className="assignment-empty">Sin asignaciones todavia</div>
          )}
        </div>
        <div className="assignment-form">
          <select value={debtorId} onChange={(event) => setDebtorId(event.target.value)}>
            <option value="">Seleccionar deudor</option>
            {debtors.map((debtor) => (
              <option key={debtor.id} value={debtor.id}>
                {debtor.name}
              </option>
            ))}
          </select>
          <div className="toggle-group">
            <button
              type="button"
              className={mode === 'amount' ? 'toggle active' : 'toggle'}
              onClick={() => setMode('amount')}
            >
              Monto
            </button>
            <button
              type="button"
              className={mode === 'percent' ? 'toggle active' : 'toggle'}
              onClick={() => setMode('percent')}
            >
              %
            </button>
          </div>
          <input
            type="number"
            placeholder={mode === 'percent' ? 'Ej. 50' : 'Ej. 120.00'}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <button className="primary-button" type="button" onClick={handleAdd}>
            Asignar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [debtors, setDebtors] = useState([]);
  const [statements, setStatements] = useState([]);
  const [selectedStatement, setSelectedStatement] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [newDebtor, setNewDebtor] = useState({ name: '' });
  const [statementFile, setStatementFile] = useState(null);
  const statementFileRef = useRef(null);

  const selectedSummary = useMemo(() => {
    if (!selectedStatement) return null;
    return statements.find((statement) => statement.id === selectedStatement) || null;
  }, [selectedStatement, statements]);

  const loadBase = async () => {
    setLoading(true);
    setError('');
    try {
      const [debtorsData, statementsData] = await Promise.all([getDebtors(), getStatements()]);
      setDebtors(debtorsData);
      setStatements(statementsData);
      if (statementsData.length && !selectedStatement) {
        setSelectedStatement(statementsData[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  useEffect(() => {
    if (!selectedStatement) return;
    const loadDetails = async () => {
      setLoading(true);
      setError('');
      try {
        const [transactionsData, reportData] = await Promise.all([
          getStatementTransactions(selectedStatement),
          getStatementReport(selectedStatement)
        ]);
        setTransactions(transactionsData);
        setReport(reportData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadDetails();
  }, [selectedStatement]);

  const handleCreateDebtor = async () => {
    if (!newDebtor.name) return;
    const created = await createDebtor(newDebtor);
    setDebtors((prev) => [...prev, created]);
    setNewDebtor({ name: '' });
  };

  const handleDeleteDebtor = async (id) => {
    await deleteDebtor(id);
    setDebtors((prev) => prev.filter((debtor) => debtor.id !== id));
  };

  const handleUpdateDebtor = async (id, updates) => {
    const updated = await updateDebtor(id, updates);
    setDebtors((prev) => prev.map((debtor) => (debtor.id === id ? updated : debtor)));
  };

  const handleUploadStatement = async () => {
    if (!statementFile) return;
    setLoading(true);
    setError('');
    try {
      const created = await uploadStatement(statementFile);
      setStatements((prev) => [created.statement, ...prev]);
      setSelectedStatement(created.statement.id);
      setTransactions(created.transactions || []);
      setReport(null);
      setStatementFile(null);
      if (statementFileRef.current) {
        statementFileRef.current.value = '';
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAssignment = async (transactionId, payload) => {
    const assignment = await createAssignment(transactionId, payload);
    setTransactions((prev) =>
      prev.map((txn) =>
        txn.id === transactionId
          ? { ...txn, assignments: [...(txn.assignments || []), assignment] }
          : txn
      )
    );
    if (selectedStatement) {
      const reportData = await getStatementReport(selectedStatement);
      setReport(reportData);
    }
  };

  const handleDeleteAssignment = async (assignmentId) => {
    await deleteAssignment(assignmentId);
    setTransactions((prev) =>
      prev.map((txn) => ({
        ...txn,
        assignments: (txn.assignments || []).filter((assignment) => assignment.id !== assignmentId)
      }))
    );
    if (selectedStatement) {
      const reportData = await getStatementReport(selectedStatement);
      setReport(reportData);
    }
  };

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">Debt Analyzer</p>
          <h1>Distribuye gastos de tarjeta con IA y control total.</h1>
          <p className="subtitle">
            Extrae transacciones del PDF, asigna deudores con montos o porcentajes y genera
            reportes al instante.
          </p>
        </div>
        <div className="hero-card">
          <h3>Estado actual</h3>
          <p>{statements.length} estados cargados</p>
          <p>{debtors.length} deudores activos</p>
          {selectedSummary && (
            <p>
              Seleccionado: {selectedSummary.card_name || 'Sin nombre'} ·{' '}
              {selectedSummary.period_start || 'Periodo pendiente'}
            </p>
          )}
        </div>
      </header>

      {error && <div className="alert">{error}</div>}
      {loading && <div className="loading">Procesando...</div>}

      <section className="grid">
        <div className="panel">
          <h2>Deudores</h2>
          <p className="hint">Crea y administra el catalogo reutilizable.</p>
          <div className="form-row">
            <input
              placeholder="Nombre"
              value={newDebtor.name}
              onChange={(event) => setNewDebtor((prev) => ({ ...prev, name: event.target.value }))}
            />
            <button className="primary-button" type="button" onClick={handleCreateDebtor}>
              Agregar
            </button>
          </div>
          <div className="list">
            {debtors.map((debtor) => (
              <div key={debtor.id} className="list-item">
                <div>
                  <input
                    className="inline-input"
                    value={debtor.name}
                    onChange={(event) =>
                      handleUpdateDebtor(debtor.id, { name: event.target.value })
                    }
                  />
                </div>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => handleDeleteDebtor(debtor.id)}
                >
                  Eliminar
                </button>
              </div>
            ))}
            {debtors.length === 0 && <div className="empty">Sin deudores aun.</div>}
          </div>
        </div>

        <div className="panel">
          <h2>Estados de cuenta</h2>
          <p className="hint">Sube el PDF para crear el estado y extraer transacciones.</p>
          <div className="form-row">
            <input
              ref={statementFileRef}
              type="file"
              accept="application/pdf"
              onChange={(event) => setStatementFile(event.target.files?.[0] || null)}
            />
            <button
              className="primary-button"
              type="button"
              onClick={handleUploadStatement}
              disabled={!statementFile}
            >
              Subir PDF
            </button>
          </div>
          <div className="list">
            {statements.map((statement) => (
              <button
                key={statement.id}
                type="button"
                className={
                  statement.id === selectedStatement ? 'list-item active' : 'list-item'
                }
                onClick={() => setSelectedStatement(statement.id)}
              >
                <div>
                  <div className="list-title">{statement.card_name || 'Estado sin nombre'}</div>
                  <div className="list-meta">
                    {statement.period_start || 'Periodo'} ·{' '}
                    {statement.statement_date || 'Sin fecha'}
                  </div>
                </div>
                <div className="list-actions">
                  <span>{formatCurrency(statement.balance || 0)}</span>
                </div>
              </button>
            ))}
            {statements.length === 0 && <div className="empty">Sin estados aun.</div>}
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>Detalle del estado</h2>
        {!selectedSummary && <div className="empty">Selecciona un estado para ver detalles.</div>}
        {selectedSummary && (
          <div>
            <div className="detail-header">
              <div>
                <h3>{selectedSummary.card_name || 'Estado sin nombre'}</h3>
                <p className="detail-meta">
                  Periodo: {selectedSummary.period_start || 'N/A'} -{' '}
                  {selectedSummary.period_end || 'N/A'} · Corte:{' '}
                  {selectedSummary.statement_date || 'N/A'}
                </p>
              </div>
              <div className="detail-stats">
                <div>
                  <span className="stat-label">Saldo</span>
                  <span className="stat-value">{formatCurrency(selectedSummary.balance)}</span>
                </div>
                <div>
                  <span className="stat-label">Limite</span>
                  <span className="stat-value">{formatCurrency(selectedSummary.credit_limit)}</span>
                </div>
              </div>
            </div>

            <div className="transactions">
              {transactions.map((transaction) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  debtors={debtors}
                  onAddAssignment={handleAddAssignment}
                  onDeleteAssignment={handleDeleteAssignment}
                />
              ))}
              {transactions.length === 0 && (
                <div className="empty">No hay transacciones aun. Sube un PDF para extraer.</div>
              )}
            </div>

            {report && (
              <div className="report">
                <div>
                  <h3>Resumen por deudor</h3>
                  <div className="report-list">
                    {report.totals.map((item) => (
                      <div key={item.name} className="report-item">
                        <span>{item.name}</span>
                        <strong>{formatCurrency(item.amount)}</strong>
                      </div>
                    ))}
                    {report.totals.length === 0 && (
                      <div className="empty">Sin asignaciones aun.</div>
                    )}
                  </div>
                </div>
                <div className="report-card">
                  <h4>Totales</h4>
                  <p>Total estado: {formatCurrency(report.statementTotal)}</p>
                  <p>Pendiente: {formatCurrency(report.unassigned)}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
