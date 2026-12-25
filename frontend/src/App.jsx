import { useEffect, useMemo, useRef, useState } from "react";

const DEFAULT_API_BASE = "https://ink-n-lens-by-sarvam-ai.onrender.com";

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE
)
  .trim()
  .replace(/\/+$/, "");

const SAMPLE_TEXT =
  "Lost City of Time: A rogue archaeologist discovers a forgotten map to a city that exists outside time. But to unlock its secrets and locate the treasure buried within, they must face a brutal international syndicate and an ancient curse.";

const LANGUAGES = [
  { code: "en-IN", label: "Shubh (English)" },
  { code: "hi-IN", label: "Hindi (hi-IN)" },
  { code: "bn-IN", label: "Bengali (bn-IN)" },
  { code: "ta-IN", label: "Tamil (ta-IN)" },
  { code: "te-IN", label: "Telugu (te-IN)" },
  { code: "mr-IN", label: "Marathi (mr-IN)" },
];

function cleanDisplayText(value) {
  if (!value) return "";
  return String(value)
    .replace(/\u00f9+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeProcessResponse(raw) {
  const payload =
    raw && typeof raw === "object" && raw.result && typeof raw.result === "object"
      ? raw.result
      : raw && typeof raw === "object"
        ? raw
        : {};

  const storyRaw =
    typeof payload.story === "string"
      ? payload.story
      : payload.story?.text ||
        payload.reimagined_story ||
        payload.narrative ||
        "";

  const quizSource = Array.isArray(payload.quiz)
    ? payload.quiz
    : Array.isArray(payload.questions)
      ? payload.questions
      : [];

  const quiz = quizSource
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const options = Array.isArray(item.options)
        ? item.options.map((opt) => cleanDisplayText(opt)).filter(Boolean)
        : [];
      return {
        id: idx,
        question: cleanDisplayText(item.question || item.prompt || ""),
        options,
        answer: cleanDisplayText(item.answer || item.correct_answer || ""),
        explanation: cleanDisplayText(item.explanation || item.rationale || ""),
      };
    })
    .filter((q) => q && q.question);

  return {
    story: cleanDisplayText(storyRaw),
    quiz,
    meta: {
      language: raw?.language || payload?.language || "en-IN",
      mode: raw?.mode || payload?.mode || "story_and_quiz",
      sourceType: raw?.source?.type || payload?.source?.type || "text",
    },
  };
}

function resolveAudioUrl(narrateData) {
  const candidate =
    narrateData?.audio_url ||
    narrateData?.url ||
    (narrateData?.filename ? `/audio/${narrateData.filename}` : "");

  if (!candidate) return "";
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return `${API_BASE}${candidate.startsWith("/") ? "" : "/"}${candidate}`;
}

export default function App() {
  const [inputMode, setInputMode] = useState("text"); // "text" | "file"
  const [text, setText] = useState(SAMPLE_TEXT);
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [language, setLanguage] = useState("en-IN");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [narrating, setNarrating] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioError, setAudioError] = useState("");

  const fileInputRef = useRef(null);
  const audioRef = useRef(null);

  const charCount = text.length;

  const scoreSummary = useMemo(() => {
    const items = result?.quiz || [];
    if (!items.length) return null;
    let answered = 0;
    let correct = 0;
    items.forEach((q, idx) => {
      const chosen = selectedAnswers[idx];
      if (chosen !== undefined) {
        answered += 1;
        if (q.answer && chosen.toLowerCase() === q.answer.toLowerCase()) {
          correct += 1;
        }
      }
    });
    return { answered, correct, total: items.length };
  }, [result, selectedAnswers]);

  useEffect(() => {
    if (audioUrl && audioRef.current) {
      audioRef.current.load();
      audioRef.current.play().catch(() => {});
    }
  }, [audioUrl]);

  function handleFileChange(nextFile) {
    if (!nextFile) return;
    setFile(nextFile);
    setError("");
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      setInputMode("file");
      handleFileChange(dropped);
    }
  }

  async function handleProcess(e) {
    e.preventDefault();
    setError("");
    setAudioError("");
    setAudioUrl("");
    setSelectedAnswers({});

    if (inputMode === "text" && !text.trim()) {
      setError("Please enter or paste some text before reimagining.");
      return;
    }
    if (inputMode === "file" && !file) {
      setError("Please choose a PDF or text file to upload.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (inputMode === "file" && file) {
        formData.append("file", file);
      } else {
        formData.append("text", text.trim());
      }
      formData.append("language", language);
      formData.append("mode", "story_and_quiz");

      const res = await fetch(`${API_BASE}/process`, {
        method: "POST",
        body: formData,
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error(`Invalid JSON from server (HTTP ${res.status}).`);
      }

      if (!res.ok) {
        throw new Error(
          data?.detail || data?.message || `Server error (${res.status})`
        );
      }

      const normalized = normalizeProcessResponse(data);
      if (!normalized.story && normalized.quiz.length === 0) {
        throw new Error("Server returned 200 OK, but story and quiz were empty.");
      }

      setResult(normalized);
    } catch (err) {
      setResult(null);
      setError(err?.message || "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }

  async function handleNarrate() {
    if (!result?.story) return;
    setAudioError("");
    setNarrating(true);
    try {
      const res = await fetch(`${API_BASE}/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: result.story.slice(0, 2400),
          language,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || `Narration failed (${res.status})`);
      }

      const resolved = resolveAudioUrl(data);
      if (!resolved) {
        throw new Error("No audio URL returned by /narrate.");
      }
      setAudioUrl(resolved);
    } catch (err) {
      setAudioError(err?.message || "Could not generate narration audio.");
    } finally {
      setNarrating(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 selection:bg-amber-400/30 selection:text-amber-200">
      <div className="mx-auto max-w-4xl px-4 py-10">
        {/* Header */}
        <header className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 text-3xl font-semibold tracking-tight text-white">
            <span className="text-amber-400">✦</span>
            <span>Ink n Lens</span>
          </div>
          <p className="mt-2 text-xs uppercase tracking-[0.28em] text-zinc-400">
            Stories Reimagined
          </p>
        </header>

        {/* Input Card */}
        <form
          onSubmit={handleProcess}
          className="rounded-2xl border border-zinc-800 bg-[#111114] p-6 shadow-2xl"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => setInputMode("text")}
                className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition ${
                  inputMode === "text"
                    ? "border border-amber-400/60 bg-amber-400/10 text-amber-300"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Paste Text
              </button>
              <button
                type="button"
                onClick={() => setInputMode("file")}
                className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition ${
                  inputMode === "file"
                    ? "border border-amber-400/60 bg-amber-400/10 text-amber-300"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Upload File
              </button>
            </div>

            {inputMode === "text" && (
              <button
                type="button"
                onClick={() => {
                  setText(SAMPLE_TEXT);
                  setError("");
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500"
              >
                Load Sample
              </button>
            )}
          </div>

          {inputMode === "text" ? (
            <>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                placeholder="Paste a book excerpt, essay, or historical note..."
                className="w-full rounded-xl border border-zinc-800 bg-black/70 p-4 text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
                <span>{charCount} characters</span>
                <button
                  type="button"
                  onClick={() => setText("")}
                  className="underline hover:text-zinc-200"
                >
                  Clear
                </button>
              </div>
            </>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${
                isDragging
                  ? "border-amber-400 bg-amber-400/10"
                  : "border-zinc-700 bg-black/50 hover:border-zinc-500"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              <p className="text-sm font-medium text-zinc-200">
                {file
                  ? `Selected: ${file.name} (${Math.round(file.size / 1024)} KB)`
                  : "Drag & drop a PDF or text file here, or click to browse"}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Supports PDF, TXT, and Markdown
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Language and voice"
              className="rounded-lg border border-amber-400/50 bg-zinc-950 px-3.5 py-2.5 text-sm text-amber-200 focus:border-amber-400 focus:outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Reimagining..." : "Reimagine Story"}
            </button>
          </div>
        </form>

        {/* Error Banner */}
        {error && (
          <div className="mt-5 rounded-xl border border-red-800/80 bg-red-950/60 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* Output Section */}
        {result && (
          <section className="mt-8 space-y-6">
            {/* Reimagined Story */}
            <div className="rounded-2xl border border-zinc-800 bg-[#111114] p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-amber-300">
                    Reimagined Story
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Language: {result.meta.language} · Mode: {result.meta.mode}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNarrate}
                  disabled={narrating || !result.story}
                  className="rounded-lg border border-amber-400/60 bg-amber-400/10 px-4 py-2 text-sm font-medium text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-50"
                >
                  {narrating ? "Generating Audio..." : "Narrate with Bulbul"}
                </button>
              </div>

              <p className="whitespace-pre-line text-sm leading-7 text-zinc-200">
                {result.story}
              </p>

              {audioError && (
                <p className="mt-3 text-xs text-red-300">{audioError}</p>
              )}

              {audioUrl && (
                <div className="mt-4 rounded-xl border border-zinc-800 bg-black/60 p-3">
                  <audio
                    ref={audioRef}
                    controls
                    src={audioUrl}
                    className="w-full"
                  />
                </div>
              )}
            </div>

            {/* Active-Recall Quiz */}
            {result.quiz.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-[#111114] p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-amber-300">
                    Active-Recall Quiz
                  </h2>
                  {scoreSummary && (
                    <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300">
                      Score: {scoreSummary.correct} / {scoreSummary.total} (
                      {scoreSummary.answered} answered)
                    </span>
                  )}
                </div>

                <div className="space-y-5">
                  {result.quiz.map((q, qIdx) => {
                    const chosen = selectedAnswers[qIdx];
                    const hasAnswered = chosen !== undefined;
                    const isCorrect =
                      hasAnswered &&
                      q.answer &&
                      chosen.toLowerCase() === q.answer.toLowerCase();

                    return (
                      <div
                        key={q.id}
                        className="rounded-xl border border-zinc-800/90 bg-black/50 p-4"
                      >
                        <p className="text-sm font-medium text-zinc-100">
                          {qIdx + 1}. {q.question}
                        </p>

                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt) => {
                            const isSelected = chosen === opt;
                            const isRightOption =
                              q.answer &&
                              opt.toLowerCase() === q.answer.toLowerCase();

                            let style =
                              "border-zinc-800 bg-zinc-900/80 text-zinc-200 hover:border-zinc-600";
                            if (hasAnswered) {
                              if (isRightOption) {
                                style =
                                  "border-emerald-500/70 bg-emerald-950/50 text-emerald-200";
                              } else if (isSelected) {
                                style =
                                  "border-rose-500/70 bg-rose-950/50 text-rose-200";
                              }
                            }

                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setSelectedAnswers((prev) => ({
                                    ...prev,
                                    [qIdx]: opt,
                                  }))
                                }
                                className={`rounded-lg border px-3.5 py-2.5 text-left text-xs transition ${style}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {hasAnswered && (
                          <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/90 p-3 text-xs text-zinc-300">
                            <span
                              className={
                                isCorrect
                                  ? "font-semibold text-emerald-400"
                                  : "font-semibold text-amber-300"
                              }
                            >
                              {isCorrect ? "Correct!" : `Answer: ${q.answer}`}
                            </span>
                            {q.explanation && (
                              <p className="mt-1 text-zinc-400">
                                {q.explanation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}