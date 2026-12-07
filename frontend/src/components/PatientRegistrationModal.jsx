import { useState } from "react";
import { X } from "lucide-react";
import { hmsApi } from "../api/client";

const INITIAL_FORM = {
  full_name: "",
  date_of_birth: "",
  gender: "Female",
  mobile_number: "",
  email: "",
  blood_group: "",
  address: "",
  city: "",
  state: "",
  pin_code: "",
  known_allergies: "None",
  emergency_contact_name: "",
  emergency_contact_relation: "",
  emergency_contact_number: "",
  emergency_info: "",
};

export default function PatientRegistrationModal({ onClose, onCreated }) {
  const [form, setForm] = useState(INITIAL_FORM);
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
      const res = await hmsApi.registerPatient(form);
      onCreated(res.patient);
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
          <h2>Register New Hospital Patient</h2>
          <button className="btn btn-secondary btn-sm" onClick={onClose} type="button">
            <X size={15} />
          </button>
        </div>

        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          A unique hospital patient ID (format <span className="mono">ABC-1005</span>, etc.) will
          be generated automatically upon registration.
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
              placeholder="e.g. Kavya Nair"
            />
          </div>

          <div className="field">
            <label>Date of Birth *</label>
            <input
              className="input"
              type="date"
              required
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
            <label>Phone Number *</label>
            <input
              className="input"
              required
              value={form.mobile_number}
              onChange={(e) => updateField("mobile_number", e.target.value)}
              placeholder="10-digit phone number"
            />
          </div>

          <div className="field">
            <label>Email (optional)</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="patient@example.org"
            />
          </div>

          <div className="field">
            <label>Blood Group (optional)</label>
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
            <label>Address *</label>
            <input
              className="input"
              required
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
              placeholder="House / Street / Locality"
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
            <label>Emergency Contact Name (optional)</label>
            <input
              className="input"
              value={form.emergency_contact_name}
              onChange={(e) => updateField("emergency_contact_name", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Emergency Relation & Phone (optional)</label>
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
              placeholder="e.g. Penicillin, Sulfa drugs, or None"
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
              {submitting ? "Registering..." : "Register Patient"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
