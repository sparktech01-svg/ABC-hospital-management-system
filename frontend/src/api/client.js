const API_BASE = import.meta.env.VITE_API_BASE || "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const hmsApi = {
  getDashboard() {
    return request("/dashboard");
  },

  listPatients({ search = "" } = {}) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    const qs = params.toString();
    return request(`/patients${qs ? `?${qs}` : ""}`);
  },

  registerPatient(payload) {
    return request("/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getPatient(hospitalPatientId) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}`);
  },

  updatePatient(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  addConsultation(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}/consultations`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  addPrescription(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}/prescriptions`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  addLabReport(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}/lab-reports`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  addImagingReport(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}/imaging-reports`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listDepartments() {
    return request("/departments");
  },

  createDepartment(payload) {
    return request("/departments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listDoctors({ search = "", departmentId = "" } = {}) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (departmentId) params.set("department_id", String(departmentId));
    const qs = params.toString();
    return request(`/doctors${qs ? `?${qs}` : ""}`);
  },

  createDoctor(payload) {
    return request("/doctors", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  addTreatment(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}/treatments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  addMedicalBill(hospitalPatientId, payload) {
    return request(`/patients/${encodeURIComponent(hospitalPatientId)}/bills`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listBills() {
    return request("/billing");
  },

  updateBillStatus(billNumber, payload) {
    return request(`/bills/${encodeURIComponent(billNumber)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};
