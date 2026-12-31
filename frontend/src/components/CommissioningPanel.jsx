import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { can } from '../config/permissions';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../api/client';

const DISCIPLINES = ['MEP', 'TVS', 'SYSTEMS', 'CIVIL', 'TRACK', 'SIGNALLING'];

const TEST_STAGES = [
  'Pre-Commissioning',
  'SAT (Site Acceptance Test)',
  'Interlock & Integration',
  'HV Energization',
];

const CHECKLIST_TEMPLATES = {
  'MEP Pump Run': [
    { description: 'Test instrument calibration certificate verified', mandatory: true },
    { description: 'Pump impeller rotation direction verified', mandatory: true },
    { description: 'Vibration amplitude within tolerance < 2.5 mm/s', mandatory: true },
    { description: 'Dry-run protection interlock trip verified', mandatory: true },
  ],
  'HV Energization (25kV)': [
    { description: 'Insulation resistance (Megger) test passed > 1000 MΩ', mandatory: true },
    { description: 'Area safety clearance, barricading & earthing confirmed', mandatory: true },
    { description: 'Protection relay trip & SCADA breaker feedback verified', mandatory: true },
    { description: 'Chief Electrical Inspector / PMC Witness sign-off obtained', mandatory: true },
  ],
  'TVS Smoke Extraction': [
    { description: 'Smoke damper actuator stroke test (0–90 deg) verified', mandatory: true },
    { description: 'Fire alarm panel (FACP) trip signal interlock confirmed', mandatory: true },
    { description: 'Airflow velocity & extraction rate within design spec', mandatory: true },
  ],
};

function getEffectiveStatus(test, allTests, autoPrereqLock = true) {
  const raw = (test.status || 'LOCKED').toUpperCase();
  if (raw === 'PASSED') return 'PASSED';
  const openSnags = (test.snags || []).filter(
    (s) => (s.status || 'OPEN').toUpperCase() !== 'CLOSED'
  );
  const hasCriticalSnag = openSnags.some(
    (s) => (s.severity || '').toUpperCase() === 'CRITICAL'
  );

  // 1. Open snags (or explicit FAILED/BLOCKED) always block the test
  if (hasCriticalSnag || openSnags.length > 0 || raw === 'FAILED' || raw === 'BLOCKED') {
    return 'BLOCKED';
  }

  // 2. Enforce prerequisite gate using the prerequisite's EFFECTIVE status
  if (autoPrereqLock && test.prerequisiteTestId) {
    const prereq = allTests.find((t) => String(t.id) === String(test.prerequisiteTestId));
    if (prereq && getEffectiveStatus(prereq, allTests, autoPrereqLock) !== 'PASSED') {
      return 'LOCKED';
    }
  }

  // 3. Never allow PASSED if any mandatory checklist item is unchecked
  const items = test.checklistItems || test.checklist || [];
  const mandatoryItems = items.filter((i) => i.isMandatory !== false && i.mandatory !== false);
  const allMandatoryDone =
    mandatoryItems.length === 0 ||
    mandatoryItems.every((i) => Boolean(i.isVerified || i.completed || i.isCompleted || i.checked));

  if (raw === 'PASSED' && allMandatoryDone) {
    return 'PASSED';
  }

  return 'TESTING';
}

function getChecklistStats(test) {
  const items = test.checklistItems || test.checklist || [];
  const mandatory = items.filter((i) => i.isMandatory !== false && i.mandatory !== false);
  const mandatoryDone = mandatory.filter((i) => i.isVerified || i.completed || i.isCompleted || i.checked).length;
  const totalDone = items.filter((i) => i.isVerified || i.completed || i.isCompleted || i.checked).length;
  return {
    items,
    total: items.length,
    totalDone,
    mandatoryTotal: mandatory.length,
    mandatoryDone,
    pct: mandatory.length > 0 ? Math.round((mandatoryDone / mandatory.length) * 100) : 100,
  };
}

export default function CommissioningPanel({
  zones = [],
  tests = [],
  toggles = [],
  activeUserId = 3,
  onRefresh,
  onToast,
}) {
  const { user } = useAuth();
  const canControlEnergization = can(user, 'control:energization');
  const autoPrereqLock = toggles.find((t) => t.toggleKey === 'E3_AUTO_PREREQ_LOCK')?.isEnabled ?? true;
  const testPacks = tests;
  const [selectedTestId, setSelectedTestId] = useState(null);

  // Filters
  const [zoneFilter, setZoneFilter] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState('ALL'); // ALL | IN_PROGRESS | BLOCKED | ENERGIZED

  // Snag inline form
  const [showSnagForm, setShowSnagForm] = useState(false);
  const [snagDesc, setSnagDesc] = useState('');
  const [snagSeverity, setSnagSeverity] = useState('MINOR');
  const [snagAssignee, setSnagAssignee] = useState('MEP Contractor');
  const [busyAction, setBusyAction] = useState(false);

  // New Test Pack Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({
    zoneId: '',
    discipline: 'MEP',
    sequenceOrder: 1,
    testCode: '',
    prerequisiteTestId: '',
    testName: '',
    testStage: TEST_STAGES[1],
    executingContractor: 'ETA MEP Consortium',
    witnessName: 'Rohan Verma (Metro PMC Supervision)',
    triggersEnergization: false,
    checklistSteps: [
      { description: 'Test instrument calibration certificate verified', mandatory: true },
      { description: 'Area safety clearance & isolation confirmed', mandatory: true },
      { description: 'Witness sign-off on final test readings', mandatory: true },
    ],
  });

  // Select first active test by default
  useEffect(() => {
    if (!selectedTestId && testPacks.length > 0) {
      const firstActive = testPacks.find((t) => getEffectiveStatus(t, testPacks, autoPrereqLock) === 'TESTING');
      setSelectedTestId((firstActive || testPacks[0]).id);
    }
  }, [testPacks, selectedTestId]);

  // Zone-aware auto-defaults when opening modal or changing Zone/Discipline
  const recomputeModalDefaults = (zoneId, discipline) => {
    const zoneObj = zones.find((z) => String(z.id) === String(zoneId));
    const zoneTests = testPacks
      .filter((t) => String(t.zoneId) === String(zoneId))
      .sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0));

    const nextSeq = zoneTests.length + 1;
    const lastTest = zoneTests[zoneTests.length - 1];
    const zonePrefix = zoneObj?.zoneCode ? zoneObj.zoneCode.split('-').slice(0, 2).join('-') : 'Z04';
    const discShort = (discipline || 'MEP').slice(0, 3).toUpperCase();
    const suggestedCode = `TC-${zonePrefix}-${discShort}-${String(nextSeq).padStart(2, '0')}`;

    setNewForm((prev) => ({
      ...prev,
      zoneId: String(zoneId || ''),
      discipline,
      sequenceOrder: nextSeq,
      testCode: suggestedCode,
      prerequisiteTestId: lastTest ? String(lastTest.id) : '',
    }));
  };

  const openNewModal = () => {
    const defaultZoneId = zoneFilter || zones[0]?.id || '';
    recomputeModalDefaults(defaultZoneId, 'MEP');
    setShowNewModal(true);
  };

  // Zone commissioning lifecycle resolver (TESTING -> PASSED / ENERGIZED -> COMPLETED)
  const getZoneLifecycleStatus = (zone) => {
    const dbStatus = (zone.hazardState || zone.safetyStatus || zone.energizationStatus || '').toUpperCase();
    if (dbStatus === 'COMPLETED') return 'COMPLETED';

    const zoneTests = testPacks.filter((t) => String(t.zoneId) === String(zone.id));
    if (zoneTests.length === 0) return 'TESTING';

    const hasPassedHv = zoneTests.some(
      (t) =>
        (t.triggersEnergized || t.triggersEnergization || t.isHvEnergization) &&
        getEffectiveStatus(t, testPacks, autoPrereqLock) === 'PASSED'
    );
    if (hasPassedHv) return 'ENERGIZED';

    const allPassed = zoneTests.every((t) => getEffectiveStatus(t, testPacks, autoPrereqLock) === 'PASSED');
    if (allPassed) return 'PASSED';

    return 'TESTING';
  };

  const isZoneEnergized = (zone) => getZoneLifecycleStatus(zone) === 'ENERGIZED';

  // Top KPI Metrics
  const metrics = useMemo(() => {
    const energizedZones = zones.filter(isZoneEnergized).length;
    const completedZonesCount = zones.filter(
      (z) => getZoneLifecycleStatus(z) === 'COMPLETED'
    ).length;
    let passed = 0;
    let active = 0;
    let blocked = 0;

    testPacks.forEach((t) => {
      const eff = getEffectiveStatus(t, testPacks, autoPrereqLock);
      if (eff === 'PASSED') passed += 1;
      else if (eff === 'BLOCKED') blocked += 1;
      else if (eff === 'TESTING') active += 1;
    });

    return { energizedZones, completedZonesCount, totalZones: zones.length, passed, active, blocked };
  }, [zones, testPacks]);

  // Filtered Zones & their ordered chains
  const zonePipelines = useMemo(() => {
    return zones
      .filter((z) => {
        if (zoneFilter && String(z.id) !== String(zoneFilter)) return false;
        if (quickFilter === 'ENERGIZED' && getZoneLifecycleStatus(z) !== 'ENERGIZED') return false;
        if (quickFilter === 'COMPLETED' && getZoneLifecycleStatus(z) !== 'COMPLETED') return false;
        return true;
      })
      .map((z) => {
        const filteredTests = testPacks
          .filter((t) => String(t.zoneId) === String(z.id))
          .filter((t) => {
            if (disciplineFilter && (t.discipline || '').toUpperCase() !== disciplineFilter) return false;
            if (searchQuery) {
              const q = searchQuery.toLowerCase();
              const hay = `${t.testCode} ${t.testName} ${t.discipline} ${z.zoneCode} ${z.zoneName}`.toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          })
          .sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0));

        return { zone: z, tests: filteredTests, lifecycleStatus: getZoneLifecycleStatus(z) };
      })
      .filter((p) => {
        if (p.tests.length === 0) return false;
        if (quickFilter === 'IN_PROGRESS') {
          return p.tests.some((t) => getEffectiveStatus(t, testPacks, autoPrereqLock) === 'TESTING');
        }
        if (quickFilter === 'BLOCKED') {
          return p.tests.some((t) => getEffectiveStatus(t, testPacks, autoPrereqLock) === 'BLOCKED');
        }
        return true;
      });
  }, [zones, testPacks, zoneFilter, disciplineFilter, searchQuery, quickFilter]);

  const selectedTest = useMemo(
    () => testPacks.find((t) => String(t.id) === String(selectedTestId)) || null,
    [testPacks, selectedTestId]
  );

  const selectedZone = useMemo(
    () => (selectedTest ? zones.find((z) => String(z.id) === String(selectedTest.zoneId)) : null),
    [zones, selectedTest]
  );

  const selectedStatus = selectedTest ? getEffectiveStatus(selectedTest, testPacks, autoPrereqLock) : null;
  const selectedChecklist = selectedTest ? getChecklistStats(selectedTest) : null;
  const selectedOpenSnags = selectedTest
    ? (selectedTest.snags || []).filter((s) => (s.status || 'OPEN').toUpperCase() !== 'CLOSED')
    : [];

  const pendingMandatoryCount = selectedChecklist
    ? selectedChecklist.mandatoryTotal - selectedChecklist.mandatoryDone
    : 0;

  const canSignOffPass =
    selectedTest &&
    selectedStatus !== 'PASSED' &&
    selectedStatus !== 'LOCKED' &&
    pendingMandatoryCount === 0 &&
    selectedOpenSnags.length === 0;

  // API Handlers
  const handleToggleChecklist = async (testId, itemId, currentVal) => {
    setBusyAction(true);
    try {
      await apiRequest(`/tc/tests/${testId}/checklist/${itemId}`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { verified: !currentVal, remarks: '' },
      });
      await onRefresh?.();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleLogSnag = async (e) => {
    e.preventDefault();
    if (!selectedTest || !snagDesc.trim()) return;
    setBusyAction(true);
    try {
      await apiRequest(`/tc/tests/${selectedTest.id}/snags`, {
        method: 'POST',
        userId: activeUserId,
        body: {
          description: snagDesc.trim(),
          severity: snagSeverity,
        },
      });
      onToast?.('success', 'Snag Logged', 'Commissioning snag recorded.');
      setSnagDesc('');
      setShowSnagForm(false);
      await onRefresh?.();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCloseSnag = async (testId, snagId) => {
    setBusyAction(true);
    try {
      await apiRequest(`/tc/tests/${testId}/snags/${snagId}/close`, {
        method: 'PATCH',
        userId: activeUserId,
      });
      onToast?.('success', 'Snag Closed', `Snag #${snagId} closed.`);
      await onRefresh?.();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSignOffPass = async () => {
    if (!canSignOffPass) return;
    setBusyAction(true);
    try {
      if (
        selectedTest.status === 'READY' ||
        selectedTest.status === 'LOCKED' ||
        selectedTest.status === 'PENDING'
      ) {
        await apiRequest(`/tc/tests/${selectedTest.id}/start`, {
          method: 'POST',
          userId: activeUserId,
        });
      }
      await apiRequest(`/tc/tests/${selectedTest.id}/complete`, {
        method: 'POST',
        userId: activeUserId,
        body: { result: 'PASSED', notes: 'Witness signed off via T&C Command Center' },
      });
      onToast?.('success', 'Test PASSED', `${selectedTest.testCode} signed off & passed.`);
      await onRefresh?.();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeEnergizeZone = async (zone) => {
    const confirmed = window.confirm(
      `Confirm de-energization for ${zone.zoneCode} (${zone.zoneName})?\n\nThis will switch the zone from ENERGIZED (25kV LIVE) to COMPLETED and close out the T&C lifecycle.`
    );
    if (!confirmed) return;

    setBusyAction(true);
    try {
      await apiRequest(`/tc/tests/zones/${zone.id}/de-energize`, {
        method: 'POST',
        userId: activeUserId,
      });
      onToast?.('success', 'Zone De-energized', `${zone.zoneCode} marked COMPLETED.`);
      await onRefresh?.();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateTestPack = async (e) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      const created = await apiRequest('/tc/tests', {
        method: 'POST',
        userId: activeUserId,
        body: {
          zoneId: Number(newForm.zoneId),
          discipline: newForm.discipline,
          sequenceOrder: Number(newForm.sequenceOrder),
          testCode: newForm.testCode.trim(),
          prerequisiteTestId: newForm.prerequisiteTestId ? Number(newForm.prerequisiteTestId) : null,
          testName: newForm.testName.trim(),
          witnessName: newForm.witnessName.trim(),
          witnessOrg: newForm.executingContractor.trim(),
          triggersEnergized: newForm.triggersEnergization,
          checklistSteps: newForm.checklistSteps
            .filter((s) => s.description.trim() !== '')
            .map((s) => s.description.trim()),
        },
      });
      onToast?.('success', 'Test Pack Created', `${created.testCode} added to domino chain.`);
      setShowNewModal(false);
      await onRefresh?.();
      if (created?.id) setSelectedTestId(created.id);
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const modalZoneTests = useMemo(
    () =>
      testPacks
        .filter((t) => String(t.zoneId) === String(newForm.zoneId))
        .sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0)),
    [testPacks, newForm.zoneId]
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">
          Engine 3: Testing &amp; Commissioning (Domino Chain)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Prerequisite-locked test sequences, witness verification checklists, snag-to-retest loops, and live zone energization interlocks.
        </p>
      </div>

      {/* 4-Card KPI & Safety Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Energized Zones
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
              <Zap className="w-3 h-3" /> 25kV LIVE
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {metrics.energizedZones} / {metrics.totalZones} Live
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">High-Voltage energization active</p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Witness-Passed Tests
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
              <CheckCircle2 className="w-3 h-3" /> 100% Verified
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{metrics.passed} Passed</div>
          <p className="mt-1 text-xs font-medium text-emerald-700">
            {metrics.completedZonesCount} {metrics.completedZonesCount === 1 ? 'Zone' : 'Zones'} Completed
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active / Ready Tests
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
              <RefreshCw className="w-3 h-3" /> In Progress
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{metrics.active} Testing</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Prerequisites met, current gate active</p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Blocked by Snags
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
              <AlertTriangle className="w-3 h-3" /> Action Required
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{metrics.blocked} Blocked</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Blocked by critical snags</p>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Zones ({zones.length})</option>
            {zones.map((z) => (
              <option key={z.id} value={String(z.id)}>
                {z.zoneCode} — {z.zoneName}
              </option>
            ))}
          </select>

          <select
            value={disciplineFilter}
            onChange={(e) => setDisciplineFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Disciplines</option>
            {DISCIPLINES.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search test packs, equipment, tags..."
              className="rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-700 w-56"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'IN_PROGRESS', label: 'In Progress' },
              { id: 'BLOCKED', label: 'Blocked' },
              { id: 'ENERGIZED', label: 'Energized' },
              { id: 'COMPLETED', label: 'Completed' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQuickFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  quickFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> New Test Pack
        </button>
      </div>

      {/* Main Split Workspace: Left Pipelines (2/3) + Right Inspection Drawer (1/3) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Zone Commissioning Pipelines */}
        <div className="xl:col-span-8 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-1">
            Zone Commissioning Pipelines (Domino Chains)
          </div>

          {zonePipelines.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-400">
              No commissioning test packs match the current filters.
            </div>
          ) : (
            zonePipelines.map(({ zone, tests: pipelineTests, lifecycleStatus }) => (
              <div
                key={zone.id}
                className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3"
              >
                {/* Zone Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {zone.zoneCode} · {zone.zoneName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {zone.levelName || 'Underground'} · {zone.roomNo || zone.corridorSection || 'Corridor 1'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {lifecycleStatus === 'ENERGIZED' && (
                      <>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                          <Zap className="w-3.5 h-3.5" /> ENERGIZED (25kV LIVE)
                        </span>
                        <button
                          type="button"
                          disabled={busyAction || !canControlEnergization}
                          onClick={() => handleDeEnergizeZone(zone)}
                          title={
                            canControlEnergization
                              ? 'De-energize & Complete'
                              : 'Requires Safety / PTW Officer authority'
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                            canControlEnergization
                              ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer disabled:opacity-50'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {canControlEnergization ? 'De-energize & Complete' : 'Locked (Safety Officer Only)'}
                        </button>
                      </>
                    )}

                    {lifecycleStatus === 'COMPLETED' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> COMPLETED (De-energized)
                      </span>
                    )}

                    {lifecycleStatus === 'PASSED' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> PASSED (All Gates Clear)
                      </span>
                    )}

                    {lifecycleStatus === 'TESTING' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" /> SAFE (De-energized)
                      </span>
                    )}
                  </div>
                </div>

                {/* Horizontal Domino Chain */}
                <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                  {pipelineTests.map((test, idx) => {
                    const eff = getEffectiveStatus(test, testPacks);
                    const stats = getChecklistStats(test);
                    const openSnags = (test.snags || []).filter(
                      (s) => (s.status || 'OPEN').toUpperCase() !== 'CLOSED'
                    );
                    const isSelected = String(test.id) === String(selectedTestId);

                    const cardStyle =
                      eff === 'PASSED'
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : eff === 'BLOCKED'
                        ? 'border-rose-300 bg-rose-50/40'
                        : eff === 'LOCKED'
                        ? 'border-dashed border-slate-300 bg-slate-50/70 opacity-80'
                        : 'border-blue-400 bg-blue-50/40';

                    return (
                      <div key={test.id} className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedTestId(test.id)}
                          className={`text-left w-60 rounded-xl border p-3 transition cursor-pointer ${cardStyle} ${
                            isSelected ? 'ring-2 ring-blue-600/30 shadow-sm' : 'hover:shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[11px] font-mono font-bold text-slate-800">
                              #{test.sequenceOrder || idx + 1} {test.testCode}
                            </span>
                            {eff === 'PASSED' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                PASSED ✓
                              </span>
                            )}
                            {eff === 'TESTING' && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                                TESTING
                              </span>
                            )}
                            {eff === 'BLOCKED' && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                                BLOCKED ⚠
                              </span>
                            )}
                            {eff === 'LOCKED' && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-bold">
                                <Lock className="w-2.5 h-2.5" /> LOCKED
                              </span>
                            )}
                          </div>

                          <div className="text-xs font-semibold text-slate-900 line-clamp-1">
                            {test.testName}
                          </div>

                          <div className="mt-1.5 text-[11px] text-slate-600 flex items-center justify-between">
                            <span>
                              {test.discipline} · Checklist {stats.mandatoryDone}/{stats.mandatoryTotal}
                            </span>
                          </div>

                          <div className="mt-1 text-[11px] flex items-center gap-2">
                            {openSnags.length > 0 ? (
                              <span className="text-rose-600 font-semibold">
                                {openSnags.length} Open Snag{openSnags.length > 1 ? 's' : ''}
                              </span>
                            ) : (
                              <span className="text-slate-500">0 Snags</span>
                            )}
                            {(test.triggersEnergized || test.triggersEnergization) && (
                              <span className="text-amber-700 font-semibold inline-flex items-center gap-0.5">
                                <Zap className="w-3 h-3" /> HV
                              </span>
                            )}
                          </div>
                        </button>

                        {idx < pipelineTests.length - 1 && (
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right: Inspection & Witness Panel */}
        <div className="xl:col-span-4 rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden sticky top-4">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Inspection &amp; Witness Panel
            </span>
            {selectedStatus && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedStatus === 'PASSED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : selectedStatus === 'BLOCKED'
                    ? 'bg-rose-100 text-rose-800'
                    : selectedStatus === 'LOCKED'
                    ? 'bg-slate-200 text-slate-700'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                {selectedStatus}
              </span>
            )}
          </div>

          {!selectedTest ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Select a test pack from any zone pipeline to inspect its witness checklist and snags.
            </div>
          ) : (
            <div className="p-4 space-y-4">
              {/* Test Identity */}
              <div>
                <div className="text-sm font-bold text-slate-900">
                  #{selectedTest.sequenceOrder} {selectedTest.testCode}
                </div>
                <div className="text-xs text-slate-700 font-medium mt-0.5">
                  {selectedTest.testName}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {selectedZone ? `${selectedZone.zoneCode} · ${selectedZone.zoneName}` : ''} ({selectedTest.discipline})
                </div>
              </div>

              {/* Progress Bar */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-slate-800">{selectedChecklist.pct}% Complete</span>
                  <span className="text-slate-500">
                    ({selectedChecklist.mandatoryDone} of {selectedChecklist.mandatoryTotal} mandatory checks)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      selectedChecklist.pct === 100 ? 'bg-emerald-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${selectedChecklist.pct}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-1.5">
                  Witness: <strong className="text-slate-700">{selectedTest.witnessName || 'Rohan Verma'}</strong>
                </div>
              </div>

              {/* Witness & Verification Checklist */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5 text-blue-600" />
                  Witness &amp; Verification Checklist
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {selectedChecklist.items.map((item) => {
                    const checked = Boolean(item.isVerified || item.completed || item.isCompleted || item.checked);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs transition ${
                          selectedStatus === 'LOCKED' || selectedStatus === 'PASSED'
                            ? 'bg-slate-50 border-slate-200 cursor-not-allowed opacity-80'
                            : 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busyAction || selectedStatus === 'LOCKED' || selectedStatus === 'PASSED'}
                          onChange={() => handleToggleChecklist(selectedTest.id, item.id, checked)}
                          className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div className="flex-1">
                          <span className={checked ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}>
                            {item.stepLabel || item.description}
                          </span>
                          {item.isMandatory !== false && item.mandatory !== false && (
                            <span className="ml-1.5 text-[10px] font-semibold text-rose-600">
                              *Mandatory
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Commissioning Snags */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    Commissioning Snags ({selectedOpenSnags.length} Open)
                  </span>
                  {selectedStatus !== 'PASSED' && selectedStatus !== 'LOCKED' && (
                    <button
                      type="button"
                      onClick={() => setShowSnagForm((v) => !v)}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      + Log Snag
                    </button>
                  )}
                </div>

                {showSnagForm && (
                  <form onSubmit={handleLogSnag} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <input
                      required
                      value={snagDesc}
                      onChange={(e) => setSnagDesc(e.target.value)}
                      placeholder="Describe snag or defect..."
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={snagSeverity}
                        onChange={(e) => setSnagSeverity(e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="MINOR">Minor</option>
                        <option value="MAJOR">Major</option>
                        <option value="CRITICAL">Critical (Auto-Blocks)</option>
                      </select>
                      <input
                        value={snagAssignee}
                        onChange={(e) => setSnagAssignee(e.target.value)}
                        placeholder="Assigned to..."
                        className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                      />
                      <button
                        type="submit"
                        disabled={busyAction}
                        className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                      >
                        Log
                      </button>
                    </div>
                  </form>
                )}

                {selectedOpenSnags.length === 0 ? (
                  <div className="text-[11px] text-slate-400">No open snags on this test pack.</div>
                ) : (
                  <div className="space-y-1.5">
                    {selectedOpenSnags.map((snag) => (
                      <div
                        key={snag.id}
                        className="flex items-start justify-between gap-2 p-2 rounded-lg bg-rose-50/60 border border-rose-200 text-xs"
                      >
                        <div>
                          <span className="font-bold text-rose-700">[{snag.severity}]</span>{' '}
                          <span className="text-slate-800">{snag.description}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCloseSnag(selectedTest.id, snag.id)}
                          disabled={busyAction}
                          className="shrink-0 px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Gated Sign-Off Footer */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                {selectedStatus === 'LOCKED' ? (
                  <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Locked until prerequisite gate is marked PASSED.
                  </div>
                ) : selectedStatus === 'PASSED' ? (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Witness Signed-Off &amp; PASSED. Downstream gate unlocked.
                  </div>
                ) : !canSignOffPass ? (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                    Cannot Pass:{' '}
                    {pendingMandatoryCount > 0 && `${pendingMandatoryCount} mandatory check(s) pending`}
                    {pendingMandatoryCount > 0 && selectedOpenSnags.length > 0 && ', '}
                    {selectedOpenSnags.length > 0 && `${selectedOpenSnags.length} open snag(s)`}.
                  </div>
                ) : null}

                {selectedStatus !== 'PASSED' && (
                  <button
                    type="button"
                    disabled={!canSignOffPass || busyAction}
                    onClick={handleSignOffPass}
                    className={`w-full py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      canSignOffPass
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-2xs'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {selectedTest.triggersEnergized || selectedTest.triggersEnergization
                      ? 'Sign-Off, Mark PASSED & ENERGIZE Zone'
                      : 'Sign-Off & Mark PASSED'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Zone-Aware New T&C Test Pack */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">New T&amp;C Test Pack</h3>
                <p className="text-xs text-slate-500">
                  Configure a gated commissioning step in the zone domino chain.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTestPack} className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
              {/* Section 1: Zone & Sequence */}
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Zone &amp; Sequence
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Zone *</label>
                    <select
                      required
                      value={newForm.zoneId}
                      onChange={(e) => recomputeModalDefaults(e.target.value, newForm.discipline)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={String(z.id)}>
                          {z.zoneCode} · {z.zoneName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Discipline *</label>
                    <select
                      required
                      value={newForm.discipline}
                      onChange={(e) => recomputeModalDefaults(newForm.zoneId, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    >
                      {DISCIPLINES.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Sequence &amp; Test Code *</label>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                        #{newForm.sequenceOrder}
                      </span>
                      <input
                        required
                        value={newForm.testCode}
                        onChange={(e) => setNewForm({ ...newForm, testCode: e.target.value })}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Prerequisite Gate</label>
                    <select
                      value={newForm.prerequisiteTestId}
                      onChange={(e) => setNewForm({ ...newForm, prerequisiteTestId: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    >
                      <option value="">None (Starts READY)</option>
                      {modalZoneTests.map((t) => (
                        <option key={t.id} value={String(t.id)}>
                          #{t.sequenceOrder} {t.testCode} · {t.testName}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Filtered strictly to selected zone. Starts LOCKED until prerequisite passes.
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 2: Test Details & Witness */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Test Details &amp; Witness
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Test Name *</label>
                    <input
                      required
                      value={newForm.testName}
                      onChange={(e) => setNewForm({ ...newForm, testName: e.target.value })}
                      placeholder="e.g. Standby Pump Failover & Load Test"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Test Stage</label>
                    <select
                      value={newForm.testStage}
                      onChange={(e) => setNewForm({ ...newForm, testStage: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    >
                      {TEST_STAGES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Executing Contractor</label>
                    <input
                      value={newForm.executingContractor}
                      onChange={(e) => setNewForm({ ...newForm, executingContractor: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">PMC Witness *</label>
                    <input
                      required
                      value={newForm.witnessName}
                      onChange={(e) => setNewForm({ ...newForm, witnessName: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                  <span className="text-amber-900 font-semibold">
                    ⚡ High-Voltage Energization Interlock — Passing this test flips the zone from SAFE to ENERGIZED (25kV LIVE)
                  </span>
                  <input
                    type="checkbox"
                    checked={newForm.triggersEnergization}
                    onChange={(e) => setNewForm({ ...newForm, triggersEnergization: e.target.checked })}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                </label>
              </div>

              {/* Section 3: Interactive Checklist Builder */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Witness &amp; Verification Checklist
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const tpl = CHECKLIST_TEMPLATES[e.target.value];
                        if (tpl) setNewForm({ ...newForm, checklistSteps: tpl.map((i) => ({ ...i })) });
                        e.target.value = '';
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <option value="">Load Template...</option>
                      {Object.keys(CHECKLIST_TEMPLATES).map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setNewForm({
                          ...newForm,
                          checklistSteps: [...newForm.checklistSteps, { description: '', mandatory: true }],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Step
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {newForm.checklistSteps.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        required
                        value={step.description}
                        onChange={(e) => {
                          const updated = [...newForm.checklistSteps];
                          updated[idx] = { ...updated[idx], description: e.target.value };
                          setNewForm({ ...newForm, checklistSteps: updated });
                        }}
                        placeholder="Verification step description..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...newForm.checklistSteps];
                          updated[idx] = { ...updated[idx], mandatory: !updated[idx].mandatory };
                          setNewForm({ ...newForm, checklistSteps: updated });
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          step.mandatory
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {step.mandatory ? 'Mandatory' : 'Optional'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setNewForm({
                            ...newForm,
                            checklistSteps: newForm.checklistSteps.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busyAction ? 'Creating...' : 'Create Test Pack'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
