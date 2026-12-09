-- ============================================================
-- V4: ENGINE 1 OVERHAUL (SITE LOCATION FIELDS, CHECKLIST, RECTIFY LOOP)
-- ============================================================

-- 1. Add Civil Access location identifiers to Shared Live Zone Spine
ALTER TABLE zones
    ADD COLUMN level_name VARCHAR(60) NOT NULL DEFAULT 'B2 - Concourse',
    ADD COLUMN room_no    VARCHAR(40) NOT NULL DEFAULT 'RM-001',
    ADD COLUMN grid_no    VARCHAR(40) NOT NULL DEFAULT 'G-01';

UPDATE zones SET level_name = 'B2 - Track Level', room_no = 'RM-B2-04', grid_no = 'G-12 / A-B' WHERE id = 1;
UPDATE zones SET level_name = 'B1 - Concourse',   room_no = 'RM-B1-11', grid_no = 'G-08 / C-D' WHERE id = 2;
UPDATE zones SET level_name = 'B2 - Shaft Level', room_no = 'RM-B2-19', grid_no = 'G-15 / E-F' WHERE id = 3;

-- 2. Extend zone_handovers for explicit block reasons & Reject/Rectify loop
ALTER TABLE zone_handovers
    ADD COLUMN block_reason        TEXT,
    ADD COLUMN rejection_reason    TEXT,
    ADD COLUMN rectification_notes TEXT,
    ADD COLUMN rejected_by         BIGINT REFERENCES users(id),
    ADD COLUMN updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 3. Physical Readiness Checklist (decouples Engine 1 gate lock from Engine 2 MoM)
CREATE TABLE handover_readiness_items (
    id           BIGSERIAL PRIMARY KEY,
    handover_id  BIGINT NOT NULL REFERENCES zone_handovers(id) ON DELETE CASCADE,
    item_label   VARCHAR(200) NOT NULL,
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_by BIGINT REFERENCES users(id),
    completed_at TIMESTAMPTZ,
    remarks      TEXT
);

-- Seed readiness checklists for the 3 demo handovers
-- Handover 1: 1 mandatory item incomplete -> explicitly BLOCKED by physical readiness (not MoM)
INSERT INTO handover_readiness_items (handover_id, item_label, is_mandatory, is_completed, remarks) VALUES
(1, 'Floor slab cured and waterproofing verified', TRUE,  TRUE,  'Verified by Civil QC'),
(1, 'Sump pit drainage & seepage clearance',       TRUE,  FALSE, 'Pending seepage seal at north wall'),
(1, 'Debris cleared & access doorway unobstructed',TRUE,  TRUE,  'Area swept and clear'),

-- Handover 2: All mandatory items complete -> READY for clean approval
(2, 'Cable trays & earthing grid continuity checked', TRUE, TRUE, 'Passed continuity check'),
(2, 'Wall cutouts & sleeves fire-stopped',            TRUE, TRUE, 'Hilti firestop applied'),
(2, 'Room lighting & temporary power isolated',       TRUE, TRUE, 'Verified'),

-- Handover 3: Overdue by 5 days, all mandatory checks done -> tests delay attribution on approval
(3, 'Shaft concrete lining cured & plumb checked',    TRUE, TRUE, 'Survey cleared'),
(3, 'Safety railings & fall protection installed',    TRUE, TRUE, 'HSE signed off');

UPDATE zone_handovers
SET block_reason = 'Mandatory readiness item pending: Sump pit drainage & seepage clearance'
WHERE id = 1;

-- 4. Update E1_AUTO_GATE_LOCK description to reflect Engine 1 decoupling from Engine 2
UPDATE automation_toggles
SET description = 'Automatically block room handovers when mandatory physical readiness checklist items are incomplete'
WHERE toggle_key = 'E1_AUTO_GATE_LOCK';
