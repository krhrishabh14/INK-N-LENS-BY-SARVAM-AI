import { useEffect, useRef, useState } from "react";
import { api, form, poll, plainText } from "./api.js";
import { Icon } from "./icons.jsx";
import ReportButton from "./Report.jsx";
import {
  ALL_INDIAN_LANGS,
  Area,
  AudioPicker,
  CopyButton,
  defaultVoiceFor,
  DropZone,
  ErrorAlert,
  getVoicesFor,
  INDIAN_LANG_GROUPS,
  LANGS,
  Output,
  Player,
  RangeSlider,
  Run,
  Select,
  SlidingTabs,
  StepTracker,
  isOptionOf,
  useStoredState,
  useTask,
  VOICE_LANGS,
} from "./ui.jsx";

function safeDownloadUrl(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 4096) return "";
  try {
    const url = new URL(value, window.location.origin);
    if (url.username || url.password) return "";
    return url.protocol === "https:" || url.origin === window.location.origin ? url.href : "";
  } catch {
    return "";
  }
}

/** Return the text in the wanted language, translating it first if needed. */
async function inLanguage(text, target, onStep) {
  onStep?.(0);
  const { language } = await api("/sarvam/detect", { text: text.slice(0, 1000) });
  const source = language || "en-IN";
  if (source === target) return text;
  onStep?.(1);
  return (await api("/sarvam/translate", { text, source, target })).text;
}

const CHAT_STARTERS = [
  "What is the big idea of this passage?",
  "Summarize this in 3 crisp bullets.",
  "Explain this like I'm 10 years old.",
];

function Sarvam105B({ page, setPage, notify }) {
  const [msgs, setMsgs] = useState([]);
  const [q, setQ] = useState("");
  const endRef = useRef(null);
  const task = useTask();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs.length]);

  const send = async (textToSend) => {
    const clean = (textToSend ?? q).trim();
    if (!clean || task.busy) return;
    const next = [...msgs, { role: "user", content: clean }];
    setMsgs(next);
    if (textToSend === undefined) setQ("");
    try {
      const { reply } = await api("/sarvam/chat", { messages: next, context: page });
      setMsgs([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setMsgs(msgs);
      if (textToSend === undefined) setQ(clean);
      throw e;
    }
  };

  return (
    <>
      {msgs.length === 0 ? (
        <div className="chat-empty wide">
          <p className="note">Ask anything about your page, or try a starter:</p>
          <div className="row">
            {CHAT_STARTERS.map((s) => (
              <button key={s} type="button" className="chip-prompt" onClick={() => setQ(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="wide" style={{ display: "grid", gap: 8 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="note">{msgs.length} {msgs.length === 1 ? "message" : "messages"}</span>
            <button type="button" className="text-btn" disabled={task.busy} onClick={() => setMsgs([])}>
              <Icon name="trash" size={14} /> Clear chat
            </button>
          </div>
          <div className="chat-box">
            {msgs.map((m, i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                <div className="chat-bubble">{m.role === "assistant" ? plainText(m.content) : m.content}</div>
                {m.role === "assistant" && (
                  <div className="chat-msg-actions">
                    <CopyButton text={m.content} notify={notify} />
                    <button type="button" className="chip" onClick={() => setPage(m.content)}>
                      <Icon name="arrowUp" size={13} /> To page
                    </button>
                    <ReportButton kind="chat" text={m.content} />
                  </div>
                )}
              </div>
            ))}
            {task.busy && (
              <div className="chat-msg assistant" aria-live="polite" aria-label="Thinking">
                <div className="chat-bubble typing-bubble">
                  <span className="dots"><i /><i /><i /></span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>
      )}

      <Area
        label="Ask about your page"
        rows={2}
        value={q}
        onChange={setQ}
        placeholder="Type a question… (Enter to send, Shift+Enter for newline)"
        hint="Enter ↵"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (q.trim() && !task.busy) task.run(() => send());
          }
        }}
      />
      <Run task={task} icon="send" disabled={!q.trim()} onClick={() => send()}>
        Ask Sarvam 105B
      </Run>
    </>
  );
}

const FACTORY_PRESETS = [
  "Give this passage three catchy chapter titles.",
  "Distill the core lesson into a haiku.",
  "List 3 key themes and why they matter.",
  "Offer constructive editorial critique.",
];

function TokenFactory({ page, setPage, notify }) {
  const [model, setModel] = useState("gemma4");
  const [prompt, setPrompt] = useState(FACTORY_PRESETS[0]);
  const [out, setOut] = useState("");
  const task = useTask();
  return (
    <>
      <Select
        label="Open-weight model"
        value={model}
        onChange={setModel}
        options={[
          ["gemma4", "Gemma 4"],
          ["glm5.3", "GLM 5.3"],
          ["deepseekv4.1-flash-1214", "DeepSeek V4.1 Flash"],
          ["qwen38-27b", "Qwen 3.8 27B"],
        ]}
      />
      <div className="wide row">
        {FACTORY_PRESETS.map((p) => (
          <button key={p} type="button" className="chip-prompt" onClick={() => setPrompt(p)}>
            {p.length > 34 ? `${p.slice(0, 32)}…` : p}
          </button>
        ))}
      </div>
      <Area label="Instruction" rows={2} value={prompt} onChange={setPrompt} />
      <Run
        task={task}
        icon="sparkles"
        disabled={!prompt.trim() || !page.trim()}
        onClick={async () =>
          setOut((await api("/sarvam/token-factory/complete", { model, prompt: `${prompt}\n\n${page}` })).reply)
        }
      >
        Run {model}
      </Run>
      <Output text={out} onUse={setPage} notify={notify} filename={`ink-n-lens-${model}.txt`} />
    </>
  );
}

function Prism({ page }) {
  const [type, setType] = useState("choice");
  const [question, setQuestion] = useState("Which genre fits this passage best?");
  const [options, setOptions] = useState("Adventure, Mystery, Romance, History");
  const [ans, setAns] = useState(null);
  const task = useTask();
  const list = options.split(",").map((s) => s.trim()).filter(Boolean);

  let bars = [];
  if (ans?.type === "noul") bars = [["Yes", ans.noul], ["No", 1 - ans.noul]];
  else if (ans) bars = Object.entries(ans.probabilities).map(([k, v]) => [ans.legend?.[k] ?? k, v]);
  const maxProb = bars.reduce((m, [, p]) => Math.max(m, p), 0);

  return (
    <>
      <Select
        label="Question type"
        value={type}
        onChange={(v) => { setType(v); setAns(null); }}
        options={[
          ["noul", "Yes / No probability"],
          ["choice", "Multiple choice"],
          ["score", "Ordered score scale"],
        ]}
      />
      <Area label="Question" rows={2} value={question} onChange={setQuestion} />
      {type !== "noul" && (
        <div className="wide" style={{ display: "grid", gap: 6 }}>
          <Area
            label={type === "score" ? "Levels, comma separated (lowest first)" : "Options, comma separated"}
            rows={2}
            value={options}
            onChange={setOptions}
            hint={`${list.length} ${list.length === 1 ? "item" : "items"}`}
          />
          {list.length > 0 && (
            <div className="row">
              {list.map((o, idx) => (
                <span key={`${o}-${idx}`} className="model-badge">{o}</span>
              ))}
            </div>
          )}
        </div>
      )}
      <Run
        task={task}
        icon="prism"
        disabled={!page.trim() || !question.trim()}
        onClick={async () =>
          setAns(await api("/sarvam/prism", { state: page, question, type, options: type === "noul" ? [] : list }))
        }
      >
        Compute odds
      </Run>
      {bars.length > 0 && (
        <div className="prism-results wide">
          {bars.map(([label, p]) => {
            const isWinner = p === maxProb && maxProb > 0;
            return (
              <div className={`bar ${isWinner ? "winner" : ""}`} key={label}>
                <span className={`bar-label ${isWinner ? "winner" : ""}`} title={label}>
                  {isWinner && <Icon name="award" size={14} />}
                  <span>{label}</span>
                </span>
                <div className="bar-track"><i style={{ width: `${Math.max(p * 100, 1)}%` }} /></div>
                <b className="bar-pct">{(p * 100).toFixed(1)}%</b>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function Listen({ setPage, notify, path, fields, button, icon, children }) {
  const [file, setFile] = useState(null);
  const [res, setRes] = useState(null);
  const task = useTask();
  return (
    <>
      {children}
      <AudioPicker file={file} onFile={setFile} />
      <Run
        task={task}
        icon={icon}
        disabled={!file}
        onClick={async () => setRes(await api(path, form({ file, ...fields })))}
      >
        {button}
      </Run>
      <Output text={res?.text} onUse={setPage} notify={notify} filename="ink-n-lens-transcript.txt" />
      {res?.degraded && (
        <div className="note-box wide">
          <Icon name="alert" size={15} />
          <span>Cleanup did not run ({res.degraded}); showing the raw transcript.</span>
        </div>
      )}
    </>
  );
}

function Saaras({ setPage, notify }) {
  const [mode, setMode] = useState("translate");
  return (
    <Listen setPage={setPage} notify={notify} path="/sarvam/saaras" fields={{ mode }} button="Transcribe audio" icon="ear">
      <Select
        label="Output mode"
        value={mode}
        onChange={setMode}
        options={[
          ["translate", "Translate to English"],
          ["transcribe", "Transcribe (same language)"],
          ["codemix", "Code-mixed"],
          ["translit", "Roman script"],
        ]}
      />
    </Listen>
  );
}

function Dictate({ setPage, notify }) {
  const [language, setLanguage] = useState("auto");
  return (
    <Listen setPage={setPage} notify={notify} path="/sarvam/dictate" fields={{ language }} button="Make clean notes" icon="mic">
      <Select
        label="Spoken language"
        value={language}
        onChange={setLanguage}
        options={[["auto", "Auto-detect"], ...LANGS.filter(([c]) => c !== "od-IN")]}
      />
    </Listen>
  );
}

function Bulbul({ page, notify }) {
  const [language, setLanguage] = useStoredState("ink-n-lens-bulbul-language", "en-IN", isOptionOf(VOICE_LANGS));
  const [speaker, setSpeaker] = useState(() => defaultVoiceFor(language));
  const [pace, setPace] = useState(1.0);
  const [audio, setAudio] = useState("");
  const [spoken, setSpoken] = useState("");
  const [step, setStep] = useState(-1);
  const task = useTask();
  const voiceOptions = getVoicesFor(language);
  const charCount = Math.min(page.length, 1800);

  const handleLanguage = (nextLang) => {
    setLanguage(nextLang);
    setSpeaker(defaultVoiceFor(nextLang));
  };

  const readAloud = async () => {
    setAudio(""); setSpoken(""); setStep(0);
    const text = (await inLanguage(page.slice(0, 1800), language, setStep)).slice(0, 2400);
    setSpoken(text);
    setStep(2);
    setAudio((await api("/sarvam/bulbul", { text, language, speaker, pace })).audio);
    setStep(3);
  };

  return (
    <>
      <Select label="Read it in (auto-translated · 11 languages)" value={language} onChange={handleLanguage} options={VOICE_LANGS} />
      <Select label="Bulbul voice" value={speaker} onChange={setSpeaker} options={voiceOptions} />
      <div className="wide">
        <RangeSlider label="Narration pace" value={pace} onChange={setPace} min={0.75} max={1.5} step={0.05} />
      </div>
      <div className="wide note">
        Reads up to the first 1,800 characters of your page ({charCount} / 1,800 queued).
      </div>
      <Run
        task={task}
        icon="volume"
        busyLabel="Synthesizing…"
        disabled={!page.trim()}
        onClick={readAloud}
      >
        Read my page aloud
      </Run>
      <StepTracker
        steps={["Detect language", "Translate", "Synthesize voice"]}
        current={step}
        task={task}
        onRetry={() => task.run(readAloud)}
      />
      <Player b64={audio} title="Your page, read by Bulbul" filename={`ink-n-lens-${language}.mp3`} />
      <Output text={spoken} notify={notify} filename="ink-n-lens-spoken-text.txt" />
    </>
  );
}

function Translate({ page, setPage, notify }) {
  const [source, setSource] = useState("en-IN");
  const [target, setTarget] = useState("hi-IN");
  const [out, setOut] = useState("");
  const [detected, setDetected] = useState(null);
  const a = useTask(), b = useTask(), c = useTask();
  const anyBusy = a.busy || b.busy || c.busy;
  const anyErr = a.error || b.error || c.error;

  // Backend rejects text over these sizes; detect and transliterate only use 1,000 chars.
  const tooLong = page.length > 10000;
  const send = async (path) =>
    api(path, { text: page.slice(0, path === "/sarvam/translate" ? 10000 : 1000), source, target });
  const swap = () => {
    setSource(target);
    setTarget(source);
  };

  return (
    <>
      <div className="lang-swap-row wide">
        <Select label="From" value={source} onChange={setSource} groups={INDIAN_LANG_GROUPS} />
        <button type="button" className="swap-btn" onClick={swap} title="Swap languages" aria-label="Swap source and target languages">
          <Icon name="swap" size={16} />
        </button>
        <Select label="To" value={target} onChange={setTarget} groups={INDIAN_LANG_GROUPS} />
      </div>

      <div className="wide row">
        <button
          type="button"
          className="run"
          disabled={anyBusy || !page.trim()}
          onClick={() => a.run(async () => {
            setDetected(null);
            setOut((await send("/sarvam/translate")).text);
          })}
        >
          {a.busy ? <span className="spinner" aria-hidden="true" /> : <><Icon name="globe" size={16} /><span>Translate</span></>}
        </button>

        <button
          type="button"
          className="btn-secondary"
          disabled={anyBusy || !page.trim()}
          onClick={() => b.run(async () => {
            setDetected(null);
            setOut((await send("/sarvam/transliterate")).text);
          })}
        >
          {b.busy ? <><span className="spinner" aria-hidden="true" />Working…</> : "Transliterate (1k chars)"}
        </button>

        <button
          type="button"
          className="btn-secondary"
          disabled={anyBusy || !page.trim()}
          onClick={() => c.run(async () => {
            const d = await send("/sarvam/detect");
            setDetected(d);
            setOut("");
            if (ALL_INDIAN_LANGS.some(([code]) => code === d.language)) setSource(d.language);
          })}
        >
          {c.busy ? <><span className="spinner" aria-hidden="true" />Detecting…</> : "Detect language"}
        </button>
      </div>

      {tooLong && <p className="note wide">Translate covers the first 10,000 characters of your page.</p>}

      <ErrorAlert
        message={anyErr}
        onDismiss={() => { a.clearError(); b.clearError(); c.clearError(); }}
      />

      {detected && (
        <div className="wide">
          <div className="detect-badge">
            <Icon name="check" size={15} />
            <span>Detected</span>
            <code>{detected.language}</code>
            <span className="note">script:</span>
            <code>{detected.script}</code>
          </div>
        </div>
      )}

      <Output text={out} onUse={setPage} notify={notify} filename={`ink-n-lens-${target}.txt`} />
    </>
  );
}

function DocumentAI({ setPage, notify }) {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en-IN");
  const [status, setStatus] = useState("");
  const [out, setOut] = useState("");
  const task = useTask();

  const parse = async () => {
    setOut(""); setStatus("uploading");
    const { job_id } = await api("/sarvam/documents", form({ file, language }));
    setStatus("queued");
    const done = await poll(`/sarvam/documents/${job_id}`, setStatus, task.alive);
    if (!done.text) throw new Error(`Document job ${done.status}.`);
    setOut(done.text);
  };

  const stepIndex = !task.busy && out ? 3 : !status || status === "uploading" ? 0 : status.includes("complet") ? 2 : 1;

  return (
    <>
      <Select label="Document language" value={language} onChange={setLanguage} />
      <div className="wide">
        <DropZone
          file={file}
          onFile={setFile}
          accept=".pdf,.png,.jpg,.jpeg,.tiff,.docx"
          title="Drop a PDF, image, or Word document"
          subtitle="Up to 20 pages · PDF, PNG, JPG, TIFF, DOCX"
        />
      </div>
      <Run
        task={task}
        icon="doc"
        disabled={!file}
        onClick={parse}
      >
        Parse with Sarvam Vision
      </Run>
      <StepTracker
        steps={["Upload", stepIndex === 1 ? `Parse (${status})` : "Parse", "Extract Markdown"]}
        current={status ? stepIndex : -1}
        task={task}
        onRetry={file ? () => task.run(parse) : undefined}
      />
      <Output text={out} onUse={setPage} notify={notify} filename="ink-n-lens-parsed.md" />
      {out && (
        <p className="note wide">Tip: send the extracted text to your page, then switch to Mayura / Translate or Story + Quiz.</p>
      )}
    </>
  );
}

function VoiceAgent({ page }) {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en-IN");
  const [turns, setTurns] = useState([]);
  const [audio, setAudio] = useState("");
  const [step, setStep] = useState(-1);
  const task = useTask();
  const hosted = safeDownloadUrl(import.meta.env.VITE_VOICE_AGENT_URL);

  const speak = async (reply) => {
    setStep(2);
    setAudio((await api("/sarvam/bulbul", { text: reply.slice(0, 2400), language, speaker: defaultVoiceFor(language) })).audio);
    setStep(3);
  };
  const ask = async () => {
    setAudio(""); setStep(0);
    const { text } = await api("/sarvam/saaras", form({ file, mode: "transcribe" }));
    const next = [...turns, { role: "user", content: text }];
    const name = LANGS.find(([c]) => c === language)?.[1] || "English";
    setStep(1);
    const { reply } = await api("/sarvam/chat", {
      context: page,
      messages: [...next.slice(0, -1), { role: "user", content: `${text}\n(Reply in ${name}, in under 60 words, plain text.)` }],
    });
    setTurns([...next, { role: "assistant", content: reply }]);
    setFile(null);
    await speak(reply);
  };
  // Once the answer is in the conversation only its voice can have failed, so ask nothing twice.
  const retry = step === 2 && turns.length
    ? () => task.run(() => speak(turns[turns.length - 1].content))
    : file && (() => task.run(ask));

  return (
    <>
      <div className="note-box wide">
        <Icon name="phone" size={15} />
        <span>
          Talk to your book: Saaras hears you, 105B answers, Bulbul speaks.
          {hosted ? (
            <> Or <a href={hosted} target="_blank" rel="noreferrer">open the hosted Voice Agent <Icon name="external" size={12} /></a>.</>
          ) : (
            " Powered by our FastAPI backend: Saaras v4 -> Sarvam-105B -> Bulbul v4."
          )}
        </span>
      </div>

      {turns.length > 0 && (
        <div className="wide" style={{ display: "grid", gap: 8 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="note">Conversation ({Math.ceil(turns.length / 2)} turns)</span>
            <button type="button" className="text-btn" onClick={() => { setTurns([]); setAudio(""); setStep(-1); }}>
              <Icon name="trash" size={14} /> Clear
            </button>
          </div>
          <div className="chat-box">
            {turns.map((m, i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                <div className="chat-bubble">{m.role === "assistant" ? plainText(m.content) : m.content}</div>
                {m.role === "assistant" && (
                  <div className="chat-msg-actions"><ReportButton kind="voice agent" text={m.content} /></div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <Select label="Reply language" value={language} onChange={setLanguage} options={VOICE_LANGS} />
      <AudioPicker file={file} onFile={setFile} />
      <Run
        task={task}
        icon="send"
        disabled={!file}
        onClick={ask}
      >
        Send my question
      </Run>
      <StepTracker steps={["1. Saaras (STT)", "2. Sarvam 105B", "3. Bulbul (TTS)"]} current={step} task={task} onRetry={retry} />
      <Player b64={audio} title="Voice Agent reply" filename="ink-n-lens-reply.mp3" />
    </>
  );
}

// Dubbing uses "or-IN" for Odia; the other Sarvam APIs use "od-IN".
const DUB_LANGS = LANGS.map(([c, l]) => [c === "od-IN" ? "or-IN" : c, l]);

function ContentStudio({ page }) {
  const [tab, setTab] = useState("dub");
  const [file, setFile] = useState(null);
  const [source, setSource] = useState("en-IN");
  const [target, setTarget] = useState("hi-IN");
  const [status, setStatus] = useState("");
  const [url, setUrl] = useState("");
  const [sample, setSample] = useState(null);
  const [consent, setConsent] = useState(false);
  const [audio, setAudio] = useState("");
  const [cloneStep, setCloneStep] = useState(-1);
  const dub = useTask(), clone = useTask();

  const swap = () => {
    setSource(target);
    setTarget(source);
  };

  const startDub = async () => {
    setUrl(""); setStatus("uploading");
    const { job_id } = await api("/sarvam/dubbing", form({ file, source, target, consent }));
    setStatus("queued");
    const done = await poll(`/sarvam/dubbing/${job_id}`, setStatus, dub.alive);
    const downloadUrl = safeDownloadUrl(done.url);
    if (!downloadUrl) throw new Error(done.error || "Dubbing returned an invalid download link.");
    setUrl(downloadUrl);
  };
  const dubStep = url ? 2 : !status ? -1 : status === "uploading" ? 0 : 1;

  const startClone = async () => {
    setAudio(""); setCloneStep(0);
    const language = target === "or-IN" ? "od-IN" : target;
    const text = (await inLanguage(page.slice(0, 700), language, setCloneStep)).slice(0, 1000);
    setCloneStep(2);
    setAudio((await api("/sarvam/clone", form({ file: sample, text, language, consent }))).audio);
    setCloneStep(3);
  };

  const consentBox = (
    <label className={`wide consent-box ${consent ? "checked" : ""}`}>
      <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
      <span>
        <b>Voice consent required:</b> This is my voice, or I have explicit permission from the speaker to clone it.
      </span>
    </label>
  );

  return (
    <>
      <div className="wide">
        <SlidingTabs
          items={[
            ["dub", "Audio / Video Dubbing"],
            ["clone", "Instant Voice Cloning"],
          ]}
          value={tab}
          onChange={setTab}
          className="subtabs"
          tabClassName="subtab"
          ariaLabel="Content Studio mode"
        />
      </div>

      <div key={tab} className="subpanel-enter wide grid-sub">
        {tab === "dub" ? (
        <>
          <div className="lang-swap-row wide">
            <Select label="From" value={source} onChange={setSource} options={DUB_LANGS} />
            <button type="button" className="swap-btn" onClick={swap} title="Swap languages" aria-label="Swap dubbing languages">
              <Icon name="swap" size={16} />
            </button>
            <Select label="To" value={target} onChange={setTarget} options={DUB_LANGS} />
          </div>
          <div className="wide">
            <DropZone
              file={file}
              onFile={setFile}
              accept="audio/*,video/*"
              title="Drop an audio or video clip to dub"
              subtitle="MP3, WAV, MP4, MOV up to 25 MB"
            />
          </div>
          {consentBox}
          <Run
            task={dub}
            icon="film"
            disabled={!file || !consent}
            onClick={startDub}
          >
            Start dubbing
          </Run>
          <StepTracker
            steps={["Upload", dubStep === 1 ? `Dub (${status})` : "Dub"]}
            current={dubStep}
            task={dub}
            onRetry={file && consent ? () => dub.run(startDub) : undefined}
          />
          {dub.busy && <p className="note wide">This can take a few minutes.</p>}
          {url && (
            <div className="player-card wide">
              <a className="run" style={{ textDecoration: "none", minHeight: 38, padding: "8px 18px" }} href={url} target="_blank" rel="noopener noreferrer">
                <Icon name="download" size={15} />
                <span>Download dubbed audio</span>
              </a>
              <ReportButton key={url} kind="dubbing" />
            </div>
          )}
        </>
      ) : (
        <>
          <Select label="Target language for your page" value={target} onChange={setTarget} options={DUB_LANGS} />
          <AudioPicker file={sample} onFile={setSample} maxSeconds={15} />
          {consentBox}
          <Run
            task={clone}
            icon="mic"
            disabled={!sample || !consent || !page.trim()}
            onClick={startClone}
          >
            Clone voice &amp; read page
          </Run>
          <StepTracker
            steps={["Detect", "Translate (700 chars)", "Clone & speak"]}
            current={cloneStep}
            task={clone}
            onRetry={sample && consent ? () => clone.run(startClone) : undefined}
          />
          <Player b64={audio} title="Your page in the cloned voice" filename="ink-n-lens-cloned.mp3" />
          {audio && <div className="wide row"><ReportButton key={audio} kind="voice clone" text={page.slice(0, 700)} /></div>}
        </>
      )}
      </div>
    </>
  );
}

const COWORK_TEMPLATES = [
  "Make a chapter summary, 10 flashcards and a 7-day revision plan.",
  "Create a structured slide deck outline with speaker notes.",
  "Extract key characters, themes, timeline, and study questions.",
];

function Cowork({ page, notify }) {
  const [goal, setGoal] = useState(COWORK_TEMPLATES[0]);
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState("");
  const requestRef = useRef(null);
  const currentRequestRef = useRef({ goal, page });
  currentRequestRef.current = { goal, page };
  const brief = `Task: ${goal}\n\nSource passage:\n${page}`;

  useEffect(() => {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
    setResultText("");
  }, [goal, page]);

  useEffect(() => () => requestRef.current?.abort(), []);

  async function runCowork() {
    requestRef.current?.abort();
    const controller = new AbortController();
    const request = { goal, page };
    requestRef.current = controller;
    setLoading(true);
    try {
      const data = await api("/api/cowork/run", {
        goal: request.goal,
        context: request.page.slice(0, 12000),
      }, { signal: controller.signal });
      if (
        controller.signal.aborted
        || requestRef.current !== controller
        || currentRequestRef.current.goal !== request.goal
        || currentRequestRef.current.page !== request.page
      ) return;
      let formatted = data.cowork_raw;
      try {
        const parsed = JSON.parse(data.cowork_raw);
        const steps = (parsed.steps || []).map((s, i) => `${i + 1}. ${s}`).join("\n");
        formatted = [
          `SUMMARY:\n${parsed.summary || ""}`,
          steps ? `\nSTEPS:\n${steps}` : "",
          parsed.deliverable_markdown ? `\nDELIVERABLE:\n${parsed.deliverable_markdown}` : "",
          parsed.suggested_sarvam_tool ? `\nSUGGESTED TOOL:\n${parsed.suggested_sarvam_tool}` : "",
        ].filter(Boolean).join("\n");
      } catch {}
      setResultText(formatted);
      notify?.("Cowork plan generated via Sarvam-105B");
    } catch (err) {
      if (!controller.signal.aborted && requestRef.current === controller) {
        notify?.(`Cowork error: ${err.message}`);
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <>
      <div className="note-box wide">
        <Icon name="clipboard" size={15} />
        <span>
          Runs live via our FastAPI backend using Sarvam-105B structured JSON output.{" "}
          <a href="https://docs.sarvam.ai/cowork/overview" target="_blank" rel="noreferrer">
            Cowork guide <Icon name="external" size={12} />
          </a>
        </span>
      </div>
      <div className="wide row">
        {COWORK_TEMPLATES.map((t, i) => (
          <button key={t} type="button" className="chip-prompt" onClick={() => setGoal(t)}>
            Template {i + 1}
          </button>
        ))}
      </div>
      <Area label="Goal for the agent" rows={2} value={goal} onChange={setGoal} />
      <div className="wide row">
        <button type="button" className="btn-secondary" onClick={runCowork} disabled={loading}>
          {loading ? <><span className="spinner" aria-hidden="true" />Running Cowork...</> : "Run with Sarvam API"}
        </button>
      </div>
      <Output text={resultText || brief} notify={notify} filename="cowork-output.txt" reportAs={resultText ? "cowork" : ""} />
    </>
  );
}

export const TOOL_CATEGORIES = [
  ["all", "All tools"],
  ["reason", "Reason & Create"],
  ["voice", "Voice & Audio"],
  ["lang", "Language & Docs"],
  ["agents", "Agents & Studio"],
];

// [id, name, blurb, iconName, color, Component, category, badge]
export const TOOLS = [
  ["105b", "Sarvam 105B", "Chat, question, and reason over your passage.", "brain", "#ff5d8f", Sarvam105B, "reason", "sarvam-105b"],
  ["factory", "Token Factory", "Run open-weight LLMs side by side.", "layers", "#ff8a3d", TokenFactory, "reason", "open-weight"],
  ["prism", "Sarvam Prism", "Structured decisions with calibrated odds.", "prism", "#9b6dff", Prism, "reason", "sarvam-prism"],
  ["saaras", "Saaras", "Accurate speech-to-text across Indic languages.", "ear", "#16b3a4", Saaras, "voice", "saaras:v4"],
  ["bulbul", "Bulbul", "Expressive narration in 11 Indian languages.", "volume", "#f2b01e", Bulbul, "voice", "bulbul:v4-flash"],
  ["dictate", "Dictate", "Turn spoken thoughts into clean notes.", "mic", "#3b96f5", Dictate, "voice", "dictate"],
  ["translate", "Mayura / Translate", "Translate, transliterate, and detect script.", "globe", "#36b856", Translate, "lang", "translate:v1"],
  ["docs", "Document AI", "Parse PDFs and scans into clean Markdown.", "doc", "#f05a46", DocumentAI, "lang", "doc-ai"],
  ["agent", "Voice Agents", "Voice Q&A loop powered by Saaras, 105B & Bulbul.", "phone", "#d85ae0", VoiceAgent, "agents", "live API"],
  ["studio", "Content Studio", "Dub clips or read your page in a cloned voice.", "film", "#6678f5", ContentStudio, "agents", "dub & clone"],
  ["cowork", "Cowork", "Run a live Sarvam-105B task planner & deliverable builder.", "handshake", "#7eb818", Cowork, "agents", "live API"],
];

