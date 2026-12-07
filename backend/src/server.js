import { createApp } from "./app.js";
import { env } from "./config/env.js";
import {
  ensureDepartmentsAndDoctorsInSupabase,
  ensureInitialDatasetInSupabase,
} from "./db/seedSupabase.js";
import { createSupabaseAdminClient } from "./db/supabaseClient.js";

const supabase = createSupabaseAdminClient(env.supabaseUrl, env.supabaseServiceRoleKey);

try {
  const seedInfo = await ensureInitialDatasetInSupabase(supabase);
  console.log(
    seedInfo.insertedPatients > 0
      ? `Seeded ${seedInfo.insertedPatients} missing initial patients in ABC HMS Supabase.`
      : "Initial patients (ABC-1001 to ABC-1004) verified in ABC HMS Supabase."
  );
  try {
    const dirInfo = await ensureDepartmentsAndDoctorsInSupabase(supabase);
    console.log(
      dirInfo.insertedDepartments > 0 || dirInfo.insertedDoctors > 0
        ? `Seeded ${dirInfo.insertedDepartments} departments and ${dirInfo.insertedDoctors} doctors in ABC HMS Supabase.`
        : "Departments and doctors verified in ABC HMS Supabase."
    );
  } catch (dirErr) {
    console.warn(
      "[ABC HMS Startup] Departments/doctors tables not ready yet. Run backend/supabase/002_departments_and_doctors.sql:",
      dirErr.message
    );
  }
} catch (err) {
  console.error(
    "[ABC HMS Startup] Could not verify Supabase tables yet. Ensure backend/supabase/001_abc_hms_schema.sql has been executed:",
    err.message
  );
}

const app = createApp({ supabase, config: env });

const server = app.listen(env.port, env.host, () => {
  console.log(`ABC Hospital Management System API running on http://localhost:${env.port}`);
  console.log(`Supabase Project: ${env.supabaseUrl}`);
});

function shutdown() {
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
