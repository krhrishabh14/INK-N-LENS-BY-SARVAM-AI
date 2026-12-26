<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:6D28D9,100:F59E0B&height=210&section=header&text=Ink%20n%20Lens&fontSize=58&fontColor=FFFFFF&animation=fadeIn&fontAlignY=36&desc=Stories%20Reimagined%20%E2%80%A2%20Sarvam%20Year-End%20Hackathon%202026&descAlignY=60&descSize=18" width="100%" alt="Ink n Lens Banner" />

[![Live Frontend](https://img.shields.io/badge/Frontend-Vercel%20Live-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://ink-n-lens-by-sarvam-ai.vercel.app)
[![Live Backend](https://img.shields.io/badge/Backend-Render%20Live-10B981?style=for-the-badge&logo=render&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/health)
[![Demo Video](https://img.shields.io/badge/Demo-Watch%20Video-EF4444?style=for-the-badge&logo=google-drive&logoColor=white)](https://drive.google.com/file/d/1ZyJxqQNUN0vT85dBETNsYz7DPct3tcTq/view?usp=drive_link)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/docs)
[![React + Vite](https://img.shields.io/badge/UI-React%20%2B%20Vite-38BDF8?style=for-the-badge&logo=react&logoColor=white)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)
[![Sarvam AI](https://img.shields.io/badge/Powered%20By-Sarvam%20AI-F59E0B?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)
[![Hackathon](https://img.shields.io/badge/Track-Read%20More%20Books-EC4899?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)

<br/>

**Turn books, essays, PDFs, and raw text into reimagined narratives, active-recall quizzes, narrated Bulbul audio, and multi-language study packs — across 23 Indian languages and 52 verified Bulbul voices.**

[🚀 Live Web App](https://ink-n-lens-by-sarvam-ai.vercel.app) • [🎬 Demo Video](https://drive.google.com/file/d/1ZyJxqQNUN0vT85dBETNsYz7DPct3tcTq/view?usp=drive_link) • [🌐 Backend Health Check](https://ink-n-lens-by-sarvam-ai.onrender.com/health) • [📖 Interactive API Docs](https://ink-n-lens-by-sarvam-ai.onrender.com/docs) • [💻 GitHub Repository](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI)

</div>

---

## ✨ What Ink n Lens Does

| Feature | Description | Stack |
| :--- | :--- | :--- |
| 📄 **Document Ingestion** | Drag-and-drop PDFs, TXT/MD essays, or paste raw text directly (`samples/sample_essay.txt` included) | Sarvam Document AI + FastAPI |
| 📖 **Story Reimagining** | Transforms dense source material into vivid, readable narratives in **23 Indian languages** | Sarvam 105B |
| 🧠 **Active-Recall Quizzes** | Interactive MCQs with lettered options, progress bar, explanation callouts, scoring, and retry | Sarvam 105B |
| 🎙️ **Expressive Narration** | Synthesizes chunked, natural voiceovers in **11 languages / 52 verified voices** and streams `.wav` / `.mp3` audio | Bulbul TTS (`synthesize_speech` & `bulbul:v4-flash`) |
| 🧰 **11-Tool Sarvam Suite** | Categorized studio covering the full Sarvam AI ecosystem with persistent state across tab switches | `tools.jsx` + `sarvam_adapters.py` |

---

## 🎨 New Editorial Frontend & UX

The frontend (`frontend/`) is a **zero-extra-dependency** React + Vite studio built around an editorial stationery aesthetic — keeping the bundle lightweight (`~62 kB` gzipped JS, `~6.4 kB` gzipped CSS) while delivering a polished reading and voice experience:

* **Dual Themes (Warm Paper & Midnight Ink):** Persistent light/dark theme toggle in the top bar with a flash-free bootstrap script in `index.html`, WCAG AA contrast tokens, subtle paper grain texture, ambient aurora gradients, and `prefers-reduced-motion` support.
* **Custom Inline SVG Icon System (`icons.jsx`):** Consistent Lucide-style icons and an animated `BrandMark` lens emblem with zero external icon packages.
* **Top Utility Bar & Live Health Pill:** Pings `GET /health` on load (click to re-check) showing **API Live**, **Waking API…**, or **API Offline**, alongside the theme switcher and rotating 11-script hero tagline.
* **Sticky Manuscript Desk ("Your page"):**
  * Quick sample chips (*Lost City of Time*, *Reason's Lamp*, *Monsoon Letters*)
  * Live **word count**, **character count**, and **estimated reading time**
  * **Undo** history and **Clear** controls
  * Styled **drag-and-drop** document uploader (`.pdf`, `.txt`, `.md`) with file chip preview
  * Shimmer loading state while generating stories & quizzes
  * **Listen (Bulbul)** narration wired directly to `POST /narrate` using the generated story's matched language and default speaker, plus Copy, Save `.txt`, and Send-to-page actions
* **Interactive Active-Recall Quiz:** Live answered progress bar, `A`–`D` option cards, inline explanation callouts, completion summary banner with percentage score, and **Retry quiz** reset.
* **Categorized 11-Tool Sarvam Studio:**
  * Category filter tabs (*All tools*, *Reason & Create*, *Voice & Audio*, *Language & Docs*, *Agents & Studio*) with model badges and persistent mounted panels so outputs survive tab switching
  * **Live Audio Recorder (`AudioPicker`):** Animated waveform bars, live timer (`00:05 / 00:29`), duration progress bar, client-side 16 kHz mono WAV conversion (`toWav`), drag-and-drop audio upload, and playback preview
  * **Pipeline Step Tracker (`StepTracker`):** Live step-by-step progress across multi-call workflows (**Bulbul**, **Document AI**, **Voice Agents**, and **Instant Voice Cloning**)
  * **Tool-specific polish:** Starter prompt chips & `Enter`-to-send chat in **Sarvam 105B**, instruction presets in **Token Factory**, winner-highlighted probability bars in **Sarvam Prism**, **Bulbul voice selector**, language swap (`⇄`) in **Mayura / Translate** & **Dubbing**, sub-tabs + consent card (15 s cap) in **Content Studio**, and copy/download toast notifications across the app.

---

## 🌏 Indian Language & Voice Support

All **52 speaker IDs** are validated directly against `sarvamai.types.TextToSpeechSpeaker`.

### 11 Voice + Story Languages (Story, Quiz, Bulbul TTS, Voice Agents & Translate)

| Language | Code | Native Script | Curated Bulbul Voices |
| :--- | :---: | :---: | :--- |
| English | `en-IN` | English | 6 (Shubh, Aditi, Simran, Ishita, Chandrika, Sarang) |
| Hindi | `hi-IN` | हिन्दी | 6 (Roopa, Shubh Dramatic, Simran, Shilpa, Tanya, Aparna) |
| Bengali | `bn-IN` | বাংলা | 3 (Roopa, Arnab, Bimal) |
| Tamil | `ta-IN` | தமிழ் | 4 (Gokul, Meenakshi, Vijay, Aravind) |
| Telugu | `te-IN` | తెలుగు | 6 (Kavitha, Tarun, Lavanya, Chiranjeevi, Harika, Venkat) |
| Marathi | `mr-IN` | मराठी | 6 (Rupali, Mrunal, Neha, Soham, Mukul, Ishita) |
| Gujarati | `gu-IN` | ગુજરાતી | 3 (Bhavik, Pooja Conv., Pooja Clear) |
| Kannada | `kn-IN` | ಕನ್ನಡ | 5 (Chaitra, Suchitra, Hamsa, Prajwal, Chetan) |
| Malayalam | `ml-IN` | മലയാളം | 4 (Anagha, Midhun, Nimisha, Sreejith) |
| Punjabi | `pa-IN` | ਪੰਜਾਬੀ | 4 (Harpreet, Anand Conv., Anand Clear, Jaspal) |
| Odia | `od-IN` | ଓଡ଼ିଆ | 5 (Barsha, Soumya, Debasish, Prasanta, Niranjan) |

### 12 Additional Scheduled Indian Languages (Story, Quiz & Mayura / Translate — Text Only)

Assamese (`as-IN`) • Urdu (`ur-IN`) • Nepali (`ne-IN`) • Konkani (`kok-IN`) • Kashmiri (`ks-IN`) • Maithili (`mai-IN`) • Manipuri (`mni-IN`) • Bodo (`brx-IN`) • Dogri (`doi-IN`) • Sanskrit (`sa-IN`) • Santali (`sat-IN`) • Sindhi (`sd-IN`)

> **Note:** On the Story card, **Listen (Bulbul)** automatically narrates in the language the story was generated in (`resultLang`), and disables gracefully with a tooltip when a text-only language is used.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[👤 Reader] --> F[⚛️ React + Vite UI<br/>Vercel Live / localhost:5173]
    F -->|GET /health| B[⚡ FastAPI Backend<br/>Render Live]
    F -->|POST /process| B
    F -->|POST /narrate| B
    F -->|POST /sarvam/*| B
    B --> C[🧩 sarvam_client.py<br/>Doc AI • 105B • Bulbul v4 Pro]
    B --> A[🔌 sarvam_adapters.py<br/>Suite Endpoints]
    B --> S[(🔊 generated_audio/<br/>GET /audio/file.wav)]
```

### Project Structure

```text
INK-N-LENS-BY-SARVAM-AI/
├── backend/
│   ├── generated_audio/      # Synthesized .wav / .mp3 narration output
│   ├── main.py               # FastAPI app, CORS allowlist, language/speaker validation & audio streaming
│   ├── requirements.txt      # Python dependencies
│   ├── sarvam_adapters.py    # /sarvam/* suite route handlers & default speaker fallback
│   └── sarvam_client.py      # Document AI, Sarvam 105B (23 languages), & Bulbul TTS (11 languages)
├── frontend/
│   ├── src/
│   │   ├── api.js            # API client, health probe, job polling, WAV converter & clipboard/file helpers
│   │   ├── App.jsx           # Editorial shell, top bar, sticky manuscript desk, quiz & studio switcher
│   │   ├── icons.jsx         # Lightweight inline SVG icon library & BrandMark emblem
│   │   ├── index.css         # Warm Paper / Midnight Ink design tokens, responsive layout & animations
│   │   ├── main.jsx          # React entry point
│   │   ├── tools.jsx         # All 11 interactive Sarvam tool panels
│   │   └── ui.jsx            # Language/voice registries, DropZone, AudioPicker, StepTracker & shared UI
│   ├── .env.example          # Frontend environment template
│   ├── index.html            # SVG favicon, fonts & flash-free theme bootstrap
│   ├── package.json
│   └── vite.config.js
├── samples/
│   └── sample_essay.txt      # Sample input passage
├── .env.example              # Root environment template
├── .gitignore
└── README.md
```

* **Frontend (`frontend/src/`):** React + Vite app deployed on Vercel (`ink-n-lens-by-sarvam-ai.vercel.app`) with modular API helpers (`api.js`), inline SVG icons (`icons.jsx`), shared UI & language/voice registries (`ui.jsx`), editorial manuscript desk + active-recall quiz + `/narrate` playback (`App.jsx`), and the categorized 11-tool Sarvam studio (`tools.jsx`).
* **Backend (`backend/main.py`):** FastAPI service with dual-CWD imports (`backend.*` and local `backend/`), explicit `CORS_ORIGINS` allowlisting, signature-aware fallbacks (`_maybe_await`, `_call_with_signature_fallback`, `_supports_kwarg`), proper `language_code` + `speaker` + `pace` forwarding to `synthesize_speech`, and safe WAV/MP3 streaming from `backend/generated_audio/`.
* **Client & Adapters (`backend/sarvam_client.py`, `backend/sarvam_adapters.py`):** Wraps document extraction, Sarvam 105B story/quiz generation across all 23 `LANGUAGE_NAMES`, Bulbul TTS narration with `DEFAULT_SPEAKERS` for all 11 voice languages, and the `/sarvam/*` routes.

---

## 🚀 API Endpoints

### Core Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service status, resolved `audio_dir`, `story_languages` (`23`), and `voice_languages` (`11`) |
| `POST` | `/process` | Multipart upload (`file`) or raw `text` + `language` (23 Indian languages) + `mode` → story & quiz |
| `POST` | `/narrate` | JSON `{ text, language, speaker?, pace?, output_filename? }` (11 Bulbul languages) → `/audio/<file>` |
| `GET` | `/audio/{filename}` | Streams generated `.wav` or `.mp3` narration |

### Sarvam Suite Routes (`/sarvam/*`)

| Tool | Route | Notes |
| --- | --- | --- |
| Sarvam 105B | `POST /sarvam/chat` | Core LLM chat & reasoning over the active page |
| Token Factory | `POST /sarvam/token-factory/complete` | Open-weight LLMs (Gemma 4, GLM 5.3, DeepSeek V4.1 Flash, Qwen 3.8 27B) |
| Sarvam Prism | `POST /sarvam/prism` | Calibrated Yes/No, Choice, and Score probability decisions |
| Saaras | `POST /sarvam/saaras` | Speech-to-text (`translate`, `transcribe`, `codemix`, `translit`, up to 30 s) |
| Bulbul | `POST /sarvam/bulbul` | Expressive TTS (`bulbul:v4-flash`, 11 languages, defaults to language-matched speaker) |
| Dictate | `POST /sarvam/dictate` | Dictation cleanup & transcription (clips up to 30 s) |
| Mayura / Translate | `POST /sarvam/translate`, `/transliterate`, `/detect` | Translation across 23 Indian languages, transliteration & script detection |
| Document AI | `POST /sarvam/documents`, `GET /sarvam/documents/{job_id}` | Async document parsing to Markdown (up to 20 pages) |
| Content Studio | `POST /sarvam/dubbing`, `GET /sarvam/dubbing/{job_id}`, `POST /sarvam/clone` | Audio/video dubbing & instant voice cloning (consent required, ≤15 s clip) |
| Voice Agents | Frontend chains Saaras → 105B → Bulbul | Not Sarvam's hosted product; set `VITE_VOICE_AGENT_URL` to link one |
| Cowork | — | Frontend prepares a downloadable task brief to paste into Cowork |

---

## 🛠️ Local Setup

### 1️⃣ Backend (FastAPI)

```powershell
cd "INK-N-LENS-BY-SARVAM-AI\backend"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

> Or run from the repo root using the root virtual environment:
> `.\.venv\Scripts\uvicorn.exe backend.main:app --reload --host 127.0.0.1 --port 8000`

### 2️⃣ Frontend (React + Vite)

```powershell
cd "INK-N-LENS-BY-SARVAM-AI\frontend"
npm install
npm run dev
```

> **Tip:** Copy `.env.example` to `.env` in `frontend/` and set `VITE_API_BASE_URL` to `https://ink-n-lens-by-sarvam-ai.onrender.com` for production (Vercel) or `http://127.0.0.1:8000` for local development.

---

## ☁️ Deployment & Environment

* **Frontend (Vercel):** Deployed at [`ink-n-lens-by-sarvam-ai.vercel.app`](https://ink-n-lens-by-sarvam-ai.vercel.app).
* **Backend (Render):** Deployed at [`ink-n-lens-by-sarvam-ai.onrender.com`](https://ink-n-lens-by-sarvam-ai.onrender.com), running `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set `CORS_ORIGINS` to a comma-separated list of your allowed frontend origins (avoid `*` with credentials enabled).
* **Environment Variables:**
  * Backend: `SARVAM_API_KEY`, `CORS_ORIGINS`
  * Frontend: `VITE_API_BASE_URL`, optional `VITE_VOICE_AGENT_URL`
* **Git Hygiene:** Keep `.venv/`, `backend/__pycache__/`, `node_modules/`, `dist/`, `.env`, and generated `.wav`/`.mp3` files out of commits.

---

## ✅ Smoke Test (PowerShell 5.1)

```powershell
$BASE = "https://ink-n-lens-by-sarvam-ai.onrender.com"
$ErrorActionPreference = "Stop"

# 1. Health & OpenAPI routes
Invoke-RestMethod -Uri "$BASE/health"
$openapi = Invoke-RestMethod -Uri "$BASE/openapi.json"
$openapi.paths.PSObject.Properties.Name | Where-Object { $_ -like "/sarvam/*" } | Sort-Object

# 2. Core /process (multipart)
curl.exe -s -w "`n%{http_code}" -X POST "$BASE/process" `
  -F "text=Short test essay on reading." `
  -F "language=hi-IN" `
  -F "mode=story_and_quiz"

# 3. Core /narrate + audio download (with explicit Bulbul speaker)
$narratePayload = @{
  text = "Hello from Ink n Lens."
  language = "en-IN"
  speaker = "shubh_en_narration"
} | ConvertTo-Json
$narrate = Invoke-RestMethod -Method Post -Uri "$BASE/narrate" -ContentType "application/json" -Body $narratePayload
Invoke-WebRequest -Uri "$BASE$($narrate.audio_url)" -OutFile (Join-Path $env:TEMP "ink_n_lens_smoke.wav")
```

---

<div align="center">

Built by **Hrishabh Kumar** ([`@krhrishabh14`](https://github.com/krhrishabh14)) • Team **QUAD ENGINEERS**

**Sarvam Year-End Hackathon (Dec 25–30, 2026)**

</div>
