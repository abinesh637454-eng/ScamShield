# ScamShield – Smart Scam Detection, Victim Assistance & Digital Evidence Management Platform

ScamShield is a full-stack cybersecurity assistance web application built with the MERN stack (MongoDB, Express.js, React.js, Node.js) and Tailwind CSS v4. It helps users analyze suspicious emails, text messages, and URLs, understand what to do next based on their situation, organize evidence into a complaint-ready draft, and track their scans and incidents.

---

## 1. Problem Statement

When people receive suspicious emails, SMS/chat messages, or links, they often face two problems:
1. They are unsure **why** a message is risky or what specific warning signs to look for.
2. If they already clicked a link, shared an OTP, installed an unknown app, or transferred money, they often panic and do not know the **immediate next steps** or how to organize details for reporting.

---

## 2. Proposed Solution

ScamShield connects the entire post-scam workflow into one guided platform:

**Submit → Analyze → Understand → Assess Situation → Get Next Steps → Prepare Report → Track Incident**

Instead of only showing a generic warning, ScamShield explains detected warning signs, asks what the user actually did, provides tailored emergency and preventive guidance, builds a printable complaint draft with sensitive-credential redaction, and tracks every scan and incident in MongoDB.

---

## 3. Five Core Modules

1. **Module 1 – Smart Evidence Intake:** Collects suspicious emails (with optional subject), text messages, and URLs (with optional sender details), validates inputs, and warns users to remove sensitive credentials before submitting. *(Screenshot upload & OCR are planned for a future phase.)*
2. **Module 2 – Multi-Layer Scam Detection:** Runs a transparent JavaScript rule-based engine (`scamDetector.js`) across message patterns (with protective-warning context checks), URL structure (without visiting links), and email context to produce a `LOW`, `MEDIUM`, or `HIGH` heuristic risk score (`0–100`) with clear explanations.
3. **Module 3 – Risk Intelligence & Emergency Guidance:** Asks a 10-option situation assessment (`SituationForm`) and runs `guidanceEngine.js` to return deterministic `IMMEDIATE`, `HIGH`, or `NORMAL` recommendations—highlighting India's Cybercrime Helpline **1930** and **https://cybercrime.gov.in/** when financial transfers are reported.
4. **Module 4 – Digital Evidence & Complaint Builder:** Checks evidence completeness, builds a chronological timeline from genuine timestamps, redacts recognizable OTP/PIN/password/CVV/card patterns, and generates a printable **Complaint Draft – Not Yet Submitted** preview using browser **Print / Save as PDF** (`window.print()`).
5. **Module 5 – User Dashboard & Scam Tracker:** Displays live user-specific MongoDB summary counts, recent scans, a searchable/filterable Scan History & Scam Tracker, and user-managed incident tracking statuses (`PENDING`, `REPORTED`, `RESOLVED`).

---

## 4. Technologies Used

### Frontend (`frontend/package.json`)
- **React** (`^19.3.1`) & **Vite** (`^8.4.0`)
- **Tailwind CSS v4** (`tailwindcss` `^4.3.5`, `@tailwindcss/vite` `^4.3.5`)
- **React Router** (`react-router` `^8.5.3`)
- **Axios** (`^1.21.1`)
- **React Hook Form** (`^7.92.0`), **Zod** (`^4.6.7`), **@hookform/resolvers** (`^7.0.10`)
- **Oxlint** (`^1.94.0`)

### Backend (`backend/package.json`)
- **Node.js** (ES Modules `"type": "module"`) & **Express.js** (`^5.3.0`)
- **MongoDB** & **Mongoose** (`^9.13.1`)
- **Authentication:** `bcrypt` (`^6.0.0`), `jsonwebtoken` (`^9.0.3`)
- **Middleware & Config:** `cors` (`^2.8.6`), `dotenv` (`^18.0.10`)

---

## 5. Project Folder Structure

```text
ScamShield(Project)/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── server.js
│   │   ├── config/db.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── requestLogger.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Scan.js
│   │   │   ├── Incident.js
│   │   │   └── Report.js
│   │   ├── utils/
│   │   │   ├── scamDetector.js
│   │   │   ├── guidanceEngine.js
│   │   │   └── reportBuilder.js
│   │   └── routes/
│   │       ├── authRoutes.js
│   │       ├── scanRoutes.js
│   │       ├── incidentRoutes.js
│   │       ├── reportRoutes.js
│   │       └── dashboardRoutes.js
│   └── tests/
│       ├── scamDetector.test.mjs
│       ├── guidanceEngine.test.mjs
│       ├── reportBuilder.test.mjs
│       ├── incidentRoutes.test.mjs
│       ├── reportRoutes.test.mjs
│       └── dashboardRoutes.test.mjs
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── services/api.js
        ├── components/
        │   ├── ProtectedRoute.jsx
        │   ├── MainLayout.jsx
        │   ├── Navbar.jsx
        │   ├── RiskBadge.jsx
        │   └── SituationForm.jsx
        └── pages/
            ├── SignupPage.jsx
            ├── LoginPage.jsx
            ├── DashboardPage.jsx
            ├── SubmitScanPage.jsx
            ├── ScanDetailPage.jsx
            ├── ReportPreviewPage.jsx
            └── ScanHistoryPage.jsx
```

---

## 6. Prerequisites

- **Node.js** v20+ (developed and tested on Node.js `v24.18.0`)
- **npm** (tested on `11.16.0`)
- **MongoDB** running locally (e.g., `mongodb://127.0.0.1:27017/scamshield`) or a MongoDB connection URI

---

## 7. Setup & Installation

### 1. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env` based on `backend/.env.example`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/scamshield
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace_with_a_long_random_secret
```

- `PORT`: Port where the Express API listens (`5000`).
- `MONGO_URI`: MongoDB connection string for the `scamshield` database.
- `CLIENT_URL`: Allowed frontend origin for CORS (`http://localhost:5173`).
- `JWT_SECRET`: Private random secret used to sign and verify JWTs (never commit `.env` to Git).

### 2. Frontend Setup
```bash
cd frontend
npm install
```

*(Optional)* Create `frontend/.env` with `VITE_API_URL=http://localhost:5000/api` if your backend runs on a different host/port.

---

## 8. Running the Application

Open two terminals:

**Terminal 1 – Start Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 – Start Frontend:**
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 9. Running Tests & Checks

### Backend Tests (Node.js built-in test runner)
Unit tests (`scamDetector`, `guidanceEngine`, `reportBuilder`) run standalone. Route integration tests (`incidentRoutes`, `reportRoutes`, `dashboardRoutes`) require the backend server and MongoDB to be running:

```bash
cd backend
node --test tests/scamDetector.test.mjs tests/guidanceEngine.test.mjs tests/reportBuilder.test.mjs
node --test tests/incidentRoutes.test.mjs tests/reportRoutes.test.mjs tests/dashboardRoutes.test.mjs
```

### Frontend Lint & Production Build
```bash
cd frontend
npm run lint
npm run build
```

---

## 10. API Endpoint Overview

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API & MongoDB health check |
| `POST` | `/api/auth/signup` | Public | Register user account |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `GET` | `/api/auth/me` | JWT | Get logged-in user's profile |
| `POST` | `/api/scans` | JWT | Save evidence & run Module 2 detection |
| `GET` | `/api/scans` | JWT | List user's scans (newest first) |
| `GET` | `/api/scans/:id` | JWT | Get single scan owned by user |
| `POST` | `/api/incidents` | JWT | Save/update situation assessment & guidance |
| `GET` | `/api/incidents` | JWT | List user's incidents |
| `GET` | `/api/incidents/:id` | JWT | Get single incident owned by user |
| `PATCH` | `/api/incidents/:id/status` | JWT | Update user-managed status (`PENDING` / `REPORTED` / `RESOLVED`) |
| `POST` | `/api/reports` | JWT | Generate/regenerate complaint draft |
| `GET` | `/api/reports` | JWT | List user's saved complaint drafts |
| `GET` | `/api/reports/:id` | JWT | Get single report owned by user |
| `GET` | `/api/dashboard/summary` | JWT | Live MongoDB counts & 5 recent scans |

---

## 11. Important Limitations & Disclaimers

- **Heuristic detection only:** ScamShield's risk scores (`0–100`) and `LOW` / `MEDIUM` / `HIGH` badges are rule-based indicators, **not** proof that a message, sender, or website is fraudulent or safe.
- **No automatic complaint submission:** Generated reports are labeled **Complaint Draft – Not Yet Submitted**. Users must review, redact any remaining sensitive details, and submit complaints themselves via **https://cybercrime.gov.in/** or helpline **1930**.
- **No recovery guarantee:** ScamShield cannot guarantee recovery of transferred money or verify external complaint resolution.
- **Planned future features:** Screenshot uploads, OCR extraction (Tesseract.js), Multer file storage, dedicated PDF libraries, SHA-256 evidence hashing, and AI/external threat-intelligence APIs are intentionally deferred to future phases.
