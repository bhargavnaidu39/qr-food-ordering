# Contactless QR Food Ordering & Real-Time Kitchen Management

A full-stack restaurant ordering system with three role-based interfaces:
customer ordering, kitchen operations, and restaurant administration.

## Project modules

- **Customer:** scan a table QR code, browse available menu items, manage a cart, place an order, track order/dish progress, view a bill, and call a waiter.
- **Kitchen:** authenticated live order queue, per-dish preparation controls, order status transitions, and new-order sound notification (the browser must be interacted with once to enable audio).
- **Admin:** staff setup/login, menu and category management, table/QR management, payment tracking, analytics, and Excel report export.
- **Backend:** Express REST API, PostgreSQL transactions, JWT-protected staff routes, and Socket.IO rooms scoped by restaurant/table.

## Repository layout

```text
backend/             Express API, PostgreSQL schema, Socket.IO
frontend-customer/   Customer ordering app (Vite + React)
frontend-kitchen/    Kitchen dashboard (Vite + React)
frontend-admin/      Admin dashboard (Vite + React)
```

## Requirements

- Node.js 20 LTS (Node 18.18+ also works with the current Vite version)
- npm
- PostgreSQL 14+

## Local setup

1. Create the database and load the schema:

   ```bash
   createdb qr_food_ordering
   psql qr_food_ordering < backend/src/config/schema.sql
   ```

2. Configure the backend:

   ```bash
   cd backend
   cp .env.example .env
   ```

   Set `DATABASE_URL`, `JWT_SECRET`, and `STAFF_REGISTRATION_SECRET` to private values. Do not commit `.env`. Keep the three frontend URLs aligned with the ports below.

3. Install and start each app in its own terminal:

   ```bash
   cd backend && npm ci && npm run dev
   cd frontend-customer && npm ci && npm run dev
   cd frontend-kitchen && npm ci && npm run dev
   cd frontend-admin && npm ci && npm run dev
   ```

   The apps use ports **5000**, **3000**, **3001**, and **3002**, respectively. Each frontend has an `.env.example`; copy it to `.env` only if you need to override the default API/socket URL.

4. Open `http://localhost:3002`, complete the one-time initial-admin setup using the configured registration secret, then sign in. Create a table, add menu items, and scan/open the generated table QR URL to test the customer flow.

5. Check the backend health endpoint at `http://localhost:5000/health`.

## Production environment

Configure the backend service with:

- `DATABASE_URL`: production PostgreSQL connection string.
- `JWT_SECRET`: long, unique random secret (32+ characters).
- `STAFF_REGISTRATION_SECRET`: a separate strong secret; rotate it after initial setup if your deployment process permits.
- `FRONTEND_CUSTOMER_URL`, `FRONTEND_KITCHEN_URL`, `FRONTEND_ADMIN_URL`: exact deployed frontend origins, including HTTPS and no path.
- `CORS_ORIGINS`: optional comma-separated additional trusted origins.
- `TRUST_PROXY=true` only when deployed behind a trusted proxy/load balancer (required for correct client IP rate limiting on common PaaS hosts).
- `NODE_ENV=production`.

Set `VITE_API_URL` on each frontend to the backend API base URL ending in `/api`; set `VITE_SOCKET_URL` on customer and kitchen to the backend origin. Vite variables are baked into the build, so redeploy/rebuild after changing them. Never put secrets in frontend environment variables.

Menu uploads accept JPG, PNG, WEBP, and GIF up to 5 MB. Files are stored under `backend/uploads/menu`; use persistent storage or object storage in production because an ephemeral application filesystem may be cleared on redeploy.

## Security and operational notes

- Staff endpoints require JWT authentication and role checks; Socket.IO staff rooms verify the signed staff token and restaurant scope.
- Login and initial setup have dedicated rate limits. Public API requests, order placement, waiter calls, QR resolution, and image uploads are rate-limited.
- The built-in rate limiter is process-local. For multiple backend instances, configure a shared Redis-backed limiter or enforce equivalent limits at the gateway.
- Uploads are size-limited, extension/MIME checked, content-signature checked, and stored with random filenames.
- The customer never supplies trusted prices; the backend loads menu prices from PostgreSQL during order creation.
- Keep database backups and apply schema changes to a staging database before production.

## Main API routes

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Staff login |
| POST | `/api/auth/setup-initial-admin` | One-time initial admin setup |
| GET | `/api/tables/resolve/:token` | Resolve a table QR token |
| GET | `/api/menu/restaurant/:id/public` | Customer menu |
| POST | `/api/orders` | Place an order |
| GET | `/api/orders/restaurant/:id/active` | Kitchen order queue |
| PATCH | `/api/orders/:id/status` | Advance order status |
| PATCH | `/api/orders/items/:id/status` | Update a dish status |
| POST | `/api/waiter-requests` | Call a waiter |
| GET | `/api/orders/restaurant/:id/analytics` | Admin analytics |
| GET | `/api/reports/restaurant/:id` | Download Excel report |

## Validation

GitHub Actions builds all three React applications and runs Node syntax checks on the backend source for each push and pull request. A full production acceptance test still requires a configured PostgreSQL database and deployed frontend/backend environment variables. Test the complete QR → order → kitchen → served → bill flow, waiter notifications, payment status, analytics filters, and Excel export against a staging database before going live.
