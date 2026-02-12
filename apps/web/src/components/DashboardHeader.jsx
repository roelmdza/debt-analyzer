import { useApp } from '../context/AppContext';

export const DashboardHeader = () => {
    const { statements, debtors, selectedSummary } = useApp();

    return (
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
    );
};
