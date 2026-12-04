-- ============================================================
-- 1. SEED USERS (TIERS 1 TO 5)
-- ============================================================
INSERT INTO users (id, full_name, email, password_hash, organization, authority_tier) VALUES
(1, 'Arjun Mehta',   'arjun.civil@flagstone.local',  '$2a$10$demo_hash_tier1', 'Apex Civil Infra',     1),
(2, 'Priya Nair',    'priya.mep@flagstone.local',    '$2a$10$demo_hash_tier2', 'VoltFlow MEP',         2),
(3, 'Rohan Verma',   'rohan.sup@flagstone.local',    '$2a$10$demo_hash_tier3', 'Metro PMC Supervision',3),
(4, 'Kavita Rao',    'kavita.lead@flagstone.local',  '$2a$10$demo_hash_tier4', 'Metro Project Lead',   4),
(5, 'Vikram Singh',  'vikram.exec@flagstone.local',  '$2a$10$demo_hash_tier5', 'Rail Authority Exec',  5);

SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- ============================================================
-- 2. SEED 3 CORRIDOR ZONES
-- ============================================================
INSERT INTO zones (id, zone_code, zone_name, corridor_section, current_custody_discipline, handover_status, hazard_state) VALUES
(1, 'Z04-PUMP-01', 'Zone 04 Underground Pump Room',  'Corridor 1 / Ch. 04+200', 'CIVIL', 'BLOCKED',     'SAFE'),
(2, 'Z04-SUB-02',  'Zone 04 Traction Substation',    'Corridor 1 / Ch. 04+450', 'MEP',   'READY',       'SAFE'),
(3, 'Z05-VENT-01', 'Zone 05 Tunnel Ventilation Shaft','Corridor 1 / Ch. 05+100', 'CIVIL', 'IN_PROGRESS', 'SAFE');

SELECT setval('zones_id_seq', (SELECT MAX(id) FROM zones));

-- ============================================================
-- 3. SEED 3 HANDOVER PASSPORTS (ENGINE 1)
-- ============================================================
-- Handover 1: Blocked by Engine 2 MoM gate-blocker ACT-Z04-019
-- Handover 2: On-time MEP -> SYSTEMS ready for clean approval
-- Handover 3: Overdue by 5 days to verify auto delay attribution
INSERT INTO zone_handovers (id, zone_id, from_discipline, to_discipline, target_handover_date, status, proof_notes, requested_by) VALUES
(1, 1, 'CIVIL', 'MEP',     CURRENT_DATE + INTERVAL '2 days', 'REQUESTED', 'Floor slab cured; awaiting drainage clearance', 1),
(2, 2, 'MEP',   'SYSTEMS', CURRENT_DATE + INTERVAL '3 days', 'REQUESTED', 'Cable trays and earthing grid completed',        2),
(3, 3, 'CIVIL', 'MEP',     CURRENT_DATE - INTERVAL '5 days', 'REQUESTED', 'Shaft concrete lining completed after rain',     1);

SELECT setval('zone_handovers_id_seq', (SELECT MAX(id) FROM zone_handovers));

-- ============================================================
-- 4. SEED 1 MEETING & 1 GATE-BLOCKER ACTION ITEM (ENGINE 2)
-- ============================================================
INSERT INTO meetings (id, meeting_code, title, meeting_date, status, created_by) VALUES
(1, 'WPM-2026-48', 'Corridor 1 Weekly Progress Meeting #48', CURRENT_DATE - INTERVAL '3 days', 'LOCKED', 4);

SELECT setval('meetings_id_seq', (SELECT MAX(id) FROM meetings));

INSERT INTO action_items (id, persistent_code, origin_meeting_id, current_meeting_id, zone_id, title, description, owner_user_id, due_date, carry_count, is_gate_blocker, status) VALUES
(1, 'ACT-Z04-019', 1, 1, 1, 'Seal seepage at Pump Room North Wall', 'Water ingress detected near sump pit; blocks MEP electrical panel installation.', 1, CURRENT_DATE + INTERVAL '1 day', 1, TRUE, 'OPEN');

SELECT setval('action_items_id_seq', (SELECT MAX(id) FROM action_items));
