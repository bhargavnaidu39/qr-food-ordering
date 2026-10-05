import { createContext, useContext, useState } from 'react';
import { login as apiLogin } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [staff, setStaff] = useState(() => {
    const saved = localStorage.getItem('adminInfo');
    return saved ? JSON.parse(saved) : null;
  });

  async function login(email, password) {
    const { data } = await apiLogin(email, password);
    if (data.staff.role !== 'admin') {
      throw { response: { data: { error: 'This account does not have admin access' } } };
    }
    localStorage.setItem('adminToken', data.token);
    localStorage.setItem('adminInfo', JSON.stringify(data.staff));
    setStaff(data.staff);
    return data.staff;
  }

  function logout() {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminInfo');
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
