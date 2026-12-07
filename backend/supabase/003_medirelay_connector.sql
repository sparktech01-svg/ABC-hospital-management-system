-- ABC Hospital Management System (ABC HMS)
-- Migration 003: MediRelay Connector OPD Consultation Tracking Columns
-- Run AFTER 001_abc_hms_schema.sql and 002_departments_and_doctors.sql
-- in your separate ABC HMS Supabase Dashboard -> SQL Editor.

ALTER TABLE IF EXISTS public.consultations
  ADD COLUMN IF NOT EXISTS medirelay_hospital_id TEXT,
  ADD COLUMN IF NOT EXISTS medirelay_department_id TEXT,
  ADD COLUMN IF NOT EXISTS medirelay_doctor_id TEXT,
  ADD COLUMN IF NOT EXISTS department_name TEXT;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

NOTIFY pgrst, 'reload schema';
