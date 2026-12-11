-- =====================================================================
-- Perbaikan izin akses untuk Aplikasi Aya Studio Foto
-- Jalankan file ini di: Supabase Dashboard -> SQL Editor -> New query
-- (project: irthajlxlxvzprqxalnq)
-- SQL ini aman dijalankan berulang kali (idempotent).
-- =====================================================================

-- 1. Aktifkan Row Level Security (pengaman tingkat baris)
ALTER TABLE crew ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_crew ENABLE ROW LEVEL SECURITY;
ALTER TABLE incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- 2. Beri izin penuh kepada pengguna yang sudah login (authenticated)
GRANT SELECT, INSERT, UPDATE, DELETE ON crew, jobs, job_crew, incomes, expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON crew, jobs, job_crew, incomes, expenses TO anon;

-- 3. Kebijakan: hanya pengguna yang sudah login yang bisa mengakses data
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
