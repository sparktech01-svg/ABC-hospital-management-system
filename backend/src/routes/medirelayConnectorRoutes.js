import crypto from "node:crypto";
import express from "express";

function safeKeyEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Validates selected (department_id, doctor_id) against MediRelay's authorized OPD API
 * so ABC HMS never persists cross-hospital, unmapped, or inactive doctor selections.
 */
export async function validateConsultationWithMediRelay(config, selection) {
  const departmentId = String(selection?.department_id || "").trim();
  const doctorId = String(selection?.doctor_id || "").trim();
  if (!departmentId || !doctorId) {
    return { ok: false, status: 400, error: "Both department_id and doctor_id are required." };
  }

  if (!config.medirelayConnectorKey) {
    return {
      ok: false,
      status: 503,
      error: "MEDIRELAY_CONNECTOR_KEY is not configured in ABC HMS backend/.env.",
    };
  }

  const resp = await fetch(`${config.medirelayBaseUrl}/api/hospital/hms-opd/consultations/validate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hms-connector-key": config.medirelayConnectorKey,
    },
    body: JSON.stringify({ department_id: departmentId, doctor_id: doctorId }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    return {
      ok: false,
      status: resp.status || 400,
      error: data.error || "MediRelay rejected doctor/department selection.",
    };
  }

  return {
    ok: true,
    hospital_id: data.hospital_id,
    department_id: data.department_id,
    doctor_id: data.doctor_id,
    department: data.department,
    doctor: data.doctor,
  };
}

function extractApiKey(req) {
  const hmsHeader = req.headers["x-hms-api-key"];
  if (typeof hmsHeader === "string" && hmsHeader.trim()) {
    return hmsHeader.trim();
  }
  const apiKeyHeader = req.headers["x-api-key"];
  if (typeof apiKeyHeader === "string" && apiKeyHeader.trim()) {
    return apiKeyHeader.trim();
  }
  const authHeader = String(req.headers.authorization || "").trim();
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (bearerMatch && bearerMatch[1]) {
    return bearerMatch[1].trim();
  }
  return "";
}

function belongsToHospital(row, hospitalCode) {
  if (!row || typeof row !== "object") return false;
  if (row.hospital_code && String(row.hospital_code).trim().toUpperCase() !== hospitalCode.toUpperCase()) {
    return false;
  }
  return true;
}

export function createMediRelayConnectorRouter({ supabase, config, loadFullPatientRecord }) {
  const router = express.Router();

  /**
   * Protected MediRelay Sync Endpoint.
   * Authenticates via ABC_HMS_API_KEY (x-hms-api-key, x-api-key, or Authorization: Bearer)
   * and returns ABC HMS departments, doctors, mappings, and patients from Supabase.
   */
  router.get("/sync", async (req, res) => {
    try {
      const expectedKey = String(config.abcHmsApiKey || "").trim();
      if (!expectedKey) {
        return res.status(503).json({
          ok: false,
          error: "ABC_HMS_API_KEY is not configured in ABC HMS backend/.env.",
        });
      }

      const providedKey = extractApiKey(req);
      if (!providedKey || !safeKeyEqual(providedKey, expectedKey)) {
        return res.status(401).json({
          ok: false,
          error: "Unauthorized: Missing or invalid ABC_HMS_API_KEY.",
        });
      }

      const [deptRes, docRes, patientRes] = await Promise.all([
        supabase.from("departments").select("*").order("id", { ascending: true }),
        supabase.from("doctors").select("*").order("id", { ascending: true }),
        supabase.from("patients").select("*").order("id", { ascending: true }),
      ]);

      if (deptRes.error) {
        return res.status(500).json({
          ok: false,
          error: `Database error querying departments: ${deptRes.error.message}`,
        });
      }
      if (docRes.error) {
        return res.status(500).json({
          ok: false,
          error: `Database error querying doctors: ${docRes.error.message}`,
        });
      }
      if (patientRes.error) {
        return res.status(500).json({
          ok: false,
          error: `Database error querying patients: ${patientRes.error.message}`,
        });
      }

      const hospitalDepts = (deptRes.data || []).filter((d) =>
        belongsToHospital(d, config.hospitalCode)
      );
      const deptById = new Map(hospitalDepts.map((d) => [d.id, d]));

      const departments = hospitalDepts.map((d) => {
        const externalId = d.department_code || `ABC-DEPT-${d.id}`;
        return {
          external_hms_id: externalId,
          name: d.name,
          code: d.department_code || null,
          default_avg_minutes: d.default_avg_minutes ?? 15,
          is_active: d.is_active !== false,
        };
      });

      const hospitalDocs = (docRes.data || []).filter(
        (doc) => belongsToHospital(doc, config.hospitalCode) && deptById.has(doc.department_id)
      );

      const doctors = hospitalDocs.map((doc) => {
        const dept = deptById.get(doc.department_id);
        const deptExternalId = dept.department_code || `ABC-DEPT-${dept.id}`;
        return {
          external_hms_id: doc.doctor_code || `ABC-DOC-${doc.id}`,
          name: doc.name,
          department_external_id: deptExternalId,
          department_name: dept.name || doc.department_name || null,
          specialization: doc.specialization || null,
          qualification: doc.qualification || null,
          registration_number: doc.registration_number || null,
          phone: doc.phone || null,
          email: doc.email || null,
          is_active: doc.is_active !== false,
        };
      });

      // Mappings derived directly from doctors.department_id -> departments.id foreign key
      const mappings = hospitalDocs.map((doc) => {
        const dept = deptById.get(doc.department_id);
        const docExternalId = doc.doctor_code || `ABC-DOC-${doc.id}`;
        const deptExternalId = dept.department_code || `ABC-DEPT-${dept.id}`;
        return {
          external_mapping_id: `MAP-${docExternalId}-${deptExternalId}`,
          doctor_external_id: docExternalId,
          department_external_id: deptExternalId,
          department_name: dept.name || doc.department_name || null,
          is_primary: true,
          is_active: doc.is_active !== false && dept.is_active !== false,
        };
      });

      const hospitalPatients = (patientRes.data || []).filter(
        (p) =>
          belongsToHospital(p, config.hospitalCode) &&
          /^ABC-/i.test(String(p.hospital_patient_id || "").trim())
      );

      const patients = await Promise.all(
        hospitalPatients.map(async (row) => {
          const full = await loadFullPatientRecord(supabase, row);
          return {
            external_hms_id: full.hospital_patient_id,
            medi_relay_id: full.medi_relay_id || null,
            full_name: full.full_name,
            date_of_birth: full.date_of_birth || null,
            gender: full.gender || "Other",
            mobile_number: full.mobile_number || null,
            blood_group: full.blood_group || null,
            known_allergies: full.known_allergies || "None",
            consultations: (full.consultations || []).map((c) => ({
              external_hms_id: `ABC-CONS-${c.id}`,
              doctor_name: c.doctor_name,
              consultation_date: c.consultation_date,
              symptoms: c.symptoms || "",
              diagnosis: c.diagnosis,
              observations: c.description || "",
              treatment_advice: c.treatment_advice || "",
              follow_up_recommendation: c.follow_up_recommendation || "",
              next_appointment_date: c.next_appointment_date || null,
            })),
            lab_reports: (full.lab_reports || []).map((l) => ({
              external_hms_id: `ABC-LAB-${l.id}`,
              test_name: l.test_name,
              laboratory_name: l.laboratory_name,
              report_date: l.report_date,
              observations: l.results_summary || "",
              verified_by: l.verified_by || "",
              parameters: (l.parameters || []).map((param) => ({
                parameter_name: param.parameter_name,
                measured_value: param.measured_value,
                unit: param.unit || "",
                reference_range: param.reference_range || "",
                abnormal_flag: param.abnormal_flag || "normal",
              })),
            })),
            prescriptions: (full.prescriptions || []).map((rx) => ({
              external_hms_id: `ABC-RX-${rx.id}`,
              doctor_name: rx.doctor_name,
              prescription_date: rx.prescription_date,
              notes: rx.notes || "",
              medicines: (rx.medicines || []).map((m) => ({
                medicine_name: m.medicine_name,
                dosage: m.dosage,
                frequency: m.frequency,
                morning: Boolean(m.morning),
                afternoon: Boolean(m.afternoon),
                night: Boolean(m.night),
                food_instruction: m.food_instruction || "",
                duration: m.duration,
                instructions: m.instructions || "",
              })),
            })),
            imaging_reports: (full.imaging_reports || []).map((img) => ({
              external_hms_id: `ABC-IMG-${img.id}`,
              imaging_type: img.imaging_type,
              imaging_date: img.imaging_date,
              radiologist_name: img.radiologist_name || "",
              report_text: img.report_text || "",
              findings: img.findings || "",
            })),
          };
        })
      );

      return res.json({
        source_system: "ABC Hospital Management System",
        departments,
        doctors,
        mappings,
        patients,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err?.message || "Failed to synchronize ABC HMS records.",
      });
    }
  });

  /**
   * Outbound Export Endpoint called by MediRelay's Integration Connector.
   * Authenticated strictly via `x-hms-api-key` / `Authorization: Bearer`.
   */
  router.get("/export", async (req, res, next) => {
    try {
      const providedKey =
        req.headers["x-hms-api-key"] ||
        req.headers["x-api-key"] ||
        String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");

      if (!config.hmsConnectorApiKey) {
        return res.status(503).json({
          ok: false,
          error: "HMS_CONNECTOR_API_KEY is not configured on ABC HMS backend.",
        });
      }

      if (!safeKeyEqual(String(providedKey || "").trim(), config.hmsConnectorApiKey)) {
        return res.status(401).json({
          ok: false,
          error: "Unauthorized: Invalid or missing ABC HMS connector API key.",
        });
      }

      const { data: patientRows, error: pErr } = await supabase
        .from("patients")
        .select("*")
        .order("id", { ascending: true });
      if (pErr) throw pErr;

      const patients = await Promise.all(
        (patientRows || []).map(async (row) => {
          const full = await loadFullPatientRecord(supabase, row);
          return {
            ...full,
            medi_relay_id: full.hospital_patient_id,
            consultations: (full.consultations || []).map((c) => ({
              ...c,
              observations: c.description || "",
            })),
            lab_reports: (full.lab_reports || []).map((l) => ({
              ...l,
              observations: l.results_summary || "",
            })),
          };
        })
      );

      // Include departments & doctors if ABC HMS has 002_medirelay_connector tables populated (never fabricate fake rows)
      let departments = [];
      let doctors = [];
      const [deptRes, docRes] = await Promise.all([
        supabase.from("departments").select("*").order("name", { ascending: true }),
        supabase.from("doctors").select("*").order("name", { ascending: true }),
      ]);
      if (!deptRes.error && Array.isArray(deptRes.data)) {
        departments = deptRes.data.map((d) => ({
          external_id: d.department_code || d.external_hms_id || `ABC-DEPT-${d.id}`,
          name: d.name,
          code: d.department_code || d.code || null,
          description: d.description || null,
          default_avg_minutes: d.default_avg_minutes || 12,
          is_active: d.is_active !== false,
        }));
      }
      if (!docRes.error && Array.isArray(docRes.data)) {
        const deptById = new Map((deptRes.data || []).map((d) => [d.id, d]));
        doctors = docRes.data.map((doc) => {
          const dept = deptById.get(doc.department_id);
          return {
            external_id: doc.doctor_code || doc.external_hms_id || `ABC-DOC-${doc.id}`,
            name: doc.name,
            department_external_id: dept
              ? dept.department_code || dept.external_hms_id || `ABC-DEPT-${dept.id}`
              : null,
            department_name: dept ? dept.name : doc.department_name || doc.specialization || null,
            specialization: doc.specialization || null,
            qualification: doc.qualification || null,
            registration_number: doc.registration_number || null,
            phone: doc.phone || null,
            email: doc.email || null,
            is_active: doc.is_active !== false,
          };
        });
      }

      return res.json({
        ok: true,
        source_system: "ABC Hospital Management System",
        hospital_code: config.hospitalCode,
        schema_version: "2026.1-REST",
        exported_at: new Date().toISOString(),
        patient_count: patients.length,
        departments,
        doctors,
        patients,
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * Inbound OPD Proxy Endpoint for ABC HMS frontend -> calls MediRelay with backend-only connector key.
   */
  router.get("/opd-options", async (req, res) => {
    if (!config.medirelayConnectorKey) {
      return res.json({
        ok: false,
        configured: false,
        departments: [],
        doctors: [],
        error: "MEDIRELAY_CONNECTOR_KEY not configured in ABC HMS backend/.env yet.",
      });
    }

    const departmentId = String(req.query.department_id || "").trim();
    const qs = departmentId ? `?department_id=${encodeURIComponent(departmentId)}` : "";

    try {
      const upstream = await fetch(
        `${config.medirelayBaseUrl}/api/hospital/hms-opd/options${qs}`,
        {
          method: "GET",
          headers: { "x-hms-connector-key": config.medirelayConnectorKey },
        }
      );
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || !data.ok) {
        return res.status(upstream.status || 502).json({
          ok: false,
          configured: true,
          departments: [],
          doctors: [],
          error: data.error || "Unable to retrieve departments & doctors from MediRelay.",
        });
      }
      return res.json({ ...data, configured: true });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        configured: true,
        departments: [],
        doctors: [],
        error: `Could not reach MediRelay at ${config.medirelayBaseUrl}: ${err.message}`,
      });
    }
  });

  return router;
}
