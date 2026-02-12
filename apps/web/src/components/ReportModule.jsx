import { REPORT_TYPE_OPTIONS } from '../types/app.types';
import { ReportFilters } from './ReportFilters';
import { ReportOutput } from './ReportOutput';
import { useReports } from '../hooks/useReports';

export const ReportModule = () => {
    const {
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
    } = useReports();

    const selectedReportOption = 
        REPORT_TYPE_OPTIONS.find((option) => option.id === selectedReportType) ||
        REPORT_TYPE_OPTIONS[0];

    return (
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
    );
};
