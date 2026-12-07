import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Clock,
  FlaskConical,
  Pencil,
  Pill,
  Plus,
  Receipt,
  Scan,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { hmsApi } from "../api/client";
import EditPatientModal from "./EditPatientModal";

const TODAY = new Date().toISOString().slice(0, 10);

export default function PatientChartView({ patient, onBack, onPatientUpdated }) {
  const [activeTab, setActiveTab] = useState("history");
  const [showEditModal, setShowEditModal] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    Promise.all([hmsApi.listDepartments(), hmsApi.listDoctors()])
      .then(([deptRes, docRes]) => {
        setDepartments(deptRes.departments || []);
        setDoctors(docRes.doctors || []);
      })
      .catch(() => {});
  }, []);

  // Consultation form state
  const [showConsultForm, setShowConsultForm] = useState(false);
  const [consultForm, setConsultForm] = useState({
    department_id: "",
    department_name: "",
    doctor_id: "",
    doctor_name: "",
    consultation_date: TODAY,
    diagnosis: "",
    description: "",
    symptoms: "",
    treatment_advice: "",
    follow_up_recommendation: "",
    next_appointment_date: "",
  });

  // Prescription form state
  const [showRxForm, setShowRxForm] = useState(false);
  const [rxForm, setRxForm] = useState({
    doctor_name: "",
    prescription_date: TODAY,
    notes: "",
    medicines: [
      {
        medicine_name: "",
        dosage: "",
        frequency: "Twice daily",
        duration: "7 days",
        morning: true,
        afternoon: false,
        night: true,
        food_instruction: "After food",
        instructions: "",
      },
    ],
  });

  // Lab Report form state
  const [showLabForm, setShowLabForm] = useState(false);
  const [labForm, setLabForm] = useState({
    test_name: "",
    laboratory_name: "ABC Hospital Central Clinical Laboratory",
    report_date: TODAY,
    results_summary: "",
    verified_by: "",
    parameters: [
      {
        parameter_name: "",
        measured_value: "",
        unit: "",
        reference_range: "",
        abnormal_flag: "normal",
      },
    ],
  });

  // Imaging Report form state
  const [showImgForm, setShowImgForm] = useState(false);
  const [imgForm, setImgForm] = useState({
    imaging_type: "",
    imaging_date: TODAY,
    radiologist_name: "",
    report_text: "",
    findings: "",
  });

  // Treatment form state
  const [showTreatmentForm, setShowTreatmentForm] = useState(false);
  const [treatmentForm, setTreatmentForm] = useState({
    doctor_name: "",
    treatment_type: "",
    treatment_date: TODAY,
    status: "Completed",
    cost: "",
    description: "",
    notes: "",
  });

  // Medical Bill form state
  const [showBillForm, setShowBillForm] = useState(false);
  const [billForm, setBillForm] = useState({
    bill_date: TODAY,
    treatment_id: "",
    consultation_fee: "600",
    treatment_cost: "0",
    lab_charges: "0",
    imaging_charges: "0",
    medicine_charges: "0",
    payment_method: "UPI",
    payment_status: "Paid",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);

  const chronologicalHistory = useMemo(() => {
    const items = [
      ...(patient.consultations || []).map((c) => ({
        kind: "consultation",
        badge: "badge-blue",
        label: "Consultation",
        date: c.consultation_date,
        title: c.diagnosis,
        subtitle: c.doctor_name,
        summary: c.description || c.symptoms || c.treatment_advice || "",
        key: `c-${c.id}`,
      })),
      ...(patient.prescriptions || []).map((rx) => ({
        kind: "prescription",
        badge: "badge-success",
        label: "Prescription",
        date: rx.prescription_date,
        title: `${(rx.medicines || []).length} Medicine(s) Prescribed`,
        subtitle: rx.doctor_name,
        summary: (rx.medicines || [])
          .map((m) => `${m.medicine_name} (${m.dosage}, ${m.frequency}, ${m.duration})`)
          .join(" • "),
        key: `rx-${rx.id}`,
      })),
      ...(patient.lab_reports || []).map((lab) => ({
        kind: "lab_report",
        badge: "badge-warning",
        label: "Laboratory Report",
        date: lab.report_date,
        title: lab.test_name,
        subtitle: lab.laboratory_name,
        summary: lab.results_summary || "",
        key: `lab-${lab.id}`,
      })),
      ...(patient.imaging_reports || []).map((img) => ({
        kind: "imaging_report",
        badge: "badge-neutral",
        label: "Imaging Report",
        date: img.imaging_date,
        title: img.imaging_type,
        subtitle: img.radiologist_name || "Radiology",
        summary: img.findings || img.report_text || "",
        key: `img-${img.id}`,
      })),
      ...(patient.treatments || []).map((trt) => ({
        kind: "treatment",
        badge: "badge-blue",
        label: "Treatment",
        date: trt.treatment_date,
        title: `${trt.treatment_type} (${trt.treatment_code})`,
        subtitle: `${trt.doctor_name} • Status: ${trt.status} • ₹${Number(trt.cost || 0).toLocaleString("en-IN")}`,
        summary: trt.description || trt.notes || "",
        key: `trt-${trt.id}`,
      })),
      ...(patient.medical_bills || []).map((bill) => ({
        kind: "bill",
        badge: bill.payment_status === "Paid" ? "badge-success" : "badge-warning",
        label: "Medical Bill",
        date: bill.bill_date,
        title: `${bill.bill_number} — ₹${Number(bill.total_amount || 0).toLocaleString("en-IN")}`,
        subtitle: `${bill.payment_status} via ${bill.payment_method}`,
        summary: bill.notes || "",
        key: `bill-${bill.id}`,
      })),
    ];

    return items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [patient]);

  async function refreshPatient() {
    const res = await hmsApi.getPatient(patient.hospital_patient_id);
    onPatientUpdated(res.patient);
  }

  async function submitConsultation(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await hmsApi.addConsultation(patient.hospital_patient_id, consultForm);
      await refreshPatient();
      setShowConsultForm(false);
      setConsultForm({
        department_id: "",
        department_name: "",
        doctor_id: "",
        doctor_name: "",
        consultation_date: TODAY,
        diagnosis: "",
        description: "",
        symptoms: "",
        treatment_advice: "",
        follow_up_recommendation: "",
        next_appointment_date: "",
      });
      setSuccessMsg(
        consultForm.doctor_id
          ? "Consultation validated via MediRelay connector and saved to ABC HMS Supabase."
          : "Consultation saved to Supabase."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPrescription(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await hmsApi.addPrescription(patient.hospital_patient_id, rxForm);
      await refreshPatient();
      setShowRxForm(false);
      setRxForm({
        doctor_name: "",
        prescription_date: TODAY,
        notes: "",
        medicines: [
          {
            medicine_name: "",
            dosage: "",
            frequency: "Twice daily",
            duration: "7 days",
            morning: true,
            afternoon: false,
            night: true,
            food_instruction: "After food",
            instructions: "",
          },
        ],
      });
      setSuccessMsg("Prescription and medicines saved to Supabase.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitLabReport(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const cleanedParams = labForm.parameters.filter(
        (p) => p.parameter_name.trim() || p.measured_value.trim()
      );
      await hmsApi.addLabReport(patient.hospital_patient_id, {
        ...labForm,
        parameters: cleanedParams,
      });
      await refreshPatient();
      setShowLabForm(false);
      setLabForm({
        test_name: "",
        laboratory_name: "ABC Hospital Central Clinical Laboratory",
        report_date: TODAY,
        results_summary: "",
        verified_by: "",
        parameters: [
          {
            parameter_name: "",
            measured_value: "",
            unit: "",
            reference_range: "",
            abnormal_flag: "normal",
          },
        ],
      });
      setSuccessMsg("Laboratory report and parameters saved to Supabase.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitImagingReport(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await hmsApi.addImagingReport(patient.hospital_patient_id, imgForm);
      await refreshPatient();
      setShowImgForm(false);
      setImgForm({
        imaging_type: "",
        imaging_date: TODAY,
        radiologist_name: "",
        report_text: "",
        findings: "",
      });
      setSuccessMsg("Imaging report saved to Supabase.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitTreatment(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await hmsApi.addTreatment(patient.hospital_patient_id, treatmentForm);
      await refreshPatient();
      setShowTreatmentForm(false);
      setTreatmentForm({
        doctor_name: "",
        treatment_type: "",
        treatment_date: TODAY,
        status: "Completed",
        cost: "",
        description: "",
        notes: "",
      });
      setSuccessMsg("Treatment record saved to Supabase.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitBill(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await hmsApi.addMedicalBill(patient.hospital_patient_id, billForm);
      await refreshPatient();
      setShowBillForm(false);
      setBillForm({
        bill_date: TODAY,
        treatment_id: "",
        consultation_fee: "600",
        treatment_cost: "0",
        lab_charges: "0",
        imaging_charges: "0",
        medicine_charges: "0",
        payment_method: "UPI",
        payment_status: "Paid",
        notes: "",
      });
      setSuccessMsg("Medical bill saved to Supabase.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function markBillPaid(billNumber) {
    setError("");
    try {
      await hmsApi.updateBillStatus(billNumber, { payment_status: "Paid" });
      await refreshPatient();
      setSuccessMsg(`Marked ${billNumber} as Paid.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <button className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={15} /> Back to Patients
        </button>
        <button className="btn btn-primary" onClick={() => setShowEditModal(true)}>
          <Pencil size={15} /> Edit Patient Info
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      {/* Patient Information Header */}
      <div className="card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="badge badge-blue mono">{patient.hospital_patient_id}</span>
              <span className="badge badge-neutral">
                Blood Group: {patient.blood_group || "N/A"}
              </span>
              <span className="badge badge-danger">
                Allergies: {patient.known_allergies || "None"}
              </span>
            </div>
            <h2 style={{ margin: "10px 0 4px", fontSize: 22, color: "var(--blue-900)" }}>
              {patient.full_name}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>
              {patient.gender} • DOB: {patient.date_of_birth || "—"} • Phone:{" "}
              {patient.mobile_number || "—"} • Email: {patient.email || "—"}
            </p>
          </div>

          <div style={{ fontSize: 13, color: "var(--text-secondary)", maxWidth: 380 }}>
            <div>
              <strong>Address:</strong>{" "}
              {[patient.address, patient.city, patient.state, patient.pin_code]
                .filter(Boolean)
                .join(", ") || "—"}
            </div>
            <div style={{ marginTop: 4 }}>
              <strong>Emergency Contact:</strong> {patient.emergency_contact_name || "—"}
              {patient.emergency_contact_relation
                ? ` (${patient.emergency_contact_relation})`
                : ""}{" "}
              {patient.emergency_contact_number ? `• ${patient.emergency_contact_number}` : ""}
            </div>
            {patient.emergency_info && (
              <div style={{ marginTop: 4 }}>
                <strong>Clinical Notes:</strong> {patient.emergency_info}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <datalist id="abc-doctors-list">
        {doctors.map((doc) => (
          <option key={doc.doctor_code} value={doc.name}>
            {doc.department_name} — {doc.specialization}
          </option>
        ))}
      </datalist>

      <div className="card">
        <div className="tabs">
          {[
            {
              id: "history",
              label: `Medical History (${chronologicalHistory.length})`,
              icon: Clock,
            },
            {
              id: "consultations",
              label: `Consultations (${patient.consultations?.length || 0})`,
              icon: Stethoscope,
            },
            {
              id: "prescriptions",
              label: `Prescriptions (${patient.prescriptions?.length || 0})`,
              icon: Pill,
            },
            {
              id: "lab_reports",
              label: `Lab Reports (${patient.lab_reports?.length || 0})`,
              icon: FlaskConical,
            },
            {
              id: "imaging_reports",
              label: `Imaging Reports (${patient.imaging_reports?.length || 0})`,
              icon: Scan,
            },
            {
              id: "treatments",
              label: `Treatments (${patient.treatments?.length || 0})`,
              icon: Activity,
            },
            {
              id: "bills",
              label: `Medical Bills (${patient.medical_bills?.length || 0})`,
              icon: Receipt,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={15} /> {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 18 }}>
          {/* CHRONOLOGICAL MEDICAL HISTORY TAB */}
          {activeTab === "history" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Chronological Medical History</h3>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setActiveTab("consultations");
                      setShowConsultForm(true);
                    }}
                  >
                    + Consultation
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setActiveTab("prescriptions");
                      setShowRxForm(true);
                    }}
                  >
                    + Prescription
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setActiveTab("lab_reports");
                      setShowLabForm(true);
                    }}
                  >
                    + Lab Report
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setActiveTab("imaging_reports");
                      setShowImgForm(true);
                    }}
                  >
                    + Imaging
                  </button>
                </div>
              </div>

              {chronologicalHistory.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No medical records recorded for this patient yet.
                </p>
              ) : (
                chronologicalHistory.map((item) => (
                  <div className="record-card" key={item.key}>
                    <div className="record-meta">
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className={`badge ${item.badge}`}>{item.label}</span>
                        <strong style={{ color: "var(--blue-900)" }}>{item.title}</strong>
                      </div>
                      <span className="badge badge-blue mono">{item.date}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                      {item.subtitle}
                    </div>
                    {item.summary && <div style={{ fontSize: 13.5 }}>{item.summary}</div>}
                  </div>
                ))
              )}
            </div>
          )}

          {/* CONSULTATIONS TAB */}
          {activeTab === "consultations" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Consultation Records</h3>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowConsultForm((v) => !v)}
                >
                  <Plus size={14} /> {showConsultForm ? "Close Form" : "Add Consultation"}
                </button>
              </div>

              {showConsultForm && (
                <form
                  onSubmit={submitConsultation}
                  className="record-card"
                  style={{ background: "var(--blue-50)" }}
                >
                  <div className="form-grid">
                    {departments.length > 0 && (
                      <div className="field">
                        <label>Filter by Department (optional)</label>
                        <select
                          className="select"
                          value={consultForm.department_id}
                          onChange={(e) => {
                            const deptId = e.target.value;
                            const firstDoc = doctors.find(
                              (doc) => String(doc.department_id) === String(deptId)
                            );
                            setConsultForm({
                              ...consultForm,
                              department_id: deptId,
                              doctor_name: firstDoc ? firstDoc.name : consultForm.doctor_name,
                            });
                          }}
                        >
                          <option value="">All Departments</option>
                          {departments.map((dept) => (
                            <option key={dept.id} value={dept.id}>
                              {dept.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="field">
                      <label>Doctor Name *</label>
                      <input
                        className="input"
                        list="abc-doctors-list"
                        required
                        value={consultForm.doctor_name}
                        onChange={(e) =>
                          setConsultForm({ ...consultForm, doctor_name: e.target.value })
                        }
                        placeholder="Dr. Meera Nair"
                      />
                    </div>
                    <div className="field">
                      <label>Consultation Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        value={consultForm.consultation_date}
                        onChange={(e) =>
                          setConsultForm({ ...consultForm, consultation_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="field full">
                      <label>Diagnosis *</label>
                      <input
                        className="input"
                        required
                        value={consultForm.diagnosis}
                        onChange={(e) =>
                          setConsultForm({ ...consultForm, diagnosis: e.target.value })
                        }
                        placeholder="Primary clinical diagnosis"
                      />
                    </div>
                    <div className="field full">
                      <label>Description *</label>
                      <textarea
                        className="textarea"
                        required
                        value={consultForm.description}
                        onChange={(e) =>
                          setConsultForm({ ...consultForm, description: e.target.value })
                        }
                        placeholder="Clinical observations, vitals, examination summary..."
                      />
                    </div>
                    <div className="field">
                      <label>Symptoms</label>
                      <input
                        className="input"
                        value={consultForm.symptoms}
                        onChange={(e) =>
                          setConsultForm({ ...consultForm, symptoms: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Next Appointment Date</label>
                      <input
                        className="input"
                        type="date"
                        value={consultForm.next_appointment_date}
                        onChange={(e) =>
                          setConsultForm({
                            ...consultForm,
                            next_appointment_date: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Treatment Advice</label>
                      <input
                        className="input"
                        value={consultForm.treatment_advice}
                        onChange={(e) =>
                          setConsultForm({ ...consultForm, treatment_advice: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Follow-up Recommendation</label>
                      <input
                        className="input"
                        value={consultForm.follow_up_recommendation}
                        onChange={(e) =>
                          setConsultForm({
                            ...consultForm,
                            follow_up_recommendation: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Save Consultation
                    </button>
                  </div>
                </form>
              )}

              {(patient.consultations || []).length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No consultations recorded yet.
                </p>
              ) : (
                patient.consultations.map((c) => (
                  <div className="record-card" key={c.id}>
                    <div className="record-meta">
                      <div>
                        <strong style={{ fontSize: 15, color: "var(--blue-900)" }}>
                          {c.diagnosis}
                        </strong>
                        <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                          {c.doctor_name}
                        </div>
                      </div>
                      <span className="badge badge-blue mono">{c.consultation_date}</span>
                    </div>
                    {c.symptoms && (
                      <div style={{ fontSize: 13.5 }}>
                        <strong>Symptoms:</strong> {c.symptoms}
                      </div>
                    )}
                    {c.description && (
                      <div style={{ fontSize: 13.5 }}>
                        <strong>Description:</strong> {c.description}
                      </div>
                    )}
                    {c.treatment_advice && (
                      <div style={{ fontSize: 13.5 }}>
                        <strong>Treatment Advice:</strong> {c.treatment_advice}
                      </div>
                    )}
                    {(c.follow_up_recommendation || c.next_appointment_date) && (
                      <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                        <strong>Follow-up:</strong> {c.follow_up_recommendation || "—"}{" "}
                        {c.next_appointment_date ? `• Next visit: ${c.next_appointment_date}` : ""}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* PRESCRIPTIONS TAB */}
          {activeTab === "prescriptions" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Prescriptions & Medicines</h3>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowRxForm((v) => !v)}
                >
                  <Plus size={14} /> {showRxForm ? "Close Form" : "Add Prescription"}
                </button>
              </div>

              {showRxForm && (
                <form
                  onSubmit={submitPrescription}
                  className="record-card"
                  style={{ background: "var(--blue-50)" }}
                >
                  <div className="form-grid">
                    <div className="field">
                      <label>Doctor Name *</label>
                      <input
                        className="input"
                        list="abc-doctors-list"
                        required
                        value={rxForm.doctor_name}
                        onChange={(e) => setRxForm({ ...rxForm, doctor_name: e.target.value })}
                        placeholder="Dr. Arvind Deshpande"
                      />
                    </div>
                    <div className="field">
                      <label>Prescription Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        value={rxForm.prescription_date}
                        onChange={(e) =>
                          setRxForm({ ...rxForm, prescription_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="field full">
                      <label>General Notes</label>
                      <input
                        className="input"
                        value={rxForm.notes}
                        onChange={(e) => setRxForm({ ...rxForm, notes: e.target.value })}
                        placeholder="General prescription instructions"
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 13.5, color: "var(--blue-900)" }}>Medicines *</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setRxForm({
                          ...rxForm,
                          medicines: [
                            ...rxForm.medicines,
                            {
                              medicine_name: "",
                              dosage: "",
                              frequency: "Once daily",
                              duration: "30 days",
                              morning: true,
                              afternoon: false,
                              night: false,
                              food_instruction: "After food",
                              instructions: "",
                            },
                          ],
                        })
                      }
                    >
                      <Plus size={13} /> Add Medicine Row
                    </button>
                  </div>

                  {rxForm.medicines.map((med, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "#ffffff",
                        border: "1px solid var(--border-color)",
                        borderRadius: 10,
                        padding: 12,
                      }}
                    >
                      <div className="form-grid-3">
                        <div className="field">
                          <label>Medicine Name *</label>
                          <input
                            className="input"
                            required
                            value={med.medicine_name}
                            onChange={(e) => {
                              const next = [...rxForm.medicines];
                              next[idx].medicine_name = e.target.value;
                              setRxForm({ ...rxForm, medicines: next });
                            }}
                            placeholder="e.g. Metformin SR"
                          />
                        </div>
                        <div className="field">
                          <label>Dosage *</label>
                          <input
                            className="input"
                            required
                            value={med.dosage}
                            onChange={(e) => {
                              const next = [...rxForm.medicines];
                              next[idx].dosage = e.target.value;
                              setRxForm({ ...rxForm, medicines: next });
                            }}
                            placeholder="e.g. 500 mg"
                          />
                        </div>
                        <div className="field">
                          <label>Frequency *</label>
                          <input
                            className="input"
                            required
                            value={med.frequency}
                            onChange={(e) => {
                              const next = [...rxForm.medicines];
                              next[idx].frequency = e.target.value;
                              setRxForm({ ...rxForm, medicines: next });
                            }}
                            placeholder="e.g. Twice daily"
                          />
                        </div>
                        <div className="field">
                          <label>Duration *</label>
                          <input
                            className="input"
                            required
                            value={med.duration}
                            onChange={(e) => {
                              const next = [...rxForm.medicines];
                              next[idx].duration = e.target.value;
                              setRxForm({ ...rxForm, medicines: next });
                            }}
                            placeholder="e.g. 30 days"
                          />
                        </div>
                        <div className="field">
                          <label>Instructions</label>
                          <input
                            className="input"
                            value={med.instructions}
                            onChange={(e) => {
                              const next = [...rxForm.medicines];
                              next[idx].instructions = e.target.value;
                              setRxForm({ ...rxForm, medicines: next });
                            }}
                            placeholder="e.g. Take after breakfast"
                          />
                        </div>
                        <div className="field">
                          <label>Schedule (M / A / N)</label>
                          <div style={{ display: "flex", gap: 10, paddingTop: 6 }}>
                            {[
                              ["morning", "M"],
                              ["afternoon", "A"],
                              ["night", "N"],
                            ].map(([fieldKey, shortLabel]) => (
                              <label
                                key={fieldKey}
                                style={{ display: "flex", alignItems: "center", gap: 4 }}
                              >
                                <input
                                  type="checkbox"
                                  checked={med[fieldKey]}
                                  onChange={(e) => {
                                    const next = [...rxForm.medicines];
                                    next[idx][fieldKey] = e.target.checked;
                                    setRxForm({ ...rxForm, medicines: next });
                                  }}
                                />
                                {shortLabel}
                              </label>
                            ))}
                            {rxForm.medicines.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                style={{ marginLeft: "auto" }}
                                onClick={() =>
                                  setRxForm({
                                    ...rxForm,
                                    medicines: rxForm.medicines.filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Save Prescription
                    </button>
                  </div>
                </form>
              )}

              {(patient.prescriptions || []).length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No prescriptions recorded yet.
                </p>
              ) : (
                patient.prescriptions.map((rx) => (
                  <div className="record-card" key={rx.id}>
                    <div className="record-meta">
                      <div>
                        <strong style={{ color: "var(--blue-900)" }}>{rx.doctor_name}</strong>
                        {rx.notes && (
                          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                            {rx.notes}
                          </div>
                        )}
                      </div>
                      <span className="badge badge-blue mono">{rx.prescription_date}</span>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Medicine Name</th>
                            <th>Dosage</th>
                            <th>Frequency</th>
                            <th>Duration</th>
                            <th>Instructions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(rx.medicines || []).map((m) => (
                            <tr key={m.id}>
                              <td style={{ fontWeight: 600 }}>{m.medicine_name}</td>
                              <td>{m.dosage}</td>
                              <td>{m.frequency}</td>
                              <td>{m.duration}</td>
                              <td>
                                {[m.food_instruction, m.instructions].filter(Boolean).join(" • ") ||
                                  "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* LAB REPORTS TAB */}
          {activeTab === "lab_reports" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Laboratory Reports & Parameters</h3>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowLabForm((v) => !v)}
                >
                  <Plus size={14} /> {showLabForm ? "Close Form" : "Add Lab Report"}
                </button>
              </div>

              {showLabForm && (
                <form
                  onSubmit={submitLabReport}
                  className="record-card"
                  style={{ background: "var(--blue-50)" }}
                >
                  <div className="form-grid">
                    <div className="field">
                      <label>Test Name *</label>
                      <input
                        className="input"
                        required
                        value={labForm.test_name}
                        onChange={(e) => setLabForm({ ...labForm, test_name: e.target.value })}
                        placeholder="e.g. Complete Blood Count (CBC)"
                      />
                    </div>
                    <div className="field">
                      <label>Report Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        value={labForm.report_date}
                        onChange={(e) => setLabForm({ ...labForm, report_date: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Laboratory Name</label>
                      <input
                        className="input"
                        value={labForm.laboratory_name}
                        onChange={(e) =>
                          setLabForm({ ...labForm, laboratory_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Verified By</label>
                      <input
                        className="input"
                        value={labForm.verified_by}
                        onChange={(e) => setLabForm({ ...labForm, verified_by: e.target.value })}
                        placeholder="Dr. Harish Menon, MD Pathology"
                      />
                    </div>
                    <div className="field full">
                      <label>Results *</label>
                      <textarea
                        className="textarea"
                        required
                        value={labForm.results_summary}
                        onChange={(e) =>
                          setLabForm({ ...labForm, results_summary: e.target.value })
                        }
                        placeholder="Overall pathology results and summary..."
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 13.5, color: "var(--blue-900)" }}>Parameters</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setLabForm({
                          ...labForm,
                          parameters: [
                            ...labForm.parameters,
                            {
                              parameter_name: "",
                              measured_value: "",
                              unit: "",
                              reference_range: "",
                              abnormal_flag: "normal",
                            },
                          ],
                        })
                      }
                    >
                      <Plus size={13} /> Add Parameter Row
                    </button>
                  </div>

                  {labForm.parameters.map((param, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "#ffffff",
                        border: "1px solid var(--border-color)",
                        borderRadius: 10,
                        padding: 12,
                      }}
                    >
                      <div className="form-grid-3">
                        <div className="field">
                          <label>Parameter</label>
                          <input
                            className="input"
                            value={param.parameter_name}
                            onChange={(e) => {
                              const next = [...labForm.parameters];
                              next[idx].parameter_name = e.target.value;
                              setLabForm({ ...labForm, parameters: next });
                            }}
                            placeholder="e.g. Hemoglobin"
                          />
                        </div>
                        <div className="field">
                          <label>Value</label>
                          <input
                            className="input"
                            value={param.measured_value}
                            onChange={(e) => {
                              const next = [...labForm.parameters];
                              next[idx].measured_value = e.target.value;
                              setLabForm({ ...labForm, parameters: next });
                            }}
                            placeholder="e.g. 13.6"
                          />
                        </div>
                        <div className="field">
                          <label>Unit</label>
                          <input
                            className="input"
                            value={param.unit}
                            onChange={(e) => {
                              const next = [...labForm.parameters];
                              next[idx].unit = e.target.value;
                              setLabForm({ ...labForm, parameters: next });
                            }}
                            placeholder="e.g. g/dL"
                          />
                        </div>
                        <div className="field">
                          <label>Reference Range</label>
                          <input
                            className="input"
                            value={param.reference_range}
                            onChange={(e) => {
                              const next = [...labForm.parameters];
                              next[idx].reference_range = e.target.value;
                              setLabForm({ ...labForm, parameters: next });
                            }}
                            placeholder="e.g. 12.0 - 15.5"
                          />
                        </div>
                        <div className="field">
                          <label>Status Flag</label>
                          <div style={{ display: "flex", gap: 8 }}>
                            <select
                              className="select"
                              value={param.abnormal_flag}
                              onChange={(e) => {
                                const next = [...labForm.parameters];
                                next[idx].abnormal_flag = e.target.value;
                                setLabForm({ ...labForm, parameters: next });
                              }}
                            >
                              <option value="normal">Normal</option>
                              <option value="high">High</option>
                              <option value="low">Low</option>
                            </select>
                            {labForm.parameters.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() =>
                                  setLabForm({
                                    ...labForm,
                                    parameters: labForm.parameters.filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Save Lab Report
                    </button>
                  </div>
                </form>
              )}

              {(patient.lab_reports || []).length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No laboratory reports recorded yet.
                </p>
              ) : (
                patient.lab_reports.map((lab) => (
                  <div className="record-card" key={lab.id}>
                    <div className="record-meta">
                      <div>
                        <strong style={{ fontSize: 15, color: "var(--blue-900)" }}>
                          {lab.test_name}
                        </strong>
                        <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                          {lab.laboratory_name}
                          {lab.verified_by ? ` • Verified by ${lab.verified_by}` : ""}
                        </div>
                      </div>
                      <span className="badge badge-blue mono">{lab.report_date}</span>
                    </div>
                    {lab.results_summary && (
                      <div style={{ fontSize: 13.5 }}>
                        <strong>Results:</strong> {lab.results_summary}
                      </div>
                    )}
                    {(lab.parameters || []).length > 0 && (
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>Parameter</th>
                              <th>Value</th>
                              <th>Unit</th>
                              <th>Reference Range</th>
                              <th>Flag</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lab.parameters.map((param) => (
                              <tr key={param.id}>
                                <td style={{ fontWeight: 600 }}>{param.parameter_name}</td>
                                <td className="mono">{param.measured_value}</td>
                                <td>{param.unit || "—"}</td>
                                <td>{param.reference_range || "—"}</td>
                                <td>
                                  <span
                                    className={`badge ${
                                      param.abnormal_flag === "normal"
                                        ? "badge-success"
                                        : param.abnormal_flag === "high"
                                          ? "badge-danger"
                                          : "badge-warning"
                                    }`}
                                  >
                                    {param.abnormal_flag.toUpperCase()}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* IMAGING REPORTS TAB */}
          {activeTab === "imaging_reports" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Radiology & Imaging Reports</h3>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowImgForm((v) => !v)}
                >
                  <Plus size={14} /> {showImgForm ? "Close Form" : "Add Imaging Report"}
                </button>
              </div>

              {showImgForm && (
                <form
                  onSubmit={submitImagingReport}
                  className="record-card"
                  style={{ background: "var(--blue-50)" }}
                >
                  <div className="form-grid">
                    <div className="field">
                      <label>Imaging Type *</label>
                      <input
                        className="input"
                        required
                        value={imgForm.imaging_type}
                        onChange={(e) => setImgForm({ ...imgForm, imaging_type: e.target.value })}
                        placeholder="e.g. Chest X-Ray PA View / MRI Brain"
                      />
                    </div>
                    <div className="field">
                      <label>Report Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        value={imgForm.imaging_date}
                        onChange={(e) => setImgForm({ ...imgForm, imaging_date: e.target.value })}
                      />
                    </div>
                    <div className="field full">
                      <label>Radiologist Name</label>
                      <input
                        className="input"
                        value={imgForm.radiologist_name}
                        onChange={(e) =>
                          setImgForm({ ...imgForm, radiologist_name: e.target.value })
                        }
                        placeholder="Dr. Ritu Sharma"
                      />
                    </div>
                    <div className="field full">
                      <label>Report Description *</label>
                      <textarea
                        className="textarea"
                        required
                        value={imgForm.report_text}
                        onChange={(e) => setImgForm({ ...imgForm, report_text: e.target.value })}
                        placeholder="Study technique and clinical description..."
                      />
                    </div>
                    <div className="field full">
                      <label>Findings *</label>
                      <textarea
                        className="textarea"
                        required
                        value={imgForm.findings}
                        onChange={(e) => setImgForm({ ...imgForm, findings: e.target.value })}
                        placeholder="Key radiological findings and impression..."
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Save Imaging Report
                    </button>
                  </div>
                </form>
              )}

              {(patient.imaging_reports || []).length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No imaging reports recorded yet.
                </p>
              ) : (
                patient.imaging_reports.map((img) => (
                  <div className="record-card" key={img.id}>
                    <div className="record-meta">
                      <div>
                        <strong style={{ fontSize: 15, color: "var(--blue-900)" }}>
                          {img.imaging_type}
                        </strong>
                        {img.radiologist_name && (
                          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                            Radiologist: {img.radiologist_name}
                          </div>
                        )}
                      </div>
                      <span className="badge badge-blue mono">{img.imaging_date}</span>
                    </div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
                      <strong>Report Description:</strong> {img.report_text}
                    </div>
                    {img.findings && (
                      <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
                        <strong>Findings:</strong> {img.findings}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TREATMENTS TAB */}
          {activeTab === "treatments" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Procedures & Treatments</h3>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowTreatmentForm((v) => !v)}
                >
                  <Plus size={14} /> {showTreatmentForm ? "Close Form" : "Add Treatment"}
                </button>
              </div>

              {showTreatmentForm && (
                <form
                  onSubmit={submitTreatment}
                  className="record-card"
                  style={{ background: "var(--blue-50)" }}
                >
                  <div className="form-grid-3">
                    <div className="field">
                      <label>Treatment Type *</label>
                      <input
                        className="input"
                        required
                        value={treatmentForm.treatment_type}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, treatment_type: e.target.value })
                        }
                        placeholder="e.g. Physiotherapy / Nebulization"
                      />
                    </div>
                    <div className="field">
                      <label>Doctor Name *</label>
                      <input
                        className="input"
                        list="abc-doctors-list"
                        required
                        value={treatmentForm.doctor_name}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, doctor_name: e.target.value })
                        }
                        placeholder="Dr. Raghavan Iyer"
                      />
                    </div>
                    <div className="field">
                      <label>Treatment Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        value={treatmentForm.treatment_date}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, treatment_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Status</label>
                      <select
                        className="select"
                        value={treatmentForm.status}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, status: e.target.value })
                        }
                      >
                        <option value="Completed">Completed</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Planned">Planned</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Cost (INR)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={treatmentForm.cost}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, cost: e.target.value })
                        }
                        placeholder="1500"
                      />
                    </div>
                    <div className="field">
                      <label>Notes</label>
                      <input
                        className="input"
                        value={treatmentForm.notes}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, notes: e.target.value })
                        }
                      />
                    </div>
                    <div className="field full">
                      <label>Treatment Description</label>
                      <textarea
                        className="textarea"
                        value={treatmentForm.description}
                        onChange={(e) =>
                          setTreatmentForm({ ...treatmentForm, description: e.target.value })
                        }
                        placeholder="Procedure details and clinical response..."
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Save Treatment
                    </button>
                  </div>
                </form>
              )}

              {(patient.treatments || []).length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No treatments recorded yet.
                </p>
              ) : (
                patient.treatments.map((trt) => (
                  <div className="record-card" key={trt.id}>
                    <div className="record-meta">
                      <div>
                        <span className="badge badge-blue mono" style={{ marginRight: 8 }}>
                          {trt.treatment_code}
                        </span>
                        <strong style={{ fontSize: 15, color: "var(--blue-900)" }}>
                          {trt.treatment_type}
                        </strong>
                        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                          {trt.doctor_name} • Cost: ₹{Number(trt.cost || 0).toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span
                          className={`badge ${
                            trt.status === "Completed"
                              ? "badge-success"
                              : trt.status === "Cancelled"
                                ? "badge-danger"
                                : "badge-warning"
                          }`}
                        >
                          {trt.status}
                        </span>
                        <span className="badge badge-blue mono">{trt.treatment_date}</span>
                      </div>
                    </div>
                    {trt.description && <div style={{ fontSize: 13.5 }}>{trt.description}</div>}
                    {trt.notes && (
                      <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                        Notes: {trt.notes}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* MEDICAL BILLS TAB */}
          {activeTab === "bills" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">Medical Billing & Invoices</h3>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowBillForm((v) => !v)}
                >
                  <Plus size={14} /> {showBillForm ? "Close Form" : "Create Bill"}
                </button>
              </div>

              {showBillForm && (
                <form
                  onSubmit={submitBill}
                  className="record-card"
                  style={{ background: "var(--blue-50)" }}
                >
                  <div className="form-grid-3">
                    <div className="field">
                      <label>Bill Date *</label>
                      <input
                        className="input"
                        type="date"
                        required
                        value={billForm.bill_date}
                        onChange={(e) => setBillForm({ ...billForm, bill_date: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Linked Treatment (optional)</label>
                      <select
                        className="select"
                        value={billForm.treatment_id}
                        onChange={(e) =>
                          setBillForm({ ...billForm, treatment_id: e.target.value })
                        }
                      >
                        <option value="">None</option>
                        {(patient.treatments || []).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.treatment_code} — {t.treatment_type}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Consultation Fee (₹)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={billForm.consultation_fee}
                        onChange={(e) =>
                          setBillForm({ ...billForm, consultation_fee: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Treatment Cost (₹)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={billForm.treatment_cost}
                        onChange={(e) =>
                          setBillForm({ ...billForm, treatment_cost: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Lab Charges (₹)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={billForm.lab_charges}
                        onChange={(e) =>
                          setBillForm({ ...billForm, lab_charges: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Imaging Charges (₹)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={billForm.imaging_charges}
                        onChange={(e) =>
                          setBillForm({ ...billForm, imaging_charges: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Medicine Charges (₹)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={billForm.medicine_charges}
                        onChange={(e) =>
                          setBillForm({ ...billForm, medicine_charges: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Payment Method</label>
                      <select
                        className="select"
                        value={billForm.payment_method}
                        onChange={(e) =>
                          setBillForm({ ...billForm, payment_method: e.target.value })
                        }
                      >
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Credit Card">Credit Card</option>
                        <option value="Debit Card">Debit Card</option>
                        <option value="Insurance">Insurance</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Payment Status</label>
                      <select
                        className="select"
                        value={billForm.payment_status}
                        onChange={(e) =>
                          setBillForm({ ...billForm, payment_status: e.target.value })
                        }
                      >
                        <option value="Paid">Paid</option>
                        <option value="Pending">Pending</option>
                        <option value="Partially Paid">Partially Paid</option>
                        <option value="Insurance Claimed">Insurance Claimed</option>
                      </select>
                    </div>
                    <div className="field full">
                      <label>Billing Notes</label>
                      <input
                        className="input"
                        value={billForm.notes}
                        onChange={(e) => setBillForm({ ...billForm, notes: e.target.value })}
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Save Medical Bill
                    </button>
                  </div>
                </form>
              )}

              {(patient.medical_bills || []).length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  No medical bills recorded yet.
                </p>
              ) : (
                patient.medical_bills.map((bill) => (
                  <div className="record-card" key={bill.id}>
                    <div className="record-meta">
                      <div>
                        <span className="badge badge-blue mono" style={{ marginRight: 8 }}>
                          {bill.bill_number}
                        </span>
                        <strong style={{ fontSize: 16, color: "var(--blue-900)" }}>
                          Total: ₹{Number(bill.total_amount || 0).toLocaleString("en-IN")}
                        </strong>
                        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                          Method: {bill.payment_method}
                          {bill.notes ? ` • ${bill.notes}` : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <span
                          className={`badge ${
                            bill.payment_status === "Paid" ? "badge-success" : "badge-warning"
                          }`}
                        >
                          {bill.payment_status}
                        </span>
                        <span className="badge badge-blue mono">{bill.bill_date}</span>
                        {bill.payment_status !== "Paid" && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => markBillPaid(bill.bill_number)}
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Consultation</th>
                            <th>Treatment</th>
                            <th>Lab</th>
                            <th>Imaging</th>
                            <th>Medicines</th>
                            <th>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>₹{Number(bill.consultation_fee || 0).toLocaleString("en-IN")}</td>
                            <td>₹{Number(bill.treatment_cost || 0).toLocaleString("en-IN")}</td>
                            <td>₹{Number(bill.lab_charges || 0).toLocaleString("en-IN")}</td>
                            <td>₹{Number(bill.imaging_charges || 0).toLocaleString("en-IN")}</td>
                            <td>₹{Number(bill.medicine_charges || 0).toLocaleString("en-IN")}</td>
                            <td style={{ fontWeight: 700 }}>
                              ₹{Number(bill.total_amount || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {showEditModal && (
        <EditPatientModal
          patient={patient}
          onClose={() => setShowEditModal(false)}
          onUpdated={(updated) => {
            onPatientUpdated(updated);
            setShowEditModal(false);
            setSuccessMsg(`Updated details for ${updated.full_name} (${updated.hospital_patient_id}).`);
          }}
        />
      )}
    </>
  );
}
