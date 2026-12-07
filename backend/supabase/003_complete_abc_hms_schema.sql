-- ABC Hospital Management System (ABC HMS)
-- Complete Supabase PostgreSQL Schema (Departments, Doctors, Patients, Clinical Records, Treatments & Medical Bills)
-- Run this single script in your ABC HMS Supabase Dashboard -> SQL Editor

-- 1. Departments Table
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

-- 2. Doctors Table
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
  hospital_branch TEXT NOT NULL DEFAULT 'Main Hospital Campus',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  consultation_days TEXT NOT NULL DEFAULT 'Mon - Sat',
  opd_timings TEXT NOT NULL DEFAULT '09:00 AM - 05:00 PM',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Patients Table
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
  registration_date DATE DEFAULT CURRENT_DATE,
  insurance_provider TEXT NOT NULL DEFAULT '',
  insurance_number TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Consultations Table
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

-- 5. Prescriptions Table
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_name TEXT NOT NULL,
  prescription_date DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Prescription Medicines Table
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

-- 7. Laboratory Reports Table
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

-- 8. Laboratory Report Parameters Table
CREATE TABLE IF NOT EXISTS public.lab_report_parameters (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lab_report_id BIGINT NOT NULL REFERENCES public.lab_reports(id) ON DELETE CASCADE,
  parameter_name TEXT NOT NULL,
  measured_value TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT '',
  reference_range TEXT NOT NULL DEFAULT '',
  abnormal_flag TEXT NOT NULL DEFAULT 'normal' CHECK (abnormal_flag IN ('normal', 'high', 'low'))
);

-- 9. Imaging Reports Table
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

-- 10. Treatments Table
CREATE TABLE IF NOT EXISTS public.treatments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  treatment_code TEXT NOT NULL UNIQUE,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_name TEXT NOT NULL,
  treatment_type TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  treatment_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Planned', 'In Progress', 'Completed', 'Cancelled')),
  cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Medical Bills Table
CREATE TABLE IF NOT EXISTS public.medical_bills (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bill_number TEXT NOT NULL UNIQUE,
  patient_id BIGINT NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  treatment_id BIGINT REFERENCES public.treatments(id) ON DELETE SET NULL,
  bill_date DATE NOT NULL,
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  treatment_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  lab_charges NUMERIC(10, 2) NOT NULL DEFAULT 0,
  imaging_charges NUMERIC(10, 2) NOT NULL DEFAULT 0,
  medicine_charges NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'UPI',
  payment_status TEXT NOT NULL DEFAULT 'Paid' CHECK (payment_status IN ('Paid', 'Pending', 'Partially Paid', 'Insurance Claimed')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_departments_code ON public.departments(department_code);
CREATE INDEX IF NOT EXISTS idx_doctors_code ON public.doctors(doctor_code);
CREATE INDEX IF NOT EXISTS idx_doctors_department ON public.doctors(department_id);
CREATE INDEX IF NOT EXISTS idx_patients_hospital_id ON public.patients(hospital_patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_full_name ON public.patients(full_name);
CREATE INDEX IF NOT EXISTS idx_patients_created_at ON public.patients(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_consultations_patient ON public.consultations(patient_id, consultation_date DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON public.prescriptions(patient_id, prescription_date DESC);
CREATE INDEX IF NOT EXISTS idx_lab_reports_patient ON public.lab_reports(patient_id, report_date DESC);
CREATE INDEX IF NOT EXISTS idx_imaging_reports_patient ON public.imaging_reports(patient_id, imaging_date DESC);
CREATE INDEX IF NOT EXISTS idx_treatments_patient ON public.treatments(patient_id, treatment_date DESC);
CREATE INDEX IF NOT EXISTS idx_medical_bills_patient ON public.medical_bills(patient_id, bill_date DESC);

-- Enable Row Level Security (backend service_role key bypasses RLS; anon has no direct table access)
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescription_medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_report_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imaging_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_bills ENABLE ROW LEVEL SECURITY;

-- Grant schema, table, and sequence privileges to service_role
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
