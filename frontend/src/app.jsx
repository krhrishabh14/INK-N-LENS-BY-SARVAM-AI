import { useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

const SAMPLE_ESSAY = `It is not vanity, but a deep conviction born of observation and study, that makes me refuse to bend to blind faith. A man who tries to think for himself must question every inherited dogma before accepting it as truth. Reason is our sharpest lamp in the dark—not because it answers every mystery at once, but because it refuses to trade honesty for comfort.`;

const VOICE_OPTIONS = [
  { id: "shubh_en_narration", label: "Shubh — Story Narration (EN)" },
  { id: "rustom_en_suspense", label: "Rustom — Suspense & Drama (EN)" },
  { id: "chandrika_en_stories", label: "Chandrika — Warm Stories (EN)" },
  { id: "aparna_en_companion", label: "Aparna — Expressive Companion (EN)" },
  { id: "girish_en_documentary", label: "Girish — Documentary (EN)" },
];

function renderWithHighlightedTags(text) {
  const parts = text.split(/(<\/?(?:happy|sad|angry|fear|confused|lust|whisper|shout)>|\[(?:LAUGH|CRY|SIGH|COUGH)\])/g);
  return parts.map((part, idx) => {
    const isTag =
      /^<\/?(happy|sad|angry|fear|confused|lust|whisper|shout)>$/.test(part) ||
      /^\[(LAUGH|CRY|SIGH|COUGH)\]$/.test(part);
    return isTag ? (
      <span key={idx} className="tag-highlight">
        {part}
      </span>
    ) : (
      part
    );
  });
}

export default function App() {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [result, setResult] = useState("");
  const [speaker, setSpeaker] = useState("shubh_en_narration");
  const [audioUrl, setAudioUrl] = useState("");
  const [loadingProcess, setLoadingProcess] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [error, setError] = useState("");

  async function handleProcess() {
    setError("");
    setAudioUrl("");
    if (!text.trim() && !file) {
      setError("Please paste some text or upload a file first.");
      return;
    }

    setLoadingProcess(true);
    try {
      const formData = new FormData();
      if (file) {
        formData.append("file", file);
      } else {
        formData.append("text", text);
      }

      const resp = await fetch(`${API_BASE}/process`, {
        method: "POST",
        body: formData,
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.detail || `Request failed (${resp.status})`);
      }

      const data = await resp.json();
      setResult(data.content || "");
    } catch (err) {
      setError(err.message || "Failed to process text.");
    } finally {
      setLoadingProcess(false);
    }
  }

  async function handleNarrate() {
    if (!result.trim()) return;
    setError("");
    setLoadingAudio(true);

    try {
      const resp = await fetch(`${API_BASE}/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: result,
          language_code: "en-IN",
          speaker,
          pace: 1.0,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.detail || `Audio failed (${resp.status})`);
      }

      const blob = await resp.blob();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err.message || "Failed to generate audio.");
    } finally {
      setLoadingAudio(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="header">
        <div className="brand-row">
          <h1 className="brand-title">Ink n Lens</h1>
          <span className="brand-badge">Bulbul v4 Pro</span>
        </div>
        <p className="brand-subtitle">
          Stories reimagined — powered by Sarvam Document AI, Sarvam 105B & expressive voice narration.
        </p>
      </header>

      <section className="card">
        <h2 className="card-title">
          <span className="step-num">1</span>
          Upload a Chapter or Paste Text
        </h2>

        <textarea
          className="text-input"
          placeholder="Paste a passage, essay excerpt, or book chapter here..."
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (file) setFile(null);
          }}
        />

        <div className="controls-row">
          <label className="file-label">
            <input
              type="file"
              className="file-input-hidden"
              accept=".pdf,.png,.jpg,.jpeg,.txt"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            {file ? `Selected: ${file.name}` : "Upload PDF / Image / TXT"}
          </label>

          <div className="btn-group">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setFile(null);
                setText(SAMPLE_ESSAY);
              }}
              disabled={loadingProcess}
            >
              Load Sample Essay
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleProcess}
              disabled={loadingProcess}
            >
              {loadingProcess ? "Reimagining..." : "Reimagine & Quiz"}
            </button>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}
      </section>

      {result && (
        <section className="card">
          <h2 className="card-title">
            <span className="step-num">2</span>
            Reimagined Story & Recall Quiz
          </h2>

          <div className="story-output">{renderWithHighlightedTags(result)}</div>

          <div className="voice-bar">
            <select
              className="voice-select"
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              disabled={loadingAudio}
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNarrate}
              disabled={loadingAudio}
            >
              {loadingAudio ? "Generating Audio..." : "Narrate with Bulbul"}
            </button>
          </div>

          {audioUrl && (
            <div className="audio-wrapper">
              <audio controls src={audioUrl} autoPlay />
            </div>
          )}
        </section>
      )}
    </div>
  );
}