<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:6D28D9,100:F59E0B&height=210&section=header&text=Ink%20n%20Lens&fontSize=58&fontColor=FFFFFF&animation=fadeIn&fontAlignY=36&desc=Stories%20Reimagined%20%E2%80%A2%20Sarvam%20Year-End%20Hackathon%202026&descAlignY=60&descSize=18" width="100%" alt="Ink n Lens Banner" />

[![Live Frontend](https://img.shields.io/badge/Frontend-Vercel%20Live-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://ink-n-lens-by-sarvam-ai.vercel.app)
[![Live Backend](https://img.shields.io/badge/Backend-Render%20Live-10B981?style=for-the-badge&logo=render&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/health)
[![Demo Video](https://img.shields.io/badge/Demo-Watch%20Video-EF4444?style=for-the-badge&logo=google-drive&logoColor=white)](https://drive.google.com/file/d/1ZyJxqQNU)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/docs)
[![React + Vite](https://img.shields.io/badge/UI-React%20%2B%20Vite-38BDF8?style=for-the-badge&logo=react&logoColor=white)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)
[![Sarvam AI](https://img.shields.io/badge/Powered%20By-Sarvam%20AI-F59E0B?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)
[![Hackathon](https://img.shields.io/badge/Track-Read%20More%20Books-EC4899?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)

<br/>

**Turn books, essays, PDFs, and raw text into reimagined narratives, active-recall quizzes, narrated Bulbul audio, and multi-language study packs — powered by all 11 Sarvam AI tools.**

[🚀 Live Web App](https://ink-n-lens-by-sarvam-ai.vercel.app) • [🎬 Demo Video](https://drive.google.com/file/d/1ZyJxqQNU) • [🌐 Backend Health Check](https://ink-n-lens-by-sarvam-ai.onrender.com/health) • [📖 Interactive API Docs](https://ink-n-lens-by-sarvam-ai.onrender.com/docs) • [💻 GitHub Repository](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)

</div>

---

## ✨ What Ink n Lens Does

| Feature | Description | Stack |
| :--- | :--- | :--- |
| 📄 **Document Ingestion** | Upload PDFs, essays, or paste raw text directly (`samples/sample_essay.txt` included) | Sarvam Document AI + FastAPI |
| 📖 **Story Reimagining** | Transforms dense source material into vivid, readable narratives | Sarvam 105B |
| 🧠 **Active-Recall Quizzes** | Generates interactive MCQs with instant scoring alongside the story | Sarvam 105B |
| 🎙️ **Expressive Narration** | Synthesizes chunked, natural voiceovers and streams `.wav` / `.mp3` audio | Bulbul TTS (`synthesize_speech`) |
| 🧰 **11-Tool Sarvam Suite** | Dedicated interactive panel covering the full Sarvam ecosystem | `tools.jsx` + `sarvam_adapters.py` |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[👤 Reader] --> F[⚛️ React + Vite UI<br/>Vercel Live / localhost:5173]
    F -->|POST /process| B[⚡ FastAPI Backend<br/>Render Live]
    F -->|POST /narrate| B
    F -->|POST /sarvam/*| B
    B --> C[🧩 sarvam_client.py<br/>Doc AI • 105B • Bulbul TTS]
    B --> A[🔌 sarvam_adapters.py<br/>Suite Endpoints]
    B --> S[(🔊 generated_audio/<br/>GET /audio/file.wav)]

```

### Project Structure

```text
INK-N-LENS-BY-SARVAM-AI/
├── backend/
│   ├── generated_audio/      # Synthesized .wav / .mp3 narration output
│   ├── main.py               # FastAPI app, CORS allowlist, & audio streaming
│   ├── requirements.txt      # Python dependencies
│   ├── sarvam_adapters.py    # /sarvam/* suite route handlers
│   └── sarvam_client.py      # Document AI, Sarvam 105B, & Bulbul TTS wrapper
├── frontend/
│   ├── src/
│   │   ├── api.js            # Backend API client helpers
│   │   ├── App.jsx           # Main studio layout (Your Page + Bulbul + Tools)
│   │   ├── index.css         # Custom styling & layout system
│   │   ├── main.jsx          # React entry point
│   │   ├── tools.jsx         # Interactive Sarvam 11-tool suite panel
│   │   └── ui.jsx            # Reusable UI primitives
│   ├── .env.example          # Frontend environment template
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── samples/                  # Sample essay / input text files
├── .env.example              # Root environment template
├── .gitignore
└── README.md

```

* **Frontend (`frontend/src/`):** React + Vite app deployed on Vercel (`ink-n-lens-by-sarvam-ai.vercel.app`) with modular API helpers (`api.js`), UI primitives (`ui.jsx`), story/quiz + Bulbul narration views (`App.jsx`), and a full Sarvam tools switcher (`tools.jsx`).
* **Backend (`backend/main.py`):** FastAPI service with dual-CWD imports (`backend.*` and local `backend/`), explicit `CORS_ORIGINS` allowlisting, signature-aware fallbacks (`_maybe_await`, `_call_with_signature_fallback`, `_supports_kwarg`), and safe WAV/MP3 streaming from `backend/generated_audio/`.
* **Client & Adapters (`backend/sarvam_client.py`, `backend/sarvam_adapters.py`):** Wraps document extraction, Sarvam 105B story/quiz generation, Bulbul TTS narration (`synthesize_speech`), and the `/sarvam/*` routes.

---

## 🚀 API Endpoints

### Core Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service status and resolved `audio_dir` |
| `POST` | `/process` | Multipart upload (`file`) or raw `text` + `language` + `mode` → story & quiz |
| `POST` | `/narrate` | JSON `{ text, language, speaker?, output_filename? }` → `/audio/<file>` |
| `GET` | `/audio/{filename}` | Streams generated `.wav` or `.mp3` narration |

### Sarvam Suite Routes (`/sarvam/*`)

| Tool | Route | Notes |
| --- | --- | --- |
| Sarvam 105B | `POST /sarvam/chat` | Core LLM chat & reasoning |
| Token Factory | `POST /sarvam/token-factory/complete` | Fast completion endpoint |
| Sarvam Prism | `POST /sarvam/prism` | Structured extraction / workflows |
| Saaras | `POST /sarvam/saaras` | Speech-to-text (clips up to 30 s) |
| Bulbul | `POST /sarvam/bulbul` | Expressive TTS narration |
| Dictate | `POST /sarvam/dictate` | Dictation transcription (clips up to 30 s) |
| Mayura / Translate | `POST /sarvam/translate`, `/transliterate`, `/detect` | Multi-language translation suite |
| Document AI | `POST /sarvam/documents`, `GET /sarvam/documents/{job_id}` | Async document parsing |
| Content Studio | `POST /sarvam/dubbing`, `GET /sarvam/dubbing/{job_id}`, `POST /sarvam/clone` | Dubbing & voice cloning |
| Voice Agents | Frontend chains Saaras → 105B → Bulbul | Set `VITE_VOICE_AGENT_URL` to link a hosted agent |
| Cowork | — | Frontend prepares a task brief to paste into Cowork |

---

## 🛠️ Local Setup

### 1️⃣ Backend (FastAPI)

```powershell
cd "INK-N-LENS-BY-SARVAM-AI\backend"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000

```

### 2️⃣ Frontend (React + Vite)

```powershell
cd "INK-N-LENS-BY-SARVAM-AI\frontend"
npm install
npm run dev

```

> **Tip:** Copy `.env.example` to `.env` in `frontend/` and set `VITE_API_BASE_URL` to `https://ink-n-lens-by-sarvam-ai.onrender.com` for production (Vercel) or `http://127.0.0.1:8000` for local development.

---

## ☁️ Deployment & Environment

* **Frontend (Vercel):** Deployed at [`ink-n-lens-by-sarvam-ai.vercel.app`](https://www.google.com/url?sa=E&source=gmail&q=https://ink-n-lens-by-sarvam-ai.vercel.app).
* **Backend (Render):** Deployed at [`ink-n-lens-by-sarvam-ai.onrender.com`](https://www.google.com/url?sa=E&source=gmail&q=https://ink-n-lens-by-sarvam-ai.onrender.com), running `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set `CORS_ORIGINS` to a comma-separated list of your allowed frontend origins (avoid `*` with credentials enabled).
* **Git Hygiene:** Keep `backend/.venv`, `backend/__pycache__`, `.env`, and local audio test files (`smoke_test.wav`) out of commits.

---

## ✅ Smoke Test (PowerShell 5.1)

```powershell
$BASE = "[https://ink-n-lens-by-sarvam-ai.onrender.com](https://ink-n-lens-by-sarvam-ai.onrender.com)"
$ErrorActionPreference = "Stop"

# 1. Health & OpenAPI routes
Invoke-RestMethod -Uri "$BASE/health"
$openapi = Invoke-RestMethod -Uri "$BASE/openapi.json"
$openapi.paths.PSObject.Properties.Name \vert{} Where-Object {$_ -like "/sarvam/*" } | Sort-Object

# 2. Core /process (multipart)
curl.exe -s -w "`n%{http_code}" -X POST "$BASE/process" `
  -F "text=Short test essay on reading." `
  -F "language=en-IN" `
  -F "mode=story_and_quiz"

# 3. Core /narrate + audio download
$narratePayload = @{ text = "Hello from Ink n Lens."; language = "en-IN" } | ConvertTo-Json
$narrate = Invoke-RestMethod -Method Post -Uri "$BASE/narrate" -ContentType "application/json" -Body $narratePayload
Invoke-WebRequest -Uri "$BASE$($narrate.audio_url)" -OutFile (Join-Path $env:TEMP "ink_n_lens_smoke.wav")

```

---

Built by **Hrishabh Kumar** ([`@krhrishabh14`](https://www.google.com/search?q=https://github.com/krhrishabh14)) • Team **QUAD ENGINEERS**





**Sarvam Year-End Hackathon (Dec 25–30, 2026)**

*(Just swap `[https://drive.google.com/file/d/1ZyJxqQNU](https://drive.google.com/file/d/1ZyJxqQNU)` with the full share URL from your Drive so the Demo Video link isn't truncated!)*[cite: 6, 7]
