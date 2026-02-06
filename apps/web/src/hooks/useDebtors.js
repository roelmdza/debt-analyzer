import { useState } from 'react';
import { createDebtor, deleteDebtor, updateDebtor } from '../api';
import { useApp } from '../context/AppContext';

export const useDebtors = () => {
    const { debtors, setDebtors } = useApp();
    const [newDebtor, setNewDebtor] = useState({ name: '' });

    const handleCreateDebtor = async () => {
        if (!newDebtor.name) return;
        const created = await createDebtor(newDebtor);
        setDebtors((prev) => [...prev, created]);
        setNewDebtor({ name: '' });
    };

    const handleDeleteDebtor = async (id) => {
        await deleteDebtor(id);
        setDebtors((prev) => prev.filter((debtor) => debtor.id !== id));
    };

    const handleUpdateDebtor = async (id, updates) => {
        const updated = await updateDebtor(id, updates);
        setDebtors((prev) => prev.map((debtor) => (debtor.id === id ? updated : debtor)));
    };

    return {
        debtors,
        newDebtor,
        setNewDebtor,
        handleCreateDebtor,
        handleDeleteDebtor,
        handleUpdateDebtor
    };
};
