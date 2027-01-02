import { useState } from "react";
import { api } from "./api.js";
import { Icon } from "./icons.jsx";

const REASONS = [
  ["offensive", "Hateful or offensive"],
  ["sexual", "Sexual content"],
  ["violent", "Violent or dangerous"],
  ["deceptive", "False or misleading"],
  ["impersonation", "Uses someone's voice without permission"],
  ["other", "Something else"],
];

/** Lets a reader flag AI output without leaving the page. Google Play requires this. */
export default function ReportButton({ kind, text = "" }) {
  const [state, setState] = useState("closed"); // closed, open, busy, sent
  const [reason, setReason] = useState("offensive");
  const [error, setError] = useState("");

  const send = async () => {
    setState("busy");
    setError("");
    try {
      await api("/reports", { kind, reason, content: String(text).slice(0, 4000) });
      setState("sent");
    } catch (e) {
      setError(e.message);
      setState("open");
    }
  };

  if (state === "sent") return <span className="note" role="status">Reported. Thank you, we will review it.</span>;
  return (
    <>
      <button
        type="button"
        className="chip"
        aria-expanded={state !== "closed"}
        onClick={() => setState(state === "closed" ? "open" : "closed")}
      >
        <Icon name="flag" size={14} />
        <span>Report</span>
      </button>
      {state !== "closed" && (
        <div className="report-form" role="group" aria-label="Report this AI output">
          <label className="field">
            <span>What is wrong with it?</span>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <p className="note">This sends the text above to the Ink n Lens team for review.</p>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div className="row">
            <button type="button" className="btn-secondary" disabled={state === "busy"} onClick={send}>
              {state === "busy" ? "Sending…" : "Send report"}
            </button>
            <button type="button" className="text-btn" onClick={() => setState("closed")}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}
