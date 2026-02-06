import { formatCurrency } from '../utils/utils';

export const StatementsList = ({ 
    statements, 
    selectedStatement, 
    statementFile, 
    statementFileRef,
    onFileChange, 
    onUploadStatement, 
    onOpenDetail, 
    onDeleteStatement 
}) => {
    return (
        <div className="panel">
            <h2>Estados de cuenta</h2>
            <p className="hint">Sube el PDF para crear el estado y extraer transacciones.</p>
            <div className="form-row">
                <input
                    ref={statementFileRef}
                    type="file"
                    accept="application/pdf"
                    onChange={(event) => onFileChange(event.target.files?.[0] || null)}
                />
                <button
                    className="primary-button"
                    type="button"
                    onClick={onUploadStatement}
                    disabled={!statementFile}
                >
                    Subir PDF
                </button>
            </div>
            <div className="list">
                {statements.map((statement) => (
                    <div
                        key={statement.id}
                        className={statement.id === selectedStatement ? 'list-item active' : 'list-item'}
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
                                onClick={() => onOpenDetail(statement.id)}
                            >
                                Ver detalle
                            </button>
                            <button
                                className="ghost-button danger"
                                type="button"
                                onClick={() => onDeleteStatement(statement.id)}
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                ))}
                {statements.length === 0 && <div className="empty">Sin estados aun.</div>}
            </div>
        </div>
    );
};
