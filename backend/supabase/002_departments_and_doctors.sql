-- ABC Hospital Management System (ABC HMS)
-- Migration 002: Departments, Doctors, and Patient Insurance/Registration Columns
-- Run this script in your ABC HMS Supabase Dashboard -> SQL Editor

-- 1. Optional insurance/registration metadata on patients (from Kaggle patients.csv)
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS registration_date DATE,
  ADD COLUMN IF NOT EXISTS insurance_provider TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS insurance_number TEXT NOT NULL DEFAULT '';

-- 2. Departments Table
CREATE TABLE IF NOT EXISTS public.departments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  department_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  floor_location TEXT NOT NULL DEFAULT '',
  head_of_department TEXT NOT NULL DEFAULT '',
  default_avg_minutes INTEGER NOT NULL DEFAULT 15,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Doctors Table
CREATE TABLE IF NOT EXISTS public.doctors (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doctor_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  department_id BIGINT NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  department_name TEXT NOT NULL,
  specialization TEXT NOT NULL,
  qualification TEXT NOT NULL DEFAULT '',
  registration_number TEXT NOT NULL UNIQUE,
  years_experience INTEGER NOT NULL DEFAULT 0,
  hospital_branch TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  consultation_days TEXT NOT NULL DEFAULT 'Mon - Sat',
  opd_timings TEXT NOT NULL DEFAULT '09:00 AM - 05:00 PM',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_departments_code ON public.departments(department_code);
CREATE INDEX IF NOT EXISTS idx_doctors_code ON public.doctors(doctor_code);
CREATE INDEX IF NOT EXISTS idx_doctors_department ON public.doctors(department_id);
CREATE INDEX IF NOT EXISTS idx_doctors_name ON public.doctors(name);

-- Enable RLS & grant privileges to service_role
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

NOTIFY pgrst, 'reload schema';
