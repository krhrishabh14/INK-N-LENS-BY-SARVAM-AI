import { useState, useRef } from "react";

const API_BASE = "http://127.0.0.1:8000";

const SAMPLE_TEXT =
  "Lost City of Time: A rogue archaeologist discovers a forgotten map to a city that exists outside time. But to unlock its secrets and locate the treasure buried within, they must face a brutal international syndicate and an ancient curse.";

const PROCESSING_STEPS = [
  "Extracting key narrative beats...",
  "Reimagining story with Sarvam 105B...",
  "Generating active-recall quiz...",
];

const stripAudioTags = (text) =>
  (text || "")
    .replace(/<\/?(happy|sad|angry|fear|confused|whisper|shout)>/gi, "")
    .replace(/\[(LAUGH|CRY|SIGH|COUGH)\]/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,!?])/g, "$1")
    .replace(/([.!?])\s+(1\.\s+)/, "$1\n\n$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export default function App() {
  const [activeTab, setActiveTab] = useState("paste");
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");

  const [story, setStory] = useState("");
  const [quiz, setQuiz] = useState([]);
  const [answers, setAnswers] = useState({});
  const [copied, setCopied] = useState(false);

  const [isNarrating, setIsNarrating] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");

  const fileInputRef = useRef(null);

  const handleClear = () => {
    setText("");
    setFile(null);
    setError("");
    setStory("");
    setQuiz([]);
    setAnswers({});
    setAudioUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      setError("");
    }
  };

  const handleProcess = async () => {
    setError("");
    setStory("");
    setQuiz([]);
    setAnswers({});
    setAudioUrl("");

    if (activeTab === "paste" && !text.trim()) {
      setError("Please paste some text or load the sample first.");
      return;
    }
    if (activeTab === "upload" && !file) {
      setError("Please upload a PDF or text file to continue.");
      return;
    }

    setIsProcessing(true);
    let stepIndex = 0;
    setStatusText(PROCESSING_STEPS[0]);
    const stepTimer = setInterval(() => {
      stepIndex = Math.min(stepIndex + 1, PROCESSING_STEPS.length - 1);
      setStatusText(PROCESSING_STEPS[stepIndex]);
    }, 1800);

    try {
      const formData = new FormData();
      if (activeTab === "paste") {
        formData.append("text", text.trim());
      } else {
        formData.append("file", file);
      }

      const res = await fetch(`${API_BASE}/process`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${res.status})`);
      }

      const data = await res.json();
      setStory(data.reimagined_story || data.story || "");
      setQuiz(Array.isArray(data.quiz) ? data.quiz : []);
    } catch (err) {
      setError(err.message || "Failed to connect to the backend.");
    } finally {
      clearInterval(stepTimer);
      setIsProcessing(false);
      setStatusText("");
    }
  };

  const handleNarrate = async () => {
    if (!story) return;
    setIsNarrating(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: story }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Narration error (${res.status})`);
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        const url = data.audio_url || data.url;
        setAudioUrl(url?.startsWith("http") ? url : `${API_BASE}${url}`);
      } else {
        const blob = await res.blob();
        setAudioUrl(URL.createObjectURL(blob));
      }
    } catch (err) {
      setError(err.message || "Could not generate narration audio.");
    } finally {
      setIsNarrating(false);
    }
  };

  const handleCopyStory = async () => {
    await navigator.clipboard.writeText(stripAudioTags(story));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSelectOption = (qIdx, option) => {
    if (answers[qIdx] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qIdx]: option }));
  };

  const score = quiz.reduce((acc, q, idx) => {
    const correct = q.answer ?? q.correct_answer;
    return acc + (answers[idx] === correct ? 1 : 0);
  }, 0);

  return (
    <div className="app-shell">
      <header className="brand-header">
        <div className="brand-title-row">
          <span className="brand-diamond" aria-hidden="true" />
          <h1 className="brand-title">Ink n Lens</h1>
        </div>
        <p className="brand-subtitle">Stories Reimagined</p>
      </header>

      <main className="card">
        <div className="tabs-row">
          <div className="segmented-tabs" role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === "paste"}
              className={`tab-btn ${activeTab === "paste" ? "active" : ""}`}
              onClick={() => setActiveTab("paste")}
            >
              Paste Text
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "upload"}
              className={`tab-btn ${activeTab === "upload" ? "active" : ""}`}
              onClick={() => setActiveTab("upload")}
            >
              Upload File
            </button>
          </div>

          {activeTab === "paste" && (
            <button
              type="button"
              className="ghost-chip"
              onClick={() => setText(SAMPLE_TEXT)}
            >
              Load Sample
            </button>
          )}
        </div>

        {activeTab === "paste" ? (
          <>
            <textarea
              className="story-textarea"
              placeholder="Paste a book excerpt, essay, or story concept here..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="input-meta">
              <span>{text.length} characters</span>
              {(text || story) && (
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={handleClear}
                >
                  Clear
                </button>
              )}
            </div>
          </>
        ) : (
          <div
            className={`dropzone ${isDragging ? "dragging" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md"
              hidden
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <div className="dropzone-icon">✦</div>
            <p className="dropzone-title">
              Drop your PDF or TXT file here, or click to browse
            </p>
            <p className="dropzone-hint">Supports .pdf, .txt, and .md</p>
            {file && <div className="file-pill">📄 {file.name}</div>}
          </div>
        )}

        <div className="actions-row">
          <div className="status-indicator" aria-live="polite">
            {isProcessing && (
              <>
                <span className="pulse-dot" />
                <span>{statusText}</span>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn-gold"
            disabled={isProcessing}
            onClick={handleProcess}
          >
            {isProcessing ? "Processing..." : "Reimagine Story"}
          </button>
        </div>
      </main>

      {error && <div className="error-banner fade-in">{error}</div>}

      {story && (
        <section className="card card-accent fade-in">
          <div className="section-header">
            <h2 className="section-title">Reimagined Story</h2>
            <div className="section-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={handleCopyStory}
              >
                {copied ? "Copied ✓" : "Copy"}
              </button>
              <button
                type="button"
                className="btn-outline"
                disabled={isNarrating}
                onClick={handleNarrate}
              >
                {isNarrating ? "Generating Audio..." : "Narrate (Bulbul)"}
              </button>
            </div>
          </div>

          <div className="story-body">{stripAudioTags(story)}</div>

          {audioUrl && (
            <div className="audio-player-wrap fade-in">
              <span className="audio-label">Bulbul TTS Narration</span>
              <audio controls autoPlay src={audioUrl} />
            </div>
          )}
        </section>
      )}

      {quiz.length > 0 && (
        <section className="card fade-in">
          <div className="section-header">
            <h2 className="section-title">Active-Recall Quiz</h2>
            <span className="quiz-score-pill">
              Score: {score} / {quiz.length}
            </span>
          </div>

          <div className="quiz-list">
            {quiz.map((q, qIdx) => {
              const selected = answers[qIdx];
              const correct = q.answer ?? q.correct_answer;
              const isAnswered = selected !== undefined;

              return (
                <article className="quiz-card" key={qIdx}>
                  <p className="quiz-question">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="quiz-options">
                    {(q.options || []).map((opt, oIdx) => {
                      let stateClass = "";
                      if (isAnswered) {
                        if (opt === correct) stateClass = "correct";
                        else if (opt === selected) stateClass = "incorrect";
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={isAnswered}
                          className={`quiz-option ${stateClass}`}
                          onClick={() => handleSelectOption(qIdx, opt)}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && q.explanation && (
                    <div className="quiz-explanation">{q.explanation}</div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}