import { useMemo } from "react";
import { plainText } from "./api.js";
import { SlidingTabs, useStoredState } from "./ui.jsx";

const SIZES = [16, 18, 20, 22, 24];
// About 60, 64 and 68 letters a line. Not in `ch`: that is the width of "0", which is so wide in
// Playfair Display that 60ch holds over 80 letters.
const WIDTHS = [
  ["27em", "Narrow"],
  ["29em", "Medium"],
  ["31em", "Wide"],
];

/** Reading size and width, remembered on this device and shared by every story. */
export function useReaderPrefs() {
  const [size, setSize] = useStoredState("ink-n-lens-reader-size", 18, (v) => SIZES.includes(v));
  const [width, setWidth] = useStoredState("ink-n-lens-reader-width", "29em", (v) => WIDTHS.some(([id]) => id === v));
  return { size, setSize, width, setWidth };
}

export function ReaderControls({ reader }) {
  const at = SIZES.indexOf(reader.size);
  return (
    <div className="reader-controls" role="group" aria-label="Reading view">
      <button type="button" className="chip" disabled={at === 0} aria-label="Smaller text" onClick={() => reader.setSize(SIZES[at - 1])}>
        A−
      </button>
      <span className="reader-size" role="status" aria-label={`Text size ${reader.size} pixels`}>{reader.size}px</span>
      <button type="button" className="chip" disabled={at === SIZES.length - 1} aria-label="Larger text" onClick={() => reader.setSize(SIZES[at + 1])}>
        A+
      </button>
      {/* Phones are narrower than the narrowest width, so CSS hides this there. */}
      <SlidingTabs
        items={WIDTHS}
        value={reader.width}
        onChange={reader.setWidth}
        className="reader-width"
        tabClassName="subtab"
        ariaLabel="Reading width"
      />
    </div>
  );
}

// Line height depends on the script, so it is read from the text itself, not the chosen language.
const SCRIPTS = [
  ["deva", /[\u0900-\u097F]/g],
  ["beng", /[\u0980-\u09FF]/g],
  ["guru", /[\u0A00-\u0A7F]/g],
  ["gujr", /[\u0A80-\u0AFF]/g],
  ["orya", /[\u0B00-\u0B7F]/g],
  ["taml", /[\u0B80-\u0BFF]/g],
  ["telu", /[\u0C00-\u0C7F]/g],
  ["knda", /[\u0C80-\u0CFF]/g],
  ["mlym", /[\u0D00-\u0D7F]/g],
  ["olck", /[\u1C50-\u1C7F]/g],
  ["arab", /[\u0600-\u06FF\u0750-\u077F]/g],
  ["latn", /[A-Za-z]/g],
];

export function scriptOf(text) {
  const sample = String(text || "").slice(0, 600);
  let best = "latn";
  let most = 0;
  for (const [name, letters] of SCRIPTS) {
    const count = (sample.match(letters) || []).length;
    if (count > most) [best, most] = [name, count];
  }
  return best;
}

// Sarvam calls Odia "od-IN"; browsers know it as "or-IN".
export const htmlLang = (code) => String(code || "en-IN").replace(/^od-/, "or-");

export function StoryBody({ text, language, reader }) {
  const paragraphs = useMemo(
    () => plainText(text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
    [text]
  );
  const script = useMemo(() => scriptOf(text), [text]);
  const dropCap = /^[A-Za-z]/.test(paragraphs[0] || "");
  return (
    <div
      className={`story-body ${dropCap ? "has-latin-drop-cap" : ""}`}
      data-script={script}
      lang={htmlLang(language)}
      dir="auto"
      tabIndex={0}
      role="region"
      aria-label="Story text"
      style={{ "--read-size": `${reader.size}px`, "--read-width": reader.width }}
    >
      {paragraphs.map((p, idx) => <p key={idx}>{p}</p>)}
    </div>
  );
}
