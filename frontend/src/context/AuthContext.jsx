import { createContext, useContext, useState } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);

export const DEFAULT_ROUTE_BY_ROLE = {
  PROJECT_DIRECTOR: 'overview',
  SAFETY_OFFICER: 'permits',
  ENGINEER: 'handovers',
  CONTRACTOR_MEP: 'handovers',
};

export const DEMO_ROLES = [
  {
    id: 'USR-001',
    numericId: 4,
    name: 'Arjun Menon',
    email: 'director@flagstone.io',
    role: 'PROJECT_DIRECTOR',
    label: 'Project Director',
    department: 'Commissioning & Operations',
    defaultRoute: 'overview',
  },
  {
    id: 'USR-002',
    numericId: 3,
    name: 'Kavitha Rao',
    email: 'safety@flagstone.io',
    role: 'SAFETY_OFFICER',
    label: 'Safety / PTW Officer',
    department: '25kV Traction & Interlocks',
    defaultRoute: 'permits',
  },
  {
    id: 'USR-003',
    numericId: 2,
    name: 'Vikram Nair',
    email: 'engineer@flagstone.io',
    role: 'ENGINEER',
    label: 'Commissioning Engineer',
    department: 'T&C & Site Readiness',
    defaultRoute: 'handovers',
  },
  {
    id: 'USR-004',
    numericId: 1,
    name: 'Suresh K (L&T)',
    email: 'contractor@flagstone.io',
    role: 'CONTRACTOR_MEP',
    label: 'MEP Contractor',
    department: 'Systems & MEP Handover',
    defaultRoute: 'handovers',
  },
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('flagstone_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    const enrichedUser = {
      ...data.user,
      defaultRoute: DEFAULT_ROUTE_BY_ROLE[data.user.role] || 'overview',
    };
    localStorage.setItem('flagstone_token', data.token);
    localStorage.setItem('flagstone_user', JSON.stringify(enrichedUser));
    setUser(enrichedUser);
    return enrichedUser;
  };

  const logout = () => {
    localStorage.removeItem('flagstone_token');
    localStorage.removeItem('flagstone_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
