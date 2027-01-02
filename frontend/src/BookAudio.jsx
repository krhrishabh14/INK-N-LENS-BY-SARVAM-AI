import { useEffect, useMemo, useRef, useState } from "react";
import { API_BASE, api, countWords, downloadText, loadStorage, saveStorage } from "./api.js";
import AudioPlayer from "./AudioPlayer.jsx";
import { Icon } from "./icons.jsx";
import Quiz from "./Quiz.jsx";
import { ReaderControls, StoryBody } from "./Reader.jsx";
import ReportButton from "./Report.jsx";
import {
  CopyButton,
  Mp3Button,
  defaultVoiceFor,
  ErrorAlert,
  getVoicesFor,
  hasVoiceSupport,
  INDIAN_LANG_GROUPS,
  RangeSlider,
  Run,
  Select,
  StepTracker,
  STORY_LENGTHS,
  STORY_MODES,
  isOptionOf,
  isStoryLanguage,
  useStoredState,
} from "./ui.jsx";

const BOOK_RECENT_KEY = "ink-n-lens-recent-books";

function uniqueRecentBooks(entries) {
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  return entries.filter((entry) => {
    if (!entry || typeof entry.title !== "string" || typeof entry.story !== "string") return false;
    const key = `${entry.title.trim().toLocaleLowerCase()}|${entry.language || ""}`.toLocaleLowerCase();
    if (!entry.title.trim() || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 5);
}

const BOOK_QUICK_PICKS = [
  { title: "The Alchemist", author: "Paulo Coelho" },
  { title: "Malgudi Days", author: "R. K. Narayan" },
  { title: "Atomic Habits", author: "James Clear" },
  { title: "Gitanjali", author: "Rabindranath Tagore" },
  { title: "1984", author: "George Orwell" },
  { title: "Wings of Fire", author: "A. P. J. Abdul Kalam" },
];

const BOOK_STYLES = STORY_MODES.filter(([id]) => id !== "story_only");

function useLatestTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controllerRef = useRef(null);

  useEffect(() => () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  const cancel = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(false);
  };
  const run = async (fn) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError("");
    try {
      return await fn(controller);
    } catch (err) {
      if (controllerRef.current === controller && !controller.signal.aborted) {
        setError(err?.message || "Something went wrong.");
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setBusy(false);
      }
    }
  };
  return { busy, error, setError, clearError: () => setError(""), run, cancel };
}

function validAudioUrl(value) {
  if (
    typeof value !== "string"
    || !value.trim()
    || ["undefined", "null"].includes(value.trim().toLowerCase())
  ) return "";
  try {
    const url = new URL(value.trim(), API_BASE);
    if (!["http:", "https:"].includes(url.protocol) || /(^|\/)undefined(?:\/|$)/i.test(url.pathname)) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function BookCover({ coverUrl, title }) {
  const [failed, setFailed] = useState(false);
  const initials = (title || "B")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  if (coverUrl && !failed) {
    return (
      <img
        className="book-cover-img"
        src={coverUrl}
        alt={`Cover of ${title}`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className="book-cover-fallback" aria-hidden="true">
      <span>{initials}</span>
    </div>
  );
}

export default function BookAudio({ reader, onSendToPage, notify, isGuest, onRequireAuth }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);
  const [chapterHint, setChapterHint] = useState("");

  const [language, setLanguage] = useStoredState("ink-n-lens-book-language", "en-IN", isStoryLanguage);
  const [length, setLength] = useStoredState("ink-n-lens-book-length", "medium", isOptionOf(STORY_LENGTHS));
  const [style, setStyle] = useStoredState("ink-n-lens-book-style", "cinematic", isOptionOf(BOOK_STYLES));
  const [speaker, setSpeaker] = useState(() => defaultVoiceFor(language));
  const [pace, setPace] = useState(1.0);
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);

  const [storyData, setStoryData] = useState(null);
  const [storyKey, setStoryKey] = useState(0);
  const [audioUrl, setAudioUrl] = useState("");
  const [step, setStep] = useState(-1);
  const [recentBooks, setRecentBooks] = useState(() => uniqueRecentBooks(loadStorage(BOOK_RECENT_KEY, [])));

  const searchTask = useLatestTask();
  const buildTask = useLatestTask();
  const narrateTask = useLatestTask();
  const searchController = useRef(null);
  const storyController = useRef(null);
  const narrationController = useRef(null);
  const selectedRef = useRef(selected);

  const cancelStoryAndNarration = () => {
    buildTask.cancel();
    narrateTask.cancel();
    storyController.current?.abort();
    narrationController.current?.abort();
    storyController.current = null;
    narrationController.current = null;
  };

  const selectBook = (book) => {
    const previous = selectedRef.current;
    selectedRef.current = book;
    setSelected(book);
    if (previous?.id !== book?.id || previous?.title !== book?.title) {
      cancelStoryAndNarration();
    }
  };

  useEffect(() => {
    setSpeaker(defaultVoiceFor(language));
  }, [language]);

  useEffect(() => {
    if (storyController.current || narrationController.current) {
      cancelStoryAndNarration();
      setStep(-1);
    }
  }, [query, language, length, style, speaker, pace, chapterHint]);

  const currentOptionsRef = useRef(null);
  currentOptionsRef.current = { query, language, length, style, speaker, pace, chapterHint };

  const storyWords = useMemo(() => countWords(storyData?.story || ""), [storyData?.story]);
  const listenMins = Math.max(1, Math.round(storyWords / 145));

  const saveRecent = (entry) => {
    setRecentBooks((prev) => {
      const next = uniqueRecentBooks([entry, ...prev]);
      saveStorage(BOOK_RECENT_KEY, next);
      return next;
    });
  };

  const runSearch = async (controller, rawQuery) => {
    const q = (rawQuery ?? query).trim();
    if (q.length < 2) {
      searchTask.setError("Enter at least 2 characters to search for a book.");
      return;
    }
    searchController.current = controller;
    setSearched(true);
    setResults([]);
    setNotice("");
    try {
      const data = await api(`/books/search?q=${encodeURIComponent(q)}&limit=6`, undefined, {
        signal: controller.signal,
      });
      if (searchController.current !== controller || controller.signal.aborted) return;
      if (!Array.isArray(data.results) || data.results.some((book) => !book || typeof book.title !== "string")) {
        throw new Error("Book search returned an invalid results list.");
      }
      setResults(data.results);
      if (data.notice) setNotice(data.notice);
      if (data.results.length === 1) {
        selectBook(data.results[0]);
      }
    } catch (err) {
      if (searchController.current === controller) throw err;
    } finally {
      if (searchController.current === controller) searchController.current = null;
    }
  };

  const narrateText = async (text, lang, spk, speed, controller) => {
    narrationController.current = controller;
    // The voice picker follows the dropdown, which may differ from the story's language.
    const voice = getVoicesFor(lang).some(([id]) => id === spk) ? spk : defaultVoiceFor(lang);
    try {
      const data = await api("/narrate", {
        text,
        language: lang,
        speaker: voice,
        pace: speed,
      }, {
        signal: controller.signal,
      });
      if (narrationController.current !== controller || controller.signal.aborted) return null;
      const fullUrl = validAudioUrl(data.audio_url);
      if (!fullUrl) {
        throw new Error("Narration response did not include a valid audio_url.");
      }
      setAudioUrl(fullUrl);
      return fullUrl;
    } catch (err) {
      if (narrationController.current !== controller || controller.signal.aborted) return null;
      throw err;
    } finally { if (narrationController.current === controller) narrationController.current = null; }
  };

  const generateAndListen = async (bookOverride = null, controller) => {
    const options = { query, language, length, style, speaker, pace, chapterHint };
    const targetBook = bookOverride || selected || (query.trim() ? { id: `title:${query.trim()}`, title: query.trim(), author: "" } : null);
    if (!targetBook?.title) return;
    if (isGuest && onRequireAuth?.()) return;

    narrationController.current?.abort();
    narrateTask.cancel();
    selectedRef.current = targetBook;
    setSelected(targetBook);
    storyController.current = controller;
    setAutoPlayAudio(true); // opening a recent story turns this off
    setAudioUrl("");
    narrateTask.clearError();
    setStep(0);

    try {
      // Stage 1: Generate the book audio story via Sarvam 105B (returns fast so user can start reading immediately)
      const data = await api("/books/story", {
        title: targetBook.title,
        author: targetBook.author || "",
        book_key: targetBook.id?.startsWith("/works/") ? targetBook.id : null,
        chapter_hint: chapterHint.trim(),
        language,
        length,
        style,
        speaker,
        pace,
        auto_narrate: false,
      }, {
        signal: controller.signal,
      });
      const latestOptions = currentOptionsRef.current;
      const optionsChanged = Object.keys(options).some((key) => latestOptions[key] !== options[key]);
      if (storyController.current !== controller || controller.signal.aborted) return;
      if (optionsChanged) {
        setStep(-1);
        return;
      }
      if (!data.result || typeof data.result !== "object" || typeof data.result.story !== "string" || !data.result.story.trim()) {
        throw new Error("Story response did not include a valid result and story.");
      }
      const result = data.result;
      const enriched = { ...result, cover_url: targetBook.cover_url || null };
      setStoryData(enriched);
      setStoryKey((k) => k + 1);

      saveRecent({
        id: Date.now(),
        title: enriched.title,
        author: enriched.author,
        cover_url: enriched.cover_url,
        language,
        length,
        style,
        chapter_title: enriched.chapter_title,
        tagline: enriched.tagline,
        story: enriched.story,
        key_takeaways: enriched.key_takeaways || [],
        quiz: enriched.quiz || [],
      });

      // Stage 2: Automatically synthesize narration with Bulbul v4 Pro when supported
      if (hasVoiceSupport(language) && enriched.story) {
        setStep(1);
        const audio = await narrateTask.run((narrationTaskController) =>
          narrateText(enriched.story, language, speaker, pace, narrationTaskController));
        if (storyController.current !== controller || controller.signal.aborted) return;
        if (audio) {
          setStep(2);
          notify?.("Audio story ready!");
        } // otherwise the tracker stays on the narration step and offers a retry
      } else {
        setStep(2);
        notify?.("Book story ready!");
      }
    } catch (err) {
      if (storyController.current !== controller || controller.signal.aborted) return;
      throw err;
    } finally {
      if (storyController.current === controller) storyController.current = null;
    }
  };

  const narrateAgain = () => {
    setAutoPlayAudio(true);
    setStep(1);
    narrateTask.run(async (controller) => {
      if (await narrateText(storyData.story, storyData.language || language, speaker, pace, controller)) setStep(2);
    });
  };

  const canGenerate = Boolean(selected?.title || query.trim());

  return (
    <div className="book-mode">
      <div className="section-head">
        <div className="section-title-group">
          <span className="badge-icon" style={{ "--c": "var(--accent)" }}>
            <Icon name="headphones" size={18} />
          </span>
          <div>
            <h2>Book Audio Story</h2>
            <p className="note">Search any book by name to turn it into a vivid narrated audio story.</p>
          </div>
        </div>
      </div>

      <form
        className="book-search-bar"
        onSubmit={(e) => {
          e.preventDefault();
          searchTask.run((controller) => runSearch(controller));
        }}
      >
        <div className="book-search-input-wrap">
          <Icon name="search" size={16} />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              const nextQuery = e.target.value;
              searchTask.cancel();
              searchController.current = null;
              if (selected && nextQuery.trim() !== selected.title) selectBook(null);
              setQuery(nextQuery);
              setResults([]);
              setSearched(false);
              setNotice("");
            }}
            placeholder="Search a book title or author (e.g. The Alchemist, Malgudi Days…)"
            aria-label="Search book title"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => {
                searchTask.cancel();
                searchController.current = null;
                setQuery("");
                setResults([]);
                setSearched(false);
                setNotice("");
                selectBook(null);
              }}
              aria-label="Clear search"
            >
              <Icon name="x" size={14} />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="btn-secondary book-search-btn"
          disabled={searchTask.busy || query.trim().length < 2}
          aria-label="Search"
          aria-busy={searchTask.busy}
        >
          {searchTask.busy ? <span className="spinner" aria-hidden="true" /> : <span>Search</span>}
        </button>
      </form>

      <ErrorAlert message={searchTask.error} onDismiss={searchTask.clearError} />

      <div className="sample-bar">
        <span className="sample-label">Popular</span>
        {BOOK_QUICK_PICKS.map((b) => (
          <button
            key={b.title}
            type="button"
            className={`chip-prompt ${selected?.title === b.title ? "is-current" : ""}`}
            onClick={() => {
              searchTask.cancel();
              searchController.current = null;
              setQuery(b.title);
              selectBook({ id: `pick:${b.title}`, ...b });
              notify?.(`Selected "${b.title}"`);
            }}
          >
            {b.title}
          </button>
        ))}
      </div>

      {notice && (
        <div className="note-box">
          <Icon name="alert" size={15} />
          <span>{notice}</span>
        </div>
      )}

      {searchTask.busy && (
        <div className="book-results-grid" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div key={i} className="book-result-card skeleton">
              <div className="shimmer-cover" />
              <div className="book-result-meta">
                <div className="shimmer mid" />
                <div className="shimmer short" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!searchTask.busy && results.length > 0 && (
        <div className="book-results-grid" role="group" aria-label="Book search results">
          {results.map((book, idx) => {
            const isSel = selected?.id === book.id;
            return (
              <button
                key={book.id}
                type="button"
                className={`book-result-card ${isSel ? "selected" : ""}`}
                style={{ "--stagger": idx }}
                onClick={() => selectBook(book)}
              >
                <BookCover coverUrl={book.cover_url} title={book.title} />
                <div className="book-result-meta">
                  <span className="book-result-title">{book.title}</span>
                  <span className="book-result-author">
                    {book.author}{book.year ? ` · ${book.year}` : ""}
                  </span>
                  {book.snippet && <span className="book-result-snippet">{book.snippet}</span>}
                </div>
                {isSel && (
                  <span className="book-selected-mark" aria-hidden="true">
                    <Icon name="check" size={14} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {!searchTask.busy && searched && results.length === 0 && !notice && query.trim() && (
        <div className="note-box">
          <Icon name="book" size={15} />
          <span>No catalog matches for "{query.trim()}" — click below to craft an audio story directly from that title.</span>
        </div>
      )}

      {selected && (
        <div className="selected-book-banner">
          <BookCover coverUrl={selected.cover_url} title={selected.title} />
          <div className="selected-book-info">
            <span className="sample-label">Ready to narrate</span>
            <strong>{selected.title}</strong>
            {selected.author && <span className="note">{selected.author}{selected.year ? ` · ${selected.year}` : ""}</span>}
          </div>
          <button type="button" className="file-chip-clear" onClick={() => selectBook(null)} aria-label="Clear selected book">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      <div className="controls-stack">
        <div className="controls-row equal">
          <Select label="Language (23 Indian languages)" value={language} onChange={setLanguage} groups={INDIAN_LANG_GROUPS} />
          <Select label="Story length" value={length} onChange={setLength} options={STORY_LENGTHS} />
        </div>
        <div className="controls-row equal">
          <Select label="Storytelling style" value={style} onChange={setStyle} options={BOOK_STYLES} />
          {hasVoiceSupport(language) ? (
            <Select label="Narrator voice" value={speaker} onChange={setSpeaker} options={getVoicesFor(language)} />
          ) : (
            <div className="note-box" style={{ alignSelf: "end" }}>
              <Icon name="volume" size={15} />
              <span>Text story available (voice narration covers 11 languages).</span>
            </div>
          )}
        </div>
        <div className="controls-row equal">
          <RangeSlider label="Narration pace" value={pace} onChange={setPace} min={0.75} max={1.5} step={0.05} />
          <label className="field">
            <span>Optional focus / chapter</span>
            <input
              type="text"
              value={chapterHint}
              onChange={(e) => setChapterHint(e.target.value)}
              placeholder="e.g. Chapter 1, ending, core idea…"
            />
          </label>
        </div>
      </div>

      <Run
        task={buildTask}
        icon="headphones"
        busyLabel={step === 1 ? "Recording audio…" : "Crafting book story…"}
        disabled={!canGenerate}
        onClick={(controller) => generateAndListen(null, controller)}
      >
        {hasVoiceSupport(language)
          ? `Listen to "${(selected?.title || query.trim() || "book").slice(0, 28)}"`
          : `Read "${(selected?.title || query.trim() || "book").slice(0, 28)}" as a story`}
      </Run>

      <StepTracker
        steps={
          hasVoiceSupport(language)
            ? ["Craft audio story (Sarvam 105B)", "Narrate (Bulbul v4 Pro)"]
            : ["Craft story (Sarvam 105B)"]
        }
        current={step}
        task={{ busy: buildTask.busy || narrateTask.busy, error: step === 1 ? narrateTask.error : buildTask.error }}
        onRetry={step === 1 ? narrateAgain : () => buildTask.run((controller) => generateAndListen(null, controller))}
      />

      {recentBooks.length > 0 && !buildTask.busy && (
        <div className="recent-bar">
          <span className="sample-label">Recent</span>
          {recentBooks.map((item, index) => (
            <button
              key={`${item.id ?? "recent"}-${item.language ?? ""}-${index}`}
              type="button"
              className={`chip-prompt ${storyData?.title === item.title && storyData?.story === item.story ? "is-current" : ""}`}
              onClick={() => {
                cancelStoryAndNarration();
                setStep(-1);
                setStoryData(item);
                setStoryKey((k) => k + 1);
                setAudioUrl("");
                setLanguage(item.language || "en-IN");
                setStep(-1);
                setAutoPlayAudio(false);
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}

      {buildTask.busy && step === 0 && (
        <div className="story-loading" aria-live="polite">
          <span className="story-loading-label">
            Crafting a full-length audio story with Sarvam 105B…
          </span>
          <div className="shimmer" />
          <div className="shimmer mid" />
          <div className="shimmer" />
          <div className="shimmer short" />
        </div>
      )}

      {storyData && !(buildTask.busy && step === 0) && (
        <div className="story-card book-story-card" key={storyKey}>
          <div className="book-story-head">
            <BookCover coverUrl={storyData.cover_url} title={storyData.title} />
            <div className="book-story-titles">
              <div className="story-meta-row">
                <span className="model-badge">{storyWords} words</span>
                <span className="model-badge">~{listenMins} min listen</span>
                <span className="model-badge">{storyData.language || language}</span>
              </div>
              <h3>{storyData.chapter_title || storyData.title}</h3>
              <p className="note">
                {storyData.title}{storyData.author ? ` · ${storyData.author}` : ""}
              </p>
              {storyData.tagline && <p className="book-tagline">{storyData.tagline}</p>}
            </div>
          </div>

          <ErrorAlert message={narrateTask.error} onDismiss={narrateTask.clearError} />
          {buildTask.busy && step === 1 && !audioUrl && (
            <div className="note-box" role="status" aria-live="polite">
              <span className="dots" aria-hidden="true"><i /><i /><i /></span>
              <span>Preparing narration…</span>
            </div>
          )}
          {audioUrl && (
            <AudioPlayer src={audioUrl} autoPlay={autoPlayAudio} title={storyData.chapter_title || storyData.title}>
              <Mp3Button
                key={audioUrl}
                src={audioUrl}
                filename={`${(storyData.title || "book").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-audio-story.mp3`}
              />
            </AudioPlayer>
          )}

          <div className="action-strip">
            <button type="button" className="chip" onClick={() => onSendToPage(storyData.story)}>
              <Icon name="arrowUp" size={14} />
              <span>Send to my page</span>
            </button>
            <CopyButton text={storyData.story} notify={notify} />
            <button
              type="button"
              className="chip"
              onClick={() => {
                downloadText(
                  `${storyData.chapter_title || storyData.title}\n${storyData.author || ""}\n\n${storyData.story}`,
                  `${(storyData.title || "book").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-story.txt`
                );
                notify?.("Saved story script");
              }}
            >
              <Icon name="download" size={14} />
              <span>Save .txt</span>
            </button>
            {hasVoiceSupport(storyData.language || language) && !audioUrl && (
              <button
                type="button"
                className="chip"
                disabled={narrateTask.busy || buildTask.busy}
                onClick={narrateAgain}
              >
                <Icon name="volume" size={14} />
                <span>{narrateTask.busy ? "Narrating…" : "Play audio (Bulbul)"}</span>
              </button>
            )}
            {!isGuest && <ReportButton key={storyKey} kind="book story" text={storyData.story} />}
          </div>

          <ReaderControls reader={reader} />
          <StoryBody text={storyData.story} language={storyData.language || language} reader={reader} />

          <Quiz key={storyKey} quiz={storyData.quiz} />

          {storyData.key_takeaways?.length > 0 && (
            <div className="takeaways-card">
              <h4>Key Takeaways</h4>
              <ul>
                {storyData.key_takeaways.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
