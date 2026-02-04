import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../db.js';

const router = Router();

const assignmentSchema = z
  .object({
    debtorId: z.string().uuid(),
    amount: z.number().optional(),
    percent: z.number().min(0).max(100).optional()
  })
  .refine((data) => data.amount !== undefined || data.percent !== undefined, {
    message: 'Provide amount or percent'
  });

router.post('/transactions/:id/assignments', async (req, res) => {
  const parsed = assignmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  let amount = parsed.data.amount;
  let percent = parsed.data.percent;

  if (amount === undefined && percent !== undefined) {
    const { data: txn, error: txnError } = await supabase
      .from('transactions')
      .select('amount')
      .eq('id', req.params.id)
      .single();

    if (txnError) {
      return res.status(500).json({ error: txnError.message });
    }

    amount = Number((txn.amount * (percent / 100)).toFixed(2));
  }

  if (amount === undefined) {
    return res.status(400).json({ error: 'Unable to resolve assignment amount' });
  }

  const { data, error } = await supabase
    .from('assignments')
    .insert({
      transaction_id: req.params.id,
      debtor_id: parsed.data.debtorId,
      amount,
      percent: percent ?? null
    })
    .select('*')
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(201).json({ assignment: data });
});

router.delete('/assignments/:id', async (req, res) => {
  const { error } = await supabase
    .from('assignments')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(204).send();
});

export default router;
