import { Pencil, Search, UserPlus } from "lucide-react";

export default function PatientListView({
  patients,
  search,
  loading,
  onSearchChange,
  onOpenRegistration,
  onOpenPatient,
  onEditPatient,
}) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Patient Directory & Search</h2>
          <p style={{ margin: "3px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
            Search by Patient ID (e.g. ABC-1001) or Patient Name.
          </p>
        </div>
        <button className="btn btn-primary" onClick={onOpenRegistration}>
          <UserPlus size={15} /> Register New Patient
        </button>
      </div>

      <div className="toolbar" style={{ marginBottom: 16 }}>
        <div className="search-box">
          <Search size={16} />
          <input
            className="input"
            type="text"
            placeholder="Search by Patient ID (ABC-1001) or Name..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>Loading patient directory...</p>
      ) : patients.length === 0 ? (
        <div className="alert alert-info">
          No patients matched your current search criteria.
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Patient Name</th>
                <th>DOB / Gender</th>
                <th>Phone & Address</th>
                <th>Blood Group</th>
                <th>Medical Records</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.hospital_patient_id}>
                  <td className="mono" style={{ fontWeight: 700, color: "var(--blue-800)" }}>
                    {p.hospital_patient_id}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.full_name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{p.email || "—"}</div>
                  </td>
                  <td>
                    <div>{p.date_of_birth || "—"}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{p.gender}</div>
                  </td>
                  <td>
                    <div>{p.mobile_number || "—"}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {[p.address, p.city].filter(Boolean).join(", ") || "—"}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-blue">{p.blood_group || "N/A"}</span>
                  </td>
                  <td style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                    <div>Consults: {p.consultations_count}</div>
                    <div>Rx: {p.prescriptions_count} • Labs: {p.lab_reports_count}</div>
                    <div>Imaging: {p.imaging_reports_count}</div>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => onOpenPatient(p.hospital_patient_id)}
                      >
                        View Records
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => onEditPatient(p)}
                        title="Edit patient information"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
