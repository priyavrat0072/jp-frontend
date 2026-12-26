# Job Portal & ATS — Frontend (`jp-frontend`)

Single-page web application for the MERN Job Portal and Applicant Tracking System (ATS), built with React, TypeScript, Vite, Tailwind CSS, Redux Toolkit, and React Router. Provides separate role-based workflows for Job Seekers and Employers.

## Features

- **Authentication & Session Management**
  - Seeker and Employer registration, login with password visibility toggle, and forgot/reset password views
  - JWT persistence in `localStorage` with `GET /api/auth/me` hydration on reload and automatic cleanup on invalid/expired tokens
  - Role-based route guards (`ProtectedRoute`), role-aware home CTAs, and catch-all redirection to `/`
- **Job Board & Personalized Recommendations (`/jobs`)**
  - Keyword search (safe with special characters like `Node.js` and `C++`), filters (`location`, job type, experience level, minimum salary), and `₹` INR salary formatting
  - URL query-parameter persistence across refreshes and browser Back/Forward navigation, removable active filter chips, and **Clear all**
  - Pagination controls when more than 9 matching open jobs exist
  - **Recommended for You** section for signed-in seekers displaying match-score badges, sorted matched skill tags, **Near you** location labels, and an **Add Skills** prompt when profile skills are empty
- **Job Details & Applications (`/jobs/:id`, `/seeker/applications`)**
  - Role-aware sidebar for logged-out visitors, seekers, employer owners, and other employers
  - Client-side resume validation (`PDF`/`DOC`/`DOCX`, max 5 MB), auto-syncing fresh uploads to the seeker profile, or applying with the saved profile resume
  - Duplicate-application lock and closed-job blocking, plus clean handling for invalid job IDs
  - Application dashboard with summary cards (**Total Applied**, **Shortlisted**, **Interviews**, **Hired**), status filter pills, expandable cover notes (over 160 characters), **View Resume** / **View Job** links, and inline **Withdraw** confirmation
- **Seeker Profile (`/seeker/profile`)**
  - Edit `name`, `phone`, `location`, `headline`, `bio`, `skills`, `experience`, and `education` with Redux-backed Navbar sync
  - Avatar upload/replace (`JPG`/`PNG`/`WEBP`, max 5 MB) and resume upload/preview/replace/delete (`PDF`/`DOC`/`DOCX`, max 5 MB)
  - In-app **Change Password** form
- **Employer Portal & ATS (`/employer/*`)**
  - Company profile creation/editing and logo upload with 5 MB validation (`/employer/company`)
  - Create and edit job postings with required-field and salary-range validation (`/employer/post-job`, `/employer/jobs/:id/edit`)
  - Dashboard with total/open/closed summary counts, applicant counts, **Open ↔ Closed** toggle, and inline delete confirmation (`/employer/dashboard`)
  - Applicant tracking pipeline with candidate profiles, skills-matching highlights, resume access, expandable cover notes, status filter pills, and inline status updates across `applied`, `shortlisted`, `interview`, `rejected`, and `hired` (`/employer/jobs/:jobId/applicants`)

## Tech Stack

- **UI & Build:** React, TypeScript, Vite, Tailwind CSS
- **State & Routing:** Redux Toolkit (typed store hooks + `authSlice`), React Router (`react-router-dom`)
- **HTTP Client:** Axios (centralized base URL and Bearer token interceptor)
- **Hosting:** Netlify with SPA routing via `public/_redirects`

## Project Structure

```text
jp-frontend/
├── public/
│   └── _redirects          # Netlify SPA fallback rule for deep links and refreshes
├── src/
│   ├── api/
│   │   └── axios.ts        # Axios instance configured with VITE_API_URL & interceptors
│   ├── components/         # Shared UI components (Navbar, ProtectedRoute, etc.)
│   ├── pages/              # Route-level pages for public, seeker, and employer views
│   ├── store/
│   │   ├── slices/
│   │   │   └── authSlice.ts
│   │   ├── hooks.ts
│   │   └── store.ts
│   ├── types/
│   │   └── index.ts        # Shared TypeScript interfaces (User, Job, Application, etc.)
│   └── App.tsx             # Route definitions and role-based access guards
├── .env.example            # Environment variable template
└── package.json
```

## Routes

| Path | Component | Access |
| :--- | :--- | :--- |
| `/` | `HomePage` | Public (role-aware CTAs) |
| `/login` | `LoginPage` | Public (redirects logged-in users to role home) |
| `/register` | `RegisterPage` | Public (redirects logged-in users to role home) |
| `/forgot-password` | `ForgotPasswordPage` | Public |
| `/reset-password/:token` | `ResetPasswordPage` | Public |
| `/jobs` | `JobsPage` | Public (fetches recommendations for seekers only) |
| `/jobs/:id` | `JobDetailsPage` | Public (role-aware sidebar) |
| `/seeker/profile` | `SeekerProfilePage` | Seeker only |
| `/seeker/applications` | `MyApplicationsPage` | Seeker only |
| `/employer/dashboard` | `EmployerDashboardPage` | Employer only |
| `/employer/company` | `CompanyProfilePage` | Employer only |
| `/employer/post-job` | `PostJobPage` | Employer only (create mode) |
| `/employer/jobs/:id/edit` | `PostJobPage` | Employer only (edit mode) |
| `/employer/jobs/:jobId/applicants` | `JobApplicantsPage` | Employer only |
| `*` | Redirect | Redirects to `/` |

## Environment Variables

Copy `.env.example` to `.env` in `jp-frontend/` (never commit `.env`):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `VITE_API_URL` | Yes | Backend API base URL **with `/api` and no trailing slash** (e.g., `http://localhost:8000/api` locally or `https://your-render-service.onrender.com/api` in production) |

> Vite injects `VITE_*` variables at build time. Any update to `VITE_API_URL` on Netlify requires triggering a new deploy.

## Local Setup

1. Ensure `jp-backend` is running on `http://localhost:8000` (or point `VITE_API_URL` to your deployed backend API).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create `.env` from `.env.example`:
   ```env
   VITE_API_URL=http://localhost:8000/api
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

## Pre-Push Checks & Scripts

```bash
npm run dev          # Start Vite dev server
npx tsc --noEmit     # Type-check without emitting files
npm run lint         # Run ESLint checks
npm run build        # Build production bundle into dist/ (confirm dist/_redirects exists)
```

## Deployment (Netlify)

1. Confirm `git ls-files .env` outputs nothing and push `jp-frontend` to GitHub.
2. On **Netlify**, create a **New site from Git** connected to `jp-frontend`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
3. Add the environment variable:
   - **`VITE_API_URL`** = `https://your-render-service.onrender.com/api` (**no trailing slash**)
4. Deploy and confirm `public/_redirects` was copied to `dist/_redirects` so refreshing routes like `/jobs` or opening emailed `/reset-password/:token` links does not return a 404.
5. Copy your live Netlify URL and set it as `CLIENT_URL` in Render (`jp-backend`) with **no trailing slash**.

## Related Repository

- Backend API: `jp-backend` (Node.js, Express 5, TypeScript, MongoDB, Cloudinary, Brevo)