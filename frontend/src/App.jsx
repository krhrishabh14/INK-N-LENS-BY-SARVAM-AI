import { useEffect, useState } from "react";
import { api, form } from "./api.js";
import { TOOLS } from "./tools.jsx";
import { LANGS, Run, Select, useTask } from "./ui.jsx";

const SAMPLE = "Lost City of Time: A rogue archaeologist discovers a forgotten map to a city that exists outside time. But to unlock its secrets and locate the treasure buried within, they must face a brutal international syndicate and an ancient curse.";

function Story({ page, setPage }) {
  const [language, setLanguage] = useState("en-IN");
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [picked, setPicked] = useState({});
  const task = useTask();
  const quiz = result?.quiz || [];
  const score = quiz.filter((q, i) => picked[i] === q.answer).length;

  return (
    <section className="page sheet">
      <h2>Your page</h2>
      <p className="note">Every tool below reads from this box, and can send its results back to it.</p>
      <textarea rows={6} value={page} onChange={(e) => setPage(e.target.value)} aria-label="Your page" />
      <div className="row">
        <input type="file" accept=".pdf,.txt,.md" aria-label="Upload a file for the story" onChange={(e) => setFile(e.target.files[0] || null)} />
        <Select label="Story language" value={language} onChange={setLanguage} options={LANGS.slice(0, 6)} />
      </div>
      <Run task={task} disabled={!page.trim() && !file} onClick={async () => {
        const data = await api("/process", form({ ...(file ? { file } : { text: page }), language, mode: "story_and_quiz" }));
        setResult(data.result); setPicked({});
      }}>Reimagine as story + quiz →</Run>

      {result && <div className="story">
        <p>{result.story}</p>
        <button className="chip" onClick={() => setPage(result.story)}>Send story to my page</button>
        {quiz.map((q, i) => (
          <div className="quiz" key={i}>
            <b>{i + 1}. {q.question}</b>
            <div className="options">
              {(q.options || []).map((o) => (
                <button key={o} disabled={picked[i] !== undefined} onClick={() => setPicked({ ...picked, [i]: o })}
                  className={picked[i] === undefined ? "" : o === q.answer ? "right" : picked[i] === o ? "wrong" : ""}>{o}</button>
              ))}
            </div>
            {picked[i] !== undefined && <p className="note">{q.explanation}</p>}
          </div>
        ))}
        {quiz.length > 0 && <p><b>Score: {score} / {quiz.length}</b></p>}
      </div>}
    </section>
  );
}

const WORDS = [["English", "en"], ["हिन्दी", "hi"], ["বাংলা", "bn"], ["தமிழ்", "ta"], ["తెలుగు", "te"], ["मराठी", "mr"]];

function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2200);
    return () => clearInterval(t);
  }, []);
  return <span className="word" key={i} lang={WORDS[i][1]}>{WORDS[i][0]}</span>;
}

export default function App() {
  const [page, setPage] = useState(SAMPLE);
  const [active, setActive] = useState("105b");
  const accent = TOOLS.find(([id]) => id === active)[4];

  return (
    <main style={{ "--accent": accent }}>
      <header>
        <div className="brand">
          <span className="lens" aria-hidden="true" />
          <h1>Ink <em>n</em> Lens</h1>
        </div>
        <p className="tagline">Read any story in <RotatingWord /></p>
        <svg className="stroke" viewBox="0 0 600 24" preserveAspectRatio="none" aria-hidden="true">
          <path key={active} pathLength="1" d="M4 15 C 90 2, 170 24, 270 12 S 460 4, 596 14" />
        </svg>
      </header>

      <div className="layout">
        <Story page={page} setPage={setPage} />
        <div className="desk">
          <nav aria-label="Sarvam tools">
            {TOOLS.map(([id, name, , , color]) => (
              <button key={id} className={active === id ? "tile on" : "tile"} aria-pressed={active === id}
                style={{ "--c": color }} onClick={() => setActive(id)}>
                <i />{name}
              </button>
            ))}
          </nav>
          {/* All panels stay mounted so results survive switching tabs. */}
          {TOOLS.map(([id, name, blurb, , color, Tool]) => (
            <section key={id} className="panel sheet" hidden={active !== id} style={{ "--c": color }}>
              <h2>{name}</h2>
              <p className="note">{blurb}</p>
              <div className="grid"><Tool page={page} setPage={setPage} /></div>
            </section>
          ))}
        </div>
      </div>
      <footer>Made with Sarvam AI</footer>
    </main>
  );
}
