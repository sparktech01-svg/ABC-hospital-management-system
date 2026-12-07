import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(backendRoot, ".env") });

export const env = {
  port: Number.parseInt(process.env.PORT || "5050", 10),
  host: process.env.HOST || "0.0.0.0",
  supabaseUrl: (process.env.SUPABASE_URL || "").trim().replace(/\/rest\/v1\/?$/i, ""),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
  hospitalCode: (process.env.HOSPITAL_CODE || "ABC-HMS-01").trim(),
  abcHmsApiKey: (process.env.ABC_HMS_API_KEY || "").trim(),
  hmsConnectorApiKey: (process.env.HMS_CONNECTOR_API_KEY || "").trim(),
  medirelayBaseUrl: (process.env.MEDIRELAY_BASE_URL || "http://localhost:3000")
    .trim()
    .replace(/\/+$/, ""),
  medirelayConnectorKey: (process.env.MEDIRELAY_CONNECTOR_KEY || "").trim(),
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
