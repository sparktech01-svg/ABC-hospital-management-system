import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import {
  ensureDepartmentsAndDoctorsInSupabase,
  ensureInitialDatasetInSupabase,
} from "../src/db/seedSupabase.js";
import { createSupabaseAdminClient } from "../src/db/supabaseClient.js";

async function startTestServer() {
  const supabase = createSupabaseAdminClient(env.supabaseUrl, env.supabaseServiceRoleKey);
  await ensureInitialDatasetInSupabase(supabase);
  await ensureDepartmentsAndDoctorsInSupabase(supabase);
  const app = createApp({ supabase, config: env });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    supabase,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test("Patients, departments, and doctors exist in Supabase", async () => {
  const ctx = await startTestServer();
  try {
    const [patRes, deptRes, docRes] = await Promise.all([
      fetch(`${ctx.baseUrl}/api/patients`),
      fetch(`${ctx.baseUrl}/api/departments`),
      fetch(`${ctx.baseUrl}/api/doctors`),
    ]);
    assert.equal(patRes.status, 200);
    assert.equal(deptRes.status, 200);
    assert.equal(docRes.status, 200);

    const patData = await patRes.json();
    const deptData = await deptRes.json();
    const docData = await docRes.json();
    assert.equal(patData.ok, true);
    assert.ok(patData.patients.length > 0);
    assert.ok(deptData.departments.length > 0);
    assert.ok(docData.doctors.length > 0);
  } finally {
    await ctx.close();
  }
});

test("Register patient, edit details, create medical records, and verify dashboard stats", async () => {
  const ctx = await startTestServer();
  let createdPatientId = null;

  try {
    // 1. Register new patient
    const regRes = await fetch(`${ctx.baseUrl}/api/patients`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "Test Verification Patient",
        date_of_birth: "1995-04-10",
        gender: "Female",
        mobile_number: "9800011223",
        email: "test.patient@example.org",
        address: "10 MG Road, Bengaluru",
        blood_group: "O+",
        emergency_contact_name: "Test Contact",
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    createdPatientId = regData.patient.hospital_patient_id;
    assert.match(createdPatientId, /^ABC-\d{4,}$/);

    // 2. Search patient by ID and name
    const searchRes = await fetch(
      `${ctx.baseUrl}/api/patients?search=${encodeURIComponent(createdPatientId)}`
    );
    assert.equal(searchRes.status, 200);
    const searchData = await searchRes.json();
    assert.equal(searchData.patients.length, 1);

    // 3. Edit patient info
    const editRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: "Bengaluru",
        known_allergies: "Latex",
      }),
    });
    assert.equal(editRes.status, 200);
    const editData = await editRes.json();
    assert.equal(editData.patient.city, "Bengaluru");
    assert.equal(editData.patient.known_allergies, "Latex");

    // 4. Add Consultation
    const cRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}/consultations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doctor_name: "Dr. Meera Nair",
        consultation_date: "2026-12-05",
        diagnosis: "Tension Headache",
        description: "Mild bilateral temporal headache, BP 118/76 mmHg.",
      }),
    });
    assert.equal(cRes.status, 201);

    // 5. Add Prescription with multiple medicines
    const rxRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}/prescriptions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doctor_name: "Dr. Meera Nair",
        prescription_date: "2026-12-05",
        medicines: [
          {
            medicine_name: "Paracetamol",
            dosage: "500 mg",
            frequency: "Twice daily",
            duration: "3 days",
            instructions: "After food",
          },
          {
            medicine_name: "Magnesium Glycinate",
            dosage: "200 mg",
            frequency: "Once at night",
            duration: "14 days",
            instructions: "Before sleep",
          },
        ],
      }),
    });
    assert.equal(rxRes.status, 201);
    const rxData = await rxRes.json();
    assert.equal(rxData.prescription.medicines.length, 2);

    // 6. Add Lab Report
    const labRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}/lab-reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        test_name: "CBC Panel",
        report_date: "2026-12-05",
        results_summary: "Within normal range",
        parameters: [
          {
            parameter_name: "Hemoglobin",
            measured_value: "13.4",
            unit: "g/dL",
            reference_range: "12.0 - 15.5",
            abnormal_flag: "normal",
          },
        ],
      }),
    });
    assert.equal(labRes.status, 201);

    // 7. Add Imaging Report
    const imgRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}/imaging-reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imaging_type: "CT Head Plain",
        imaging_date: "2026-12-05",
        report_text: "Non-contrast CT scan of brain",
        findings: "No acute intracranial hemorrhage or mass effect.",
      }),
    });
    assert.equal(imgRes.status, 201);

    // 8. Verify patient chart & dashboard stats
    const chartRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}`);
    assert.equal(chartRes.status, 200);
    const chartData = await chartRes.json();
    assert.equal(chartData.patient.consultations.length, 1);
    assert.equal(chartData.patient.prescriptions.length, 1);
    assert.equal(chartData.patient.lab_reports.length, 1);
    assert.equal(chartData.patient.imaging_reports.length, 1);

    const dashRes = await fetch(`${ctx.baseUrl}/api/dashboard`);
    assert.equal(dashRes.status, 200);
    const dashData = await dashRes.json();
    assert.ok(dashData.stats.totalPatients >= 5);
    assert.ok(dashData.stats.todaysRegistrations >= 1);

    // 9. Verify departments and doctors endpoints
    const deptRes = await fetch(`${ctx.baseUrl}/api/departments`);
    assert.equal(deptRes.status, 200);
    const deptData = await deptRes.json();
    assert.ok(deptData.departments.length >= 3);

    const docRes = await fetch(`${ctx.baseUrl}/api/doctors`);
    assert.equal(docRes.status, 200);
    const docData = await docRes.json();
    assert.ok(docData.doctors.length >= 8);
    assert.ok(docData.doctors[0]?.department_name);

    // 10. Add Treatment & Medical Bill
    const trtRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}/treatments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doctor_name: "Dr. Meera Nair",
        treatment_type: "Outpatient Observation",
        treatment_date: "2026-12-06",
        status: "Completed",
        cost: 750,
        description: "Short observation and vitals check",
      }),
    });
    assert.equal(trtRes.status, 201);
    const trtData = await trtRes.json();

    const billRes = await fetch(`${ctx.baseUrl}/api/patients/${createdPatientId}/bills`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bill_date: "2026-12-06",
        treatment_id: trtData.treatment.id,
        consultation_fee: 600,
        treatment_cost: 750,
        lab_charges: 400,
        imaging_charges: 0,
        medicine_charges: 250,
        payment_method: "UPI",
        payment_status: "Pending",
      }),
    });
    assert.equal(billRes.status, 201);
    const billData = await billRes.json();
    assert.equal(Number(billData.bill.total_amount), 2000);

    const payRes = await fetch(`${ctx.baseUrl}/api/bills/${billData.bill.bill_number}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_status: "Paid" }),
    });
    assert.equal(payRes.status, 200);
    const payData = await payRes.json();
    assert.equal(payData.bill.payment_status, "Paid");
  } finally {
    if (createdPatientId) {
      await ctx.supabase
        .from("patients")
        .delete()
        .eq("hospital_patient_id", createdPatientId);
    }
    await ctx.close();
  }
});
