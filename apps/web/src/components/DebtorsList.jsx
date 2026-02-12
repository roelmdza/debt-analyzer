export const DebtorsList = ({ 
    debtors, 
    newDebtor, 
    onDebtorChange, 
    onCreateDebtor, 
    onUpdateDebtor, 
    onDeleteDebtor 
}) => {
    return (
        <div className="panel">
            <h2>Deudores</h2>
            <p className="hint">Crea y administra el catalogo reutilizable.</p>
            <div className="form-row">
                <input
                    placeholder="Nombre"
                    value={newDebtor.name}
                    onChange={(event) => onDebtorChange({ ...newDebtor, name: event.target.value })}
                />
                <button className="primary-button" type="button" onClick={onCreateDebtor}>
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
                                onChange={(event) => onUpdateDebtor(debtor.id, { name: event.target.value })}
                            />
                        </div>
                        <button
                            className="ghost-button"
                            type="button"
                            onClick={() => onDeleteDebtor(debtor.id)}
                        >
                            Eliminar
                        </button>
                    </div>
                ))}
                {debtors.length === 0 && <div className="empty">Sin deudores aun.</div>}
            </div>
        </div>
    );
};
