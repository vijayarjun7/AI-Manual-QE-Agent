# AI Manual QE Agent

A production-grade, full-stack AI tool that converts Jira user stories into structured, Zephyr-ready manual test cases — with a self-critiquing LangGraph agent, Jira browser, one-click export, and Zephyr Scale sync.

---

## Features

- **3 input modes** — paste story text, enter a Jira issue key, or fill manual fields
- **4 LLM providers** — Groq (cloud), Ollama (local), HuggingFace, or Demo (no API key needed)
- **Agentic mode** — LangGraph multi-step agent that fetches the story, generates test cases, self-critiques for coverage gaps, and refines — all visible in a real-time log panel
- **Jira Browser** — browse, filter, and search your Jira board; generate test cases from any story with one click; write results back as a formatted Jira comment
- **Session history** — every generation run is saved as a named session; switch between sessions per story key, compare, and delete individually
- **3 export formats** — styled Excel workbook (with summary sheet), Zephyr-import-ready CSV, JSON
- **Zephyr Scale sync** — create or update test cases directly in Zephyr and link them to the source Jira issue
- **Inline editing** — edit test case name, objective, preconditions, steps, and expected results in place
- **Filtering & search** — filter by priority, label, and free-text search
- **Persistent local storage** — sessions and test cases survive page refresh via Zustand + localStorage
- **Works offline** — fully functional with Demo mode and file export, no Jira or Zephyr credentials required

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.11+, FastAPI, Pydantic v2, httpx, LangGraph |
| LLM | Groq (`llama-3.3-70b-versatile`), Ollama, HuggingFace Inference API |
| Agent | LangGraph `StateGraph` — fetch → generate → critique → refine loop |
| Export | openpyxl (Excel), csv, json |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Zustand |
| Routing | React Router v6 |
| Integrations | Jira REST API v3, Zephyr Scale REST API v2 |

---

## Architecture

```
AI Manual QE/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app, CORS, router registration
│   │   ├── core/config.py             # Pydantic settings (reads .env)
│   │   ├── models/test_case.py        # All Pydantic data models
│   │   ├── llm/
│   │   │   ├── base.py                # LLMProvider ABC + structured prompt builder
│   │   │   ├── groq_provider.py       # Groq API with retry + backoff
│   │   │   ├── ollama_provider.py
│   │   │   ├── huggingface_provider.py
│   │   │   ├── demo_provider.py       # Returns hardcoded test cases instantly
│   │   │   └── factory.py             # get_provider(name)
│   │   ├── services/
│   │   │   ├── test_case_generator.py # LLM call → JSON parse → TestCase list
│   │   │   ├── export_service.py      # CSV / Excel (styled) / JSON
│   │   │   ├── jira_client.py         # Jira REST: browse, search, ADF comment
│   │   │   └── zephyr_client.py       # Zephyr Scale: create, update, link
│   │   ├── agent/
│   │   │   ├── state.py               # AgentState TypedDict
│   │   │   ├── nodes.py               # fetch_story, generate, critique, refine, finalize
│   │   │   └── graph.py               # LangGraph StateGraph, singleton qe_agent
│   │   └── api/routes/
│   │       ├── generate.py            # POST /generate-testcases
│   │       ├── agent.py               # POST /agent/run
│   │       ├── export.py              # POST /export/{csv,excel,json}
│   │       ├── jira.py                # GET/POST /jira/*
│   │       └── zephyr.py              # POST /zephyr/sync
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   └── src/
│       ├── pages/
│       │   ├── GeneratePage.tsx       # 3 input modes, provider picker, agentic toggle
│       │   ├── ViewerPage.tsx         # Session sidebar, agent log, filters, cards
│       │   ├── JiraBrowserPage.tsx    # Jira project/type/status search + generate
│       │   └── ExportPage.tsx         # Scope picker, format picker, Zephyr sync
│       ├── components/
│       │   ├── Navbar.tsx
│       │   ├── StatusBar.tsx          # Live Jira / Zephyr connection badges
│       │   ├── AgentLogPanel.tsx      # Step log, quality score, gaps filled
│       │   ├── TestCaseCard.tsx       # Expandable + inline editable
│       │   ├── PostToJiraButton.tsx   # Post test cases as ADF comment to Jira
│       │   ├── PriorityBadge.tsx
│       │   └── LabelBadge.tsx
│       ├── services/api.ts            # All fetch calls to backend
│       ├── store/useStore.ts          # Zustand store (sessions, selection, state)
│       └── types/index.ts             # Shared TypeScript types
└── sample-data/
    ├── sample_generated_test_cases.json
    └── sample_api_payloads.json
```

---

## Quick Start

### Prerequisites

- Python 3.11+ and Node.js 18+
- A free [Groq API key](https://console.groq.com/) — or use **Demo mode** (no key needed)

### 1. Backend

```bash
cd backend

python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env
# Open .env and set GROQ_API_KEY (minimum required for Groq provider)

uvicorn app.main:app --reload --port 8000
```

API available at `http://localhost:8000` · Swagger docs at `http://localhost:8000/docs`

### 2. Frontend

```bash
cd frontend

npm install

cp .env.example .env            # Defaults to http://localhost:8000/api/v1

npm run dev
```

App available at `http://localhost:5173`

### 3. Tests

```bash
cd backend
pytest
```

---

## LLM Provider Setup

### Groq (Recommended — free tier, fastest)
1. Sign up at [console.groq.com](https://console.groq.com/)
2. Create an API key
3. Set in `backend/.env`:
   ```env
   GROQ_API_KEY=gsk_...
   GROQ_MODEL=llama-3.3-70b-versatile
   DEFAULT_LLM_PROVIDER=groq
   ```

### Demo (No setup — instant results)
Select **Demo** in the UI. Returns 6 pre-built test cases immediately. Ideal for exploring the UI without any API key.

### Ollama (Local — no API key)
1. Install: [ollama.ai](https://ollama.ai/)
2. Pull a model: `ollama pull llama3`
3. Set `DEFAULT_LLM_PROVIDER=ollama` in `.env`

### HuggingFace (Optional)
1. Get a token at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens)
2. Set:
   ```env
   HUGGINGFACE_API_KEY=hf_...
   HUGGINGFACE_MODEL=mistralai/Mixtral-8x7B-Instruct-v0.1
   ```

---

## Jira Integration

Enables the **Jira Browser**, fetch-by-issue-key, and **Post to Jira** (writes test cases back as a formatted comment).

```env
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=your@email.com
JIRA_API_TOKEN=your_jira_api_token
JIRA_PROJECT_KEY=PROJ
```

Get your Jira API token: [id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)

> The backend hot-reloads — no restart needed after saving `.env`.

---

## Zephyr Scale Integration

Enables direct test case sync. Works without this — use file export as a fallback.

```env
ZEPHYR_BASE_URL=https://api.zephyrscale.smartbear.com/v2
ZEPHYR_API_TOKEN=your_zephyr_token
ZEPHYR_PROJECT_KEY=PROJ
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/generate-testcases` | Generate test cases from a story |
| `POST` | `/api/v1/agent/run` | Run LangGraph agentic flow (generate + critique + refine) |
| `POST` | `/api/v1/export/csv` | Download Zephyr-compatible CSV |
| `POST` | `/api/v1/export/excel` | Download styled Excel workbook |
| `POST` | `/api/v1/export/json` | Download JSON |
| `POST` | `/api/v1/zephyr/sync` | Create / update test cases in Zephyr Scale |
| `GET` | `/api/v1/jira-status` | Check Jira configuration |
| `GET` | `/api/v1/zephyr/status` | Check Zephyr configuration |
| `GET` | `/api/v1/jira/projects` | List all Jira projects |
| `GET` | `/api/v1/jira/search?jql=...` | Search Jira issues |
| `GET` | `/api/v1/jira/{issueKey}` | Fetch a single Jira issue |
| `POST` | `/api/v1/jira/comment` | Post test cases as ADF comment to Jira |
| `GET` | `/health` | Health check |

---

## How the Agentic Flow Works

When **Agentic Mode** is enabled, the LangGraph agent runs a multi-step pipeline:

```
fetch_story → generate → critique → refine (up to 2x) → finalize
```

1. **fetch_story** — pulls the full story from Jira (title, description, acceptance criteria)
2. **generate** — calls the LLM with a structured prompt to produce test cases
3. **critique** — scores coverage (0–100) and identifies gaps (missing edge cases, negative paths)
4. **refine** — if score < 75, regenerates with gap-filling instructions
5. **finalize** — returns test cases, quality score, gaps filled, and a step-by-step agent log

The agent log and quality score are displayed in the **Test Cases** viewer alongside the results.

---

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | For Groq | Groq cloud API key |
| `GROQ_MODEL` | No | Default: `llama-3.3-70b-versatile` |
| `DEFAULT_LLM_PROVIDER` | No | `groq` \| `ollama` \| `huggingface` \| `demo` |
| `OLLAMA_BASE_URL` | For Ollama | Default: `http://localhost:11434` |
| `HUGGINGFACE_API_KEY` | For HF | HuggingFace Inference API token |
| `JIRA_BASE_URL` | For Jira | e.g. `https://yourcompany.atlassian.net` |
| `JIRA_EMAIL` | For Jira | Your Atlassian account email |
| `JIRA_API_TOKEN` | For Jira | Atlassian API token |
| `JIRA_PROJECT_KEY` | For Jira | Default project key, e.g. `PROJ` |
| `ZEPHYR_BASE_URL` | For Zephyr | Zephyr Scale API base URL |
| `ZEPHYR_API_TOKEN` | For Zephyr | Zephyr Scale API token |
| `ZEPHYR_PROJECT_KEY` | For Zephyr | Zephyr project key |
| `DEBUG` | No | Set `true` to enable Swagger UI in production |
