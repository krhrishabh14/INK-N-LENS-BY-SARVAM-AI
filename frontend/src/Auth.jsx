import { useCallback, useEffect, useRef, useState } from "react";
import { api, getToken, IN_ANDROID_APP, setToken } from "./api.js";
import { BrandMark } from "./icons.jsx";
import Scene3D from "./Scene3D.jsx";
import { useFocusTrap } from "./ui.jsx";

/**
 * Non-blocking auth gate:
 * - When `allowGuest`, `skipGate`, or `nonBlocking` is enabled, it renders `children`
 *   immediately on first paint without flashing "Connecting… a sleeping server can take a minute."
 * - Auth checks run silently in the background.
 * - Sign-in UI is only shown when `forceAuth` is true (or `allowGuest` is false and user is signed out).
 */
export default function AuthGate({
  children,
  allowGuest = false,
  skipGate = false,
  nonBlocking = false,
  forceAuth = false,
  onContinueAsGuest,
  onCloseAuth,
}) {
  const [state, setState] = useState(() => ({
    status: getToken() ? "checking" : "idle",
    user: null,
    googleId: "",
  }));

  const check = useCallback(async () => {
    setState((s) => ({ ...s, status: "checking" }));
    try {
      const config = await api("/auth/config");
      if (!config?.required) {
        setState({ status: "in", user: null, googleId: "" });
        return;
      }
      const googleId = config.google_client_id || "";
      if (getToken()) {
        try {
          const { user } = await api("/auth/me");
          setState({ status: "in", user, googleId });
          return;
        } catch (err) {
          if (err?.status !== 401) throw err;
          setToken("");
        }
      }
      setState({ status: "out", user: null, googleId });
    } catch (err) {
      // A backend without /auth (not redeployed yet) has no accounts to sign in to.
      setState({
        status: err?.status === 404 ? "in" : "error",
        user: null,
        googleId: "",
      });
    }
  }, []);

  useEffect(() => {
    check();
    const signedOut = () => setState((s) => ({ ...s, status: "out", user: null }));
    window.addEventListener("signed-out", signedOut);
    return () => window.removeEventListener("signed-out", signedOut);
  }, [check]);

  useEffect(() => {
    if (!forceAuth || !onCloseAuth) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onCloseAuth();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [forceAuth, onCloseAuth]);

  const signIn = ({ token, user }) => {
    setToken(token);
    setState((s) => ({ ...s, status: "in", user }));
    onCloseAuth?.();
  };

  const signOut = () => {
    setToken("");
    window.google?.accounts?.id?.disableAutoSelect?.();
    setState((s) => ({ ...s, status: "out", user: null }));
  };

  const isAuthenticated = state.status === "in" && Boolean(state.user);
  const bypassGate = allowGuest || skipGate || nonBlocking;
  const canEnterApp = state.status === "in" || bypassGate;

  const card = useRef(null);
  useFocusTrap(card, forceAuth && canEnterApp && !isAuthenticated);

  const authCard = (
    <div
      ref={card}
      className="auth-card"
      role={forceAuth ? "dialog" : undefined}
      aria-modal={forceAuth || undefined}
      aria-label={forceAuth ? "Sign in to Ink n Lens" : undefined}
    >
      <Scene3D />
      <div className="auth-brand">
        <BrandMark />
        <span className="brand-wordmark">
          <h1>
            Ink <em>n</em> Lens
          </h1>
          <span className="brand-kicker">Stories · Sound · Study</span>
        </span>
      </div>

      {state.status === "error" && !bypassGate && (
        <>
          <p className="auth-error">Cannot reach the server right now.</p>
          <button type="button" className="run" onClick={check}>
            Try again
          </button>
        </>
      )}

      {(state.status === "out" || forceAuth) && (
        <AuthForm googleId={state.googleId} onSignIn={signIn} />
      )}

      {!isAuthenticated && onContinueAsGuest && (
        <button
          type="button"
          className="chip auth-demo-btn"
          onClick={() => {
            onContinueAsGuest();
            onCloseAuth?.();
          }}
        >
          Look around without signing in
        </button>
      )}

      {forceAuth && onCloseAuth && (
        <button type="button" className="text-btn auth-close-btn" onClick={onCloseAuth}>
          Continue browsing demo
        </button>
      )}

      <p className="auth-note">
        By signing in you accept the <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy policy</a>.
      </p>
    </div>
  );

  if (canEnterApp) {
    const appContent = children({
      user: state.user,
      token: getToken() || null,
      onSignOut: signOut,
    });

    if (forceAuth && !isAuthenticated) {
      return (
        <>
          {appContent}
          <div
            className="auth-modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) onCloseAuth?.();
            }}
          >
            {authCard}
          </div>
        </>
      );
    }

    return appContent;
  }

  return <main className="auth-page">{authCard}</main>;
}

function AuthForm({ googleId, onSignIn }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onSignIn(
        await api(
          signup ? "/auth/signup" : "/auth/login",
          signup ? { name, identifier, password } : { identifier, password }
        )
      );
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="auth-tabs">
        {[
          ["login", "Log in"],
          ["signup", "Sign up"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id);
              setError("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="auth-form">
        {signup && (
          <label>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={80}
              required
            />
          </label>
        )}
        <label>
          Email or phone number
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            placeholder="you@gmail.com or 98765 43210"
            maxLength={254}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 8 : undefined}
            maxLength={128}
            required
          />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="run" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
        </button>
      </form>
      {googleId && !IN_ANDROID_APP && (
        <GoogleButton clientId={googleId} onSignIn={onSignIn} onError={setError} />
      )}
      {IN_ANDROID_APP && (
        <p className="auth-note">Google sign-in works on the website only. In the app, use an email or phone number and a password.</p>
      )}
    </>
  );
}

function GoogleButton({ clientId, onSignIn, onError }) {
  const slot = useRef(null);
  const handlers = useRef({});
  handlers.current = { onSignIn, onError };

  useEffect(() => {
    const render = () => {
      if (!window.google || !slot.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          try {
            handlers.current.onSignIn(await api("/auth/google", { credential }));
          } catch (err) {
            handlers.current.onError(err.message);
          }
        },
      });
      window.google.accounts.id.renderButton(slot.current, {
        theme: "outline",
        size: "large",
        width: 300,
        text: "continue_with",
      });
    };
    if (window.google) return render();
    let script = document.getElementById("google-gsi");
    if (!script) {
      script = document.createElement("script");
      script.id = "google-gsi";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
    return () => script.removeEventListener("load", render);
  }, [clientId]);

  return <div ref={slot} className="auth-google" />;
}
