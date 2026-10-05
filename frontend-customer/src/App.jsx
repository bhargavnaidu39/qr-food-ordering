import { Routes, Route } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import MenuPage from './pages/MenuPage';
import CartPage from './pages/CartPage';
import BillPage from './pages/BillPage';
import OrderStatusPage from './pages/OrderStatusPage';

export default function App() {
  return (
    <CartProvider>
      <div className="min-h-screen bg-gray-50 max-w-md mx-auto">
        <Routes>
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
        </Routes>
      </div>
    </CartProvider>
  );
}
