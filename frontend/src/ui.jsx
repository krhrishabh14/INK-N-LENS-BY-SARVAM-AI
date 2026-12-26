import { useEffect, useRef, useState } from "react";
import { toWav } from "./api.js";

export const LANGS = [
  ["en-IN", "English"], ["hi-IN", "हिन्दी"], ["bn-IN", "বাংলা"], ["ta-IN", "தமிழ்"],
  ["te-IN", "తెలుగు"], ["mr-IN", "मराठी"], ["gu-IN", "ગુજરાતી"], ["kn-IN", "ಕನ್ನಡ"],
  ["ml-IN", "മലയാളം"], ["pa-IN", "ਪੰਜਾਬੀ"], ["od-IN", "ଓଡ଼ିଆ"],
];

export const Select = ({ label, value, onChange, options = LANGS }) => (
  <label className="field">
    <span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </label>
);

export const Area = ({ label, value, onChange, rows = 5 }) => (
  <label className="field wide">
    <span>{label}</span>
    <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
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
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return { busy, error, run, alive: () => alive.current };
}

export const Run = ({ task, onClick, disabled, children }) => (
  <div className="wide">
    <button className="run" disabled={task.busy || disabled} onClick={() => task.run(onClick)}>
      {task.busy ? <span className="dots"><i /><i /><i /></span> : children}
    </button>
    {task.error && <p className="error" role="alert">{task.error}</p>}
  </div>
);

export const Output = ({ text, onUse }) => text ? (
  <div className="output wide">
    <p>{text}</p>
    <div className="row">
      <button className="chip" onClick={() => navigator.clipboard.writeText(text)}>Copy</button>
      {onUse && <button className="chip" onClick={() => onUse(text)}>Send to my page ↑</button>}
    </div>
  </div>
) : null;

export const Player = ({ b64 }) => b64
  ? <audio className="wide" controls autoPlay src={`data:audio/wav;base64,${b64}`} />
  : null;

/** Record (max 29 s) or upload audio. */
export function AudioPicker({ file, onFile }) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const rec = useRef(null);
  const stop = () => rec.current?.state === "recording" && rec.current.stop();
  useEffect(() => stop, []);

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const parts = [];
      const r = new MediaRecorder(stream);
      rec.current = r;
      const timer = setTimeout(stop, 29000);
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = async () => {
        clearTimeout(timer);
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
    <div className="wide row">
      <button className={recording ? "mic live" : "mic"} onClick={recording ? stop : start}>
        {recording ? "■ Stop" : "● Record"}
      </button>
      <input type="file" accept="audio/*" onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
      {file && <small>Ready: {file.name}</small>}
      {error && <small className="error">{error}</small>}
    </div>
  );
}
