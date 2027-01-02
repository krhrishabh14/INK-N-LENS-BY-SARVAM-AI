export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "https://ink-n-lens-by-sarvam-ai.onrender.com")
  .trim()
  .replace(/\/+$/, "");

/**
 * True inside the Android app. Google Play allows selling digital goods there only through its own
 * billing, and Google blocks its sign-in in web views, so the app shows neither.
 */
export const IN_ANDROID_APP =
  typeof navigator !== "undefined" && navigator.userAgent.includes("InkNLensAndroid");

// Story generation (with its retry) and long narrations can outlast the default.
const SLOW_PATHS = ["/process", "/books/story", "/narrate"];
const METERED_PATHS = new Set(["/process", "/books/story", "/narrate"]);

const TOKEN_KEY = "ink-n-lens-token";
export const getToken = () => loadStorage(TOKEN_KEY, "");
export const setToken = (token) => saveStorage(TOKEN_KEY, token);

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function parseBillingDetail(detail) {
  if (!detail || typeof detail !== "object") return null;
  if (detail.code !== "INSUFFICIENT_CREDITS") return null;
  return {
    code: detail.code,
    requiredCredits: Number(detail.required_credits ?? 0),
    balance: Number(detail.balance ?? 0),
    currency: detail.currency || "INR",
    packs: detail.packs || null,
  };
}

export async function api(
  path,
  body,
  {
    timeoutMs = SLOW_PATHS.includes(path) ? 600000 : 120000,
    signal,
    idempotencyKey,
  } = {}
) {
  const isForm = body instanceof FormData;
  const ctrl = new AbortController();
  const abortFromSignal = () => ctrl.abort();
  if (signal?.aborted) ctrl.abort();
  else signal?.addEventListener("abort", abortFromSignal, { once: true });
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  let res;
  let responseText;
  const headers = body === undefined || isForm ? {} : { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  if (body !== undefined && METERED_PATHS.has(path)) {
    headers["Idempotency-Key"] = idempotencyKey || makeIdempotencyKey();
  }

  try {
    res = await fetch(API_BASE + path, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: ctrl.signal,
    });
    responseText = await res.text();
  } catch (err) {
    if (ctrl.signal.aborted) {
      throw new Error(
        signal?.aborted
          ? "The request was cancelled."
          : "The request timed out. The model may be busy — please try again."
      );
    }
    throw new Error("Cannot reach the backend API. Check that the server is running and try again.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abortFromSignal);
  }

  if (!responseText.trim()) {
    throw new Error(
      res.ok
        ? "The backend returned an empty response."
        : `Request failed (${res.status}): the backend returned an empty response.`
    );
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(
      res.ok
        ? "The backend returned invalid JSON."
        : `Request failed (${res.status}): the backend returned invalid JSON.`
    );
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The backend returned an invalid response format (expected a JSON object).");
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) {
      setToken("");
      window.dispatchEvent(new Event("signed-out"));
    }

    const billing = res.status === 402 ? parseBillingDetail(data.detail) : null;
    if (billing) {
      window.dispatchEvent(new CustomEvent("insufficient-credits", { detail: { path, ...billing } }));
    }

    const detail =
      typeof data.detail === "string"
        ? data.detail
        : billing
        ? `Out of free credits: this needs ${billing.requiredCredits} and you have ${billing.balance}. ${
            IN_ANDROID_APP ? "Wait" : "See Plans for more, or wait"
          } for the daily refill (5:30 am IST).`
        : data.detail?.code === "PLAN_REQUIRED"
        ? IN_ANDROID_APP
          ? "Epic stories are not included in your account. Pick a shorter length."
          : data.detail.message
        : data.detail
        ? JSON.stringify(data.detail)
        : "";

    const error = new Error(
      res.status === 404 && detail === "Not Found"
        ? "Route not found on the backend. Redeploy the updated backend, or set VITE_API_BASE_URL."
        : detail || `Request failed (${res.status})`
    );
    error.status = res.status;
    if (billing) error.billing = billing;
    throw error;
  }

  return data;
}

export const fetchWallet = ({ signal } = {}) => api("/billing/wallet", undefined, { signal });
export const createRazorpayOrder = (packId, { signal } = {}) =>
  api("/billing/razorpay/order", { pack_id: packId }, { signal });

export async function checkHealth({ signal } = {}) {
  const ctrl = new AbortController();
  const abortFromSignal = () => ctrl.abort();
  if (signal?.aborted) ctrl.abort();
  else signal?.addEventListener("abort", abortFromSignal, { once: true });
  const timer = setTimeout(() => ctrl.abort(), 60000); // free-tier hosts can take ~50s to wake
  const started = performance.now();
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: ctrl.signal });
    if (!res.ok) return { ok: false, latencyMs: null, info: null };
    const data = await res.json();
    return {
      ok: data.status === "ok" || res.ok,
      latencyMs: Math.round(performance.now() - started),
      info: data,
    };
  } catch {
    return { ok: false, latencyMs: null, info: null };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abortFromSignal);
  }
}

// Private windows and some web views block localStorage. Values then last until the page is closed.
const memory = new Map();

export function loadStorage(key, fallback) {
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

/** Forget everything this app keeps on the device. */
export function clearStorage() {
  memory.clear();
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith("ink-n-lens"))
      .forEach((key) => localStorage.removeItem(key));
  } catch {}
}

export const form = (fields) => {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
  return fd;
};

/** Poll a long-running job until the backend says it is done. */
export async function poll(path, onStatus, alive) {
  let dropped = 0;
  for (let i = 0; i < 120 && alive(); i++) {
    let data;
    try {
      data = await api(path);
      dropped = 0;
    } catch (err) {
      // The job keeps running on the server, so ride out a short loss of connection.
      if (err.status || ++dropped > 3) throw err;
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    onStatus(data.status);
    if (data.done) return data;
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error("Stopped waiting for the job. Please try again.");
}

/** Convert any browser recording to 16 kHz mono WAV. */
export async function toWav(blob) {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  str(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new File([view], "recording.wav", { type: "audio/wav" });
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function countWords(text) {
  const trimmed = (text || "").trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function downloadText(text, filename = "ink-n-lens.txt") {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  return ok;
}

/** Removes the Markdown marks models add, so **bold** and # headings read as plain text. */
export const plainText = (text) =>
  String(text || "")
    .replace(/^[ \t]*```.*$\n?/gm, "")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^([ \t]*)[*+-][ \t]+/gm, "$1• ")
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "$1")
    .replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![*\w])/g, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1");
