export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "https://ink-n-lens-by-sarvam-ai.onrender.com")
  .trim()
  .replace(/\/+$/, "");

export async function api(path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(API_BASE + path, body === undefined ? undefined : {
    method: "POST",
    headers: isForm ? undefined : { "Content-Type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
    throw new Error(res.status === 404
      ? "Route not found on the backend. Redeploy the updated backend, or set VITE_API_BASE_URL."
      : detail || `Request failed (${res.status})`);
  }
  return data;
}

export const form = (fields) => {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
  return fd;
};

/** Poll a long-running job until the backend says it is done. */
export async function poll(path, onStatus, alive) {
  for (let i = 0; i < 120 && alive(); i++) {
    const data = await api(path);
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
  str(0, "RIFF"); view.setUint32(4, 36 + pcm.length * 2, true); str(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); str(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new File([view], "recording.wav", { type: "audio/wav" });
}
