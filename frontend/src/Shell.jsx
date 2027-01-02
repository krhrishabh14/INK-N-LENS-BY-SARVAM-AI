import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchWallet, IN_ANDROID_APP } from "./api.js";
import DeleteAccount from "./DeleteAccount.jsx";
import { BrandMark, Icon } from "./icons.jsx";
import { TOOL_CATEGORIES, TOOLS } from "./tools.jsx";
import { useFocusTrap } from "./ui.jsx";

export const SARVAM_PRODUCT_DETAILS = {
  "105b": {
    name: "Sarvam 105B",
    detail: "Sarvam's own LLM for chat, reasoning and tool calling, built for India.",
  },
  factory: {
    name: "Token Factory",
    detail: "Open-weight LLMs (GLM, Gemma, DeepSeek, Kimi, Qwen) on one OpenAI-compatible API.",
  },
  prism: {
    name: "Sarvam Prism",
    detail: "Decisions API: yes/no, choice and score answers with a probability for each option.",
  },
  saaras: {
    name: "Saaras",
    detail: "Speech-to-text and speech translation in Indian languages.",
  },
  bulbul: {
    name: "Bulbul",
    detail: "Natural text-to-speech in Indian languages.",
  },
  dictate: {
    name: "Dictate",
    detail: "Dictation: speech to clean text, live or from long recordings.",
  },
  translate: {
    name: "Mayura / Sarvam Translate",
    detail: "Translate, transliterate and detect Indian languages.",
  },
  docs: {
    name: "Document AI",
    detail: "Parse, extract and translate documents with Sarvam Vision.",
  },
  agent: {
    name: "Voice Agents",
    detail: "Build, deploy and monitor voice agents.",
  },
  studio: {
    name: "Content Studio",
    detail: "Dubbing and instant voice cloning.",
  },
  cowork: {
    name: "Cowork",
    detail: "Build and deploy AI agents for real work.",
  },
};

export const PanelIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="M9 4v16" />
  </svg>
);

// The Android app cannot sell plans, so there this page only shows the balance.
export const PLANS_LABEL = IN_ANDROID_APP ? "Credits" : "Upgrade plans";

const DRAWER = "(max-width: 960px)";

/** The left-hand list: home catalog first, then story desk and tools in collapsible groups. */
export function Sidebar({ open, active, onSelect, onClose }) {
  const [folded, setFolded] = useState({});
  const box = useRef(null);
  // On narrow screens the list is a drawer over the page; on wide ones it sits beside it.
  const [drawer, setDrawer] = useState(() => window.matchMedia(DRAWER).matches);
  useEffect(() => {
    const query = window.matchMedia(DRAWER);
    const update = () => setDrawer(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const modal = open && drawer;
  useFocusTrap(box, modal, '[aria-controls="sidebar"]');
  useEffect(() => {
    if (!modal) return undefined;
    const onKeyDown = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modal, onClose]);

  const item = (id, name, icon, color, title) => (
    <button
      key={id}
      type="button"
      className={active === id ? "side-item on" : "side-item"}
      aria-current={active === id ? "page" : undefined}
      style={color ? { "--c": color } : undefined}
      title={title}
      onClick={() => onSelect(id)}
    >
      <Icon name={icon} size={16} />
      <span>{name}</span>
    </button>
  );

  return (
    <aside
      id="sidebar"
      ref={box}
      className={open ? "sidebar open" : "sidebar"}
      aria-label="Tools"
      role={modal ? "dialog" : undefined}
      aria-modal={modal || undefined}
    >
      <div className="side-head">
        <BrandMark size={28} />
        <strong>Ink <em>n</em> Lens</strong>
        <button type="button" className="side-close" onClick={onClose} aria-label="Hide sidebar" title="Hide sidebar">
          <PanelIcon />
        </button>
      </div>
      <nav className="side-scroll">
        {item("home", "Home", "sparkles", null, "All Sarvam AI products overview")}
        {item("desk", "Story desk", "book", null, "Write, upload or search, then generate a story")}
        {item("plans", PLANS_LABEL, "award", null, IN_ANDROID_APP ? "Your daily credits" : "₹49, ₹99 and ₹199 a month")}
        {TOOL_CATEGORIES.filter(([cat]) => cat !== "all").map(([cat, label]) => (
          <div className="side-group" key={cat}>
            <button
              type="button"
              className="side-label"
              aria-expanded={!folded[cat]}
              onClick={() => setFolded((f) => ({ ...f, [cat]: !f[cat] }))}
            >
              <span>{label}</span>
              <span className="side-caret" aria-hidden="true">›</span>
            </button>
            {!folded[cat] && TOOLS.filter((t) => t[6] === cat).map(([id, name, blurb, icon, color]) =>
              item(id, name, icon, color, SARVAM_PRODUCT_DETAILS[id]?.detail || blurb))}
          </div>
        ))}
      </nav>
    </aside>
  );
}

/** Round button at the top right that opens account and display options. */
export function ProfileMenu({ user, onSignOut, theme, onToggleTheme, docsUrl, onPlans }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const avatar = useRef(null);
  const [deleting, setDeleting] = useState(false);
  const closeDelete = useCallback(() => setDeleting(false), []);
  const name = user?.name || "Guest";
  const contact = user?.email || user?.phone || "";
  const [credits, setCredits] = useState(null);

  useEffect(() => {
    if (!open || !user) return;
    let live = true;
    setCredits(null);
    fetchWallet().then((w) => live && setCredits(w.credits)).catch(() => {});
    return () => { live = false; };
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key !== "Escape" : wrap.current.contains(e.target)) return;
      setOpen(false);
      if (e.type === "keydown") avatar.current.focus();
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="profile" ref={wrap}>
      <button type="button" ref={avatar} className="avatar" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}>
        {Array.from(name.trim())[0]?.toUpperCase()}
      </button>
      {open && (
        <div className="profile-menu">
          <div className="profile-who">
            <strong>{name}</strong>
            {contact && <span>{contact}</span>}
            {credits !== null && <span>{credits} credits left today</span>}
          </div>
          <button type="button" onClick={onToggleTheme}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={15} />
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>
          <button type="button" onClick={() => { setOpen(false); onPlans(); }}>
            <Icon name="award" size={15} />
            <span>{PLANS_LABEL}</span>
          </button>
          <a href="/privacy.html">Privacy policy</a>
          <a href="/terms.html">Terms of service</a>
          {!IN_ANDROID_APP && <a href={docsUrl} target="_blank" rel="noreferrer">API docs ↗</a>}
          {user && <button type="button" onClick={onSignOut}>Sign out</button>}
          {user && (
            <button type="button" className="profile-out" onClick={() => { setOpen(false); setDeleting(true); }}>
              Delete account
            </button>
          )}
        </div>
      )}
      {/* In the page body: the top bar's blur would otherwise trap a fixed layer inside it. */}
      {deleting && user && createPortal(<DeleteAccount user={user} onClose={closeDelete} />, document.body)}
    </div>
  );
}
