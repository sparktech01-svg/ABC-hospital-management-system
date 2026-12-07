import { createApp } from "../backend/src/app.js";
import { env } from "../backend/src/config/env.js";
import { createSupabaseAdminClient } from "../backend/src/db/supabaseClient.js";

const supabase = createSupabaseAdminClient(env.supabaseUrl, env.supabaseServiceRoleKey);
const app = createApp({ supabase, config: env });

export default app;
