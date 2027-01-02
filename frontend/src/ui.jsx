import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  copyToClipboard, countWords, downloadText, formatBytes, formatTime, IN_ANDROID_APP, loadStorage, plainText, saveStorage, toWav,
} from "./api.js";
import AudioPlayer, { pauseAudio } from "./AudioPlayer.jsx";
import { Icon } from "./icons.jsx";
import ReportButton from "./Report.jsx";

export const STORY_MODES = [
  ["story_and_quiz", "Story + Quiz"],
  ["cinematic", "Cinematic + Quiz"],
  ["eli5", "Simple & Clear + Quiz"],
  ["story_only", "Story Only"],
];

export const STORY_LENGTHS = [
  ["short", "Short (~300w)"],
  ["medium", "Medium (~550w)"],
  ["long", "Long (~900w)"],
  ["epic", `Epic (~2,000–2,500w)${IN_ANDROID_APP ? "" : " · Plans"}`],
];

/** All 11 languages supported by Bulbul TTS & core Sarvam APIs. */
export const LANGS = [
  ["en-IN", "English"],
  ["hi-IN", "हिन्दी (Hindi)"],
  ["bn-IN", "বাংলা (Bengali)"],
  ["ta-IN", "தமிழ் (Tamil)"],
  ["te-IN", "తెలుగు (Telugu)"],
  ["mr-IN", "मराठी (Marathi)"],
  ["gu-IN", "ગુજરાતી (Gujarati)"],
  ["kn-IN", "ಕನ್ನಡ (Kannada)"],
  ["ml-IN", "മലയാളം (Malayalam)"],
  ["pa-IN", "ਪੰਜਾਬੀ (Punjabi)"],
  ["od-IN", "ଓଡ଼ିଆ (Odia)"],
];

/** 12 additional scheduled Indian languages supported by 105B & Sarvam Translate. */
export const EXTRA_INDIAN_LANGS = [
  ["as-IN", "অসমীয়া (Assamese)"],
  ["ur-IN", "اردو (Urdu)"],
  ["ne-IN", "नेपाली (Nepali)"],
  ["kok-IN", "कोंकणी (Konkani)"],
  ["ks-IN", "कॉशुर / کٲشُر (Kashmiri)"],
  ["mai-IN", "मैथिली (Maithili)"],
  ["mni-IN", "মৈতৈলোন্ (Manipuri)"],
  ["brx-IN", "बड़ो (Bodo)"],
  ["doi-IN", "डोगरी (Dogri)"],
  ["sa-IN", "संस्कृतम् (Sanskrit)"],
  ["sat-IN", "ᱥᱟᱱᱛᱟᱲᱤ (Santali)"],
  ["sd-IN", "سنڌي (Sindhi)"],
];

export const ALL_INDIAN_LANGS = [...LANGS, ...EXTRA_INDIAN_LANGS];

export const INDIAN_LANG_GROUPS = [
  ["Voice + Story (11)", LANGS],
  ["More Indian languages (text · 12)", EXTRA_INDIAN_LANGS],
];

/** Verified Bulbul speakers (from sarvamai.types.TextToSpeechSpeaker) per language. */
export const VOICE_MAP = {
  "en-IN": [
    ["shubh_en_narration", "Shubh · Narration"],
    ["aditi_en_stories", "Aditi · Stories"],
    ["simran_en_narration", "Simran · Narration"],
    ["ishita_en_stories", "Ishita · Stories"],
    ["chandrika_en_stories", "Chandrika · Stories"],
    ["sarang_en_narration", "Sarang · Narration"],
  ],
  "hi-IN": [
    ["roopa_hi_narration", "Roopa · Narration"],
    ["shubh_hi_stories_dramatic", "Shubh · Dramatic Stories"],
    ["simran_hi_narration", "Simran · Narration"],
    ["shilpa_hi_narration", "Shilpa · Narration"],
    ["tanya_hi_narration", "Tanya · Narration"],
    ["aparna_hi_customer", "Aparna · Clear"],
  ],
  "bn-IN": [
    ["roopa_bn_conversational", "Roopa · Conversational"],
    ["arnab_bn_conversation", "Arnab · Conversational"],
    ["bimal_bn_suspense", "Bimal · Suspense"],
  ],
  "ta-IN": [
    ["gokul_ta_narration", "Gokul · Narration"],
    ["meenakshi_ta_narration", "Meenakshi · Narration"],
    ["vijay_ta_narration", "Vijay · Narration"],
    ["aravind_ta_suspense", "Aravind · Suspense"],
  ],
  "te-IN": [
    ["kavitha_te_narration", "Kavitha · Narration"],
    ["tarun_te_narration", "Tarun · Narration"],
    ["lavanya_te_narration", "Lavanya · Narration"],
    ["chiranjeevi_te_stories", "Chiranjeevi · Stories"],
    ["harika_te_stories_dramatic", "Harika · Dramatic Stories"],
    ["venkat_te_narration", "Venkat · Narration"],
  ],
  "mr-IN": [
    ["rupali_mr_stories", "Rupali · Stories"],
    ["mrunal_mr_narration", "Mrunal · Narration"],
    ["neha_mr_narration", "Neha · Narration"],
    ["soham_mr_narration", "Soham · Narration"],
    ["mukul_mr_stories", "Mukul · Stories"],
    ["ishita_mr_conversational", "Ishita · Conversational"],
  ],
  "gu-IN": [
    ["bhavik_gu_conversation", "Bhavik · Conversational"],
    ["pooja_gu_conversational", "Pooja · Conversational"],
    ["pooja_gu_customer", "Pooja · Clear"],
  ],
  "kn-IN": [
    ["chaitra_kn_narration", "Chaitra · Narration"],
    ["suchitra_kn_narration", "Suchitra · Narration"],
    ["hamsa_kn_narration", "Hamsa · Narration"],
    ["prajwal_kn_narration", "Prajwal · Narration"],
    ["chetan_kn_conversation", "Chetan · Conversational"],
  ],
  "ml-IN": [
    ["anagha_ml_companion", "Anagha · Companion"],
    ["midhun_ml_companion", "Midhun · Companion"],
    ["nimisha_ml_companion", "Nimisha · Companion"],
    ["sreejith_ml_customer", "Sreejith · Clear"],
  ],
  "pa-IN": [
    ["harpreet_pa_narration", "Harpreet · Narration"],
    ["anand_pa_conversation", "Anand · Conversational"],
    ["anand_pa_customer", "Anand · Clear"],
    ["jaspal_pa_banking", "Jaspal · Formal"],
  ],
  "od-IN": [
    ["barsha_or_stories", "Barsha · Stories"],
    ["soumya_or_stories", "Soumya · Stories"],
    ["debasish_or_narration", "Debasish · Narration"],
    ["prasanta_or_documentary", "Prasanta · Documentary"],
    ["niranjan_or_companion", "Niranjan · Companion"],
  ],
};

export const VOICE_LANGS = LANGS.filter(([c]) => Boolean(VOICE_MAP[c]));
export const hasVoiceSupport = (lang) => Boolean(VOICE_MAP[lang]);
export const getVoicesFor = (lang) => VOICE_MAP[lang] || VOICE_MAP["en-IN"];
export const defaultVoiceFor = (lang) => getVoicesFor(lang)[0][0];

export const isStoryLanguage = (v) => ALL_INDIAN_LANGS.some(([id]) => id === v);
export const isOptionOf = (options) => (v) => options.some(([id]) => id === v);

/** State remembered on this device. A saved value that no longer passes isValid is ignored. */
export function useStoredState(key, fallback, isValid) {
  const [value, setValue] = useState(() => {
    const saved = loadStorage(key, fallback);
    return isValid(saved) ? saved : fallback;
  });
  const set = useCallback((next) => {
    setValue(next);
    saveStorage(key, next);
  }, [key]);
  return [value, set];
}

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe";

/**
 * Keeps keyboard focus inside an open dialog or drawer, and gives it back when that closes.
 * `opener` is a selector for when the button that opened it was replaced in the meantime.
 */
export function useFocusTrap(ref, active, opener) {
  useEffect(() => {
    if (!active || !ref.current) return undefined;
    const box = ref.current;
    const before = document.activeElement;
    const items = () => Array.from(box.querySelectorAll(FOCUSABLE)).filter((el) => el.getClientRects().length);
    items()[0]?.focus({ preventScroll: true });
    const onKeyDown = (e) => {
      if (e.key !== "Tab") return;
      const all = items();
      if (!all.length) return;
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement !== edge && box.contains(document.activeElement)) return;
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0]).focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const back = before?.isConnected && before !== document.body ? before : opener && document.querySelector(opener);
      back?.focus?.({ preventScroll: true });
    };
  }, [ref, active, opener]);
}

export const Select = ({ label, value, onChange, options = LANGS, groups }) => (
  <label className="field">
    <span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {groups
        ? groups.map(([groupLabel, items]) => (
            <optgroup key={groupLabel} label={groupLabel}>
              {items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </optgroup>
          ))
        : options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </label>
);

export const Area = ({ label, value, onChange, rows = 4, placeholder = "", onKeyDown, hint }) => (
  <label className="field wide">
    <div className="field-label-row">
      <span>{label}</span>
      {hint && <span className="char-counter">{hint}</span>}
    </div>
    <textarea
      rows={rows}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
    />
  </label>
);

export const RangeSlider = ({ label, value, onChange, min = 0.75, max = 1.5, step = 0.05, suffix = "×" }) => (
  <label className="field">
    <div className="field-label-row">
      <span>{label}</span>
      <span className="char-counter">{Number(value).toFixed(2).replace(/\.00$/, ".0")}{suffix}</span>
    </div>
    <input
      type="range"
      className="range-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </label>
);

/**
 * Sliding selection controls.
 *
 * Passing idPrefix opts into real tabs: each tab gets deterministic ids
 * `${idPrefix}-tab-${slug(value)}` / `${idPrefix}-panel-${slug(value)}` and the
 * consumer must render the matching `role="tabpanel"` and `aria-labelledby`.
 * Use mode="toggle" when the selected control filters/switches content that is
 * not a tabpanel. Without idPrefix the default is a labelled toggle-button group.
 */
export function SlidingTabs({
  items,
  value,
  onChange,
  className = "",
  tabClassName = "seg-tab",
  ariaLabel,
  idPrefix,
  mode = idPrefix ? "tabs" : "toggle",
}) {
  const wrapRef = useRef(null);
  const btnRefs = useRef(new Map());
  const [indicator, setIndicator] = useState({ left: 0, top: 0, width: 0, height: 0, ready: false });
  // A tablist without a supplied prefix cannot produce valid panel references;
  // safely degrade it to a toggle group instead.
  const isTabMode = mode === "tabs" && Boolean(idPrefix);

  const measure = useCallback(() => {
    const el = btnRefs.current.get(value);
    const wrap = wrapRef.current;
    if (!el || !wrap) return;
    setIndicator({
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, items.length]);

  // In a bar that scrolls sideways, bring the chosen tab into view without moving the page.
  useEffect(() => {
    const el = btnRefs.current.get(value);
    const wrap = wrapRef.current;
    if (!el || !wrap || wrap.scrollWidth <= wrap.clientWidth) return;
    wrap.scrollTo({ left: el.offsetLeft - (wrap.clientWidth - el.offsetWidth) / 2 });
  }, [value]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [measure]);

  const onKeyDown = (e, idx) => {
    if (!isTabMode) return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + delta + items.length) % items.length;
    const nextId = items[nextIdx][0];
    onChange(nextId);
    btnRefs.current.get(nextId)?.focus();
  };
  const slug = (tabValue) => String(tabValue).trim().toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "tab";
  const tabId = (tabValue) => `${idPrefix}-tab-${slug(tabValue)}`;
  const panelId = (tabValue) => `${idPrefix}-panel-${slug(tabValue)}`;

  return (
    <div
      ref={wrapRef}
      className={`sliding-tabs ${className}`}
      role={isTabMode ? "tablist" : "group"}
      aria-label={ariaLabel}
    >
      <span
        className={`tab-glide ${indicator.ready ? "ready" : ""}`}
        aria-hidden="true"
        style={{
          width: indicator.width,
          height: indicator.height,
          transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
        }}
      />
      {items.map(([id, label, count], idx) => (
        <button
          key={id}
          ref={(node) => {
            if (node) btnRefs.current.set(id, node);
            else btnRefs.current.delete(id);
          }}
          type="button"
          {...(isTabMode ? {
            role: "tab",
            id: tabId(id),
            "aria-controls": panelId(id),
            "aria-selected": value === id,
            tabIndex: value === id ? 0 : -1,
          } : {
            "aria-pressed": value === id,
          })}
          className={value === id ? `${tabClassName} on` : tabClassName}
          onClick={() => onChange(id)}
          onKeyDown={(e) => onKeyDown(e, idx)}
        >
          <span>{label}</span>
          {typeof count === "number" && <span className="tab-count">{count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Shared busy/error handling for every tool. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const run = async (fn) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e?.message || "Something went wrong."); } finally { setBusy(false); }
  };
  return { busy, error, setError, clearError: () => setError(""), run, alive: () => alive.current };
}

export const ErrorAlert = ({ message, onDismiss }) => message ? (
  <div className="error-box wide" role="alert">
    <Icon name="alert" size={16} />
    <span className="error-msg">{message}</span>
    {onDismiss && (
      <button type="button" className="error-dismiss" onClick={onDismiss} aria-label="Dismiss error">
        <Icon name="x" size={14} />
      </button>
    )}
  </div>
) : null;

export const Run = ({ task, onClick, disabled, children, icon, busyLabel }) => (
  <div className="wide">
    <button
      className={`run ${task.busy ? "is-busy" : ""}`}
      type="button"
      aria-busy={task.busy}
      disabled={task.busy || disabled}
      onClick={() => task.run(onClick)}
    >
      {task.busy ? (
        <span className="run-busy-content" aria-label={busyLabel || "Working"}>
          <span className="spinner" aria-hidden="true" />
          {busyLabel && <span>{busyLabel}</span>}
        </span>
      ) : (
        <span className="run-idle-content">
          {icon && <Icon name={icon} size={16} />}
          <span>{children}</span>
        </span>
      )}
    </button>
    <ErrorAlert message={task.error} onDismiss={task.clearError} />
  </div>
);

export function CopyButton({ text, label = "Copy", notify }) {
  const [copied, setCopied] = useState(false);
  const handle = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      notify?.("Copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    }
  };
  return (
    <button type="button" className={copied ? "chip ok" : "chip"} onClick={handle}>
      <Icon name={copied ? "check" : "copy"} size={14} />
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

/** A tool's text result. `reportAs` names the tool in reports; pass "" for text that is not AI output. */
export const Output = ({ text, onUse, notify, filename = "ink-n-lens-output.txt", reportAs = filename.replace(/^ink-n-lens-|\.\w+$/g, "").slice(0, 40) }) => {
  if (!text) return null;
  // Parsed documents are saved as Markdown, so leave those as they are.
  if (!filename.endsWith(".md")) text = plainText(text);
  const words = countWords(text);
  return (
    <div className="output wide">
      <p className="output-text">{text}</p>
      <div className="output-bar">
        <div className="row">
          <CopyButton text={text} notify={notify} />
          <button
            type="button"
            className="chip"
            onClick={() => {
              downloadText(text, filename);
              notify?.(`Saved ${filename}`);
            }}
          >
            <Icon name="download" size={14} />
            <span>Save .txt</span>
          </button>
          {onUse && (
            <button type="button" className="chip" onClick={() => onUse(text)}>
              <Icon name="arrowUp" size={14} />
              <span>Send to my page</span>
            </button>
          )}
          {reportAs && <ReportButton key={text} kind={reportAs} text={text} />}
        </div>
        <span className="output-meta">{words} {words === 1 ? "word" : "words"}</span>
      </div>
    </div>
  );
};

/** Saves audio as MP3. The encoder is only downloaded when first used. */
export function Mp3Button({ src, filename }) {
  const [state, setState] = useState("idle");
  const save = async () => {
    setState("busy");
    try {
      const { toMp3 } = await import("./mp3.js");
      const url = URL.createObjectURL(await toMp3(src));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <button type="button" className="chip" disabled={state === "busy"} onClick={save}>
      <Icon name="download" size={14} />
      <span>{state === "busy" ? "Converting…" : state === "failed" ? "Failed, retry" : "MP3"}</span>
    </button>
  );
}

export const Player = ({ b64, url, filename = "ink-n-lens-audio.mp3", autoPlay = true, title = "Generated audio" }) => {
  const src = b64 ? `data:audio/wav;base64,${b64}` : url;
  if (!src) return null;
  return (
    <AudioPlayer src={src} title={title} autoPlay={autoPlay}>
      <Mp3Button key={src} src={src} filename={filename} />
    </AudioPlayer>
  );
};

/**
 * Progress of a task with several stages. `current` is the running step, or steps.length when all are done.
 * After a failure it stays on the step that failed and offers onRetry.
 */
export const StepTracker = ({ steps, current, task, onRetry }) => {
  const finished = current >= steps.length;
  const failed = !task.busy && Boolean(task.error) && !finished;
  if (current < 0 || !(task.busy || failed || finished)) return null;
  const summary = finished
    ? "All steps done."
    : `Step ${current + 1} of ${steps.length}, ${steps[current]}: ${failed ? "failed" : "in progress"}.`;
  return (
    <div className="steps-track wide">
      <span className="sr-only" role="status">{summary}</span>
      <ol aria-label="Progress">
        {steps.map((label, idx) => {
          const state = idx < current ? "done" : idx > current ? "" : failed ? "failed" : "active";
          return (
            <li key={idx} className={`step-node ${state}`} aria-current={idx === current ? "step" : undefined}>
              {state === "done" && <Icon name="check" size={13} />}
              {state === "failed" && <Icon name="alert" size={13} />}
              {state === "active" && <span className="spinner" aria-hidden="true" />}
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
      {failed && onRetry && (
        <button type="button" className="chip" onClick={onRetry}>
          <Icon name="refresh" size={14} />
          <span>Try again</span>
        </button>
      )}
    </div>
  );
};

/** Styled drag-and-drop file picker with selected file pill. */
export function DropZone({ file, onFile, accept, title, subtitle, className = "" }) {
  const [drag, setDrag] = useState(false);

  if (file) {
    return (
      <div className={`file-chip ${className}`}>
        <Icon name="doc" size={16} />
        <span className="file-chip-name" title={file.name}>{file.name}</span>
        {file.size > 0 && <span className="file-chip-size">{formatBytes(file.size)}</span>}
        <button type="button" className="file-chip-clear" onClick={() => onFile(null)} aria-label="Remove file">
          <Icon name="x" size={14} />
        </button>
      </div>
    );
  }

  return (
    <label
      className={`dropzone ${drag ? "drag" : ""} ${className}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
    >
      <input
        type="file"
        accept={accept}
        aria-label={title || "Choose file"}
        onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); e.target.value = ""; }}
      />
      <span className="dropzone-icon"><Icon name="upload" size={16} /></span>
      <span className="dropzone-body">
        <span className="dropzone-title">{title}</span>
        {subtitle && <span className="dropzone-sub">{subtitle}</span>}
      </span>
    </label>
  );
}

const MAX_REC_SECONDS = 29;

/** Record (max 29 s) with live waveform + timer + preview, or upload audio. */
export function AudioPicker({ file, onFile, maxSeconds = MAX_REC_SECONDS, title = "Uploaded or recorded audio preview" }) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const rec = useRef(null);
  const tickRef = useRef(null);
  const stop = () => rec.current?.state === "recording" && rec.current.stop();

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  useEffect(() => () => {
    clearInterval(tickRef.current);
    stop();
  }, []);

  async function start() {
    setError("");
    pauseAudio(); // so a playing narration is not recorded
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const parts = [];
      const r = new MediaRecorder(stream);
      rec.current = r;
      const startedAt = Date.now();
      setElapsed(0);
      tickRef.current = setInterval(() => {
        const s = (Date.now() - startedAt) / 1000;
        setElapsed(Math.min(s, maxSeconds));
      }, 200);
      const timer = setTimeout(stop, maxSeconds * 1000);
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = async () => {
        clearTimeout(timer);
        clearInterval(tickRef.current);
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        try { onFile(await toWav(new Blob(parts))); } catch { setError("Could not read the recording."); }
      };
      r.start();
      setRecording(true);
    } catch {
      setError("Microphone access was blocked.");
    }
  }

  return (
    <div className="audio-picker wide">
      <div className="audio-picker-top">
        <button type="button" className={recording ? "mic live" : "mic"} onClick={recording ? stop : start}>
          <Icon name={recording ? "stop" : "mic"} size={15} />
          <span>{recording ? "Stop" : "Record"}</span>
        </button>
        {recording ? (
          <div className="rec-live-bar">
            <span className="wave-bars" aria-hidden="true"><i /><i /><i /><i /><i /></span>
            <div className="rec-track">
              <div className="rec-fill" style={{ width: `${(elapsed / maxSeconds) * 100}%` }} />
            </div>
            <span className="rec-timer">{formatTime(elapsed)} / {formatTime(maxSeconds)}</span>
          </div>
        ) : (
          <DropZone
            file={file}
            onFile={onFile}
            accept="audio/*"
            title="Drop or choose an audio clip"
            subtitle={`Up to ${maxSeconds} s · WAV, MP3, M4A`}
            className="flex-1"
          />
        )}
      </div>
      {previewUrl && !recording && (
        <AudioPlayer src={previewUrl} title={title} mini={false} />
      )}
      {error && <ErrorAlert message={error} />}
    </div>
  );
}

export function Toast({ message }) {
  const [rendered, setRendered] = useState(message);
  const [open, setOpen] = useState(Boolean(message));

  useEffect(() => {
    if (message) {
      setRendered(message);
      const raf = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(raf);
    }
    setOpen(false);
    const t = setTimeout(() => setRendered(""), 260);
    return () => clearTimeout(t);
  }, [message]);

  if (!rendered) return null;
  return (
    <div className={`toast ${open ? "is-open" : ""}`} role="status" aria-live="polite">
      <Icon name="check" size={15} />
      <span>{rendered}</span>
    </div>
  );
}
