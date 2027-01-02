<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:6D28D9,100:F59E0B&height=210&section=header&text=Ink%20n%20Lens&fontSize=58&fontColor=FFFFFF&animation=fadeIn&fontAlignY=36&desc=Stories%20Reimagined%20%E2%80%A2%20Sarvam%20Year-End%20Hackathon%202026&descAlignY=60&descSize=18" width="100%" alt="Ink n Lens Banner" />

[![Live Frontend](https://img.shields.io/badge/FRONTEND-VERCEL_LIVE-111827?style=for-the-badge&logo=vercel&logoColor=white)](https://ink-n-lens.vercel.app)
[![Live Backend](https://img.shields.io/badge/BACKEND-RENDER_LIVE-10B981?style=for-the-badge&logo=render&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/health)
[![Interactive API Docs](https://img.shields.io/badge/API_DOCS-FASTAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://ink-n-lens-by-sarvam-ai.onrender.com/docs)
[![React + Vite](https://img.shields.io/badge/UI-REACT_+_VITE-3B82F6?style=for-the-badge&logo=react&logoColor=white)](https://github.com/krhrishabh14/INK-N-LENS)
[![Sarvam AI](https://img.shields.io/badge/POWERED_BY-SARVAM_AI-F59E0B?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS)
[![Track](https://img.shields.io/badge/TRACK-READ_MORE_BOOKS-EC4899?style=for-the-badge)](https://github.com/krhrishabh14/INK-N-LENS)

*Turn books, essays, PDFs, scanned documents, and raw notes into vivid narratives, active-recall quizzes, narrated Bulbul audio, and multilingual study packs — across **23 Indian languages** and **52 verified Bulbul voices**, with all **11 Sarvam AI tools** live.*

[🚀 Live Web App](https://ink-n-lens.vercel.app) • [🌐 Backend Health Check](https://ink-n-lens-by-sarvam-ai.onrender.com/health) • [📖 Interactive API Docs](https://ink-n-lens-by-sarvam-ai.onrender.com/docs) • [💻 GitHub Repository](https://github.com/krhrishabh14/INK-N-LENS)

</div>

---

## 📱 Download the Android App

### [⬇️ Download ink-n-lens.apk](https://github.com/krhrishabh14/INK-N-LENS/releases/latest/download/ink-n-lens.apk)

**Install it (Android 10 or newer):**

1. Open the link above on your phone and download the file.
2. Tap the downloaded file. If Android asks, allow your browser to install apps.
3. Tap **Install**, then open **Ink n Lens**.

The app opens the live web app, so it needs an internet connection. Log in with email or phone and a password (Google sign-in is not available in the app). This is a debug build for testing: to update, uninstall the old app first. The source is in [`android/`](android/), and [`android/PLAY_STORE.md`](android/PLAY_STORE.md) covers publishing.

---

## ✨ What Ink n Lens Does

| Feature | Description | Stack |
| :--- | :--- | :--- |
| 📄 **Document Ingestion & OCR** | Drag-and-drop PDFs, TXT/MD essays (up to **25 MB**), or paste raw text directly; scanned PDFs are automatically guided to **Sarvam Document AI OCR** to extract clean Markdown | Sarvam Document AI + FastAPI |
| 📚 **Search a Book** | Switch between **Paste / Upload** and **Search a Book** right inside the Manuscript Desk to pull passages and chapters into your reading workspace | Open Library + FastAPI |
| 📖 **Configurable Story Reimagining** | Transforms dense source material into readable narratives across **23 Indian languages** with selectable **Story style** (*Story + Quiz*, etc.) and **Story length** (e.g., *Medium ~550w*) | Sarvam 105B |
| 🧠 **Active-Recall Quizzes** | Interactive MCQs with live progress bar, A–D option cards, inline explanation callouts, score summary, and retry | Sarvam 105B |
| 🎙️ **Expressive Narration** | Synthesizes chunked, natural voiceovers in **11 languages / 52 verified voices** and streams `.wav` / `.mp3` audio with playback state handling | Bulbul TTS (`synthesize_speech` & `bulbul:v4-flash`) |
| 🧰 **All 11 Sarvam AI Products Live** | Categorized studio (*Reason & Create*, *Voice & Audio*, *Language & Docs*, *Agents & Studio*) where every tool reads from and writes back to your active manuscript | `tools.jsx` + `sarvam_adapters.py` |

---

## 🎨 Editorial Frontend & UX (`frontend/`)

Built as a lightweight, zero-extra-dependency React + Vite studio (about 76 kB gzipped JS and 8 kB CSS; the 3D header art loads separately, about 133 kB) with an accessible, all-ages reading aesthetic:

- **Dual Themes (Warm Paper & Midnight Ink):** Flash-free light/dark toggle in the top utility bar with WCAG AA contrast tokens, soft paper texture, and `prefers-reduced-motion` support.
- **Top Utility Bar & Live Health Pill:** Pings `GET /health` on load (click to re-check) showing `API Live` (latency in the tooltip), `Waking API…`, or `API Offline`, alongside the theme toggle and rotating 11-script tagline.
- **Sticky Manuscript Desk ("Your page"):**
  - Dual input mode tabs: **Paste / Upload** and **Search a Book**
  - Quick sample chips (*Lost City of Time*, *Reason's Lamp*, *Monsoon Letters*)
  - Live **word count**, **character count**, and **estimated reading time**
  - **Undo** history, **Clear** control, and clickable **Recent** generation chips
  - Styled **drag-and-drop uploader** (`.pdf`, `.txt`, `.md`, **max 25 MB**) that overrides the text box when attached
  - **Story language** (23 Indian languages), **Story style**, and **Story length** controls, plus `Ctrl+↵` generate shortcut
  - **Listen (Bulbul)** narration wired directly to `POST /narrate` with matched language/speaker, plus Copy, Save `.txt`, and Send-to-page actions
- **Categorized 11-Tool Sarvam Studio:**
  - Category filter tabs with live counts: **All tools (11)**, **Reason & Create (3)**, **Voice & Audio (3)**, **Language & Docs (2)**, **Agents & Studio (3)**
  - Consistent secondary button styling across tools (including **Cowork**'s `btn-secondary` action)
  - Persistent mounted panels so outputs survive tab switches
  - **Live Audio Recorder (`AudioPicker`):** Animated waveform bars, live timer (`00:05 / 00:29`), duration progress bar, client-side 16 kHz mono WAV conversion (`toWav`), drag-and-drop audio upload, and playback preview
  - **Pipeline Step Tracker (`StepTracker`):** Live multi-step progress (e.g., Document AI: `Upload → Parse (uploading) → Extract Markdown`, Bulbul, Voice Agents, and Instant Voice Cloning)
  - **Tool-specific controls:** Starter prompt chips & `Enter`-to-send chat in **Sarvam 105B**, instruction presets in **Token Factory**, winner-highlighted probability bars in **Sarvam Prism**, **Bulbul** voice selector, language swap (`⇄`) in **Mayura / Translate** & **Dubbing**, and consent-gated 15 s clips in **Content Studio**.

---

## 🌏 Indian Language & Voice Support

All **52 speaker IDs** are validated directly against `sarvamai.types.TextToSpeechSpeaker`.

### 11 Voice + Story Languages (Story, Quiz, Bulbul TTS, Voice Agents & Translate)

| Language | Code | Native Script | Curated Bulbul Voices |
| :--- | :--- | :--- | :--- |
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

> **Note:** On the Story card, **Listen (Bulbul)** automatically narrates in the language the story was generated in (`resultLang`), and disables gracefully with a tooltip when a text-only language is selected.

---

## 🏗️ Project Structure

```text
INK-N-LENS/
├── backend/
│   ├── generated_audio/      # Synthesized .wav / .mp3 narration output
│   ├── main.py               # FastAPI app, CORS allowlist, language/speaker validation & audio streaming
│   ├── requirements.txt      # Python dependencies
│   ├── sarvam_adapters.py    # /sarvam/* suite route handlers & default speaker fallback
│   └── sarvam_client.py      # Document AI (incl. scanned PDF OCR guidance), Sarvam 105B, & Bulbul TTS
├── frontend/
│   ├── src/
│   │   ├── api.js            # API client, health probe, job polling, WAV converter & clipboard/file helpers
│   │   ├── App.jsx           # Editorial shell, top bar, sticky manuscript desk, quiz & studio switcher
│   │   ├── BookAudio.jsx     # Book search & narrated audio player component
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

---

## 🚀 API Endpoints

### Core Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service status, resolved `audio_dir`, `story_languages` (`23`), and `voice_languages` (`11`) |
| `POST` | `/process` | Multipart upload (`file`, max 25 MB) or raw `text` + `language` (23 Indian languages) + `mode` → story & quiz; scanned PDFs are guided to Document AI OCR |
| `POST` | `/narrate` | JSON `{ text, language, speaker?, pace?, output_filename? }` (11 Bulbul languages) → `/audio/<file>` |
| `GET` | `/audio/{filename}` | Streams generated `.wav` or `.mp3` narration |

### Sarvam Suite Routes (`/sarvam/*`) — All 11 Tools Live

| Category | Tool | Route | Notes |
| --- | --- | --- | --- |
| Reason & Create | **Sarvam 105B** | `POST /sarvam/chat` | Core LLM chat & reasoning over the active page |
| Reason & Create | **Token Factory** | `POST /sarvam/token-factory/complete` | Open-weight LLMs (Gemma 4, GLM 5.3, DeepSeek V4.1 Flash, Qwen 3.8 27B) |
| Reason & Create | **Sarvam Prism** | `POST /sarvam/prism` | Calibrated Yes/No, Choice, and Score probability decisions |
| Voice & Audio | **Saaras** | `POST /sarvam/saaras` | Speech-to-text (`translate`, `transcribe`, `codemix`, `translit`, up to 30 s) |
| Voice & Audio | **Bulbul** | `POST /sarvam/bulbul` | Expressive TTS (`bulbul:v4-flash`, 11 languages, defaults to language-matched speaker) |
| Voice & Audio | **Dictate** | `POST /sarvam/dictate` | Dictation cleanup & transcription (clips up to 30 s) |
| Language & Docs | **Mayura / Translate** | `POST /sarvam/translate`, `/transliterate`, `/detect` | Translation across 23 Indian languages, transliteration & script detection |
| Language & Docs | **Document AI** | `POST /sarvam/documents`, `GET /sarvam/documents/{job_id}` | Async PDF & scanned-document OCR to Markdown (up to 20 pages) |
| Agents & Studio | **Voice Agents** | Frontend chains Saaras → 105B → Bulbul | Optional `VITE_VOICE_AGENT_URL` link supported |
| Agents & Studio | **Content Studio** | `POST /sarvam/dubbing`, `GET /sarvam/dubbing/{job_id}`, `POST /sarvam/clone` | Audio/video dubbing & instant voice cloning (consent required, ≤15 s clip) |
| Agents & Studio | **Cowork** | `POST /api/cowork/run` | Sarvam 105B plan and deliverable for a goal over your page |

---

## 🔐 Sign-in & Auth Configuration

Users can sign in with email or phone number and a password, or via Google OAuth. All API routes that do work require an authenticated user; `/health`, `/auth/*`, `/audio/*`, the API docs and the signed payment webhook are public.

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | Long random secret used to sign session tokens |
| `DATABASE_URL` | PostgreSQL connection string (without it, accounts fall back to SQLite and reset on free-host redeploys) |
| `GOOGLE_CLIENT_ID` | OAuth web client ID; register your deployment origin under **Authorized JavaScript origins** |

### Free credits

Story generation, book stories and narration use credits (text story 4, file story 10, narration 5, book story 6). Each account is topped up to `FREE_CREDITS` (default 30) once a day. Failed requests are refunded. Balances are kept in a local SQLite file, so they reset when a free host redeploys.

**Upgrade plans** (₹49 / 150 credits, ₹99 / 360, ₹199 / 850) are paid month by month through Razorpay, with no auto-debit. Each payment also unlocks **Epic** stories (about 2,000–2,500 words) for 30 days; set `EPIC_FREE=true` to open Epic to everyone for a demo. To switch them on, set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` on the backend, and add a Razorpay webhook for the `order.paid` event pointing to `/billing/razorpay/webhook`. Use test keys until balances move to a persistent database.

> **Auth limitations:** Email addresses and phone numbers are not currently verified (no OTP or email confirmation link), and password reset is not yet implemented.

---

## 🛠️ Local Setup

### 1️⃣ Backend (FastAPI)

```powershell
cd "INK-N-LENS\backend"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000

```

Or run from the repo root using the root virtual environment:

```powershell
.\.venv\Scripts\uvicorn.exe backend.main:app --reload --host 127.0.0.1 --port 8000

```

### 2️⃣ Frontend (React + Vite)

```powershell
cd "INK-N-LENS\frontend"
npm install
npm run dev

```

Copy `.env.example` to `.env` in `frontend/` and set `VITE_API_BASE_URL` to `https://ink-n-lens-by-sarvam-ai.onrender.com` for production or `http://127.0.0.1:8000` for local development.

---

## ☁️ Deployment & Environment

* **Frontend (Vercel):** [ink-n-lens.vercel.app](https://ink-n-lens.vercel.app)
* **Backend (Render):** [ink-n-lens-by-sarvam-ai.onrender.com](https://ink-n-lens-by-sarvam-ai.onrender.com) (`uvicorn main:app --host 0.0.0.0 --port $PORT`)
* **Environment Variables:**
* Backend: `SARVAM_API_KEY`, `CORS_ORIGINS` (comma-separated allowlist; avoid `*` with credentials enabled), `AUTH_SECRET`, `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `FREE_CREDITS`
* Frontend: `VITE_API_BASE_URL`, optional `VITE_VOICE_AGENT_URL`


* **Git Hygiene:** Keep `.venv/`, `backend/__pycache__/`, `node_modules/`, `dist/`, `.env`, and generated `.wav` / `.mp3` files out of commits.

---

## ✅ Tests

```bash
pip install -r backend/requirements.txt pytest
pytest backend
```

The tests cover credits, refunds and audio file naming. They do not call Sarvam, so no API key is needed.

A quick check of a running server:

```bash
curl https://ink-n-lens-by-sarvam-ai.onrender.com/health
```

---

## 🤝 Contributors & AI Assistance

Built by **Hrishabh Kumar** ([@krhrishabh14](https://github.com/krhrishabh14)) • Team **QUAD ENGINEERS** for the **Sarvam Year-End Hackathon (Dec 25–30, 2026)**.

AI coding assistants were used during development and may appear in the repository's contributor graph:

* **Claude** ([@claude](https://github.com/claude)) — Code assistance, debugging, refactoring, and documentation drafting.
* **GitHub Copilot** ([@Copilot](https://github.com/apps/github-copilot-cli)) — Inline completions, boilerplate suggestions, and quick edits.

All product direction, Sarvam AI integrations, architecture choices, testing, and final code reviews were led and verified by **Hrishabh Kumar**.
