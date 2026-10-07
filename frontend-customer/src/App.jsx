import { Routes, Route, Link } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import MenuPage from './pages/MenuPage';
import CartPage from './pages/CartPage';
import BillPage from './pages/billpage';
import OrderStatusPage from './pages/OrderStatusPage';

function HomePage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8 text-center">
        <div className="text-5xl mb-4">🍽️</div>
        <h1 className="text-3xl font-bold text-gray-900">
          QR Food Ordering
        </h1>
        <p className="mt-3 text-gray-600">
          Scan your table QR code to view the menu and place your order.
        </p>
        <div className="mt-6 rounded-xl bg-gray-100 p-4 text-sm text-gray-600">
          This page is the customer ordering application. Your restaurant QR
          code will open the correct table menu automatically.
        </div>
      </div>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          Page not found
        </h1>
        <p className="mt-3 text-gray-600">
          Please scan the table QR code again.
        </p>
        <Link
          to="/"
          className="inline-block mt-6 rounded-lg bg-gray-900 px-5 py-3 text-white"
        >
          Go to Home
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <CartProvider>
      <div className="min-h-screen">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/order/:token" element={<MenuPage />} />
          <Route path="/order/:token/cart" element={<CartPage />} />
          <Route
            path="/order/:token/status"
            element={<OrderStatusPage />}
          />
          <Route
            path="/order/:token/bill"
            element={<BillPage />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </CartProvider>
  );
}
