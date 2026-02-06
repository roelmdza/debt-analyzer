import { useRef, useState } from 'react';
import { REPORT_TYPE_OPTIONS } from '../types/app.types';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { formatCurrency } from '../utils/utils';

import {
    REPORT_TYPES,
    createDebtor,
    deleteDebtor,
    updateDebtor,
    uploadStatement,
    getReport
} from '../api.js';

import { DebtorsList } from './DebtorsList';
import { StatementsList } from './StatementsList';
import { ReportFilters } from './ReportFilters';
import { ReportOutput } from './ReportOutput';

export const Dashboard = ({ 
    debtors: initialDebtors = [],
    statements: initialStatements = [],
    selectedStatement,
    selectedSummary,
    loading,
    error,
    onSetDebtors,
    onSetStatements,
    onSetSelectedStatement,
    onSetView,
    onSetLoading,
    onSetError,
    onSetTransactions,
    onSetReport
}) => {
    const [debtors, setDebtors] = useState(initialDebtors);
    const [statements, setStatements] = useState(initialStatements);
    const [reportLoading, setReportLoading] = useState(false);
    const [reportError, setReportError] = useState('');
    const [includeTransactionsInCopy, setIncludeTransactionsInCopy] = useState(false);

    const [newDebtor, setNewDebtor] = useState({ name: '' });
    const [statementFile, setStatementFile] = useState(null);
    const statementFileRef = useRef(null);

    const [selectedReportType, setSelectedReportType] = useState(REPORT_TYPES.DEBTOR_SUMMARY);
    const [reportFilters, setReportFilters] = useState({ statementIds: [], debtorIds: [] });
    const [reportSummary, setReportSummary] = useState(null);

    const reportRef = useRef(null);

    const isDebtorReportSelected = selectedReportType === REPORT_TYPES.DEBTOR_SUMMARY;

    const [reportFeedback, setReportFeedback] = useState('');

    const selectedReportOption =
        REPORT_TYPE_OPTIONS.find((option) => option.id === selectedReportType) ||
        REPORT_TYPE_OPTIONS[0];

    const handleCreateDebtor = async () => {
        if (!newDebtor.name) return;
        const created = await createDebtor(newDebtor);
        const updatedDebtors = [...debtors, created];
        setDebtors(updatedDebtors);
        if (onSetDebtors) onSetDebtors(updatedDebtors);
        setNewDebtor({ name: '' });
    };

    const handleDeleteDebtor = async (id) => {
        await deleteDebtor(id);
        const updatedDebtors = debtors.filter((debtor) => debtor.id !== id);
        setDebtors(updatedDebtors);
        if (onSetDebtors) onSetDebtors(updatedDebtors);
    };

    const handleUpdateDebtor = async (id, updates) => {
        const updated = await updateDebtor(id, updates);
        const updatedDebtors = debtors.map((debtor) => (debtor.id === id ? updated : debtor));
        setDebtors(updatedDebtors);
        if (onSetDebtors) onSetDebtors(updatedDebtors);
    };

    const handleUploadStatement = async () => {
        if (!statementFile) return;
        if (onSetLoading) onSetLoading(true);
        if (onSetError) onSetError('');

        try {
            const created = await uploadStatement(statementFile);
            const updatedStatements = [created.statement, ...statements];
            setStatements(updatedStatements);
            if (onSetStatements) onSetStatements(updatedStatements);
            if (onSetSelectedStatement) onSetSelectedStatement(created.statement.id);
            if (onSetTransactions) onSetTransactions(created.transactions || []);
            if (onSetReport) onSetReport(null);
            setStatementFile(null);
            if (statementFileRef.current) {
                statementFileRef.current.value = '';
            }
        } catch (err) {
            if (onSetError) onSetError(err.message);
        } finally {
            if (onSetLoading) onSetLoading(false);
        }
    };

    const handleDeleteStatement = async (statementId) => {
        if (!confirm('¿Eliminar este estado y sus transacciones?')) return;
        try {
            const { deleteStatement } = await import('../api.js');
            await deleteStatement(statementId);
            const updatedStatements = statements.filter((s) => s.id !== statementId);
            setStatements(updatedStatements);
            if (onSetStatements) onSetStatements(updatedStatements);
            if (selectedStatement === statementId) {
                if (onSetSelectedStatement) onSetSelectedStatement(null);
            }
        } catch (err) {
            if (onSetError) onSetError(err.message);
        }
    };

    const openDetail = (statementId) => {
        if (onSetSelectedStatement) onSetSelectedStatement(statementId);
        if (onSetView) onSetView('detail');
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
                <DebtorsList
                    debtors={debtors}
                    newDebtor={newDebtor}
                    onDebtorChange={setNewDebtor}
                    onCreateDebtor={handleCreateDebtor}
                    onUpdateDebtor={handleUpdateDebtor}
                    onDeleteDebtor={handleDeleteDebtor}
                />

                <StatementsList
                    statements={statements}
                    selectedStatement={selectedStatement}
                    statementFile={statementFile}
                    statementFileRef={statementFileRef}
                    onFileChange={setStatementFile}
                    onUploadStatement={handleUploadStatement}
                    onOpenDetail={openDetail}
                    onDeleteStatement={handleDeleteStatement}
                />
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

                <ReportFilters
                    statements={statements}
                    debtors={debtors}
                    reportFilters={reportFilters}
                    isDebtorReportSelected={isDebtorReportSelected}
                    onToggleFilterSelection={toggleFilterSelection}
                    onSetAllFilters={setAllFilters}
                    onClearFilters={clearFilters}
                />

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

                <ReportOutput reportSummary={reportSummary} reportRef={reportRef} />
            </section>
        </>
    )
}