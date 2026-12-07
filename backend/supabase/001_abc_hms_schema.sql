-- ABC Hospital Management System (ABC HMS)
-- Independent Supabase PostgreSQL Schema Migration
-- Run this script in your ABC HMS Supabase Dashboard -> SQL Editor

-- 1. Patients Table
CREATE TABLE IF NOT EXISTS public.patients (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hospital_patient_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  date_of_birth DATE,
  gender TEXT NOT NULL DEFAULT 'Other' CHECK (gender IN ('Male', 'Female', 'Other')),
  mobile_number TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  pin_code TEXT,
  blood_group TEXT,
  emergency_contact_name TEXT,
  emergency_contact_relation TEXT,
  emergency_contact_number TEXT,
  emergency_info TEXT,
  known_allergies TEXT NOT NULL DEFAULT 'None',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Consultations Table
CREATE TABLE IF NOT EXISTS public.consultations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_name TEXT NOT NULL,
  consultation_date DATE NOT NULL,
  symptoms TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  treatment_advice TEXT NOT NULL DEFAULT '',
  follow_up_recommendation TEXT NOT NULL DEFAULT '',
  next_appointment_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Prescriptions Table
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_name TEXT NOT NULL,
  prescription_date DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Prescription Medicines Table (multiple medicines per prescription)
CREATE TABLE IF NOT EXISTS public.prescription_medicines (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  prescription_id BIGINT NOT NULL REFERENCES public.prescriptions(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  frequency TEXT NOT NULL,
  morning BOOLEAN NOT NULL DEFAULT FALSE,
  afternoon BOOLEAN NOT NULL DEFAULT FALSE,
  night BOOLEAN NOT NULL DEFAULT FALSE,
  food_instruction TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT ''
);

-- 5. Laboratory Reports Table
CREATE TABLE IF NOT EXISTS public.lab_reports (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  laboratory_name TEXT NOT NULL DEFAULT 'ABC Hospital Central Clinical Laboratory',
  report_date DATE NOT NULL,
  results_summary TEXT NOT NULL DEFAULT '',
  verified_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Laboratory Report Parameters Table
CREATE TABLE IF NOT EXISTS public.lab_report_parameters (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lab_report_id BIGINT NOT NULL REFERENCES public.lab_reports(id) ON DELETE CASCADE,
  parameter_name TEXT NOT NULL,
  measured_value TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT '',
  reference_range TEXT NOT NULL DEFAULT '',
  abnormal_flag TEXT NOT NULL DEFAULT 'normal' CHECK (abnormal_flag IN ('normal', 'high', 'low'))
);

-- 7. Imaging Reports Table
CREATE TABLE IF NOT EXISTS public.imaging_reports (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  imaging_type TEXT NOT NULL,
  imaging_date DATE NOT NULL,
  radiologist_name TEXT NOT NULL DEFAULT '',
  report_text TEXT NOT NULL,
  findings TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for search and chronological patient history
CREATE INDEX IF NOT EXISTS idx_patients_hospital_id ON public.patients(hospital_patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_full_name ON public.patients(full_name);
CREATE INDEX IF NOT EXISTS idx_patients_created_at ON public.patients(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_consultations_patient ON public.consultations(patient_id, consultation_date DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON public.prescriptions(patient_id, prescription_date DESC);
CREATE INDEX IF NOT EXISTS idx_lab_reports_patient ON public.lab_reports(patient_id, report_date DESC);
CREATE INDEX IF NOT EXISTS idx_imaging_reports_patient ON public.imaging_reports(patient_id, imaging_date DESC);

-- Enable Row Level Security (service-role key in backend/.env bypasses RLS; public/anon has no direct table access)
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescription_medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_report_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imaging_reports ENABLE ROW LEVEL SECURITY;

-- Grant schema, table, and sequence privileges to service_role (for backend/.env secret key)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
