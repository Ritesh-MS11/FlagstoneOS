import { useState } from 'react';
import { useAuth, DEMO_ROLES } from '../context/AuthContext';

export default function LoginPage({ onLoginSuccess }) {
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('Please enter both your corporate email and password.');
      return;
    }

    const matched = DEMO_ROLES.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );

    const activeUser = matched || {
      id: 'USR-CUSTOM',
      numericId: 1,
      name: email.split('@')[0],
      email: email.trim(),
      role: 'PROJECT_DIRECTOR',
      label: 'Authorized User',
      department: 'Operations',
      defaultRoute: 'overview',
    };

    login(activeUser);
    onLoginSuccess?.(activeUser);
  };

  const handleDemoLogin = (demoUser) => {
    login(demoUser);
    onLoginSuccess?.(demoUser);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 font-sans">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-8">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-blue-600/10 border border-blue-500/30 text-blue-400 font-mono font-bold text-lg mb-3">
            FS
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            FlagstoneOS
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Commissioning, Interlocks &amp; Site-Readiness Control
          </p>
        </div>

        {/* Inline Error Banner */}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {error}
          </div>
        )}

        {/* Standard Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Corporate Email / User ID
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="director@flagstoneos.local"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition-colors cursor-pointer"
          >
            Sign In to Operations Console
          </button>
        </form>

        {/* Quick Demo Role Switcher */}
        <div className="mt-6 pt-6 border-t border-slate-800">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3 text-center">
            Quick Demo Access (Role Switcher)
          </p>
          <div className="space-y-2">
            {DEMO_ROLES.map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => handleDemoLogin(demo)}
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 text-left transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-200">
                    {demo.label}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {demo.name} · {demo.department}
                  </div>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-950 text-blue-400 border border-slate-700">
                  {demo.role}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Security Footer */}
      <p className="mt-6 text-xs text-slate-500 text-center">
        Authorized Personnel Only · All sign-offs and interlock actions are logged.
      </p>
    </div>
  );
}
