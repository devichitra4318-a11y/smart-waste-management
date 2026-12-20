# Requirements Checklist

| Requirement | Status | Evidence / notes |
|---|---|---|
| USER and ADMIN roles | Implemented | Backend enum and authorization middleware |
| Initial administrator through seed | Implemented | `seedAdmin.js`, environment-only credentials |
| Public registration creates USER | Implemented | Role is forced to USER |
| bcrypt password hashing | Implemented | Mongoose pre-save hook |
| JWT authentication | Implemented | Auth middleware and token generation |
| Current-password verification | Implemented | Profile password change requires current password |
| Forgot/reset password through SMTP | Implemented | Secure hashed token, 15-minute expiry, single use |
| Forgot password missing SMTP configuration | Implemented and passing | Clear 503 `EMAIL_SERVICE_UNAVAILABLE` response with required SMTP variable names |
| Successful reset email delivery | Implemented and passing | Configured transport test verifies message fields |
| Invalid reset token | Implemented and passing | 400 `INVALID_RESET_TOKEN` response |
| No OTP implementation | Confirmed | No OTP fields, APIs, models or email behavior |
| Rate limiting | Implemented | Login/register and password reset limiters |
| Standard API response contract | Implemented | Shared success/error helpers |
| Report models and validation | Implemented | Mongoose schemas |
| Report CRUD and ownership | Implemented | Controller and route authorization |
| Status transition enforcement | Implemented | Only next sequential state accepted |
| Search, filters and pagination | Implemented | MongoDB query, skip and limit |
| Notifications and deletion preservation | Implemented | Nullable report reference and report ID snapshot |
| Dashboard statistics | Implemented | MongoDB counts and aggregation |
| Health endpoint | Implemented | Database readiness check; 503 when unavailable |
| Idempotent admin seed | Implemented | Environment-only credentials |
| Multiple independent administrator accounts | Implemented and passing | Authenticated admin APIs and management page |
| Public registration cannot create administrators | Implemented and passing | Public registration forces USER; admin creation is protected |
| Duplicate administrator prevention | Implemented and passing | Unique email check and 409 response |
| Deactivate/reactivate administrators | Implemented and passing | Status API and inactive login prevention |
| Last active administrator protection | Implemented and passing | 409 response when final active admin would be disabled |
| Active administrator notifications for new reports | Implemented and passing | Notifications created for every active admin |
| React pages and navigation | Implemented | Public, user and admin routes |
| Local frontend port | Implemented | Vite configured for strict port 5176 |
| Government municipal portal design | Implemented | Charcoal/navy, emerald, official header/footer, responsive navigation |
| Runtime crash fix | Implemented and browser-verified | Notifications effect now returns cleanup; no `destroy is not a function` error |
| Session refresh persistence | Implemented and browser-verified | Cached user restored; network errors preserve token; invalid auth clears |
| Frontend API service | Implemented | Centralized Fetch API client defaults to backend port 5001 |
| Error boundary and 404 | Implemented | App-level boundary and wildcard route |
| Backend automated tests | Implemented and passing | Jest + Supertest + separate test MongoDB |
| Frontend automated tests | Implemented and passing | Vitest + React Testing Library |
| Admin notification for public report | Implemented and passing | Integration scenario verifies administrator notification |
| Admin report submission | Implemented and passing | Integration scenario verifies admin report in all-report list |
| Frontend production build | Passing | Vite build |
| Local frontend/backend integration | Implemented | Frontend origin 5176 and backend API 5001 |
| Deployment configuration | Documented, pending verification | Requires external accounts and live URLs |
| No secrets committed | Implemented | `.env.example` only; `.env` ignored |

Test result note: current-session verification passed for the backend integration suite, frontend suite and production build. Browser smoke checks passed for landing/login/reset navigation, invalid-login feedback, forgot-password generic response, mobile navigation and the 404 page. SMTP delivery through a configured transport was tested; actual external SMTP delivery remains pending without real credentials. Production deployment remains pending.
