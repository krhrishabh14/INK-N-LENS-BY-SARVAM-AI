import { useState } from "react";
import { api, form, poll } from "./api.js";
import { Area, AudioPicker, LANGS, Output, Player, Run, Select, useTask } from "./ui.jsx";

const VOICES = [
  ["en-IN", "simran_en_customer"], ["hi-IN", "aparna_hi_customer"], ["bn-IN", "roopa_bn_conversational"],
  ["ta-IN", "gokul_ta_narration"], ["te-IN", "kavitha_te_conversation"], ["mr-IN", "ishita_mr_conversational"],
  ["gu-IN", "bhavik_gu_conversation"], ["kn-IN", "chaitra_kn_conversation"], ["pa-IN", "anand_pa_conversation"],
];
const VOICE_LANGS = LANGS.filter(([c]) => VOICES.some(([v]) => v === c));
const speakerFor = (lang) => VOICES.find(([l]) => l === lang)?.[1] || "simran_en_customer";

/** Return the text in the wanted language, translating it first if needed. */
async function inLanguage(text, target) {
  const { language } = await api("/sarvam/detect", { text });
  const source = language || "en-IN";
  if (source === target) return text;
  return (await api("/sarvam/translate", { text, source, target })).text;
}

function Sarvam105B({ page }) {
  const [msgs, setMsgs] = useState([]);
  const [q, setQ] = useState("What is the big idea of this passage?");
  const task = useTask();
  return <>
    <div className="chat wide">
      {msgs.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}
    </div>
    <Area label="Ask about your page" rows={2} value={q} onChange={setQ} />
    <Run task={task} disabled={!q.trim()} onClick={async () => {
      const next = [...msgs, { role: "user", content: q }];
      const { reply } = await api("/sarvam/chat", { messages: next, context: page });
      setMsgs([...next, { role: "assistant", content: reply }]);
      setQ("");
    }}>Ask Sarvam 105B</Run>
  </>;
}

function TokenFactory({ page, setPage }) {
  const [model, setModel] = useState("gemma4");
  const [prompt, setPrompt] = useState("Give this passage three catchy chapter titles.");
  const [out, setOut] = useState("");
  const task = useTask();
  return <>
    <Select label="Open-weight model" value={model} onChange={setModel} options={[
      ["gemma4", "Gemma 4"], ["glm5.3", "GLM 5.3"], ["deepseekv4.1-flash-1214", "DeepSeek V4.1 Flash"], ["qwen38-27b", "Qwen 3.8 27B"]]} />
    <Area label="Instruction" rows={2} value={prompt} onChange={setPrompt} />
    <Run task={task} disabled={!prompt.trim()} onClick={async () =>
      setOut((await api("/sarvam/token-factory/complete", { model, prompt: `${prompt}\n\n${page}` })).reply)}>Run model</Run>
    <Output text={out} onUse={setPage} />
  </>;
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
  return <>
    <Select label="Question type" value={type} onChange={(v) => { setType(v); setAns(null); }}
      options={[["noul", "Yes / No"], ["choice", "Choice"], ["score", "Score"]]} />
    <Area label="Question" rows={2} value={question} onChange={setQuestion} />
    {type !== "noul" && <Area label="Options, comma separated (for score: lowest first)" rows={2} value={options} onChange={setOptions} />}
    <Run task={task} disabled={!page.trim()} onClick={async () =>
      setAns(await api("/sarvam/prism", { state: page, question, type, options: type === "noul" ? [] : list }))}>Decide</Run>
    {bars.map(([label, p]) => (
      <div className="bar wide" key={label}>
        <span>{label}</span><div><i style={{ width: `${p * 100}%` }} /></div><b>{(p * 100).toFixed(1)}%</b>
      </div>
    ))}
  </>;
}

function Listen({ setPage, path, fields, button, children }) {
  const [file, setFile] = useState(null);
  const [res, setRes] = useState(null);
  const task = useTask();
  return <>
    {children}
    <AudioPicker file={file} onFile={setFile} />
    <Run task={task} disabled={!file} onClick={async () => setRes(await api(path, form({ file, ...fields })))}>{button}</Run>
    <Output text={res?.text} onUse={setPage} />
    {res?.degraded && <p className="note wide">Cleanup did not run ({res.degraded}); showing the raw transcript.</p>}
  </>;
}

function Saaras({ setPage }) {
  const [mode, setMode] = useState("translate");
  return <Listen setPage={setPage} path="/sarvam/saaras" fields={{ mode }} button="Transcribe">
    <Select label="Output" value={mode} onChange={setMode}
      options={[["translate", "Translate to English"], ["transcribe", "Transcribe"], ["codemix", "Code-mixed"], ["translit", "Roman script"]]} />
  </Listen>;
}

function Dictate({ setPage }) {
  const [language, setLanguage] = useState("auto");
  return <Listen setPage={setPage} path="/sarvam/dictate" fields={{ language }} button="Make clean notes">
    <Select label="Spoken language" value={language} onChange={setLanguage}
      options={[["auto", "Auto-detect"], ...LANGS.filter(([c]) => c !== "od-IN")]} />
  </Listen>;
}

function Bulbul({ page }) {
  const [language, setLanguage] = useState("en-IN");
  const [audio, setAudio] = useState("");
  const [spoken, setSpoken] = useState("");
  const task = useTask();
  return <>
    <Select label="Read it in (translated automatically)" value={language} onChange={setLanguage} options={VOICE_LANGS} />
    <Run task={task} disabled={!page.trim()} onClick={async () => {
      setAudio(""); setSpoken("");
      const text = (await inLanguage(page.slice(0, 1800), language)).slice(0, 2400);
      setSpoken(text);
      setAudio((await api("/sarvam/bulbul", { text, language, speaker: speakerFor(language) })).audio);
    }}>Read my page aloud</Run>
    <Player b64={audio} />
    <Output text={spoken} />
  </>;
}

function Translate({ page, setPage }) {
  const [source, setSource] = useState("en-IN");
  const [target, setTarget] = useState("hi-IN");
  const [out, setOut] = useState("");
  const a = useTask(), b = useTask(), c = useTask();
  const send = async (path) => (await api(path, { text: page, source, target }));
  return <>
    <Select label="From" value={source} onChange={setSource} />
    <Select label="To" value={target} onChange={setTarget} />
    <Run task={a} disabled={!page.trim()} onClick={async () => setOut((await send("/sarvam/translate")).text)}>Translate</Run>
    <Run task={b} disabled={!page.trim()} onClick={async () => setOut((await send("/sarvam/transliterate")).text)}>Transliterate (first 1,000 characters)</Run>
    <Run task={c} disabled={!page.trim()} onClick={async () => {
      const d = await send("/sarvam/detect");
      setOut(`Detected ${d.language} (script ${d.script})`);
      if (LANGS.some(([code]) => code === d.language)) setSource(d.language);
    }}>Detect language</Run>
    <Output text={out} onUse={setPage} />
  </>;
}

function DocumentAI({ setPage }) {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en-IN");
  const [status, setStatus] = useState("");
  const [out, setOut] = useState("");
  const task = useTask();
  return <>
    <Select label="Document language" value={language} onChange={setLanguage} />
    <label className="field wide"><span>PDF, image or Word file (up to 20 pages)</span>
      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.tiff,.docx" onChange={(e) => setFile(e.target.files[0])} /></label>
    <Run task={task} disabled={!file} onClick={async () => {
      setOut("");
      const { job_id } = await api("/sarvam/documents", form({ file, language }));
      const done = await poll(`/sarvam/documents/${job_id}`, setStatus, task.alive);
      if (!done.text) throw new Error(`Document job ${done.status}.`);
      setOut(done.text);
    }}>Parse with Sarvam Vision</Run>
    {task.busy && <p className="note wide">Status: {status || "uploading"}</p>}
    <Output text={out} onUse={setPage} />
    {out && <p className="note wide">To translate it, send it to your page and open Mayura / Translate.</p>}
  </>;
}

function VoiceAgent({ page }) {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en-IN");
  const [turns, setTurns] = useState([]);
  const [audio, setAudio] = useState("");
  const task = useTask();
  const hosted = import.meta.env.VITE_VOICE_AGENT_URL;
  return <>
    <p className="note wide">Talk to your book: Saaras hears you, 105B answers, Bulbul speaks.
      {hosted ? <> Or <a href={hosted} target="_blank" rel="noreferrer">open the hosted Voice Agent ↗</a></> : " This loop is not Sarvam's hosted Voice Agents product."}</p>
    <div className="chat wide">{turns.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}</div>
    <Select label="Reply language" value={language} onChange={setLanguage} options={VOICE_LANGS} />
    <AudioPicker file={file} onFile={setFile} />
    <Run task={task} disabled={!file} onClick={async () => {
      const { text } = await api("/sarvam/saaras", form({ file, mode: "transcribe" }));
      const next = [...turns, { role: "user", content: text }];
      const name = LANGS.find(([c]) => c === language)[1];
      const { reply } = await api("/sarvam/chat", {
        context: page,
        messages: [...next.slice(0, -1), { role: "user", content: `${text}\n(Reply in ${name}, in under 60 words, plain text.)` }],
      });
      setTurns([...next, { role: "assistant", content: reply }]);
      setFile(null);
      setAudio((await api("/sarvam/bulbul", { text: reply.slice(0, 2400), language, speaker: speakerFor(language) })).audio);
    }}>Send my question</Run>
    <Player b64={audio} />
  </>;
}

function ContentStudio({ page }) {
  const [file, setFile] = useState(null);
  const [source, setSource] = useState("en-IN");
  const [target, setTarget] = useState("hi-IN");
  const [status, setStatus] = useState("");
  const [url, setUrl] = useState("");
  const [sample, setSample] = useState(null);
  const [consent, setConsent] = useState(false);
  const [audio, setAudio] = useState("");
  const dub = useTask(), clone = useTask();
  return <>
    <h3 className="wide">Dubbing</h3>
    <Select label="From" value={source} onChange={setSource} />
    <Select label="To" value={target} onChange={setTarget} options={LANGS.map(([c, l]) => [c === "od-IN" ? "or-IN" : c, l])} />
    <label className="field wide"><span>Audio or video clip</span>
      <input type="file" accept="audio/*,video/*" onChange={(e) => setFile(e.target.files[0])} /></label>
    <Run task={dub} disabled={!file} onClick={async () => {
      setUrl("");
      const { job_id } = await api("/sarvam/dubbing", form({ file, source, target }));
      const done = await poll(`/sarvam/dubbing/${job_id}`, setStatus, dub.alive);
      if (!done.url) throw new Error(done.error || "Dubbing failed.");
      setUrl(done.url);
    }}>Dub it</Run>
    {dub.busy && <p className="note wide">Status: {status || "uploading"}. This can take a few minutes.</p>}
    {url && <p className="wide"><a href={url} target="_blank" rel="noreferrer">Download dubbed audio ↗</a></p>}
    <h3 className="wide">Instant voice cloning: read your page</h3>
    <AudioPicker file={sample} onFile={setSample} />
    <p className="note wide">Use a clip of 15 seconds or less.</p>
    <label className="wide row"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
      This is my voice, or I have permission to clone it.</label>
    <Run task={clone} disabled={!sample || !consent || !page.trim()} onClick={async () => {
      const language = target === "or-IN" ? "od-IN" : target;
      const text = (await inLanguage(page.slice(0, 700), language)).slice(0, 1000);
      setAudio((await api("/sarvam/clone", form({ file: sample, text, language, consent }))).audio);
    }}>Clone and read (in the “To” language)</Run>
    <Player b64={audio} />
  </>;
}

function Cowork({ page }) {
  const [goal, setGoal] = useState("Make a chapter summary, 10 flashcards and a 7-day revision plan.");
  const brief = `Task: ${goal}\n\nSource passage:\n${page}`;
  return <>
    <p className="note wide">Cowork runs inside Sarvam's own workspace, so this tab prepares your task to paste there. It does not call Cowork.
      {" "}<a href="https://docs.sarvam.ai/cowork/overview" target="_blank" rel="noreferrer">Cowork guide ↗</a></p>
    <Area label="Goal for the agent" rows={2} value={goal} onChange={setGoal} />
    <Output text={brief} />
  </>;
}

export const TOOLS = [
  ["105b", "Sarvam 105B", "Chat and reason", "🧠", "#ff5d8f", Sarvam105B],
  ["factory", "Token Factory", "Open-weight LLMs", "🏭", "#ff8a3d", TokenFactory],
  ["prism", "Sarvam Prism", "Decisions with odds", "🔮", "#b07cff", Prism],
  ["saaras", "Saaras", "Speech to text", "👂", "#22c7b8", Saaras],
  ["bulbul", "Bulbul", "Text to speech", "🐦", "#ffc53d", Bulbul],
  ["dictate", "Dictate", "Clean voice notes", "🎙️", "#4ea8ff", Dictate],
  ["translate", "Mayura / Translate", "Cross languages", "🌏", "#5fd068", Translate],
  ["docs", "Document AI", "Read documents", "📄", "#ff6b57", DocumentAI],
  ["agent", "Voice Agents", "Talk to your book", "📞", "#e86bf0", VoiceAgent],
  ["studio", "Content Studio", "Dub and clone", "🎬", "#7c8cff", ContentStudio],
  ["cowork", "Cowork", "Plan agent work", "🤝", "#c3e34a", Cowork],
];
