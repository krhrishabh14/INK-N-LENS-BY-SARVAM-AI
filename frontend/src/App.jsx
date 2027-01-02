import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AudioPlayer, { MINI_PLAYER_SLOT } from "./AudioPlayer.jsx";
import Quiz from "./Quiz.jsx";
import { htmlLang, ReaderControls, StoryBody, useReaderPrefs } from "./Reader.jsx";
import Scene3D from "./Scene3D.jsx";
import {
  API_BASE,
  api,
  checkHealth,
  countWords,
  downloadText,
  form,
  loadStorage,
  saveStorage,
} from "./api.js";
import { SAMPLE_PAGE, SAMPLE_RESULT } from "./demoData.js";
import { Icon } from "./icons.jsx";
import ReportButton from "./Report.jsx";
import { TOOL_CATEGORIES, TOOLS } from "./tools.jsx";
import { PanelIcon, PLANS_LABEL, ProfileMenu, SARVAM_PRODUCT_DETAILS, Sidebar } from "./Shell.jsx";
import LandingRoute from "./pages/LandingRoute.jsx";
import {
  CopyButton,
  Mp3Button,
  defaultVoiceFor,
  DropZone,
  ErrorAlert,
  getVoicesFor,
  hasVoiceSupport,
  INDIAN_LANG_GROUPS,
  isOptionOf,
  isStoryLanguage,
  RangeSlider,
  Run,
  Select,
  SlidingTabs,
  STORY_LENGTHS,
  STORY_MODES,
  Toast,
  useStoredState,
} from "./ui.jsx";

const loadBookAudio = () => import("./BookAudio.jsx");
const BookAudio = lazy(loadBookAudio);
const Plans = lazy(() => import("./Plans.jsx"));

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_UNDO_HISTORY = 10;
const SIDEBAR_BREAKPOINT = 960;

const PAGE_STORAGE_KEY = "ink-n-lens-page-draft";
const RECENT_STORAGE_KEY = "ink-n-lens-recent-stories";
const SIDEBAR_STORAGE_KEY = "ink-n-lens-sidebar";
const THEME_STORAGE_KEY = "ink-n-lens-theme";

const STORY_MODE_LABELS = Object.fromEntries(STORY_MODES);
const TOOL_IDS = new Set(TOOLS.map(([id]) => id));
const VALID_VIEWS = new Set(["landing", "home", "desk", "plans", ...TOOL_IDS]);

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

const ROTATING_LANGUAGES = [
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

const SARVAM_ALL_PRODUCTS = TOOLS.map(([id, name, blurb, , , , category]) => ({
  id,
  category,
  name: SARVAM_PRODUCT_DETAILS[id]?.name || name,
  detail: SARVAM_PRODUCT_DETAILS[id]?.detail || blurb,
}));

const CATEGORY_TABS = TOOL_CATEGORIES.map(([id, label]) => [
  id,
  label,
  id === "all" ? TOOLS.length : TOOLS.filter((tool) => tool[6] === id).length,
]);

function uniqueRecentStories(entries) {
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  return entries
    .filter((entry) => {
      if (!entry || typeof entry.story !== "string") return false;
      const key = entry.story.trim().replace(/\s+/g, " ").toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 5);
}

function useLatestTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controllerRef = useRef(null);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    },
    []
  );

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(false);
  }, []);

  const run = useCallback(async (fn) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError("");
    try {
      return await fn(controller);
    } catch (err) {
      if (controllerRef.current === controller && !controller.signal.aborted) {
        setError(err?.message || "Something went wrong.");
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setBusy(false);
      }
    }
  }, []);

  return { busy, error, setError, clearError: () => setError(""), run, cancel };
}

function validAudioUrl(value) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    ["undefined", "null"].includes(value.trim().toLowerCase())
  ) {
    return "";
  }
  try {
    const url = new URL(value.trim(), API_BASE);
    if (!["http:", "https:"].includes(url.protocol) || /(^|\/)undefined(?:\/|$)/i.test(url.pathname)) {
      return "";
    }
    return url.toString();
  } catch {
    return "";
  }
}

function Story({ reader, page, setPageWithUndo, canUndo, onUndo, notify, isGuest, onRequireAuth }) {
  const [language, setLanguage] = useStoredState("ink-n-lens-story-language", "en-IN", isStoryLanguage);
  const [mode, setMode] = useStoredState("ink-n-lens-story-style", "story_and_quiz", isOptionOf(STORY_MODES));
  const [length, setLength] = useStoredState("ink-n-lens-story-length", "medium", isOptionOf(STORY_LENGTHS));
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [result, setResult] = useState(null);
  const [resultLang, setResultLang] = useState("en-IN");
  const [resultMode, setResultMode] = useState("story_and_quiz");
  const [resultKey, setResultKey] = useState(0);
  const [narrationUrl, setNarrationUrl] = useState("");
  const [speaker, setSpeaker] = useState(() => defaultVoiceFor("en-IN"));
  const [pace, setPace] = useState(1.0);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [recent, setRecent] = useState(() =>
    uniqueRecentStories(loadStorage(RECENT_STORAGE_KEY, []))
  );

  const task = useLatestTask();
  const narrateTask = useLatestTask();

  const handleFileSelection = (nextFile) => {
    if (!nextFile) {
      setFile(null);
      setFileError("");
      return;
    }
    if (isGuest && onRequireAuth?.("upload files")) return;
    if (nextFile.size > MAX_UPLOAD_BYTES) {
      setFileError(`${nextFile.name} exceeds the 25 MB upload limit. Choose a smaller file.`);
      return;
    }
    setFileError("");
    setFile(nextFile);
  };

  const words = useMemo(() => countWords(page), [page]);
  const readMins = Math.max(1, Math.ceil(words / 200));
  const storyWords = useMemo(() => countWords(result?.story || ""), [result?.story]);
  const storyListenMins = Math.max(1, Math.round(storyWords / 145));

  const currentStoryRef = useRef({ result, resultLang, resultKey, speaker, pace });
  currentStoryRef.current = { result, resultLang, resultKey, speaker, pace };

  const currentInputsRef = useRef({ page, file, language, mode, length });
  currentInputsRef.current = { page, file, language, mode, length };

  const voiceDrawerOpen = voiceOpen && hasVoiceSupport(resultLang);
  useEffect(() => {
    setSpeaker(defaultVoiceFor(resultLang));
  }, [resultLang]);

  const saveRecent = useCallback((entry) => {
    setRecent((prev) => {
      const next = uniqueRecentStories([entry, ...prev]);
      saveStorage(RECENT_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const generate = async (controller) => {
    if (isGuest && onRequireAuth?.("generate live stories")) return;

    const inputs = { page, file, language, mode, length };
    narrateTask.cancel();
    setNarrationUrl("");
    narrateTask.clearError();

    const data = await api(
      "/process",
      form({ ...(file ? { file } : { text: page }), language, mode, length }),
      { signal: controller?.signal }
    );

    const latest = currentInputsRef.current;
    if (
      controller?.signal.aborted ||
      latest.page !== inputs.page ||
      latest.file !== inputs.file ||
      latest.language !== inputs.language ||
      latest.mode !== inputs.mode ||
      latest.length !== inputs.length
    ) {
      return;
    }

    if (
      !data?.result ||
      typeof data.result !== "object" ||
      typeof data.result.story !== "string" ||
      !data.result.story.trim()
    ) {
      throw new Error("Story response did not include a valid result and story.");
    }

    const nextMode = data.mode || mode;
    setResult(data.result);
    setResultLang(language);
    setResultMode(nextMode);
    setResultKey((k) => k + 1);

    saveRecent({
      id: Date.now(),
      label: `${data.result.story.slice(0, 36).trim()}${data.result.story.length > 36 ? "…" : ""}`,
      language,
      mode: nextMode,
      story: data.result.story,
      quiz: data.result.quiz || [],
    });
  };

  const narrateStory = async (controller) => {
    if (isGuest && onRequireAuth?.("generate voice narration")) return;
    if (!result?.story || !hasVoiceSupport(resultLang)) return;

    const source = { result, resultLang, resultKey, speaker, pace };
    setNarrationUrl("");

    const data = await api(
      "/narrate",
      {
        text: result.story,
        language: resultLang,
        speaker: speaker || defaultVoiceFor(resultLang),
        pace,
      },
      { signal: controller?.signal }
    );

    const latest = currentStoryRef.current;
    if (
      controller?.signal.aborted ||
      latest.result !== source.result ||
      latest.resultLang !== source.resultLang ||
      latest.resultKey !== source.resultKey ||
      latest.speaker !== source.speaker ||
      latest.pace !== source.pace
    ) {
      return;
    }

    const fullUrl = validAudioUrl(data?.audio_url);
    if (!fullUrl) throw new Error("Narration response did not include a valid audio_url.");
    setNarrationUrl(fullUrl);
  };

  const modeLabel = STORY_MODE_LABELS[resultMode] || "Story + Quiz";
  const currentModeLabel = STORY_MODE_LABELS[mode] || "Story + Quiz";

  return (
    <div className="page">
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

      {isGuest && !result && (
        <div className="note-box">
          <Icon name="book" size={15} />
          <span>
            Browsing as a guest.{" "}
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setPageWithUndo(SAMPLE_PAGE);
                setResult(SAMPLE_RESULT);
                setResultLang("en-IN");
                setResultMode("story_and_quiz");
                setResultKey((k) => k + 1);
              }}
            >
              See a sample story and quiz
            </button>
          </span>
        </div>
      )}

      <div className="manuscript-wrap">
        <textarea
          rows={6}
          value={page}
          onChange={(e) => setPageWithUndo(e.target.value, false)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && (page.trim() || file) && !task.busy) {
              e.preventDefault();
              task.run(generate);
            }
          }}
          placeholder="Paste a book excerpt, essay, study notes, or drop a file below…"
          aria-label="Your page"
          dir="auto"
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

      <div className="controls-stack">
        <DropZone
          file={file}
          onFile={handleFileSelection}
          accept=".pdf,.txt,.md"
          title="Upload a PDF, TXT, or MD"
          subtitle={isGuest ? "Sign in to upload files (max 25 MB)" : "Overrides the text box when attached (max 25 MB)"}
        />
        <ErrorAlert message={fileError} />
        <div className="run-row mobile-generate-dock">
          <Run
            task={task}
            icon="sparkles"
            busyLabel="Weaving story…"
            disabled={!page.trim() && !file}
            onClick={generate}
          >
            {isGuest ? "Sign in to generate story" : `Generate story · ${currentModeLabel}`}
          </Run>
          <span className="shortcut-hint" aria-hidden="true">Ctrl+↵</span>
        </div>
        <div className="controls-row equal">
          <Select
            label="Story language (23 Indian languages)"
            value={language}
            onChange={setLanguage}
            groups={INDIAN_LANG_GROUPS}
          />
          <Select label="Story style" value={mode} onChange={setMode} options={STORY_MODES} />
        </div>
        <Select label="Story length" value={length} onChange={setLength} options={STORY_LENGTHS} />
      </div>

      {recent.length > 0 && !task.busy && (
        <div className="recent-bar">
          <span className="sample-label">Recent</span>
          {recent.map((item, index) => (
            <button
              key={`${item.id ?? "recent"}-${item.language ?? ""}-${index}`}
              type="button"
              className={`chip-prompt ${result?.story === item.story ? "is-current" : ""}`}
              onClick={() => {
                task.cancel();
                narrateTask.cancel();
                setResult({ story: item.story, quiz: item.quiz || [] });
                setResultLang(item.language || "en-IN");
                setResultMode(item.mode || "story_and_quiz");
                setResultKey((k) => k + 1);
                setNarrationUrl("");
              }}
              title={item.story.slice(0, 140)}
              lang={htmlLang(item.language)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {task.busy && (
        <div className="story-loading" aria-live="polite">
          <span className="story-loading-label">Weaving your narrative with Sarvam 105B…</span>
          <div className="shimmer" />
          <div className="shimmer mid" />
          <div className="shimmer short" />
        </div>
      )}

      {result && !task.busy && (
        <div className="story-card" key={resultKey}>
          <div className="story-meta-row">
            <span className="model-badge">{result.sample ? "Sample · written by hand, not generated" : modeLabel}</span>
            <span className="model-badge">{storyWords} words · ~{storyListenMins} min listen</span>
            <span className="model-badge">{resultLang}</span>
          </div>

          <ReaderControls reader={reader} />
          <StoryBody text={result.story} language={resultLang} reader={reader} />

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
              title={
                hasVoiceSupport(resultLang)
                  ? "Narrate with Bulbul TTS"
                  : "Direct voice narration supports the 11 voice-enabled languages"
              }
              onClick={() => narrateTask.run(narrateStory)}
            >
              <Icon name="volume" size={14} />
              <span>
                {narrateTask.busy
                  ? "Narrating…"
                  : hasVoiceSupport(resultLang)
                  ? isGuest
                    ? "Sign in to narrate"
                    : "Listen (Bulbul)"
                  : "Voice unavailable"}
              </span>
            </button>
            {hasVoiceSupport(resultLang) && (
              <button
                type="button"
                className={`chip ${voiceOpen ? "is-active" : ""}`}
                onClick={() => setVoiceOpen((v) => !v)}
                aria-expanded={voiceDrawerOpen}
                aria-controls="story-voice-settings"
                aria-label={`Voice settings, narration pace ${pace.toFixed(1)}×`}
              >
                <span>Voice {pace.toFixed(1)}×</span>
              </button>
            )}
            {!result.sample && !isGuest && <ReportButton key={resultKey} kind="story" text={result.story} />}
          </div>

          <div
            id="story-voice-settings"
            ref={(node) => {
              if (node) node.inert = !voiceDrawerOpen;
            }}
            className={`collapse-wrap ${voiceDrawerOpen ? "open" : ""}`}
            aria-hidden={!voiceDrawerOpen}
          >
            <div className="collapse-inner">
              <div className="voice-drawer" role="group" aria-label="Voice settings">
                <Select
                  label="Narrator voice"
                  value={speaker}
                  onChange={setSpeaker}
                  options={getVoicesFor(resultLang)}
                />
                <RangeSlider
                  label="Narration pace"
                  value={pace}
                  onChange={setPace}
                  min={0.75}
                  max={1.5}
                  step={0.05}
                />
              </div>
            </div>
          </div>

          <ErrorAlert message={narrateTask.error} onDismiss={narrateTask.clearError} />
          {narrateTask.busy && (
            <div className="note-box" role="status">
              <span className="dots" aria-hidden="true"><i /><i /><i /></span>
              <span>Synthesizing narration… long stories can take a few minutes.</span>
            </div>
          )}
          {narrationUrl && (
            <AudioPlayer src={narrationUrl} title="Story narration">
              <Mp3Button key={narrationUrl} src={narrationUrl} filename="ink-n-lens-narration.mp3" />
            </AudioPlayer>
          )}
          <Quiz key={resultKey} quiz={result.quiz} />
        </div>
      )}
    </div>
  );
}

function RotatingWord() {
  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((cur) => {
        setPrevIndex(cur);
        return (cur + 1) % ROTATING_LANGUAGES.length;
      });
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const current = ROTATING_LANGUAGES[index];
  const previous = prevIndex !== null ? ROTATING_LANGUAGES[prevIndex] : null;

  return (
    <span className="word-slot">
      {previous && prevIndex !== index && (
        <span className="word-item out" key={`out-${prevIndex}-${index}`} lang={previous[1]} aria-hidden="true">
          {previous[0]}
        </span>
      )}
      <span className="word-item in" key={`in-${index}`} lang={current[1]}>
        {current[0]}
      </span>
    </span>
  );
}

const BANNERS = {
  offline: "You are offline. Your page is saved on this device.",
  down: "Cannot reach the Ink n Lens server. Trying again in the background.",
  reconnecting: "Reconnecting…",
  waking: "Waking the server. This can take up to a minute.",
};

/** Hangs below the top bar instead of pushing the page down. */
function ConnectionBanner({ kind, onRetry }) {
  const [dismissed, setDismissed] = useState("");
  useEffect(() => {
    if (!kind) setDismissed("");
  }, [kind]);
  const shown = kind && kind !== dismissed;
  return (
    <div className="connection-slot" role="status">
      {shown && (
        <div className={`connection-banner ${kind}`}>
          {kind === "offline" || kind === "down"
            ? <Icon name="alert" size={16} />
            : <span className="spinner" aria-hidden="true" />}
          <span className="error-msg">{BANNERS[kind]}</span>
          {(kind === "offline" || kind === "down") && (
            <button type="button" className="btn-secondary" onClick={onRetry}>Retry</button>
          )}
          <button type="button" className="error-dismiss" onClick={() => setDismissed(kind)} aria-label="Dismiss">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function parseViewFromLocation() {
  if (typeof window === "undefined") return "landing";
  const param = new URLSearchParams(window.location.search).get("view");
  if (param && VALID_VIEWS.has(param)) return param;
  const path = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (!path) return "landing";
  if (path === "studio") return "home";
  if (path === "pricing") return "plans";
  return VALID_VIEWS.has(path) ? path : "landing";
}

export default function App({ user, onSignOut, isGuest = false, onRequireAuth }) {
  const [page, setPage] = useState(() => {
    const saved = loadStorage(PAGE_STORAGE_KEY, "");
    return typeof saved === "string" && saved.length > 0 ? saved : SAMPLES[0].text;
  });
  const [history, setHistory] = useState([]);
  const [view, setView] = useState(parseViewFromLocation);
  const [visitedTools, setVisitedTools] = useState(() => {
    const initial = parseViewFromLocation();
    return TOOL_IDS.has(initial) ? new Set([initial]) : new Set();
  });
  const [sideOpen, setSideOpen] = useState(
    () => typeof window !== "undefined" && window.innerWidth > SIDEBAR_BREAKPOINT && loadStorage(SIDEBAR_STORAGE_KEY, true)
  );
  const [deskTab, setDeskTab] = useState("page");
  const [bookMounted, setBookMounted] = useState(false);
  const [category, setCategory] = useState("all");
  const reader = useReaderPrefs();
  const deskStage = useRef(null);
  const deskHeight = useRef(0);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const themeFadeTimer = useRef(null);
  const healthController = useRef(null);

  const [theme, setTheme] = useState(() =>
    typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light"
  );
  const [health, setHealth] = useState({ state: "checking", latencyMs: null, info: null });
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine !== false);
  const [slowStart, setSlowStart] = useState(false);
  const [wasDown, setWasDown] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => saveStorage(PAGE_STORAGE_KEY, page), 350);
    return () => clearTimeout(timer);
  }, [page]);

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setToast("");
    };
    const onPopState = () => {
      const next = parseViewFromLocation();
      setView(next);
      if (TOOL_IDS.has(next)) {
        setVisitedTools((prev) => (prev.has(next) ? prev : new Set(prev).add(next)));
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPopState);
      clearTimeout(toastTimer.current);
      clearTimeout(themeFadeTimer.current);
      healthController.current?.abort();
      healthController.current = null;
    };
  }, []);

  const pushHistory = useCallback((prevText) => {
    setHistory((h) => [...h.slice(-(MAX_UNDO_HISTORY - 1)), prevText]);
  }, []);

  const setPageWithUndo = useCallback(
    (nextText, record = true) => {
      if (record && nextText !== page) pushHistory(page);
      setPage(nextText);
    },
    [page, pushHistory]
  );

  const sendToPage = useCallback(
    (nextText) => {
      pushHistory(page);
      setPage(nextText);
      notify("Sent to your page");
    },
    [page, pushHistory, notify]
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      setPage(h[h.length - 1]);
      notify("Restored previous text");
      return h.slice(0, -1);
    });
  }, [notify]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.add("theme-transitioning");
      clearTimeout(themeFadeTimer.current);
      themeFadeTimer.current = setTimeout(
        () => document.documentElement.classList.remove("theme-transitioning"),
        420
      );
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {}
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", next === "dark" ? "#181B1D" : "#FFFFFF");
      return next;
    });
  }, []);

  const probe = useCallback(async ({ quiet = false } = {}) => {
    healthController.current?.abort();
    const controller = new AbortController();
    healthController.current = controller;
    if (!quiet) setHealth((h) => ({ ...h, state: "checking" }));
    try {
      const res = await checkHealth({ signal: controller.signal });
      if (healthController.current !== controller) return;
      setWasDown(!res.ok);
      setHealth({
        state: res.ok ? "ok" : "down",
        latencyMs: res.latencyMs,
        info: res.info,
      });
    } finally {
      if (healthController.current === controller) healthController.current = null;
    }
  }, []);

  // Defer initial health probe slightly so it doesn't compete with first paint or INP.
  useEffect(() => {
    const timer = setTimeout(() => probe(), 250);
    return () => clearTimeout(timer);
  }, [probe]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      probe();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [probe]);

  // While the server is down, keep checking without changing what is on screen.
  useEffect(() => {
    if (health.state !== "down") return undefined;
    const timer = setInterval(() => {
      if (!document.hidden && !healthController.current) probe({ quiet: true });
    }, 20000);
    return () => clearInterval(timer);
  }, [health.state, probe]);

  useEffect(() => {
    setSlowStart(false);
    if (health.state !== "checking") return undefined;
    const timer = setTimeout(() => setSlowStart(true), 5000);
    return () => clearTimeout(timer);
  }, [health.state]);

  const banner = !online
    ? "offline"
    : health.state === "down"
    ? "down"
    : health.state === "checking" && wasDown
    ? "reconnecting"
    : slowStart
    ? "waking"
    : "";

  // Mount book search while the reader is idle on the desk, so switching to it is instant.
  useEffect(() => {
    if (view !== "desk" || bookMounted) return undefined;
    const timer = setTimeout(() => {
      loadBookAudio().then(() => setBookMounted(true)).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [view, bookMounted]);

  const switchDesk = useCallback((next) => {
    deskHeight.current = deskStage.current?.offsetHeight || 0;
    if (next === "book") setBookMounted(true);
    setDeskTab(next);
  }, []);

  // Glide from the old pane's height to the new one. Only height and opacity are animated:
  // a transform here would unpin the phone's fixed Generate bar, which lives inside the pane.
  useLayoutEffect(() => {
    const stage = deskStage.current;
    const from = deskHeight.current;
    deskHeight.current = 0;
    if (!stage?.animate || !from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    stage.getAnimations?.().forEach((running) => running.cancel()); // a quick second tap
    const to = stage.offsetHeight;
    if (Math.abs(to - from) < 2) return;
    stage.animate(
      [{ height: `${from}px`, overflow: "hidden" }, { height: `${to}px`, overflow: "hidden" }],
      { duration: 220, easing: "cubic-bezier(.2, .65, .25, 1)" }
    );
  }, [deskTab]);

  const selectView = useCallback((nextId) => {
    const resolved = VALID_VIEWS.has(nextId) ? nextId : "landing";

    startTransition(() => {
      setView(resolved);
      if (TOOL_IDS.has(resolved)) {
        setVisitedTools((prev) => (prev.has(resolved) ? prev : new Set(prev).add(resolved)));
      }
      if (typeof window !== "undefined") {
        const nextUrl = resolved === "landing" ? "/" : `/?view=${encodeURIComponent(resolved)}`;
        if (window.location.pathname + window.location.search !== nextUrl) {
          window.history.pushState({ view: resolved }, "", nextUrl);
        }
        if (window.innerWidth <= SIDEBAR_BREAKPOINT) setSideOpen(false);
        window.scrollTo({ top: 0 });
      }
    });
  }, []);

  const toggleSide = useCallback(() => {
    setSideOpen((prev) => {
      const next = !prev;
      if (typeof window !== "undefined" && window.innerWidth > SIDEBAR_BREAKPOINT) {
        saveStorage(SIDEBAR_STORAGE_KEY, next);
      }
      return next;
    });
  }, []);

  const activeName = useMemo(() => {
    if (view === "landing") return "Overview";
    if (view === "home") return "Home";
    if (view === "desk") return "Story desk";
    if (view === "plans") return PLANS_LABEL;
    return TOOLS.find(([id]) => id === view)?.[1] || "Home";
  }, [view]);

  const statusLabel =
    health.state === "ok"
      ? "API Live"
      : health.state === "checking"
      ? "Waking API…"
      : "API Offline";

  const statusTitle = health.info
    ? `${health.latencyMs != null ? `${health.latencyMs} ms · ` : ""}Backend v${health.info.version || "1.0"} · ${health.info.story_languages || 23} story langs · ${health.info.voice_languages || 11} voice langs — Click to re-check`
    : `Backend: ${API_BASE} — Click to re-check`;

  if (view === "landing") {
    return (
      <>
        <LandingRoute
          onNavigate={(path) => {
            if (path === "/studio") selectView("home");
            else if (path === "/pricing") selectView("plans");
            else selectView("landing");
          }}
          onLaunchStudio={() => selectView("home")}
          onOpenTool={(toolNameOrId) => {
            const matched = TOOLS.find(
              ([id, name]) => id === toolNameOrId || name === toolNameOrId
            );
            selectView(matched ? matched[0] : "home");
          }}
          onOpenPricing={() => selectView("plans")}
        />
        <Toast message={toast} />
      </>
    );
  }

  return (
    <div className={sideOpen ? "frame side-open" : "frame"}>
      <Sidebar open={sideOpen} active={view} onSelect={selectView} onClose={toggleSide} />
      {sideOpen && <div className="side-backdrop" onClick={toggleSide} aria-hidden="true" />}
      <main className={view === "desk" && deskTab === "page" ? "app-shell has-dock" : "app-shell"}>
        <div className="topbar">
          <div className="topbar-left">
            {!sideOpen && (
              <button
                type="button"
                className="icon-btn"
                onClick={toggleSide}
                aria-label="Show tools"
                aria-controls="sidebar"
                title="Show tools"
              >
                <PanelIcon />
              </button>
            )}
            <span className="view-title">{activeName}</span>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className={`status-pill ${health.state}`}
              onClick={() => probe()}
              title={statusTitle}
              aria-label={`${statusLabel}. Check again`}
            >
              <span className="status-dot" />
              <span>{statusLabel}</span>
            </button>
            <ProfileMenu
              user={user}
              onSignOut={onSignOut}
              theme={theme}
              onToggleTheme={toggleTheme}
              docsUrl={`${API_BASE}/docs`}
              onPlans={() => selectView("plans")}
            />
          </div>
          <ConnectionBanner kind={banner} onRetry={() => probe()} />
        </div>

        {view === "home" && (
          <section className="sheet sarvam-catalog" aria-label="Build with Sarvam — All Products">
            <div className="panel-head">
              <div>
                <h2>Studio workspace</h2>
                <p className="note">Choose a Sarvam AI workflow or open Story desk to start from a manuscript.</p>
              </div>
            </div>
            <SlidingTabs
              mode="toggle"
              items={CATEGORY_TABS}
              value={category}
              onChange={setCategory}
              className="cat-tabs"
              tabClassName="cat-tab"
              ariaLabel="Tool category"
            />
            <div className="sarvam-catalog-grid" key={category}>
              {SARVAM_ALL_PRODUCTS.filter((item) => category === "all" || item.category === category).map((item) => (
                <button
                  type="button"
                  className="sarvam-catalog-item"
                  key={item.id}
                  onClick={() => selectView(item.id)}
                >
                  <strong>{item.name}</strong>
                  <p className="note">{item.detail}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        <header className="hero" hidden={view !== "desk"}>
          <Scene3D />
          <h1>Ink <em>n</em> Lens</h1>
          <p className="tagline">Read any story in <RotatingWord /></p>
          <p className="hero-sub">
            Turn essays, PDFs, and raw notes into vivid narratives, active-recall quizzes, narrated audio, and multilingual study packs.
          </p>
        </header>

        <section className="sheet desk-left" hidden={view !== "desk"}>
          <SlidingTabs
            idPrefix="reader-mode"
            items={[
              ["page", "Paste / Upload"],
              ["book", "Search a Book"],
            ]}
            value={deskTab}
            onChange={switchDesk}
            className="subtabs desk-mode-tabs"
            tabClassName="subtab"
            ariaLabel="Reader mode"
          />
          <div className="desk-mode-stage" ref={deskStage}>
            <div
              id="reader-mode-panel-page"
              className={`desk-pane ${deskTab === "page" ? "is-active" : "is-inactive"}`}
              data-dir="left"
              aria-hidden={deskTab !== "page"}
              role="tabpanel"
              aria-labelledby="reader-mode-tab-page"
            >
              <Story
                reader={reader}
                page={page}
                setPageWithUndo={setPageWithUndo}
                canUndo={history.length > 0}
                onUndo={handleUndo}
                notify={notify}
                isGuest={isGuest}
                onRequireAuth={onRequireAuth}
              />
            </div>
            <div
              id="reader-mode-panel-book"
              className={`desk-pane ${deskTab === "book" ? "is-active" : "is-inactive"}`}
              data-dir="right"
              aria-hidden={deskTab !== "book"}
              role="tabpanel"
              aria-labelledby="reader-mode-tab-book"
            >
              {bookMounted && (
                <Suspense fallback={<div className="note book-loading">Loading book search…</div>}>
                  <BookAudio
                    reader={reader}
                    onSendToPage={(text) => {
                      sendToPage(text);
                      switchDesk("page");
                    }}
                    notify={notify}
                    isGuest={isGuest}
                    onRequireAuth={onRequireAuth}
                  />
                </Suspense>
              )}
            </div>
          </div>
        </section>

        <section className="sheet" hidden={view !== "plans"}>
          {view === "plans" && (
            <Suspense fallback={<div className="note">Loading plans…</div>}>
              <Plans active={view === "plans"} user={user} onRequireAuth={onRequireAuth} notify={notify} />
            </Suspense>
          )}
        </section>

        <div className="panel-stage">
          {TOOLS.map(([id, name, blurb, iconName, color, Tool, , badge]) => {
            const isActive = view === id;
            const shouldMount = isActive || visitedTools.has(id);
            const product = SARVAM_PRODUCT_DETAILS?.[id];
            return (
              <section
                key={id}
                className={`panel sheet ${isActive ? "is-active" : "is-inactive"}`}
                aria-hidden={!isActive}
                style={{ "--c": color }}
              >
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
                  {shouldMount && <Tool page={page} setPage={sendToPage} notify={notify} />}
                </div>
                {product && (
                  <div className="sarvam-tool-meta" aria-label="Sarvam product details">
                    <strong>Sarvam Product · {product.name}</strong>
                    <p className="note">{product.detail}</p>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <footer>
          <span>Made with Sarvam AI</span>
          <span className="sep">·</span>
          <span>Ink n Lens</span>
          <span className="sep">·</span>
          <span><a href="/privacy.html">Privacy</a> <a href="/terms.html">Terms</a></span>
        </footer>

        <div id={MINI_PLAYER_SLOT} />
        <Toast message={toast} />
      </main>
    </div>
  );
}
