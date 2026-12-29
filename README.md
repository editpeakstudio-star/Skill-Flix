# SKILL FLIX

Modern digital skills learning platform and integrated management console built with **React 19**, **Vite 8**, **TypeScript**, **Tailwind CSS v4**, **Recharts**, and **Firebase (Authentication, Cloud Firestore, Storage)**.

## Key Features
- **Public Storefront**: Hero showcase, live course catalog with search/filtering/sorting, INR & USD currency switching, course detail pages with curriculum & checkout drawer, About Us & Founder story, 6 Income Sources overview, Top Performers, Instructors, Testimonials, FAQ accordion, Contact form, and Legal pages.
- **Authentication & Learner Dashboard (`/login`, `/register`, `/dashboard`)**: Email/Password & Google Sign-In ready, enrolled courses with interactive lesson progress tracker, completion certificate preview, order history & receipts, affiliate referral overview, and profile management.
- **Admin Console (`/admin`)**: Protected role-based panel with Light/Dark theme switch, live KPI dashboard & Recharts analytics, Course CRUD with publish/unpublish instant sync & curriculum editor, Categories CRUD, User Management (role/status), Orders & Payments ledger with CSV export, Contact Inquiries inbox, and Platform Settings.
- **Safe Existing-Project Firebase Connection**: Connects cleanly to your existing **Skill Flix Academy** Firebase project via `VITE_FIREBASE_*` environment variables without overwriting or deleting existing data. See [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md) for setup steps.

## Local Development
```bash
npm install
cp .env.example .env   # Fill in your Skill Flix Academy VITE_FIREBASE_* values
npm run dev
```

## Production Build
```bash
npm run build
```

## Preview Mode vs. Connected Firebase Mode
- When `VITE_FIREBASE_API_KEY` and `VITE_FIREBASE_PROJECT_ID` are set, SKILL FLIX connects directly to your **Skill Flix Academy** Firebase Auth, Cloud Firestore, and Storage services.
- When those environment variables are blank, SKILL FLIX runs cleanly in a self-contained browser-local preview store (`localStorage`) so you can inspect and test every public flow, learner dashboard, and Admin CRUD operation without affecting any production database.
