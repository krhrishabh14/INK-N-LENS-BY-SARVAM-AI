# Ink n Lens — Stories Reimagined

<p align="center">
  <img src="https://img.shields.io/badge/Hackathon-Sarvam%20Year--End%202026-D4AF37?style=for-the-badge" alt="Sarvam Year-End Hackathon" />
  <img src="https://img.shields.io/badge/Track-Read%20More%20Books-1F6FEB?style=for-the-badge" alt="Track: Read More Books" />
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React + Vite" />
</p>

> Built for the **Sarvam Year-End Hackathon (Dec 25–30, 2026)** · **Track: Read More Books**  
> **Ink n Lens** transforms dense essays, book chapters, and PDFs into crisp cinematic narratives, interactive active-recall quiz cards, and natural voice narrations—powered end-to-end by the **Sarvam AI** stack.

---

## ✨ Features

- **Document & Text Ingestion** *(Blue)*: Paste raw passages or drag-and-drop `.txt` / `.pdf` chapters with Sarvam Document AI support.
- **Cinematic Retelling & Active Recall** *(Gold)*: Rewrites dense reading material into short-form stories, strips reasoning scratchpad tags, and generates 3 interactive quiz cards via **Sarvam 105B**.
- **Voice Narration Controls** *(Emerald)*: Converts narratives into playable `.wav` audio via **Bulbul v4 Flash** with language, speaker, pace, and playback-speed controls.
- **Minimalist Dark UI** *(Obsidian & Gold)*: Matte black, grayscale, and gold interface built with React + Vite.

---

## 🛠 Tech Stack

| Layer | Technologies | Accent |
| :--- | :--- | :--- |
| **Backend** | FastAPI, Python, `httpx`, `python-dotenv`, Uvicorn | Teal |
| **Frontend** | React, Vite, JavaScript, CSS, HTML | Cyan |
| **AI Stack** | Sarvam Document AI · Sarvam 105B (`/v1/chat/completions`) · Bulbul v4 Flash (`/text-to-speech`) | Gold |

---

## 📂 Project Structure

```text
INK-N-LENS-BY-SARVAM-AI/
├── .venv/                     # Root Python virtual environment (ignored)
├── .vscode/                   # VS Code workspace settings
├── backend/
│   ├── generated_audio/       # Saved Bulbul WAV narrations
│   ├── main.py                # FastAPI endpoints (/health, /process, /narrate) & CORS
│   ├── sarvam_client.py       # Async Sarvam AI client (loads root .env)
│   └── requirements.txt
├── frontend/
│   ├── node_modules/          # Frontend dependencies (ignored)
│   ├── src/
│   │   ├── App.jsx            # Input, story/quiz rendering, & audio player
│   │   ├── index.css          # Matte black / grayscale / gold theme
│   │   └── main.jsx
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   └── vite.config.js
├── samples/
│   └── sample_essay.txt       # Built-in sample essay for quick testing
├── .env                       # Local environment variables (ignored)
├── .env.example               # Template for required environment variables
├── .gitignore
└── README.md
```

---

## 🚀 Local Setup

### 1. Clone & Configure Environment Variables

```bash
git clone [https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI.git](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI.git)
cd INK-N-LENS-BY-SARVAM-AI
```

Create a `.env` file in the **project root** (next to `README.md`):

```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

### 2. Start the Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

API runs at `http://127.0.0.1:8000` (health check: `http://127.0.0.1:8000/health`).

### 3. Start the Frontend (React + Vite)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (or `http://localhost:5174` if `5173` is already in use) in your browser.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Returns `{"status": "ok"}` |
| `POST` | `/process` | Accepts raw text or uploaded file (`multipart/form-data`) and returns `source_chars`, `story` / `reimagined`, and `quiz` |
| `POST` | `/narrate` | Accepts `{ text, language_code, speaker, pace }` and returns a `.wav` audio file via Bulbul v4 Flash |

---

## 📍 Build Progress

- [x] **Day 1:** Repo setup, FastAPI backend, React/Vite MVP, CORS & `.env` loading, end-to-end *Sarvam 105B* + *Bulbul v4 Flash* flow working locally
- [ ] **Day 2:** Polish Sarvam 105B prompt & response parsing (strip reasoning scratchpad, structure quiz cards)
- [ ] **Day 3:** Full Sarvam Document AI PDF extraction + error handling
- [ ] **Day 4:** Language/speaker selector for Bulbul narration & UI polish
- [ ] **Day 5:** Final demo recording, deployment & hackathon submission

---

## 👤 Author

**Hrishabh Kumar** · Ink n Lens (*Stories Reimagined*)
