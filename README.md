# WebIntentOS

**Your intent. Executed by AI.**

WebIntentOS is a full-stack AI browser automation operating system built on a customized [Skyvern](https://github.com/skyvern-ai/skyvern) engine. Users describe web goals in plain natural language, inspect structured pre-execution **Intent Previews** with sensitive-action warnings, watch live browser sessions in real time over Chrome DevTools Protocol (CDP) / VNC, author reusable multi-step pipelines in **Workflow Studio** with **Ember**, and verify outcomes backed by screenshot, video, HAR, and JSON evidence.

---

## Table of Contents

1. [Core Capabilities](#core-capabilities)
2. [System Architecture](#system-architecture)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [Setup & Environment Configuration](#setup--environment-configuration)
6. [Run Commands (Backend, Frontend & Artifact Server)](#run-commands-backend-frontend--artifact-server)
7. [Database Schema](#database-schema)
8. [API, SSE & WebSocket Surface](#api-sse--websocket-surface)
9. [Testing & Code Quality](#testing--code-quality)

---

## Core Capabilities

- **Public SaaS Entry (`/`) & Direct Command Center (`/discover`):** Responsive landing page featuring a 3-slide Hero background carousel (`HeroBackdropCarousel`), platform capabilities showcase, 5-step workflow walkthrough, and direct workspace launch links into `/discover`.
- **Natural-Language Task Authoring (`PromptBox`):** Enter web automation goals with optional starting URLs, extraction schemas, file attachments, or voice input, or launch from workflow templates and SOP uploads.
- **Pre-Execution Intent Preview (`POST /v1/intent/preview`):** Parses prompts into an objective, planned step sequence, target domains/URLs, expected result, and automatic risk flags (`financial_transaction`, `destructive_action`, `form_submission`, `authentication`, `file_transfer`) requiring operator confirmation before execution.
- **Vision + DOM Browser Execution (`skyvern/webeye`):** Combines Playwright + raw CDP inspection, DOM element mapping, and multimodal vision LLMs to navigate dynamic sites without brittle CSS/XPath selectors.
- **Live Browser Streaming & Interactive Control:** Streams remote Chromium viewports over CDP screencasting or noVNC WebSockets, allowing operators to take manual mouse/keyboard/clipboard control for logins, 2FA, or mid-run guidance.
- **Workflow Studio & Ember AI Agent:** Visual DAG node canvas (`@xyflow/react`), YAML/JSON/Python CodeMirror editor, scheduled cron/interval triggers, and the conversational **Ember** authoring/testing agent (`POST /v1/ember/chat-post`) with pre-turn raw-secret safety screening and bounded `429` rate-limit retry handling.
- **Execution Analytics & Post-Run Verification:** Overview panels display 7-day stacked execution activity charts, pass-rate rings, run-mode distribution, and live timelines (`ExecutionAnalyticsCharts`), while `ExecutionVerificationCard` grades completed tasks (`verified`, `partial`, or `failed`) with visual screenshot and extracted output evidence.
- **Local Artifact Streaming Server (`artifactServer.js`):** Serves MP4 video recordings (with HTTP `206` range streaming), step screenshots, JSON traces, and logs while confining file reads to approved artifact directories.

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser SPA (React 18 + Vite)"] -->|HTTP + WS /ui-session| UI["Frontend Dev/BFF Server (:8080)"]
    Browser -->|REST /v1, /api/v1, /api/v2 & SSE| API["FastAPI Backend (:8000)"]
    Browser -->|WS /stream/*| API
    Browser -->|HTTP /artifact/*| Art["Express Artifact Server (:9090)"]
    UI -->|POST /api/v1/ui-session| API
    API -->|Playwright + CDP| Chrome["Chromium Browser Sessions"]
    API -->|LiteLLM + OpenAI Agents SDK| LLM["LLM Provider (Bedrock Mantle / Gemini / OpenAI / Anthropic)"]
    API -->|SQLAlchemy 2.0 Async| DB[("SQLite ~/.skyvern/data.db or PostgreSQL")]
```

### Runtime Services

| Service | Default Port | Entrypoint | Responsibility |
| --- | --- | --- | --- |
| **Backend API & Automation Engine** | `8000` | `skyvern/forge/api_app.py` | REST APIs, Ember SSE streaming, WebSocket browser streaming, Playwright/CDP automation, schedules, persistence |
| **Frontend SPA & UI Session BFF** | `8080` | `webintentos-frontend/vite.config.ts` / `localServer.js` | Serves the React UI and mints short-lived `/ui-session` browser tokens from `SKYVERN_API_KEY` |
| **Artifact Streaming Server** | `9090` | `webintentos-frontend/artifactServer.js` | Express server streaming local MP4 recordings, PNG screenshots, JSON payloads, and run logs safely |

---

## Tech Stack

### Frontend (`webintentos-frontend/package.json`)
- **Framework & Language:** React 18, TypeScript 5.5, Vite 6.4 (`@vitejs/plugin-react-swc`)
- **Routing & State:** React Router v7 (`react-router-dom`), TanStack React Query v5, Zustand
- **UI & Styling:** Tailwind CSS 3.4, Radix UI primitives (`dialog`, `dropdown-menu`, `popover`, `select`, `tabs`, `toast`, `tooltip`), `tailwindcss-animate`
- **Workflow & Streaming:** `@xyflow/react` (visual workflow canvas), `@uiw/react-codemirror` (YAML/JSON/Python/HTML), `@novnc/novnc`, `@microsoft/fetch-event-source` (SSE), Axios
- **Forms, Validation & Testing:** `react-hook-form`, `zod`, `yaml`, `cronstrue`, `cron-parser`, Vitest 4, React Testing Library, ESLint, Prettier

### Backend (`pyproject.toml`, Python `>=3.11.5,<3.15`)
- **Web & Streaming:** FastAPI, Uvicorn (`websockets-sansio`), Starlette, `sse-starlette`, `websockets`, `httpx`
- **AI & Orchestration:** `litellm`, `openai`, `anthropic`, `openai-agents`, `google-auth`, `fastmcp`, `tiktoken`
- **Browser & Document Automation:** `playwright==1.61.0`, `beautifulsoup4`, `pillow`, `pypdf`, `pdfplumber`, `python-docx`, `pandas`
- **Data, Auth & Observability:** SQLAlchemy v2 (async), `aiosqlite` (local SQLite), `asyncpg` + `psycopg` (PostgreSQL), Alembic, Pydantic v2 + `pydantic-settings`, `PyJWT[crypto]`, `cryptography`, `structlog`, `opentelemetry-api`

### Artifact / BFF Node Layer (`webintentos-frontend/`)
- Node.js, Express 4, `serve-handler`, `cors`

---

## Project Structure

```text
WebIntentOS/
├── alembic/                              # Database migrations (PostgreSQL / Alembic env & versions)
├── scripts/                              # Utility, doctor, setup, and deployment scripts
├── skyvern/                              # Main Python backend package
│   ├── __main__.py                       # CLI entrypoint (`skyvern`)
│   ├── config.py                         # Pydantic Settings (.env, LLM flags, streaming, DB, timeouts)
│   ├── cli/                              # CLI commands (`skyvern run server`, doctor, init, mcp)
│   ├── forge/                            # Core server, app lifecycle, and orchestration
│   │   ├── api_app.py                    # FastAPI factory, CORS, middlewares, schedulers, SQLite bootstrap
│   │   ├── forge_app.py                  # LLM handlers, workflow service, persistent session manager
│   │   ├── agent_functions.py            # Extensible authorization, org hooks & runtime policies
│   │   └── sdk/
│   │       ├── api/llm/                  # LiteLLM handler factory, config_registry, OpenAI Agents bridge
│   │       ├── db/                       # SQLAlchemy ORM models (70 tables), repositories & AgentDB
│   │       ├── ember/                    # Ember authoring agent, safety screening, retry & recovery
│   │       ├── routes/                   # REST, SSE (`/v1/ember/*`), Intent Preview & WS `/stream/*`
│   │       ├── schemas/                  # Pydantic v2 request/response schemas
│   │       ├── services/                 # Org auth, tokens, credentials, integrations
│   │       └── workflow/                 # Workflow blocks, DAG execution engine & self-healing
│   ├── services/
│   │   └── intent_preview_service.py     # Prompt objective, planned actions & sensitive-action analyzer
│   └── webeye/                           # Playwright + Chrome DevTools Protocol (CDP) browser engine
├── tests/                                # Backend unit & integration tests
└── webintentos-frontend/                 # React + TypeScript frontend & local Node servers
    ├── artifactServer.js                 # Local file/video/image artifact HTTP server (:9090)
    ├── localServer.js                    # Production static + `/ui-session` server
    ├── vite.config.ts                    # Vite dev server (:8080) + `/ui-session` dev middleware
    └── src/
        ├── api/                          # Axios clients, SSE streaming client, QueryClient, URLs
        ├── components/
        │   └── intent/                   # IntentPreviewDialog, ExecutionVerificationCard & helpers
        ├── hooks/                        # React Query hooks (`useRunsQuery`, diagnostics, runtime config)
        ├── routes/
        │   ├── public/                   # Public `LandingPage`, `HeroBackdropCarousel`, tests
        │   ├── discover/                 # `/discover` command center & `ExecutionAnalyticsCharts`
        │   ├── tasks/                    # `PromptBox`, task creation & action timeline views
        │   ├── workflows/                # Workflow Studio, Ember chat, run views & YAML editor
        │   ├── browserSessions/          # Live CDP/VNC stream, downloads, recordings, console
        │   ├── history/                  # Run History table & filters
        │   ├── schedules/                # Scheduled workflow runs
        │   ├── credentials/              # Vault & credential management UI
        │   └── settings/                 # Organization & environment settings
        └── router.tsx                    # Client route map (`/`, `/discover`, `/workflows`, `/runs`, etc.)
```

---

## Setup & Environment Configuration

### Prerequisites
- **Python 3.11+** (recommended virtual environment at `.venv`)
- **Node.js 20+** and **npm**
- **Playwright Chromium browser** (`.\.venv\Scripts\playwright.exe install chromium`)

### 1. Install Dependencies

**Backend (Windows PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[server]"
.\.venv\Scripts\playwright.exe install chromium
```

**Frontend:**
```powershell
Set-Location webintentos-frontend
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` → `.env` at the repo root and `webintentos-frontend/.env.example` → `webintentos-frontend/.env`.

Key local settings in root `.env`:
```env
ENV=local
BROWSER_STREAMING_MODE=cdp
PORT=8000
BROWSER_TYPE=chromium-headful
```

Configure **one** LLM provider in `.env`:

- **Amazon Bedrock Mantle (OpenAI-Compatible Bearer API Key):**
  ```env
  AWS_REGION=ap-south-1
  AWS_BEARER_TOKEN_BEDROCK=<your-mantle-api-key>
  ENABLE_OPENAI_COMPATIBLE=true
  OPENAI_COMPATIBLE_API_KEY=<your-mantle-api-key>
  OPENAI_COMPATIBLE_API_BASE=https://bedrock-mantle.ap-south-1.api.aws/v1
  OPENAI_COMPATIBLE_MODEL_NAME=qwen.qwen3-vl-235b-a22b-instruct
  OPENAI_COMPATIBLE_MODEL_KEY=OPENAI_COMPATIBLE
  OPENAI_COMPATIBLE_SUPPORTS_VISION=true
  OPENAI_COMPATIBLE_MAX_TOKENS=8192
  LLM_KEY=OPENAI_COMPATIBLE
  ```
- **Google Gemini / OpenAI / Anthropic:** Set the corresponding `ENABLE_GEMINI=true` (`GEMINI_API_KEY`), `ENABLE_OPENAI=true` (`OPENAI_API_KEY`), or `ENABLE_ANTHROPIC=true` (`ANTHROPIC_API_KEY`) alongside `LLM_KEY` (and optional `SECONDARY_LLM_KEY` for automatic Ember rate-limit fallback).

Key settings in `webintentos-frontend/.env`:
```env
VITE_BROWSER_STREAMING_MODE=cdp
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_ARTIFACT_API_BASE_URL=http://localhost:9090
VITE_WSS_BASE_URL=ws://localhost:8000/api/v1
VITE_ENABLE_CODE_BLOCK=true
VITE_ENABLE_2FA_NOTIFICATIONS=false
```

> **Note:** On first local SQLite startup, the backend automatically bootstraps the `Skyvern-local` organization and syncs `SKYVERN_API_KEY` (root `.env`) and `VITE_SKYVERN_API_KEY` (`webintentos-frontend/.env`). Keep `.env` files out of Git (both are gitignored).

### 3. Database Initialization

- **Default Local Mode (Zero Setup):** `DATABASE_STRING` defaults to SQLite at `~/.skyvern/data.db` (`C:\Users\<user>\.skyvern\data.db`), and `api_app.py` automatically creates tables on startup.
- **PostgreSQL (Optional / Production):** Set `DATABASE_STRING` in `.env` (e.g., `postgresql+psycopg://skyvern@localhost/skyvern`) and apply migrations:
  ```powershell
  .\.venv\Scripts\alembic.exe upgrade head
  ```

---

## Run Commands (Backend, Frontend & Artifact Server)

Open separate terminals from the project root (`e:\SpectoV\WebIntentOS`):

### 1. Start Backend Server (Port `8000`)

**Recommended CLI command** (loads `.env` and configures WebSocket streaming flags cleanly):
```powershell
.\.venv\Scripts\python.exe -m skyvern run server
```
*(or `.\.venv\Scripts\skyvern.exe run server`)*

**Direct Uvicorn alternative:**
```powershell
.\.venv\Scripts\python.exe -m uvicorn skyvern.forge.api_app:create_api_app --factory --host 127.0.0.1 --port 8000 --loop asyncio --ws websockets-sansio --env-file .env
```

### 2. Start Frontend Dev Server (Port `8080`)
```powershell
Set-Location webintentos-frontend
npm run dev
```

### 3. Start Local Artifact Server (Port `9090`)
```powershell
Set-Location webintentos-frontend
npm run artifact-server
```
*(In a POSIX shell, `npm run start-local` inside `webintentos-frontend` launches both `dev` and `artifact-server` together.)*

### 4. Access the Application
- **Public Landing Page:** `http://localhost:8080/`
- **Main Operator Workspace:** `http://localhost:8080/discover`
- **Backend API & OpenAPI Docs:** `http://localhost:8000/docs`
- **Artifact Server:** `http://localhost:9090`

---

## Database Schema

All database models are defined in [`skyvern/forge/sdk/db/models.py`](file:///e:/SpectoV/WebIntentOS/skyvern/forge/sdk/db/models.py) (**70 SQLAlchemy ORM tables**, managed with Alembic migrations for PostgreSQL and auto-initialized on SQLite). Every tenant-owned record is scoped by `organization_id`.

### Core Entity-Relationship Diagram

```mermaid
erDiagram
    organizations ||--o{ organization_auth_tokens : "issues"
    organizations ||--o{ persistent_browser_sessions : "owns"
    organizations ||--o{ browser_profiles : "owns"
    organizations ||--o{ credentials : "stores"
    organizations ||--o{ tasks : "executes"
    organizations ||--o{ workflows : "defines"
    organizations ||--o{ workflow_runs : "executes"
    organizations ||--o{ workflow_copilot_chats : "authors_in"
    organizations ||--o{ artifacts : "persists"

    tasks ||--o{ steps : "has"
    steps ||--o{ actions : "records"
    tasks ||--o{ artifacts : "produces"
    tasks ||--o{ task_runs : "indexed_in"

    workflows ||--o{ workflow_parameters : "declares"
    workflows ||--o{ output_parameters : "outputs"
    workflows ||--o{ workflow_runs : "spawns"
    workflows ||--o{ workflow_schedules : "scheduled_by"
    workflows ||--o{ workflow_copilot_chats : "edited_via"

    workflow_runs ||--o{ workflow_run_blocks : "runs"
    workflow_runs ||--o{ workflow_run_attempts : "tracks"
    workflow_runs ||--o{ workflow_run_parameters : "binds"
    workflow_runs ||--o{ workflow_run_output_parameters : "writes"
    workflow_runs ||--o{ observer_cruises : "drives"
    workflow_runs ||--o{ artifacts : "produces"

    observer_cruises ||--o{ observer_thoughts : "logs"
    workflow_copilot_chats ||--o{ workflow_copilot_chat_messages : "contains"
    persistent_browser_sessions ||--o{ browser_recordings : "captures"

    organizations {
        string organization_id PK
        string organization_name
        string slug
        string domain
        int max_steps_per_run
        int max_retries_per_step
        datetime created_at
    }
    organization_auth_tokens {
        string id PK
        string organization_id FK
        string token_type
        string token
        boolean valid
    }
    tasks {
        string task_id PK
        string organization_id FK
        string browser_session_id FK
        string status
        string totp_identifier
        string webhook_callback_url
    }
    steps {
        string step_id PK
        string organization_id FK
        string task_id FK
        string status
        int order
        boolean is_last
        int retry_index
    }
    actions {
        string action_id PK
        string organization_id FK
        string task_id FK
        string workflow_run_id FK
        string step_id FK
        string action_type
        string status
    }
    workflows {
        string workflow_id PK
        string organization_id FK
        string title
        json workflow_definition
        string proxy_location
    }
    workflow_runs {
        string workflow_run_id PK
        string workflow_id FK
        string workflow_permanent_id
        string organization_id FK
        string browser_session_id FK
        string browser_profile_id FK
    }
    workflow_run_blocks {
        string workflow_run_block_id PK
        string workflow_run_id FK
        string organization_id FK
        string task_id FK
        string label
        string block_type
        string status
    }
    task_runs {
        string task_run_id PK
        string organization_id FK
        string task_run_type
        string run_id
        string status
        datetime started_at
    }
    persistent_browser_sessions {
        string persistent_browser_session_id PK
        string organization_id FK
        string runnable_type
        string runnable_id
        string status
        int timeout_minutes
    }
    artifacts {
        string artifact_id PK
        string organization_id FK
        string workflow_run_id FK
        string task_id FK
        string step_id FK
        string artifact_type
    }
    credentials {
        string credential_id PK
        string organization_id FK
        string vault_type
        string name
        string credential_type
        string username
    }
    workflow_copilot_chats {
        string workflow_copilot_chat_id PK
        string organization_id FK
        string workflow_permanent_id
        json proposed_workflow
        boolean auto_accept
    }
    workflow_copilot_chat_messages {
        string workflow_copilot_chat_message_id PK
        string workflow_copilot_chat_id FK
        string organization_id FK
        string sender
        text content
    }
```

### Complete Table Inventory (70 Tables by Domain)

| Domain | Tables | Purpose |
| --- | --- | --- |
| **Organizations & Governance** | `organizations`, `organization_auth_tokens`, `folders`, `credential_folders` | Tenant configuration, API & `ui_session` JWT validation, folder-level scoping |
| **Tasks & Autonomous Cruises** | `tasks`, `steps`, `actions`, `task_runs`, `task_generations`, `observer_cruises`, `observer_thoughts`, `run_execution_leases` | Direct V1/V2 tasks, step retries, DOM/vision actions, unified `task_runs` index, lease tracking |
| **Workflows & Executions** | `workflows`, `workflow_parameters`, `output_parameters`, `workflow_runs`, `workflow_run_blocks`, `workflow_run_attempts`, `workflow_run_parameters`, `workflow_run_output_parameters`, `workflow_run_groups`, `workflow_run_group_items`, `workflow_schedules`, `workflow_templates`, `block_runs` | Versioned DAG definitions, batch group runs, cron/interval schedules, block outputs |
| **Browser Sessions & Profiles** | `persistent_browser_sessions`, `browser_profiles`, `browser_recordings`, `debug_sessions` | Managed/external CDP sessions, reusable browser cookie profiles, video recordings, debug sessions |
| **Ember Copilot & Self-Healing** | `workflow_copilot_chats`, `workflow_copilot_chat_messages`, `workflow_copilot_completion_criteria_sets`, `scripts`, `script_files`, `script_blocks`, `script_branch_hits`, `script_fallback_episodes`, `workflow_scripts`, `heal_episodes`, `workflow_heal_proposals`, `ai_suggestions`, `agent_feedback` | Conversational workflow authoring, compiled code-block scripts, automatic self-healing proposals |
| **Artifacts & Telemetry** | `artifacts`, `uploaded_files`, `run_feedback` | Screenshots, MP4 videos, HAR logs, DOM snapshots, user uploads, and feedback ratings |
| **Credentials, Vaults & 2FA/OTP** | `credentials`, `credential_parameters`, `workflow_run_credential_selections`, `google_oauth_credentials`, `microsoft_oauth_credentials`, `totp_codes`, `otp_request_acquisitions`, `otp_request_bindings`, `organization_email_configs`, `organization_forwarding_addresses`, `organization_inbound_emails`, `organization_sms_configs`, `organization_phone_numbers`, `gmail_send_dispatches`, `aws_secret_parameters`, `azure_vault_credential_parameters`, `bitwarden_credit_card_data_parameters`, `bitwarden_login_credential_parameters`, `bitwarden_sensitive_information_parameters`, `onepassword_credential_parameters`, `organization_bitwarden_collections` | Encrypted local credentials, Bitwarden / 1Password / Azure / AWS vaults, OAuth integrations, inbound Email/SMS OTP capture |
| **Tags** | `tag_keys`, `tag_values`, `workflow_tag_events`, `workflow_run_tag_events` | Custom tag taxonomy and run categorization |

---

## API, SSE & WebSocket Surface

### Primary REST & SSE Endpoints (`/v1`, `/api/v1`, `/api/v2`)
- **Intent Preview:** `POST /v1/intent/preview` — generates structured objectives, planned actions, target websites, and risk warnings
- **Tasks & Runs:** `POST /v1/run/tasks`, `GET /v1/runs`, `GET /api/v1/tasks/{task_id}/steps`, `GET /api/v1/tasks/{task_id}/actions`
- **Workflows & Schedules:** `GET/POST /api/v1/workflows`, `POST /v1/run/workflows`, `GET/POST /api/v1/workflow_schedules`
- **Browser Sessions & Profiles:** `GET/POST /v1/browser_sessions`, `GET /v1/browser_sessions/history`, `GET/POST /v1/browser_profiles`
- **Ember Agent (SSE):** `POST /v1/ember/chat-post`, `GET /v1/ember/chats`, `GET /v1/ember/demonstration/active`
- **Credentials & Integrations:** `/v1/credentials`, `/v1/google/*`, `/v1/microsoft/*`, `/v1/webhooks`
- **UI Session & Diagnostics:** `GET /ui-session` (frontend BFF `8080`), `POST /api/v1/ui-session`, `GET /api/v1/internal/auth/status`

### WebSocket Streaming Endpoints (`/v1/stream/*` / `/api/v1/stream/*`)
Authenticated via `Sec-WebSocket-Protocol` (`skyvern.v1`, `apikey.<token>` / `bearer.<token>`):
- `/stream/browser_sessions/{browser_session_id}` — CDP screencast frame stream (`screenshot.py` / `screencast.py`)
- `/stream/tasks/{task_id}` & `/stream/workflow_runs/{workflow_run_id}` — run screenshot & terminal status stream
- `/stream/vnc/browser_session/{browser_session_id}` — VNC framebuffer stream (`vnc.py`)
- `/stream/cdp_input/browser_session/{browser_session_id}` — bidirectional mouse, keyboard, navigation, and clipboard control (`cdp_input.py`)
- `/stream/messages/browser_session/{browser_session_id}` — interactive message channel (`messages.py`)

### Artifact Server Endpoints (`:9090`)
- `GET /artifact/recording?path=...` — HTTP `206` range-streamed MP4 recordings
- `GET /artifact/image?path=...` — PNG/JPEG screenshots
- `GET /artifact/json?path=...` — structured JSON artifacts
- `GET /artifact/text?path=...` — execution logs and text artifacts

---

## Testing & Code Quality

**Frontend (`webintentos-frontend/`):**
```powershell
Set-Location webintentos-frontend
npm run test          # Vitest test suite
npm run lint          # ESLint + Prettier (--max-warnings 0)
npm run build         # TypeScript check (tsc --noEmit) + Vite production bundle
```

**Backend (root directory):**
```powershell
.\.venv\Scripts\python.exe -m mypy skyvern/forge/sdk/ember/model_resolver.py
pre-commit run --all-files
```
