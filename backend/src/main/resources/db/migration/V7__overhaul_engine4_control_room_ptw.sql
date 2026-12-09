-- ============================================================
-- V7: ENGINE 4 OVERHAUL (CONTROL-ROOM PTW, CONFLICT MATRIX, CHECKLIST, EMERGENCY REVOKE)
-- ============================================================

-- 1. Extend work_permits for Control-Room Key Desk operation
ALTER TABLE work_permits
    ADD COLUMN access_mode          VARCHAR(30)  NOT NULL DEFAULT 'CONTROL_ROOM_LOG', -- CONTROL_ROOM_LOG, FORMAL_REQUEST
    ADD COLUMN external_permit_ref  VARCHAR(80),
    ADD COLUMN work_category        VARCHAR(40)  NOT NULL DEFAULT 'GENERAL_ACCESS',   -- ELECTRICAL, HOT_WORK, CONFINED_SPACE, WORKING_AT_HEIGHT, GENERAL_ACCESS, ISOLATION_LOTO
    ADD COLUMN crew_lead_name       VARCHAR(120),
    ADD COLUMN safety_training_id   VARCHAR(60),
    ADD COLUMN crew_count           INTEGER      NOT NULL DEFAULT 1,
    ADD COLUMN activated_at         TIMESTAMPTZ,
    ADD COLUMN closed_at            TIMESTAMPTZ,
    ADD COLUMN revoked_at           TIMESTAMPTZ,
    ADD COLUMN revoked_by           BIGINT REFERENCES users(id),
    ADD COLUMN revoke_reason        TEXT,
    ADD COLUMN updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW();

-- Backfill existing demo permit #1
UPDATE work_permits
SET access_mode         = 'CONTROL_ROOM_LOG',
    external_permit_ref = 'EXT-PTW-2026-0814',
    work_category       = 'ELECTRICAL',
    crew_lead_name      = 'Priya Nair',
    safety_training_id  = 'HSE-IND-4092',
    crew_count          = 4
WHERE id = 1;

-- Seed a second ACTIVE permit in Z05-VENT-01 so live shift timers & Emergency Revoke can be tested immediately
INSERT INTO work_permits (
    id, permit_code, zone_id, contractor_org, work_summary,
    window_start, window_end, requires_power_isolation, status,
    requested_by, approved_by, access_mode, external_permit_ref,
    work_category, crew_lead_name, safety_training_id, crew_count, activated_at
) VALUES (
    2, 'PTW-Z05-001', 3, 'Apex Civil Infra', 'Shaft damper frame welding and anchor bolt inspection',
    NOW() - INTERVAL '1 hour', NOW() + INTERVAL '3 hours', FALSE, 'ACTIVE',
    1, 3, 'CONTROL_ROOM_LOG', 'EXT-PTW-2026-0819',
    'HOT_WORK', 'Arjun Mehta', 'HSE-IND-3118', 3, NOW() - INTERVAL '45 minutes'
) ON CONFLICT DO NOTHING;

SELECT setval('work_permits_id_seq', (SELECT MAX(id) FROM work_permits));

-- 2. Flexible Pre-Entry Verification Checklist
CREATE TABLE ptw_checklist_items (
    id           BIGSERIAL PRIMARY KEY,
    permit_id    BIGINT NOT NULL REFERENCES work_permits(id) ON DELETE CASCADE,
    check_label  VARCHAR(200) NOT NULL,
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified  BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by  BIGINT REFERENCES users(id),
    verified_at  TIMESTAMPTZ,
    remarks      TEXT
);

-- Seed pre-entry checklists for demo permits #1 and #2
INSERT INTO ptw_checklist_items (permit_id, check_label, is_mandatory, is_verified, remarks) VALUES
(1, 'External signed PTW reference verified at key desk',       TRUE, TRUE,  'EXT-PTW-2026-0814 checked'),
(1, 'Crew Safety Training ID & PPE compliance verified',       TRUE, TRUE,  'HSE-IND-4092 active'),
(1, 'Zero-voltage / LOTO isolation confirmed prior to entry',  TRUE, FALSE, 'Pending electrical supervisor sign-off'),

(2, 'External signed PTW reference verified at key desk',       TRUE, TRUE,  'EXT-PTW-2026-0819 checked'),
(2, 'Fire extinguisher & spark containment blanket on site',    TRUE, TRUE,  'Verified by HSE watcher'),
(2, 'Gas detector & ventilation airflow check cleared',         TRUE, TRUE,  'O2 20.9%, LEL 0%');
