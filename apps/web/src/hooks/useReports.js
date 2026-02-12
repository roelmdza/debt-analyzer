import { useState, useRef } from 'react';
import { getReport, REPORT_TYPES } from '../api';
import { useApp } from '../context/AppContext';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { formatCurrency } from '../utils/utils';

export const useReports = () => {
    const { statements, debtors } = useApp();
    const [reportLoading, setReportLoading] = useState(false);
    const [reportError, setReportError] = useState('');
    const [reportFeedback, setReportFeedback] = useState('');
    const [includeTransactionsInCopy, setIncludeTransactionsInCopy] = useState(false);
    const [selectedReportType, setSelectedReportType] = useState(REPORT_TYPES.DEBTOR_SUMMARY);
    const [reportFilters, setReportFilters] = useState({ statementIds: [], debtorIds: [] });
    const [reportSummary, setReportSummary] = useState(null);
    const reportRef = useRef(null);

    const isDebtorReportSelected = selectedReportType === REPORT_TYPES.DEBTOR_SUMMARY;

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

    const handleReportTypeChange = (nextType) => {
        if (nextType === selectedReportType) return;
        setSelectedReportType(nextType);
        setReportSummary(null);
        setReportError('');
        setReportFeedback('');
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
                lines.push(`No consideradas por no ser gasto: ${reportSummary.meta?.ignoredNonExpenseCount || 0}`);
            }
            (reportSummary.categories || []).forEach((category) => {
                const categoryTransactions = category.transactions || [];
                lines.push('');
                lines.push(`${category.category} - ${formatCurrency(category.totalAmount)} (${category.percentage}%)`);
                if (includeTransactionsInCopy) {
                    if (categoryTransactions.length === 0) {
                        lines.push('  - Sin transacciones');
                        return;
                    }
                    categoryTransactions.forEach((txn) => {
                        lines.push(`  - ${txn.txn_date} · ${txn.description} · ${formatCurrency(txn.amount)}`);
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
                        lines.push(`  - ${txn.txn_date} · ${prefix}${txn.description} · ${formatCurrency(txn.amount)}`);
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

    return {
        reportLoading,
        reportError,
        reportFeedback,
        includeTransactionsInCopy,
        setIncludeTransactionsInCopy,
        selectedReportType,
        reportFilters,
        reportSummary,
        reportRef,
        isDebtorReportSelected,
        toggleFilterSelection,
        setAllFilters,
        clearFilters,
        handleReportTypeChange,
        handleGenerateReport,
        handleCopyReport,
        handleExportPdf,
        statements,
        debtors
    };
};
