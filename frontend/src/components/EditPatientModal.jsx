import { useState } from "react";
import { X } from "lucide-react";
import { hmsApi } from "../api/client";

export default function EditPatientModal({ patient, onClose, onUpdated }) {
  const [form, setForm] = useState({
    full_name: patient.full_name || "",
    date_of_birth: patient.date_of_birth || "",
    gender: patient.gender || "Other",
    mobile_number: patient.mobile_number || "",
    email: patient.email || "",
    blood_group: patient.blood_group || "",
    address: patient.address || "",
    city: patient.city || "",
    state: patient.state || "",
    pin_code: patient.pin_code || "",
    known_allergies: patient.known_allergies || "None",
    emergency_contact_name: patient.emergency_contact_name || "",
    emergency_contact_relation: patient.emergency_contact_relation || "",
    emergency_contact_number: patient.emergency_contact_number || "",
    emergency_info: patient.emergency_info || "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await hmsApi.updatePatient(patient.hospital_patient_id, form);
      onUpdated(res.patient);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-header">
          <h2>Edit Patient ({patient.hospital_patient_id})</h2>
          <button className="btn btn-secondary btn-sm" onClick={onClose} type="button">
            <X size={15} />
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label>Full Name *</label>
            <input
              className="input"
              required
              value={form.full_name}
              onChange={(e) => updateField("full_name", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Date of Birth</label>
            <input
              className="input"
              type="date"
              value={form.date_of_birth}
              onChange={(e) => updateField("date_of_birth", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Gender *</label>
            <select
              className="select"
              value={form.gender}
              onChange={(e) => updateField("gender", e.target.value)}
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="field">
            <label>Phone Number</label>
            <input
              className="input"
              value={form.mobile_number}
              onChange={(e) => updateField("mobile_number", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Email</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Blood Group</label>
            <select
              className="select"
              value={form.blood_group}
              onChange={(e) => updateField("blood_group", e.target.value)}
            >
              <option value="">Not specified</option>
              {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div className="field full">
            <label>Address</label>
            <input
              className="input"
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
            />
          </div>

          <div className="field">
            <label>City</label>
            <input
              className="input"
              value={form.city}
              onChange={(e) => updateField("city", e.target.value)}
            />
          </div>

          <div className="field">
            <label>State & PIN Code</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                placeholder="State"
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
              />
              <input
                className="input"
                placeholder="PIN"
                style={{ width: 110 }}
                value={form.pin_code}
                onChange={(e) => updateField("pin_code", e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label>Emergency Contact Name</label>
            <input
              className="input"
              value={form.emergency_contact_name}
              onChange={(e) => updateField("emergency_contact_name", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Emergency Relation & Phone</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                placeholder="Relation"
                value={form.emergency_contact_relation}
                onChange={(e) => updateField("emergency_contact_relation", e.target.value)}
              />
              <input
                className="input"
                placeholder="Phone"
                value={form.emergency_contact_number}
                onChange={(e) => updateField("emergency_contact_number", e.target.value)}
              />
            </div>
          </div>

          <div className="field full">
            <label>Known Allergies</label>
            <input
              className="input"
              value={form.known_allergies}
              onChange={(e) => updateField("known_allergies", e.target.value)}
            />
          </div>

          <div className="field full">
            <label>Emergency Clinical Notes</label>
            <input
              className="input"
              value={form.emergency_info}
              onChange={(e) => updateField("emergency_info", e.target.value)}
            />
          </div>

          <div
            className="field full"
            style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexDirection: "row" }}
          >
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
