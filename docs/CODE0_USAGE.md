# Code0 Usage — RentLoop

This project was planned and built with CodeZero (Code0). The approved plan
lives outside the repository at
`C:\Users\Harshini\.code0\plans\rentloop-72hour-mvp.md` so implementation could
start immediately from the existing work item without re-planning.

## How the work was organised

- **Plan:** single reviewed plan covering architecture, schemas, pricing,
  concurrency (`bookingVersion` + transactions), OTP security, CSRF, and
  dynamic overdue fees.
- **Phases:** Day 1 foundation/auth/items, Day 2 booking lifecycle/nodes,
  Day 3 extensions/overdue/notifications/nearby/analytics.
- **Verification:** `cd server && npm test` and `cd client && npm run build`,
  plus a manual smoke flow (register → list → book → overlap → 409 → confirm →
  verify pickup → verify return → completed).

## Running locally

```bash
cd server && npm install && npm run dev     # :5000
cd client && npm install && npm run dev     # :5173, proxies /api
```

Set `server/.env` from `server/.env.example` (Atlas URI + `JWT_SECRET`).
The client fetches `GET /api/csrf-token` on load; Axios then sends the
`XSRF-TOKEN` cookie value as a header on mutating requests.
