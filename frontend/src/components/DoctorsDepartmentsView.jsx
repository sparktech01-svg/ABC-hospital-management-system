import { useCallback, useEffect, useState } from "react";
import { Building2, Plus, Search, Stethoscope } from "lucide-react";
import { hmsApi } from "../api/client";

export default function DoctorsDepartmentsView() {
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [showDeptForm, setShowDeptForm] = useState(false);
  const [deptForm, setDeptForm] = useState({
    name: "",
    department_code: "",
    head_of_department: "",
    floor_location: "",
    description: "",
  });

  const [showDocForm, setShowDocForm] = useState(false);
  const [docForm, setDocForm] = useState({
    name: "",
    department_id: "",
    specialization: "",
    qualification: "",
    registration_number: "",
    phone: "",
    email: "",
    consultation_days: "Mon - Sat",
    opd_timings: "09:00 AM - 05:00 PM",
  });

  const [submitting, setSubmitting] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [deptRes, docRes] = await Promise.all([
        hmsApi.listDepartments(),
        hmsApi.listDoctors({ search, departmentId: selectedDeptId }),
      ]);
      const deptList = deptRes.departments || [];
      setDepartments(deptList);
      setDoctors(docRes.doctors || []);
      if (deptList.length > 0) {
        setDocForm((prev) =>
          prev.department_id ? prev : { ...prev, department_id: String(deptList[0].id) }
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, selectedDeptId]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadDirectory();
    }, 150);
    return () => clearTimeout(t);
  }, [loadDirectory]);

  async function handleCreateDepartment(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const res = await hmsApi.createDepartment(deptForm);
      setShowDeptForm(false);
      setDeptForm({
        name: "",
        department_code: "",
        head_of_department: "",
        floor_location: "",
        description: "",
      });
      setSuccessMsg(`Added department: ${res.department.name}`);
      await loadDirectory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateDoctor(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const res = await hmsApi.createDoctor(docForm);
      setShowDocForm(false);
      setDocForm((prev) => ({
        name: "",
        department_id: prev.department_id,
        specialization: "",
        qualification: "",
        registration_number: "",
        phone: "",
        email: "",
        consultation_days: "Mon - Sat",
        opd_timings: "09:00 AM - 05:00 PM",
      }));
      setSuccessMsg(`Added doctor: ${res.doctor.name} (${res.doctor.department_name})`);
      await loadDirectory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      {/* Departments Section */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Building2 size={18} /> Hospital Departments ({departments.length})
            </h2>
            <p style={{ margin: "3px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
              Click a department card to filter doctors, or add a new clinical department.
            </p>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowDeptForm((v) => !v)}
          >
            <Plus size={14} /> {showDeptForm ? "Close Form" : "Add Department"}
          </button>
        </div>

        {showDeptForm && (
          <form
            onSubmit={handleCreateDepartment}
            className="record-card"
            style={{ background: "var(--blue-50)", marginBottom: 16 }}
          >
            <div className="form-grid-3">
              <div className="field">
                <label>Department Name *</label>
                <input
                  className="input"
                  required
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  placeholder="e.g. Dermatology"
                />
              </div>
              <div className="field">
                <label>Department Code</label>
                <input
                  className="input mono"
                  value={deptForm.department_code}
                  onChange={(e) =>
                    setDeptForm({ ...deptForm, department_code: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. DEPT-DERM"
                />
              </div>
              <div className="field">
                <label>Head of Department</label>
                <input
                  className="input"
                  value={deptForm.head_of_department}
                  onChange={(e) =>
                    setDeptForm({ ...deptForm, head_of_department: e.target.value })
                  }
                  placeholder="e.g. Dr. Kavita Rao"
                />
              </div>
              <div className="field">
                <label>Floor / Wing</label>
                <input
                  className="input"
                  value={deptForm.floor_location}
                  onChange={(e) => setDeptForm({ ...deptForm, floor_location: e.target.value })}
                  placeholder="e.g. 2nd Floor, Wing B"
                />
              </div>
              <div className="field full">
                <label>Description</label>
                <input
                  className="input"
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  placeholder="Department services and clinical scope"
                />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                Save Department
              </button>
            </div>
          </form>
        )}

        <div className="stats-grid">
          {departments.map((d) => {
            const active = String(selectedDeptId) === String(d.id);
            return (
              <button
                type="button"
                key={d.id}
                onClick={() => setSelectedDeptId(active ? "" : String(d.id))}
                className="stat-card"
                style={{
                  textAlign: "left",
                  cursor: "pointer",
                  borderColor: active ? "var(--blue-700)" : "var(--border-color)",
                  background: active ? "var(--blue-50)" : "#ffffff",
                }}
              >
                <div className="stat-top">
                  <span className="mono" style={{ color: "var(--blue-700)" }}>
                    {d.department_code}
                  </span>
                  <span className="badge badge-blue">{d.doctors_count} Doctor(s)</span>
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "var(--blue-900)" }}>
                  {d.name}
                </div>
                <div className="stat-caption">
                  {d.head_of_department ? `HOD: ${d.head_of_department}` : d.floor_location || "—"}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Doctors Section */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Stethoscope size={18} /> Doctors Directory ({doctors.length})
            </h2>
            <p style={{ margin: "3px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
              Doctors, departments, qualifications, medical registration numbers, and OPD schedules.
            </p>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowDocForm((v) => !v)}
          >
            <Plus size={14} /> {showDocForm ? "Close Form" : "Add Doctor"}
          </button>
        </div>

        {showDocForm && (
          <form
            onSubmit={handleCreateDoctor}
            className="record-card"
            style={{ background: "var(--blue-50)", marginBottom: 16 }}
          >
            <div className="form-grid-3">
              <div className="field">
                <label>Doctor Name *</label>
                <input
                  className="input"
                  required
                  value={docForm.name}
                  onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
                  placeholder="Dr. Anjali Menon"
                />
              </div>
              <div className="field">
                <label>Department *</label>
                <select
                  className="select"
                  required
                  value={docForm.department_id}
                  onChange={(e) => setDocForm({ ...docForm, department_id: e.target.value })}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.department_code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Specialization *</label>
                <input
                  className="input"
                  required
                  value={docForm.specialization}
                  onChange={(e) => setDocForm({ ...docForm, specialization: e.target.value })}
                  placeholder="e.g. Clinical Cardiology"
                />
              </div>
              <div className="field">
                <label>Qualification</label>
                <input
                  className="input"
                  value={docForm.qualification}
                  onChange={(e) => setDocForm({ ...docForm, qualification: e.target.value })}
                  placeholder="e.g. MBBS, MD"
                />
              </div>
              <div className="field">
                <label>Medical Registration No. *</label>
                <input
                  className="input mono"
                  required
                  value={docForm.registration_number}
                  onChange={(e) =>
                    setDocForm({ ...docForm, registration_number: e.target.value })
                  }
                  placeholder="e.g. KMC-81045"
                />
              </div>
              <div className="field">
                <label>Phone</label>
                <input
                  className="input"
                  value={docForm.phone}
                  onChange={(e) => setDocForm({ ...docForm, phone: e.target.value })}
                  placeholder="10-digit phone"
                />
              </div>
              <div className="field">
                <label>Email</label>
                <input
                  className="input"
                  type="email"
                  value={docForm.email}
                  onChange={(e) => setDocForm({ ...docForm, email: e.target.value })}
                  placeholder="doctor@abchospital.example.org"
                />
              </div>
              <div className="field">
                <label>OPD Days</label>
                <input
                  className="input"
                  value={docForm.consultation_days}
                  onChange={(e) => setDocForm({ ...docForm, consultation_days: e.target.value })}
                />
              </div>
              <div className="field">
                <label>OPD Timings</label>
                <input
                  className="input"
                  value={docForm.opd_timings}
                  onChange={(e) => setDocForm({ ...docForm, opd_timings: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                Save Doctor
              </button>
            </div>
          </form>
        )}

        <div className="toolbar" style={{ marginBottom: 16 }}>
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              type="text"
              placeholder="Search doctors by name, code, department, or specialization..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {selectedDeptId && (
            <button className="btn btn-secondary btn-sm" onClick={() => setSelectedDeptId("")}>
              Clear Department Filter
            </button>
          )}
        </div>

        {loading ? (
          <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>Loading doctors directory...</p>
        ) : doctors.length === 0 ? (
          <div className="alert alert-info">No doctors matched the current filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Doctor Name</th>
                  <th>Department</th>
                  <th>Specialization & Qualification</th>
                  <th>Reg. Number</th>
                  <th>Contact</th>
                  <th>OPD Schedule</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.doctor_code}>
                    <td className="mono" style={{ fontWeight: 700, color: "var(--blue-800)" }}>
                      {doc.doctor_code}
                    </td>
                    <td style={{ fontWeight: 600 }}>{doc.name}</td>
                    <td>
                      <span className="badge badge-blue">{doc.department_name}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{doc.specialization}</div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {doc.qualification || "—"}
                      </div>
                    </td>
                    <td className="mono">{doc.registration_number}</td>
                    <td style={{ fontSize: 12.5 }}>
                      <div>{doc.phone || "—"}</div>
                      <div style={{ color: "var(--text-muted)" }}>{doc.email || "—"}</div>
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      <div>{doc.consultation_days}</div>
                      <div style={{ color: "var(--text-muted)" }}>{doc.opd_timings}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
