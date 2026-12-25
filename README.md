# Ink n Lens — Stories Reimagined

**Built for the Sarvam Year-End Hackathon (Dec 25–30, 2026) · Track: Read More Books**

Ink n Lens transforms dense essays, book chapters, and PDFs into crisp, cinematic narratives, active-recall quiz questions, and natural voice narrations—powered end-to-end by the **Sarvam AI** stack.

---

## ✨ Features

- **Document & Text Ingestion:** Paste raw text or upload `.txt`/`.pdf` chapters (Sarvam Document AI integration).
- **Cinematic Retelling & Active Recall:** Rewrites dense passages into short-form narratives paired with 3 active-recall quiz questions using **Sarvam 105B**.
- **Voice Narration:** Converts generated stories directly into playable WAV audio using **Bulbul v4 Flash** (`POST /text-to-speech`).
- **Minimalist Dark UI:** Matte black, grayscale, and gold interface built with React + Vite.

---

## 🛠 Tech Stack

- **Backend:** FastAPI, Python, `httpx`, `python-dotenv`, Uvicorn
- **Frontend:** React, Vite
- **AI Stack:** Sarvam Document AI · Sarvam 105B (`/v1/chat/completions`) · Bulbul v4 Flash (`/text-to-speech`)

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

### 1. Clone & configure environment variables
```powershell
git clone https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI.git
cd INK-N-LENS-BY-SARVAM-AI
```
Create a `.env` file in the **project root** (next to `README.md`) and add your Sarvam API key:
```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

### 2. Start the Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```
The API will be live at `http://127.0.0.1:8000` (health check: `http://127.0.0.1:8000/health`).

### 3. Start the Frontend (React + Vite)
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Returns `{"status": "ok"}` |
| `POST` | `/process` | Accepts raw `text` or uploaded `file` (`multipart/form-data`) and returns `source_chars` + `reimagined` story & quiz |
| `POST` | `/narrate` | Accepts `{ text, language_code, speaker, pace }` and streams back a `.wav` audio file via Bulbul v4 Flash |

---

## 📍 Build Progress

## 📍 Build Progress
- [x] *Day 1:* Repo setup, FastAPI backend, React/Vite MVP, CORS & .env loading, end-to-end *Sarvam 105B* + *Bulbul v4 Flash* flow working locally
- [x] *Day 2:* Polish Sarvam 105B prompt & response parsing (strip reasoning scratchpad, structure quiz cards)
- [ ] *Day 3:* Full Sarvam Document AI PDF extraction + error handling
- [x] *Day 4:* Language/speaker selector for Bulbul narration & UI polish
- [ ] *Day 5:* Final demo recording, deployment & hackathon submission
---

## 👤 Author

**Hrishabh Kumar** · Ink n Lens (*Stories Reimagined*)