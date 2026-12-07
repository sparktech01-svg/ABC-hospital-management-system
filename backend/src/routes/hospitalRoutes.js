import express from "express";
import { generateNextHospitalPatientId } from "../db/supabaseClient.js";
import { validateConsultationWithMediRelay } from "./medirelayConnectorRoutes.js";

const VALID_GENDERS = new Set(["Male", "Female", "Other"]);
const VALID_ABNORMAL_FLAGS = new Set(["normal", "high", "low"]);

function cleanText(value, fallback = "") {
  if (value === null || value === undefined) return fallback;
  return String(value).trim();
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function getTodayDateBoundsIso() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

async function findPatientByIdentifier(supabase, identifier) {
  const raw = cleanText(identifier);
  if (!raw) return null;

  const query = /^\d+$/.test(raw)
    ? supabase.from("patients").select("*").eq("id", Number.parseInt(raw, 10)).maybeSingle()
    : supabase.from("patients").select("*").ilike("hospital_patient_id", raw).maybeSingle();

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function loadFullPatientRecord(supabase, patientRow) {
  const [consultRes, rxRes, labRes, imgRes, trtRes, billRes] = await Promise.all([
    supabase
      .from("consultations")
      .select("*")
      .eq("patient_id", patientRow.id)
      .order("consultation_date", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("prescriptions")
      .select("*, prescription_medicines(*)")
      .eq("patient_id", patientRow.id)
      .order("prescription_date", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("lab_reports")
      .select("*, lab_report_parameters(*)")
      .eq("patient_id", patientRow.id)
      .order("report_date", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("imaging_reports")
      .select("*")
      .eq("patient_id", patientRow.id)
      .order("imaging_date", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("treatments")
      .select("*")
      .eq("patient_id", patientRow.id)
      .order("treatment_date", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("medical_bills")
      .select("*")
      .eq("patient_id", patientRow.id)
      .order("bill_date", { ascending: false })
      .order("id", { ascending: false }),
  ]);

  if (consultRes.error) throw consultRes.error;
  if (rxRes.error) throw rxRes.error;
  if (labRes.error) throw labRes.error;
  if (imgRes.error) throw imgRes.error;

  const prescriptions = (rxRes.data || []).map((rx) => {
    const { prescription_medicines, ...rest } = rx;
    return {
      ...rest,
      medicines: (prescription_medicines || [])
        .slice()
        .sort((a, b) => a.id - b.id)
        .map((m) => ({
          ...m,
          morning: Boolean(m.morning),
          afternoon: Boolean(m.afternoon),
          night: Boolean(m.night),
        })),
    };
  });

  const lab_reports = (labRes.data || []).map((lab) => {
    const { lab_report_parameters, ...rest } = lab;
    return {
      ...rest,
      parameters: (lab_report_parameters || []).slice().sort((a, b) => a.id - b.id),
    };
  });

  return {
    ...patientRow,
    consultations: consultRes.data || [],
    prescriptions,
    lab_reports,
    imaging_reports: imgRes.data || [],
    treatments: trtRes.error ? [] : trtRes.data || [],
    medical_bills: billRes.error ? [] : billRes.data || [],
  };
}

export function createHospitalRouter(supabase, config = null) {
  const router = express.Router();

  // Dashboard statistics & recent activity
  router.get(
    "/dashboard",
    asyncHandler(async (_req, res) => {
      const { startIso, endIso } = getTodayDateBoundsIso();

      const [
        totalPatientsRes,
        todaysRegRes,
        consultCountRes,
        rxCountRes,
        labCountRes,
        imgCountRes,
        abnormalCountRes,
        recentPatientsRes,
        recentConsultsRes,
        recentRxRes,
        recentLabsRes,
        recentImgRes,
      ] = await Promise.all([
        supabase.from("patients").select("id", { count: "exact", head: true }),
        supabase
          .from("patients")
          .select("id", { count: "exact", head: true })
          .gte("created_at", startIso)
          .lte("created_at", endIso),
        supabase.from("consultations").select("id", { count: "exact", head: true }),
        supabase.from("prescriptions").select("id", { count: "exact", head: true }),
        supabase.from("lab_reports").select("id", { count: "exact", head: true }),
        supabase.from("imaging_reports").select("id", { count: "exact", head: true }),
        supabase
          .from("lab_report_parameters")
          .select("id", { count: "exact", head: true })
          .neq("abnormal_flag", "normal"),
        supabase
          .from("patients")
          .select(
            "id, hospital_patient_id, full_name, gender, date_of_birth, mobile_number, blood_group, city, created_at"
          )
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(6),
        supabase
          .from("consultations")
          .select("consultation_date, diagnosis, doctor_name, created_at, patients(hospital_patient_id, full_name)")
          .order("consultation_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("prescriptions")
          .select("prescription_date, doctor_name, created_at, patients(hospital_patient_id, full_name)")
          .order("prescription_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("lab_reports")
          .select("report_date, test_name, laboratory_name, created_at, patients(hospital_patient_id, full_name)")
          .order("report_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("imaging_reports")
          .select("imaging_date, imaging_type, radiologist_name, created_at, patients(hospital_patient_id, full_name)")
          .order("imaging_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      for (const r of [
        totalPatientsRes,
        todaysRegRes,
        consultCountRes,
        rxCountRes,
        labCountRes,
        imgCountRes,
        abnormalCountRes,
        recentPatientsRes,
        recentConsultsRes,
        recentRxRes,
        recentLabsRes,
        recentImgRes,
      ]) {
        if (r.error) throw r.error;
      }

      const [deptCountRes, docCountRes, trtCountRes, billRowsRes] = await Promise.all([
        supabase.from("departments").select("id", { count: "exact", head: true }),
        supabase.from("doctors").select("id", { count: "exact", head: true }),
        supabase.from("treatments").select("id", { count: "exact", head: true }),
        supabase.from("medical_bills").select("total_amount, payment_status"),
      ]);

      const billRows = billRowsRes.error ? [] : billRowsRes.data || [];
      const totalBilledAmount = billRows.reduce(
        (sum, row) => sum + (Number(row.total_amount) || 0),
        0
      );

      const stats = {
        totalPatients: totalPatientsRes.count || 0,
        todaysRegistrations: todaysRegRes.count || 0,
        totalConsultations: consultCountRes.count || 0,
        totalPrescriptions: rxCountRes.count || 0,
        totalLabReports: labCountRes.count || 0,
        totalImagingReports: imgCountRes.count || 0,
        abnormalLabParameters: abnormalCountRes.count || 0,
        totalDepartments: deptCountRes.error ? 0 : deptCountRes.count || 0,
        totalDoctors: docCountRes.error ? 0 : docCountRes.count || 0,
        totalTreatments: trtCountRes.error ? 0 : trtCountRes.count || 0,
        totalBills: billRows.length,
        totalBilledAmount,
      };

      const activity = [
        ...(recentConsultsRes.data || []).map((c) => ({
          record_type: "consultation",
          event_date: c.consultation_date,
          title: c.diagnosis,
          subtitle: c.doctor_name,
          hospital_patient_id: c.patients?.hospital_patient_id,
          patient_name: c.patients?.full_name,
          created_at: c.created_at,
        })),
        ...(recentRxRes.data || []).map((rx) => ({
          record_type: "prescription",
          event_date: rx.prescription_date,
          title: "Prescription Issued",
          subtitle: rx.doctor_name,
          hospital_patient_id: rx.patients?.hospital_patient_id,
          patient_name: rx.patients?.full_name,
          created_at: rx.created_at,
        })),
        ...(recentLabsRes.data || []).map((l) => ({
          record_type: "lab_report",
          event_date: l.report_date,
          title: l.test_name,
          subtitle: l.laboratory_name,
          hospital_patient_id: l.patients?.hospital_patient_id,
          patient_name: l.patients?.full_name,
          created_at: l.created_at,
        })),
        ...(recentImgRes.data || []).map((i) => ({
          record_type: "imaging_report",
          event_date: i.imaging_date,
          title: i.imaging_type,
          subtitle: i.radiologist_name || "Radiology Department",
          hospital_patient_id: i.patients?.hospital_patient_id,
          patient_name: i.patients?.full_name,
          created_at: i.created_at,
        })),
      ]
        .sort((a, b) => {
          const dateDiff = String(b.event_date).localeCompare(String(a.event_date));
          if (dateDiff !== 0) return dateDiff;
          return String(b.created_at).localeCompare(String(a.created_at));
        })
        .slice(0, 10);

      res.json({
        ok: true,
        stats,
        recentPatients: recentPatientsRes.data || [],
        recentActivity: activity,
      });
    })
  );

  // List & search patients
  router.get(
    "/patients",
    asyncHandler(async (req, res) => {
      const search = cleanText(req.query.search);

      let query = supabase
        .from("patients")
        .select("*")
        .order("id", { ascending: false });

      if (search) {
        const sanitized = search.replace(/[,%()]/g, "");
        if (sanitized) {
          query = query.or(
            `hospital_patient_id.ilike.%${sanitized}%,full_name.ilike.%${sanitized}%,mobile_number.ilike.%${sanitized}%,blood_group.ilike.%${sanitized}%,city.ilike.%${sanitized}%`
          );
        }
      }

      const { data: patientRows, error } = await query;
      if (error) throw error;

      const ids = (patientRows || []).map((p) => p.id);
      const countsMap = new Map(
        ids.map((id) => [
          id,
          {
            consultations: 0,
            prescriptions: 0,
            lab_reports: 0,
            imaging_reports: 0,
            treatments: 0,
            bills: 0,
          },
        ])
      );

      if (ids.length > 0) {
        const [cRows, rxRows, lRows, iRows, tRows, bRows] = await Promise.all([
          supabase.from("consultations").select("patient_id").in("patient_id", ids),
          supabase.from("prescriptions").select("patient_id").in("patient_id", ids),
          supabase.from("lab_reports").select("patient_id").in("patient_id", ids),
          supabase.from("imaging_reports").select("patient_id").in("patient_id", ids),
          supabase.from("treatments").select("patient_id").in("patient_id", ids),
          supabase.from("medical_bills").select("patient_id").in("patient_id", ids),
        ]);

        for (const row of cRows.data || []) countsMap.get(row.patient_id).consultations += 1;
        for (const row of rxRows.data || []) countsMap.get(row.patient_id).prescriptions += 1;
        for (const row of lRows.data || []) countsMap.get(row.patient_id).lab_reports += 1;
        for (const row of iRows.data || []) countsMap.get(row.patient_id).imaging_reports += 1;
        for (const row of tRows.data || []) countsMap.get(row.patient_id).treatments += 1;
        for (const row of bRows.data || []) countsMap.get(row.patient_id).bills += 1;
      }

      const patients = (patientRows || []).map((p) => {
        const counts = countsMap.get(p.id) || {
          consultations: 0,
          prescriptions: 0,
          lab_reports: 0,
          imaging_reports: 0,
          treatments: 0,
          bills: 0,
        };
        return {
          ...p,
          consultations_count: counts.consultations,
          prescriptions_count: counts.prescriptions,
          lab_reports_count: counts.lab_reports,
          imaging_reports_count: counts.imaging_reports,
          treatments_count: counts.treatments,
          bills_count: counts.bills,
        };
      });

      res.json({ ok: true, count: patients.length, patients });
    })
  );

  // Register new patient with unique ABC-1001+ hospital patient ID
  router.post(
    "/patients",
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const fullName = cleanText(body.full_name);
      const gender = cleanText(body.gender, "Other");

      if (!fullName) {
        return res.status(400).json({ ok: false, error: "Full name is required." });
      }
      if (!VALID_GENDERS.has(gender)) {
        return res
          .status(400)
          .json({ ok: false, error: "Gender must be Male, Female, or Other." });
      }

      const phoneNumber = cleanText(body.mobile_number || body.phone_number) || null;
      const emergencyContactName =
        cleanText(body.emergency_contact_name || body.emergency_contact) || null;

      let created = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const hospitalPatientId = await generateNextHospitalPatientId(supabase);
        const { data, error } = await supabase
          .from("patients")
          .insert({
            hospital_patient_id: hospitalPatientId,
            full_name: fullName,
            date_of_birth: cleanText(body.date_of_birth) || null,
            gender,
            mobile_number: phoneNumber,
            email: cleanText(body.email) || null,
            address: cleanText(body.address) || null,
            city: cleanText(body.city) || null,
            state: cleanText(body.state) || null,
            pin_code: cleanText(body.pin_code) || null,
            blood_group: cleanText(body.blood_group) || null,
            emergency_contact_name: emergencyContactName,
            emergency_contact_relation: cleanText(body.emergency_contact_relation) || null,
            emergency_contact_number: cleanText(body.emergency_contact_number) || null,
            emergency_info: cleanText(body.emergency_info) || null,
            known_allergies: cleanText(body.known_allergies, "None") || "None",
          })
          .select("*")
          .single();

        if (!error) {
          created = data;
          break;
        }
        if (error.code !== "23505") {
          throw error;
        }
      }

      if (!created) {
        return res
          .status(409)
          .json({ ok: false, error: "Could not allocate a unique patient ID. Please retry." });
      }

      const fullPatient = await loadFullPatientRecord(supabase, created);
      return res.status(201).json({ ok: true, patient: fullPatient });
    })
  );

  // Fetch full patient profile & chronological medical records
  router.get(
    "/patients/:identifier",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }
      const fullPatient = await loadFullPatientRecord(supabase, patient);
      return res.json({ ok: true, patient: fullPatient });
    })
  );

  // Update patient details
  router.put(
    "/patients/:identifier",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      const fullName = cleanText(body.full_name, patient.full_name);
      const gender = cleanText(body.gender, patient.gender);
      if (!fullName) {
        return res.status(400).json({ ok: false, error: "Full name cannot be empty." });
      }
      if (!VALID_GENDERS.has(gender)) {
        return res
          .status(400)
          .json({ ok: false, error: "Gender must be Male, Female, or Other." });
      }

      const hasField = (k) => Object.prototype.hasOwnProperty.call(body, k);

      const { data: updated, error } = await supabase
        .from("patients")
        .update({
          full_name: fullName,
          date_of_birth: hasField("date_of_birth")
            ? cleanText(body.date_of_birth) || null
            : patient.date_of_birth,
          gender,
          mobile_number:
            hasField("mobile_number") || hasField("phone_number")
              ? cleanText(body.mobile_number ?? body.phone_number) || null
              : patient.mobile_number,
          email: hasField("email") ? cleanText(body.email) || null : patient.email,
          address: hasField("address") ? cleanText(body.address) || null : patient.address,
          city: hasField("city") ? cleanText(body.city) || null : patient.city,
          state: hasField("state") ? cleanText(body.state) || null : patient.state,
          pin_code: hasField("pin_code") ? cleanText(body.pin_code) || null : patient.pin_code,
          blood_group: hasField("blood_group")
            ? cleanText(body.blood_group) || null
            : patient.blood_group,
          emergency_contact_name:
            hasField("emergency_contact_name") || hasField("emergency_contact")
              ? cleanText(body.emergency_contact_name ?? body.emergency_contact) || null
              : patient.emergency_contact_name,
          emergency_contact_relation: hasField("emergency_contact_relation")
            ? cleanText(body.emergency_contact_relation) || null
            : patient.emergency_contact_relation,
          emergency_contact_number: hasField("emergency_contact_number")
            ? cleanText(body.emergency_contact_number) || null
            : patient.emergency_contact_number,
          emergency_info: hasField("emergency_info")
            ? cleanText(body.emergency_info) || null
            : patient.emergency_info,
          known_allergies: hasField("known_allergies")
            ? cleanText(body.known_allergies, "None") || "None"
            : patient.known_allergies,
          updated_at: new Date().toISOString(),
        })
        .eq("id", patient.id)
        .select("*")
        .single();

      if (error) throw error;
      const fullPatient = await loadFullPatientRecord(supabase, updated);
      return res.json({ ok: true, patient: fullPatient });
    })
  );

  // Add consultation
  router.post(
    "/patients/:identifier/consultations",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      let doctorName = cleanText(body.doctor_name);
      const consultationDate = cleanText(body.consultation_date);
      const diagnosis = cleanText(body.diagnosis);
      const description = cleanText(body.description || body.observations);

      let validatedMeta = null;
      if (body.department_id || body.doctor_id) {
        if (!config) {
          return res.status(500).json({ ok: false, error: "Connector configuration unavailable." });
        }
        const check = await validateConsultationWithMediRelay(config, {
          department_id: body.department_id,
          doctor_id: body.doctor_id,
        });
        if (!check.ok) {
          return res.status(check.status || 400).json({ ok: false, error: check.error });
        }
        validatedMeta = {
          medirelay_hospital_id: check.hospital_id,
          medirelay_department_id: check.department_id,
          medirelay_doctor_id: check.doctor_id,
          department_name: check.department?.name || cleanText(body.department_name) || null,
        };
        if (!doctorName && check.doctor?.name) {
          doctorName = check.doctor.name;
        }
      }

      if (!doctorName || !consultationDate || !diagnosis) {
        return res.status(400).json({
          ok: false,
          error: "Doctor name, consultation date, and diagnosis are required.",
        });
      }

      const basePayload = {
        patient_id: patient.id,
        doctor_name: doctorName,
        consultation_date: consultationDate,
        symptoms: cleanText(body.symptoms),
        diagnosis,
        description,
        treatment_advice: cleanText(body.treatment_advice),
        follow_up_recommendation: cleanText(body.follow_up_recommendation),
        next_appointment_date: cleanText(body.next_appointment_date) || null,
      };

      let insertRes = await supabase
        .from("consultations")
        .insert(validatedMeta ? { ...basePayload, ...validatedMeta } : basePayload)
        .select("*")
        .single();

      if (insertRes.error && validatedMeta && insertRes.error.message?.includes("column")) {
        insertRes = await supabase
          .from("consultations")
          .insert(basePayload)
          .select("*")
          .single();
      }

      if (insertRes.error) throw insertRes.error;
      return res.status(201).json({
        ok: true,
        consultation: insertRes.data,
        medirelay_validation: validatedMeta,
      });
    })
  );

  // Add prescription with multiple medicines
  router.post(
    "/patients/:identifier/prescriptions",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      const doctorName = cleanText(body.doctor_name);
      const prescriptionDate = cleanText(body.prescription_date);
      const notes = cleanText(body.notes);
      const rawMedicines = Array.isArray(body.medicines) ? body.medicines : [];

      if (!doctorName || !prescriptionDate) {
        return res.status(400).json({
          ok: false,
          error: "Doctor name and prescription date are required.",
        });
      }
      if (rawMedicines.length === 0) {
        return res.status(400).json({
          ok: false,
          error: "At least one medicine entry is required.",
        });
      }

      for (const [idx, med] of rawMedicines.entries()) {
        if (
          !cleanText(med?.medicine_name) ||
          !cleanText(med?.dosage) ||
          !cleanText(med?.frequency) ||
          !cleanText(med?.duration)
        ) {
          return res.status(400).json({
            ok: false,
            error: `Medicine #${idx + 1} requires medicine name, dosage, frequency, and duration.`,
          });
        }
      }

      const { data: createdRx, error: rxErr } = await supabase
        .from("prescriptions")
        .insert({
          patient_id: patient.id,
          doctor_name: doctorName,
          prescription_date: prescriptionDate,
          notes,
        })
        .select("*")
        .single();

      if (rxErr) throw rxErr;

      const medicineRows = rawMedicines.map((med) => ({
        prescription_id: createdRx.id,
        medicine_name: cleanText(med.medicine_name),
        dosage: cleanText(med.dosage),
        frequency: cleanText(med.frequency),
        morning: Boolean(med.morning),
        afternoon: Boolean(med.afternoon),
        night: Boolean(med.night),
        food_instruction: cleanText(med.food_instruction),
        duration: cleanText(med.duration),
        instructions: cleanText(med.instructions),
      }));

      const { data: createdMeds, error: medErr } = await supabase
        .from("prescription_medicines")
        .insert(medicineRows)
        .select("*");

      if (medErr) {
        await supabase.from("prescriptions").delete().eq("id", createdRx.id);
        throw medErr;
      }

      return res.status(201).json({
        ok: true,
        prescription: {
          ...createdRx,
          medicines: createdMeds || [],
        },
      });
    })
  );

  // Add laboratory report with parameters
  router.post(
    "/patients/:identifier/lab-reports",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      const testName = cleanText(body.test_name);
      const reportDate = cleanText(body.report_date);
      const resultsSummary = cleanText(body.results_summary || body.results || body.observations);
      const laboratoryName = cleanText(
        body.laboratory_name,
        "ABC Hospital Central Clinical Laboratory"
      );
      const verifiedBy = cleanText(body.verified_by);
      const rawParams = Array.isArray(body.parameters) ? body.parameters : [];

      if (!testName || !reportDate) {
        return res.status(400).json({
          ok: false,
          error: "Test name and report date are required.",
        });
      }

      for (const [idx, param] of rawParams.entries()) {
        if (!cleanText(param?.parameter_name) || !cleanText(param?.measured_value)) {
          return res.status(400).json({
            ok: false,
            error: `Lab parameter #${idx + 1} requires parameter name and measured value.`,
          });
        }
        const flag = cleanText(param.abnormal_flag, "normal").toLowerCase();
        if (!VALID_ABNORMAL_FLAGS.has(flag)) {
          return res.status(400).json({
            ok: false,
            error: `Lab parameter #${idx + 1} abnormal_flag must be normal, high, or low.`,
          });
        }
      }

      const { data: createdLab, error: labErr } = await supabase
        .from("lab_reports")
        .insert({
          patient_id: patient.id,
          test_name: testName,
          laboratory_name: laboratoryName,
          report_date: reportDate,
          results_summary: resultsSummary,
          verified_by: verifiedBy,
        })
        .select("*")
        .single();

      if (labErr) throw labErr;

      let createdParams = [];
      if (rawParams.length > 0) {
        const paramRows = rawParams.map((param) => ({
          lab_report_id: createdLab.id,
          parameter_name: cleanText(param.parameter_name),
          measured_value: cleanText(param.measured_value),
          unit: cleanText(param.unit),
          reference_range: cleanText(param.reference_range),
          abnormal_flag: cleanText(param.abnormal_flag, "normal").toLowerCase(),
        }));

        const { data: paramData, error: paramErr } = await supabase
          .from("lab_report_parameters")
          .insert(paramRows)
          .select("*");

        if (paramErr) {
          await supabase.from("lab_reports").delete().eq("id", createdLab.id);
          throw paramErr;
        }
        createdParams = paramData || [];
      }

      return res.status(201).json({
        ok: true,
        lab_report: {
          ...createdLab,
          parameters: createdParams,
        },
      });
    })
  );

  // Add imaging report
  router.post(
    "/patients/:identifier/imaging-reports",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      const imagingType = cleanText(body.imaging_type);
      const imagingDate = cleanText(body.imaging_date || body.report_date || body.date);
      const radiologistName = cleanText(body.radiologist_name);
      const reportText = cleanText(body.report_text || body.report_description);
      const findings = cleanText(body.findings);

      if (!imagingType || !imagingDate || !reportText) {
        return res.status(400).json({
          ok: false,
          error: "Imaging type, report date, and report description are required.",
        });
      }

      const { data: created, error } = await supabase
        .from("imaging_reports")
        .insert({
          patient_id: patient.id,
          imaging_type: imagingType,
          imaging_date: imagingDate,
          radiologist_name: radiologistName,
          report_text: reportText,
          findings,
        })
        .select("*")
        .single();

      if (error) throw error;
      return res.status(201).json({ ok: true, imaging_report: created });
    })
  );

  // List departments with doctor counts
  router.get(
    "/departments",
    asyncHandler(async (_req, res) => {
      const [deptRes, docRes] = await Promise.all([
        supabase.from("departments").select("*").order("id", { ascending: true }),
        supabase.from("doctors").select("id, department_id, is_active"),
      ]);

      if (deptRes.error) throw deptRes.error;
      if (docRes.error) throw docRes.error;

      const countMap = new Map();
      for (const doc of docRes.data || []) {
        const entry = countMap.get(doc.department_id) || { total: 0, active: 0 };
        entry.total += 1;
        if (doc.is_active) entry.active += 1;
        countMap.set(doc.department_id, entry);
      }

      const departments = (deptRes.data || []).map((d) => {
        const c = countMap.get(d.id) || { total: 0, active: 0 };
        return {
          ...d,
          doctors_count: c.total,
          active_doctors_count: c.active,
        };
      });

      res.json({ ok: true, count: departments.length, departments });
    })
  );

  // Create department
  router.post(
    "/departments",
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const name = cleanText(body.name);
      const rawCode = cleanText(body.department_code).toUpperCase();
      if (!name) {
        return res.status(400).json({ ok: false, error: "Department name is required." });
      }

      const departmentCode =
        rawCode ||
        `DEPT-${name
          .replace(/[^A-Za-z0-9]/g, "")
          .slice(0, 6)
          .toUpperCase()}`;

      const { data: created, error } = await supabase
        .from("departments")
        .insert({
          department_code: departmentCode,
          name,
          description: cleanText(body.description),
          floor_location: cleanText(body.floor_location),
          head_of_department: cleanText(body.head_of_department),
          default_avg_minutes: Number.parseInt(body.default_avg_minutes || "15", 10) || 15,
          is_active: body.is_active !== false,
        })
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505") {
          return res
            .status(409)
            .json({ ok: false, error: "A department with this code or name already exists." });
        }
        throw error;
      }

      return res.status(201).json({ ok: true, department: created });
    })
  );

  // List & search doctors
  router.get(
    "/doctors",
    asyncHandler(async (req, res) => {
      const search = cleanText(req.query.search);
      const departmentId = cleanText(req.query.department_id);

      let query = supabase.from("doctors").select("*").order("id", { ascending: true });
      if (departmentId && /^\d+$/.test(departmentId)) {
        query = query.eq("department_id", Number.parseInt(departmentId, 10));
      }
      if (search) {
        const sanitized = search.replace(/[,%()]/g, "");
        if (sanitized) {
          query = query.or(
            `doctor_code.ilike.%${sanitized}%,name.ilike.%${sanitized}%,department_name.ilike.%${sanitized}%,specialization.ilike.%${sanitized}%,registration_number.ilike.%${sanitized}%`
          );
        }
      }

      const { data: doctors, error } = await query;
      if (error) throw error;
      res.json({ ok: true, count: (doctors || []).length, doctors: doctors || [] });
    })
  );

  // Create doctor
  router.post(
    "/doctors",
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const name = cleanText(body.name);
      const departmentId = Number.parseInt(body.department_id, 10);
      const specialization = cleanText(body.specialization);
      const registrationNumber = cleanText(body.registration_number);

      if (!name || !Number.isFinite(departmentId) || !specialization || !registrationNumber) {
        return res.status(400).json({
          ok: false,
          error:
            "Doctor name, department, specialization, and medical registration number are required.",
        });
      }

      const { data: dept, error: deptErr } = await supabase
        .from("departments")
        .select("id, name")
        .eq("id", departmentId)
        .maybeSingle();

      if (deptErr) throw deptErr;
      if (!dept) {
        return res.status(404).json({ ok: false, error: "Selected department was not found." });
      }

      let doctorCode = cleanText(body.doctor_code).toUpperCase();
      if (!doctorCode) {
        const { data: existingDocs } = await supabase
          .from("doctors")
          .select("doctor_code")
          .ilike("doctor_code", "DOC-%");
        let maxNum = 100;
        for (const row of existingDocs || []) {
          const m = /^DOC-(\d+)$/i.exec(String(row.doctor_code || ""));
          if (m) {
            const n = Number.parseInt(m[1], 10);
            if (n > maxNum) maxNum = n;
          }
        }
        doctorCode = `DOC-${maxNum + 1}`;
      }

      const { data: created, error } = await supabase
        .from("doctors")
        .insert({
          doctor_code: doctorCode,
          name,
          department_id: dept.id,
          department_name: dept.name,
          specialization,
          qualification: cleanText(body.qualification),
          registration_number: registrationNumber,
          phone: cleanText(body.phone),
          email: cleanText(body.email),
          consultation_days: cleanText(body.consultation_days, "Mon - Sat"),
          opd_timings: cleanText(body.opd_timings, "09:00 AM - 05:00 PM"),
          is_active: body.is_active !== false,
        })
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505") {
          return res.status(409).json({
            ok: false,
            error: "A doctor with this code or registration number already exists.",
          });
        }
        throw error;
      }

      return res.status(201).json({ ok: true, doctor: created });
    })
  );

  // Add treatment for a patient
  router.post(
    "/patients/:identifier/treatments",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      const doctorName = cleanText(body.doctor_name);
      const treatmentType = cleanText(body.treatment_type);
      const treatmentDate = cleanText(body.treatment_date);
      const description = cleanText(body.description);
      const status = cleanText(body.status, "Completed");
      const cost = Number(body.cost || 0);

      if (!doctorName || !treatmentType || !treatmentDate) {
        return res.status(400).json({
          ok: false,
          error: "Doctor name, treatment type, and treatment date are required.",
        });
      }

      const { data: existingTrts } = await supabase
        .from("treatments")
        .select("treatment_code")
        .ilike("treatment_code", "TRT-%");
      let maxNum = 1000;
      for (const row of existingTrts || []) {
        const m = /^TRT-(\d+)$/i.exec(String(row.treatment_code || ""));
        if (m) {
          const n = Number.parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      const treatmentCode = `TRT-${maxNum + 1}`;

      const { data: created, error } = await supabase
        .from("treatments")
        .insert({
          treatment_code: treatmentCode,
          patient_id: patient.id,
          doctor_name: doctorName,
          treatment_type: treatmentType,
          description,
          treatment_date: treatmentDate,
          status,
          cost: Number.isFinite(cost) && cost >= 0 ? cost : 0,
          notes: cleanText(body.notes),
        })
        .select("*")
        .single();

      if (error) throw error;
      return res.status(201).json({ ok: true, treatment: created });
    })
  );

  // Add medical bill for a patient
  router.post(
    "/patients/:identifier/bills",
    asyncHandler(async (req, res) => {
      const patient = await findPatientByIdentifier(supabase, req.params.identifier);
      if (!patient) {
        return res.status(404).json({ ok: false, error: "Patient not found." });
      }

      const body = req.body || {};
      const billDate = cleanText(body.bill_date);
      if (!billDate) {
        return res.status(400).json({ ok: false, error: "Bill date is required." });
      }

      const consultationFee = Math.max(0, Number(body.consultation_fee || 0) || 0);
      const treatmentCost = Math.max(0, Number(body.treatment_cost || 0) || 0);
      const labCharges = Math.max(0, Number(body.lab_charges || 0) || 0);
      const imagingCharges = Math.max(0, Number(body.imaging_charges || 0) || 0);
      const medicineCharges = Math.max(0, Number(body.medicine_charges || 0) || 0);
      const totalAmount =
        consultationFee + treatmentCost + labCharges + imagingCharges + medicineCharges;

      const { data: existingBills } = await supabase
        .from("medical_bills")
        .select("bill_number")
        .ilike("bill_number", "BILL-%");
      let maxNum = 1000;
      for (const row of existingBills || []) {
        const m = /^BILL-(\d+)$/i.exec(String(row.bill_number || ""));
        if (m) {
          const n = Number.parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      const billNumber = `BILL-${maxNum + 1}`;

      const { data: created, error } = await supabase
        .from("medical_bills")
        .insert({
          bill_number: billNumber,
          patient_id: patient.id,
          treatment_id: body.treatment_id ? Number(body.treatment_id) : null,
          bill_date: billDate,
          consultation_fee: consultationFee,
          treatment_cost: treatmentCost,
          lab_charges: labCharges,
          imaging_charges: imagingCharges,
          medicine_charges: medicineCharges,
          total_amount: totalAmount,
          payment_method: cleanText(body.payment_method, "UPI"),
          payment_status: cleanText(body.payment_status, "Paid"),
          notes: cleanText(body.notes),
        })
        .select("*")
        .single();

      if (error) throw error;
      return res.status(201).json({ ok: true, bill: created });
    })
  );

  // List all medical bills
  router.get(
    "/billing",
    asyncHandler(async (_req, res) => {
      const { data, error } = await supabase
        .from("medical_bills")
        .select("*, patients(hospital_patient_id, full_name)")
        .order("bill_date", { ascending: false })
        .order("id", { ascending: false });

      if (error) throw error;
      res.json({ ok: true, count: (data || []).length, bills: data || [] });
    })
  );

  // Update bill payment status
  router.patch(
    "/bills/:billNumber",
    asyncHandler(async (req, res) => {
      const billNumber = cleanText(req.params.billNumber);
      const body = req.body || {};
      const paymentStatus = cleanText(body.payment_status);
      if (!paymentStatus) {
        return res.status(400).json({ ok: false, error: "payment_status is required." });
      }

      const { data: updated, error } = await supabase
        .from("medical_bills")
        .update({
          payment_status: paymentStatus,
          ...(body.payment_method ? { payment_method: cleanText(body.payment_method) } : {}),
        })
        .ilike("bill_number", billNumber)
        .select("*")
        .maybeSingle();

      if (error) throw error;
      if (!updated) {
        return res.status(404).json({ ok: false, error: "Medical bill not found." });
      }
      return res.json({ ok: true, bill: updated });
    })
  );

  return router;
}
