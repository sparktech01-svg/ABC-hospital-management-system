import { useCallback, useEffect, useState } from "react";
import { Building2, Hospital, LayoutDashboard, RefreshCw, UserPlus, Users } from "lucide-react";
import { hmsApi } from "./api/client";
import DashboardView from "./components/DashboardView";
import DoctorsDepartmentsView from "./components/DoctorsDepartmentsView";
import EditPatientModal from "./components/EditPatientModal";
import PatientChartView from "./components/PatientChartView";
import PatientListView from "./components/PatientListView";
import PatientRegistrationModal from "./components/PatientRegistrationModal";

export default function App() {
  const [view, setView] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [editingPatient, setEditingPatient] = useState(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const dashRes = await hmsApi.getDashboard();
      setDashboard(dashRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await hmsApi.listPatients({ search });
      setPatients(res.patients || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (view === "patients") {
      const timer = setTimeout(() => {
        loadPatients();
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [view, loadPatients]);

  async function openPatientChart(hospitalPatientId) {
    setError("");
    try {
      const res = await hmsApi.getPatient(hospitalPatientId);
      setSelectedPatient(res.patient);
      setView("patient_chart");
    } catch (err) {
      setError(err.message);
    }
  }

  function handlePatientCreated(newPatient) {
    setShowRegisterModal(false);
    setSelectedPatient(newPatient);
    setView("patient_chart");
    loadOverview();
    loadPatients();
  }

  function handlePatientUpdated(updatedPatient) {
    if (selectedPatient?.hospital_patient_id === updatedPatient.hospital_patient_id) {
      setSelectedPatient(updatedPatient);
    }
    setEditingPatient(null);
    loadOverview();
    loadPatients();
  }

  const pageMeta = {
    dashboard: {
      title: "Hospital Clinical Dashboard",
      subtitle: "ABC Hospital Management System • Independent Clinical Portal",
    },
    patients: {
      title: "Patient Directory & Search",
      subtitle: "Register patients, edit profiles, and manage medical records",
    },
    patient_chart: {
      title: selectedPatient
        ? `${selectedPatient.full_name} (${selectedPatient.hospital_patient_id})`
        : "Patient Chart",
      subtitle: "Medical History, Consultations, Prescriptions, Laboratory & Imaging Reports",
    },
    directory: {
      title: "Doctors & Departments",
      subtitle: "Hospital clinical departments, specialists, qualifications, and OPD schedules",
    },
  }[view];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-icon">
            <Hospital size={22} />
          </div>
          <div>
            <div className="brand-title">ABC Hospital</div>
            <div className="brand-subtitle">Management System</div>
          </div>
        </div>

        <nav className="nav-list">
          <button
            className={`nav-item ${view === "dashboard" ? "active" : ""}`}
            onClick={() => setView("dashboard")}
          >
            <LayoutDashboard size={17} /> Dashboard
          </button>
          <button
            className={`nav-item ${view === "patients" || view === "patient_chart" ? "active" : ""}`}
            onClick={() => setView("patients")}
          >
            <Users size={17} /> Patients & Records
          </button>
          <button
            className={`nav-item ${view === "directory" ? "active" : ""}`}
            onClick={() => setView("directory")}
          >
            <Building2 size={17} /> Doctors & Departments
          </button>
        </nav>

        <div className="sidebar-footer">
          <strong>ABC Hospital Management System</strong>
          <div style={{ marginTop: 4 }}>
            Independent clinical portal backed by ABC HMS Supabase PostgreSQL.
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{pageMeta.title}</h1>
            <p>{pageMeta.subtitle}</p>
          </div>
          <div className="topbar-actions">
            <button
              className="btn btn-secondary"
              onClick={() => {
                loadOverview();
                if (view === "patients") loadPatients();
                if (view === "patient_chart" && selectedPatient) {
                  openPatientChart(selectedPatient.hospital_patient_id);
                }
              }}
            >
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="btn btn-primary" onClick={() => setShowRegisterModal(true)}>
              <UserPlus size={15} /> Register Patient
            </button>
          </div>
        </header>

        <main className="page-content">
          {error && <div className="alert alert-error">{error}</div>}

          {view === "dashboard" && (
            <DashboardView
              dashboard={dashboard}
              loading={loading}
              onOpenRegistration={() => setShowRegisterModal(true)}
              onOpenPatient={openPatientChart}
              onNavigate={setView}
            />
          )}

          {view === "patients" && (
            <PatientListView
              patients={patients}
              search={search}
              loading={loading}
              onSearchChange={setSearch}
              onOpenRegistration={() => setShowRegisterModal(true)}
              onOpenPatient={openPatientChart}
              onEditPatient={(p) => setEditingPatient(p)}
            />
          )}

          {view === "patient_chart" && selectedPatient && (
            <PatientChartView
              patient={selectedPatient}
              onBack={() => setView("patients")}
              onPatientUpdated={handlePatientUpdated}
            />
          )}

          {view === "directory" && <DoctorsDepartmentsView />}
        </main>
      </div>

      {showRegisterModal && (
        <PatientRegistrationModal
          onClose={() => setShowRegisterModal(false)}
          onCreated={handlePatientCreated}
        />
      )}

      {editingPatient && (
        <EditPatientModal
          patient={editingPatient}
          onClose={() => setEditingPatient(null)}
          onUpdated={handlePatientUpdated}
        />
      )}
    </div>
  );
}
