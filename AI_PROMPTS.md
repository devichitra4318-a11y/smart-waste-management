# AI Prompt Review Log

## Prompt 1: Complete MERN project brief

The prompt requested a complete Smart Waste Management System, including frontend, backend, database, authentication, testing and deployment documentation.

The generated output was reviewed against the requested workflows. It was corrected to ensure the backend is the source of authorization, public registration cannot choose ADMIN, and the UI does not substitute fake data.

## Prompt 2: Mandatory technical contracts

The prompt added response, password, pagination, health, notification, seed, test and acceptance contracts.

The generated output was reviewed for ambiguity. Shared response helpers, explicit validation details, sequential status transitions, MongoDB pagination, environment-only admin seed credentials, and test-database isolation were added.

## Prompt 3: Existing-project comparison

The workspace was inspected and found empty. This prompted creation of a fresh project rather than claiming that existing code had been preserved.

The generated project was validated with automated tests and a production build. Any external deployment verification remains explicitly pending.

## Prompt 4: Professional redesign and password reset

The request required removal of all OTP behavior, a premium charcoal/emerald UI, responsive routing, secure SMTP password reset, rate limiting and preserved existing records.

The existing project was inspected and extended rather than recreated. Normal email/password registration remained intact. Password reset uses a random link token hashed in MongoDB, a 15-minute expiry and single-use invalidation. The frontend was redesigned with protected routing, loading/error/empty states and responsive navigation.
