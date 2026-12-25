import { useState, useRef } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const SAMPLE_TEXT =
  "Lost City of Time: A rogue archaeologist discovers a forgotten map to a city that exists outside time. But to unlock its secrets and locate the treasure buried within, they must face a brutal international syndicate and an ancient curse.";

const SPEAKER_OPTIONS = [
  { label: "Shubh (English)", value: "shubh_en_narration", lang: "en-IN" },
  { label: "Simran (Hindi)", value: "simran_hi_narration", lang: "hi-IN" },
  { label: "Roopa (Hindi)", value: "roopa_hi_narration", lang: "hi-IN" },
  { label: "Shubh (Hindi Stories)", value: "shubh_hi_stories_mixed", lang: "hi-IN" },
  { label: "Vijay (Tamil)", value: "vijay_ta_narration", lang: "ta-IN" },
  { label: "Kavitha (Telugu)", value: "kavitha_te_narration", lang: "te-IN" },
  { label: "Bimal (Bengali)", value: "bimal_bn_suspense", lang: "bn-IN" },
  { label: "Soham (Marathi)", value: "soham_mr_narration", lang: "mr-IN" },
];

const S = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#0b0b0c",
    color: "#f3f4f6",
    fontFamily: "Inter, system-ui, -apple-system, sans-serif",
    padding: "48px 16px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    boxSizing: "border-box",
  },
  header: { textAlign: "center", marginBottom: 40 },
  title: {
    fontSize: "2.75rem",
    fontFamily: "Georgia, 'Times New Roman', serif",
    fontWeight: 700,
    margin: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    letterSpacing: "-0.02em",
  },
  diamond: { color: "#f0c954", fontSize: "1.4rem" },
  subtitle: {
    fontSize: "0.7rem",
    textTransform: "uppercase",
    letterSpacing: "0.28em",
    color: "#9ca3af",
    marginTop: 8,
  },
  main: {
    width: "100%",
    maxWidth: 760,
    display: "flex",
    flexDirection: "column",
    gap: 24,
  },
  card: {
    borderRadius: 16,
    border: "1px solid #26262a",
    backgroundColor: "#121215",
    padding: 24,
    boxShadow: "0 20px 40px rgba(0,0,0,0.45)",
  },
  cardGold: {
    borderRadius: 16,
    border: "1px solid rgba(240, 201, 84, 0.32)",
    backgroundColor: "#121215",
    padding: 24,
    boxShadow: "0 20px 40px rgba(0,0,0,0.45)",
  },
  rowBetween: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  tabs: {
    display: "inline-flex",
    borderRadius: 8,
    border: "1px solid #26262a",
    backgroundColor: "#0b0b0c",
    padding: 4,
    gap: 4,
  },
  tab: (active) => ({
    padding: "6px 16px",
    borderRadius: 6,
    fontSize: "0.75rem",
    fontWeight: 500,
    cursor: "pointer",
    backgroundColor: active ? "#1c1a14" : "transparent",
    color: active ? "#f0c954" : "#9ca3af",
    border: active ? "1px solid rgba(240, 201, 84, 0.5)" : "1px solid transparent",
  }),
  ghostBtn: {
    fontSize: "0.75rem",
    padding: "6px 12px",
    borderRadius: 8,
    border: "1px solid #2e2e33",
    backgroundColor: "transparent",
    color: "#e5e7eb",
    cursor: "pointer",
  },
  goldOutlineBtn: {
    fontSize: "0.75rem",
    fontWeight: 500,
    padding: "6px 14px",
    borderRadius: 8,
    border: "1px solid rgba(240, 201, 84, 0.6)",
    backgroundColor: "rgba(240, 201, 84, 0.1)",
    color: "#f0c954",
    cursor: "pointer",
  },
  primaryBtn: {
    borderRadius: 10,
    backgroundColor: "#f0c954",
    color: "#0b0b0c",
    border: "none",
    padding: "10px 24px",
    fontSize: "0.875rem",
    fontWeight: 600,
    cursor: "pointer",
  },
  select: {
    backgroundColor: "#0b0b0c",
    color: "#f0c954",
    border: "1px solid rgba(240, 201, 84, 0.45)",
    borderRadius: 8,
    padding: "6px 10px",
    fontSize: "0.75rem",
    outline: "none",
    cursor: "pointer",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    borderRadius: 12,
    border: "1px solid #26262a",
    backgroundColor: "#0b0b0c",
    padding: 16,
    fontSize: "0.875rem",
    lineHeight: 1.6,
    color: "#f3f4f6",
    outline: "none",
    resize: "vertical",
    fontFamily: "inherit",
  },
  dropzone: (active) => ({
    cursor: "pointer",
    borderRadius: 12,
    border: `1px dashed ${active ? "#f0c954" : "#3f3f46"}`,
    backgroundColor: active ? "rgba(240, 201, 84, 0.05)" : "#0b0b0c",
    padding: "40px 20px",
    textAlign: "center",
  }),
  filePill: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
    borderRadius: 999,
    border: "1px solid rgba(240, 201, 84, 0.4)",
    backgroundColor: "rgba(240, 201, 84, 0.1)",
    padding: "6px 16px",
    fontSize: "0.75rem",
    color: "#f0c954",
  },
  errorBanner: {
    borderRadius: 12,
    border: "1px solid rgba(153, 27, 27, 0.7)",
    backgroundColor: "rgba(69, 10, 10, 0.45)",
    padding: "12px 16px",
    fontSize: "0.875rem",
    color: "#fecaca",
  },
  sectionTitle: {
    fontSize: "1.3rem",
    fontFamily: "Georgia, 'Times New Roman', serif",
    fontWeight: 600,
    color: "#ffffff",
    margin: 0,
  },
  storyText: {
    fontSize: "0.92rem",
    lineHeight: 1.75,
    color: "#e5e7eb",
    whiteSpace: "pre-wrap",
    marginTop: 16,
    marginBottom: 0,
  },
  scorePill: {
    borderRadius: 999,
    border: "1px solid rgba(240, 201, 84, 0.5)",
    backgroundColor: "rgba(240, 201, 84, 0.1)",
    padding: "4px 14px",
    fontSize: "0.75rem",
    fontWeight: 500,
    color: "#f0c954",
  },
  quizCard: {
    borderRadius: 12,
    border: "1px solid #26262a",
    backgroundColor: "#0b0b0c",
    padding: 16,
  },
  explanation: {
    marginTop: 12,
    borderRadius: 8,
    borderLeft: "2px solid #f0c954",
    backgroundColor: "rgba(240, 201, 84, 0.06)",
    padding: "8px 12px",
    fontSize: "0.78rem",
    color: "#d1d5db",
  },
};

export default function App() {
  const [mode, setMode] = useState("text"); // "text" | "file"
  const [inputText, setInputText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [story, setStory] = useState("");
  const [quiz, setQuiz] = useState([]);
  const [answers, setAnswers] = useState({});
  const [copied, setCopied] = useState(false);

  const [languageCode, setLanguageCode] = useState("en-IN");
  const [speaker, setSpeaker] = useState("shubh_en_narration");
  const [narrating, setNarrating] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");

  const fileInputRef = useRef(null);

  const handleLoadSample = () => {
    setMode("text");
    setInputText(SAMPLE_TEXT);
    setSelectedFile(null);
    setError("");
  };

  const handleClear = () => {
    setInputText("");
    setSelectedFile(null);
    setError("");
  };

  const handleFilePick = (file) => {
    if (!file) return;
    setSelectedFile(file);
    setError("");
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFilePick(file);
  };

  const handleSpeakerChange = (value) => {
    const selected = SPEAKER_OPTIONS.find((opt) => opt.value === value);
    if (selected) {
      setSpeaker(selected.value);
      setLanguageCode(selected.lang);
    }
  };

  const handleProcess = async () => {
    setError("");
    setStory("");
    setQuiz([]);
    setAnswers({});
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });

    if (mode === "text" && !inputText.trim()) {
      setError("Please paste some text or click Load Sample.");
      return;
    }
    if (mode === "file" && !selectedFile) {
      setError("Please drop or select a PDF, TXT, or MD file.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (mode === "file" && selectedFile) {
        formData.append("file", selectedFile);
      } else {
        formData.append("text", inputText.trim());
      }
      formData.append("language_code", languageCode);

      const resp = await fetch(`${API_BASE}/process`, {
        method: "POST",
        body: formData,
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.detail || `Server error (${resp.status})`);
      }

      const nextStory = data.story || data.reimagined_story || "";
      setStory(nextStory);
      setQuiz(Array.isArray(data.quiz) ? data.quiz : []);
    } catch (err) {
      setError(err.message || "Failed to process content.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!story) return;
    try {
      await navigator.clipboard.writeText(story);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy text to clipboard.");
    }
  };

  const handleNarrate = async () => {
    if (!story.trim()) return;
    setError("");
    setNarrating(true);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });

    try {
      const resp = await fetch(`${API_BASE}/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: story,
          language_code: languageCode,
          speaker: speaker,
          pace: 1.0,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.detail || `TTS error (${resp.status})`);
      }

      const blob = await resp.blob();
      setAudioUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err.message || "Failed to generate audio narration.");
    } finally {
      setNarrating(false);
    }
  };

  const handleSelectOption = (qIndex, option) => {
    if (answers[qIndex] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qIndex]: option }));
  };

  const score = quiz.reduce((acc, q, idx) => {
    return acc + (answers[idx] === q.answer ? 1 : 0);
  }, 0);

  return (
    <div style={S.page}>
      <header style={S.header}>
        <h1 style={S.title}>
          <span style={S.diamond}>◆</span>
          <span>Ink n Lens</span>
        </h1>
        <p style={S.subtitle}>Stories Reimagined</p>
      </header>

      <main style={S.main}>
        {/* Input Card */}
        <section style={S.card}>
          <div style={{ ...S.rowBetween, marginBottom: 20 }}>
            <div style={S.tabs}>
              <button type="button" onClick={() => setMode("text")} style={S.tab(mode === "text")}>
                Paste Text
              </button>
              <button type="button" onClick={() => setMode("file")} style={S.tab(mode === "file")}>
                Upload File
              </button>
            </div>

            {mode === "text" && (
              <button type="button" onClick={handleLoadSample} style={S.ghostBtn}>
                Load Sample
              </button>
            )}
          </div>

          {mode === "text" ? (
            <>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={6}
                placeholder="Paste a passage, essay, or book chapter here..."
                style={S.textarea}
              />
              <div style={{ ...S.rowBetween, marginTop: 10, fontSize: "0.75rem", color: "#6b7280" }}>
                <span>{inputText.length} characters</span>
                {inputText && (
                  <button
                    type="button"
                    onClick={handleClear}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#9ca3af",
                      textDecoration: "underline",
                      cursor: "pointer",
                      fontSize: "0.75rem",
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              style={S.dropzone(dragActive)}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
                style={{ display: "none" }}
              />
              <div style={{ color: "#f0c954", fontSize: "1.3rem", marginBottom: 10 }}>✦</div>
              <p style={{ margin: 0, fontSize: "0.9rem", fontWeight: 500, color: "#e5e7eb" }}>
                Drop your PDF or TXT file here, or click to browse
              </p>
              <p style={{ margin: "6px 0 0", fontSize: "0.75rem", color: "#6b7280" }}>
                Supports .pdf, .txt, and .md
              </p>
              {selectedFile && (
                <div style={S.filePill}>
                  <span>📄</span>
                  <span>{selectedFile.name}</span>
                </div>
              )}
            </div>
          )}

          <div style={{ ...S.rowBetween, marginTop: 20 }}>
            <select
              value={speaker}
              onChange={(e) => handleSpeakerChange(e.target.value)}
              aria-label="Select story language and voice"
              style={S.select}
            >
              {SPEAKER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} style={{ backgroundColor: "#141417", color: "#ffffff" }}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleProcess}
              disabled={loading}
              style={{ ...S.primaryBtn, opacity: loading ? 0.6 : 1 }}
            >
              {loading ? "Reimagining..." : "Reimagine Story"}
            </button>
          </div>
        </section>

        {/* Error Banner */}
        {error && <div style={S.errorBanner}>{error}</div>}

        {/* Reimagined Story Card */}
        {story && (
          <section style={S.cardGold}>
            <div style={S.rowBetween}>
              <h2 style={S.sectionTitle}>Reimagined Story</h2>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <select
                  value={speaker}
                  onChange={(e) => handleSpeakerChange(e.target.value)}
                  aria-label="Select narration voice"
                  style={S.select}
                >
                  {SPEAKER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} style={{ backgroundColor: "#141417", color: "#ffffff" }}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <button type="button" onClick={handleCopy} style={S.ghostBtn}>
                  {copied ? "Copied!" : "Copy"}
                </button>

                <button
                  type="button"
                  onClick={handleNarrate}
                  disabled={narrating}
                  style={{ ...S.goldOutlineBtn, opacity: narrating ? 0.6 : 1 }}
                >
                  {narrating ? "Generating..." : "Narrate (Bulbul)"}
                </button>
              </div>
            </div>

            <p style={S.storyText}>{story}</p>

            {audioUrl && (
              <div style={{ marginTop: 24, paddingTop: 18, borderTop: "1px solid #26262a" }}>
                <p style={{ fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.22em", color: "#f0c954", margin: "0 0 8px" }}>
                  Bulbul TTS Narration
                </p>
                <audio controls autoPlay src={audioUrl} style={{ width: "100%", height: 40 }} />
              </div>
            )}
          </section>
        )}

        {/* Active-Recall Quiz Card */}
        {quiz.length > 0 && (
          <section style={S.card}>
            <div style={{ ...S.rowBetween, marginBottom: 20 }}>
              <h2 style={S.sectionTitle}>Active-Recall Quiz</h2>
              <span style={S.scorePill}>
                Score: {score} / {quiz.length}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {quiz.map((q, qIdx) => {
                const chosen = answers[qIdx];
                const isAnswered = chosen !== undefined;

                return (
                  <div key={qIdx} style={S.quizCard}>
                    <p style={{ margin: "0 0 12px", fontSize: "0.9rem", fontWeight: 500, color: "#f3f4f6" }}>
                      {qIdx + 1}. {q.question}
                    </p>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {(q.options || []).map((opt, oIdx) => {
                        const isCorrect = opt === q.answer;
                        const isChosen = opt === chosen;

                        let borderColor = "#26262a";
                        let bgColor = "#141417";
                        let textColor = "#e5e7eb";

                        if (isAnswered) {
                          if (isCorrect) {
                            borderColor = "#10b981";
                            bgColor = "rgba(6, 78, 59, 0.45)";
                            textColor = "#a7f3d0";
                          } else if (isChosen && !isCorrect) {
                            borderColor = "#ef4444";
                            bgColor = "rgba(127, 29, 29, 0.45)";
                            textColor = "#fecaca";
                          } else {
                            borderColor = "#1f1f23";
                            bgColor = "#101012";
                            textColor = "#6b7280";
                          }
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => handleSelectOption(qIdx, opt)}
                            disabled={isAnswered}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              borderRadius: 8,
                              border: `1px solid ${borderColor}`,
                              backgroundColor: bgColor,
                              color: textColor,
                              padding: "10px 14px",
                              fontSize: "0.8rem",
                              cursor: isAnswered ? "default" : "pointer",
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && q.explanation && (
                      <div style={S.explanation}>{q.explanation}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}