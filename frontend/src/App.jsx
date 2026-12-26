import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_BASE, api, checkHealth, countWords, downloadText, form } from "./api.js";
import { BrandMark, Icon } from "./icons.jsx";
import { TOOL_CATEGORIES, TOOLS } from "./tools.jsx";
import {
  CopyButton,
  defaultVoiceFor,
  DropZone,
  ErrorAlert,
  hasVoiceSupport,
  INDIAN_LANG_GROUPS,
  Player,
  Run,
  Select,
  Toast,
  useTask,
} from "./ui.jsx";

const SAMPLES = [
  {
    label: "Lost City of Time",
    text: "Lost City of Time: A rogue archaeologist discovers a forgotten map to a city that exists outside time. But to unlock its secrets and locate the treasure buried within, they must face a brutal international syndicate and an ancient curse.",
  },
  {
    label: "Reason's Lamp",
    text: "It is not vanity, but a deep conviction born of observation and study, that makes me refuse to bend to blind faith. A man who tries to think for himself must question every inherited dogma before accepting it as truth. Reason is our sharpest lamp in the dark—not because it answers every mystery at once, but because it refuses to trade honesty for comfort.",
  },
  {
    label: "Monsoon Letters",
    text: "Every July, before the first rain hits the tiled roofs of Kochi, Meera finds an unstamped envelope tucked inside the brass mailbox. Each letter describes a place she has never visited—yet remembers vividly in her dreams.",
  },
];

const OPTION_KEYS = ["A", "B", "C", "D", "E", "F"];

function Story({ page, setPageWithUndo, canUndo, onUndo, notify }) {
  const [language, setLanguage] = useState("en-IN");
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [resultLang, setResultLang] = useState("en-IN");
  const [picked, setPicked] = useState({});
  const [narrationUrl, setNarrationUrl] = useState("");
  const task = useTask();
  const narrateTask = useTask();

  const words = useMemo(() => countWords(page), [page]);
  const readMins = Math.max(1, Math.ceil(words / 200));

  const quiz = result?.quiz || [];
  const answeredCount = quiz.filter((_, i) => picked[i] !== undefined).length;
  const score = quiz.filter((q, i) => picked[i] === q.answer).length;
  const allAnswered = quiz.length > 0 && answeredCount === quiz.length;

  const generate = async () => {
    setNarrationUrl("");
    const data = await api("/process", form({ ...(file ? { file } : { text: page }), language, mode: "story_and_quiz" }));
    setResult(data.result);
    setResultLang(language);
    setPicked({});
  };

  const narrateStory = async () => {
    if (!result?.story || !hasVoiceSupport(resultLang)) return;
    setNarrationUrl("");
    const data = await api("/narrate", { text: result.story, language: resultLang, speaker: defaultVoiceFor(resultLang) });
    const fullUrl = data.audio_url?.startsWith("http") ? data.audio_url : `${API_BASE}${data.audio_url}`;
    setNarrationUrl(fullUrl);
  };

  return (
    <section className="page sheet sticky-desk">
      <div className="section-head">
        <div className="section-title-group">
          <span className="badge-icon" style={{ "--c": "var(--accent)" }}>
            <Icon name="book" size={18} />
          </span>
          <div>
            <h2>Your page</h2>
            <p className="note">Every Sarvam tool reads from this manuscript and can write back to it.</p>
          </div>
        </div>
      </div>

      <div className="sample-bar">
        <span className="sample-label">Try</span>
        {SAMPLES.map((s) => (
          <button
            key={s.label}
            type="button"
            className="chip-prompt"
            onClick={() => {
              setPageWithUndo(s.text);
              notify(`Loaded "${s.label}"`);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="manuscript-wrap">
        <textarea
          rows={6}
          value={page}
          onChange={(e) => setPageWithUndo(e.target.value, false)}
          placeholder="Paste a book excerpt, essay, study notes, or drop a file below…"
          aria-label="Your page"
        />
        <div className="manuscript-footer">
          <div className="stat-group">
            <span>{words} {words === 1 ? "word" : "words"}</span>
            <span>·</span>
            <span>{page.length} chars</span>
            {words > 0 && (
              <>
                <span>·</span>
                <span>~{readMins} min read</span>
              </>
            )}
          </div>
          <div className="page-actions">
            {canUndo && (
              <button type="button" className="text-btn" onClick={onUndo} title="Restore previous text">
                <Icon name="undo" size={14} /> Undo
              </button>
            )}
            <button
              type="button"
              className="text-btn"
              disabled={!page}
              onClick={() => {
                setPageWithUndo("");
                notify("Page cleared");
              }}
              title="Clear page"
            >
              <Icon name="trash" size={14} /> Clear
            </button>
          </div>
        </div>
      </div>

      <div className="controls-row">
        <DropZone
          file={file}
          onFile={setFile}
          accept=".pdf,.txt,.md"
          title="Upload a PDF, TXT, or MD"
          subtitle="Overrides the text box when attached"
        />
        <Select label="Story language (23 Indian languages)" value={language} onChange={setLanguage} groups={INDIAN_LANG_GROUPS} />
      </div>

      <Run task={task} icon="sparkles" disabled={!page.trim() && !file} onClick={generate}>
        Reimagine as story + quiz
      </Run>

      {task.busy && (
        <div className="story-loading" aria-live="polite">
          <span className="story-loading-label">
            <Icon name="sparkles" size={15} /> Weaving your narrative &amp; quiz with Sarvam 105B…
          </span>
          <div className="shimmer" />
          <div className="shimmer mid" />
          <div className="shimmer short" />
        </div>
      )}

      {result && !task.busy && (
        <div className="story-card">
          <div className="story-body">
            <p>{result.story}</p>
          </div>

          <div className="action-strip">
            <button type="button" className="chip" onClick={() => setPageWithUndo(result.story)}>
              <Icon name="arrowUp" size={14} />
              <span>Send to my page</span>
            </button>
            <CopyButton text={result.story} notify={notify} />
            <button
              type="button"
              className="chip"
              onClick={() => {
                downloadText(result.story, "ink-n-lens-story.txt");
                notify("Saved ink-n-lens-story.txt");
              }}
            >
              <Icon name="download" size={14} />
              <span>Save .txt</span>
            </button>
            <button
              type="button"
              className="chip"
              disabled={narrateTask.busy || !hasVoiceSupport(resultLang)}
              title={hasVoiceSupport(resultLang) ? "Narrate with Bulbul TTS" : "Direct voice narration supports the 11 voice-enabled languages"}
              onClick={() => narrateTask.run(narrateStory)}
            >
              <Icon name="volume" size={14} />
              <span>
                {narrateTask.busy
                  ? "Narrating…"
                  : hasVoiceSupport(resultLang)
                  ? "Listen (Bulbul)"
                  : "Voice unavailable for this language"}
              </span>
            </button>
          </div>

          <ErrorAlert message={narrateTask.error} />
          <Player url={narrationUrl} filename="ink-n-lens-narration.wav" />

          {quiz.length > 0 && (
            <div className="quiz-section">
              <div className="quiz-header">
                <div className="quiz-title">
                  <Icon name="award" size={18} />
                  <h3>Active-recall quiz</h3>
                </div>
                <span className="model-badge">{answeredCount} / {quiz.length} answered</span>
              </div>

              <div className="quiz-progress-track" aria-hidden="true">
                <div className="quiz-progress-fill" style={{ width: `${(answeredCount / quiz.length) * 100}%` }} />
              </div>

              {quiz.map((q, i) => {
                const chosen = picked[i];
                const isRight = chosen === q.answer;
                return (
                  <div className="quiz-card" key={i}>
                    <div className="quiz-q">
                      <span className="quiz-num">{i + 1}</span>
                      {q.question}
                    </div>
                    <div className="options">
                      {(q.options || []).map((o, idx) => {
                        let cls = "option-btn";
                        if (chosen !== undefined) {
                          if (o === q.answer) cls += " right";
                          else if (chosen === o) cls += " wrong";
                        }
                        return (
                          <button
                            key={o}
                            type="button"
                            disabled={chosen !== undefined}
                            onClick={() => setPicked({ ...picked, [i]: o })}
                            className={cls}
                          >
                            <span className="option-key">{OPTION_KEYS[idx] || idx + 1}</span>
                            <span>{o}</span>
                          </button>
                        );
                      })}
                    </div>
                    {chosen !== undefined && q.explanation && (
                      <div className={`quiz-explain ${isRight ? "ok" : "bad"}`}>
                        <Icon name={isRight ? "check" : "alert"} size={15} />
                        <span>{q.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}

              {allAnswered && (
                <div className="score-banner">
                  <div className="score-main">
                    <Icon name="award" size={22} />
                    <div>
                      <div className="score-num">
                        Score: {score} / {quiz.length} ({Math.round((score / quiz.length) * 100)}%)
                      </div>
                      <div className="note">
                        {score === quiz.length
                          ? "Perfect recall — you nailed every question!"
                          : score >= quiz.length / 2
                          ? "Solid grasp! Review the notes above to sharpen the rest."
                          : "Give the story another read and retry for a higher score."}
                      </div>
                    </div>
                  </div>
                  <button type="button" className="chip" onClick={() => setPicked({})}>
                    <Icon name="refresh" size={14} />
                    <span>Retry quiz</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const WORDS = [
  ["English", "en"],
  ["हिन्दी", "hi"],
  ["বাংলা", "bn"],
  ["தமிழ்", "ta"],
  ["తెలుగు", "te"],
  ["मराठी", "mr"],
  ["ગુજરાતી", "gu"],
  ["ಕನ್ನಡ", "kn"],
  ["മലയാളം", "ml"],
  ["ਪੰਜਾਬੀ", "pa"],
  ["ଓଡ଼ିଆ", "or"],
];

function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2200);
    return () => clearInterval(t);
  }, []);
  return <span className="word" key={i} lang={WORDS[i][1]}>{WORDS[i][0]}</span>;
}

export default function App() {
  const [page, setPage] = useState(SAMPLES[0].text);
  const [history, setHistory] = useState([]);
  const [active, setActive] = useState("105b");
  const [category, setCategory] = useState("all");
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);

  const [theme, setTheme] = useState(() =>
    typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light"
  );
  const [health, setHealth] = useState("checking");

  const activeTool = TOOLS.find(([id]) => id === active) || TOOLS[0];
  const accent = activeTool[4];

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const setPageWithUndo = useCallback(
    (nextText, record = true) => {
      if (record && nextText !== page) {
        setHistory((h) => [...h.slice(-9), page]);
      }
      setPage(nextText);
    },
    [page]
  );

  const sendToPage = useCallback(
    (nextText) => {
      setHistory((h) => [...h.slice(-9), page]);
      setPage(nextText);
      notify("Sent to your page");
    },
    [page, notify]
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      setPage(h[h.length - 1]);
      notify("Restored previous text");
      return h.slice(0, -1);
    });
  }, [notify]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ink-n-lens-theme", next); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "dark" ? "#12101c" : "#faf6ef");
  };

  const probe = useCallback(async () => {
    setHealth("checking");
    const ok = await checkHealth();
    setHealth(ok ? "ok" : "down");
  }, []);

  useEffect(() => { probe(); }, [probe]);

  const visibleTools = category === "all" ? TOOLS : TOOLS.filter((t) => t[6] === category);

  const handleCategory = (cat) => {
    setCategory(cat);
    if (cat !== "all" && !TOOLS.some((t) => t[0] === active && t[6] === cat)) {
      const first = TOOLS.find((t) => t[6] === cat);
      if (first) setActive(first[0]);
    }
  };

  const statusLabel = health === "ok" ? "API Live" : health === "checking" ? "Waking API…" : "API Offline";

  return (
    <main className="app-shell" style={{ "--accent": accent }}>
      <div className="topbar">
        <div className="topbar-left">
          <span className="eyebrow-pill">
            <Icon name="sparkles" size={14} />
            <span>Stories Reimagined · Sarvam AI</span>
          </span>
        </div>
        <div className="topbar-right">
          <button
            type="button"
            className={`status-pill ${health}`}
            onClick={probe}
            title={`Backend: ${API_BASE} — Click to re-check`}
          >
            <span className="status-dot" />
            <span>{statusLabel}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${theme === "dark" ? "Warm Paper" : "Midnight Ink"} mode`}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
          </button>
        </div>
      </div>

      <header className="hero">
        <div className="brand">
          <BrandMark size={44} />
          <h1>Ink <em>n</em> Lens</h1>
        </div>
        <p className="tagline">Read any story in <RotatingWord /></p>
        <svg className="stroke" viewBox="0 0 600 24" preserveAspectRatio="none" aria-hidden="true">
          <path key={active} pathLength="1" d="M4 15 C 90 2, 170 24, 270 12 S 460 4, 596 14" />
        </svg>
        <p className="hero-sub">
          Turn essays, PDFs, and raw notes into vivid narratives, active-recall quizzes, narrated audio, and multilingual study packs.
        </p>
      </header>

      <div className="layout">
        <Story
          page={page}
          setPageWithUndo={setPageWithUndo}
          canUndo={history.length > 0}
          onUndo={handleUndo}
          notify={notify}
        />

        <div className="desk">
          <div className="studio-rail">
            <div className="cat-tabs" role="tablist" aria-label="Tool categories">
              {TOOL_CATEGORIES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={category === id}
                  className={category === id ? "cat-tab on" : "cat-tab"}
                  onClick={() => handleCategory(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <nav className="tool-grid" aria-label="Sarvam tools">
              {visibleTools.map(([id, name, blurb, iconName, color]) => (
                <button
                  key={id}
                  type="button"
                  className={active === id ? "tile on" : "tile"}
                  aria-pressed={active === id}
                  style={{ "--c": color }}
                  title={blurb}
                  onClick={() => setActive(id)}
                >
                  <span className="tile-icon"><Icon name={iconName} size={15} /></span>
                  <span>{name}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* All panels stay mounted so results survive switching tabs. */}
          {TOOLS.map(([id, name, blurb, iconName, color, Tool, , badge]) => (
            <section key={id} className="panel sheet" hidden={active !== id} style={{ "--c": color }}>
              <div className="panel-head">
                <div className="section-title-group">
                  <span className="badge-icon" style={{ "--c": color }}>
                    <Icon name={iconName} size={18} />
                  </span>
                  <div>
                    <h2>{name}</h2>
                    <p className="note">{blurb}</p>
                  </div>
                </div>
                <span className="model-badge">{badge}</span>
              </div>
              <div className="grid">
                <Tool page={page} setPage={sendToPage} notify={notify} />
              </div>
            </section>
          ))}
        </div>
      </div>

      <footer>
        <span>Made with Sarvam AI</span>
        <span className="sep">·</span>
        <span>Sarvam Year-End Hackathon 2026</span>
        <span className="sep">·</span>
        <a href={`${API_BASE}/docs`} target="_blank" rel="noreferrer">API Docs ↗</a>
      </footer>

      <Toast message={toast} />
    </main>
  );
}
