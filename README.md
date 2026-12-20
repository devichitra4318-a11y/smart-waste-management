# Smart Waste Management System

A full-stack MERN public-service portal for citizens to report garbage and for municipal administrators to manage collection progress.

## Features

- USER and ADMIN roles with backend authorization
- Multiple independent administrator accounts managed by authenticated administrators
- Government municipal corporation header, responsive navigation and official public-service footer
- Registration, login, persistent JWT sessions, profile/password management
- Secure password reset links delivered through SMTP
- Waste report CRUD for eligible users
- Admin report search, filtering, pagination and status transitions
- Status history and in-app notifications
- Dashboard statistics from MongoDB
- Centralized API response/error contract
- Responsive React interface and 404/error boundary
- Public report submission and administrator report submission
- Administrator notifications for public complaint submissions
- Active administrator notifications for every new report

## Technology

- React 19, Vite, React Router
- Node.js, Express 5
- MongoDB, Mongoose
- bcryptjs and JWT
- Jest, Supertest, Vitest and React Testing Library

## Project structure

```text
backend/src
  config/       MongoDB connection
  controllers/  Auth, report and notification logic
  middleware/   Authentication and errors
  models/       Mongoose models
  routes/       Express endpoints
  scripts/      Idempotent admin seed
frontend/src
  context/      Authentication state
  services/     Centralized API client
  test/         Vitest setup
```

## Authentication persistence and runtime recovery

The frontend stores the JWT and a cached user profile. On refresh, it restores the cached session immediately and validates it through `GET /api/auth/me`. A temporary network or server error does not remove the token. The token and cached user are removed only when the backend explicitly returns authentication failure (`UNAUTHORIZED`). This prevents unnecessary logout during temporary outages.

The Notifications page previously returned a Promise from `useEffect`, causing React to throw `TypeError: destroy is not a function` and render the error boundary. The effect now returns a cleanup function and handles asynchronous loading inside the effect.

## Installation

1. Install Node.js 20+ and MongoDB (local or Atlas).
2. Run `npm install`.
3. Copy `.env.example` to `backend/.env`.
4. Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and optionally the admin variables.
5. Configure SMTP variables for password reset email.

For frontend API configuration, copy `frontend/.env.example` to `frontend/.env` and keep `VITE_API_URL=http://localhost:5001/api`. The frontend Vite server is configured for port 5176, and `CLIENT_URL` in `backend/.env` must include the exact browser origin `http://localhost:5176`.

## SMTP password reset setup

Set these values in the backend `.env`:

- `SMTP_HOST` — provider hostname, for example `smtp.gmail.com`
- `SMTP_PORT` — use `465` for implicit TLS or `587` for STARTTLS
- `SMTP_USER` — SMTP login username
- `SMTP_PASS` — provider app password or SMTP password
- `EMAIL_FROM` — optional From header, for example `Smart Waste <your-address@example.com>`

For Gmail, enable 2-Step Verification and create a Google App Password. Use that app password as `SMTP_PASS`; do not use your normal Google account password. Other SMTP providers follow the same configuration pattern. The application never invents credentials.

Password reset links expire after 15 minutes, are stored as hashes, and are invalidated after successful use.

If SMTP variables are missing or invalid, the Forgot Password page displays a clear service-unavailable message. Unknown email addresses receive the same generic response, preventing account enumeration.

## Running

- `npm run dev` starts the backend on 5001 and the frontend on 5176.
- Backend: `npm run dev -w backend`
- Frontend: `npm run dev -w frontend`
- Production frontend build: `npm run build`

## Admin seed

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, then run `npm run seed:admin -w backend`. The script is idempotent and never overwrites an existing admin password.

Public registration always creates a `USER` account. There is no public admin registration or role-selection field.

## Multiple administrator management

Only an authenticated active administrator can create another administrator account through `/admin/manage`. New accounts require a name, email and temporary password. Passwords are bcrypt-hashed and never returned by APIs.

Administrators can deactivate or reactivate other administrator accounts. The backend prevents deactivation of the final active administrator. Inactive administrators cannot log in and do not receive report notifications.

## API

Authentication:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `PUT /api/auth/profile`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password/:token`

Administrator management:

- `GET /api/admin/accounts`
- `POST /api/admin/accounts`
- `PATCH /api/admin/accounts/:id/status`

Reports:

- `POST /api/reports`
- `GET /api/reports/my`
- `GET /api/reports` (ADMIN)
- `GET /api/reports/:id`
- `PUT /api/reports/:id` (USER, Reported only)
- `DELETE /api/reports/:id`
- `PATCH /api/reports/:id/status` (ADMIN)
- `GET /api/reports/stats` (ADMIN)

Notifications:

- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`

Health:

- `GET /api/health`

All endpoints use the standard success/error JSON contract. Report listing accepts `page`, `limit`, `sortBy`, `order`, `search`, `status`, and `wasteType`.

## Testing

- `npm test` runs backend and frontend suites.
- Backend tests use a separate `smart_waste_test` MongoDB database. Set `TEST_MONGO_URI` to a dedicated test database if needed. Never point tests at production.
- Frontend tests use Vitest and React Testing Library.
- Browser smoke testing was executed for public/authenticated route rendering, notifications, refresh persistence, explicit logout, mobile navigation and the 404 page.
- Backend integration scenarios cover registration/login, password reset, ownership restrictions, report CRUD, status transitions, administrator notifications, administrator report submission and health behavior.
- Backend tests also cover SMTP delivery through a configured transport, missing SMTP configuration, invalid reset tokens, multiple administrator creation, duplicate prevention, activation/deactivation, last-active protection and active-admin notifications.

## Deployment

Backend: deploy `backend` to Render with `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, SMTP settings and `EMAIL_FROM`.
Frontend: deploy `frontend` to Vercel with `VITE_API_URL`.
Configure `CLIENT_URL` to the exact frontend origin and set `VITE_API_URL` to the backend `/api` URL.

Deployment acceptance remains pending until external accounts, production variables, and live URLs are verified.

## Exact commands

```bash
npm install
npm run dev
npm test
npm run build
```

The backend defaults to port 5001 and the frontend is configured for port 5176. Set `VITE_API_URL` to `http://localhost:5001/api` and `CLIENT_URL` to `http://localhost:5176`.
