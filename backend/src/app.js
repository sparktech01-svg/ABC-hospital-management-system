import cors from "cors";
import express from "express";
import {
  createHospitalRouter,
  loadFullPatientRecord,
} from "./routes/hospitalRoutes.js";
import { createMediRelayConnectorRouter } from "./routes/medirelayConnectorRoutes.js";

export function createApp({ supabase, config }) {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          config.corsOrigins.includes(origin) ||
          config.corsOrigins.includes("*") ||
          (process.env.VERCEL && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin))
        ) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS origin not allowed: ${origin}`));
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "x-hms-api-key", "x-api-key"],
    })
  );

  app.use(express.json({ limit: "2mb" }));

  app.get("/", (_req, res) => {
    res.json({
      ok: true,
      service: "ABC Hospital Management System API",
      frontend_url: "http://localhost:5173",
      endpoints: {
        health: "/api/health",
        dashboard: "/api/dashboard",
        patients: "/api/patients",
        departments: "/api/departments",
        doctors: "/api/doctors",
        medirelay_sync: "/api/medirelay/sync",
      },
    });
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "ABC Hospital Management System",
      hospital_code: config.hospitalCode,
      database: "Supabase PostgreSQL",
      timestamp: new Date().toISOString(),
    });
  });

  app.use(
    "/api/medirelay",
    createMediRelayConnectorRouter({ supabase, config, loadFullPatientRecord })
  );
  app.use("/api", createHospitalRouter(supabase, config));

  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: "API endpoint not found." });
  });

  app.use((err, _req, res, _next) => {
    console.error("[ABC HMS Error]", err);
    res.status(500).json({ ok: false, error: err.message || "Internal server error." });
  });

  return app;
}
