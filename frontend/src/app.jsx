import { useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

const SAMPLE_ESSAY = `It is not vanity, but a deep conviction born of observation and study, that makes me refuse to bend to blind faith. A man who tries to think for himself must question every inherited dogma before accepting it as truth. Reason is our sharpest lamp in the dark—not because it answers every mystery at once, but because it refuses to trade honesty for comfort.`;

export default function App() {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [reimagined, setReimagined] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [error, setError] = useState("");

  const handleLoadSample = () => {
    setFile(null);
    setText(SAMPLE_ESSAY);
    setError("");
  };

  const handleProcess = async () => {
    setError("");
    setAudioUrl("");
    setReimagined("");

    if (!file && !text.trim()) {
      setError("Paste text, upload a file, or click 'Load Sample Essay'.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (file) {
        formData.append("file", file);
      } else {
        formData.append("text", text);
      }

      const res = await fetch(`${API_BASE}/process`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Processing failed.");
      setReimagined(data.reimagined);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNarrate = async () => {
    if (!reimagined.trim()) return;
    setError("");
    setNarrating(true);
    try {
      const res = await fetch(`${API_BASE}/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: reimagined,
          language_code: "en-IN",
          speaker: "simran_en_customer",
          pace: 1.0,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Narration failed.");
      }
      const blob = await res.blob();
      setAudioUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err.message);
    } finally {
      setNarrating(false);
    }
  };

  return (
    <div className="container">
      <header>
        <h1>Ink n Lens</h1>
        <p>Stories Reimagined — Powered by Sarvam Document AI, 105B &amp; Bulbul</p>
      </header>

      <section className="card">
        <h2>1. Upload a Chapter or Paste Text</h2>
        <textarea
          placeholder="Paste a book excerpt, essay, or notes here..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="actions">
          <input
            type="file"
            accept=".txt,.pdf,.png,.jpg,.jpeg"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="muted"
          />
          <button className="secondary" onClick={handleLoadSample}>
            Load Sample Essay
          </button>
          <button onClick={handleProcess} disabled={loading}>
            {loading ? "Reimagining..." : "Reimagine & Quiz"}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {reimagined && (
        <section className="card">
          <h2>2. Reimagined Story &amp; Recall Quiz</h2>
          <div className="story-text">{reimagined}</div>
          <div className="actions" style={{ marginTop: "1.25rem" }}>
            <button onClick={handleNarrate} disabled={narrating}>
              {narrating ? "Generating Audio..." : "Narrate with Bulbul"}
            </button>
          </div>
          {audioUrl && <audio controls src={audioUrl} />}
        </section>
      )}
    </div>
  );
}
