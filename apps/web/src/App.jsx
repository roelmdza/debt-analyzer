import React, { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  REPORT_TYPES,
  createAssignment,
  createDebtor,
  deleteAssignment,
  deleteDebtor,
  createManualTransaction,
  deleteManualTransaction,
  deleteStatement,
  getDebtors,
  getManualTransactions,
  getReport,
  getStatementReport,
  getStatementTransactions,
  getStatements,
  updateDebtor,
  uploadStatement
} from './api.js';

const currencyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN'
});

function formatCurrency(value) {
  return currencyFormatter.format(Number(value || 0));
}

const REPORT_TYPE_OPTIONS = [
  {
    id: REPORT_TYPES.DEBTOR_SUMMARY,
    label: 'Deudas por deudor',
    description: 'Agrupa asignaciones y transacciones extra por deudor.'
  },
  {
    id: REPORT_TYPES.EXPENSES_BY_CATEGORY,
    label: 'Gastos por categoria',
    description: 'Agrupa gastos del estado por categoria para detectar en que se gasta.'
  }
];

function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{status}</span>;
}

function TransactionRow({ transaction, debtors, onAddAssignment, onDeleteAssignment }) {
  const [debtorId, setDebtorId] = useState('');
  const [mode, setMode] = useState('amount');
  const [value, setValue] = useState('');
  const [expanded, setExpanded] = useState(false);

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
        <div className="transaction-status-info">
          <StatusPill status={status} />
          <div className="transaction-balance">
            Asignado: {formatCurrency(assignedTotal)} · Pendiente: {formatCurrency(remaining)}
          </div>
        </div>
        <button
          className="ghost-button small-button"
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? 'Ocultar' : 'Asignar deudor'}
        </button>
      </div>
      {expanded && (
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
      )}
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
  const [view, setView] = useState('dashboard');

  const [newDebtor, setNewDebtor] = useState({ name: '' });
  const [statementFile, setStatementFile] = useState(null);
  const statementFileRef = useRef(null);
  const [manualTransactions, setManualTransactions] = useState([]);
  const [manualForm, setManualForm] = useState({
    debtorId: '',
    description: '',
    amount: '',
    txnDate: ''
  });

  const [selectedReportType, setSelectedReportType] = useState(REPORT_TYPES.DEBTOR_SUMMARY);
  const [reportFilters, setReportFilters] = useState({ statementIds: [], debtorIds: [] });
  const [reportSummary, setReportSummary] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [includeTransactionsInCopy, setIncludeTransactionsInCopy] = useState(false);
  const [reportFeedback, setReportFeedback] = useState('');
  const [reportInitialized, setReportInitialized] = useState(false);
  const reportRef = useRef(null);

  const selectedSummary = useMemo(() => {
    if (!selectedStatement) return null;
    return statements.find((statement) => statement.id === selectedStatement) || null;
  }, [selectedStatement, statements]);

  const isDebtorReportSelected = selectedReportType === REPORT_TYPES.DEBTOR_SUMMARY;
  const selectedReportOption =
    REPORT_TYPE_OPTIONS.find((option) => option.id === selectedReportType) ||
    REPORT_TYPE_OPTIONS[0];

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
    if (reportInitialized) return;
    if (!statements.length || !debtors.length) return;
    setReportFilters({
      statementIds: statements.map((statement) => statement.id),
      debtorIds: debtors.map((debtor) => debtor.id)
    });
    setReportInitialized(true);
  }, [statements, debtors, reportInitialized]);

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
      setReportSummary(null);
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
      setReportSummary(null);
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
      if (selectedStatement === id) {
        setSelectedStatement(null);
        setTransactions([]);
        setReport(null);
        setManualTransactions([]);
        setView('dashboard');
      }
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

  const openDetail = (statementId) => {
    setSelectedStatement(statementId);
    setView('detail');
  };

  const handleBackToDashboard = () => {
    setView('dashboard');
  };

  const handleReportTypeChange = (nextType) => {
    if (nextType === selectedReportType) return;
    setSelectedReportType(nextType);
    setReportSummary(null);
    setReportError('');
    setReportFeedback('');
  };

  const toggleFilterSelection = (key, id) => {
    setReportFilters((prev) => {
      const current = new Set(prev[key]);
      if (current.has(id)) {
        current.delete(id);
      } else {
        current.add(id);
      }
      return { ...prev, [key]: Array.from(current) };
    });
  };

  const setAllFilters = (key, items) => {
    setReportFilters((prev) => ({ ...prev, [key]: items.map((item) => item.id) }));
  };

  const clearFilters = (key) => {
    setReportFilters((prev) => ({ ...prev, [key]: [] }));
  };

  const handleGenerateReport = async () => {
    if (reportFilters.statementIds.length === 0) {
      setReportError('Selecciona al menos un estado.');
      return;
    }
    if (isDebtorReportSelected && reportFilters.debtorIds.length === 0) {
      setReportError('Selecciona al menos un deudor.');
      return;
    }
    setReportLoading(true);
    setReportError('');
    setReportFeedback('');
    try {
      const data = await getReport({
        type: selectedReportType,
        filters: {
          statementIds: reportFilters.statementIds,
          ...(isDebtorReportSelected ? { debtorIds: reportFilters.debtorIds } : {})
        }
      });
      setReportSummary(data);
    } catch (err) {
      setReportError(err.message);
    } finally {
      setReportLoading(false);
    }
  };

  const buildReportText = () => {
    if (!reportSummary) return '';
    const lines = [];
    const now = new Date();
    const isCategoryReport = reportSummary.type === REPORT_TYPES.EXPENSES_BY_CATEGORY;

    lines.push(isCategoryReport ? 'Reporte de gastos por categoria' : 'Reporte de deudas por deudor');
    lines.push(`Generado: ${now.toLocaleString('es-MX')}`);
    lines.push(`Estados incluidos: ${reportSummary.meta?.statementCount || 0}`);

    if (isCategoryReport) {
      lines.push(`Categorias: ${reportSummary.totals?.categoryCount || 0}`);
      lines.push(`Gastos acumulados: ${formatCurrency(reportSummary.totals?.totalExpenses ?? 0)}`);
      lines.push(`Transacciones de gasto: ${reportSummary.totals?.transactionCount || 0}`);
      if ((reportSummary.meta?.ignoredNonExpenseCount || 0) > 0) {
        lines.push(
          `No consideradas por no ser gasto: ${reportSummary.meta?.ignoredNonExpenseCount || 0}`
        );
      }
      (reportSummary.categories || []).forEach((category) => {
        const categoryTransactions = category.transactions || [];
        lines.push('');
        lines.push(
          `${category.category} - ${formatCurrency(category.totalAmount)} (${category.percentage}%)`
        );
        if (includeTransactionsInCopy) {
          if (categoryTransactions.length === 0) {
            lines.push('  - Sin transacciones');
            return;
          }
          categoryTransactions.forEach((txn) => {
            lines.push(
              `  - ${txn.txn_date} · ${txn.description} · ${formatCurrency(txn.amount)}`
            );
          });
        }
      });
    } else {
      lines.push(`Deudores incluidos: ${reportSummary.meta?.debtorCount || 0}`);
      lines.push('');
      const totalAssigned = reportSummary.totals?.totalAssigned ?? 0;
      lines.push(`Total asignado: ${formatCurrency(totalAssigned)}`);

      (reportSummary.debtors || []).forEach((debtor) => {
        const debtorTransactions = debtor.transactions || [];
        lines.push('');
        lines.push(`${debtor.name} - Total: ${formatCurrency(debtor.totalAssigned)}`);
        if (includeTransactionsInCopy) {
          if (debtorTransactions.length === 0) {
            lines.push('  - Sin transacciones asignadas');
            return;
          }
          debtorTransactions.forEach((txn) => {
            const prefix = txn.source === 'manual' ? '[Extra] ' : '';
            lines.push(
              `  - ${txn.txn_date} · ${prefix}${txn.description} · ${formatCurrency(txn.amount)}`
            );
          });
        }
      });
    }

    return lines.join('\n');
  };

  const handleCopyReport = async () => {
    if (!reportSummary) return;
    const text = buildReportText();
    try {
      await navigator.clipboard.writeText(text);
      setReportFeedback('Reporte copiado.');
    } catch (error) {
      setReportFeedback('No se pudo copiar al portapapeles.');
    }
  };

  const handleExportPdf = async () => {
    if (!reportRef.current || !reportSummary) return;
    setReportFeedback('Generando PDF...');
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'pt', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(imgData);
      const imgHeight = (imgProps.height * pageWidth) / imgProps.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`reporte-${new Date().toISOString().slice(0, 10)}.pdf`);
      setReportFeedback('PDF listo.');
    } catch (error) {
      setReportFeedback('No se pudo generar el PDF.');
    }
  };

  return (
    <div className="app">
      {view === 'dashboard' ? (
        <>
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
                  onChange={(event) =>
                    setNewDebtor((prev) => ({ ...prev, name: event.target.value }))
                  }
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
                  <div
                    key={statement.id}
                    className={
                      statement.id === selectedStatement ? 'list-item active' : 'list-item'
                    }
                  >
                    <div>
                      <div className="list-title">
                        {statement.card_name || 'Estado sin nombre'}
                      </div>
                      <div className="list-meta">
                        {statement.period_start || 'Periodo'} ·{' '}
                        {statement.statement_date || 'Sin fecha'}
                      </div>
                    </div>
                    <div className="list-actions">
                      <span className="list-amount">{formatCurrency(statement.balance || 0)}</span>
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() => openDetail(statement.id)}
                      >
                        Ver detalle
                      </button>
                      <button
                        className="ghost-button danger"
                        type="button"
                        onClick={() => handleDeleteStatement(statement.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                ))}
                {statements.length === 0 && <div className="empty">Sin estados aun.</div>}
              </div>
            </div>
          </section>

          <section className="panel report-module">
            <div className="report-header">
              <div>
                <h2>Reportes</h2>
                <p className="hint">{selectedReportOption.description}</p>
              </div>
              <div className="report-actions">
                <button
                  className="ghost-button"
                  type="button"
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                >
                  Generar reporte
                </button>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={handleCopyReport}
                  disabled={!reportSummary}
                >
                  Copiar
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleExportPdf}
                  disabled={!reportSummary}
                >
                  Exportar PDF
                </button>
              </div>
            </div>

            <div className="report-type-tabs" role="tablist" aria-label="Tipos de reporte">
              {REPORT_TYPE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  className={selectedReportType === option.id ? 'type-tab active' : 'type-tab'}
                  type="button"
                  onClick={() => handleReportTypeChange(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {reportError && <div className="alert">{reportError}</div>}
            {reportLoading && <div className="loading">Generando reporte...</div>}
            {reportFeedback && <div className="loading">{reportFeedback}</div>}

            <div className="report-filters">
              <div className="filter-card">
                <div className="filter-header">
                  <h4>Estados incluidos</h4>
                  <div className="filter-actions">
                    <button
                      className="ghost-button"
                      type="button"
                      onClick={() => setAllFilters('statementIds', statements)}
                    >
                      Todos
                    </button>
                    <button
                      className="ghost-button"
                      type="button"
                      onClick={() => clearFilters('statementIds')}
                    >
                      Limpiar
                    </button>
                  </div>
                </div>
                <div className="filter-list">
                  {statements.map((statement) => {
                    const label = `${statement.card_name || 'Estado'} · ${
                      statement.period_start || 'Periodo'
                    }`;
                    return (
                      <label key={statement.id} className="filter-item">
                        <input
                          type="checkbox"
                          checked={reportFilters.statementIds.includes(statement.id)}
                          onChange={() => toggleFilterSelection('statementIds', statement.id)}
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                  {statements.length === 0 && <div className="empty">Sin estados cargados.</div>}
                </div>
              </div>

              {isDebtorReportSelected && (
                <div className="filter-card">
                  <div className="filter-header">
                    <h4>Deudores incluidos</h4>
                    <div className="filter-actions">
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() => setAllFilters('debtorIds', debtors)}
                      >
                        Todos
                      </button>
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() => clearFilters('debtorIds')}
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>
                  <div className="filter-list">
                    {debtors.map((debtor) => (
                      <label key={debtor.id} className="filter-item">
                        <input
                          type="checkbox"
                          checked={reportFilters.debtorIds.includes(debtor.id)}
                          onChange={() => toggleFilterSelection('debtorIds', debtor.id)}
                        />
                        <span>{debtor.name}</span>
                      </label>
                    ))}
                    {debtors.length === 0 && <div className="empty">Sin deudores activos.</div>}
                  </div>
                </div>
              )}
            </div>

            <div className="report-options">
              <label className="filter-item">
                <input
                  type="checkbox"
                  checked={includeTransactionsInCopy}
                  onChange={() => setIncludeTransactionsInCopy((prev) => !prev)}
                />
                <span>Incluir detalle de transacciones al copiar</span>
              </label>
            </div>

            {reportSummary && (
              <div ref={reportRef} className="report-output">
                <div className="report-grid">
                  <div className="report-card">
                    <h3>Resumen general</h3>
                    <p>Estados incluidos: {reportSummary.meta?.statementCount || 0}</p>
                    {reportSummary.type === REPORT_TYPES.DEBTOR_SUMMARY && (
                      <>
                        <p>Deudores incluidos: {reportSummary.meta?.debtorCount || 0}</p>
                        <p>
                          Total asignado: {formatCurrency(reportSummary.totals?.totalAssigned ?? 0)}
                        </p>
                      </>
                    )}
                    {reportSummary.type === REPORT_TYPES.EXPENSES_BY_CATEGORY && (
                      <>
                        <p>Categorias: {reportSummary.totals?.categoryCount || 0}</p>
                        <p>
                          Gastos acumulados: {formatCurrency(reportSummary.totals?.totalExpenses ?? 0)}
                        </p>
                        <p>
                          Movimientos no considerados: {reportSummary.meta?.ignoredNonExpenseCount || 0}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {reportSummary.type === REPORT_TYPES.DEBTOR_SUMMARY && (
                  <div className="debtor-report-grid">
                    {(reportSummary.debtors || []).map((debtor) => {
                      const debtorTransactions = debtor.transactions || [];
                      return (
                        <div key={debtor.debtorId} className="report-card">
                          <div className="debtor-header">
                            <div>
                              <h3>{debtor.name}</h3>
                              <p className="list-meta">
                                {debtorTransactions.length} transacciones asignadas
                              </p>
                            </div>
                            <strong className="strong">{formatCurrency(debtor.totalAssigned)}</strong>
                          </div>
                          <div className="debtor-transactions">
                            {debtorTransactions.map((txn) => (
                              <div key={txn.entryId || txn.assignmentId} className="report-item">
                                <div>
                                  <div className="list-title">
                                    {txn.source === 'manual' ? 'Extra: ' : ''}
                                    {txn.description}
                                  </div>
                                  <div className="list-meta">{txn.txn_date}</div>
                                </div>
                                <strong>{formatCurrency(txn.amount)}</strong>
                              </div>
                            ))}
                            {debtorTransactions.length === 0 && (
                              <div className="empty">Sin transacciones asignadas.</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {(reportSummary.debtors || []).length === 0 && (
                      <div className="empty">No hay asignaciones para los filtros seleccionados.</div>
                    )}
                  </div>
                )}

                {reportSummary.type === REPORT_TYPES.EXPENSES_BY_CATEGORY && (
                  <div className="category-report-grid">
                    {(reportSummary.categories || []).map((category) => {
                      const categoryTransactions = category.transactions || [];
                      return (
                        <div key={category.category} className="report-card">
                          <div className="debtor-header">
                            <div>
                              <h3>{category.category}</h3>
                              <p className="list-meta">
                                {category.transactionCount} transacciones de gasto
                              </p>
                            </div>
                            <div className="category-summary">
                              <strong className="strong">{formatCurrency(category.totalAmount)}</strong>
                              <span className="category-percentage">{category.percentage}%</span>
                            </div>
                          </div>
                          <div className="debtor-transactions">
                            {categoryTransactions.map((txn) => (
                              <div key={txn.transactionId} className="report-item">
                                <div>
                                  <div className="list-title">{txn.description}</div>
                                  <div className="list-meta">
                                    {txn.txn_date} · {txn.merchant || 'Sin merchant'}
                                  </div>
                                </div>
                                <strong>{formatCurrency(txn.amount)}</strong>
                              </div>
                            ))}
                            {categoryTransactions.length === 0 && (
                              <div className="empty">Sin transacciones en esta categoria.</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {(reportSummary.categories || []).length === 0 && (
                      <div className="empty">No hay gastos para los filtros seleccionados.</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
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
