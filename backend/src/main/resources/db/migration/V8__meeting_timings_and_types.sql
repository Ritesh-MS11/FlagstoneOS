-- ============================================================
-- V8: ADD START/END TIMINGS & STANDARDIZE 6 MEETING TYPES
-- ============================================================

ALTER TABLE meetings
    ADD COLUMN start_time TIME NOT NULL DEFAULT '09:00:00',
    ADD COLUMN end_time   TIME NOT NULL DEFAULT '10:00:00';

-- Standardize existing seeded meetings to the exact 6 types:
-- DAILY, WEEKLY, MONTHLY, QUARTERLY, ADHOC, CANCELLED
UPDATE meetings
SET meeting_type = 'WEEKLY',
    start_time   = '09:30:00',
    end_time     = '10:30:00'
WHERE id = 1;

UPDATE meetings
SET meeting_type = 'WEEKLY',
    start_time   = '11:00:00',
    end_time     = '12:30:00'
WHERE id = 2;
