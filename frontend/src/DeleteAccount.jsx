import { useEffect, useRef, useState } from "react";
import { api, clearStorage } from "./api.js";
import { useFocusTrap } from "./ui.jsx";

/** Deletes the signed-in account for good, after a password or a typed confirmation. */
export default function DeleteAccount({ user, onClose }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef(null);
  useFocusTrap(box, true, ".avatar");

  useEffect(() => {
    const onKeyDown = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Google accounts have no password to ask for.
  const ready = user.has_password ? value.length > 0 : value.trim().toUpperCase() === "DELETE";

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/delete", { password: user.has_password ? value : "" });
      clearStorage();
      window.location.replace("/?view=home");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        ref={box}
        className="auth-card auth-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        onSubmit={submit}
      >
        <h2 id="delete-account-title">Delete your account</h2>
        <p className="note">
          This removes your account, credits, usage history and reports for good, and clears this device.
          Unused credits are lost. Payment records are kept without your name.
        </p>
        <label>
          {user.has_password ? "Enter your password to confirm" : "Type DELETE to confirm"}
          <input
            type={user.has_password ? "password" : "text"}
            value={value}
            autoComplete={user.has_password ? "current-password" : "off"}
            onChange={(e) => setValue(e.target.value)}
            required
          />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="run danger" disabled={!ready || busy}>
          {busy ? "Deleting…" : "Delete my account"}
        </button>
        <button type="button" className="text-btn auth-close-btn" onClick={onClose}>Keep my account</button>
      </form>
    </div>
  );
}
