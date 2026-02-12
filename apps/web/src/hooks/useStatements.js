import { useState, useRef } from 'react';
import { uploadStatement, deleteStatement } from '../api';
import { useApp } from '../context/AppContext';

export const useStatements = () => {
    const { 
        statements, 
        setStatements, 
        setSelectedStatement, 
        selectedStatement,
        setTransactions, 
        setReport, 
        setLoading, 
        setError 
    } = useApp();
    
    const [statementFile, setStatementFile] = useState(null);
    const statementFileRef = useRef(null);

    const handleUploadStatement = async () => {
        if (!statementFile) return;
        setLoading(true);
        setError('');

        try {
            const created = await uploadStatement(statementFile);
            setStatements((prev) => [created.statement, ...prev]);
            setSelectedStatement(created.statement.id);
            setTransactions(created.transactions || []);
            setReport(null);
            setStatementFile(null);
            if (statementFileRef.current) {
                statementFileRef.current.value = '';
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteStatement = async (statementId) => {
        if (!confirm('¿Eliminar este estado y sus transacciones?')) return;
        try {
            await deleteStatement(statementId);
            setStatements((prev) => prev.filter((s) => s.id !== statementId));
            if (selectedStatement === statementId) {
                setSelectedStatement(null);
            }
        } catch (err) {
            setError(err.message);
        }
    };

    return {
        statements,
        statementFile,
        setStatementFile,
        statementFileRef,
        handleUploadStatement,
        handleDeleteStatement
    };
};
