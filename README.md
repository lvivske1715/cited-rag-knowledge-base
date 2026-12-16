# Cited

**A multi-tenant RAG knowledge base for healthcare and legal teams.** Upload documents, ask questions in plain language, and get answers drawn **only** from your files. Every claim links to its source, and every citation is checked against what was actually retrieved. If the documents don’t contain the answer, Cited says so instead of making one up. Each organization sees only its own documents.

![An answer with three verified citations, each quoting the passage it came from](docs/screenshots/answer.png)

<sub>Shown in extractive mode (no API key), which quotes the best passages verbatim. With `ANTHROPIC_API_KEY` set, Claude writes the answer and cites it the same way.</sub>

```
cited/
├── backend/          Node + Express + TypeScript + Sequelize (PostgreSQL + pgvector)
│   ├── src/ingestion/  Parsers, chunker, embedding providers, indexing queue
│   ├── src/retrieval/  Hybrid search (pgvector + Postgres full-text, fused with RRF)
│   ├── src/answering/  Claude answers with native citations, citation verification
│   ├── src/quality/    Retrieval benchmark scoring (hit rate, MRR per search mode)
│   └── demo-documents/ Fictional healthcare & legal library used by the seed
├── client/           Next.js (App Router) + React 19 + Tailwind v4 + TanStack Query (feature-based)
├── docker/           Postgres init script (dev + test databases)
├── docs/screenshots/ Images used in this README
└── docker-compose.yml  Postgres with pgvector, plus the API and web images for the full stack
```

## Run it with Docker

The quickest way to try it needs only Docker:

```bash
cp .env.example .env      # set JWT_SECRET: `openssl rand -hex 32`, optionally ANTHROPIC_API_KEY
npm run up                # same as `docker compose up -d --build`
```

Open http://localhost:3000. The first start applies migrations, creates the two demo workspaces and indexes their libraries, which takes about a minute. The embedding model is built into the API image, so nothing is downloaded at runtime. `npm run down` stops the stack; data stays in the `cited-db` volume.

## Run it for development

Requirements:

- Node 20.19+
- Docker (for Postgres with pgvector), or your own PostgreSQL 15+ with the `vector` extension
- No API keys needed to run it: embeddings run locally, and without `ANTHROPIC_API_KEY` answers are extractive (verbatim quotes of the best passages, still cited and verified). Add a key for written answers from Claude.

### 1. Database

```bash
npm run db:up             # pgvector/pgvector:pg17 on localhost:5544 (creates `cited` and `cited_test`)
```

### 2. Backend

```bash
cd backend
cp .env.example .env      # set JWT_SECRET: `openssl rand -hex 32`, optionally ANTHROPIC_API_KEY
npm install
npm run db:setup          # migrations + two demo organizations with indexed libraries and golden questions
npm run dev               # http://localhost:4000
```

| Script | What it does |
| --- | --- |
| `npm run db:migrate` / `db:migrate:undo` | Apply / revert the last migration |
| `npm run db:seed` | Seed the demo organizations, users and document libraries |
| `npm run documents:reindex` | Re-embed every document (after switching embedding provider) |
| `npm run model:download` | Download the local embedding model ahead of time (the Docker build does this) |
| `npm test` | Integration tests against the `cited_test` database: auth, documents, chat, row-level security, and citation checks on the demo library |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm run build && npm start` | Production build |

### 3. Client

```bash
cd client
cp .env.example .env
npm install
npm run dev               # http://localhost:3000 (proxies /api → :4000)
```

## Demo workspaces

The seed creates two organizations that share nothing, each with a small library of **fictional** documents (a sepsis protocol, an anticoagulation formulary and a hand-hygiene policy for the clinic; a master services agreement, a litigation-hold procedure and a data-protection policy for the law firm). The sign-in screen offers one-click access to each:

| Organization | Industry | Accounts (password: `DEMO_PASSWORD`, default `demo-password`) |
| --- | --- | --- |
| Northwind Health | Healthcare | `dr.patel@northwind.health` (admin), `nurse.kim@northwind.health` |
| Harbor & Vale LLP | Legal | `m.okafor@harborvale.law` (admin), `l.brennan@harborvale.law` |

The first seed downloads the local embedding model (~33 MB) into `backend/.cache/models`; after that, indexing runs offline.

## Document ingestion

1. **Upload:** PDF, DOCX, TXT or Markdown, up to 10 files at a time (20 MB each by default). The type is checked from the file’s content, not only its extension, and the same file can’t be added twice to one library.
2. **Parse:** PDFs page by page (so citations can point to a page), DOCX with its headings preserved, Markdown and plain text as-is.
3. **Chunk:** split at section headings, then at sentence boundaries, into passages of ~1,000 characters. Neighbouring passages overlap by a sentence or two, and a sentence broken by a page break is joined back together. Running footers such as “Page 2 of 5” are dropped.
4. **Embed and index:** each passage (with its heading) becomes a 384-dimension vector in pgvector (HNSW index), plus a weighted `tsvector` for exact-term search.

Indexing runs in a background queue inside the API; the database status (`queued → processing → ready | failed`) is the source of truth, so interrupted work resumes after a restart.

| `EMBEDDINGS_PROVIDER` | Model | Needs |
| --- | --- | --- |
| `local` (default) | `bge-small-en-v1.5`, quantized, runs in-process | nothing |
| `openai` | `text-embedding-3-small` at 384 dimensions | `OPENAI_API_KEY` |

Every chunk records the model that embedded it, so vectors from different models are never compared.

## Answers and citations

1. **Retrieve.** The question is embedded and matched against the organization’s passages two ways: nearest neighbours in pgvector and a full-text search that matches any of the question’s terms. The two rankings are fused with Reciprocal Rank Fusion and the top 8 passages are kept. Both searches filter by organization before ranking. A follow-up question is searched together with the previous one, so “and for children?” still finds the right section.
2. **Answer.** The passages go to Claude as `search_result` blocks with citations enabled, each split into sentences, so a citation points at the exact sentences used. The system prompt allows only facts from those passages, requires a citation on every factual sentence, and asks for a fixed “I couldn’t find this in your documents.” when they don’t answer the question. The answer streams to the browser over server-sent events.
3. **Verify.** Every citation is checked before it’s shown: it must point at a passage retrieved for this question, and the quoted text must equal that passage’s sentences. Anything else is dropped and counted. An answer with no verified citation is stored and shown as “not in your documents”.
4. **Show.** Each sentence carries footnote numbers. Hovering one highlights the sentence it supports and its source. Each source lists the document, section, page and the exact quoted text, and links to the passage in the document view.

![The cited passage highlighted in its document, next to a note on how the document was indexed](docs/screenshots/passage.png)

| `ANSWER_PROVIDER` | What answers | Needs |
| --- | --- | --- |
| `anthropic` (default when `ANTHROPIC_API_KEY` is set) | `ANTHROPIC_MODEL`, default `claude-opus-5-5`, with server-side refusal fallback | `ANTHROPIC_API_KEY` |
| `extractive` (default otherwise, and in tests) | Quotes the best full-text matches verbatim, cited the same way | nothing |

Conversations are saved per user, with every answer’s citations, the passages that were retrieved and their scores, the model and the response time.

## Search quality

The **Search quality** page measures both halves of a RAG system, per organization.

**Live answer metrics** come from real questions over the last 7, 30 or 90 days: how many were answered with citations, how many the documents didn't cover, how many citations failed verification, and median and 90th-percentile answer time. Charts show questions per day by outcome, the search rank of every cited passage (if answers only ever cite the top 3, fewer passages would do), and the most-cited documents. They are organization-wide totals only, since conversations are private.

**The retrieval benchmark** scores search against **golden questions**: questions a team really asks, each labelled with the document and section that should answer it. Labels name a section rather than a passage, so they survive re-indexing. Each question is searched three ways, by meaning (pgvector), by words (full-text) and by both fused (hybrid, what answers use). One query returns every candidate with all three ranks. The benchmark reports Hit@1, Hit@3, Hit@8 (the passages answers actually see) and MRR per mode, plus the rank of the expected section for every question. Admins add or remove golden questions and re-run it, for example after switching embedding provider. Each run is stored with its model, so earlier runs stay comparable.

![Benchmark for the legal workspace: Hit@1, Hit@3, Hit@8 and MRR for vector, full-text and hybrid search](docs/screenshots/benchmark.png)

The seed adds 10 golden questions per demo organization, phrased the way people ask rather than the way the documents are written. With the local `bge-small-en-v1.5` model:

| Library | Mode | Hit@1 | Hit@3 | Hit@8 | MRR |
| --- | --- | --- | --- | --- | --- |
| Northwind Health | Vector | 90% | 100% | 100% | 0.95 |
| | Full-text | 80% | 90% | 90% | 0.85 |
| | Hybrid | 90% | 100% | 100% | 0.93 |
| Harbor & Vale LLP | Vector | 60% | 90% | 100% | 0.76 |
| | Full-text | 70% | 80% | 100% | 0.77 |
| | Hybrid | 70% | 90% | 100% | 0.80 |

Neither search wins everywhere. On the clinical library, vector search alone ranks marginally better than hybrid. On the legal library, hybrid ranks better than either search on its own. Every expected section reaches the 8 passages answers see in both. Ties in full-text scores, common with short questions, are broken by closeness in meaning, so results don’t change when documents are re-indexed.

## Tenancy & auth model

- Every user belongs to exactly one organization. The session (httpOnly JWT cookie) carries the user and organization IDs, and `requireAuth` re-checks both against the database on **every** request.
- The tenant comes from the server-side session, **never** from client input. Handlers read it via `getRequestContext(req)`, and every query is scoped by `organizationId`.
- Documents and chunks carry `organization_id`; every lookup is by `(organization_id, id)`, so another tenant’s document is simply “not found” (404), never “forbidden”.
- **Row-level security** backs up those filters inside Postgres. Every tenant-scoped query runs in a short transaction that switches to a restricted `cited_app` role and sets `app.organization_id` (`withTenant()` in `src/utils/withTenant.ts`). Policies on `documents`, `document_chunks`, `document_files`, `conversations`, `chat_messages`, `evaluation_cases` and `evaluation_runs` then hide other organizations’ rows and reject writes into them, even if a query forgets its `WHERE`. Without a tenant set, the role sees nothing. It can only read `users` and `organizations`.
- Admins can delete or retry any document in their organization; members only the ones they uploaded.
- Conversations are private to the person who started them, even inside one organization.
- Asking is rate-limited per user (15 questions a minute).
- Uploaded files are served back with a sandboxing `Content-Security-Policy`, so a file can never run as a page on the app’s origin.
- Unknown emails and wrong passwords return the same error and take the same time, so attackers can’t tell which accounts exist. Deactivated users lose access immediately.

### Tests that guard the promises

- **Isolation (`tests/rls.test.ts`):** for each tenant table, a tenant sees only its own rows with no `WHERE` at all. It can’t update, delete or insert another tenant’s rows, sees nothing when no tenant is set, and search never returns another tenant’s passages, even for a query that matches them word for word.
- **Citations (`tests/grounding.test.ts`):** both demo libraries are indexed, and every suggested question is asked. Every citation must point at a passage owned by the asker’s organization, its quote must appear verbatim in that passage, PDF citations must carry a page, and no citation may be dropped. Each organization is then asked the other’s questions, and must never cite the other’s documents.
- **Endpoints (`tests/documents.test.ts`, `tests/chat.test.ts`):** another tenant gets 404 on every document and conversation route, and members can’t open each other’s conversations.
- **Benchmark and metrics (`tests/quality.test.ts`, `tests/benchmark.test.ts`):** hit rates and MRR are computed correctly, runs go stale when questions change, only admins manage questions or run the benchmark, and golden questions, runs and metrics never cross organizations.
- **Verification (`tests/citations.test.ts`):** citations to passages that weren’t retrieved, to impossible sentence ranges, or with altered quotes are rejected.

Every push and pull request runs the same checks in GitHub Actions (`.github/workflows/ci.yml`): formatting, lint, type checks and the full test suite against a real pgvector Postgres, then production builds of both apps and both Docker images.

## API

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/health` | public |
| POST | `/api/auth/login` `{ email, password }` | public (rate-limited) |
| GET | `/api/auth/me` | signed in |
| POST | `/api/auth/logout` | any |
| GET | `/api/organization/members` | signed in (own organization only) |
| GET | `/api/documents?page&limit&search&status=ready\|indexing\|failed` | signed in |
| POST | `/api/documents` (multipart, field `files`) | signed in |
| GET | `/api/documents/stats` | signed in |
| GET | `/api/documents/:id` (with indexed passages) | signed in |
| GET | `/api/documents/:id/file` | signed in |
| POST | `/api/documents/:id/retry` | admin or uploader |
| DELETE | `/api/documents/:id` | admin or uploader |
| GET | `/api/chat/conversations` (with the active answer provider) | signed in (own conversations only) |
| GET | `/api/chat/conversations/:id` (with messages and citations) | owner |
| DELETE | `/api/chat/conversations/:id` | owner |
| POST | `/api/chat/ask` `{ question, conversationId? }` → `text/event-stream` | signed in (rate-limited) |
| GET | `/api/quality/overview?days=7\|30\|90` | signed in (organization totals) |
| GET | `/api/quality/evaluation` (golden questions, latest run with per-question ranks, run history) | signed in |
| POST | `/api/quality/evaluation/runs` | admin |
| POST | `/api/quality/evaluation/cases` `{ question, documentId, heading? }` | admin |
| DELETE | `/api/quality/evaluation/cases/:id` | admin |

All `/api/documents`, `/api/chat` and `/api/quality` routes are scoped to the caller’s organization.

`/api/chat/ask` streams these events: `start` (the conversation and saved question), `retrieval` (how many passages and documents were read), `block` / `text` (the answer as it’s written), `citation` (each verified citation, with its footnote number), then `done` (the saved answer) or `error`.
