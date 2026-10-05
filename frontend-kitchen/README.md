# Kitchen Dashboard

React + Vite + Tailwind. Staff-only screen showing live incoming orders,
with controls to advance order status and mark individual dishes ready.

## Flow

```
/login   -> staff login (JWT stored in localStorage)
/        -> live order board (protected route)
```

## Setup

```bash
cd frontend-kitchen
cp .env.example .env
npm install
npm run dev              # runs on http://localhost:3001
```

You'll need a staff account first — use the backend's
`POST /api/auth/register` endpoint (or seed one directly in the DB) before
you can log in here.

## How the live board works

1. On load, `useKitchenOrders` fetches current active orders via REST
   (`GET /api/orders/restaurant/:id/active`) — this is what makes a
   freshly opened/refreshed dashboard show existing orders, not just
   ones placed after it connected.
2. It then joins the `kitchen:<restaurantId>` Socket.io room and listens
   for `order:new`, `order:status`, and `order-item:status` events,
   merging them into the same local state.
3. Orders are sorted oldest-first — that's kitchen work order, not
   arbitrary insertion order.
4. Orders older than 15 minutes (and not yet `ready`) get a red border,
   as a simple "this is falling behind" visual cue.

## Status flow

Each order advances through: `placed → accepted → preparing → ready → served`,
with `cancelled` available at any point. Buttons only show the *next*
valid transition — staff can't accidentally skip a stage.

Individual dishes track their own `ready`/`preparing` state independently,
so a finished drink doesn't have to wait for a still-cooking entrée to be
marked done.
