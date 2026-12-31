import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api/client';
import { AuthProvider, useAuth } from './context/AuthContext';
import { can } from './config/permissions';
import LoginPage from './pages/LoginPage';
import TopBar from './components/TopBar';
import Sidebar from './components/Sidebar';
import ToastBanner from './components/ToastBanner';
import OverviewPanel from './components/OverviewPanel';
import HandoverPanel from './components/HandoverPanel';
import MeetingPanel from './components/MeetingPanel';
import MeetingCalendarView from './components/MeetingCalendarView';
import CommissioningPanel from './components/CommissioningPanel';
import PermitPanel from './components/PermitPanel';
import GovernancePanel from './components/GovernancePanel';

function AppShell() {
  const { user } = useAuth();
  const [activePage, setActivePage] = useState(() => user?.defaultRoute || 'overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedMeetingId, setSelectedMeetingId] = useState(null);

  const [activeUserId, setActiveUserId] = useState(() => user?.numericId || 3);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(null);

  const [zones, setZones] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [tests, setTests] = useState([]);
  const [permits, setPermits] = useState([]);
  const [toggles, setToggles] = useState([]);
  const [auditLog, setAuditLog] = useState([]);

  const showToast = useCallback((type, title, message) => {
    setToast({ type, title, message });
  }, []);

  const refreshAll = useCallback(async () => {
    setSyncing(true);
    try {
      const [z, h, m, tc, p, tg, au] = await Promise.all([
        apiRequest('/zones'),
        apiRequest('/handovers'),
        apiRequest('/meetings'),
        apiRequest('/tc/tests'),
        apiRequest('/permits'),
        apiRequest('/toggles'),
        can(user, 'view:audit') ? apiRequest('/audit') : Promise.resolve([]),
      ]);
      setZones(z || []);
      setHandovers(h || []);
      setMeetings(m || []);
      setTests(tc || []);
      setPermits(p || []);
      setToggles(tg || []);
      setAuditLog(au || []);
    } catch (err) {
      showToast('error', 'Sync Failed', err.message);
    } finally {
      setSyncing(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user) {
      refreshAll();
    }
  }, [user, refreshAll]);

  const handleSelectMeetingFromCalendar = (meetingId) => {
    setSelectedMeetingId(meetingId);
    setActivePage('mom-points');
  };

  if (!user) {
    return (
      <LoginPage
        onLoginSuccess={(loggedInUser) => {
          setActivePage(loggedInUser.defaultRoute || 'overview');
          if (loggedInUser.numericId) {
            setActiveUserId(loggedInUser.numericId);
          }
        }}
      />
    );
  }

  const effectivePage =
    (activePage === 'overview' && !can(user, 'view:executive')) ||
    (activePage === 'governance' && !can(user, 'view:audit'))
      ? user.defaultRoute || 'handovers'
      : activePage;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeUserId={activeUserId}
        onUserChange={setActiveUserId}
        onSync={refreshAll}
        syncing={syncing}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          activePage={effectivePage}
          onSelectPage={setActivePage}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <main className="flex-1 min-w-0 p-6 overflow-x-auto">
          <div className="max-w-7xl mx-auto">
            {effectivePage === 'overview' && (
              <OverviewPanel
                zones={zones}
                handovers={handovers}
                meetings={meetings}
                tests={tests}
                permits={permits}
                onNavigate={setActivePage}
              />
            )}

            {effectivePage === 'handovers' && (
              <HandoverPanel
                handovers={handovers}
                zones={zones}
                activeUserId={activeUserId}
                onRefresh={refreshAll}
                onToast={showToast}
              />
            )}

            {effectivePage === 'mom-calendar' && (
              <MeetingCalendarView
                meetings={meetings}
                selectedMeetingId={selectedMeetingId}
                onSelectMeeting={handleSelectMeetingFromCalendar}
              />
            )}

            {effectivePage === 'mom-points' && (
              <MeetingPanel
                meetings={meetings}
                zones={zones}
                activeUserId={activeUserId}
                initialMeetingId={selectedMeetingId}
                onRefresh={refreshAll}
                onToast={showToast}
              />
            )}

            {effectivePage === 'commissioning' && (
              <CommissioningPanel
                tests={tests}
                zones={zones}
                toggles={toggles}
                activeUserId={activeUserId}
                onRefresh={refreshAll}
                onToast={showToast}
              />
            )}

            {effectivePage === 'permits' && (
              <PermitPanel
                permits={permits}
                zones={zones}
                tests={tests}
                toggles={toggles}
                activeUserId={activeUserId}
                onRefresh={refreshAll}
                onToast={showToast}
              />
            )}

            {effectivePage === 'governance' && (
              <GovernancePanel
                toggles={toggles}
                auditLog={auditLog}
                activeUserId={activeUserId}
                onRefresh={refreshAll}
                onToast={showToast}
              />
            )}
          </div>
        </main>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
