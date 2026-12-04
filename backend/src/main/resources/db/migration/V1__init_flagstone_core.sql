-- ============================================================
-- 1. CORE GOVERNANCE: USERS, AUTHORITY TIERS & TOGGLES
-- ============================================================
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(120) NOT NULL,
    email           VARCHAR(160) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    organization    VARCHAR(120) NOT NULL,
    authority_tier  SMALLINT NOT NULL CHECK (authority_tier BETWEEN 1 AND 5),
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE automation_toggles (
    toggle_key      VARCHAR(80) PRIMARY KEY,
    engine_name     VARCHAR(40) NOT NULL,
    is_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
    description     TEXT NOT NULL,
    updated_by      BIGINT REFERENCES users(id),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 2. SHARED SPINE: LIVE ZONE STATUS (LINKS ALL 4 ENGINES)
-- ============================================================
CREATE TABLE zones (
    id                          BIGSERIAL PRIMARY KEY,
    zone_code                   VARCHAR(40) NOT NULL UNIQUE, -- e.g., Z04-PUMP-01
    zone_name                   VARCHAR(160) NOT NULL,
    corridor_section            VARCHAR(100) NOT NULL,       -- e.g., Corridor 1 / Ch. 04+200
    current_custody_discipline  VARCHAR(30) NOT NULL DEFAULT 'CIVIL', -- CIVIL, MEP, SYSTEMS, COMPLETED
    handover_status             VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS', -- IN_PROGRESS, READY, BLOCKED, APPROVED
    hazard_state                VARCHAR(30) NOT NULL DEFAULT 'SAFE', -- SAFE, ENERGIZED, CONFINED_SPACE, LOCKED_OUT
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 3. ENGINE 1: ROOM & ZONE HANDOVERS (DIGITAL PASSPORT)
-- ============================================================
CREATE TABLE zone_handovers (
    id                      BIGSERIAL PRIMARY KEY,
    zone_id                 BIGINT NOT NULL REFERENCES zones(id),
    from_discipline         VARCHAR(30) NOT NULL,
    to_discipline           VARCHAR(30) NOT NULL,
    target_handover_date    DATE NOT NULL,
    actual_handover_date    DATE,
    delay_days              INTEGER NOT NULL DEFAULT 0,
    delay_attributed_to     VARCHAR(60), -- e.g., CIVIL, MEP, WEATHER_WAIVED
    status                  VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS', -- IN_PROGRESS, REQUESTED, APPROVED, OVERRIDDEN
    proof_notes             TEXT,
    requested_by            BIGINT REFERENCES users(id),
    approved_by             BIGINT REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 4. ENGINE 2: LIVE MEETING MINUTES (MoM) & PERSISTENT IDs
-- ============================================================
CREATE TABLE meetings (
    id                  BIGSERIAL PRIMARY KEY,
    meeting_code        VARCHAR(40) NOT NULL UNIQUE, -- e.g., WPM-2026-04
    title               VARCHAR(200) NOT NULL,
    meeting_date        DATE NOT NULL,
    status              VARCHAR(30) NOT NULL DEFAULT 'DRAFT', -- DRAFT, GRACE_WINDOW, LOCKED
    grace_expires_at    TIMESTAMPTZ,
    locked_at           TIMESTAMPTZ,
    locked_by           BIGINT REFERENCES users(id),
    created_by          BIGINT REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE action_items (
    id                  BIGSERIAL PRIMARY KEY,
    persistent_code     VARCHAR(40) NOT NULL UNIQUE, -- Permanent ID, e.g., ACT-Z04-019
    origin_meeting_id   BIGINT NOT NULL REFERENCES meetings(id),
    current_meeting_id  BIGINT NOT NULL REFERENCES meetings(id),
    zone_id             BIGINT REFERENCES zones(id),
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    owner_user_id       BIGINT REFERENCES users(id),
    due_date            DATE NOT NULL,
    carry_count         INTEGER NOT NULL DEFAULT 0,
    is_gate_blocker     BOOLEAN NOT NULL DEFAULT FALSE, -- Auto-blocks Engine 1 handover if TRUE
    status              VARCHAR(30) NOT NULL DEFAULT 'OPEN', -- OPEN, PENDING_VERIFICATION, CLOSED, VOID
    proof_notes         TEXT,
    verified_by         BIGINT REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 5. ENGINE 3: TESTING & COMMISSIONING (DOMINO CHAIN)
-- ============================================================
CREATE TABLE tc_test_packs (
    id                      BIGSERIAL PRIMARY KEY,
    test_code               VARCHAR(40) NOT NULL UNIQUE, -- e.g., TC-Z04-SMK-01
    zone_id                 BIGINT NOT NULL REFERENCES zones(id),
    test_name               VARCHAR(200) NOT NULL,
    prerequisite_test_id    BIGINT REFERENCES tc_test_packs(id),
    triggers_energized      BOOLEAN NOT NULL DEFAULT FALSE, -- Auto-flags zone ENERGIZED for Engine 4
    status                  VARCHAR(30) NOT NULL DEFAULT 'LOCKED', -- LOCKED, READY, IN_PROGRESS, PASSED, FAILED
    verified_by             BIGINT REFERENCES users(id),
    executed_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tc_snags (
    id                      BIGSERIAL PRIMARY KEY,
    test_pack_id            BIGINT NOT NULL REFERENCES tc_test_packs(id),
    zone_id                 BIGINT NOT NULL REFERENCES zones(id),
    description             TEXT NOT NULL,
    severity                VARCHAR(20) NOT NULL DEFAULT 'MAJOR', -- MINOR, MAJOR, CRITICAL
    escalated_action_id     BIGINT REFERENCES action_items(id), -- Links directly to Engine 2
    status                  VARCHAR(30) NOT NULL DEFAULT 'OPEN', -- OPEN, RECTIFIED, CLOSED
    logged_by               BIGINT REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 6. ENGINE 4: CORRIDOR ACCESS & WORK PERMITS (PTW)
-- ============================================================
CREATE TABLE work_permits (
    id                          BIGSERIAL PRIMARY KEY,
    permit_code                 VARCHAR(40) NOT NULL UNIQUE, -- e.g., PTW-Z04-008
    zone_id                     BIGINT NOT NULL REFERENCES zones(id),
    contractor_org              VARCHAR(120) NOT NULL,
    work_summary                TEXT NOT NULL,
    window_start                TIMESTAMPTZ NOT NULL,
    window_end                  TIMESTAMPTZ NOT NULL,
    requires_power_isolation    BOOLEAN NOT NULL DEFAULT FALSE,
    status                      VARCHAR(30) NOT NULL DEFAULT 'REQUESTED', -- REQUESTED, CONFLICT_BLOCKED, APPROVED, ACTIVE, CLOSED
    conflict_reason             TEXT,
    requested_by                BIGINT REFERENCES users(id),
    approved_by                 BIGINT REFERENCES users(id),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (window_end > window_start)
);

-- ============================================================
-- 7. IMMUTABLE GOVERNANCE AUDIT LOG
-- ============================================================
CREATE TABLE governance_audit (
    id              BIGSERIAL PRIMARY KEY,
    actor_user_id   BIGINT REFERENCES users(id),
    actor_tier      SMALLINT NOT NULL,
    engine_name     VARCHAR(40) NOT NULL,
    entity_type     VARCHAR(60) NOT NULL,
    entity_id       BIGINT NOT NULL,
    action_type     VARCHAR(60) NOT NULL, -- e.g., MANUAL_OVERRIDE, MEETING_LOCK, HANDOVER_APPROVED
    justification   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default opt-in automation toggles (all ON by default)
INSERT INTO automation_toggles (toggle_key, engine_name, is_enabled, description) VALUES
('E1_AUTO_DELAY_ATTRIBUTION', 'ENGINE_1', TRUE, 'Automatically calculate and stamp handover delay days onto the outgoing discipline'),
('E1_AUTO_GATE_LOCK',         'ENGINE_1', TRUE, 'Automatically lock room handovers when a linked MoM gate-blocker is open'),
('E2_AUTO_CARRY_FORWARD',     'ENGINE_2', TRUE, 'Automatically pull unfinished action item IDs into the next meeting'),
('E2_LOCK_GRACE_WINDOW',      'ENGINE_2', TRUE, 'Apply a 5-minute abortable grace window before permanently locking a meeting'),
('E3_AUTO_PREREQ_LOCK',       'ENGINE_3', TRUE, 'Keep downstream commissioning tests locked until prerequisites pass'),
('E3_AUTO_SNAG_ESCALATION',   'ENGINE_3', TRUE, 'Auto-create a tracked MoM action item when a critical snag is logged'),
('E4_AUTO_HAZARD_CONFLICT',   'ENGINE_4', TRUE, 'Automatically block work permits in zones marked ENERGIZED or overlapping active windows');
