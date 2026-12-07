# ABC Hospital Management System (ABC HMS)

**ABC Hospital Management System (ABC HMS)** is an independent hospital management web application built with **React + Vite**, **Node.js + Express**, and **Supabase PostgreSQL**.

## Setup & Startup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Run the SQL migration in Supabase SQL Editor:**
   Execute [`backend/supabase/001_abc_hms_schema.sql`](./backend/supabase/001_abc_hms_schema.sql) inside your separate ABC HMS Supabase project's **SQL Editor**.

3. **Configure environment variables:**
   Ensure `backend/.env` contains your ABC HMS `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (never expose the service-role key in frontend code).

4. **Start the application:**
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:5050`
   - Frontend UI: `http://localhost:5173`

5. **Run tests & build:**
   ```bash
   npm test
   npm run build
   ```
