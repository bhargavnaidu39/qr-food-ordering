# Contactless QR-Based Food Ordering & Real-Time Kitchen Management

Academic project — backend architecture with real-time order flow between
customers, kitchen, and admin.

## Current status

✅ **Backend (complete)** — Express API, PostgreSQL schema, Socket.io real-time layer
✅ **Customer ordering frontend (complete)** — QR scan → menu → cart → live order status
✅ **Kitchen dashboard frontend (complete)** — live order queue, per-order and per-dish status controls
✅ **Admin panel frontend (complete)** — menu management, table/QR generation, analytics

All four pieces are done. See each app's own README for setup and flow details.

## Running the whole system locally

You'll need 4 terminals (or a process manager) running at once:

```bash
# 1. Backend
cd backend && npm install && npm run dev        # :5000

# 2. Customer app
cd frontend-customer && npm install && npm run dev  # :3000

# 3. Kitchen dashboard
cd frontend-kitchen && npm install && npm run dev   # :3001

# 4. Admin panel
cd frontend-admin && npm install && npm run dev     # :3002
```

Suggested demo order: load the schema → register an admin account via
`POST /api/auth/register` → log into the admin panel → create a table
(get its QR/URL) → add a couple of menu items → open the customer app at
that table's URL and place an order → watch it appear live on the kitchen
dashboard → advance its status → watch the customer's status page update
in real time → check the analytics page.

## Project structure

```
backend/
├── src/
│   ├── server.js            # Express + Socket.io entry point
│   ├── config/
│   │   ├── db.js             # PostgreSQL connection pool
│   │   └── schema.sql        # full DB schema — run this first
│   ├── middleware/auth.js    # JWT auth for staff-only routes
│   ├── controllers/          # business logic
│   ├── routes/                # API route definitions
│   └── sockets/index.js      # real-time rooms + emit helpers
├── package.json
└── .env.example
```

## Setup

1. **Install PostgreSQL** (if not already) and create a database:
   ```bash
   createdb qr_food_ordering
   ```

2. **Load the schema:**
   ```bash
   psql qr_food_ordering < backend/src/config/schema.sql
   ```

3. **Configure environment variables:**
   ```bash
   cd backend
   cp .env.example .env
   # edit .env with your DATABASE_URL and a real JWT_SECRET
   ```

4. **Install dependencies and run:**
   ```bash
   npm install
   npm run dev   # requires nodemon; or `npm start` for plain node
   ```

5. **Check it's alive:**
   ```bash
   curl http://localhost:5000/health
   # {"status":"ok"}
   ```

## API overview

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | — | Staff login, returns JWT |
| GET | `/api/tables/resolve/:token` | — | Resolve scanned QR token → table + restaurant |
| GET | `/api/menu/restaurant/:id/public` | — | Customer-facing menu (available items only) |
| POST | `/api/orders` | — | Place an order (table-scoped, no login) |
| GET | `/api/orders/restaurant/:id/active` | staff | Active orders for kitchen dashboard |
| PATCH | `/api/orders/:id/status` | staff | Update order status |
| PATCH | `/api/orders/items/:id/status` | staff | Update individual dish status |
| POST | `/api/tables` | admin | Create a table + generate its QR code |
| POST | `/api/menu` | admin | Add a menu item |
| PATCH | `/api/menu/:id/toggle-availability` | staff | 86 an item / bring it back |

## Real-time events (Socket.io)

Clients join rooms after connecting:
- Kitchen dashboard: `socket.emit('join:kitchen', restaurantId)`
- Customer page: `socket.emit('join:table', tableId)`
- Admin dashboard: `socket.emit('join:admin', restaurantId)`

Server emits: `order:new`, `order:status`, `order-item:status`.

## Design notes worth citing in the report

- Table QR codes encode a random UUID token, not the numeric table ID, to
  prevent enumeration/spoofing of other tables' sessions.
- Order placement re-validates menu prices server-side inside a DB
  transaction — the client-submitted price is never trusted.
- `order_items.item_status` is tracked separately from `orders.status`,
  so a kitchen can mark individual dishes ready independently (e.g. a
  drink finishes long before the entrée).
- Socket.io uses per-restaurant/per-table rooms rather than global
  broadcast, so the design scales to multiple branches without cross-talk.
