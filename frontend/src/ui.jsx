import { useEffect, useMemo, useRef, useState } from "react";
import { copyToClipboard, countWords, downloadText, formatBytes, formatTime, toWav } from "./api.js";
import { Icon } from "./icons.jsx";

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
  return { busy, error, setError, run, alive: () => alive.current };
}

export const ErrorAlert = ({ message }) => message ? (
  <div className="error-box wide" role="alert">
    <Icon name="alert" size={16} />
    <span>{message}</span>
  </div>
) : null;

export const Run = ({ task, onClick, disabled, children, icon }) => (
  <div className="wide">
    <button className="run" type="button" disabled={task.busy || disabled} onClick={() => task.run(onClick)}>
      {task.busy ? (
        <span className="dots" aria-label="Working"><i /><i /><i /></span>
      ) : (
        <>
          {icon && <Icon name={icon} size={16} />}
          <span>{children}</span>
        </>
      )}
    </button>
    <ErrorAlert message={task.error} />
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

export const Output = ({ text, onUse, notify, filename = "ink-n-lens-output.txt" }) => {
  if (!text) return null;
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
        </div>
        <span className="output-meta">{words} {words === 1 ? "word" : "words"}</span>
      </div>
    </div>
  );
};

export const Player = ({ b64, url, filename = "ink-n-lens-audio.wav", autoPlay = true }) => {
  const src = b64 ? `data:audio/wav;base64,${b64}` : url;
  if (!src) return null;
  return (
    <div className="player-card wide">
      <audio controls autoPlay={autoPlay} src={src} />
      <a className="chip" href={src} download={filename}>
        <Icon name="download" size={14} />
        <span>Audio</span>
      </a>
    </div>
  );
};

export const StepTracker = ({ steps, current }) => (
  <div className="steps-track wide" role="status" aria-live="polite">
    {steps.map((label, idx) => {
      const state = idx < current ? "done" : idx === current ? "active" : "";
      return (
        <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span className={`step-node ${state}`}>
            {state === "done" && <Icon name="check" size={13} />}
            {label}
          </span>
          {idx < steps.length - 1 && <span className="step-sep" aria-hidden="true">→</span>}
        </span>
      );
    })}
  </div>
);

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
      <input type="file" accept={accept} onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); e.target.value = ""; }} />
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
export function AudioPicker({ file, onFile, maxSeconds = MAX_REC_SECONDS }) {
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
        <audio controls src={previewUrl} style={{ width: "100%", height: 36 }} />
      )}
      {error && <ErrorAlert message={error} />}
    </div>
  );
}

export const Toast = ({ message }) => message ? (
  <div className="toast" role="status" aria-live="polite">
    <Icon name="check" size={15} />
    <span>{message}</span>
  </div>
) : null;
