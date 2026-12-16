# RentLoop — Smart Peer-to-Peer Rental Marketplace

A MERN peer-to-peer rental marketplace with hourly/flexible datetime bookings,
a smart hourly/daily pricing engine, atomic overlap prevention, secure OTP
meetups, extensions, overdue late fees, notifications, nearby discovery,
recommendations, and owner analytics.

## Stack

- **Client:** React + Vite + Tailwind CSS + React Router + Axios
- **Server:** Node + Express, Mongoose, JWT (HttpOnly cookie) + bcrypt, csurf
- **Database:** MongoDB Atlas (`rentloop` dev / `rentloop_test` tests)
- **Tests:** Jest + Supertest

## Quick start

### Server

```bash
cd server
cp .env.example .env   # set MONGODB_URI, JWT_SECRET
npm install
npm run dev            # http://localhost:5000
```

### Client

```bash
cd client
npm install
npm run dev            # http://localhost:5173 (proxies /api to :5000)
```

### Tests

```bash
cd server
npm test
```

Tests use an in-memory MongoDB (replica set) when `MONGODB_TEST_URI` is unset,
so no Atlas cluster is required to run them.

## Booking model

- Exact `startDateTime` / `endDateTime` (datetime-local), stored as UTC.
- Half-open overlap: conflict iff `newStart < existingEnd && newEnd > existingStart`.
  Adjacent bookings are allowed. Minimum duration: 1 hour; partial hours round up.
- All money is integer **paise**, computed server-side only. Rates are
  snapshotted on the booking at creation (`hourlyRatePaise`, `dailyRatePaise`,
  `lateFeeRatePaise`).
- Concurrency: MongoDB transaction with an explicit `Item.bookingVersion`
  increment before the overlap query + retry (up to 3). Falls back to a
  serialised compare-and-swap path on standalone MongoDB.
- OTPs: 6-digit `crypto.randomInt`, stored only as bcrypt hashes, expiring
  (start/end + 24h), single-use, max 5 attempts, regenerable by the
  authorised party. QR codes encode only the OTP.

## API summary

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/csrf-token` |
| Profile | `GET/PATCH /api/users/me` |
| Items | `GET/POST /api/items`, `GET/PUT/DELETE /api/items/:id`, `GET /api/items/nearby` |
| Bookings | `POST/GET /api/bookings`, `GET /api/bookings/overdue`, `GET /api/bookings/:id`, confirm/reject/cancel, `verify-pickup`, `verify-return`, regenerate codes, extend/approve/reject, extensions, recommendations |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/:id/read` |
| Analytics | `GET /api/analytics/owner` |

Errors everywhere: `{ success: false, error: { code, message, details? } }`.

## Documentation

See `docs/CODE0_USAGE.md`.
