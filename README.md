
# 🌐 WebIntentOS
 
### Your intent. Executed by AI. ⚡

**Turn natural-language instructions into intelligent, observable, and
verified browser workflows.**
 
[![Live
Demo](https://img.shields.io/badge/🚀_Live_Demo-WebIntentOS-2563EB?style=for-the-badge)](http://65.2.127.38/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Playwright](https://img.shields.io/badge/Playwright-Automation-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)
:::

------------------------------------------------------------------------

## ✨ What is WebIntentOS?

WebIntentOS is a full-stack AI browser automation platform built on a
customized [Skyvern](https://github.com/skyvern-ai/skyvern) engine.
Instead of manually navigating websites, users describe what they want
to achieve in plain language. WebIntentOS interprets the request,
prepares an execution plan, automates browser interactions, and verifies
the outcome.

> 💡 **The idea:** Tell the web what you want. Let AI handle the steps.

🔗 **Live application:** <http://65.2.127.38/>

------------------------------------------------------------------------

## 🎯 Core Features

  -----------------------------------------------------------------------
  Feature                             Description
  ----------------------------------- -----------------------------------
  🗣️ **Natural-Language Commands**    Describe browser tasks in everyday
                                      language, with optional starting
                                      URLs, extraction schemas, and file
                                      attachments.

  🧠 **Intent Preview**               Converts a prompt into an
                                      objective, planned steps, target
                                      domains, expected results, and risk
                                      flags before execution.

  🛡️ **Sensitive-Action Warnings**    Highlights financial transactions,
                                      destructive actions, form
                                      submissions, authentication, and
                                      file transfers for operator
                                      confirmation.

  👁️ **Vision + DOM Automation**      Combines Playwright, Chrome
                                      DevTools Protocol (CDP), DOM
                                      inspection, and multimodal vision
                                      models to interact with dynamic
                                      websites.

  🖥️ **Live Browser Monitoring**      Watch browser sessions in real time
                                      and use interactive control when
                                      manual input or guidance is needed.

  🔁 **Workflow Studio**              Build reusable multi-step workflows
                                      using a visual DAG canvas and
                                      YAML/JSON/Python editors.

  🤖 **Ember AI Agent**               Conversational assistant for
                                      authoring, testing, and improving
                                      workflows.

  📊 **Execution Analytics**          Review execution activity, run
                                      modes, pass-rate indicators, and
                                      live timelines.

  ✅ **Result Verification**          Classifies outcomes as `verified`,
                                      `partial`, or `failed`, with
                                      supporting evidence.

  📁 **Execution Artifacts**          Access recordings, screenshots, HAR
                                      traces, JSON payloads, and logs.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 🔄 How It Works

``` mermaid
flowchart TD
    A["🗣️ User enters an intent"] --> B["🧠 AI understands the goal"]
    B --> C["🧾 Generate an execution plan"]
    C --> D{"🛡️ Sensitive action?"}
    D -->|Yes| E["👤 Request operator confirmation"]
    D -->|No| F["🌐 Execute browser actions"]
    E --> F
    F --> G["👁️ Monitor live browser session"]
    G --> H["✅ Verify task outcome"]
    H --> I["📦 Present results and evidence"]
```

1.  **Enter an intent** --- Describe the task in natural language.
2.  **Understand and preview** --- Identify the objective, target
    websites, planned actions, and potential risks.
3.  **Confirm when needed** --- Sensitive actions are flagged for
    operator review.
4.  **Execute** --- The browser agent uses Playwright, CDP, DOM
    inspection, and vision-based reasoning.
5.  **Verify and review** --- Inspect the result and supporting
    execution evidence.

------------------------------------------------------------------------

## 🏗️ System Architecture

``` mermaid
flowchart LR
    U["👤 User"] --> FE["React + TypeScript SPA<br/>Port 8080"]
    FE --> API["FastAPI Backend<br/>Port 8000"]
    FE --> ART["Artifact Server<br/>Port 9090"]
    API --> BROWSER["Playwright + CDP<br/>Chromium"]
    API --> AI["LLM Providers<br/>via LiteLLM"]
    API --> DB[("SQLite / PostgreSQL")]
    BROWSER --> ART
```

### Runtime Services

  ------------------------------------------------------------------------
  Service                               Default Port Responsibility
  --------------------- ---------------------------- ---------------------
  ⚙️ Backend API &                            `8000` REST APIs, workflow
  Automation Engine                                  execution, browser
                                                     automation, SSE and
                                                     WebSocket streaming

  🎨 Frontend SPA & UI                        `8080` React application and
  Session BFF                                        UI session handling

  📦 Artifact Streaming                       `9090` Recordings,
  Server                                             screenshots, JSON
                                                     artifacts, and logs
  ------------------------------------------------------------------------

------------------------------------------------------------------------

## 🧰 Tech Stack

### Frontend

-   ⚛️ React 18 · 🟦 TypeScript 5.5 · ⚡ Vite 6.4
-   🧭 React Router v7 · 🔄 TanStack React Query v5 · 🗃️ Zustand
-   🎨 Tailwind CSS 3.4 · Radix UI · 🧩 React Flow
-   📝 CodeMirror · React Hook Form · Zod
-   🖥️ noVNC · Server-Sent Events (SSE)

### Backend

-   🐍 Python 3.11+
-   🚀 FastAPI · Starlette · Uvicorn
-   📦 Pydantic v2
-   🗄️ SQLAlchemy 2.0 · Alembic
-   🔌 WebSockets · SSE
-   🔐 PyJWT · Cryptography

### AI & Browser Automation

-   🧠 LiteLLM · OpenAI · Anthropic · Gemini · supported compatible
    providers
-   🎭 Playwright 1.61
-   🌐 Chromium · Chrome DevTools Protocol (CDP)
-   👁️ DOM inspection · multimodal vision models

### Data & Storage

-   🐘 PostgreSQL
-   🪶 SQLite for local development
-   ☁️ Configurable artifact storage

------------------------------------------------------------------------

## 📁 Project Structure

``` text
WebIntentOS/
├── alembic/                       # Database migrations
├── scripts/                       # Setup and utility scripts
├── skyvern/                       # Python backend and automation engine
│   ├── forge/                      # API, orchestration and services
│   │   └── sdk/
│   │       ├── db/                  # SQLAlchemy models and repositories
│   │       ├── routes/              # REST, SSE, intent and WebSocket routes
│   │       ├── services/            # Authentication and integrations
│   │       └── workflow/            # Workflow execution engine
│   ├── services/                   # Intent preview service
│   └── webeye/                     # Playwright + CDP browser engine
├── tests/                          # Backend tests
└── webintentos-frontend/
    ├── src/
    │   ├── api/                     # API clients and streaming
    │   ├── components/              # Shared UI components
    │   ├── routes/
    │   │   ├── public/              # Landing page
    │   │   ├── discover/            # Command center
    │   │   ├── workflows/           # Workflow Studio and Ember
    │   │   ├── browserSessions/     # Live browser sessions
    │   │   ├── history/             # Run history
    │   │   └── settings/            # Settings
    │   └── router.tsx               # Frontend route map
    ├── artifactServer.js            # Artifact server
    ├── localServer.js               # Local/production UI server
    └── vite.config.ts               # Vite configuration
```

------------------------------------------------------------------------

## 🚀 Getting Started

### Prerequisites

-   Python `>=3.11.5,<3.15`
-   Node.js 20+ and npm
-   Playwright Chromium
-   An API key for one supported LLM provider

### 1. Clone the repository

``` bash
git clone https://github.com/riteshsolke2004/WebIntentOS.git
cd WebIntentOS
```

### 2. Install backend dependencies

**Windows PowerShell**

``` powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[server]"
.\.venv\Scripts\playwright.exe install chromium
```

**Linux / macOS**

``` bash
python -m venv .venv
source .venv/bin/activate
pip install -e ".[server]"
playwright install chromium
```

### 3. Install frontend dependencies

``` bash
cd webintentos-frontend
npm install
cd ..
```

### 4. Configure environment variables

Copy `.env.example` to `.env` at the repository root and
`webintentos-frontend/.env.example` to `webintentos-frontend/.env`.

**Windows PowerShell**

``` powershell
Copy-Item .env.example .env
Copy-Item webintentos-frontend/.env.example webintentos-frontend/.env
```

**Linux / macOS**

``` bash
cp .env.example .env
cp webintentos-frontend/.env.example webintentos-frontend/.env
```

Example root `.env` settings:

``` env
ENV=local
BROWSER_STREAMING_MODE=cdp
PORT=8000
BROWSER_TYPE=chromium-headful
```

Configure **one** LLM provider. Example Gemini configuration:

``` env
ENABLE_GEMINI=true
GEMINI_API_KEY=your_gemini_api_key
LLM_KEY=GEMINI
```

Or Amazon Bedrock Mantle:

``` env
AWS_REGION=ap-south-1
AWS_BEARER_TOKEN_BEDROCK=your_bedrock_mantle_api_key
ENABLE_OPENAI_COMPATIBLE=true
OPENAI_COMPATIBLE_API_KEY=your_bedrock_mantle_api_key
OPENAI_COMPATIBLE_API_BASE=https://bedrock-mantle.ap-south-1.api.aws/v1
OPENAI_COMPATIBLE_MODEL_NAME=qwen.qwen3-vl-235b-a22b-instruct
OPENAI_COMPATIBLE_MODEL_KEY=OPENAI_COMPATIBLE
OPENAI_COMPATIBLE_SUPPORTS_VISION=true
OPENAI_COMPATIBLE_MAX_TOKENS=8192
LLM_KEY=OPENAI_COMPATIBLE
```

Frontend local settings in `webintentos-frontend/.env`:

``` env
VITE_BROWSER_STREAMING_MODE=cdp
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_ARTIFACT_API_BASE_URL=http://localhost:9090
VITE_WSS_BASE_URL=ws://localhost:8000/api/v1
VITE_ENABLE_CODE_BLOCK=true
VITE_ENABLE_2FA_NOTIFICATIONS=false
```

🔒 **Security:** Never commit `.env` files, API keys, OAuth secrets, or
other credentials to Git.

### 5. Initialize the database

Local mode uses SQLite by default and automatically creates tables on
startup.

For PostgreSQL, configure `DATABASE_STRING` in `.env` and apply
migrations:

``` bash
alembic upgrade head
```

------------------------------------------------------------------------

## ▶️ Run the Application

Start each service in a separate terminal from the repository root.

### Terminal 1 --- Backend API (`8000`)

**Windows PowerShell**

``` powershell
.\.venv\Scripts\python.exe -m skyvern run server
```

**Linux / macOS**

``` bash
source .venv/bin/activate
python -m skyvern run server
```

### Terminal 2 --- Frontend (`8080`)

``` bash
cd webintentos-frontend
npm run dev
```

### Terminal 3 --- Artifact Server (`9090`)

``` bash
cd webintentos-frontend
npm run artifact-server
```

### Application URLs

  -----------------------------------------------------------------------
  Service                             URL
  ----------------------------------- -----------------------------------
  🌐 Public Landing Page              `http://localhost:8080/`

  🧭 Command Center                   `http://localhost:8080/discover`

  📘 Backend API Docs                 `http://localhost:8000/docs`

  📦 Artifact Server                  `http://localhost:9090`

  🚀 **Live WebIntentOS**             **<http://65.2.127.38/>**
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 🧪 Testing & Code Quality

**Frontend**

``` bash
cd webintentos-frontend
npm run test
npm run lint
npm run build
```

**Backend**

``` bash
python -m mypy skyvern/forge/sdk/ember/model_resolver.py
pre-commit run --all-files
```

------------------------------------------------------------------------

## 🔌 API Highlights

  ----------------------------------------------------------------------------------------
  Capability                          Endpoint
  ----------------------------------- ----------------------------------------------------
  🧠 Intent Preview                   `POST /v1/intent/preview`

  ▶️ Create Task                      `POST /v1/run/tasks`

  📋 List Runs                        `GET /v1/runs`

  🔄 Workflows                        `/api/v1/workflows`

  🤖 Ember Chat                       `POST /v1/ember/chat-post`

  🖥️ Browser Session Stream           `/v1/stream/browser_sessions/{browser_session_id}`

  📸 Task Stream                      `/v1/stream/tasks/{task_id}`
  ----------------------------------------------------------------------------------------

Local API documentation: `http://localhost:8000/docs`

------------------------------------------------------------------------

## 🔐 Security Notes

-   Sensitive actions are identified during intent preview and can
    require operator confirmation.
-   WebSocket streaming endpoints use authentication protocols.
-   Store API keys and secrets in environment variables or a secure
    secret manager.
-   Do not expose internal service ports directly to the public
    internet.
-   Configure HTTPS, access controls, and production secrets before
    public deployment.

------------------------------------------------------------------------

## 🙌 Acknowledgements

WebIntentOS builds on the open-source
[Skyvern](https://github.com/skyvern-ai/skyvern) project and adapts its
browser automation engine as part of this application.

Review and comply with the upstream project's **AGPL-3.0 license**,
including applicable source-distribution, attribution, and notice
requirements when modifying or distributing the software.

------------------------------------------------------------------------

::: {align="center"}
## ⭐ Try WebIntentOS

[![Open Live
WebIntentOS](https://img.shields.io/badge/🚀_Open_Live_WebIntentOS-Visit_Now-2563EB?style=for-the-badge)](http://65.2.127.38/)

**Tell WebIntentOS what you want. Let it handle how to get there.**

*Built to make web automation more natural, transparent, and
goal-oriented.*
:::
