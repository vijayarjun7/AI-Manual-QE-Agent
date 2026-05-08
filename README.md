# AI QE Agent

Production-grade AI system that converts Jira user stories into Zephyr-ready manual test cases.

## Architecture

```
AI Manual QE/
├── backend/               # FastAPI Python backend
│   ├── app/
│   │   ├── main.py        # App entry point + CORS
│   │   ├── core/
│   │   │   └── config.py  # Pydantic settings (reads .env)
│   │   ├── models/
│   │   │   └── test_case.py  # All Pydantic data models
│   │   ├── llm/
│   │   │   ├── base.py         # LLMProvider ABC + prompt builder
│   │   │   ├── groq_provider.py
│   │   │   ├── ollama_provider.py
│   │   │   ├── huggingface_provider.py
│   │   │   └── factory.py      # get_provider(name)
│   │   ├── services/
│   │   │   ├── test_case_generator.py  # LLM → TestCase parser
│   │   │   ├── export_service.py       # CSV / Excel / JSON export
│   │   │   ├── jira_client.py          # Jira REST API client
│   │   │   └── zephyr_client.py        # Zephyr Scale API client
│   │   └── api/routes/
│   │       ├── generate.py   # POST /generate-testcases
│   │       ├── export.py     # POST /export/{csv,excel,json}
│   │       ├── zephyr.py     # POST /zephyr/sync
│   │       └── jira.py       # GET  /jira/{issueKey}
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/              # React + Vite + TypeScript + Tailwind
│   ├── src/
│   │   ├── pages/
│   │   │   ├── GeneratePage.tsx   # Input: paste / Jira key / manual
│   │   │   ├── ViewerPage.tsx     # Table with filters + edit
│   │   │   └── ExportPage.tsx     # Download + Zephyr sync
│   │   ├── components/
│   │   │   ├── Navbar.tsx
│   │   │   ├── StatusBar.tsx      # Jira/Zephyr connection status
│   │   │   ├── TestCaseCard.tsx   # Expandable steps, inline edit
│   │   │   ├── PriorityBadge.tsx
│   │   │   └── LabelBadge.tsx
│   │   ├── services/api.ts        # All fetch calls
│   │   ├── store/useStore.ts      # Zustand global state + localStorage
│   │   └── types/index.ts         # Shared TypeScript types
│   └── package.json
└── sample-data/
    ├── sample_generated_test_cases.json
    └── sample_api_payloads.json
```

## Quick Start

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # macOS/Linux
# venv\Scripts\activate         # Windows

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — at minimum set GROQ_API_KEY

# Run
uvicorn app.main:app --reload --port 8000
```

API docs available at: http://localhost:8000/docs

### 2. Frontend Setup

```bash
cd frontend

# Install
npm install

# Configure (optional — defaults to localhost:8000)
cp .env.example .env

# Run
npm run dev
```

App available at: http://localhost:3000

### 3. Run Tests

```bash
cd backend
pip install pytest pytest-asyncio
pytest
```

## LLM Provider Setup

### Groq (Recommended — free tier)
1. Sign up at https://console.groq.com/
2. Create an API key
3. Set `GROQ_API_KEY=gsk_...` in `backend/.env`
4. Set `DEFAULT_LLM_PROVIDER=groq`

### Ollama (Local — no API key)
1. Install: https://ollama.ai/
2. Run: `ollama pull llama3`
3. Set `DEFAULT_LLM_PROVIDER=ollama`

### HuggingFace (Optional)
1. Token at: https://huggingface.co/settings/tokens
2. Set `HUGGINGFACE_API_KEY=hf_...`

## Jira Integration (Optional)

Required only to fetch stories by Jira issue key.

```env
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=your@email.com
JIRA_API_TOKEN=your_jira_api_token
JIRA_PROJECT_KEY=PROJ
```

Get Jira API token: https://id.atlassian.com/manage-profile/security/api-tokens

## Zephyr Scale Integration (Optional)

Required only for direct sync. Works without this (local storage fallback).

```env
ZEPHYR_BASE_URL=https://api.zephyrscale.smartbear.com/v2
ZEPHYR_API_TOKEN=your_zephyr_token
ZEPHYR_PROJECT_KEY=PROJ
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/generate-testcases` | Generate test cases from story |
| POST | `/api/v1/export/csv` | Download Zephyr-compatible CSV |
| POST | `/api/v1/export/excel` | Download styled Excel workbook |
| POST | `/api/v1/export/json` | Download JSON |
| POST | `/api/v1/zephyr/sync` | Create/update in Zephyr Scale |
| GET | `/api/v1/jira/{issueKey}` | Fetch Jira issue details |
| GET | `/api/v1/jira-status` | Check Jira configuration |
| GET | `/api/v1/zephyr/status` | Check Zephyr configuration |
| GET | `/health` | Health check |

## Features

- **3 input modes**: paste story text, enter Jira key, or fill manual fields
- **3 LLM providers**: Groq (cloud), Ollama (local), HuggingFace
- **Structured prompt** ensures positive + negative + edge case coverage
- **3 export formats**: Excel (styled + summary sheet), CSV (Zephyr import-ready), JSON
- **Zephyr Scale sync**: create or update test cases + link to Jira issue
- **Inline editing**: edit test case name, objective, preconditions, and step fields in-place
- **Filtering**: by priority, label, and search text
- **Persistent local storage**: test cases survive page refresh
- **Works without Jira/Zephyr**: fully functional offline with paste input and file export
