import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Gates the dashboard behind login — without this, navigating straight to
// "/" would crash trying to read `staff.restaurantId` on a null staff.
export default function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
