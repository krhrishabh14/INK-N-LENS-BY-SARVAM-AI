```markdown
<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:6D28D9,100:F59E0B&height=210&section=header&text=Ink%20n%20Lens&fontSize=58&fontColor=FFFFFF&animation=fadeIn&fontAlignY=36&desc=Stories%20Reimagined%20%E2%80%A2%20Sarvam%20Year-End%20Hackathon%202026&descAlignY=60&descSize=18" width="100%" alt="Ink n Lens Banner" />

[![Live Backend](https://img.shields.io/badge/Backend-Render%20Live-10B981?style=for-the-badge&logo=render&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/health)
[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-38BDF8?style=for-the-badge&logo=react&logoColor=white)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/docs)
[![Sarvam AI](https://img.shields.io/badge/Powered%20By-Sarvam%20AI-F59E0B?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)
[![Hackathon](https://img.shields.io/badge/Track-Read%20More%20Books-EC4899?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)

<br/>

**Turn books, essays, PDFs, and raw text into reimagined narratives, active-recall quizzes, narrated Bulbul audio, and multi-language study packs.**

[🌐 Live Health Check](https://ink-n-lens-by-sarvam-ai.onrender.com/health) • [📖 Interactive API Docs](https://ink-n-lens-by-sarvam-ai.onrender.com/docs) • [💻 GitHub Repository](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)

</div>

---

## ✨ What Ink n Lens Does

| Feature | Description | Stack |
| :--- | :--- | :--- |
| 📄 **Document Ingestion** | Upload PDFs, essays, or paste raw text directly (`samples/sample_essay.txt` included) | Sarvam Document AI + FastAPI |
| 📖 **Story Reimagining** | Transforms dense source material into vivid, readable narratives | Sarvam 105B |
| 🧠 **Active-Recall Quizzes** | Generates MCQs with answers and explanations right alongside the story | Sarvam 105B |
| 🎙️ **Expressive Narration** | Synthesizes chunked, natural voiceovers and streams `.wav` / `.mp3` audio | Bulbul TTS (`synthesize_speech`) |
| 🌍 **Multi-Language Suite** | 6-language UI support plus 8 live `/sarvam/*` adapter endpoints | FastAPI + Sarvam Adapters |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[👤 Reader] --> F[⚛️ React + Vite UI<br/>Vercel / localhost:5173]
    F -->|POST /process| B[⚡ FastAPI Backend<br/>Render Live]
    F -->|POST /narrate| B
    F -->|POST /sarvam/*| B
    B --> C[🧩 sarvam_client.py<br/>Doc AI • 105B • Bulbul TTS]
    B --> A[🔌 sarvam_adapters.py<br/>8 Suite Endpoints]
    B --> S[(🔊 generated_audio/<br/>GET /audio/file.wav)]

```

* **Frontend (`frontend/src/App.jsx`, `index.css`):** React + Vite interface for text/file input, multi-language selection (`en-IN`, `hi-IN`, and 6-language support), interactive story/quiz cards, and audio playback.
* **Backend (`backend/main.py`):** FastAPI service with dual-CWD imports (`backend.*` and local `backend/`), explicit `CORS_ORIGINS` allowlisting, signature-aware fallbacks (`_maybe_await`, `_call_with_signature_fallback`, `_supports_kwarg`), and safe WAV/MP3 streaming from `backend/generated_audio/`.
* **Client & Adapters (`backend/sarvam_client.py`, `backend/sarvam_adapters.py`):** Wraps document extraction, Sarvam 105B story/quiz generation, Bulbul TTS narration (`synthesize_speech`), and all 8 `/sarvam/*` adapter routes.

---

## 🚀 API Endpoints

### Core Routes

| Method | Endpoint | Purpose | Status |
| --- | --- | --- | --- |
| `GET` | `/health` | Service status and resolved `audio_dir` |  |
| `POST` | `/process` | Multipart upload (`file`) or raw `text` + `language` + `mode` → story & quiz |  |
| `POST` | `/narrate` | JSON `{ text, language, speaker?, output_filename? }` → `/audio/<file>` |  |
| `GET` | `/audio/{filename}` | Streams generated `.wav` or `.mp3` narration |  |

### Sarvam Suite Adapter Routes (`/sarvam/*`)

| Endpoint | Purpose |
| --- | --- |
| `POST /sarvam/translate` | Translate text into target Indian languages |
| `POST /sarvam/prism/score` | Score quiz answers and active-recall attempts |
| `POST /sarvam/token-factory/complete` | Fast single-shot text completions |
| `POST /sarvam/saaras/transcribe-translate` | Audio note transcription & translation |
| `POST /sarvam/dictate/notes` | Turn quick voice notes into structured text |
| `POST /sarvam/voice-agents/session` | Initialize interactive book voice-agent sessions |
| `POST /sarvam/content-studio/dub` | Dubbed narrative intro generation |
| `POST /sarvam/cowork/study-pack` | Structured study-pack generation from book titles |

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

> **Tip:** Set `VITE_API_BASE_URL` to `https://ink-n-lens-by-sarvam-ai.onrender.com` in production (Vercel) or `http://127.0.0.1:8000` for local development.

---

## ☁️ Deployment & Environment

* **Render (`https://ink-n-lens-by-sarvam-ai.onrender.com`):** Runs `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set `CORS_ORIGINS` to a comma-separated list of your allowed frontend origins (avoid `*` with credentials enabled).
* **Git Hygiene:** Keep `backend/.venv`, `.git/index.lock`, and local audio test files (`smoke_test.wav`) out of commits.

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

# 4. All 8 Sarvam adapters
$cases = @(
    @{ Path = "/sarvam/translate"; Body = @{ text = "Stories reimagined"; target_language_code = "hi-IN" } },
    @{ Path = "/sarvam/prism/score"; Body = @{ question = "Main theme?"; options = @("Memory", "Speed"); selected_option = "Memory" } },
    @{ Path = "/sarvam/token-factory/complete"; Body = @{ prompt = "Summarize in one line." } },
    @{ Path = "/sarvam/saaras/transcribe-translate"; Body = @{ text_or_transcript = "Sample audio note"; target_language_code = "hi-IN" } },
    @{ Path = "/sarvam/dictate/notes"; Body = @{ text_or_transcript = "Commute note"; target_language_code = "en-IN" } },
    @{ Path = "/sarvam/voice-agents/session"; Body = @{ book_title = "Why I Am an Atheist" } },
    @{ Path = "/sarvam/content-studio/dub"; Body = @{ text_or_transcript = "Dubbed intro"; target_language_code = "hi-IN" } },
    @{ Path = "/sarvam/cowork/study-pack"; Body = @{ book_title = "The Exploit" } }
)
foreach ($c in $cases) {$null = Invoke-RestMethod -Method Post -Uri "$BASE$($c.Path)" -ContentType "application/json" -Body ($c.Body | ConvertTo-Json)
    "$($c.Path) -> OK"
}

```

---

Built by **Hrishabh Kumar** ([`krhrishabh14`](https://www.google.com/search?q=https://github.com/krhrishabh14)) for the **Sarvam Year-End Hackathon (Dec 25–30, 2026)**
