import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatTime, loadStorage, saveStorage } from "./api.js";
import { Icon } from "./icons.jsx";

const RATE_STORAGE_KEY = "ink-n-lens-audio-rate";
const RATES = [0.75, 1, 1.25, 1.5];
/** App renders this empty element; the mini bar of the current player is placed in it. */
export const MINI_PLAYER_SLOT = "mini-player-slot";

const MESSAGES = {
  loading: "Loading audio…",
  buffering: "Buffering audio…",
  finished: "Playback finished.",
  blocked: "Your browser blocked autoplay. Press Play.",
  "decode-error": "This audio could not be decoded.",
  "media-error": "Audio could not be loaded. Check your connection and retry.",
  "playback-error": "Audio could not start.",
};
const isFailure = (state) => state.endsWith("-error");

// Only one player sounds at a time, and only that one may show the mini bar.
let current = null;
function makeCurrent(next) {
  if (current && current.audio !== next.audio) {
    current.audio.pause();
    current.release();
  }
  current = next;
}
export const pauseAudio = () => current?.audio.pause();

const savedRate = () => {
  const rate = loadStorage(RATE_STORAGE_KEY, 1);
  return RATES.includes(rate) ? rate : 1;
};

function Scrubber({ time, duration, buffered, onSeek, label }) {
  const percent = (value) => (duration ? `${Math.min(100, (value / duration) * 100)}%` : "0%");
  return (
    <input
      type="range"
      className="scrubber"
      min={0}
      max={duration || 1}
      step="any"
      value={duration ? Math.min(time, duration) : 0}
      disabled={!duration}
      aria-label={label}
      aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
      style={{ "--played": percent(time), "--buffered": percent(buffered) }}
      onChange={(e) => onSeek(Number(e.target.value))}
      onKeyDown={(e) => {
        const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
        if (!step) return;
        e.preventDefault(); // step="any" would otherwise jump by a fraction of a second
        onSeek(time + step);
      }}
    />
  );
}

/**
 * The one audio player of the app: scrubbing, speed, buffering and error states, and
 * (unless mini={false}) a small bar that stays on screen once the player is scrolled away.
 */
export default function AudioPlayer({ src, title, autoPlay = false, mini = true, children }) {
  const rootRef = useRef(null);
  const audioRef = useRef(null);
  const resumeAt = useRef(0);
  const [state, setState] = useState("loading");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [rate, setRate] = useState(savedRate);
  const [inView, setInView] = useState(true);
  const [isCurrent, setIsCurrent] = useState(false);

  const play = () => {
    audioRef.current?.play()?.catch((err) => {
      if (err?.name === "AbortError") return; // paused or replaced before it began
      if (err?.name === "NotAllowedError") setState("blocked");
      else setState((s) => (isFailure(s) ? s : "playback-error"));
    });
  };

  useEffect(() => {
    resumeAt.current = 0;
    setState("loading");
    setTime(0);
    setDuration(0);
    setBuffered(0);
    if (autoPlay) play();
  }, [src, autoPlay]);

  useEffect(() => {
    const audio = audioRef.current;
    audio.defaultPlaybackRate = rate; // survives audio.load()
    audio.playbackRate = rate;
  }, [rate, src]);

  useEffect(() => () => {
    if (current?.root === rootRef.current) current = null;
  }, []);

  useEffect(() => {
    if (!mini || typeof IntersectionObserver === "undefined") return undefined;
    // The top bar and the phone's bottom dock cover these strips.
    const seen = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "-64px 0px -72px 0px" });
    seen.observe(rootRef.current);
    return () => seen.disconnect();
  }, [mini]);

  const toggle = () => {
    if (isFailure(state)) retry();
    else if (playing) audioRef.current.pause();
    else play();
  };
  const seek = (next) => {
    const target = Math.max(0, Math.min(duration, next));
    audioRef.current.currentTime = target;
    setTime(target);
  };
  const retry = () => {
    resumeAt.current = time;
    setState("loading");
    audioRef.current.load();
    play();
  };
  const closeMini = () => {
    audioRef.current.pause();
    setIsCurrent(false);
  };

  const busy = state === "loading" || state === "buffering";
  const clock = `${formatTime(time)} / ${duration ? formatTime(duration) : "--:--"}`;
  const playButton = (
    <button
      type="button"
      className="play-btn"
      onClick={toggle}
      aria-label={`${isFailure(state) ? "Retry" : playing ? "Pause" : "Play"} ${title}`}
    >
      {busy && playing ? <span className="spinner" aria-hidden="true" /> : <Icon name={isFailure(state) ? "refresh" : playing ? "pause" : "play"} size={18} />}
    </button>
  );
  const slot = mini && isCurrent && !inView ? document.getElementById(MINI_PLAYER_SLOT) : null;

  return (
    <div className="player-card wide" ref={rootRef} role="group" aria-label={title}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const length = e.currentTarget.duration;
          setDuration(Number.isFinite(length) ? length : 0);
          if (resumeAt.current) e.currentTarget.currentTime = resumeAt.current;
          resumeAt.current = 0;
          setState((s) => (s === "blocked" ? s : "ready"));
        }}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onProgress={(e) => {
          const ranges = e.currentTarget.buffered;
          if (ranges.length) setBuffered(ranges.end(ranges.length - 1));
        }}
        onTimeUpdate={(e) => !resumeAt.current && setTime(e.currentTarget.currentTime)}
        onPlay={(e) => {
          makeCurrent({ audio: e.currentTarget, root: rootRef.current, release: () => setIsCurrent(false) });
          setIsCurrent(true);
          setPlaying(true);
        }}
        onPlaying={() => setState("ready")}
        onWaiting={() => setState("buffering")}
        onCanPlay={() => setState((s) => (s === "buffering" ? "ready" : s))}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setState("finished");
        }}
        onError={(e) => {
          setPlaying(false);
          setState(e.currentTarget.error?.code === 3 ? "decode-error" : "media-error");
        }}
      />
      <div className="player-main">
        {playButton}
        <Scrubber time={time} duration={duration} buffered={buffered} onSeek={seek} label={`Seek in ${title}`} />
        <span className="player-clock">{clock}</span>
      </div>
      <div className="player-extras">
        <label className="player-rate">
          <span>Speed</span>
          <select
            value={rate}
            aria-label="Playback speed"
            onChange={(e) => {
              const next = Number(e.target.value);
              setRate(next);
              saveStorage(RATE_STORAGE_KEY, next);
            }}
          >
            {RATES.map((r) => <option key={r} value={r}>{r}x</option>)}
          </select>
        </label>
        {children}
        <span className={isFailure(state) ? "note player-failed" : "note"} role="status">{MESSAGES[state] || ""}</span>
        {isFailure(state) && (
          <button type="button" className="chip" onClick={retry}>
            <Icon name="refresh" size={14} />
            <span>Retry audio</span>
          </button>
        )}
      </div>
      {slot && createPortal(
        <div className="mini-player" role="region" aria-label="Now playing">
          {playButton}
          <div className="mini-player-body">
            <div className="mini-player-head">
              <span className="mini-player-title">{title}</span>
              <span className="player-clock">{clock}</span>
            </div>
            <Scrubber time={time} duration={duration} buffered={buffered} onSeek={seek} label="Seek" />
          </div>
          {/* Nothing to scroll to while another view is open. */}
          {rootRef.current?.getClientRects().length > 0 && getComputedStyle(rootRef.current).visibility !== "hidden" && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Back to the player"
              title="Back to the player"
              onClick={() => rootRef.current.scrollIntoView({ block: "center" })}
            >
              <Icon name="arrowUp" size={16} />
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="Stop and close" title="Stop and close" onClick={closeMini}>
            <Icon name="x" size={16} />
          </button>
        </div>,
        slot
      )}
    </div>
  );
}
