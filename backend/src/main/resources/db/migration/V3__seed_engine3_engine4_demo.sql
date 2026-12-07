-- ============================================================
-- ENGINE 3: SEED T&C TEST PACKS (DOMINO CHAIN ON Z04-SUB-02)
-- ============================================================
-- Test 1: Insulation Resistance (READY, no prerequisite)
-- Test 2: High-Voltage Busbar Energization (LOCKED behind Test 1, triggers_energized = TRUE)
-- Test 3: Pump Room Smoke Extraction (READY on Z04-PUMP-01)
INSERT INTO tc_test_packs (id, test_code, zone_id, test_name, prerequisite_test_id, triggers_energized, status) VALUES
(1, 'TC-Z04-INS-01', 2, 'Traction Substation Insulation Resistance Test', NULL, FALSE, 'READY'),
(2, 'TC-Z04-HV-02',  2, '25kV Busbar High-Voltage Energization Test',     1,    TRUE,  'LOCKED'),
(3, 'TC-Z04-SMK-01', 1, 'Pump Room Smoke Extraction Interlock Test',     NULL, FALSE, 'READY');

SELECT setval('tc_test_packs_id_seq', (SELECT MAX(id) FROM tc_test_packs));

-- ============================================================
-- ENGINE 4: SEED SAMPLE WORK PERMIT (PTW)
-- ============================================================
INSERT INTO work_permits (id, permit_code, zone_id, contractor_org, work_summary, window_start, window_end, requires_power_isolation, status, requested_by) VALUES
(1, 'PTW-Z04-001', 2, 'VoltFlow MEP', 'Cable termination inside Traction Substation LV bay', NOW() + INTERVAL '1 hour', NOW() + INTERVAL '5 hours', TRUE, 'REQUESTED', 2);

SELECT setval('work_permits_id_seq', (SELECT MAX(id) FROM work_permits));
