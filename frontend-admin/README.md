# Admin Panel

React + Vite + Tailwind. Restaurant owner/manager view: menu management,
table + QR code generation, and basic operational analytics.

## Flow

```
/login    -> admin login (must be role="admin", not kitchen/waiter)
/         -> Analytics (default landing page)
/menu     -> Menu management: add items, toggle availability ("86" items)
/tables   -> Create tables, generate + download their QR codes
```

## Setup

```bash
cd frontend-admin
cp .env.example .env
npm install
npm run dev              # runs on http://localhost:3002
```

You need a staff account with `role: 'admin'` — create one via the
backend's `POST /api/auth/register` with `"role": "admin"` in the body.

## Notes

- Login checks the returned role client-side and refuses non-admin
  accounts — but the real enforcement is server-side (`requireRole('admin')`
  middleware on the backend), so this is just a friendlier error message,
  not the security boundary.
- The Tables page shows the QR code as a downloadable PNG right after
  creation (`qrDataUrl` returned by the backend) — print/laminate these
  for the actual table tents.
- Analytics pulls from `GET /api/orders/restaurant/:id/analytics`, which
  computes everything from existing `orders` timestamp columns — no
  separate analytics/event table was needed.
- Menu availability toggle is optimistic in the UI (flips instantly, then
  confirms with the server) since this is the kind of action staff do
  quickly and repeatedly mid-service.
