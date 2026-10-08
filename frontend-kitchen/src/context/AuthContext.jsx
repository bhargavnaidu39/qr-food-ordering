import { createContext, useContext, useState } from 'react';
import { login as apiLogin } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [staff, setStaff] = useState(() => {
    const saved = localStorage.getItem('staffInfo');
    return saved ? JSON.parse(saved) : null;
  });

  async function login(email, password) {
    const { data } = await apiLogin(email, password);

    if (!['kitchen', 'waiter'].includes(data.staff.role)) {
      throw {
        response: {
          data: {
            error: 'Only Kitchen and Waiter staff accounts can access this dashboard.',
          },
        },
      };
    }

    localStorage.setItem('staffToken', data.token);
    localStorage.setItem('staffInfo', JSON.stringify(data.staff));
    setStaff(data.staff);
    return data.staff;
  }

  function logout() {
    localStorage.removeItem('staffToken');
    localStorage.removeItem('staffInfo');
    setStaff(null);
  }

  return (
    <AuthContext.Provider value={{ staff, login, logout, isAuthenticated: !!staff }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
