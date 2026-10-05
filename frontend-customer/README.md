# Customer Ordering Frontend

React + Vite + Tailwind. This is the page customers land on after scanning
the QR code at their table.

## Flow

```
/order/:token           -> Menu page (browse + add to cart)
/order/:token/cart      -> Cart / checkout
/order/:token/status    -> Live order status (Socket.io)
```

`:token` is the random QR token embedded in the table's QR code — it's how
the app knows which table/restaurant this session belongs to, with no login.

## Setup

```bash
cd frontend-customer
cp .env.example .env   # point at your running backend
npm install
npm run dev             # runs on http://localhost:3000
```

## Testing without a real QR code

Generate a table via the admin API (`POST /api/tables`), grab the
`qr_token` from the response, and visit:

```
http://localhost:3000/order/<qr_token>
```

## Notes

- Cart state lives in React context (`CartContext`), not localStorage —
  intentional: this is a single sit-down session, not a persistent
  shopping cart across visits.
- `useOrderStatus` opens one Socket.io connection per page load and joins
  the `table:<tableId>` room, so the customer sees kitchen status updates
  (accepted → preparing → ready → served) without polling or refreshing.
- Prices are re-fetched from the backend at every step; nothing about
  pricing is trusted from local state when placing the order.
