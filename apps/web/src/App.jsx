import { useEffect, useState } from 'react';
import {
  createAssignment,
  deleteAssignment,
  createManualTransaction,
  deleteManualTransaction,
  deleteStatement,
  getManualTransactions,
  getStatementReport,
  getStatementTransactions,
} from './api.js';

import { formatCurrency } from './utils/utils.js';
import { TransactionRow } from './components/TransactionRow.jsx';
import { Dashboard } from './components/DashboardNew.jsx';
import { AppProvider, useApp } from './context/AppContext.jsx';

function AppContent() {
  const {
    debtors,
    selectedStatement,
    selectedSummary,
    transactions,
    setTransactions,
    report,
    setReport,
    loading,
    setLoading,
    error,
    setError,
    view,
    setView,
    loadBase
  } = useApp();

  const [manualTransactions, setManualTransactions] = useState([]);
  const [manualForm, setManualForm] = useState({
    debtorId: '',
    description: '',
    amount: '',
    txnDate: ''
  });

  useEffect(() => {
    if (!selectedStatement) return;
    const loadDetails = async () => {
      setLoading(true);
      setError('');
      try {
        const [transactionsData, reportData, manualData] = await Promise.all([
          getStatementTransactions(selectedStatement),
          getStatementReport(selectedStatement),
          getManualTransactions(selectedStatement)
        ]);
        setTransactions(transactionsData);
        setReport(reportData);
        setManualTransactions(manualData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadDetails();
  }, [selectedStatement]);

  const handleCreateManual = async () => {
    if (!selectedStatement) {
      setError('Selecciona un estado para agregar transacciones extra.');
      return;
    }
    if (!manualForm.debtorId || !manualForm.description || !manualForm.amount) return;
    setLoading(true);
    setError('');
    try {
      const created = await createManualTransaction({
        statementId: selectedStatement,
        debtorId: manualForm.debtorId,
        description: manualForm.description,
        amount: Number(manualForm.amount),
        txnDate: manualForm.txnDate || undefined
      });
      setManualTransactions((prev) => [created, ...prev]);
      setManualForm({ debtorId: '', description: '', amount: '', txnDate: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteManual = async (id) => {
    const confirmed = window.confirm('¿Eliminar esta transacción extra?');
    if (!confirmed) return;
    setLoading(true);
    setError('');
    try {
      await deleteManualTransaction(id);
      setManualTransactions((prev) => prev.filter((entry) => entry.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStatement = async (id) => {
    const confirmed = window.confirm('¿Eliminar este estado de cuenta y sus transacciones?');
    if (!confirmed) return;
    setLoading(true);
    setError('');
    try {
      await deleteStatement(id);
      setView('dashboard');
      await loadBase();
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

  const handleBackToDashboard = () => {
    setView('dashboard');
  };

  return (
    <div className="app">
      {view === 'dashboard' ? (
        <Dashboard />
      ) : (
        <>
          <header className="detail-hero">
            <div>
              <p className="eyebrow">Detalle del estado</p>
              <h1>{selectedSummary?.card_name || 'Estado de cuenta'}</h1>
              <p className="subtitle">
                Gestiona asignaciones y revisa las transacciones antes de volver al dashboard.
              </p>
            </div>
            <div className="detail-actions">
              <button className="ghost-button" type="button" onClick={handleBackToDashboard}>
                Volver al dashboard
              </button>
              {selectedSummary && (
                <button
                  className="ghost-button danger"
                  type="button"
                  onClick={() => handleDeleteStatement(selectedSummary.id)}
                >
                  Eliminar estado
                </button>
              )}
            </div>
          </header>

          {error && <div className="alert">{error}</div>}
          {loading && <div className="loading">Procesando...</div>}

          <section className="panel">
            <h2>Detalle del estado</h2>
            {!selectedSummary && (
              <div className="empty">Selecciona un estado para ver detalles.</div>
            )}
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
                      <span className="stat-label">Límite</span>
                      <span className="stat-value">
                        {formatCurrency(selectedSummary.credit_limit)}
                      </span>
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
                    <div className="empty">
                      No hay transacciones aun. Sube un PDF para extraer.
                    </div>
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
                <div className="panel-section">
                  <h3>Transacciones extra</h3>
                  <p className="hint">
                    Agrega cargos fuera del estado de cuenta y asignalos a un deudor.
                  </p>
                  <div className="form-grid">
                    <select
                      value={manualForm.debtorId}
                      onChange={(event) =>
                        setManualForm((prev) => ({ ...prev, debtorId: event.target.value }))
                      }
                    >
                      <option value="">Seleccionar deudor</option>
                      {debtors.map((debtor) => (
                        <option key={debtor.id} value={debtor.id}>
                          {debtor.name}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="Descripcion"
                      value={manualForm.description}
                      onChange={(event) =>
                        setManualForm((prev) => ({ ...prev, description: event.target.value }))
                      }
                    />
                    <input
                      type="number"
                      placeholder="Monto"
                      value={manualForm.amount}
                      onChange={(event) =>
                        setManualForm((prev) => ({ ...prev, amount: event.target.value }))
                      }
                    />
                    <input
                      type="date"
                      value={manualForm.txnDate}
                      onChange={(event) =>
                        setManualForm((prev) => ({ ...prev, txnDate: event.target.value }))
                      }
                    />
                    <button className="primary-button" type="button" onClick={handleCreateManual}>
                      Agregar
                    </button>
                  </div>
                  <div className="list">
                    {manualTransactions.map((entry) => {
                      const debtorName = debtors.find((debtor) => debtor.id === entry.debtor_id)?.name;
                      return (
                        <div key={entry.id} className="list-item">
                          <div>
                            <div className="list-title">{entry.description}</div>
                            <div className="list-meta">
                              {entry.txn_date || 'Sin fecha'} · {debtorName || 'Deudor'}
                            </div>
                          </div>
                          <div className="list-actions">
                            <span className="list-amount">{formatCurrency(entry.amount)}</span>
                            <button
                              className="ghost-button danger"
                              type="button"
                              onClick={() => handleDeleteManual(entry.id)}
                            >
                              Eliminar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {manualTransactions.length === 0 && (
                      <div className="empty">Sin transacciones extra registradas.</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
