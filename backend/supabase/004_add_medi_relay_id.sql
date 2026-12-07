-- ABC Hospital Management System (ABC HMS)
-- Migration 004: Minimum required column for MediRelay patient ID mapping
-- Run this in your ABC HMS Supabase Dashboard -> SQL Editor

ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS medi_relay_id TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_patients_medi_relay_id
  ON public.patients(medi_relay_id);

NOTIFY pgrst, 'reload schema';
