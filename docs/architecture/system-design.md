# PulseIQ — System Architecture Design Document v2.1

> **Status**: ✅ **FROZEN** — Approved for Implementation  
> **Author**: Principal Engineer / SaaS Architect  
> **Date**: 2026-06-23  
> **Revision**: v2.1 — Final pre-implementation refinements applied  
> **Scope**: Complete system design — architecture locked

---

## Table of Contents

1. [High-Level Architecture](#1-high-level-architecture)
2. [Low-Level Architecture](#2-low-level-architecture)
3. [Monorepo Structure](#3-monorepo-structure-turborepo)
4. [Database ER Design](#4-database-er-design)
5. [Prisma Schema Plan](#5-prisma-schema-plan)
6. [API Design](#6-api-design)
7. [SDK Design](#7-sdk-design)
8. [Event Ingestion Flow](#8-event-ingestion-flow)
9. [Analytics Service Design](#9-analytics-service-design)
10. [AI Layer Design](#10-ai-layer-design)
11. [Backend Layer Architecture](#11-backend-layer-architecture)
12. [Audit Log Architecture](#12-audit-log-architecture)
13. [Deployment Architecture](#13-deployment-architecture)
14. [Future Design Notes](#14-future-design-notes)
15. [Bottlenecks, Tradeoffs & Architectural Challenges](#15-bottlenecks-tradeoffs--architectural-challenges)
16. [MVP Roadmap & Execution Plan](#16-mvp-roadmap--execution-plan)
17. [Architecture Approval Summary](#17-architecture-approval-summary)

---

## 1. High-Level Architecture

```mermaid
graph TB
    subgraph Clients
        WEB["React SPA<br/>(Vite + TypeScript)"]
        SDK_JS["PulseIQ JS SDK<br/>(npm package)"]
        SDK_REST["REST API<br/>(Direct Integration)"]
    end

    subgraph Edge["Ingestion Layer"]
        INGEST["Event Ingest Endpoint<br/>POST /api/v1/events/ingest"]
        IDENTIFY["Identify Endpoint<br/>POST /api/v1/events/identify"]
    end

    subgraph API["Core API (Express + TypeScript)"]
        AUTH["Auth Module"]
        WS_MOD["Workspace Module"]
        PROJ_MOD["Project Module"]
        EVENT_MOD["Event Query Module"]
        ANALYTICS_MOD["Analytics Engine"]
        AUDIT_MOD["Audit Log Module"]
    end

    subgraph Data["Data Layer"]
        PG[("PostgreSQL<br/>(Single Source of Truth)")]
    end

    subgraph AI_EXT["External AI"]
        GEMINI["Google Gemini API"]
    end

    subgraph Phase1B["Phase 1B (Post-MVP)"]
        AI_MOD["AI Insights Module"]
    end

    subgraph Future["Future (Phase 2+)"]
        REDIS[("Redis Cache")]
        BULLMQ["BullMQ Workers"]
        RT["Real-Time (WebSocket)"]
    end

    WEB -->|"TanStack Query"| AUTH
    WEB -->|"TanStack Query"| WS_MOD
    WEB -->|"TanStack Query"| PROJ_MOD
    WEB -->|"TanStack Query"| EVENT_MOD
    WEB -->|"TanStack Query"| ANALYTICS_MOD
    WEB -->|"TanStack Query"| AUDIT_MOD
    WEB -.->|"Phase 1B"| AI_MOD

    SDK_JS -->|"HTTP POST (API Key)"| INGEST
    SDK_JS -->|"HTTP POST (API Key)"| IDENTIFY
    SDK_REST -->|"HTTP POST (API Key)"| INGEST

    INGEST -->|"Write"| PG
    IDENTIFY -->|"Upsert"| PG

    AUTH --> PG
    WS_MOD --> PG
    PROJ_MOD --> PG
    EVENT_MOD --> PG
    ANALYTICS_MOD -->|"Raw SQL Aggregations"| PG
    AUDIT_MOD --> PG
    AI_MOD -.->|"Phase 1B: Read Context"| PG
    AI_MOD -.->|"Phase 1B: Prompt"| GEMINI

    ANALYTICS_MOD -.->|"Future"| REDIS
    INGEST -.->|"Future: Enqueue"| BULLMQ
    BULLMQ -.->|"Future"| PG
```

### Architecture Decisions Summary

| Concern | Decision | Rationale |
|---|---|---|
| Architecture Style | **Modular Monolith** | Solo developer velocity; clean module boundaries allow future extraction |
| Multi-tenancy | **Workspace-based** | Mirrors real SaaS (Slack, Vercel, Notion); supports team collaboration |
| API Style | **RESTful JSON** | Simple, well-understood; analytics POST bodies for complex queries |
| Auth | **JWT Access + HTTP-only Refresh Token** | Stateless, no Redis in Phase 1 |
| Database | **PostgreSQL (single instance)** | ACID, JSONB, mature ecosystem, Prisma support |
| Analytics Queries | **Raw SQL** (not Prisma `groupBy`) | Performance, window functions, CTEs for complex aggregations |
| AI Integration | **Constrained query pipeline** (not open agent) | Predictable, auditable, cost-controlled |
| Frontend State | **Zustand (UI) + TanStack Query (server)** | Clear separation of concerns |
| SDK | **Browser-only, < 5KB** | Zero dependencies, non-blocking, batched |
| Monorepo | **Turborepo** with `apps/` + `packages/` | Shared types, parallel builds, dependency graph caching |

---

## 2. Low-Level Architecture

### 2.1 Frontend Architecture

```mermaid
graph LR
    subgraph Pages["Pages (Route-Level)"]
        AUTH_P["Auth<br/>Login / Register"]
        DASH["Dashboard<br/>Overview Metrics"]
        WS_P["Workspaces<br/>List / Create / Switch"]
        PROJ_P["Projects<br/>List / Detail / Settings"]
        EVENTS_P["Events Explorer<br/>Paginated Log"]
        AI_P["AI Insights<br/>Chat Interface"]
        SETTINGS_P["Settings<br/>Profile / API Keys"]
    end

    subgraph State["State Management"]
        ZUSTAND["Zustand<br/>• Auth state<br/>• Active workspace<br/>• UI preferences"]
        TANSTACK["TanStack Query<br/>• All server data<br/>• Auto-revalidation<br/>• Optimistic updates"]
    end

    subgraph Infra["Infrastructure"]
        API_CLIENT["API Client (Axios)<br/>• Base URL config<br/>• JWT interceptor<br/>• Auto-refresh on 401<br/>• Error normalization"]
        ROUTER["React Router v6<br/>• Auth layout<br/>• App layout<br/>• Workspace scoping"]
    end

    subgraph UI_Layer["UI Layer"]
        SHADCN["Shadcn Components"]
        RECHARTS["Recharts"]
        TANSTACK_TABLE["TanStack Table"]
        RHF["React Hook Form + Zod"]
    end

    Pages --> ZUSTAND
    Pages --> TANSTACK
    TANSTACK --> API_CLIENT
    Pages --> UI_Layer
```

**Frontend Technology Decisions:**

| Layer | Technology | Why |
|---|---|---|
| Routing | React Router v6 | Nested layouts, loader patterns, workspace-scoped routes |
| Forms | React Hook Form + Zod | Type-safe validation; schemas shared with backend |
| Charts | Recharts | React-native, composable, good for time-series |
| Tables | TanStack Table | Headless, server-side pagination, sorting, filtering |
| Toasts | Sonner | Lightweight, accessible |
| Dates | date-fns | Tree-shakeable, immutable |
| Icons | Lucide React | Tree-shakeable, consistent with Shadcn |

### 2.2 Backend Architecture

```mermaid
graph TB
    subgraph Request["Request Pipeline"]
        REQ["Incoming Request"]
        MW["Middleware Stack<br/>CORS → Helmet → Rate Limit<br/>→ Body Parse → Auth/APIKey"]
        ROUTER["Route Matching"]
    end

    subgraph Module["Module (per feature)"]
        CTRL["Controller<br/>• Parse request<br/>• Call service<br/>• Send response"]
        SVC["Service<br/>• Business logic<br/>• Orchestration<br/>• Direct Prisma access"]
        RAW["Analytics Service<br/>• Raw SQL via $queryRaw<br/>• Complex aggregations"]
    end

    subgraph Data["Data Access"]
        PRISMA["Prisma Client<br/>(Singleton)"]
        PG[("PostgreSQL")]
    end

    subgraph Cross["Cross-Cutting"]
        ZOD["Zod Validators<br/>(shared with frontend)"]
        ERR["AppError + Global Handler"]
        LOGGER["Logger (pino)"]
    end

    REQ --> MW --> ROUTER --> CTRL
    CTRL --> ZOD
    CTRL --> SVC
    SVC --> PRISMA
    RAW --> PRISMA
    PRISMA --> PG
    CTRL --> ERR
```

---

## 3. Monorepo Structure (Turborepo)

### 3.1 Why Turborepo over flat `frontend/backend/sdk`?

| Criteria | Flat Structure | Turborepo `apps/` + `packages/` |
|---|---|---|
| **Shared types** | Manual copy or symlinks | `packages/shared-types` — single source of truth |
| **Parallel builds** | Manual script orchestration | Turborepo runs builds in dependency order with caching |
| **Dependency management** | 3 separate `node_modules` | Hoisted with workspace protocol |
| **CI/CD** | Build everything always | Turborepo only rebuilds what changed (content-hash cache) |
| **SDK versioning** | Awkward local linking | `workspace:*` protocol, seamless local dev |
| **Scalability** | Add a folder and hope | Add `packages/email`, `apps/admin` — just works |

> [!TIP]
> For a solo developer, the upfront cost is ~15 minutes of setup. The payoff is enormous: shared Zod schemas between frontend and backend eliminate an entire class of bugs, and the `turbo` pipeline caches aggressively.

### 3.2 Complete Folder Structure

```
pulseiq/
├── apps/
│   ├── web/                                # React SPA (Vite)
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── App.tsx                 # Root component
│   │   │   │   ├── router.tsx              # Route definitions
│   │   │   │   └── providers.tsx           # QueryClient, Zustand, etc.
│   │   │   ├── pages/
│   │   │   │   ├── auth/
│   │   │   │   │   ├── LoginPage.tsx
│   │   │   │   │   └── RegisterPage.tsx
│   │   │   │   ├── dashboard/
│   │   │   │   │   └── DashboardPage.tsx
│   │   │   │   ├── workspaces/
│   │   │   │   │   ├── WorkspacesListPage.tsx
│   │   │   │   │   └── WorkspaceSettingsPage.tsx
│   │   │   │   ├── projects/
│   │   │   │   │   ├── ProjectsListPage.tsx
│   │   │   │   │   └── ProjectDetailPage.tsx
│   │   │   │   ├── events/
│   │   │   │   │   └── EventsExplorerPage.tsx
│   │   │   │   ├── ai/
│   │   │   │   │   └── AIInsightsPage.tsx
│   │   │   │   └── settings/
│   │   │   │       └── SettingsPage.tsx
│   │   │   ├── components/
│   │   │   │   ├── ui/                     # Shadcn primitives (auto-generated)
│   │   │   │   ├── layout/
│   │   │   │   │   ├── AppShell.tsx        # Sidebar + Header + Outlet
│   │   │   │   │   ├── Sidebar.tsx
│   │   │   │   │   ├── Header.tsx
│   │   │   │   │   └── WorkspaceSwitcher.tsx
│   │   │   │   ├── charts/
│   │   │   │   │   ├── TrendChart.tsx
│   │   │   │   │   ├── BarChart.tsx
│   │   │   │   │   └── MetricCard.tsx
│   │   │   │   └── shared/
│   │   │   │       ├── DataTable.tsx       # Reusable TanStack Table wrapper
│   │   │   │       ├── EmptyState.tsx
│   │   │   │       └── LoadingState.tsx
│   │   │   ├── hooks/
│   │   │   │   ├── useAuth.ts
│   │   │   │   ├── useWorkspace.ts
│   │   │   │   └── useProject.ts
│   │   │   ├── lib/
│   │   │   │   ├── api-client.ts           # Axios instance + interceptors
│   │   │   │   ├── utils.ts
│   │   │   │   └── constants.ts
│   │   │   ├── stores/
│   │   │   │   ├── auth.store.ts
│   │   │   │   └── workspace.store.ts
│   │   │   ├── services/                   # TanStack Query hooks (per domain)
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── workspace.service.ts
│   │   │   │   ├── project.service.ts
│   │   │   │   ├── event.service.ts
│   │   │   │   ├── analytics.service.ts
│   │   │   │   └── ai.service.ts
│   │   │   ├── types/                      # Frontend-only types (extends shared)
│   │   │   └── styles/
│   │   │       └── globals.css
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── api/                                # Express Backend
│       ├── prisma/
│       │   ├── schema.prisma
│       │   ├── migrations/
│       │   └── seed.ts
│       ├── src/
│       │   ├── index.ts                    # Server entry (listen)
│       │   ├── app.ts                      # Express app factory
│       │   ├── config/
│       │   │   ├── env.ts                  # Zod-validated env vars
│       │   │   ├── database.ts             # Prisma client singleton
│       │   │   └── cors.ts
│       │   ├── middleware/
│       │   │   ├── auth.middleware.ts       # JWT verification → req.user
│       │   │   ├── apiKey.middleware.ts     # SDK API key → req.project
│       │   │   ├── rateLimiter.middleware.ts
│       │   │   ├── validate.middleware.ts   # Generic Zod middleware
│       │   │   └── errorHandler.middleware.ts
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   │   ├── auth.routes.ts
│       │   │   │   ├── auth.controller.ts
│       │   │   │   ├── auth.service.ts
│       │   │   │   └── auth.validator.ts
│       │   │   ├── workspaces/
│       │   │   │   ├── workspaces.routes.ts
│       │   │   │   ├── workspaces.controller.ts
│       │   │   │   ├── workspaces.service.ts
│       │   │   │   └── workspaces.validator.ts
│       │   │   ├── projects/
│       │   │   │   ├── projects.routes.ts
│       │   │   │   ├── projects.controller.ts
│       │   │   │   ├── projects.service.ts
│       │   │   │   └── projects.validator.ts
│       │   │   ├── events/
│       │   │   │   ├── events.routes.ts
│       │   │   │   ├── events.controller.ts
│       │   │   │   ├── events.service.ts
│       │   │   │   └── events.validator.ts
│       │   │   ├── analytics/
│       │   │   │   ├── analytics.routes.ts
│       │   │   │   ├── analytics.controller.ts
│       │   │   │   ├── analytics.service.ts  # Raw SQL here
│       │   │   │   └── analytics.validator.ts
│       │   │   └── ai/
│       │   │       ├── ai.routes.ts
│       │   │       ├── ai.controller.ts
│       │   │       ├── ai.service.ts         # Gemini integration
│       │   │       ├── ai.prompts.ts         # Prompt templates
│       │   │       └── ai.validator.ts
│       │   ├── shared/
│       │   │   ├── utils/
│       │   │   │   ├── hash.ts              # bcrypt, SHA-256 helpers
│       │   │   │   ├── jwt.ts               # Token sign/verify
│       │   │   │   └── apiKey.ts            # Key generation
│       │   │   ├── errors/
│       │   │   │   └── AppError.ts          # Typed error class
│       │   │   └── helpers/
│       │   │       └── response.ts          # sendSuccess, sendError
│       │   └── jobs/                        # Future: BullMQ workers
│       ├── tests/
│       │   ├── unit/
│       │   └── integration/
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   ├── sdk/                                 # PulseIQ JavaScript SDK
│   │   ├── src/
│   │   │   ├── index.ts                     # SDK entry + PulseIQ class
│   │   │   ├── core/
│   │   │   │   ├── client.ts               # HTTP transport (fetch)
│   │   │   │   ├── queue.ts                # In-memory event queue + flush
│   │   │   │   └── config.ts              # SDK configuration types
│   │   │   ├── trackers/
│   │   │   │   ├── event.tracker.ts        # track() core logic
│   │   │   │   ├── page.tracker.ts         # Auto page view (SPA-aware)
│   │   │   │   └── session.tracker.ts      # Session lifecycle
│   │   │   ├── identity/
│   │   │   │   ├── identity.manager.ts     # Anonymous → identified flow
│   │   │   │   └── storage.ts             # localStorage wrapper
│   │   │   ├── enrichment/
│   │   │   │   └── device.enricher.ts      # Browser, OS, screen info
│   │   │   └── types.ts
│   │   ├── rollup.config.mjs
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── shared-types/                        # Shared TypeScript types + Zod schemas
│       ├── src/
│       │   ├── index.ts
│       │   ├── api/                         # API request/response types
│       │   │   ├── auth.types.ts
│       │   │   ├── workspace.types.ts
│       │   │   ├── project.types.ts
│       │   │   ├── event.types.ts
│       │   │   ├── analytics.types.ts
│       │   │   └── ai.types.ts
│       │   ├── models/                      # Entity types (mirror Prisma)
│       │   │   ├── user.ts
│       │   │   ├── workspace.ts
│       │   │   ├── project.ts
│       │   │   └── event.ts
│       │   └── validators/                  # Zod schemas (used by both frontend + backend)
│       │       ├── auth.schema.ts
│       │       ├── workspace.schema.ts
│       │       ├── project.schema.ts
│       │       └── event.schema.ts
│       ├── tsconfig.json
│       └── package.json
│
├── docs/
│   ├── architecture/
│   │   └── system-design.md
│   ├── api/
│   │   └── openapi.yaml
│   └── sdk/
│       └── getting-started.md
│
├── infrastructure/
│   ├── docker/
│   │   ├── Dockerfile.api
│   │   ├── Dockerfile.web
│   │   └── docker-compose.yml
│   └── scripts/
│       └── setup.sh
│
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
│
├── .env.example
├── turbo.json                               # Turborepo pipeline config
├── package.json                             # Root workspace config
├── pnpm-workspace.yaml                      # pnpm workspace definition
└── README.md
```

### 3.3 Turborepo Pipeline

```jsonc
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "type-check": {
      "dependsOn": ["^build"]
    },
    "db:migrate": {
      "cache": false
    },
    "db:seed": {
      "cache": false
    }
  }
}
```

### 3.4 pnpm Workspace

```yaml
# pnpm-workspace.yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

### 3.5 Package Dependencies

```mermaid
graph TD
    WEB["apps/web"] --> SHARED["packages/shared-types"]
    API["apps/api"] --> SHARED
    SDK["packages/sdk"] --> SHARED
    WEB -.->|"Dev only: test with"| SDK
```

> [!NOTE]
> `packages/shared-types` is the glue. Zod schemas defined here are used by the backend for request validation AND by the frontend for form validation. A schema change automatically type-errors both sides — catching integration bugs at compile time.

---

## 4. Database ER Design

### 4.1 Why Workspace-Based Multi-Tenancy?

The previous `User → ProjectMember → Project` model has fundamental problems:

| Problem | Flat Model | Workspace Model |
|---|---|---|
| **Team billing** | No concept of a billable entity above the project | Workspace = billing unit |
| **Shared access control** | Must add a user to every project individually | Add to workspace once → access all projects |
| **Organizational boundary** | Projects float freely | Projects scoped to a workspace — clean data isolation |
| **Real SaaS parity** | Doesn't match Slack, Vercel, PostHog, Notion | Mirrors industry-standard patterns |
| **Future features** | Audit logs, SSO, usage limits — no natural scope | All scoped to workspace naturally |
| **Interview signal** | Shows basic CRUD knowledge | Demonstrates multi-tenant architecture understanding |

### 4.2 ER Diagram

```mermaid
erDiagram
    USER ||--o{ WORKSPACE_MEMBER : "belongs to"
    USER ||--o{ AI_CONVERSATION : "owns"
    USER ||--o{ AUDIT_LOG : "performed by"

    WORKSPACE ||--o{ WORKSPACE_MEMBER : "has members"
    WORKSPACE ||--o{ PROJECT : "contains"
    WORKSPACE ||--o{ AUDIT_LOG : "scoped to"

    PROJECT ||--o{ API_KEY : "has keys"
    PROJECT ||--o{ EVENT : "receives events"
    PROJECT ||--o{ TRACKED_USER : "has tracked users"
    PROJECT ||--o{ AI_CONVERSATION : "scoped to"

    AI_CONVERSATION ||--o{ AI_MESSAGE : "contains"

    USER {
        uuid id PK
        string email UK
        string name
        string password_hash
        string avatar_url
        timestamp created_at
        timestamp updated_at
    }

    WORKSPACE {
        uuid id PK
        string name
        string slug UK
        timestamp created_at
        timestamp updated_at
    }

    WORKSPACE_MEMBER {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        enum role "OWNER | ADMIN | MEMBER | VIEWER"
        timestamp created_at
        timestamp updated_at
    }

    PROJECT {
        uuid id PK
        uuid workspace_id FK
        string name
        string slug
        string description
        string timezone
        timestamp created_at
        timestamp updated_at
    }

    API_KEY {
        uuid id PK
        uuid project_id FK
        string key_hash UK "SHA-256 hash"
        string key_prefix "First 8 chars for UI display"
        string label
        boolean is_active
        timestamp last_used_at
        timestamp created_at
    }

    TRACKED_USER {
        uuid id PK
        uuid project_id FK
        string distinct_id "SDK-provided user ID"
        jsonb traits "name, email, plan, etc."
        timestamp first_seen_at
        timestamp last_seen_at
        timestamp created_at
        timestamp updated_at
    }

    EVENT {
        uuid id PK
        uuid event_id UK "SDK-generated, for idempotency"
        uuid project_id FK
        string event_name
        string distinct_id
        string session_id
        jsonb properties
        jsonb device_info
        string page_url
        string referrer
        string ip_address
        timestamp timestamp "Client-side event time"
        timestamp received_at "Server-side receipt time"
    }

    AI_CONVERSATION {
        uuid id PK
        uuid project_id FK
        uuid user_id FK
        string title
        timestamp created_at
        timestamp updated_at
    }

    AI_MESSAGE {
        uuid id PK
        uuid conversation_id FK
        enum role "USER | ASSISTANT"
        text content
        jsonb metadata "tokens, model, latency"
        timestamp created_at
    }

    AUDIT_LOG {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        uuid resource_id "ID of affected resource"
        enum action "CREATE | UPDATE | DELETE | INVITE | REVOKE"
        string resource_type "workspace | project | api_key | member"
        jsonb old_value "Previous state (nullable)"
        jsonb new_value "New state (nullable)"
        string ip_address
        string user_agent
        timestamp created_at
    }
```

### 4.3 Key Schema Decisions

| Decision | Rationale |
|---|---|
| **Workspace as tenant boundary** | All data access flows through `workspace → project → data`. Enables team billing, shared RBAC, and clean isolation. |
| **`TRACKED_USER` table** | Decouples user identity from events. `identify()` upserts traits here. Enables retention analysis, user timelines, and cohort queries without scanning the events table. |
| **`EVENT.event_id` (SDK-generated UUID)** | Enables client-side idempotency. Combined with `project_id`, forms a unique constraint that prevents duplicate ingestion from retries or network issues. |
| **`EVENT.properties` as JSONB** | Schema-on-read flexibility. Product teams send arbitrary key-value pairs. GIN index enables fast `WHERE properties->>'key' = 'value'` queries. |
| **`EVENT.timestamp` vs `received_at`** | Dual timestamps enable clock-skew detection. Analytics use `timestamp` (client truth); auditing uses `received_at` (server truth). |
| **`WORKSPACE_MEMBER` with role enum** | RBAC at workspace level. Projects inherit — no per-project permission management needed in MVP. |
| **`API_KEY.key_hash`** | Keys are hashed (SHA-256) at rest. Only `key_prefix` (first 8 chars) is visible in UI for identification. Full key is shown only once at creation time. |
| **`PROJECT.slug` unique within workspace** | `UNIQUE(workspace_id, slug)` — not globally unique. Allows `/workspace-slug/project-slug` URL patterns. |

### 4.4 Indexes (Reviewed & Complete)

```sql
-- ═══════════════════════════════════════════════
-- EVENT QUERIES (highest volume — most critical)
-- ═══════════════════════════════════════════════

-- Dashboard: events over time for a project
CREATE INDEX idx_events_project_timestamp
  ON events (project_id, timestamp DESC);

-- Event explorer: filter by event name
CREATE INDEX idx_events_project_name_timestamp
  ON events (project_id, event_name, timestamp DESC);

-- User journey: all events for a specific user
CREATE INDEX idx_events_project_distinct_id
  ON events (project_id, distinct_id, timestamp DESC);

-- Session analysis: all events in a session
CREATE INDEX idx_events_project_session
  ON events (project_id, session_id, timestamp DESC);

-- Property-based filtering (GIN for JSONB)
CREATE INDEX idx_events_properties
  ON events USING GIN (properties);

-- Idempotency: prevent duplicate events
CREATE UNIQUE INDEX idx_events_idempotency
  ON events (project_id, event_id);

-- NEW: Analytics — event_name list query (distinct names for filters)
CREATE INDEX idx_events_project_event_name
  ON events (project_id, event_name);

-- ═══════════════════════════════════════════════
-- TRACKED USERS
-- ═══════════════════════════════════════════════

CREATE UNIQUE INDEX idx_tracked_users_project_distinct
  ON tracked_users (project_id, distinct_id);

-- NEW: Last seen sorting (for "recently active users" queries)
CREATE INDEX idx_tracked_users_project_last_seen
  ON tracked_users (project_id, last_seen_at DESC);

-- ═══════════════════════════════════════════════
-- AUTH & TENANCY
-- ═══════════════════════════════════════════════

CREATE UNIQUE INDEX idx_users_email ON users (email);
CREATE UNIQUE INDEX idx_api_keys_hash ON api_keys (key_hash);
CREATE UNIQUE INDEX idx_workspace_slug ON workspaces (slug);
CREATE UNIQUE INDEX idx_workspace_members_unique
  ON workspace_members (workspace_id, user_id);
CREATE UNIQUE INDEX idx_project_slug_workspace
  ON projects (workspace_id, slug);
CREATE INDEX idx_workspace_members_user
  ON workspace_members (user_id);

-- NEW: API key lookup by project (for key management UI)
CREATE INDEX idx_api_keys_project
  ON api_keys (project_id) WHERE is_active = true;

-- NEW: Projects listing by workspace
CREATE INDEX idx_projects_workspace
  ON projects (workspace_id);

-- ═══════════════════════════════════════════════
-- AUDIT LOGS
-- ═══════════════════════════════════════════════

CREATE INDEX idx_audit_logs_workspace_time
  ON audit_logs (workspace_id, created_at DESC);

CREATE INDEX idx_audit_logs_user
  ON audit_logs (user_id, created_at DESC);

CREATE INDEX idx_audit_logs_resource
  ON audit_logs (resource_type, resource_id);

-- ═══════════════════════════════════════════════
-- AI (Phase 1B)
-- ═══════════════════════════════════════════════

CREATE INDEX idx_ai_conversations_project
  ON ai_conversations (project_id, created_at DESC);

CREATE INDEX idx_ai_messages_conversation
  ON ai_messages (conversation_id, created_at ASC);
```

> [!TIP]
> **Index review notes (5 additions made):**
> 1. `idx_events_project_event_name` — Supports the "list distinct event names" dropdown filter without a full table scan
> 2. `idx_tracked_users_project_last_seen` — Supports sorting users by recent activity
> 3. `idx_api_keys_project` — Partial index (only active keys) for the API key management UI
> 4. `idx_projects_workspace` — Speeds up project listing per workspace
> 5. `idx_audit_logs_*` — Three indexes for audit log querying by workspace, user, and resource

> [!IMPORTANT]
> **Future: Table Partitioning.** When the events table exceeds ~50M rows, partition by `timestamp` range (monthly). This is a non-breaking schema change with PostgreSQL declarative partitioning. Plan for it but don't implement in MVP.

---

## 5. Prisma Schema Plan

```prisma
// schema.prisma — Conceptual (will be implemented as actual file)

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Auth ────────────────────────────────────────

model User {
  id            String   @id @default(uuid()) @db.Uuid
  email         String   @unique
  name          String
  passwordHash  String   @map("password_hash")
  avatarUrl     String?  @map("avatar_url")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  workspaceMembers WorkspaceMember[]
  aiConversations  AiConversation[]
  auditLogs        AuditLog[]

  @@map("users")
}

// ─── Multi-Tenancy ──────────────────────────────

model Workspace {
  id        String   @id @default(uuid()) @db.Uuid
  name      String
  slug      String   @unique
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  members   WorkspaceMember[]
  projects  Project[]
  auditLogs AuditLog[]

  @@map("workspaces")
}

model WorkspaceMember {
  id          String        @id @default(uuid()) @db.Uuid
  workspaceId String        @map("workspace_id") @db.Uuid
  userId      String        @map("user_id") @db.Uuid
  role        WorkspaceRole @default(MEMBER)
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, userId])
  @@map("workspace_members")
}

enum WorkspaceRole {
  OWNER
  ADMIN
  MEMBER
  VIEWER
}

// ─── Projects ───────────────────────────────────

model Project {
  id          String   @id @default(uuid()) @db.Uuid
  workspaceId String   @map("workspace_id") @db.Uuid
  name        String
  slug        String
  description String?
  timezone    String   @default("UTC")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  workspace       Workspace        @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  apiKeys         ApiKey[]
  events          Event[]
  trackedUsers    TrackedUser[]
  aiConversations AiConversation[]

  @@unique([workspaceId, slug])
  @@map("projects")
}

// ─── API Keys ───────────────────────────────────

model ApiKey {
  id        String   @id @default(uuid()) @db.Uuid
  projectId String   @map("project_id") @db.Uuid
  keyHash   String   @unique @map("key_hash")
  keyPrefix String   @map("key_prefix")
  label     String
  isActive  Boolean  @default(true) @map("is_active")
  lastUsedAt DateTime? @map("last_used_at")
  createdAt DateTime @default(now()) @map("created_at")

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@map("api_keys")
}

// ─── Event Tracking ─────────────────────────────

model Event {
  id          String   @id @default(uuid()) @db.Uuid
  eventId     String   @map("event_id") @db.Uuid
  projectId   String   @map("project_id") @db.Uuid
  eventName   String   @map("event_name")
  distinctId  String?  @map("distinct_id")
  sessionId   String?  @map("session_id")
  properties  Json?    @db.JsonB
  deviceInfo  Json?    @map("device_info") @db.JsonB
  pageUrl     String?  @map("page_url")
  referrer    String?
  ipAddress   String?  @map("ip_address")
  timestamp   DateTime
  receivedAt  DateTime @default(now()) @map("received_at")

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([projectId, eventId])
  @@index([projectId, timestamp(sort: Desc)])
  @@index([projectId, eventName, timestamp(sort: Desc)])
  @@index([projectId, distinctId, timestamp(sort: Desc)])
  @@index([projectId, sessionId, timestamp(sort: Desc)])
  @@map("events")
}

model TrackedUser {
  id         String   @id @default(uuid()) @db.Uuid
  projectId  String   @map("project_id") @db.Uuid
  distinctId String   @map("distinct_id")
  traits     Json?    @db.JsonB
  firstSeenAt DateTime @map("first_seen_at") @default(now())
  lastSeenAt  DateTime @map("last_seen_at") @default(now())
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([projectId, distinctId])
  @@map("tracked_users")
}

// ─── AI ─────────────────────────────────────────

model AiConversation {
  id        String   @id @default(uuid()) @db.Uuid
  projectId String   @map("project_id") @db.Uuid
  userId    String   @map("user_id") @db.Uuid
  title     String
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  project  Project     @relation(fields: [projectId], references: [id], onDelete: Cascade)
  user     User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages AiMessage[]

  @@map("ai_conversations")
}

model AiMessage {
  id             String    @id @default(uuid()) @db.Uuid
  conversationId String    @map("conversation_id") @db.Uuid
  role           MessageRole
  content        String
  metadata       Json?     @db.JsonB
  createdAt      DateTime  @default(now()) @map("created_at")

  conversation AiConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@map("ai_messages")
}

enum MessageRole {
  USER
  ASSISTANT
}

// ─── Audit Log ──────────────────────────────────

model AuditLog {
  id           String      @id @default(uuid()) @db.Uuid
  workspaceId  String      @map("workspace_id") @db.Uuid
  userId       String      @map("user_id") @db.Uuid
  action       AuditAction
  resourceType String      @map("resource_type") // "workspace" | "project" | "api_key" | "member"
  resourceId   String      @map("resource_id") @db.Uuid
  oldValue     Json?       @map("old_value") @db.JsonB
  newValue     Json?       @map("new_value") @db.JsonB
  ipAddress    String?     @map("ip_address")
  userAgent    String?     @map("user_agent")
  createdAt    DateTime    @default(now()) @map("created_at")

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([workspaceId, createdAt(sort: Desc)])
  @@index([userId, createdAt(sort: Desc)])
  @@index([resourceType, resourceId])
  @@map("audit_logs")
}

enum AuditAction {
  CREATE
  UPDATE
  DELETE
  INVITE
  REVOKE
}
```

> [!NOTE]
> **Naming convention**: Prisma models use PascalCase, but `@@map` directs PostgreSQL table names to `snake_case`. Column names use `@map` for the same reason. This keeps TypeScript ergonomic while following SQL conventions.

---

## 6. API Design

### 6.1 Conventions

```
Base URL:     /api/v1
Auth:         Bearer JWT in Authorization header (dashboard)
              x-api-key header (SDK ingestion)

Response Envelope:
  Success:  { "data": T, "meta"?: { "page": number, "total": number } }
  Error:    { "error": { "code": string, "message": string, "details"?: any[] } }

Pagination: ?page=1&limit=25 (default 25, max 100)
Dates:      ISO 8601 (date_from, date_to)
IDs:        UUID v4
```

### 6.2 Authentication

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `POST` | `/auth/register` | Create account + default workspace | Public |
| `POST` | `/auth/login` | Returns `accessToken` + `refreshToken` | Public |
| `POST` | `/auth/refresh` | Rotate access token | Refresh Token |
| `POST` | `/auth/logout` | Invalidate refresh token | JWT |
| `GET` | `/auth/me` | Current user profile + workspaces | JWT |

> [!NOTE]
> On registration, the system auto-creates a "Personal" workspace and assigns the user as OWNER. This ensures every user has at least one workspace immediately.

### 6.3 Workspaces

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces` | List user's workspaces | JWT |
| `POST` | `/workspaces` | Create workspace | JWT |
| `GET` | `/workspaces/:workspaceId` | Get workspace detail | JWT + Member |
| `PATCH` | `/workspaces/:workspaceId` | Update workspace | JWT + Admin |
| `DELETE` | `/workspaces/:workspaceId` | Delete workspace | JWT + Owner |
| `GET` | `/workspaces/:workspaceId/members` | List members | JWT + Member |
| `POST` | `/workspaces/:workspaceId/members` | Invite member (by email) | JWT + Admin |
| `PATCH` | `/workspaces/:workspaceId/members/:memberId` | Change member role | JWT + Owner |
| `DELETE` | `/workspaces/:workspaceId/members/:memberId` | Remove member | JWT + Admin |

### 6.4 Projects

All project routes scoped under a workspace:

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces/:wId/projects` | List projects | JWT + WS Member |
| `POST` | `/workspaces/:wId/projects` | Create project | JWT + WS Admin |
| `GET` | `/workspaces/:wId/projects/:pId` | Get project detail | JWT + WS Member |
| `PATCH` | `/workspaces/:wId/projects/:pId` | Update project | JWT + WS Admin |
| `DELETE` | `/workspaces/:wId/projects/:pId` | Delete project | JWT + WS Owner |

### 6.5 API Keys

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces/:wId/projects/:pId/api-keys` | List keys (prefix only) | JWT + WS Admin |
| `POST` | `/workspaces/:wId/projects/:pId/api-keys` | Create key (full key returned once) | JWT + WS Admin |
| `DELETE` | `/workspaces/:wId/projects/:pId/api-keys/:keyId` | Revoke key | JWT + WS Admin |

### 6.6 Event Ingestion (SDK-Facing)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `POST` | `/events/ingest` | Ingest single event | API Key |
| `POST` | `/events/ingest/batch` | Ingest batch (max 50 events) | API Key |
| `POST` | `/events/identify` | Identify/update tracked user | API Key |

**Ingest Request:**
```json
{
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "event": "button_click",
  "distinct_id": "anon_abc123",
  "session_id": "sess_xyz789",
  "properties": {
    "button_id": "signup-cta",
    "page": "/pricing"
  },
  "timestamp": "2026-06-23T16:48:00Z"
}
```

**Identify Request:**
```json
{
  "distinct_id": "user_456",
  "traits": {
    "email": "jane@example.com",
    "name": "Jane Doe",
    "plan": "pro"
  }
}
```

**Duplicate Handling:**
```
If (project_id, event_id) already exists → return 200 { "status": "ok", "accepted": 0, "duplicates": 1 }
No error. Silent dedup. SDK retries are safe.
```

### 6.7 Event Querying (Dashboard-Facing)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces/:wId/projects/:pId/events` | Paginated event log | JWT + WS Member |
| `GET` | `/workspaces/:wId/projects/:pId/events/names` | Distinct event names | JWT + WS Member |
| `GET` | `/workspaces/:wId/projects/:pId/events/:eventId` | Single event detail | JWT + WS Member |

### 6.8 Analytics

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces/:wId/projects/:pId/analytics/overview` | Dashboard summary metrics | JWT + WS Member |
| `POST` | `/workspaces/:wId/projects/:pId/analytics/trend` | Time-series event counts | JWT + WS Member |
| `POST` | `/workspaces/:wId/projects/:pId/analytics/top-events` | Top N events by count | JWT + WS Member |
| `POST` | `/workspaces/:wId/projects/:pId/analytics/unique-users` | Unique users over time | JWT + WS Member |

**Analytics Overview Response:**
```json
{
  "data": {
    "total_events_24h": 1247,
    "total_events_7d": 8934,
    "total_events_30d": 34521,
    "unique_users_24h": 312,
    "unique_users_7d": 1893,
    "top_events": [
      { "event_name": "page_view", "count": 5621 },
      { "event_name": "button_click", "count": 2104 }
    ],
    "events_trend_7d": [
      { "date": "2026-06-17", "count": 1200 },
      { "date": "2026-06-18", "count": 1350 }
    ]
  }
}
```

### 6.9 AI Insights (Phase 1B — Post-MVP)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces/:wId/projects/:pId/ai/conversations` | List conversations | JWT + WS Member |
| `POST` | `/workspaces/:wId/projects/:pId/ai/conversations` | Start conversation | JWT + WS Member |
| `POST` | `/workspaces/:wId/projects/:pId/ai/conversations/:cId/messages` | Send question, get insight | JWT + WS Member |
| `GET` | `/workspaces/:wId/projects/:pId/ai/conversations/:cId/messages` | Get conversation messages | JWT + WS Member |

---

## 7. SDK Design

### 7.1 Public API

```typescript
// ── Initialization ──────────────────────────────
const pulseiq = new PulseIQ({
  apiKey: 'pk_live_xxxxxxxx',
  host: 'https://api.pulseiq.dev',        // optional
  flushInterval: 5000,                      // ms between batch sends (default: 5s)
  flushSize: 20,                            // max events per flush (default: 20)
  sessionTimeout: 30 * 60 * 1000,           // 30 min inactivity = new session
  autoPageView: true,                       // auto-track page views (SPA-aware)
  debug: false,                             // enable console logging
});

// ── Track Custom Event ──────────────────────────
pulseiq.track('feature_used', {
  feature: 'funnel_builder',
  duration_ms: 3200,
});

// ── Identify User (after login) ─────────────────
pulseiq.identify('user_123', {
  email: 'jane@example.com',
  name: 'Jane Doe',
  plan: 'pro',
});

// ── Reset (on logout) ──────────────────────────
pulseiq.reset();
// Clears distinct_id, traits, generates new anonymous ID + session
```

### 7.2 Internal Architecture

```mermaid
graph TB
    subgraph "Host Application"
        APP["track() / identify() / reset()"]
    end

    subgraph "PulseIQ SDK Core"
        IDENTITY["Identity Manager<br/>• Anonymous ID (auto-generated UUID)<br/>• Identified ID (after identify())<br/>• Stored in localStorage"]
        SESSION["Session Tracker<br/>• sessionId (UUID)<br/>• Activity timeout (30min)<br/>• New session on timeout/reset"]
        ENRICHER["Device Enricher<br/>• Browser, OS, screen<br/>• Page URL, referrer<br/>• Timezone, language"]
        QUEUE["Event Queue<br/>• In-memory array<br/>• Max size: 100 events<br/>• Overflow: drop oldest"]
        TRANSPORT["HTTP Transport<br/>• POST /events/ingest/batch<br/>• POST /events/identify<br/>• Retry with backoff (max 3)"]
    end

    subgraph "Flush Triggers"
        TIMER["Interval Timer<br/>(every flushInterval ms)"]
        SIZE["Queue Size<br/>(>= flushSize events)"]
        UNLOAD["Page Unload<br/>(visibilitychange + beforeunload)"]
    end

    APP --> IDENTITY
    APP --> SESSION
    APP --> ENRICHER
    ENRICHER --> QUEUE
    QUEUE --> TRANSPORT

    TIMER --> QUEUE
    SIZE --> QUEUE
    UNLOAD --> QUEUE

    TRANSPORT -->|"x-api-key"| SERVER["PulseIQ API"]
```

### 7.3 Session Lifecycle

```mermaid
stateDiagram-v2
    [*] --> NewSession: SDK init / reset()
    NewSession --> Active: First event tracked
    Active --> Active: Event within timeout
    Active --> Expired: No activity for 30min
    Expired --> NewSession: Next event triggers new session
    Active --> [*]: reset() called
    
    note right of NewSession
        Generate new sessionId (UUID)
        Store in memory (not localStorage)
    end note
    
    note right of Expired
        Detected on next track() call
        Compare now - lastActivityTime > sessionTimeout
    end note
```

**Session Rules:**

| Rule | Behavior |
|---|---|
| **Session start** | On SDK init, a new `sessionId` (UUID) is generated |
| **Session continuation** | Every `track()` call updates `lastActivityTime` |
| **Session timeout** | If `now - lastActivityTime > sessionTimeout` (default 30min), generate a new `sessionId` |
| **Page reload** | New session (sessionId lives in memory, not localStorage) |
| **`reset()` called** | New anonymous ID + new sessionId |
| **Tab hidden > 30min** | Next event in the tab starts a new session |

### 7.4 Identity Flow

```mermaid
sequenceDiagram
    participant App
    participant SDK
    participant Storage as localStorage
    participant API as PulseIQ API

    Note over SDK: SDK Init
    SDK->>Storage: Read pulseiq_distinct_id
    alt Exists
        Storage-->>SDK: "anon_abc123"
    else Not found
        SDK->>SDK: Generate UUID
        SDK->>Storage: Save "anon_f7d2e1..."
    end

    Note over App: User logs in
    App->>SDK: identify("user_456", { email, plan })
    SDK->>Storage: Save distinct_id = "user_456"
    SDK->>SDK: Queue $identify event with traits
    SDK->>API: POST /events/identify<br/>{ distinct_id: "user_456", traits: {...} }
    API->>API: Upsert TrackedUser

    Note over App: User logs out
    App->>SDK: reset()
    SDK->>Storage: Clear distinct_id + traits
    SDK->>SDK: Generate new anonymous UUID
    SDK->>SDK: New sessionId
```

### 7.5 Auto-Enrichment Payload

Every event automatically includes:

```json
{
  "event_id": "uuid-v4",
  "event": "button_click",
  "distinct_id": "user_456",
  "session_id": "sess_uuid-v4",
  "timestamp": "2026-06-23T16:48:00.000Z",
  "properties": { "...user-provided..." },
  "device_info": {
    "browser": "Chrome",
    "browser_version": "126.0",
    "os": "macOS",
    "os_version": "15.5",
    "device_type": "desktop",
    "screen_width": 1920,
    "screen_height": 1080,
    "viewport_width": 1440,
    "viewport_height": 900,
    "language": "en-US",
    "timezone": "Asia/Kolkata"
  },
  "page_url": "https://myapp.com/pricing",
  "referrer": "https://google.com"
}
```

### 7.6 SDK Design Principles

| Principle | Implementation |
|---|---|
| **< 5KB gzipped** | Zero runtime dependencies; use native `fetch`, `crypto.randomUUID()` |
| **Non-blocking** | All I/O is async, fire-and-forget from caller |
| **Batched** | Queue events in memory; flush by timer, size threshold, or page unload |
| **Idempotent** | Each event gets a client-generated `event_id` (UUID). Server deduplicates. |
| **Resilient** | Retry failed flushes with exponential backoff (1s, 2s, 4s), max 3 attempts |
| **Offline-tolerant** | `visibilitychange` listener attempts flush; `beforeunload` uses `navigator.sendBeacon` |
| **Privacy-first** | No PII auto-collected. `distinct_id` is anonymous UUID until explicit `identify()` |
| **SPA-aware** | Monkey-patches `history.pushState` and listens to `popstate` for auto page views |

---

## 8. Event Ingestion Flow

### 8.1 Phase 1 — Synchronous Direct Insert (MVP)

```mermaid
sequenceDiagram
    participant App as Host App
    participant SDK as PulseIQ SDK
    participant API as Ingest Endpoint
    participant DB as PostgreSQL

    App->>SDK: pulseiq.track("signup_click", { plan: "pro" })
    SDK->>SDK: Generate event_id (UUID)
    SDK->>SDK: Attach distinct_id, session_id
    SDK->>SDK: Auto-enrich (device, url, referrer)
    SDK->>SDK: Push to in-memory queue

    Note over SDK: Flush trigger fires

    SDK->>API: POST /api/v1/events/ingest/batch
    Note right of SDK: Headers: x-api-key: pk_live_xxx
    
    API->>API: 1. Validate API key (SHA-256 hash lookup)
    API->>API: 2. Resolve project_id from API key
    API->>API: 3. Validate event schema (Zod)
    API->>API: 4. Attach received_at timestamp
    
    API->>DB: INSERT INTO events (...)<br/>ON CONFLICT (project_id, event_id) DO NOTHING
    Note right of DB: Idempotent insert — duplicates silently skipped
    
    DB-->>API: Inserted 5, Skipped 0
    API-->>SDK: 200 { status: "ok", accepted: 5, duplicates: 0 }
```

### 8.2 Idempotency Strategy

```mermaid
graph LR
    subgraph "SDK Side"
        GEN["Generate event_id<br/>(UUID v4 per event)"]
        RETRY["On flush failure:<br/>Retry with SAME event_ids"]
    end

    subgraph "Server Side"
        UPSERT["INSERT ... ON CONFLICT<br/>(project_id, event_id)<br/>DO NOTHING"]
        COUNT["Return accepted count<br/>+ duplicate count"]
    end

    GEN --> RETRY --> UPSERT --> COUNT
```

**Why this works:**

1. SDK generates a stable `event_id` for each event at creation time (not at send time)
2. If a flush request fails (network timeout), the SDK retries with the same batch — same `event_id`s
3. Server uses `ON CONFLICT DO NOTHING` — if the event already exists, it's silently skipped
4. Response includes both `accepted` and `duplicates` counts for observability
5. No need for Redis-based dedup or Bloom filters in MVP — PostgreSQL unique constraint is sufficient

### 8.3 Phase 2 — Async Queue (Future)

```mermaid
sequenceDiagram
    participant SDK
    participant API as Ingest Endpoint
    participant REDIS as Redis (BullMQ)
    participant WORKER as Event Worker
    participant DB as PostgreSQL

    SDK->>API: POST /events/ingest/batch
    API->>API: Validate API key + schema
    API->>REDIS: Enqueue validated events
    API-->>SDK: 202 Accepted

    loop Worker polling
        REDIS->>WORKER: Dequeue batch (100 events)
        WORKER->>WORKER: Deduplicate within batch
        WORKER->>DB: Batch INSERT with ON CONFLICT
        WORKER->>WORKER: Update TrackedUser.lastSeenAt
    end
```

> [!NOTE]
> Phase 2 queue adds: response time improvement (API returns immediately), backpressure handling, retry with DLQ, and real-time counter updates. Not needed for MVP at < 1000 events/sec.

### 8.4 Rate Limiting Strategy

| Scope | Limit | Rationale |
|---|---|---|
| Per API key | 100 requests/minute | Protects against misconfigured SDKs |
| Per API key | 10,000 events/minute | Hard ceiling on data volume per project |
| Per IP (general API) | 60 requests/minute | Protects auth endpoints from brute force |
| Batch size | Max 50 events/request | Keeps request payloads manageable |

---

## 9. Analytics Service Design

### 9.1 Why Not Prisma `groupBy` for Analytics?

| Issue | Prisma `groupBy` | Raw SQL |
|---|---|---|
| **Window functions** | ❌ Not supported | ✅ `ROW_NUMBER()`, `LAG()`, `LEAD()` |
| **CTEs** | ❌ Not supported | ✅ `WITH daily AS (...)` |
| **Date truncation** | ❌ No `DATE_TRUNC` | ✅ `DATE_TRUNC('day', timestamp)` |
| **Conditional aggregation** | ❌ Very limited | ✅ `COUNT(CASE WHEN ... THEN 1 END)` |
| **Multiple groupings** | ❌ Single level only | ✅ `GROUPING SETS`, `ROLLUP`, `CUBE` |
| **Performance tuning** | ❌ No query hints | ✅ `EXPLAIN ANALYZE`, index hints |
| **Complex joins** | ❌ Limited to Prisma relations | ✅ Arbitrary `JOIN`, subqueries |
| **JSONB querying** | ❌ Basic only | ✅ `properties->>'key'`, `jsonb_each()` |

> [!IMPORTANT]
> **Prisma is excellent for CRUD** (create user, fetch project, update workspace). But analytics queries are fundamentally different — they are read-heavy aggregations with time-series grouping, property-based breakdowns, and unique count estimations. Using Prisma's `groupBy` for these would result in multiple round-trips, N+1 problems, and inability to express the queries at all.

### 9.2 Hybrid Approach: Prisma for CRUD, Raw SQL for Analytics

```mermaid
graph TB
    subgraph "CRUD Operations → Prisma"
        CREATE["prisma.user.create()"]
        FIND["prisma.project.findMany()"]
        UPDATE["prisma.workspace.update()"]
        DELETE["prisma.apiKey.delete()"]
    end

    subgraph "Analytics Queries → Raw SQL"
        TREND["Event Trend<br/>DATE_TRUNC + GROUP BY"]
        TOP["Top Events<br/>GROUP BY event_name ORDER BY count"]
        UNIQUE["Unique Users<br/>COUNT(DISTINCT distinct_id)"]
        DAU["Daily Active Users<br/>DATE_TRUNC + COUNT(DISTINCT)"]
        BREAKDOWN["Property Breakdown<br/>properties->>key GROUP BY"]
    end

    TREND --> RAW["prisma.$queryRaw`...`"]
    TOP --> RAW
    UNIQUE --> RAW
    DAU --> RAW
    BREAKDOWN --> RAW
```

### 9.3 Example Analytics Queries

#### Event Trend (events over time)

```sql
SELECT
  DATE_TRUNC($1, e.timestamp) AS period,
  COUNT(*) AS count
FROM events e
WHERE e.project_id = $2
  AND e.event_name = $3
  AND e.timestamp >= $4
  AND e.timestamp <= $5
GROUP BY period
ORDER BY period ASC;

-- $1 = 'day' | 'hour' | 'week'
-- Returns: [{ period: "2026-06-17", count: 1200 }, ...]
```

#### Top Events

```sql
SELECT
  e.event_name,
  COUNT(*) AS count,
  COUNT(DISTINCT e.distinct_id) AS unique_users
FROM events e
WHERE e.project_id = $1
  AND e.timestamp >= $2
  AND e.timestamp <= $3
GROUP BY e.event_name
ORDER BY count DESC
LIMIT $4;
```

#### Daily Active Users

```sql
SELECT
  DATE_TRUNC('day', e.timestamp) AS day,
  COUNT(DISTINCT e.distinct_id) AS active_users
FROM events e
WHERE e.project_id = $1
  AND e.timestamp >= $2
  AND e.timestamp <= $3
  AND e.distinct_id IS NOT NULL
GROUP BY day
ORDER BY day ASC;
```

#### Property Breakdown

```sql
SELECT
  e.properties ->> $1 AS property_value,
  COUNT(*) AS count
FROM events e
WHERE e.project_id = $2
  AND e.event_name = $3
  AND e.timestamp >= $4
  AND e.timestamp <= $5
  AND e.properties ->> $1 IS NOT NULL
GROUP BY property_value
ORDER BY count DESC
LIMIT 20;

-- $1 = 'browser' → Returns: [{ property_value: "Chrome", count: 5400 }, ...]
```

### 9.4 Analytics Service Layer

```typescript
// analytics.service.ts — Conceptual structure

class AnalyticsService {
  constructor(private prisma: PrismaClient) {}

  // All methods use prisma.$queryRaw for aggregations
  async getOverview(projectId: string): Promise<OverviewData> { /* ... */ }
  async getEventTrend(params: TrendParams): Promise<TrendData[]> { /* ... */ }
  async getTopEvents(params: TopEventsParams): Promise<TopEvent[]> { /* ... */ }
  async getUniqueUsers(params: UniqueUsersParams): Promise<UniqueUserData[]> { /* ... */ }
  async getPropertyBreakdown(params: BreakdownParams): Promise<BreakdownData[]> { /* ... */ }
}
```

> [!TIP]
> **Future optimization**: For frequently-accessed dashboard overview data, materialize the results into a `project_stats` table updated by a cron job or BullMQ worker. This avoids running expensive COUNT queries on every dashboard load. In Phase 1, the queries are fast enough with proper indexes for < 10M events.

---

## 10. AI Layer Design (Phase 1B — Post-MVP)

> [!NOTE]
> AI Insights is **not included in Phase 1 MVP**. The schema (AiConversation, AiMessage) is created in the initial migration for forward compatibility, but the AI module backend + frontend is built in **Phase 1B** after the core analytics platform is stable.

### 10.1 Constrained Pipeline — NOT an Open Agent

> [!WARNING]
> An open-ended AI agent that can run arbitrary SQL or browse raw events is dangerous:
> - **Unpredictable costs**: An agent might issue 50 queries to answer one question
> - **Data leakage**: Raw events contain PII (IPs, user agents, page URLs)
> - **Hallucination risk**: An unbounded agent has more room to fabricate data
> - **Debugging nightmare**: Non-deterministic query paths are impossible to audit
>
> Instead, PulseIQ uses a **constrained pipeline**: Question → Intent → Pre-built Query → Aggregated Data → Gemini Summary.

### 10.2 Architecture

```mermaid
graph TB
    USER["User Question<br/>'What was our most popular feature last week?'"]
    
    INTENT["Intent Detector<br/>Classify into known intent categories"]
    
    subgraph "Intent Categories"
        I1["TREND: 'How did X change over time?'"]
        I2["TOP_EVENTS: 'What are the most common events?'"]
        I3["USER_COUNT: 'How many users did X?'"]
        I4["COMPARISON: 'Compare X vs Y'"]
        I5["BREAKDOWN: 'Break down X by property'"]
        I6["GENERAL: 'What should I focus on?'"]
    end

    QUERY["Analytics Query Builder<br/>Maps intent → pre-built SQL query<br/>with parameterized filters"]
    
    DATA["Aggregated Data Retrieval<br/>Execute query → tabular result"]
    
    CONTEXT["Context Assembly<br/>• Project name & date range<br/>• Aggregated numbers (NOT raw events)<br/>• Event schema (names + properties)"]
    
    GEMINI["Gemini API<br/>System prompt + context + question"]
    
    RESPONSE["Structured Response<br/>• Natural language summary<br/>• Key metrics highlighted<br/>• Optional: chart suggestion"]

    USER --> INTENT
    INTENT --> I1 & I2 & I3 & I4 & I5 & I6
    I1 & I2 & I3 & I4 & I5 & I6 --> QUERY
    QUERY --> DATA
    DATA --> CONTEXT
    CONTEXT --> GEMINI
    GEMINI --> RESPONSE
```

### 10.3 Intent Detection

Intent detection in MVP is **keyword-based + Gemini-assisted**, not a separate ML model:

```typescript
// ai.service.ts — Intent detection (conceptual)

const INTENT_PATTERNS = {
  TREND:       /trend|over time|daily|weekly|growth|change|increase|decrease/i,
  TOP_EVENTS:  /top|popular|most common|frequently|highest/i,
  USER_COUNT:  /how many users|unique users|active users|user count/i,
  COMPARISON:  /compare|versus|vs|difference between/i,
  BREAKDOWN:   /break down|by browser|by country|by device|split by/i,
  GENERAL:     /.*/  // Fallback — ask Gemini to summarize overview data
};
```

If keyword matching fails or is ambiguous, the question + event schema is sent to Gemini with a **classification prompt** that asks it to pick from the fixed intent categories. Gemini never sees raw data during classification.

### 10.4 What Gemini Receives (Context)

```json
{
  "system_prompt": "You are PulseIQ Analytics Assistant. You help product teams understand user behavior. Respond with clear, data-driven insights. Reference specific numbers. If the data is insufficient, say so honestly.",
  
  "context": {
    "project_name": "MyApp Production",
    "date_range": "2026-06-16 to 2026-06-23",
    "event_schema": ["page_view", "button_click", "signup", "purchase"],
    "aggregated_data": {
      "intent": "TOP_EVENTS",
      "result": [
        { "event_name": "page_view", "count": 15432, "unique_users": 3201 },
        { "event_name": "button_click", "count": 8721, "unique_users": 2890 },
        { "event_name": "signup", "count": 342, "unique_users": 342 },
        { "event_name": "purchase", "count": 89, "unique_users": 87 }
      ]
    }
  },
  
  "user_question": "What was our most popular feature last week?"
}
```

> [!IMPORTANT]
> **Gemini NEVER receives**: raw event rows, IP addresses, individual user data, or `properties` JSONB contents. Only aggregated counts and top-level event names.

### 10.5 AI Guardrails

| Guardrail | Implementation |
|---|---|
| **Fixed intents only** | Questions are mapped to pre-built queries — no arbitrary SQL |
| **Aggregated data only** | Gemini sees counts and summaries, never raw event records |
| **Token budget** | Max 3000 input tokens, 1500 output tokens per request |
| **Rate limit** | 20 AI requests/user/hour |
| **Conversation depth** | Last 5 messages included for context, older ones summarized |
| **Cost logging** | Token counts stored in `AiMessage.metadata` for billing visibility |
| **Timeout** | 15 second timeout on Gemini API calls; graceful error on timeout |
| **Content filtering** | Response is passed through a basic sanitizer before returning |

### 10.6 Example AI Flow

```
User: "What are my most active users doing?"

1. Intent Detection → USER_COUNT + GENERAL (compound)
2. Query Builder:
   a. Get top 10 distinct_ids by event count (last 7 days)
   b. Get top events for those users (aggregated)
3. Context Assembly:
   {
     "top_users": [
       { "distinct_id": "user_123", "event_count": 892, "last_seen": "2h ago" },
       { "distinct_id": "user_456", "event_count": 654, "last_seen": "1d ago" }
     ],
     "their_top_events": [
       { "event": "dashboard_view", "count": 450 },
       { "event": "report_export", "count": 230 }
     ]
   }
4. Gemini Summary:
   "Your most active users (top 10) are power users of the dashboard and reporting features.
    User user_123 leads with 892 events in the last 7 days, primarily viewing dashboards
    and exporting reports. This suggests your analytics features are driving engagement.
    Consider adding more export formats or dashboard templates."
```

---

## 11. Backend Layer Architecture


### 11.1 Pragmatic Layering — Repository Pattern Review

The classic enterprise pattern:

```
Controller → Service → Repository → Database
```

**For a solo developer, the Repository layer is overhead in most modules.** Here's why:

| Factor | With Repository | Without Repository |
|---|---|---|
| **Files per module** | 5 (route, controller, service, repository, validator) | 4 (route, controller, service, validator) |
| **Indirection** | Service calls Repository method that wraps a Prisma call | Service calls Prisma directly |
| **Testability** | Can mock Repository | Can mock Prisma (with `jest.mock`) |
| **Value-add** | Repository adds abstraction over ORM | Prisma IS already the abstraction over SQL |
| **When it helps** | Complex queries, multiple data sources, caching layer | Simple CRUD with Prisma |

### 11.2 Recommended Architecture

```mermaid
graph LR
    subgraph "Most Modules (Auth, Workspaces, Projects, Events)"
        C1["Controller"] --> S1["Service<br/>(Prisma direct)"]
    end

    subgraph "Analytics Module (Complex Queries)"
        C2["Controller"] --> S2["Service<br/>(Raw SQL via $queryRaw)"]
    end

    subgraph "AI Module (External Integration)"
        C3["Controller"] --> S3["Service<br/>(Orchestrates Prisma + Gemini)"]
    end
```

**Rule of thumb:**

| Module | Use Repository? | Reasoning |
|---|---|---|
| Auth | ❌ No | Simple `findUnique`, `create` — Prisma is sufficient |
| Workspaces | ❌ No | Standard CRUD |
| Projects | ❌ No | Standard CRUD |
| Events (CRUD) | ❌ No | `createMany`, `findMany` with pagination |
| Analytics | ⚠️ **Encapsulate raw SQL** | Raw SQL queries should be in the service, but well-organized in named methods. If the file grows beyond ~300 lines, extract a `analytics.queries.ts` file for the raw SQL strings. |
| AI | ❌ No | Service orchestrates Gemini + analytics calls |

> [!TIP]
> **If you later need to swap Prisma for Drizzle, or add a caching layer**, you can introduce repositories surgically for just the modules that need it. Don't pre-build abstractions for hypothetical futures.

### 11.3 Final Module Structure (Per Module)

```
modules/
├── auth/
│   ├── auth.routes.ts          # Route definitions + middleware binding
│   ├── auth.controller.ts      # Parse req, call service, send res
│   ├── auth.service.ts         # Business logic + Prisma calls
│   └── auth.validator.ts       # Zod schemas (import from shared-types)
├── workspaces/
│   ├── workspaces.routes.ts
│   ├── workspaces.controller.ts
│   ├── workspaces.service.ts
│   └── workspaces.validator.ts
├── projects/
│   ├── projects.routes.ts
│   ├── projects.controller.ts
│   ├── projects.service.ts
│   └── projects.validator.ts
├── events/
│   ├── events.routes.ts
│   ├── events.controller.ts
│   ├── events.service.ts
│   └── events.validator.ts
├── analytics/
│   ├── analytics.routes.ts
│   ├── analytics.controller.ts
│   ├── analytics.service.ts    # Contains raw SQL via $queryRaw
│   ├── analytics.queries.ts    # Optional: extracted SQL query strings
│   └── analytics.validator.ts
└── ai/
    ├── ai.routes.ts
    ├── ai.controller.ts
    ├── ai.service.ts           # Orchestrates intent → query → Gemini
    ├── ai.prompts.ts           # System prompt templates
    └── ai.validator.ts
```

### 11.4 Layer Responsibilities (Final)

| Layer | What it does | What it does NOT do |
|---|---|---|
| **Route** | Defines HTTP method + path; binds middleware (auth, validate) | No logic |
| **Controller** | Extracts params/body from `req`; calls service; calls `sendSuccess`/`sendError` | No business logic, no DB access |
| **Service** | All business logic; Prisma queries; external API calls; orchestration | No `req`/`res` access |
| **Validator** | Zod schemas for request body/params/query | No logic — pure schemas (imported from `shared-types` where possible) |
| **Middleware** | Cross-cutting: auth verification, rate limiting, error handling | No business logic |

---

## 12. Audit Log Architecture

### 12.1 Purpose

Audit logs provide a tamper-evident record of all significant actions within a workspace. This is critical for:
- **B2B compliance**: SOC 2, GDPR accountability requirements
- **Team transparency**: "Who revoked the API key?" becomes answerable
- **Debugging**: Trace operational issues to specific user actions
- **Interview signal**: Demonstrates security-conscious engineering

### 12.2 What Gets Logged

| Resource Type | Actions Logged | Captured Data |
|---|---|---|
| `workspace` | CREATE, UPDATE, DELETE | Name changes, settings changes |
| `project` | CREATE, UPDATE, DELETE | Name, description, timezone changes |
| `api_key` | CREATE, REVOKE | Key prefix (never full key), label |
| `member` | INVITE, UPDATE (role change), DELETE (remove) | Email, old role → new role |

### 12.3 Implementation Pattern

```typescript
// Audit log helper — called from services after successful mutations
class AuditService {
  async log(params: {
    workspaceId: string;
    userId: string;
    action: AuditAction;
    resourceType: string;
    resourceId: string;
    oldValue?: object;
    newValue?: object;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    // Fire-and-forget: audit log failure must NOT fail the main operation
    await this.prisma.auditLog.create({ data: params }).catch(err => {
      logger.error('Audit log write failed', err);
    });
  }
}
```

### 12.4 Design Decisions

| Decision | Rationale |
|---|---|
| **Write-only, append-only** | Audit logs are never updated or deleted (immutability) |
| **Fire-and-forget** | Audit log failure must not break the main operation |
| **Workspace-scoped** | All logs belong to a workspace — never leak across tenants |
| **No event data** | Audit logs track *platform operations* (CRUD), not *product events* (SDK data) |
| **JSONB for old/new values** | Flexible schema for different resource types |
| **No retention limit in MVP** | Audit logs are small; add archival in Phase 3 if needed |

### 12.5 API Endpoints

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/workspaces/:wId/audit-logs` | Paginated audit log | JWT + WS Admin |
| `GET` | `/workspaces/:wId/audit-logs?resource_type=api_key` | Filter by resource type | JWT + WS Admin |

> [!NOTE]
> Audit log viewing is restricted to **Admin and Owner** roles. Regular members and viewers cannot access audit trails.

---

## 13. Deployment Architecture

### 12.1 Phase 1 — Local Development (MVP)

```mermaid
graph TB
    subgraph "Developer Machine"
        TURBO["turbo dev<br/>(runs all apps)"]
        VITE["apps/web — Vite<br/>:5173"]
        EXPRESS["apps/api — Express<br/>:3000"]
        PG_LOCAL["PostgreSQL<br/>:5432<br/>(Docker or local install)"]
    end

    TURBO --> VITE
    TURBO --> EXPRESS
    VITE -->|"Proxy /api → :3000"| EXPRESS
    EXPRESS --> PG_LOCAL
```

### 12.2 Phase 2 — Docker Compose (Staging)

```mermaid
graph TB
    subgraph "Docker Compose Stack"
        NGINX["Nginx<br/>(Reverse Proxy + Static)"]
        API_C["API Container<br/>(Node.js)"]
        PG_C["PostgreSQL Container"]
    end

    INTERNET["Browser"] --> NGINX
    NGINX -->|"/ → static"| STATIC["Built React SPA"]
    NGINX -->|"/api → proxy"| API_C
    API_C --> PG_C
```

### 12.3 Phase 3 — Production (Cloud)

```mermaid
graph TB
    subgraph CDN["CDN (Vercel / Cloudflare)"]
        STATIC["Static SPA Assets"]
    end

    subgraph Compute["Compute (Railway / Render / Fly.io)"]
        API_1["API Instance"]
        API_2["API Instance"]
        WORKER["Worker Instance<br/>(Future: BullMQ)"]
    end

    subgraph Data["Managed Data"]
        PG_MANAGED["PostgreSQL<br/>(Supabase / Neon / RDS)"]
        REDIS_M["Redis<br/>(Upstash)<br/>⏳ Future"]
    end

    BROWSER["Browser"] --> CDN
    CDN --> STATIC
    BROWSER -->|"/api/*"| LB["Load Balancer"]
    LB --> API_1 & API_2
    API_1 & API_2 --> PG_MANAGED
    API_1 & API_2 -.-> REDIS_M
    WORKER -.-> REDIS_M
    WORKER -.-> PG_MANAGED
```

---

## 14. Future Design Notes

### 14.1 Project Environments (Future — Phase 2+)

> [!NOTE]
> This is a **design note for future implementation**. It is NOT part of Phase 1 MVP.

#### Problem

In production usage, teams need separate environments per project (Development, Staging, Production) to avoid polluting analytics data during development and testing.

#### Proposed Model

```prisma
// Future: ProjectEnvironment model
model ProjectEnvironment {
  id          String   @id @default(uuid()) @db.Uuid
  projectId   String   @map("project_id") @db.Uuid
  name        String   // "development" | "staging" | "production"
  slug        String   // "dev" | "staging" | "prod"
  createdAt   DateTime @default(now()) @map("created_at")

  project  Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  apiKeys  ApiKey[]
  events   Event[]

  @@unique([projectId, slug])
  @@map("project_environments")
}
```

#### Impact Analysis

| Component | Change Required |
|---|---|
| **API Key** | Add `environmentId` FK; keys are scoped to an environment |
| **Event** | Add `environmentId` FK; events are tagged by environment |
| **Analytics queries** | Filter by `environment_id` in all aggregations |
| **SDK** | No change needed — the API key implicitly determines the environment |
| **Dashboard UI** | Add environment selector dropdown |
| **Migration** | Create default "production" environment for all existing projects; re-link existing API keys and events |

#### Why Defer?

- Adds complexity to every query (extra WHERE clause)
- MVP users likely have a single environment
- Can be added non-destructively later with a migration that creates default environments
- The API key already provides implicit environment scoping — just need to formalize it

#### Migration Strategy (When Implemented)

1. Create `project_environments` table
2. For each existing project, create a "production" environment
3. Add `environment_id` column (nullable) to `api_keys` and `events`
4. Backfill: set all existing records to the "production" environment
5. Make `environment_id` NOT NULL
6. Update all queries

---

## 15. Bottlenecks, Tradeoffs & Architectural Challenges

### 13.1 Remaining Architectural Risks

| Risk | Severity | Mitigation | When to Address |
|---|---|---|---|
| **Events table unbounded growth** | 🔴 High | Monthly partitioning on `timestamp`; 90-day data retention policy; eventual ClickHouse migration | After 10M rows |
| **Synchronous ingestion latency** | 🟡 Medium | Acceptable for MVP (PostgreSQL `createMany` handles hundreds/sec). Add BullMQ queue when p99 latency > 200ms | Phase 2 |
| **Analytics query on hot path** | 🟡 Medium | Proper indexes (see §4.4). Future: materialized stats table + Redis caching | Phase 2 |
| **Single Prisma connection pool** | 🟡 Medium | Default pool size (10) is fine for solo dev. Add PgBouncer when running multiple API instances | Phase 3 |
| **Gemini API latency (2-5s)** | 🟢 Low | Stream responses; show loading indicator; cache repeated queries | Phase 1 (accept the latency) |
| **No read replica** | 🟢 Low | Single PostgreSQL instance is fine for MVP. Add read replica when analytics queries slow down writes | Phase 3 |

### 13.2 Design Tradeoffs

| Decision | What We Chose | What We Sacrificed | Why |
|---|---|---|---|
| Modular monolith | Velocity, simplicity | Independent deployment of modules | Solo dev can't maintain microservices |
| PostgreSQL for analytics | Single DB, ACID | Columnar query performance | Good enough until 10M events; simpler ops |
| JWT (stateless) | No Redis dependency | Instant token revocation | Accept 15-min window for revoked tokens |
| Client-side batching | Fewer HTTP requests | Sub-second ingestion latency | Analytics doesn't need real-time |
| Raw SQL for analytics | Full SQL power | Type safety, ORM convenience | Prisma can't express analytics queries |
| No repository layer | Fewer files, faster dev | Database abstraction portability | Prisma IS the abstraction; can add later |
| Turborepo monorepo | Shared types, build caching | Slight setup complexity | 15-min investment pays off immediately |
| Constrained AI pipeline | Predictable, auditable | Open-ended analytics questions | Safer, cheaper, debuggable |

### 13.3 Self-Challenge: Remaining Flaws

| Potential Flaw | Assessment | Recommendation |
|---|---|---|
| **No email verification** | Acceptable for MVP; add in Phase 2 with magic links or OTP | Defer |
| **No password reset flow** | Needed before public launch | Add in Phase 2 |
| **No invite system email** | Workspace member invites need a notification mechanism | Can use simple invite codes in MVP; add email in Phase 2 |
| **Audit log** | ✅ Included in Phase 1 MVP | AuditLog model with workspace-scoped, append-only design |
| **API key rotation without downtime** | Currently, revoking a key breaks the SDK immediately | Allow multiple active keys; add `expires_at` field | 
| **No webhook/export** | Product teams may want to pipe events elsewhere | Phase 3+ feature |
| **TrackedUser `traits` validation** | JSONB accepts anything — could lead to bloated records | Add max 50 keys, max 1KB limit per traits object |
| **JSONB indexing cost** | GIN index on `properties` has write overhead | Acceptable at MVP scale; monitor |

---

## 16. MVP Roadmap & Execution Plan

### Phase Overview

| Phase | Scope | Focus |
|---|---|---|
| **Phase 1A — MVP** | Auth, Workspaces, Projects, API Keys, SDK, Events, Audit Logs, Dashboard, Events Explorer | Core platform |
| **Phase 1B — Post-MVP** | AI Insights (Gemini), AI Chat UI, Conversation Management | AI layer |
| **Phase 2 — Depth** | Funnels, Property Breakdowns, Event Export, Email Flows, Redis Caching, Project Environments | Analytics depth |
| **Phase 3 — Scale** | BullMQ, Real-Time (WebSocket), Table Partitioning, Docker Production | Performance & ops |
| **Phase 4 — Polish** | CI/CD, Monitoring (Sentry), Usage Limits, Public Docs, Landing Page | Production-ready |

---

### Phase 1A MVP — Step-by-Step Execution Order

> [!IMPORTANT]
> Each step depends on the one before it. This is the exact build sequence optimized for zero rework.
> AI Insights (Step 16 in v2) has been moved to **Phase 1B**.

---

#### Step 1: Monorepo & Tooling Setup
**Creates the skeleton for everything else.**

- Initialize pnpm workspace with `pnpm-workspace.yaml`
- Create `turbo.json` with `build`, `dev`, `lint`, `type-check` pipelines
- Create root `package.json` with workspace scripts
- Create `packages/shared-types/` with `package.json`, `tsconfig.json`, and initial type stubs
- Create `.env.example` with all required vars
- Setup shared ESLint + Prettier config
- Create `README.md`
- **Verify**: `pnpm install` runs; `turbo build` succeeds (empty builds)

---

#### Step 2: Backend Foundation (`apps/api`)
**Express app that compiles and runs — no features yet.**

- Initialize `apps/api/` with `package.json`, `tsconfig.json`
- Install dependencies: `express`, `cors`, `helmet`, `bcryptjs`, `jsonwebtoken`, `zod`, `pino`
- Create `src/config/env.ts` — Zod-validated environment variables
- Create `src/config/database.ts` — Prisma client singleton
- Create `src/app.ts` — Express app factory (middleware stack: CORS, Helmet, body-parser, rate limiter)
- Create `src/index.ts` — `app.listen()` entry
- Create `src/shared/errors/AppError.ts` — typed error class with code + status
- Create `src/middleware/errorHandler.middleware.ts` — global error handler
- Create `src/middleware/validate.middleware.ts` — generic Zod validation middleware
- Create `src/shared/helpers/response.ts` — `sendSuccess()`, `sendError()` helpers
- **Verify**: `pnpm dev` starts Express on :3000; `GET /health` returns `{ status: "ok" }`

---

#### Step 3: Database Schema & Migrations
**All tables created — no application logic yet.**

- Write complete `prisma/schema.prisma` (all models from Section 5)
- Run `prisma migrate dev --name init` to create initial migration
- Write `prisma/seed.ts` with test data (user, workspace, project, API key)
- **Verify**: `prisma studio` shows all tables; seed data visible

---

#### Step 4: Shared Types Package (`packages/shared-types`)
**The type contract between frontend and backend.**

- Define Zod schemas for all request/response types:
  - `auth.schema.ts` (register, login request/response)
  - `workspace.schema.ts` (create, update)
  - `project.schema.ts` (create, update)
  - `event.schema.ts` (ingest single, ingest batch, identify)
  - `analytics.schema.ts` (trend params, overview response)
  - `ai.schema.ts` (message request/response)
- Export TypeScript types derived from Zod schemas (`z.infer<>`)
- Build step outputs `.d.ts` + `.js`
- **Verify**: Import types in both `apps/api` and (later) `apps/web` — TypeScript compiles

---

#### Step 5: Auth Module
**Users can register, login, and get a JWT.**

- Create `modules/auth/auth.validator.ts` — import schemas from `shared-types`
- Create `modules/auth/auth.service.ts` — register (hash pw, create user + default workspace), login (verify pw, sign JWT), refresh, me
- Create `modules/auth/auth.controller.ts`
- Create `modules/auth/auth.routes.ts`
- Create `middleware/auth.middleware.ts` — verify JWT → `req.user`
- **Verify**: Register → Login → `GET /auth/me` returns user data (Postman/curl)

---

#### Step 6: Workspace Module
**Users can create and manage workspaces.**

- Create full module (routes, controller, service, validator)
- Implement CRUD + member management
- Implement `requireWorkspaceRole` middleware (checks `WorkspaceMember` role)
- **Verify**: Create workspace → Invite member → List members (Postman)

---

#### Step 7: Project Module
**Workspaces can contain projects.**

- Create full module (routes, controller, service, validator)
- Projects scoped under workspace routes
- Implement slug generation (from project name)
- **Verify**: Create project under workspace → List projects (Postman)

---

#### Step 8: API Key Module
**Projects get API keys for SDK authentication.**

- Add API key creation to project service (or separate module)
- Generate key: `pk_live_` + 32-char random hex
- Store SHA-256 hash + 8-char prefix
- Return full key only on creation
- Create `middleware/apiKey.middleware.ts` — hash incoming key, lookup, attach `req.project`
- **Verify**: Create API key → Use in `x-api-key` header → Middleware resolves project

---

#### Step 9: Event Ingestion Module
**SDK can send events that get stored.**

- Create full module (routes, controller, service, validator)
- Implement single + batch ingest with idempotent insert (`ON CONFLICT DO NOTHING`)
- Implement `POST /events/identify` — upsert `TrackedUser`
- Implement rate limiting on ingestion endpoints
- **Verify**: POST batch of 10 events → Verify in database; POST same batch again → 0 accepted, 10 duplicates

---

#### Step 10: SDK Development (`packages/sdk`)
**The JavaScript library customers install.**

- Setup project with TypeScript + Rollup (ESM + UMD builds)
- Implement `PulseIQ` class with full public API
- Implement Identity Manager (anonymous → identified flow, localStorage)
- Implement Session Tracker (UUID per session, timeout detection)
- Implement Device Enricher (browser, OS, screen)
- Implement Event Queue (in-memory, flush by timer/size/unload)
- Implement HTTP Transport (fetch, retry with backoff, sendBeacon on unload)
- Implement `enableAutoPageView()` (pushState + popstate)
- Build and test against local backend
- **Verify**: HTML test page → Open devtools → See events flowing to local API → Check database

---

#### Step 11: Frontend Foundation (`apps/web`)
**React SPA that compiles and renders a shell.**

- Initialize with Vite + React + TypeScript
- Install Tailwind CSS + configure
- Install & initialize Shadcn UI
- Setup React Router with auth + app layouts
- Create Axios API client with JWT interceptor (auto-refresh on 401)
- Setup TanStack Query provider
- Setup Zustand stores (auth, workspace)
- Build app shell: Sidebar + Header + WorkspaceSwitcher + main content `<Outlet />`
- **Verify**: `pnpm dev` shows login page; app shell renders after login

---

#### Step 12: Auth UI
**Users can register, login, and logout.**

- Build Login page (React Hook Form + Zod + Shadcn form components)
- Build Register page
- Implement auth flow: login → store JWT → redirect → protected routes
- Implement logout: clear tokens → redirect to login
- Create `useAuth()` hook
- **Verify**: Full auth flow works in browser

---

#### Step 13: Workspace & Project UI
**Users can manage workspaces and projects.**

- Build Workspaces list page (cards) with create modal
- Build Workspace switcher in sidebar
- Build Projects list page under active workspace
- Build Create Project modal
- Build Project settings page with API key management (create, list masked, revoke)
- **Verify**: Full workspace → project → API key flow in browser

---

#### Step 14: Analytics Backend
**Dashboard data endpoints.**

- Create analytics module with raw SQL queries:
  - `GET /analytics/overview` — total events (24h, 7d, 30d), unique users, top events
  - `POST /analytics/trend` — time-series event counts
  - `POST /analytics/top-events` — top N events by count
  - `POST /analytics/unique-users` — unique users over time
- **Verify**: Seed 10,000 events with faker → Hit endpoints → Valid aggregated data

---

#### Step 15: Dashboard & Events Explorer UI
**The core analytics interface.**

- Build Dashboard page:
  - MetricCards (total events, unique users, 24h/7d/30d)
  - Events trend line chart (Recharts)
  - Top events bar chart
  - Unique users over time chart
- Build Events Explorer page:
  - Paginated events table (TanStack Table)
  - Filters: event name, date range
  - Event detail drawer/modal
- **Verify**: End-to-end: SDK sends events → Dashboard shows real-time(ish) charts

---

#### Step 16: End-to-End Testing & Polish
**Make it production-presentable.**

- Full integration test: Register → Create workspace → Create project → Get API key → Install SDK in test page → Send events → View dashboard → Check audit log
- Add loading skeletons and empty states to all pages
- Add error boundaries and toast notifications
- Responsive layout check (desktop focus, basic mobile)
- Create `docker-compose.yml` for local PostgreSQL
- Write `docs/sdk/getting-started.md`
- Update `README.md` with setup instructions
- **Verify**: Cold clone → `pnpm install` → `docker compose up -d` (PG) → `pnpm dev` → Full working app

---

### Phase 1B — AI Insights (Post-MVP)

> [!NOTE]
> Phase 1B begins only after Phase 1A is fully functional and stable.

#### Step 1B-1: AI Backend Module
- Create AI module on backend:
  - Intent detection (keyword + Gemini classification)
  - Pre-built analytics queries per intent
  - Context assembly (aggregated data only)
  - Gemini API integration with prompt templates
  - Conversation CRUD
- **Verify**: `POST /ai/conversations/:id/messages` returns Gemini-powered response

#### Step 1B-2: AI Chat UI
- Build AI Insights page on frontend:
  - Chat interface with message history
  - Loading states for AI responses
  - Display formatted text + metric highlights
  - Conversation list sidebar
- **Verify**: Ask "What are my top events?" → Get meaningful AI response with real data

---

## 17. Architecture Approval Summary

> **Architecture Status: ✅ FROZEN — Approved for Implementation**

### What Was Designed

| # | Component | Status |
|---|---|---|
| 1 | High-Level Architecture (Modular Monolith) | ✅ Finalized |
| 2 | Low-Level Architecture (Frontend + Backend layers) | ✅ Finalized |
| 3 | Monorepo Structure (Turborepo, `apps/` + `packages/`) | ✅ Finalized |
| 4 | Database ER Design (9 tables, 1 join table) | ✅ Finalized |
| 5 | Prisma Schema (complete with all indexes and constraints) | ✅ Finalized |
| 6 | API Design (30+ endpoints, 7 domains) | ✅ Finalized |
| 7 | SDK Design (public API, session lifecycle, identity flow) | ✅ Finalized |
| 8 | Event Ingestion Flow (sync MVP + async future) | ✅ Finalized |
| 9 | Analytics Service (hybrid Prisma + raw SQL) | ✅ Finalized |
| 10 | AI Layer (constrained pipeline — Phase 1B) | ✅ Finalized |
| 11 | Backend Layering (Controller → Service → Prisma, no repo) | ✅ Finalized |
| 12 | Audit Log Architecture | ✅ Finalized |
| 13 | Deployment Architecture (local → Docker → cloud) | ✅ Finalized |
| 14 | Project Environments (future design note) | 📋 Documented |

### Key Decisions Locked

| Decision | Locked Value |
|---|---|
| Package manager | **pnpm** |
| Monorepo tool | **Turborepo** |
| Multi-tenancy | **Workspace-based** (User → Workspace → Project) |
| Backend layers | **Controller → Service → Prisma** (no repository) |
| Analytics queries | **Raw SQL via `$queryRaw`** (not Prisma `groupBy`) |
| AI architecture | **Constrained pipeline** (Intent → Query → Aggregation → Gemini) |
| AI phase | **Phase 1B** (post-MVP, not in initial build) |
| Event idempotency | **SDK-generated `event_id`** + `UNIQUE(project_id, event_id)` |
| Session tracking | **In-memory sessionId** with 30-min inactivity timeout |
| Audit logging | **Append-only, fire-and-forget**, workspace-scoped |
| Testing (MVP) | **Manual + Postman collection**; automated tests in Phase 2 |
| Hosting (recommended) | **Vercel (web) + Railway (api)** for MVP |

### Models (10 total)

`User` · `Workspace` · `WorkspaceMember` · `Project` · `ApiKey` · `Event` · `TrackedUser` · `AiConversation` · `AiMessage` · `AuditLog`

### Enums (3 total)

`WorkspaceRole` (OWNER, ADMIN, MEMBER, VIEWER) · `MessageRole` (USER, ASSISTANT) · `AuditAction` (CREATE, UPDATE, DELETE, INVITE, REVOKE)

### Index Review

| Category | Count | Notes |
|---|---|---|
| Event indexes | 7 | Includes GIN on properties, idempotency unique, event name list |
| Tracked user indexes | 2 | Unique on (project, distinct_id) + last_seen sorting |
| Auth/tenancy indexes | 6 | Includes partial index on active API keys |
| Audit log indexes | 3 | By workspace+time, user+time, resource |
| AI indexes | 2 | Conversation by project, messages by conversation |
| **Total** | **20** | All critical query paths covered |

### Build Order Summary (Phase 1A)

| Step | Component | Backend | Frontend | SDK |
|---|---|---|---|---|
| 1 | Monorepo Setup | — | — | — |
| 2 | Backend Foundation | ✅ | — | — |
| 3 | Database Schema | ✅ | — | — |
| 4 | Shared Types | ✅ | — | — |
| 5 | Auth Module | ✅ | — | — |
| 6 | Workspace Module | ✅ | — | — |
| 7 | Project Module | ✅ | — | — |
| 8 | API Key Module | ✅ | — | — |
| 9 | Event Ingestion | ✅ | — | — |
| 10 | SDK | — | — | ✅ |
| 11 | Frontend Foundation | — | ✅ | — |
| 12 | Auth UI | — | ✅ | — |
| 13 | Workspace & Project UI | — | ✅ | — |
| 14 | Analytics Backend | ✅ | — | — |
| 15 | Dashboard & Events UI | — | ✅ | — |
| 16 | E2E Testing & Polish | ✅ | ✅ | ✅ |

---

> [!CAUTION]
> **This architecture is now FROZEN.** Any changes beyond this point require a formal design review. Proceed to implementation.
