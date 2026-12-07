import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";

function createFakeSupabase() {
  const patients = [
    {
      id: 1,
      hospital_patient_id: "ABC-1001",
      full_name: "Aarav Sharma",
      gender: "Male",
      email: "aarav@example.org",
    },
  ];
  const consultations = [
    {
      id: 10,
      patient_id: 1,
      doctor_name: "Dr. Meera Nair",
      consultation_date: "2026-12-01",
      diagnosis: "Viral Fever",
      description: "Observed mild pyrexia",
    },
  ];
  const prescriptions = [];
  const labReports = [
    {
      id: 20,
      patient_id: 1,
      test_name: "CBC",
      laboratory_name: "ABC Central Lab",
      report_date: "2026-12-01",
      results_summary: "Within normal range",
      verified_by: "Dr. Harish Menon",
      lab_report_parameters: [],
    },
  ];
  const imagingReports = [];
  const departments = [
    { id: 1, department_code: "DEPT-MED", name: "General Medicine", default_avg_minutes: 15, is_active: true },
  ];
  const doctors = [
    {
      id: 1,
      doctor_code: "DOC-101",
      department_id: 1,
      department_name: "General Medicine",
      name: "Dr. Meera Nair",
      specialization: "Internal Medicine",
      registration_number: "KMC-41208",
      is_active: true,
    },
  ];

  const tables = {
    patients,
    consultations,
    prescriptions,
    lab_reports: labReports,
    imaging_reports: imagingReports,
    departments,
    doctors,
  };

  return {
    consultations,
    from(table) {
      let rows = [...(tables[table] || [])];
      const filters = [];
      let singleMode = null;

      const api = {
        select() {
          return api;
        },
        eq(col, val) {
          filters.push((r) => r[col] === val);
          return api;
        },
        ilike(col, val) {
          filters.push((r) => String(r[col] || "").toLowerCase() === String(val || "").toLowerCase());
          return api;
        },
        order() {
          return api;
        },
        maybeSingle() {
          singleMode = "maybeSingle";
          return api;
        },
        single() {
          singleMode = "single";
          return api;
        },
        insert(payload) {
          const rec = { id: rows.length + 100, ...(Array.isArray(payload) ? payload[0] : payload) };
          tables[table].push(rec);
          rows = [rec];
          return api;
        },
        then(resolve) {
          const matched = rows.filter((r) => filters.every((fn) => fn(r)));
          if (singleMode === "maybeSingle") {
            return Promise.resolve(resolve({ data: matched[0] || null, error: null }));
          }
          if (singleMode === "single") {
            return Promise.resolve(resolve({ data: matched[0] || null, error: null }));
          }
          return Promise.resolve(resolve({ data: matched, error: null }));
        },
      };
      return api;
    },
  };
}

test("ABC HMS /api/medirelay/export requires valid API key and exports MediRelay-compatible records", async () => {
  const supabase = createFakeSupabase();
  const app = createApp({
    supabase,
    config: {
      hospitalCode: "ABC-HMS-01",
      hmsConnectorApiKey: "secret_abc_key",
      medirelayBaseUrl: "http://127.0.0.1:9",
      medirelayConnectorKey: "",
      corsOrigins: ["*"],
    },
  });

  const server = await new Promise((r) => {
    const s = app.listen(0, "127.0.0.1", () => r(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const unauth = await fetch(`${baseUrl}/api/medirelay/export`);
    assert.equal(unauth.status, 401);

    const bad = await fetch(`${baseUrl}/api/medirelay/export`, {
      headers: { "x-hms-api-key": "wrong" },
    });
    assert.equal(bad.status, 401);

    const okRes = await fetch(`${baseUrl}/api/medirelay/export`, {
      headers: { "x-hms-api-key": "secret_abc_key" },
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();

    assert.equal(data.ok, true);
    assert.equal(data.source_system, "ABC Hospital Management System");
    assert.equal(data.departments.length, 1);
    assert.equal(data.departments[0].external_id, "DEPT-MED");
    assert.equal(data.doctors.length, 1);
    assert.equal(data.doctors[0].external_id, "DOC-101");
    assert.equal(data.doctors[0].department_external_id, "DEPT-MED");
    assert.equal(data.patients.length, 1);
    assert.equal(data.patients[0].medi_relay_id, "ABC-1001");
    assert.equal(data.patients[0].consultations[0].observations, "Observed mild pyrexia");
    assert.equal(data.patients[0].lab_reports[0].observations, "Within normal range");
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test("ABC HMS /api/medirelay/opd-options & consultation validation enforce MediRelay connector verification", async () => {
  const supabase = createFakeSupabase();
  // Start a minimal mock MediRelay OPD server on ephemeral port
  const http = await import("node:http");
  const mockMr = http.createServer((req, res) => {
    if (req.headers["x-hms-connector-key"] !== "mr_hms_test_tok") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "Invalid connector token" }));
      return;
    }
    if (req.url.startsWith("/api/hospital/hms-opd/options")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          hospital_id: "HOSP-001",
          hospital_name: "City Care Hospital",
          departments: [{ id: "dept-1", name: "General Medicine" }],
          doctors: [{ id: "doc-1", name: "Dr. Meera Nair", department_id: "dept-1", is_active: true }],
        })
      );
      return;
    }
    if (req.url === "/api/hospital/hms-opd/consultations/validate") {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        const body = JSON.parse(raw || "{}");
        if (body.department_id === "dept-1" && body.doctor_id === "doc-1") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              ok: true,
              valid: true,
              hospital_id: "HOSP-001",
              department_id: "dept-1",
              doctor_id: "doc-1",
              department: { id: "dept-1", name: "General Medicine" },
              doctor: { id: "doc-1", name: "Dr. Meera Nair" },
            })
          );
        } else {
          res.writeHead(403, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Doctor does not belong to department/hospital." }));
        }
      });
    }
  });
  await new Promise((r) => mockMr.listen(0, "127.0.0.1", r));
  const mrBase = `http://127.0.0.1:${mockMr.address().port}`;

  const app = createApp({
    supabase,
    config: {
      hospitalCode: "ABC-HMS-01",
      hmsConnectorApiKey: "secret_abc_key",
      medirelayBaseUrl: mrBase,
      medirelayConnectorKey: "mr_hms_test_tok",
      corsOrigins: ["*"],
    },
  });
  const server = await new Promise((r) => {
    const s = app.listen(0, "127.0.0.1", () => r(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const optRes = await fetch(`${baseUrl}/api/medirelay/opd-options`);
    assert.equal(optRes.status, 200);
    const optJson = await optRes.json();
    assert.equal(optJson.ok, true);
    assert.equal(optJson.departments.length, 1);
    assert.equal(optJson.doctors[0].name, "Dr. Meera Nair");

    // Reject invalid doctor/department pairing
    const badConsult = await fetch(`${baseUrl}/api/patients/ABC-1001/consultations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        department_id: "dept-1",
        doctor_id: "wrong-doc",
        consultation_date: "2026-12-06",
        diagnosis: "Check",
      }),
    });
    assert.equal(badConsult.status, 403);

    // Accept valid pairing and attach MediRelay IDs
    const goodConsult = await fetch(`${baseUrl}/api/patients/ABC-1001/consultations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        department_id: "dept-1",
        doctor_id: "doc-1",
        consultation_date: "2026-12-06",
        diagnosis: "Follow-up",
      }),
    });
    assert.equal(goodConsult.status, 201);
    const gcJson = await goodConsult.json();
    assert.equal(gcJson.medirelay_validation.medirelay_hospital_id, "HOSP-001");
    assert.equal(gcJson.consultation.medirelay_doctor_id, "doc-1");
  } finally {
    await new Promise((r) => server.close(r));
    await new Promise((r) => mockMr.close(r));
  }
});

test("ABC HMS GET /api/medirelay/sync enforces ABC_HMS_API_KEY and returns mapped JSON", async () => {
  const supabase = createFakeSupabase();
  const app = createApp({
    supabase,
    config: {
      hospitalCode: "ABC-HMS-01",
      abcHmsApiKey: "abc_sync_secret_key",
      hmsConnectorApiKey: "unused",
      medirelayBaseUrl: "http://127.0.0.1:9",
      medirelayConnectorKey: "",
      corsOrigins: ["*"],
    },
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Missing API key -> 401
    const noKeyRes = await fetch(`${baseUrl}/api/medirelay/sync`);
    assert.equal(noKeyRes.status, 401);

    // 2. Invalid API key -> 401
    const badKeyRes = await fetch(`${baseUrl}/api/medirelay/sync`, {
      headers: { "x-hms-api-key": "wrong-key" },
    });
    assert.equal(badKeyRes.status, 401);

    // 3. Valid key via x-hms-api-key, x-api-key, and Authorization: Bearer
    for (const headers of [
      { "x-hms-api-key": "abc_sync_secret_key" },
      { "x-api-key": "abc_sync_secret_key" },
      { Authorization: "Bearer abc_sync_secret_key" },
    ]) {
      const okRes = await fetch(`${baseUrl}/api/medirelay/sync`, { headers });
      assert.equal(okRes.status, 200);
      const data = await okRes.json();

      assert.equal(data.source_system, "ABC Hospital Management System");
      assert.equal(data.departments.length, 1);
      assert.deepEqual(Object.keys(data.departments[0]), [
        "external_hms_id",
        "name",
        "code",
        "default_avg_minutes",
        "is_active",
      ]);
      assert.equal(data.departments[0].external_hms_id, "DEPT-MED");

      assert.equal(data.doctors.length, 1);
      assert.equal(data.doctors[0].external_hms_id, "DOC-101");
      assert.equal(data.doctors[0].department_external_id, "DEPT-MED");

      assert.equal(data.mappings.length, 1);
      assert.equal(data.mappings[0].external_mapping_id, "MAP-DOC-101-DEPT-MED");
      assert.equal(data.mappings[0].doctor_external_id, "DOC-101");
      assert.equal(data.mappings[0].department_external_id, "DEPT-MED");
      assert.equal(data.mappings[0].is_primary, true);

      assert.equal(data.patients.length, 1);
      const pat = data.patients[0];
      assert.equal(pat.external_hms_id, "ABC-1001");
      assert.equal(pat.medi_relay_id, null);
      assert.equal(pat.full_name, "Aarav Sharma");
      assert.equal("email" in pat, false);
      assert.equal(pat.consultations[0].external_hms_id, "ABC-CONS-10");
      assert.equal(pat.consultations[0].observations, "Observed mild pyrexia");
      assert.equal(pat.lab_reports[0].external_hms_id, "ABC-LAB-20");
    }
  } finally {
    await new Promise((r) => server.close(r));
  }
});
