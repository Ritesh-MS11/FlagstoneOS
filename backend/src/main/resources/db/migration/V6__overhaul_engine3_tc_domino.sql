-- ============================================================
-- V6: ENGINE 3 OVERHAUL (WITNESS CHECKLIST, SNAG-TO-RETEST, DECOUPLE E2)
-- ============================================================

-- 1. Extend tc_test_packs with discipline, sequence, witness & retest tracking
ALTER TABLE tc_test_packs
    ADD COLUMN discipline     VARCHAR(40)  NOT NULL DEFAULT 'SYSTEMS',
    ADD COLUMN sequence_order INTEGER      NOT NULL DEFAULT 1,
    ADD COLUMN witness_name   VARCHAR(120),
    ADD COLUMN witness_org    VARCHAR(120),
    ADD COLUMN test_notes     TEXT,
    ADD COLUMN retest_count   INTEGER      NOT NULL DEFAULT 0,
    ADD COLUMN updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW();

UPDATE tc_test_packs
SET discipline = 'MEP', sequence_order = 1, witness_name = 'Rohan Verma', witness_org = 'Metro PMC Supervision'
WHERE id = 1;

UPDATE tc_test_packs
SET discipline = 'SYSTEMS', sequence_order = 2, witness_name = 'Kavita Rao', witness_org = 'Metro Project Lead'
WHERE id = 2;

UPDATE tc_test_packs
SET discipline = 'TVS', sequence_order = 1, witness_name = 'Rohan Verma', witness_org = 'Metro PMC Supervision'
WHERE id = 3;

-- 2. Witness & Test Verification Checklist table
CREATE TABLE tc_verification_items (
    id           BIGSERIAL PRIMARY KEY,
    test_pack_id BIGINT NOT NULL REFERENCES tc_test_packs(id) ON DELETE CASCADE,
    step_label   VARCHAR(200) NOT NULL,
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified  BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by  BIGINT REFERENCES users(id),
    verified_at  TIMESTAMPTZ,
    remarks      TEXT
);

-- Seed verification checklist items for the 3 demo tests
INSERT INTO tc_verification_items (test_pack_id, step_label, is_mandatory, is_verified, remarks) VALUES
(1, 'Calibration certificate of 5kV Megger verified',           TRUE, TRUE,  'Valid until Dec 2026'),
(1, 'LOTO isolation confirmed on upstream feeder',              TRUE, TRUE,  'Padlock #LOTO-14 verified'),
(1, 'Phase-to-earth & phase-to-phase IR readings >= 100 MOhm',  TRUE, FALSE, 'Pending live test execution'),

(2, 'Prerequisite IR test (TC-Z04-INS-01) signed off',          TRUE, FALSE, 'Locked until prerequisite passes'),
(2, 'Substation room cleared of all non-essential personnel',   TRUE, FALSE, 'Verify with Control-Room PTW board'),
(2, '25kV busbar energization witness sign-off',                TRUE, FALSE, 'Requires Tier 3+ witness'),

(3, 'Smoke damper actuator stroke test (0-90 deg) verified',    TRUE, TRUE,  'Checked locally'),
(3, 'Fire alarm panel trip signal interlock confirmed',         TRUE, FALSE, 'Pending BMS/FACP witness');

-- 3. Extend tc_snags for the Snag-to-Retest rectification loop
ALTER TABLE tc_snags
    ADD COLUMN rectification_notes TEXT,
    ADD COLUMN rectified_by        BIGINT REFERENCES users(id),
    ADD COLUMN rectified_at        TIMESTAMPTZ,
    ADD COLUMN closed_by           BIGINT REFERENCES users(id),
    ADD COLUMN closed_at           TIMESTAMPTZ;

-- 4. Update E3_AUTO_SNAG_ESCALATION description to reflect Engine 3 decoupling from Engine 2
UPDATE automation_toggles
SET description = 'Automatically fail and lock a test pack for retest when a CRITICAL snag is logged'
WHERE toggle_key = 'E3_AUTO_SNAG_ESCALATION';
