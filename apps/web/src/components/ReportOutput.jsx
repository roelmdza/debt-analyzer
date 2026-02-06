import { REPORT_TYPES } from '../api';
import { formatCurrency } from '../utils/utils';

export const ReportOutput = ({ reportSummary, reportRef }) => {
    if (!reportSummary) return null;

    return (
        <div ref={reportRef} className="report-output">
            <div className="report-grid">
                <div className="report-card">
                    <h3>Resumen general</h3>
                    <p>Estados incluidos: {reportSummary.meta?.statementCount || 0}</p>
                    {reportSummary.type === REPORT_TYPES.DEBTOR_SUMMARY && (
                        <>
                            <p>Deudores incluidos: {reportSummary.meta?.debtorCount || 0}</p>
                            <p>Total asignado: {formatCurrency(reportSummary.totals?.totalAssigned ?? 0)}</p>
                        </>
                    )}
                    {reportSummary.type === REPORT_TYPES.EXPENSES_BY_CATEGORY && (
                        <>
                            <p>Categorias: {reportSummary.totals?.categoryCount || 0}</p>
                            <p>Gastos acumulados: {formatCurrency(reportSummary.totals?.totalExpenses ?? 0)}</p>
                            <p>Movimientos no considerados: {reportSummary.meta?.ignoredNonExpenseCount || 0}</p>
                        </>
                    )}
                </div>
            </div>

            {reportSummary.type === REPORT_TYPES.DEBTOR_SUMMARY && (
                <DebtorReport debtors={reportSummary.debtors || []} />
            )}

            {reportSummary.type === REPORT_TYPES.EXPENSES_BY_CATEGORY && (
                <CategoryReport categories={reportSummary.categories || []} />
            )}
        </div>
    );
};

const DebtorReport = ({ debtors }) => {
    return (
        <div className="debtor-report-grid">
            {debtors.map((debtor) => {
                const debtorTransactions = debtor.transactions || [];
                return (
                    <div key={debtor.debtorId} className="report-card">
                        <div className="debtor-header">
                            <div>
                                <h3>{debtor.name}</h3>
                                <p className="list-meta">{debtorTransactions.length} transacciones asignadas</p>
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
            {debtors.length === 0 && (
                <div className="empty">No hay asignaciones para los filtros seleccionados.</div>
            )}
        </div>
    );
};

const CategoryReport = ({ categories }) => {
    return (
        <div className="category-report-grid">
            {categories.map((category) => {
                const categoryTransactions = category.transactions || [];
                return (
                    <div key={category.category} className="report-card">
                        <div className="debtor-header">
                            <div>
                                <h3>{category.category}</h3>
                                <p className="list-meta">{category.transactionCount} transacciones de gasto</p>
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
            {categories.length === 0 && (
                <div className="empty">No hay gastos para los filtros seleccionados.</div>
            )}
        </div>
    );
};
