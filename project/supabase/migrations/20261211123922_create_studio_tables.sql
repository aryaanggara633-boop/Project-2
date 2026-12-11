/*
# Create Aya Studio operational & finance tables

1. New Tables
- `crew` — team members: id, name, role, phone, default_fee, is_active, created_at
- `jobs` — photography bookings: id, job_date, start_time, client_name, client_phone, project_name, category, location, project_value, payment_status, job_status, notes, created_at
- `job_crew` — crew assignments per job: id, job_id (FK -> jobs), crew_id (FK -> crew), assigned_role, fee
- `incomes` — income transactions: id, job_id (FK -> jobs, nullable), income_date, description, amount, payment_method, created_at
- `expenses` — expense transactions: id, job_id (FK -> jobs, nullable), expense_date, category, description, amount, created_at

2. Security
- Enable RLS on all 5 tables.
- All policies scoped TO authenticated only (app has sign-in); any signed-in studio user can read/write all rows (shared studio data).
- Grants: SELECT, INSERT, UPDATE, DELETE on all tables to authenticated.

3. Notes
- payment_status values: 'Belum Bayar' | 'DP' | 'Lunas'
- job_status values: 'Terjadwal' | 'Selesai' | 'Batal'
- expense category values: 'Sewa Alat' | 'Transportasi' | 'Makan' | 'Fee Kru' | 'Operasional Studio' | 'Lain-lain'
- job_crew / incomes / expenses cascade when their parent job is deleted.
*/

CREATE TABLE IF NOT EXISTS crew (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  default_fee numeric(12,2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_date date NOT NULL,
  start_time time,
  client_name text NOT NULL,
  client_phone text NOT NULL DEFAULT '',
  project_name text NOT NULL,
  category text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  project_value numeric(14,2) NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'Belum Bayar'
    CHECK (payment_status IN ('Belum Bayar', 'DP', 'Lunas')),
  job_status text NOT NULL DEFAULT 'Terjadwal'
    CHECK (job_status IN ('Terjadwal', 'Selesai', 'Batal')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_crew (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  crew_id uuid NOT NULL REFERENCES crew(id) ON DELETE CASCADE,
  assigned_role text NOT NULL DEFAULT '',
  fee numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL,
  income_date date NOT NULL,
  description text NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL,
  expense_date date NOT NULL,
  category text NOT NULL DEFAULT 'Lain-lain'
    CHECK (category IN ('Sewa Alat', 'Transportasi', 'Makan', 'Fee Kru', 'Operasional Studio', 'Lain-lain')),
  description text NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jobs_job_date ON jobs (job_date);
CREATE INDEX IF NOT EXISTS idx_job_crew_job_id ON job_crew (job_id);
CREATE INDEX IF NOT EXISTS idx_job_crew_crew_id ON job_crew (crew_id);
CREATE INDEX IF NOT EXISTS idx_incomes_income_date ON incomes (income_date);
CREATE INDEX IF NOT EXISTS idx_incomes_job_id ON incomes (job_id);
CREATE INDEX IF NOT EXISTS idx_expenses_expense_date ON expenses (expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_job_id ON expenses (job_id);

ALTER TABLE crew ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_crew ENABLE ROW LEVEL SECURITY;
ALTER TABLE incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON crew, jobs, job_crew, incomes, expenses TO authenticated;

DROP POLICY IF EXISTS "Authenticated can view crew" ON crew;
CREATE POLICY "Authenticated can view crew" ON crew FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated can insert crew" ON crew;
CREATE POLICY "Authenticated can insert crew" ON crew FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can update crew" ON crew;
CREATE POLICY "Authenticated can update crew" ON crew FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can delete crew" ON crew;
CREATE POLICY "Authenticated can delete crew" ON crew FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can view jobs" ON jobs;
CREATE POLICY "Authenticated can view jobs" ON jobs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated can insert jobs" ON jobs;
CREATE POLICY "Authenticated can insert jobs" ON jobs FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can update jobs" ON jobs;
CREATE POLICY "Authenticated can update jobs" ON jobs FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can delete jobs" ON jobs;
CREATE POLICY "Authenticated can delete jobs" ON jobs FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can view job_crew" ON job_crew;
CREATE POLICY "Authenticated can view job_crew" ON job_crew FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated can insert job_crew" ON job_crew;
CREATE POLICY "Authenticated can insert job_crew" ON job_crew FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can update job_crew" ON job_crew;
CREATE POLICY "Authenticated can update job_crew" ON job_crew FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can delete job_crew" ON job_crew;
CREATE POLICY "Authenticated can delete job_crew" ON job_crew FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can view incomes" ON incomes;
CREATE POLICY "Authenticated can view incomes" ON incomes FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated can insert incomes" ON incomes;
CREATE POLICY "Authenticated can insert incomes" ON incomes FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can update incomes" ON incomes;
CREATE POLICY "Authenticated can update incomes" ON incomes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can delete incomes" ON incomes;
CREATE POLICY "Authenticated can delete incomes" ON incomes FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can view expenses" ON expenses;
CREATE POLICY "Authenticated can view expenses" ON expenses FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated can insert expenses" ON expenses;
CREATE POLICY "Authenticated can insert expenses" ON expenses FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can update expenses" ON expenses;
CREATE POLICY "Authenticated can update expenses" ON expenses FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can delete expenses" ON expenses;
CREATE POLICY "Authenticated can delete expenses" ON expenses FOR DELETE TO authenticated USING (true);