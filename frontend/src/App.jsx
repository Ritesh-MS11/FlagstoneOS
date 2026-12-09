import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api/client';
import TopBar from './components/TopBar';
import ToastBanner from './components/ToastBanner';
import OverviewPanel from './components/OverviewPanel';
import HandoverPanel from './components/HandoverPanel';
import MeetingPanel from './components/MeetingPanel';
import CommissioningPanel from './components/CommissioningPanel';
import PermitPanel from './components/PermitPanel';
import GovernancePanel from './components/GovernancePanel';

const TABS = [
  { id: 'overview', label: 'Executive Overview' },
  { id: 'handovers', label: 'Engine 1: Room Handovers' },
  { id: 'meetings', label: 'Engine 2: Live MoM' },
  { id: 'commissioning', label: 'Engine 3: T&C Domino' },
  { id: 'permits', label: 'Engine 4: Work Permits' },
  { id: 'governance', label: 'Governance & Audit' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [activeUserId, setActiveUserId] = useState(3);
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
        apiRequest('/audit'),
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
    refreshAll();
  }, [refreshAll]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeUserId={activeUserId}
        onUserChange={setActiveUserId}
        onSync={refreshAll}
        syncing={syncing}
      />

      <nav className="border-b border-slate-200 bg-white px-6 flex gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-xs font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {activeTab === 'overview' && (
          <OverviewPanel
            zones={zones}
            handovers={handovers}
            meetings={meetings}
            tests={tests}
            permits={permits}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'handovers' && (
          <HandoverPanel
            handovers={handovers}
            zones={zones}
            activeUserId={activeUserId}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}
        {activeTab === 'meetings' && (
          <MeetingPanel
            meetings={meetings}
            zones={zones}
            activeUserId={activeUserId}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}
        {activeTab === 'commissioning' && (
          <CommissioningPanel
            tests={tests}
            zones={zones}
            activeUserId={activeUserId}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}
        {activeTab === 'permits' && (
          <PermitPanel
            permits={permits}
            zones={zones}
            activeUserId={activeUserId}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}
        {activeTab === 'governance' && (
          <GovernancePanel
            toggles={toggles}
            auditLog={auditLog}
            activeUserId={activeUserId}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
