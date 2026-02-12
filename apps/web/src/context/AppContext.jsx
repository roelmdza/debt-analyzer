import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { getDebtors, getStatements } from '../api';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
    const [debtors, setDebtors] = useState([]);
    const [statements, setStatements] = useState([]);
    const [selectedStatement, setSelectedStatement] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [view, setView] = useState('dashboard');

    const selectedSummary = useMemo(() => {
        if (!selectedStatement) return null;
        return statements.find((statement) => statement.id === selectedStatement) || null;
    }, [selectedStatement, statements]);

    const loadBase = async () => {
        setLoading(true);
        setError('');
        try {
            const [debtorsData, statementsData] = await Promise.all([getDebtors(), getStatements()]);
            setDebtors(debtorsData);
            setStatements(statementsData);
            if (statementsData.length && !selectedStatement) {
                setSelectedStatement(statementsData[0].id);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBase();
    }, []);

    const value = {
        debtors,
        setDebtors,
        statements,
        setStatements,
        selectedStatement,
        setSelectedStatement,
        selectedSummary,
        transactions,
        setTransactions,
        report,
        setReport,
        loading,
        setLoading,
        error,
        setError,
        view,
        setView,
        loadBase
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
    const context = useContext(AppContext);
    if (!context) {
        throw new Error('useApp debe usarse dentro de AppProvider');
    }
    return context;
};
