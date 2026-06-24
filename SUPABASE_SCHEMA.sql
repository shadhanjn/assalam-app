-- ============================================
-- تشغيل هذا في Supabase > SQL Editor
-- ============================================

-- جدول الطلاب
CREATE TABLE IF NOT EXISTS students (
  id         BIGINT PRIMARY KEY,
  name       TEXT NOT NULL,
  halqa      TEXT NOT NULL DEFAULT '',
  level      TEXT NOT NULL DEFAULT 'المستوى الأول',
  abs_points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- جدول الحلقات
CREATE TABLE IF NOT EXISTS halaqat (
  id         SERIAL PRIMARY KEY,
  name       TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- جدول البيانات الوصفية (الجلسات، التاريخ المحفوظ)
CREATE TABLE IF NOT EXISTS app_meta (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- تفعيل الوصول العام (RLS مفتوح للتطبيق)
ALTER TABLE students  ENABLE ROW LEVEL SECURITY;
ALTER TABLE halaqat   ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_meta  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_all" ON students  FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_all" ON halaqat   FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "public_all" ON app_meta  FOR ALL USING (true) WITH CHECK (true);

-- بيانات أولية (حلقات افتراضية)
INSERT INTO halaqat (name) VALUES
  ('حلقة الفجر'),('حلقة المغرب'),('حلقة العشاء')
ON CONFLICT DO NOTHING;
