import { useState } from 'react';
import { Check } from 'lucide-react';
import { useAuth, DEMO_ROLES } from '../context/AuthContext';
import loginMetroImg from '../assets/login-metro.jpg';

export default function LoginPage({ onLoginSuccess }) {
  const { login } = useAuth();

  const [activeTab, setActiveTab] = useState('signin'); // 'signin' | 'demo'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isPasswordValid = password.trim().length > 0;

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
    <div className="min-h-screen bg-[#070b14] flex flex-col justify-center items-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-5xl bg-[#0d1424] border border-slate-800/90 rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left Visual Panel */}
        <div className="relative min-h-[320px] md:min-h-[600px] bg-slate-900 p-6 sm:p-8 flex flex-col justify-between overflow-hidden border-b md:border-b-0 md:border-r border-slate-800/80">
          <img
            src={loginMetroImg}
            alt="Metro transit interior"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/15 to-slate-950/40 pointer-events-none" />

          {/* Top-left Brand */}
          <div className="relative z-10">
            <span className="text-lg font-semibold text-white tracking-tight">
              FlagstoneOS
            </span>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="p-6 sm:p-10 flex flex-col justify-between bg-[#0d1424]">
          <div>
            {/* Welcome Header */}
            <div className="text-center mb-6">
              <h1 className="text-2xl font-semibold text-white tracking-tight">
                Welcome to FlagstoneOS
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
                Commissioning, Interlocks &amp; Site-Readiness Control
              </p>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-950/90 border border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => setActiveTab('signin')}
                className={`py-2 rounded-lg text-xs font-semibold tracking-wide transition cursor-pointer ${
                  activeTab === 'signin'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                SIGN IN
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('demo')}
                className={`py-2 rounded-lg text-xs font-semibold tracking-wide transition cursor-pointer ${
                  activeTab === 'demo'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                DEMO ROLES
              </button>
            </div>

            {/* Inline Error Banner */}
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                {error}
              </div>
            )}

            {activeTab === 'signin' ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Corporate Email / User ID
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="director@flagstoneos.local"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    {isEmailValid && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    {isPasswordValid && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors shadow-lg shadow-blue-600/20 cursor-pointer mt-2"
                >
                  Sign In to Operations Console
                </button>

                <p className="text-center text-xs text-slate-400 pt-2">
                  Need instant role access?{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('demo')}
                    className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                  >
                    Switch to Demo Roles
                  </button>
                </p>
              </form>
            ) : (
              <div className="space-y-2.5">
                {DEMO_ROLES.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => handleDemoLogin(demo)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/70 hover:bg-slate-800/80 border border-slate-800 hover:border-blue-500/40 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-100">
                        {demo.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {demo.name} · {demo.department}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-900 text-blue-400 border border-slate-700">
                      {demo.role}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <p className="mt-8 text-[11px] text-slate-500 text-center">
            Authorized Personnel Only · All sign-offs and interlock actions are logged.
          </p>
        </div>
      </div>
    </div>
  );
}
