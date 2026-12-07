import {
  Activity,
  FileText,
  FlaskConical,
  Pill,
  Receipt,
  Scan,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

const ACTIVITY_LABELS = {
  consultation: { label: "Consultation", badge: "badge-blue" },
  prescription: { label: "Prescription", badge: "badge-success" },
  lab_report: { label: "Lab Report", badge: "badge-warning" },
  imaging_report: { label: "Imaging", badge: "badge-neutral" },
};

export default function DashboardView({
  dashboard,
  loading,
  onOpenRegistration,
  onOpenPatient,
  onNavigate,
}) {
  const stats = dashboard?.stats || {};
  const recentPatients = dashboard?.recentPatients || [];
  const recentActivity = dashboard?.recentActivity || [];

  const statCards = [
    {
      title: "Total Patients",
      value: stats.totalPatients ?? 0,
      caption: "Registered in ABC HMS",
      icon: Users,
    },
    {
      title: "Today's Registrations",
      value: stats.todaysRegistrations ?? 0,
      caption: "Registered today",
      icon: UserCheck,
    },
    {
      title: "Total Consultations",
      value: stats.totalConsultations ?? 0,
      caption: "Doctor clinical visits",
      icon: Stethoscope,
    },
    {
      title: "Total Prescriptions",
      value: stats.totalPrescriptions ?? 0,
      caption: "Medication orders issued",
      icon: Pill,
    },
    {
      title: "Total Lab Reports",
      value: stats.totalLabReports ?? 0,
      caption: `${stats.abnormalLabParameters ?? 0} flagged parameters`,
      icon: FlaskConical,
    },
    {
      title: "Total Imaging Reports",
      value: stats.totalImagingReports ?? 0,
      caption: "Radiology & diagnostic scans",
      icon: Scan,
    },
    {
      title: "Doctors & Departments",
      value: `${stats.totalDoctors ?? 0} / ${stats.totalDepartments ?? 0}`,
      caption: "Active specialists / clinical depts",
      icon: Stethoscope,
    },
    {
      title: "Treatments",
      value: stats.totalTreatments ?? 0,
      caption: "Clinical procedures & therapies",
      icon: Activity,
    },
    {
      title: "Medical Bills",
      value: stats.totalBills ?? 0,
      caption: `₹${Number(stats.totalBilledAmount || 0).toLocaleString("en-IN")} total billed`,
      icon: Receipt,
    },
  ];

  return (
    <>
      <div className="stats-grid">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <div className="stat-card" key={item.title}>
              <div className="stat-top">
                <span>{item.title}</span>
                <span className="stat-icon">
                  <Icon size={18} />
                </span>
              </div>
              <div className="stat-value">{loading ? "—" : item.value}</div>
              <div className="stat-caption">{item.caption}</div>
            </div>
          );
        })}
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Users size={18} /> Recently Registered Patients
            </h2>
            <button className="btn btn-secondary btn-sm" onClick={onOpenRegistration}>
              <UserPlus size={14} /> Register Patient
            </button>
          </div>
          {recentPatients.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>No patients registered yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Patient ID</th>
                    <th>Patient</th>
                    <th>DOB</th>
                    <th>Blood / City</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {recentPatients.map((p) => (
                    <tr key={p.hospital_patient_id}>
                      <td className="mono" style={{ fontWeight: 700, color: "var(--blue-800)" }}>
                        {p.hospital_patient_id}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.full_name}</div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          {p.gender} • {p.mobile_number || "No phone"}
                        </div>
                      </td>
                      <td className="mono" style={{ fontSize: 12.5 }}>
                        {p.date_of_birth || "—"}
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        {p.blood_group || "—"} • {p.city || "—"}
                      </td>
                      <td>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onOpenPatient(p.hospital_patient_id)}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <FileText size={18} /> Recent Clinical Activity
            </h2>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate("patients")}>
              View All Patients
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: 13 }}>No clinical records yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {recentActivity.map((act, idx) => {
                const meta = ACTIVITY_LABELS[act.record_type] || {
                  label: act.record_type,
                  badge: "badge-neutral",
                };
                return (
                  <div
                    key={`${act.record_type}-${act.hospital_patient_id}-${idx}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--border-neutral)",
                      background: "var(--bg-muted)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className={`badge ${meta.badge}`}>{meta.label}</span>
                        <strong style={{ fontSize: 13.5 }}>{act.title}</strong>
                      </div>
                      <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 3 }}>
                        <button
                          onClick={() => onOpenPatient(act.hospital_patient_id)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "var(--blue-700)",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {act.patient_name} ({act.hospital_patient_id})
                        </button>{" "}
                        • {act.subtitle || "ABC Hospital"}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)", flexShrink: 0 }}>
                      {act.event_date}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
