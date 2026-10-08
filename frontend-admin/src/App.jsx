import CategoriesPage from './pages/CategoriesPage';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PaidOrdersPage from './pages/PaidOrdersPage';
import PaymentsPage from './pages/PaymentsPage';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import AnalyticsPage from './pages/AnalyticsPage';
import MenuPage from './pages/MenuPage';
import TablesPage from './pages/TablesPage';
import CreateAccountPage from './pages/CreateAccountPage';
import SetupAdminPage from './pages/SetupAdminPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup-admin" element={<SetupAdminPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
<Route index element={<AnalyticsPage />} />
<Route path="menu" element={<MenuPage />} />
<Route path="categories" element={<CategoriesPage />} />
<Route path="tables" element={<TablesPage />} />
<Route path="payments" element={<PaymentsPage />} />
<Route path="paid-orders" element={<PaidOrdersPage />} />
          <Route path="create-account" element={<CreateAccountPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
