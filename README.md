
```text
ink-n-lens-sarvam-ai/
├── backend/
│   ├── main.py              # FastAPI server exposing /process and /narrate
│   ├── sarvam_client.py     # Calls Document AI, Sarvam 105B, and Bulbul
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Upload → Reimagined Story + Audio Player + Quiz
│   │   └── index.css        # Matte black / grayscale / gold theme
│   └── package.json
├── samples/
│   └── sample_essay.txt     # Built-in demo essay for 1-click judge testing
├── .env.example             # SARVAM_API_KEY=your_key_here
└── README.md

```

* **Day 1 (Dec 25) — Init & API Wiring (`Started`, +5 pts, Day 1 streak):** Create the public repo, push `.env.example`, `README.md`, and `backend/sarvam_client.py` wired to **Document AI** and **Sarvam 105B**. Submit **Started** via [Send update](https://www.sarvam.ai/year-end-hackathon#update).
* **Day 2 (Dec 26) — Voice Narration (+3 pts streak, +10 pts post #1):** Add **Bulbul** TTS endpoint, save generated audio, and commit. Share a short screen recording tagging `@SarvamAI` and `@SarvamForDevs` with `#SarvamYearEndHackathon`, then add it in [Add a social post](https://www.sarvam.ai/year-end-hackathon#update).
* **Day 3 (Dec 27) — Frontend MVP (`Building`, +15 pts, +3 pts streak):** Wire up upload/paste input, story card, audio player, and 3-question recall quiz in React. Log **Building**.
* **Day 4 (Dec 28) — Demo Mode & Polish (+3 pts streak, +10 pts post #2):** Add the 1-click sample essay button so judges can test immediately, polish the UI, and share your second build post.
* **Day 5 (Dec 29–30) — Ship (`Shipped`, +25 pts, +3 pts streak, +10 pts feedback):** Finalize setup steps, add a live link or 60-second demo video, submit **Shipped**, and complete the [Open feedback form](https://tally.so/r/EqK2bo).

---

### `README.md` (Copy & Save)

```markdown
# Ink n Lens — Stories Reimagined

> Turning books, chapters, and historical essays into bite-sized narrated stories and active-recall quizzes.

Built for the **Sarvam Year-End Hackathon** (Dec 25–30) — **Track: Read More Books (Resolution 01)**.

## Why Ink n Lens?
Most people abandon dense books and essays halfway through. **Ink n Lens** helps readers finish more and actually remember what they read by converting uploaded chapters or PDFs into:
1. A crisp, cinematic short-form narrative (*"reimagined"* summary).
2. 3–5 active-recall quiz questions to lock in key ideas.
3. Expressive audio narration in natural Indian voices so you can revise on the go.

## Sarvam AI Stack (3 Products)
- **Document AI** — Parses and extracts clean text from scanned book pages, PDFs, or images.
- **Sarvam 105B** — Rewrites dense chapters into engaging narrative scripts, takeaways, and recall quizzes.
- **Bulbul** — Generates natural text-to-speech audio narration for the reimagined story.

## Project Structure
```text
ink-n-lens-sarvam/
├── backend/
│   ├── main.py              # API routes (/upload, /generate, /narrate)
│   ├── sarvam_client.py     # Sarvam Document AI, 105B & Bulbul integrations
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main UI (Upload, Story Card, Audio Player, Quiz)
│   │   └── index.css        # Minimal matte black, grayscale & gold styling
│   └── package.json
├── samples/
│   └── sample_essay.txt     # One-click demo text for quick testing
├── .env.example
└── README.md

```

## Quick Start

### 1. Clone the repository

```bash
git clone [https://github.com/krhrishabh14/ink-n-lens-sarvam-ai.git](https://github.com/krhrishabh14/INK-N-LENS-BY-SARVAM-AI.git)
cd ink-n-lens-sarvam

```

### 2. Configure environment variables

Get your API key from Sarvam Indus and create a `.env` file in the root directory:

```bash
cp .env.example .env

```

Add your key:

```env
SARVAM_API_KEY=your_sarvam_api_key_here

```

### 3. Run the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload

```

### 4. Run the frontend

```bash
cd frontend
npm install
npm run dev

```

## Demo & Links

* **Live Demo:** `<add-deployed-url-here>`
* **Demo Video (60s):** `<add-video-link-here>`
* **Social Updates:** `#SarvamYearEndHackathon`

## Hackathon Checklist

* [x] Track: Read More Books (Resolution 01)
* [ ] Public GitHub repo with daily commits (Dec 25–30)
* [ ] 3 Sarvam AI products integrated (Document AI, Sarvam 105B, Bulbul)
* [ ] 2 social posts tagging `@SarvamAI` and `@SarvamForDevs`
* [ ] Sarvam product feedback form submitted

## License

MIT License

```

```
