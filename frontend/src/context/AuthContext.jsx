import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export const DEMO_ROLES = [
  {
    id: 'USR-001',
    numericId: 4,
    name: 'R. Subramanian',
    email: 'director@flagstoneos.local',
    role: 'PROJECT_DIRECTOR',
    label: 'Project Director',
    department: 'Commissioning & Operations',
    defaultRoute: 'overview',
  },
  {
    id: 'USR-002',
    numericId: 3,
    name: 'K. Arvind',
    email: 'safety@flagstoneos.local',
    role: 'SAFETY_OFFICER',
    label: 'Safety / PTW Officer',
    department: '25kV Traction & Interlocks',
    defaultRoute: 'permits',
  },
  {
    id: 'USR-003',
    numericId: 2,
    name: 'S. Priya',
    email: 'engineer@flagstoneos.local',
    role: 'ENGINEER',
    label: 'Commissioning Engineer',
    department: 'T&C & Site Readiness',
    defaultRoute: 'handovers',
  },
  {
    id: 'USR-004',
    numericId: 1,
    name: 'M. Karthik',
    email: 'mep.lead@flagstoneos.local',
    role: 'CONTRACTOR_MEP',
    label: 'MEP Contractor Lead',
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

  const login = (userData) => {
    localStorage.setItem('flagstone_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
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
