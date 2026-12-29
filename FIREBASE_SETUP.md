# Connecting Your Existing "Skill Flix Academy" Firebase Project

SKILL FLIX does **not** create or overwrite any Firebase project. It connects directly to your existing **Skill Flix Academy** Firebase project once you provide its Web App configuration values via environment variables.

## 1. Gather Your Web App Config from Firebase Console
1. Open the [Firebase Console](https://console.firebase.google.com/) and select **Skill Flix Academy**.
2. Click the gear icon (**Project settings**) -> **General**.
3. Copy your **Project ID** (lowercase letters, digits, and hyphens — e.g. `skill-flix-academy-xxxxx`).
4. Scroll to **Your apps**. If you don't have a Web app yet, click **`</>`** to register one named `SKILL FLIX Web`.
5. Copy the values from `firebaseConfig`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

## 2. Configure Environment Variables (Safe, Never Committed)
Create a local `.env` file (or add these in your hosting environment / AI Studio Secrets):

```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
VITE_FIREBASE_DATABASE_ID="(default)"
```

> **Note:** Your existing database and collections will NOT be overwritten or deleted. SKILL FLIX only reads/writes to its own paths (`courses`, `categories`, `users`, `orders`, `contactMessages`, `settings`, `admins`).

## 3. Enable Services in Skill Flix Academy (If Not Already Enabled)
- **Authentication -> Sign-in method**: Enable **Email/Password** and **Google**. Add your preview/production domain under **Authorized domains**.
- **Cloud Firestore**: Confirm your database is active.
- **Firebase Storage**: Confirm Storage is enabled if you want to upload course thumbnail images directly from the Admin Panel.

## 4. Grant Your First Admin Account Safely
1. Sign up or log in once on the SKILL FLIX website with your admin email.
2. In Firebase Console -> **Authentication -> Users**, copy your user **UID**.
3. In **Cloud Firestore**, create a document at:
   - Collection: `admins`
   - Document ID: `<YOUR_USER_UID>`
   - Fields: `{ uid: "<YOUR_USER_UID>", email: "your-email@example.com" }`
4. (Optional) Also set `role: "admin"` on your document in `users/<YOUR_USER_UID>`.

## 5. Review & Merge Security Rules (Manual)
Inspect `firestore.rules` and `storage.rules` in this project root. **Do not blindly replace existing rules** if **Skill Flix Academy** already serves other data — merge the relevant `match` blocks into your existing Firebase rules and test them in the Rules Playground before publishing.
