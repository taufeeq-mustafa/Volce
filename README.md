# Veloce

AI-powered project brief intake and estimation platform for software agencies. Clients submit project briefs, Gemini analyzes them automatically, and the team manages a sales pipeline from intake to close.

**Live:** [veloce.vercel.app](https://veloce.vercel.app)

---

## Getting Started

```bash
npm install
cp .env.example .env.local   # fill in your keys
npx prisma migrate dev
npx prisma db seed
npm run dev
```

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `NEXTAUTH_SECRET` | NextAuth session signing key |
| `NEXTAUTH_URL` | App base URL (e.g. `http://localhost:3000`) |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `GOOGLE_GENAI_MODEL_NAME` | Model ID (e.g. `gemini-2.5-flash`) |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
| `WEBHOOK_SECRET` | HMAC secret for inbound webhook verification |

### Seed Accounts

| Email | Password | Role |
|-------|----------|------|
| `admin@veloce.io` | `admin123` | Admin |
| `reviewer@veloce.io` | `review123` | Reviewer |

---

## Architecture

### Tech Stack

- **Framework:** Next.js 16 (App Router, React Server Components)
- **Database:** PostgreSQL via Neon (Prisma ORM)
- **Cache:** Upstash Redis (REST API)
- **Auth:** NextAuth v5 (credentials provider, JWT sessions)
- **AI:** Google Gemini 2.5 Flash (REST API)
- **Real-time:** Server-Sent Events (built-in Web API)
- **Drag-drop:** @hello-pangea/dnd
- **Deployment:** Vercel

---

### Data Model Decisions

The schema has four core models: `User`, `Brief`, `Analysis`, and `Event`.

**Why a separate `Analysis` table instead of columns on `Brief`?**
Analysis is optional and arrives asynchronously after the brief is created. Keeping it separate avoids nullable columns on `Brief` and makes the `PENDING → PROCESSING → COMPLETE / FAILED` state machine explicit. The `1:1` relation with cascade delete means no orphaned analyses.

**Why an `Event` table instead of mutable status fields?**
Every state change — stage transitions, assignments, notes, AI results — is appended as an immutable event row. This gives a full audit trail for free and means the stage timeline is a query, not reconstructed from diffs. The `payload: Json` field carries event-specific data (e.g. `{ from: "NEW", to: "UNDER_REVIEW" }`) without requiring separate columns per event type.

**Indexes:**
```
@@index([stage, createdAt])        -- Kanban groupBy + ordered fetches
@@index([assignedToId, stage])     -- Reviewer filtering
@@index([createdAt, id])           -- Cursor pagination (stable sort)
@@index([source])                  -- Analytics groupBy FORM vs WEBHOOK
@@index([briefId, createdAt])      -- Event timeline queries
```

Indexes were chosen to cover the exact query shapes used — no speculative indexes.

---

### Caching & Invalidation Strategy

Analytics aggregations (briefs by stage, category distribution, conversion rate, revenue pipeline) are expensive — they join `Brief` and `Analysis` across potentially thousands of rows and involve a raw `DATE_TRUNC` SQL query for monthly complexity trends.

**Strategy:** Cache the entire analytics payload in Redis under `analytics:v1` with a 5-minute TTL.

**Invalidation is targeted, not TTL-dependent:**

| Mutation | Why it busts the cache |
|----------|----------------------|
| `POST /api/briefs` | New brief changes stage counts and total |
| `POST /api/webhooks/intake` | Same as above |
| `PATCH /api/briefs/[id]` (stage change) | Stage distribution changes |
| `PATCH /api/briefs/[id]/override` | Complexity average changes |

The cache is busted synchronously before the response returns, so the next analytics request always reflects current state. TTL is a safety net, not the primary invalidation mechanism.

---

### AI Pipeline Design

```
Brief submitted
      │
      ▼
createBriefFromInput()  ──►  Brief row (stage: NEW) + STAGE_CHANGE event
      │
      ▼  (fire-and-forget, non-blocking)
triggerAnalysis(briefId)
      │
      ├─► Mark analysis PROCESSING
      │
      ├─► Call Gemini REST API
      │     • System instruction: structured JSON analyst
      │     • User prompt: title, description, budget, urgency
      │     • generationConfig: temperature 0.2, thinkingBudget 0
      │     • Response: { features, category, effortMin, effortMax, techStack, complexity }
      │
      ├─► Validate response with Zod schema
      │
      ├─ SUCCESS ──► Upsert Analysis (COMPLETE) + ANALYSIS_COMPLETE event
      │               └──► Broadcast SSE → Kanban card updates live
      │
      └─ FAILURE ──► Upsert Analysis (FAILED) + ANALYSIS_FAILED event
                      └──► Error message stored in event payload
                      └──► Admin can retry via /api/briefs/[id]/reanalyze
```

**Key decisions:**

- **Fire-and-forget:** `triggerAnalysis` is called without `await` so the POST `/api/briefs` response returns immediately (< 500ms). Analysis happens in the background.
- **Zod validation on AI output:** The raw text from Gemini is stripped of markdown fences, then a `{...}` regex extracts the JSON block in case Gemini wraps it in explanation text. The parsed object is validated against a strict Zod schema — if any field is wrong type or out of range, it fails loudly rather than saving bad data.
- **thinkingBudget: 0:** Gemini 2.5 Flash is a thinking model — without disabling thinking, its internal reasoning tokens consumed the entire output budget, leaving a truncated JSON response. Setting `thinkingBudget: 0` via the REST API disables this for a structured output use case where reasoning adds no value.
- **Graceful failure:** Analysis failure never crashes the brief creation flow. The UI surfaces the actual error message from the `ANALYSIS_FAILED` event payload, and admins can retry without re-submitting the brief.

---

### Real-Time Architecture

Server-Sent Events are used over WebSockets because SSE is unidirectional (server → client only), works on Vercel's Node.js runtime without additional infrastructure, and reconnects automatically in the browser.

An in-memory `Map<clientId, ReadableStreamDefaultController>` holds open connections. When a mutation occurs (stage change, analysis complete, new note), `broadcast()` serializes the event and pushes it to all connected clients. A 25-second keepalive ping prevents proxy timeouts.

**Optimistic UI:** Kanban drag-drop updates the local column state immediately, fires the PATCH request, and reverts on failure. The SSE broadcast then confirms the change to all other connected sessions.

---

### RSC vs. Client Component Decisions

- **Server components** handle all data fetching (pipeline page, brief detail, analytics). No `useEffect` data fetching.
- **Client components** are used only where browser APIs are required: drag-drop (`KanbanBoard`, `KanbanColumn`, `KanbanCard`), SSE subscription, form state (`LoginForm`, `IntakeForm`, `NewBriefModal`, `NotesThread`), and the active nav state (`DashboardNav` uses `usePathname`).
- The dashboard layout is a server component — auth check happens on the server before any HTML is sent.

---

### API Design

All routes use `export const dynamic = "force-dynamic"` to opt out of static generation (required because Prisma and Redis clients are instantiated at module level).

- **Rate limiting:** `POST /api/briefs` is rate-limited per IP. `POST /api/webhooks/intake` is rate-limited per payload hash to prevent replay attacks.
- **Webhook auth:** HMAC-SHA256 signature verified against `WEBHOOK_SECRET` before any processing.
- **Role enforcement:** `requireSession()` and `requireSession("ADMIN")` are called at the top of every handler. Reviewer access is further scoped to their assigned briefs at the data layer, not just the UI.
- **Atomic writes:** Stage changes and assignments use `prisma.$transaction([...])` to ensure the `Brief` update and `Event` creation are atomic.

---

## AI Tools Used During Development

This project was built with **Claude (claude-sonnet-4-6)** via Claude Code as the primary development assistant.

**What Claude was used for:**
- Scaffolding the initial Next.js app structure, Prisma schema, and API routes
- Writing the Kanban drag-drop logic with SSE integration
- Debugging the Gemini API integration (model naming, thinking token truncation, v1 vs v1beta endpoint differences)
- Fixing Vercel build failures (Prisma client generation, `force-dynamic` exports)
- Writing the `NewBriefModal` component and wiring it to the existing API

**What I owned and made decisions on:**
- Overall product scope and the two-role (Admin / Reviewer) model
- Choosing Neon + Upstash + Gemini as the free-tier infrastructure stack
- The event-sourcing approach for audit trails instead of mutable status fields
- Index selection based on actual query shapes
- The fire-and-forget AI analysis pattern to keep intake response times fast

**Where AI output was verified, not just trusted:**
- Every Prisma query was checked against the schema to confirm no N+1 issues
- The Gemini prompt was iterated several times after observing truncated outputs (thinking token issue)
- The caching invalidation logic was reviewed to ensure every mutation that affects analytics busts the cache

---

## What I'd Improve Given More Time

**1. Replace in-memory SSE with Redis Pub/Sub**
The current SSE broadcast uses an in-memory Map, which breaks on multi-instance deployments (each Vercel function instance has its own map). Using Redis Pub/Sub would make broadcasts work correctly across instances.

**2. Assignment UI in the dashboard**
Admins can currently assign briefs only via the API. A dropdown on the brief detail page to assign to a reviewer is the most obvious missing UI piece.

**3. Background job queue for AI analysis**
Fire-and-forget works but has no retry backoff, no dead-letter queue, and fails silently if the serverless function times out mid-analysis. A proper queue (e.g. Upstash QStash) would give retries, delays, and visibility into failed jobs.

**4. Pagination on the Kanban board**
The pipeline page currently loads all briefs in one query. With hundreds of briefs this becomes slow. Infinite scroll or windowed rendering per column would be needed at scale.

**5. Email notifications**
No emails are sent when a brief is submitted, assigned, or analyzed. Adding transactional email (Resend) would close the loop with clients and reviewers.

**6. Test coverage**
There are no automated tests. Integration tests against a real database (not mocks) covering the brief creation → analysis → stage change flow would be the highest-value addition.
