import React, { useRef, useState } from "react";
import { IN_ANDROID_APP } from "../api.js";
import { HIGHLIGHTS, SARVAM_TOOLS } from "../data/sarvamTools";
import { BrandMark } from "../icons.jsx";
import { useCursorSpotlight } from "../hooks/useCursorSpotlight";
import "../styles/landingPage.css";

const APK_URL =
  "https://github.com/krhrishabh14/INK-N-LENS/releases/latest/download/ink-n-lens.apk";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Ingest PDFs, chapters, or notes",
    body: "Start from a manuscript, paste raw study text, or upload a document without losing context.",
  },
  {
    step: "02",
    title: "Translate & structure across 23 languages",
    body: "Move across 23 Indian languages, Indic scripts, reasoning models, and extraction tools inside one workspace.",
  },
  {
    step: "03",
    title: "Listen, quiz, and ship",
    body: "Narrate with Bulbul (11 voice-enabled languages), test retention with active-recall quizzes, or delegate structured tasks.",
  },
];

const INDIAN_LANGUAGES_23 = [
  {
    name: "Assamese",
    code: "as",
    voice: false,
    sample:
      "প্ৰতি বাৰিষাতে উপকূলৰ পুৰণি পুথিভঁৰালটোৱে খিৰিকী খুলি দিয়ে আৰু সাধাৰণ টোকাবোৰক গল্পলৈ সলায়।",
  },
  {
    name: "Bengali",
    code: "bn",
    voice: true,
    sample:
      "প্রতি বর্ষায় উপকূলের পুরনো পাঠাগার সমুদ্রের হাওয়ায় জানালা খুলে দেয় এবং সাধারণ নোটকে গল্পে রূপান্তর করে।",
  },
  {
    name: "Bodo",
    code: "brx",
    voice: false,
    sample:
      "अखाफोरनि समाव दैमा सेरनि गोलाव बायदि बिजाब बाख्रिया उइदुफोरखौ खेवनानै लिरनायफोरखौ बाथ्रायाव सोलायो।",
  },
  {
    name: "Dogri",
    code: "doi",
    voice: false,
    sample:
      "हर बरसात च कंडै आह्‌ला पुराना पुस्तकालय हवा लेई खिड़कियां खोली दिंदा ऐ ते नोटें गी कहानियें च बदली दिंदा ऐ।",
  },
  {
    name: "English (India)",
    code: "en-IN",
    voice: true,
    sample:
      "Every monsoon, the old library on the coast opens its windows to the sea breeze and turns raw notes into guided chapters.",
  },
  {
    name: "Gujarati",
    code: "gu",
    voice: true,
    sample:
      "દર ચોમાસામાં દરિયાકાંઠાનું જૂનું પુસ્તકાલય પવન માટે બારીઓ ખોલે છે અને કાચી નોંધોને વાર્તાઓમાં ફેરવે છે.",
  },
  {
    name: "Hindi",
    code: "hi-IN",
    voice: true,
    sample:
      "हर मानसून में तट के किनारे का पुराना पुस्तकालय समुद्री हवा के लिए खिड़कियाँ खोल देता है और नोट्स को कहानियों में बदलता है।",
  },
  {
    name: "Kannada",
    code: "kn-IN",
    voice: true,
    sample:
      "ಪ್ರತಿ ಮುಂಗಾರಿನಲ್ಲಿ ಕರಾವಳಿಯ ಹಳೆಯ ಗ್ರಂಥಾಲಯವು ಕಿಟಕಿಗಳನ್ನು ತೆರೆದು ಟಿಪ್ಪಣಿಗಳನ್ನು ಕಥೆಗಳಾಗಿ ಬದಲಾಯಿಸುತ್ತದೆ.",
  },
  {
    name: "Kashmiri",
    code: "ks",
    voice: false,
    sample:
      "ہر برساتس منز چھِ سمندٕر بٔٹھِچ پُرٲنؠ لائبریری دَرِ کھۄلان تہٕ نوٹ چھِ دٔسؠن منز بدلاوان۔",
  },
  {
    name: "Konkani",
    code: "kok",
    voice: false,
    sample:
      "दर पावसाळ्यांत दर्यादेगेचें पोरणें वाचनालय वाऱ्याक जनेलां उगडटा आनी टिपणां काणयांनी बदलता.",
  },
  {
    name: "Maithili",
    code: "mai",
    voice: false,
    sample:
      "प्रत्येक बरखा मे तट केर पुरान पुस्तकालय हवा लेल खिड़की खोलि दैत अछि आ नोट्स केँ कथा मे बदलि दैत अछि।",
  },
  {
    name: "Malayalam",
    code: "ml-IN",
    voice: true,
    sample:
      "ഓരോ മൺസൂണിലും തീരത്തെ പഴയ ലൈബ്രറി കാറ്റിനായി ജനലുകൾ തുറന്ന് കുറിപ്പുകളെ അധ്യായങ്ങളാക്കി മാറ്റുന്നു.",
  },
  {
    name: "Manipuri (Meitei)",
    code: "mni",
    voice: false,
    sample:
      "ꯅꯣꯡꯊꯛ ꯈꯨꯗꯤꯡꯒꯤ ꯇꯣꯔꯕꯥꯟꯒꯤ ꯑꯔꯤꯕꯥ ꯂꯥꯏꯕ꯭ꯔꯦꯔꯤꯅꯥ ꯅꯨꯡꯁꯤꯠꯇꯥ ꯐꯤꯗꯨꯞ ꯍꯥꯡꯗꯣꯛꯇꯨꯅꯥ ꯏꯔꯝꯕꯁꯤꯡ ꯋꯥꯔꯤ ꯑꯣꯏꯍꯜꯂꯤ।",
  },
  {
    name: "Marathi",
    code: "mr-IN",
    voice: true,
    sample:
      "प्रत्येक पावसाळ्यात किनाऱ्यावरील जुने ग्रंथालय वाऱ्यासाठी खिडक्या उघडते आणि नोंदींचे अध्याय बनवते.",
  },
  {
    name: "Nepali",
    code: "ne",
    voice: false,
    sample:
      "हरेक मनसुनमा किनारको पुरानो पुस्तकालयले हावाका लागि झ्याल खोल्छ र टिपोटहरूलाई कथामा बदल्छ।",
  },
  {
    name: "Odia",
    code: "od-IN",
    voice: true,
    sample:
      "ପ୍ରତି ବର୍ଷାରେ ଉପକୂଳର ପୁରୁଣା ପାଠାଗାର ପବନ ପାଇଁ ଝରକା ଖୋଲିଦିଏ ଏବଂ ନୋଟ୍‌ଗୁଡ଼ିକୁ ଗଳ୍ପରେ ବଦଳାଇଦିଏ।",
  },
  {
    name: "Punjabi",
    code: "pa-IN",
    voice: true,
    sample:
      "ਹਰ ਮੌਨਸੂਨ ਵਿੱਚ ਕੰਢੇ ਦੀ ਪੁਰਾਣੀ ਲਾਇਬ੍ਰੇਰੀ ਹਵਾ ਲਈ ਖਿੜਕੀਆਂ ਖੋਲ੍ਹਦੀ ਹੈ ਅਤੇ ਨੋਟਸ ਨੂੰ ਕਹਾਣੀਆਂ ਵਿੱਚ ਬਦਲਦੀ ਹੈ।",
  },
  {
    name: "Sanskrit",
    code: "sa",
    voice: false,
    sample:
      "प्रतिवर्षा तटे स्थितं पुरातनं पुस्तकालयं वातायनानि उद्घाट्य टिप्पण्यानि कथासु परिवर्तयति।",
  },
  {
    name: "Santali",
    code: "sat",
    voice: false,
    sample:
      "ᱡᱟᱦᱟᱱ ᱡᱟᱹᱯᱩᱫ ᱨᱮ ᱫᱚᱨᱭᱟ ᱟᱲᱮ ᱨᱮᱱᱟᱜ ᱢᱟᱨᱮ ᱯᱩᱛᱷᱤ ᱚᱲᱟᱜ ᱫᱚ ᱦᱚᱭ ᱞᱟᱹᱜᱤᱫ ᱡᱷᱚᱨᱠᱟ ᱡᱷᱤᱡ ᱠᱟᱛᱮ ᱱᱚᱴ ᱠᱚ ᱠᱟᱹᱦᱱᱤ ᱨᱮ ᱵᱚᱫᱚᱞᱟ᱾",
  },
  {
    name: "Sindhi",
    code: "sd",
    voice: false,
    sample:
      "هر برسات ۾ ڪناري واري پراڻي لائبريري هوا لاءِ دريون کولي ٿي ۽ نوٽن کي ڪهاڻين ۾ بدلائي ٿي.",
  },
  {
    name: "Tamil",
    code: "ta-IN",
    voice: true,
    sample:
      "ஒவ்வொரு மழைக்காலத்திலும் கடற்கரை நூலகம் காற்றுக்கு ஜன்னல்களைத் திறந்து குறிப்புகளை வழிகாட்டப்பட்ட அத்தியாயங்களாக மாற்றுகிறது.",
  },
  {
    name: "Telugu",
    code: "te-IN",
    voice: true,
    sample:
      "ప్రతి వర్షాకాలంలో తీరంలోని పాత గ్రంథాలయం గాలి కోసం కిటికీలు తెరిచి నోట్స్‌ను కథలుగా మారుస్తుంది.",
  },
  {
    name: "Urdu",
    code: "ur",
    voice: false,
    sample:
      "ہر مانسون میں ساحل کی پرانی لائبریری ہوا کے لیے کھڑکیاں کھول دیتی ہے اور نوٹس کو کہانیوں میں بدل دیتی ہے۔",
  },
];

const QUICK_PREVIEW_CODES = ["bn", "en-IN", "hi-IN", "ta-IN"];

function ThemeIcon({ theme }) {
  if (theme === "dark") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export default function LandingPage({
  onLaunchStudio,
  onOpenTool,
  onOpenPricing,
  theme = "dark",
  onToggleTheme,
}) {
  const shellRef = useRef(null);
  const [selectedLang, setSelectedLang] = useState(INDIAN_LANGUAGES_23[4]);

  useCursorSpotlight(shellRef);

  const quickTabs = INDIAN_LANGUAGES_23.filter((lang) =>
    QUICK_PREVIEW_CODES.includes(lang.code)
  );
  const isQuickTabSelected = quickTabs.some((lang) => lang.code === selectedLang.code);

  return (
    <div ref={shellRef} className="inl-page" data-theme={theme}>
      <header className="inl-header">
        <div className="inl-header-inner">
          <a href="#top" className="inl-brand">
            <BrandMark size={40} />
            <div>
              <div className="inl-brand-title">Ink n Lens</div>
              <div className="inl-brand-sub">Stories Reimagined</div>
            </div>
          </a>

          <nav className="inl-nav-links" aria-label="Landing sections">
            <a href="#overview">Overview</a>
            <a href="#workflow">Workflow</a>
            <a href="#languages">23 Languages</a>
            <a href="#tools">Sarvam AI</a>
          </nav>

          <nav className="inl-nav" aria-label="Primary actions">
            {typeof onToggleTheme === "function" && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="inl-btn-ghost inl-btn-icon"
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              >
                <ThemeIcon theme={theme} />
              </button>
            )}
            {!IN_ANDROID_APP && (
              <button type="button" onClick={onOpenPricing} className="inl-btn-ghost">
                Pricing
              </button>
            )}
            <button type="button" onClick={onLaunchStudio} className="inl-btn-primary">
              Launch Studio
            </button>
          </nav>
        </div>
      </header>

      <main id="top" className="inl-main">
        <section className="inl-hero">
          <span className="inl-badge">23 Indian Languages · Indic-First AI Workspace</span>
          <h1 className="inl-h1">Read, translate, and hear any story in 23 Indian languages.</h1>
          <p className="inl-subtitle">
            Ink n Lens turns essays, PDFs, books, and raw notes into guided stories, active-recall
            quizzes, natural voice narration, and multi-model Sarvam AI workflows across 23 Indian
            languages.
          </p>
          <div className="inl-cta-row">
            <button type="button" onClick={onLaunchStudio} className="inl-btn-primary-lg">
              Start in Story desk
            </button>
            <a href="#tools" className="inl-btn-secondary-lg">
              Explore all 11 Sarvam tools
            </a>
            {!IN_ANDROID_APP && (
              <a href={APK_URL} className="inl-btn-secondary-lg">
                Download for Android
              </a>
            )}
          </div>
        </section>

        <section id="overview" className="inl-highlights" aria-label="Product overview">
          {HIGHLIGHTS.map((item) => (
            <article key={item.title} className="inl-card">
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </section>

        <section id="workflow" className="inl-section" aria-label="How the workflow works">
          <h2>How Ink n Lens works</h2>
          <p className="inl-section-sub">
            One synchronized manuscript loop from raw source text to 23-language study, audio, and recall.
          </p>
          <div className="inl-workflow-grid">
            {WORKFLOW_STEPS.map((item) => (
              <article key={item.step} className="inl-card">
                <span className="inl-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="languages" className="inl-section" aria-label="23 Indian languages">
          <h2>Built for 23 Indian languages</h2>
          <p className="inl-section-sub">
            Click any of the 23 languages below to preview its script. Bulbul voice narration is
            available on the 11 voice-enabled languages.
          </p>
          <div className="inl-preview-box">
            <div className="inl-lang-pills" role="tablist" aria-label="Quick preview language">
              {quickTabs.map((lang) => {
                const selected = selectedLang.code === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`inl-lang-pill ${selected ? "is-active" : ""}`}
                    onClick={() => setSelectedLang(lang)}
                  >
                    {lang.name}
                  </button>
                );
              })}
              {!isQuickTabSelected && (
                <button
                  type="button"
                  role="tab"
                  aria-selected="true"
                  className="inl-lang-pill is-active"
                  onClick={() => setSelectedLang(selectedLang)}
                >
                  {selectedLang.name}
                </button>
              )}
            </div>

            <div className="inl-preview-meta">
              <strong>{selectedLang.name}</strong>
              <span> · </span>
              <span>{selectedLang.voice ? "Bulbul voice enabled" : "Text & translation"}</span>
            </div>

            <p className="inl-subtitle" style={{ margin: "6px 0 18px" }} lang={selectedLang.code}>
              {selectedLang.sample}
            </p>

            <div className="inl-lang-pills" aria-label="All 23 supported languages">
              {INDIAN_LANGUAGES_23.map((lang) => {
                const selected = selectedLang.code === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={selected}
                    className={`inl-lang-pill ${selected ? "is-active" : ""}`}
                    onClick={() => setSelectedLang(lang)}
                  >
                    {lang.name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section id="tools" className="inl-tools" aria-label="Powered by Sarvam AI">
          <div className="inl-tools-head">
            <h2>Powered by Sarvam AI</h2>
            <p>Click any product to open its dedicated tool inside the studio.</p>
          </div>
          <div className="inl-tools-grid">
            {SARVAM_TOOLS.map((tool) => (
              <button
                key={tool.name}
                type="button"
                onClick={() => onOpenTool?.(tool.name)}
                className="inl-tool-card"
              >
                <div className="inl-tool-name">{tool.name}</div>
                <div className="inl-tool-desc">{tool.desc}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="inl-cta-band" aria-label="Get started">
          <div>
            <h2 style={{ margin: "0 0 6px" }}>Ready to turn your reading list into a studio?</h2>
            <p className="inl-section-sub">
              Jump straight into Story desk{IN_ANDROID_APP ? "." : " or compare plans when you need higher usage limits."}
            </p>
          </div>
          <div className="inl-cta-row">
            {!IN_ANDROID_APP && (
              <button type="button" onClick={onOpenPricing} className="inl-btn-ghost">
                View Pricing
              </button>
            )}
            <button type="button" onClick={onLaunchStudio} className="inl-btn-primary-lg">
              Launch Studio
            </button>
          </div>
        </section>
      </main>

      <footer className="inl-footer">
        <div className="inl-footer-inner">
          <span>Ink n Lens · Stories Reimagined</span>
          <span>23 Indian Languages · Powered by Sarvam AI</span>
          <nav className="inl-footer-links" aria-label="Legal">
            <a href="/privacy.html">Privacy policy</a>
            <a href="/terms.html">Terms of service</a>
            <a href="/delete-account.html">Delete account</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
