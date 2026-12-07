import { createClient } from "@supabase/supabase-js";

export function createSupabaseAdminClient(supabaseUrl, serviceRoleKey) {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Generates the next sequential ABC Hospital Patient ID (ABC-1001, ABC-1002, ...).
 */
export async function generateNextHospitalPatientId(supabase) {
  const { data, error } = await supabase
    .from("patients")
    .select("hospital_patient_id")
    .ilike("hospital_patient_id", "ABC-%");

  if (error) {
    throw new Error(`Failed to generate Hospital Patient ID: ${error.message}`);
  }

  let maxNum = 1000;
  for (const row of data || []) {
    const match = /^ABC-(\d+)$/i.exec(String(row.hospital_patient_id || "").trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }

  return `ABC-${maxNum + 1}`;
}
