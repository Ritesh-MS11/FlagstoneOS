-- ============================================================
-- V5: ENGINE 2 OVERHAUL (13-COLUMN LIVE MoM SCHEMA & METADATA)
-- ============================================================

-- 1. Extend meetings with formal header metadata for exports & calendar view
ALTER TABLE meetings
    ADD COLUMN meeting_type      VARCHAR(40)  NOT NULL DEFAULT 'WEEKLY_PROGRESS',
    ADD COLUMN location          VARCHAR(120) NOT NULL DEFAULT 'Site Control Room',
    ADD COLUMN chairperson       VARCHAR(120) NOT NULL DEFAULT 'Project Lead',
    ADD COLUMN attendees_summary TEXT;

-- 2. Extend action_items to support the full 13-column MoM register
ALTER TABLE action_items
    ADD COLUMN agenda_ref        VARCHAR(40)  NOT NULL DEFAULT '1.1',
    ADD COLUMN discipline        VARCHAR(40)  NOT NULL DEFAULT 'GENERAL',
    ADD COLUMN location_ref      VARCHAR(120),
    ADD COLUMN responsible_org   VARCHAR(120) NOT NULL DEFAULT 'PMC Supervision',
    ADD COLUMN action_owner_name VARCHAR(120),
    ADD COLUMN raised_date       DATE         NOT NULL DEFAULT CURRENT_DATE,
    ADD COLUMN priority          VARCHAR(20)  NOT NULL DEFAULT 'MEDIUM';

-- 3. Backfill existing demo meeting & action item
UPDATE meetings
SET meeting_type      = 'WEEKLY_PROGRESS',
    location          = 'Corridor 1 Site Office - Conf Room A',
    chairperson       = 'Kavita Rao (Project Lead)',
    attendees_summary = 'Civil, MEP, TVS/VAC, PMC Supervision'
WHERE id = 1;

UPDATE action_items
SET agenda_ref        = '2.1',
    discipline        = 'CIVIL',
    location_ref      = 'B2 - Track Level / RM-B2-04',
    responsible_org   = 'Apex Civil Infra',
    action_owner_name = 'Arjun Mehta',
    raised_date       = CURRENT_DATE - INTERVAL '10 days',
    priority          = 'HIGH'
WHERE id = 1;

-- 4. Seed a live DRAFT meeting (#2) with realistic 13-column rows (including a chronic aging alert)
INSERT INTO meetings (id, meeting_code, title, meeting_date, status, meeting_type, location, chairperson, attendees_summary, created_by)
VALUES (
    2,
    'WPM-2026-49',
    'Corridor 1 Weekly Interface & Progress Meeting #49',
    CURRENT_DATE,
    'DRAFT',
    'INTERFACE',
    'Station Control Room - Level B1',
    'Kavita Rao (Project Lead)',
    'Apex Civil Infra, VoltFlow MEP, Metro PMC Supervision',
    3
) ON CONFLICT DO NOTHING;

SELECT setval('meetings_id_seq', (SELECT MAX(id) FROM meetings));

INSERT INTO action_items (
    id, persistent_code, origin_meeting_id, current_meeting_id, zone_id,
    agenda_ref, discipline, location_ref, title, description,
    responsible_org, owner_user_id, action_owner_name,
    raised_date, due_date, priority, carry_count, is_gate_blocker, status, proof_notes
) VALUES
(
    2, 'ACT-Z04-020', 1, 2, 2,
    '3.1', 'MEP', 'B1 - Concourse / RM-B1-11',
    'Submit revised cable tray clash drawings for Traction Substation',
    'Resolve clearance conflict between HVAC ducting and LV cable tray along Grid G-08 before earthing sign-off.',
    'VoltFlow MEP', 2, 'Priya Nair',
    CURRENT_DATE - INTERVAL '21 days', CURRENT_DATE - INTERVAL '4 days', 'CRITICAL', 3, FALSE, 'OPEN',
    'Carried forward 3 meetings; revised shop drawing pending BIM check'
),
(
    3, 'ACT-Z05-001', 2, 2, 3,
    '3.2', 'TVS', 'B2 - Shaft Level / RM-B2-19',
    'Confirm damper actuator power feed termination schedule',
    'Coordinate with electrical package to finalize 415V feeder schedule for tunnel ventilation shaft dampers.',
    'VoltFlow MEP', 2, 'Priya Nair',
    CURRENT_DATE, CURRENT_DATE + INTERVAL '5 days', 'HIGH', 0, FALSE, 'IN_PROGRESS',
    'Draft feeder schedule circulated for review'
),
(
    4, 'ACT-GEN-001', 2, 2, NULL,
    '4.1', 'HSE', 'Corridor 1 - All Levels',
    'Update underground emergency egress signage prior to night shifts',
    'Install illuminated directional markers at Staircase B2-North and verify battery backup duration.',
    'Metro PMC Supervision', 3, 'Rohan Verma',
    CURRENT_DATE, CURRENT_DATE + INTERVAL '3 days', 'MEDIUM', 0, FALSE, 'OPEN',
    NULL
) ON CONFLICT DO NOTHING;

SELECT setval('action_items_id_seq', (SELECT MAX(id) FROM action_items));
