import { useId, useRef, useState } from "react";
import { Icon } from "./icons.jsx";

const OPTION_KEYS = ["A", "B", "C", "D", "E", "F"];
const RING = 2 * Math.PI * 26;

/** Which option a key press means. The physical key is the fallback for Indic keyboard layouts. */
function optionFromKey(e, count) {
  const typed = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : (/^Key([A-F])$/.exec(e.code) || [])[1];
  const idx = OPTION_KEYS.indexOf(typed);
  return idx >= 0 && idx < count ? idx : -1;
}

/**
 * Active-recall quiz. Remount (via key) to reset answers for a new story.
 * Right and wrong are shown only once every question is answered; until then a pick can be changed.
 * The letter keys work only while focus is inside a question, so they never clash with typing
 * or a screen reader's own shortcuts.
 */
export default function Quiz({ quiz = [] }) {
  const [picked, setPicked] = useState({}); // question index -> option index
  const cards = useRef([]);
  const scoreRef = useRef(null);
  const id = useId();
  if (!quiz.length) return null;

  const options = (i) => quiz[i].options || [];
  const isRight = (i) => options(i)[picked[i]] === quiz[i].answer;
  const answered = quiz.filter((_, i) => picked[i] !== undefined).length;
  const done = answered === quiz.length;
  const score = quiz.filter((_, i) => isRight(i)).length;
  const percent = Math.round((score / quiz.length) * 100);

  const pick = (i, idx) => !done && setPicked((now) => ({ ...now, [i]: idx }));
  const goTo = (node) => {
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: "center" });
  };
  const next = (i) => {
    if (done) return goTo(scoreRef.current);
    const order = quiz.map((_, n) => (i + 1 + n) % quiz.length);
    goTo(cards.current[order.find((n) => picked[n] === undefined)]);
  };
  const onKeyDown = (e, i) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === "Enter") {
      if (picked[i] === undefined) return; // an unanswered option: let the button take it
      e.preventDefault();
      next(i);
      return;
    }
    const idx = optionFromKey(e, options(i).length);
    if (idx < 0) return;
    e.preventDefault();
    pick(i, idx);
  };
  const retry = () => {
    setPicked({});
    goTo(cards.current[0]);
  };

  return (
    <div className="quiz-section">
      <div className="quiz-header">
        <div className="quiz-title">
          <Icon name="award" size={18} />
          <h3>Active-recall quiz</h3>
        </div>
        <span className="model-badge">{answered} / {quiz.length} answered</span>
      </div>

      <div className="quiz-progress-track" aria-hidden="true">
        <div className="quiz-progress-fill" style={{ width: `${(answered / quiz.length) * 100}%` }} />
      </div>
      <p className="note quiz-hint">
        Select a question, then press <kbd>A</kbd>–<kbd>D</kbd> to answer and <kbd>Enter</kbd> for the next one. Answers are marked at the end.
      </p>

      {quiz.map((q, i) => {
        const right = done && isRight(i);
        return (
          <div
            className={`quiz-card ${done ? (right ? "is-right" : "is-wrong") : ""}`}
            key={i}
            ref={(node) => { cards.current[i] = node; }}
            tabIndex={0}
            role="group"
            aria-labelledby={`${id}-q${i}`}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <div className="quiz-q" dir="auto">
              <span className="quiz-num">{i + 1}</span>
              <span id={`${id}-q${i}`}>{q.question}</span>
            </div>
            <div className="options">
              {options(i).map((o, idx) => {
                const mine = picked[i] === idx;
                const correct = done && o === q.answer;
                const wrong = done && mine && !correct;
                const verdict = correct ? (mine ? "Your answer, correct" : "Correct answer") : wrong ? "Your answer" : "";
                return (
                  <button
                    key={`${i}-${idx}-${o}`}
                    type="button"
                    dir="auto"
                    aria-pressed={mine}
                    aria-disabled={done}
                    onClick={() => pick(i, idx)}
                    className={`option-btn ${correct ? "right" : wrong ? "wrong" : mine ? "picked" : ""}`}
                  >
                    <span className="option-key">
                      {correct ? <Icon name="check" size={14} /> : wrong ? <Icon name="x" size={14} /> : OPTION_KEYS[idx] || idx + 1}
                    </span>
                    <span className="option-text">{o}</span>
                    {verdict && <span className="option-verdict">{verdict}</span>}
                  </button>
                );
              })}
            </div>
            {done && (
              <div className={`quiz-explain ${right ? "ok" : "bad"}`}>
                <Icon name={right ? "check" : "x"} size={15} />
                <span dir="auto">
                  <b>{right ? "Correct." : "Incorrect."}</b>
                  {right ? "" : ` The correct answer is ${q.answer}.`}
                  {q.explanation ? ` ${q.explanation}` : ""}
                </span>
              </div>
            )}
          </div>
        );
      })}

      <span className="sr-only" role="status">
        {done ? `Quiz complete. You scored ${score} out of ${quiz.length}.` : ""}
      </span>
      {done && (
        <div
          className={`score-banner ${score === quiz.length ? "perfect" : ""}`}
          ref={scoreRef}
          tabIndex={-1}
          role="group"
          aria-label="Quiz score"
        >
          <svg className="score-ring" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="26" />
            <circle
              className="score-ring-fill"
              cx="32"
              cy="32"
              r="26"
              style={{ strokeDasharray: RING, strokeDashoffset: RING * (1 - score / quiz.length), "--ring": RING }}
            />
            <text x="32" y="37">{percent}%</text>
          </svg>
          <div className="score-main">
            <div className="score-num">{score} of {quiz.length} correct</div>
            <div className="note">
              {score === quiz.length
                ? "Perfect recall — you nailed every question!"
                : score >= quiz.length / 2
                ? "Solid grasp! Review the notes above to sharpen the rest."
                : "Give the story another read and retry for a higher score."}
            </div>
            <div className="score-breakdown">
              {quiz.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={isRight(i) ? "chip ok" : "chip bad"}
                  style={{ "--stagger": i }}
                  aria-label={`Question ${i + 1}: ${isRight(i) ? "correct" : "incorrect"}. Go to it`}
                  onClick={() => goTo(cards.current[i])}
                >
                  <Icon name={isRight(i) ? "check" : "x"} size={13} />
                  <span>Q{i + 1}</span>
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="btn-secondary" onClick={retry}>
            <Icon name="refresh" size={14} />
            <span>Retry quiz</span>
          </button>
        </div>
      )}
    </div>
  );
}
