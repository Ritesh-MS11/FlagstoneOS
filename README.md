# FlagstoneOS — Active Interlock Command Center

**FlagstoneOS** is an enterprise active interlock layer and PMIS companion engineered for multi-contractor metro, rail, and infrastructure megaprojects. Instead of letting Room Handovers, Weekly Meetings, Testing & Commissioning, and Work Permits live in disconnected spreadsheets, FlagstoneOS links all four operational engines through a **Shared Live Zone Spine** with toggleable automation and an immutable governance audit trail.

---

## Core Architecture

At the center of FlagstoneOS is the **Shared Zone Spine (`zones`)**, which maintains real-time custody, handover status (`READY`, `BLOCKED`, `HANDED_OVER`), and live electrical/safety hazard state (`SAFE`, `ENERGIZED`, `LOCKED_OUT`) for every physical room and corridor.

```
                   ┌──────────────────────────────────────────┐
                   │          SHARED LIVE ZONE SPINE          │
                   │  zones (handoverStatus | hazardState)    │
                   └─────┬──────────┬──────────┬──────────┬───┘
                         │          │          │          │
        ┌────────────────┘          │          │          └────────────────┐
        ▼                           ▼          ▼                           ▼
┌───────────────┐          ┌────────────────┐ ┌────────────────┐   ┌───────────────┐
│   ENGINE 1    │◄─────────│    ENGINE 2    │◄┤    ENGINE 3    ├──►│   ENGINE 4    │
│ Room Handover │  Gate    │    Live MoM    │ │ T&C Domino     │   │ Work Permits  │
│   Passport    │  Blocks  │ Persistent IDs │ │ Snag Escalation│   │    (PTW)      │
└───────────────┘          └────────────────┘ └────────────────┘   └───────────────┘
        │                           │          │                           │
        └───────────────────────────┴────┬─────┴───────────────────────────┘
                                         ▼
              ┌─────────────────────────────────────────────────────┐
              │  GOVERNANCE LAYER: 5-Tier RBAC | Live Toggles |     │
              │          Immutable Governance Audit Trail           │
              └─────────────────────────────────────────────────────┘
```

### The 4 Interlocked Engines

1. **Engine 1 — Room & Zone Handovers (Digital Passport)**
   * Tracks discipline-to-discipline custody transfers (e.g., Civil → MEP) and delay attribution.
   * Automatically blocks handover approval (`409 Conflict`) when open Engine 2 gate-blocker action items exist for that zone (`E1_AUTO_GATE_LOCK`).
   * Supports Tier 4+ **Manual Gate Overrides** with mandatory justification and optional delay waiver (`WAIVED_BY_LEAD`).

2. **Engine 2 — Live Minutes of Meeting (MoM) & Persistent Action IDs**
   * Assigns permanent, immutable tracking codes (`ACT-Z04-001`) to every action item.
   * Automatically carries open items forward into new meetings with incremented `carryCount` (`E2_AUTO_CARRY_FORWARD`).
   * Features a **5-minute Lock Grace Window** (`DRAFT` → `GRACE_WINDOW` → `LOCKED`) with live abort and immediate finalize controls (`E2_LOCK_GRACE_WINDOW`).
   * Post-lock corrigenda are handled via Tier 4+ **Void** operations rather than destructive deletes.

3. **Engine 3 — Testing & Commissioning (T&C Domino Chain)**
   * Enforces prerequisite test chains (`LOCKED` → `READY` → `IN_PROGRESS` → `PASSED`/`FAILED`) controlled by `E3_AUTO_PREREQ_LOCK`.
   * Starting a high-voltage test (`triggers_energized = TRUE`) automatically flips the zone's live `hazardState` to `ENERGIZED`; completing the last active energizing test resets it to `SAFE`.
   * Logging a `CRITICAL` snag (`E3_AUTO_SNAG_ESCALATION`) automatically escalates into a tracked, gate-blocking Engine 2 Action Item (auto-creating a `DRAFT` escalation meeting if the latest meeting is locked) and blocks Engine 1 handover.

4. **Engine 4 — Corridor Access & Work Permits (PTW)**
   * Spatial-temporal permit lifecycle (`REQUESTED`, `CONFLICT_BLOCKED`, `APPROVED`, `ACTIVE`, `CLOSED`).
   * Automatically blocks approval or activation (`409 Conflict`, persisted without transaction rollback) if the zone is `ENERGIZED`/`LOCKED_OUT` or overlaps an existing active/approved permit window (`E4_AUTO_HAZARD_CONFLICT`).
   * Allows Tier 4+ **Audited Conflict Overrides** when safety mitigations are verified.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 4.2.0, Spring Data JPA, Maven |
| **Database** | PostgreSQL 17, Flyway Migrations (`V1` schema + `V2`/`V3` demo seeds) |
| **Frontend** | React 19, Vite, Tailwind CSS v4, Lucide Icons |
| **Governance** | 5-Tier Authority RBAC (`X-User-Id`), Live Feature Toggles, Immutable Audit Ledger |

---

## Quick Start (Local Development)

### Prerequisites
* **Java 21** & **Maven 3.9+**
* **PostgreSQL 17** running locally with a database named `flagstoneos`
* **Node.js 20+** & **npm**

### 1. Start the Backend (`http://localhost:8080`)
Configure your PostgreSQL credentials in `backend/src/main/resources/application.yml` (or via environment variables), then run:

```bash
cd backend
mvn spring-boot:run
```
Flyway will automatically apply `V1` (core schema), `V2` (zones, users, Engine 1/2 demo data), and `V3` (Engine 3/4 demo data) on startup.

### 2. Start the Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser to launch the **FlagstoneOS Command Center**.

---

## 5-Step Live Interlock Demo

1. **Domino Lock & Live Energization:** Select **Tier 3 (Rohan Verma)** in the Top Bar. Open **Engine 3 (T&C Domino)** and try starting `TC-Z04-HV-02` → blocked with `409 Conflict`. Start and Pass prerequisite `TC-Z04-INS-01` → `TC-Z04-HV-02` unlocks to `READY`. Start `TC-Z04-HV-02` → watch `Z04-SUB-02` in the **Shared Live Zone Spine** pulse `ENERGIZED`.
2. **Automatic Hazard Conflict Block:** Switch to **Engine 4 (Work Permits)** and click **Approve** on `PTW-Z04-001` → automatically blocked (`CONFLICT_BLOCKED`) citing the live `ENERGIZED` zone.
3. **Tier 4+ Audited Override:** Switch the Top Bar persona to **Tier 4 (Kavita Rao)**, click **Override Conflict**, and submit a justification → permit transitions to `APPROVED` and logs `PERMIT_MANUAL_OVERRIDE`.
4. **Critical Snag Cascade (E3 → E2 → E1):** In **Engine 3**, log a `CRITICAL` snag on `TC-Z04-SMK-01` → `Z04-PUMP-01` flips to `BLOCKED` in the Zone Spine, and a permanent `ACT-...` gate-blocker appears in **Engine 2 (Live MoM)**.
5. **Toggleable Automation & Audit Trail:** Open **Governance & Audit** to flip any of the 6 live automation toggles ON/OFF and inspect the immutable, newest-first audit ledger.

---

## REST API Overview

| Engine / Module | Key Endpoints |
| :--- | :--- |
| **Zone Spine** | `GET /api/zones` |
| **Engine 1 (Handovers)** | `GET /api/handovers`, `POST /api/handovers/{id}/approve`, `POST /api/handovers/{id}/override` |
| **Engine 2 (Live MoM)** | `GET/POST /api/meetings`, `POST /api/meetings/{id}/lock\|abort-lock\|finalize-lock`, `GET/POST /api/meetings/{id}/actions`, `PATCH /api/actions/{id}/close\|void` |
| **Engine 3 (T&C)** | `GET /api/tc/tests`, `POST /api/tc/tests/{id}/start\|complete`, `GET/POST /api/tc/tests/{id}/snags` |
| **Engine 4 (PTW)** | `GET/POST /api/permits`, `POST /api/permits/{id}/approve\|override\|activate\|close` |
| **Governance** | `GET /api/toggles`, `PATCH /api/toggles/{key}`, `GET /api/audit` |
