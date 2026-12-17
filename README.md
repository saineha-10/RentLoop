# RentLoop — Smart Peer-to-Peer Rental Marketplace

RentLoop is a full-stack MERN application that enables people to rent occasionally used items from other people instead of purchasing them. Owners can monetize unused belongings, while renters can discover nearby items and book them for flexible durations.

**AI-assisted development:** [Code0 usage documentation](docs/CODE0_USAGE.md).

## Problem and solution

Buying cameras, tools or other equipment for occasional use can be expensive. Informal rentals also create problems such as overlapping reservations, unclear prices and disputes during handover. RentLoop addresses these through flexible bookings, server-calculated prices, concurrency-safe reservation checks, OTP-verified handovers and verified customer reviews.

## Features

| Area | Capabilities |
|---|---|
| Accounts | Registration, login, profile management, password recovery and password change |
| Listings | Create, edit, browse and search rental items; categories and Cloudinary image uploads |
| Discovery | Nearby discovery, distance calculation and alternative recommendations |
| Booking | Hourly and multi-day reservations, availability calendar, overlap prevention and price snapshots |
| Handover | Pickup and return OTP verification, QR representation and authorized meetup information |
| Rental management | Confirmation, rejection, cancellation, extensions, overdue detection and late fees |
| Trust | Verified rental reviews, 1–5 star ratings, review editing/deletion, item and owner rating summaries |
| Notifications | In-app booking updates and upcoming pickup/return reminders |
| Owner dashboard | Revenue trends, booking status distribution, top items and utilization analytics |
| Privacy | Participant-restricted contact information and meetup details |

## User workflows

**Owner:** Register → create an item listing → receive booking request → confirm or reject → verify pickup → verify return → view analytics and customer feedback.

**Renter:** Register → browse/search items → choose available dates and times → request booking → complete pickup and return verification → submit a verified review.

Booking lifecycle: `pending → confirmed → active → completed`, with rejection and cancellation available where permitted.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, Axios, Lucide icons, Recharts |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB Atlas |
| Authentication and security | JWT, HttpOnly cookies, bcrypt, CSRF protection, request validation, rate limiting |
| Media | Cloudinary |
| Local password recovery | Nodemailer and Gmail SMTP |
| Testing | Jest, Supertest, MongoDB Memory Server, Vitest, React Testing Library |
| Development tools | Git, GitHub, VS Code, Code0 |

## Architecture

```mermaid
flowchart TD
    U[Owner or renter] --> C[React client]
    C -->|REST API and cookies| A[Express API]
    A --> M[Authentication, CSRF and validation]
    M --> S[Controllers and domain services]
    S --> D[(MongoDB Atlas)]
    S --> I[Cloudinary image storage]
    S --> E[Password reset email service]
```

The client handles presentation and user interaction. Express routes and middleware enforce authentication and validation. Domain services implement booking, pricing, review and other business rules. Mongoose models persist application data. Sensitive credentials remain on the server.

## Project structure

```text
RentLoop/
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── utils/
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── tests/
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── docs/
│   └── CODE0_USAGE.md
└── README.md
```

## Engineering highlights

### Flexible bookings and smart pricing

- Exact start and end timestamps are stored in UTC.
- Minimum rental duration is one hour; partial hours round up.
- Prices are calculated on the server in integer paise, avoiding floating-point currency errors.
- The pricing engine selects the cheaper applicable combination of hourly and daily rates.
- Rates are snapshotted when the booking is created.

Example: an item priced at ₹100/hour and ₹800/day costs ₹300 for three hours or ₹800 for nine hours, before any applicable additional charges.

### Atomic double-booking prevention

Reservations use half-open intervals. An overlap exists when:

```text
newStart < existingEnd AND newEnd > existingStart
```

Adjacent bookings are allowed. Pending, confirmed and active bookings block overlapping reservations. A MongoDB transaction increments the item's `bookingVersion` before checking overlaps and creating the booking. Write conflicts are retried up to three times. The implementation also includes a serialized compare-and-swap fallback for standalone MongoDB; replica-set transactions are preferred for production.

### Secure handover

Six-digit OTPs are generated using cryptographic randomness, stored as bcrypt hashes and protected by expiry, single-use verification and a maximum of five attempts. Authorized participants can regenerate codes. QR representations encode the OTP. Pickup verification activates a rental; return verification completes it.

### Verified reviews and ratings

Only the renter of an eligible, OTP-verified completed booking can submit a review. A unique database index prevents multiple simultaneous reviews for the same booking. Ratings are integers from 1 to 5, and reviews contain written feedback. Authors can edit or delete their reviews. Item and owner ratings are aggregated from authoritative review documents rather than stored counters, avoiding counter drift under concurrent changes. Public review responses exclude private contact information.

### Security and privacy

- HttpOnly JWT authentication cookies and CSRF protection.
- Password hashing, password validation and expiring, hashed password-reset tokens.
- Session invalidation following password changes or resets.
- Server-side authorization, input validation and rate limiting.
- Phone and meetup information restricted to eligible booking participants.
- Image type and size validation before upload.
- Secrets excluded from source control; never put backend secrets in frontend environment variables.

## Local setup

### Prerequisites

- Node.js and npm (a modern supported version compatible with the package manifests)
- Git
- MongoDB Atlas connection string or a compatible MongoDB instance
- Cloudinary account for image uploads
- SMTP account for local password recovery

Clone the repository using its GitHub **Code → HTTPS** URL, then open the `RentLoop` directory.

### Backend

```bash
cd server
```

Create the environment file using the appropriate shell:

```bash
# Linux/macOS
cp .env.example .env
```

```cmd
:: Windows Command Prompt
copy .env.example .env
```

Configure the variables below, then run:

```bash
npm install
npm run dev
```

Backend: http://localhost:5000

### Frontend

Open a separate terminal from the repository root:

```bash
cd client
npm install
npm run dev
```

Frontend: http://localhost:5173. The Vite development proxy forwards `/api` requests to the backend.

### Environment variables

Use `server/.env.example` as the source of truth for the current configuration. Example local values (placeholders only):

```dotenv
PORT=5000
NODE_ENV=development
MONGODB_URI=<your-mongodb-connection-string>
JWT_SECRET=<strong-random-secret>
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<sender-email>
SMTP_PASS=<app-password>
SMTP_FROM="RentLoop <sender@example.com>"
```

Never commit the populated `.env` file. Configure Atlas network access for the machine or hosting service that runs the backend.

## API overview

| Area | Endpoints |
|---|---|
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/csrf-token` |
| Password recovery | Forgot/reset password and change-password operations under `/api/auth` |
| Profile | `GET/PATCH /api/users/me` |
| Items | `GET/POST /api/items`, `GET/PUT/DELETE /api/items/:id`, `GET /api/items/nearby` |
| Bookings | `POST/GET /api/bookings`, `GET /api/bookings/:id`, `GET /api/bookings/overdue`; confirmation, rejection, cancellation, pickup/return verification and extension operations |
| Reviews | `GET /api/items/:id/reviews?page=1&limit=10`, `POST /api/bookings/:id/review`, `PATCH /api/reviews/:id`, `DELETE /api/reviews/:id` |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/:id/read` |
| Analytics | `GET /api/analytics/owner` |

The API uses a consistent error envelope:

```json
{"success": false, "error": {"code": "ERROR_CODE", "message": "Description"}}
```

## Testing and verification

```bash
cd server
npm test
```

Tests can use an in-memory MongoDB replica set; a live Atlas database is not required for the default test setup. Do not use a production database for tests.

From the repository root, run the frontend checks:

```bash
cd client
npm test
npm run lint
npm run build
```

Development verification:

| Check | Result |
|---|---|
| Backend Jest/Supertest | 6 suites, 59 tests passed |
| Frontend component tests | 3 tests passed |
| Frontend lint | Passed with non-blocking warnings |
| Production frontend build | Passed |

Coverage includes authentication, booking conflicts and concurrent reservations, OTP lifecycle, uploads, review authorization, duplicate-review races, rating consistency and real Express review-route registration. These results were reported during development.

Manual smoke-test checklist:

- Register and log in as owner and renter.
- Upload an image and create a listing.
- Browse listings and request a rental; check pricing and availability.
- Confirm the booking and verify pickup and return OTPs.
- Create, edit and delete a verified review; check rating summaries.
- Check owner analytics, notifications and password recovery.
- Confirm unauthorized users cannot access private booking information.

## Code0-assisted development

Code0 was used through its VS Code extension during the initial development of RentLoop, including planning, implementation and testing assistance. The developer reviewed generated changes and ran local checks, rather than treating AI output as automatically correct. For task-level prompts, contributions, independent verification and outcomes, see [Code0 usage documentation](docs/CODE0_USAGE.md).

### Code0 development activities

| Activity | Code0 contribution | Independent verification and outcome |
|---|---|---|
| Architecture and data modelling | Proposed the MERN structure, booking lifecycle and Mongoose models. | Reviewed the plan and requested corrections for flexible datetime bookings, pricing snapshots and overlap handling before implementation. |
| Booking and pricing engine | Assisted with the booking service, integer-paise pricing and transaction-based overlap protection. | Ran the initial backend test suite; the reported 34 passing tests included a concurrent reservation test in which exactly one request succeeded. |
| Secure rental handover | Assisted with OTP generation, hashing, expiry, attempt limits and pickup/return workflows. | Reviewed the lifecycle requirements and ran the initial backend suite covering booking workflows. |
| Frontend and image upload improvements | Assisted with navigation, search, listing forms and Cloudinary upload integration. | Built the frontend and manually tested uploads; a later API-key permission correction restored successful image uploads. |

These activities describe the initial Code0-assisted work. Detailed evidence and task-specific verification belong in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md). Later development and fixes also involved Antigravity and Codex; those contributions are not attributed to Code0.
