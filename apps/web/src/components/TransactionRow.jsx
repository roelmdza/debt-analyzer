export function TransactionRow({ transaction, debtors, onAddAssignment, onDeleteAssignment }) {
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