# 🚀 دليل النشر — نظام رصد الطلاب

## الخطوة 1️⃣ — إنشاء قاعدة البيانات (Supabase)

1. اذهب إلى **https://supabase.com** وسجّل حساباً مجانياً
2. اضغط **New Project** وأدخل اسم المشروع
3. من القائمة الجانبية اختر **SQL Editor**
4. انسخ محتوى ملف `SUPABASE_SCHEMA.sql` والصقه ثم اضغط **Run**
5. من القائمة اختر **Settings > API** واحفظ:
   - **Project URL** (يبدأ بـ `https://xxxx.supabase.co`)
   - **anon public key** (مفتاح طويل)

---

## الخطوة 2️⃣ — نشر الموقع (Vercel)

### الطريقة السريعة (بدون Git):

1. اذهب إلى **https://vercel.com** وسجّل دخولك
2. اضغط **Add New > Project**
3. اختر **"Deploy from CLI"** أو ارفع المجلد مباشرة
4. قبل النشر أضف **Environment Variables**:

| الاسم                    | القيمة                          |
|--------------------------|----------------------------------|
| `VITE_SUPABASE_URL`      | رابط مشروعك من Supabase          |
| `VITE_SUPABASE_ANON_KEY` | المفتاح العام من Supabase         |

5. اضغط **Deploy** ✅

### الطريقة عبر GitHub (الأفضل):

```bash
# 1. ارفع المجلد على GitHub
git init
git add .
git commit -m "نظام رصد الطلاب"
git remote add origin https://github.com/USERNAME/REPO.git
git push -u origin main

# 2. في Vercel: New Project > Import from GitHub
# 3. أضف Environment Variables ثم Deploy
```

---

## الخطوة 3️⃣ — تشغيل محلياً (اختياري)

```bash
# تثبيت الحزم
npm install

# إنشاء ملف البيئة
cp .env.example .env
# عدّل .env وأضف بيانات Supabase

# تشغيل
npm run dev
```

---

## 📁 ملف .env (أنشئه يدوياً)

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## ✅ بعد النشر

- الموقع يعمل على رابط مثل: `https://attendance-app.vercel.app`
- البيانات تُحفظ في Supabase وتظهر على **جميع الأجهزة**
- كلمة السر للوصول: **53663744**
- يعمل على الجوال بشكل كامل 📱
