import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../db.js';

const router = Router();

const debtorSchema = z.object({
  name: z.string().min(1),
  notes: z.string().optional().or(z.literal(''))
});

router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('debtors')
    .select('id, name, notes, created_at')
    .order('name', { ascending: true });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ debtors: data });
});

router.post('/', async (req, res) => {
  const parsed = debtorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const { data, error } = await supabase
    .from('debtors')
    .insert({
      name: parsed.data.name,
      notes: parsed.data.notes || null
    })
    .select('id, name, notes, created_at')
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(201).json({ debtor: data });
});

router.patch('/:id', async (req, res) => {
  const parsed = debtorSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const updates = {
    ...parsed.data,
    notes: parsed.data.notes === '' ? null : parsed.data.notes
  };

  const { data, error } = await supabase
    .from('debtors')
    .update(updates)
    .eq('id', req.params.id)
    .select('id, name, notes, created_at')
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ debtor: data });
});

router.delete('/:id', async (req, res) => {
  const { error } = await supabase
    .from('debtors')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(204).send();
});

export default router;
