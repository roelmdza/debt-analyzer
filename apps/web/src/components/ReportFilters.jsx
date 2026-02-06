export const ReportFilters = ({ 
    statements, 
    debtors, 
    reportFilters, 
    isDebtorReportSelected, 
    onToggleFilterSelection, 
    onSetAllFilters, 
    onClearFilters 
}) => {
    return (
        <div className="report-filters">
            <div className="filter-card">
                <div className="filter-header">
                    <h4>Estados incluidos</h4>
                    <div className="filter-actions">
                        <button
                            className="ghost-button"
                            type="button"
                            onClick={() => onSetAllFilters('statementIds', statements)}
                        >
                            Todos
                        </button>
                        <button
                            className="ghost-button"
                            type="button"
                            onClick={() => onClearFilters('statementIds')}
                        >
                            Limpiar
                        </button>
                    </div>
                </div>
                <div className="filter-list">
                    {statements.map((statement) => {
                        const label = `${statement.card_name || 'Estado'} · ${statement.period_start || 'Periodo'}`;
                        return (
                            <label key={statement.id} className="filter-item">
                                <input
                                    type="checkbox"
                                    checked={reportFilters.statementIds.includes(statement.id)}
                                    onChange={() => onToggleFilterSelection('statementIds', statement.id)}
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
                                onClick={() => onSetAllFilters('debtorIds', debtors)}
                            >
                                Todos
                            </button>
                            <button
                                className="ghost-button"
                                type="button"
                                onClick={() => onClearFilters('debtorIds')}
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
                                    onChange={() => onToggleFilterSelection('debtorIds', debtor.id)}
                                />
                                <span>{debtor.name}</span>
                            </label>
                        ))}
                        {debtors.length === 0 && <div className="empty">Sin deudores activos.</div>}
                    </div>
                </div>
            )}
        </div>
    );
};
