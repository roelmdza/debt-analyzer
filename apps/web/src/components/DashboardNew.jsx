import { useApp } from '../context/AppContext';
import { useDebtors } from '../hooks/useDebtors';
import { useStatements } from '../hooks/useStatements';
import { DashboardHeader } from './DashboardHeader';
import { DebtorsList } from './DebtorsList';
import { StatementsList } from './StatementsList';
import { ReportModule } from './ReportModule';

export const Dashboard = () => {
    const { loading, error, setView, setSelectedStatement } = useApp();

    const {
        debtors,
        newDebtor,
        setNewDebtor,
        handleCreateDebtor,
        handleDeleteDebtor,
        handleUpdateDebtor
    } = useDebtors();

    const {
        statements,
        statementFile,
        setStatementFile,
        statementFileRef,
        handleUploadStatement,
        handleDeleteStatement
    } = useStatements();

    const openDetail = (statementId) => {
        setSelectedStatement(statementId);
        setView('detail');
    };

    return (
        <>
            <DashboardHeader />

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
                    selectedStatement={null}
                    statementFile={statementFile}
                    statementFileRef={statementFileRef}
                    onFileChange={setStatementFile}
                    onUploadStatement={handleUploadStatement}
                    onOpenDetail={openDetail}
                    onDeleteStatement={handleDeleteStatement}
                />
            </section>

            <ReportModule />
        </>
    );
};
