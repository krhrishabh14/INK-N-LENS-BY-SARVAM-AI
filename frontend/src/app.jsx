import React, { useState, useRef } from 'react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

const LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'bn-IN', label: 'Bengali' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'mr-IN', label: 'Marathi' },
];

const SPEAKERS = [
  { id: 'anushka', label: 'Anushka' },
  { id: 'abhilash', label: 'Abhilash' },
  { id: 'manisha', label: 'Manisha' },
  { id: 'vidya', label: 'Vidya' },
  { id: 'arya', label: 'Arya' },
  { id: 'karun', label: 'Karun' },
];

function cleanStoryText(raw) {
  if (!raw) return '';
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

export default function App() {
  const [inputMode, setInputMode] = useState('paste'); // 'paste' | 'upload'
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState('');

  const [story, setStory] = useState('');
  const [quiz, setQuiz] = useState([]);
  const [revealedCards, setRevealedCards] = useState({});
  const [copied, setCopied] = useState(false);

  // Bulbul TTS state
  const [languageCode, setLanguageCode] = useState('en-IN');
  const [speaker, setSpeaker] = useState('anushka');
  const [pace, setPace] = useState(1.0);
  const [narrating, setNarrating] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const audioRef = useRef(null);
  const fileInputRef = useRef(null);

  const stages = [
    'Extracting text & structure...',
    'Reimagining narrative with Sarvam 105B...',
    'Generating active-recall quiz...',
  ];

  const handleFileSelect = (selectedFile) => {
    if (!selectedFile) return;
    const valid = /\.(txt|pdf)$/i.test(selectedFile.name);
    if (!valid) {
      setError('Please upload a .txt or .pdf file.');
      return;
    }
    setError('');
    setFile(selectedFile);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    handleFileSelect(dropped);
  };

  const handleProcess = async () => {
    setError('');
    if (inputMode === 'paste' && !text.trim()) {
      setError('Paste a passage or switch to Upload File.');
      return;
    }
    if (inputMode === 'upload' && !file) {
      setError('Select or drop a .txt / .pdf file first.');
      return;
    }

    setProcessing(true);
    setStory('');
    setQuiz([]);
    setRevealedCards({});
    setAudioUrl('');
    setStageIndex(0);

    const timer1 = setTimeout(() => setStageIndex(1), 1200);
    const timer2 = setTimeout(() => setStageIndex(2), 3200);

    try {
      const formData = new FormData();
      if (inputMode === 'upload' && file) {
        formData.append('file', file);
      } else {
        formData.append('text', text);
      }

      const res = await fetch(`${API_BASE}/process`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${res.status})`);
      }

      const data = await res.json();
      setStory(cleanStoryText(data.story || data.narrative || ''));
      setQuiz(Array.isArray(data.quiz) ? data.quiz : []);
    } catch (err) {
      setError(err.message || 'Failed to process input.');
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setProcessing(false);
    }
  };

  const handleNarrate = async () => {
    if (!story) return;
    setError('');
    setNarrating(true);
    setAudioUrl('');

    try {
      const res = await fetch(`${API_BASE}/narrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: story,
          language_code: languageCode,
          speaker,
          pace: Number(pace),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Narration failed (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
    } catch (err) {
      setError(err.message || 'Failed to generate audio.');
    } finally {
      setNarrating(false);
    }
  };

  const handleCopyStory = async () => {
    if (!story) return;
    await navigator.clipboard.writeText(story);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const toggleCard = (idx) => {
    setRevealedCards((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const changeSpeed = (rate) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  return (
    <div className="app-shell">
      <header className="brand-header">
        <div className="brand-title-row">
          <span className="brand-mark" aria-hidden="true" />
          <h1 className="brand-title">Ink n Lens</h1>
        </div>
        <p className="brand-tagline">stories reimagined</p>
      </header>

      <main className="container">
        {/* Input Card */}
        <section className="card">
          <div className="tab-row" role="tablist">
            <button
              role="tab"
              aria-selected={inputMode === 'paste'}
              className={`tab-btn ${inputMode === 'paste' ? 'active' : ''}`}
              onClick={() => setInputMode('paste')}
            >
              Paste Text
            </button>
            <button
              role="tab"
              aria-selected={inputMode === 'upload'}
              className={`tab-btn ${inputMode === 'upload' ? 'active' : ''}`}
              onClick={() => setInputMode('upload')}
            >
              Upload File
            </button>
          </div>

          {inputMode === 'paste' ? (
            <div className="input-group">
              <textarea
                className="text-input"
                rows={7}
                placeholder="Paste a book chapter, essay, or dense passage here..."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="meta-row">
                <span className="muted-text">{text.length.toLocaleString()} characters</span>
                {text && (
                  <button className="ghost-link" onClick={() => setText('')}>
                    Clear
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`dropzone ${isDragging ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.pdf"
                hidden
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
              {file ? (
                <div className="file-badge">
                  <span className="file-name">{file.name}</span>
                  <span className="muted-text">
                    {(file.size / 1024).toFixed(1)} KB
                  </span>
                </div>
              ) : (
                <>
                  <p className="dropzone-title">Drop your .txt or .pdf here</p>
                  <p className="muted-text">or click to browse from your device</p>
                </>
              )}
            </div>
          )}

          {error && <div className="error-banner">{error}</div>}

          <div className="action-row">
            <button
              className="btn-gold"
              onClick={handleProcess}
              disabled={processing}
            >
              {processing ? 'Processing...' : 'Reimagine Story & Quiz'}
            </button>
          </div>

          {processing && (
            <div className="stage-indicator">
              <span className="pulse-dot" />
              <span>{stages[stageIndex]}</span>
            </div>
          )}
        </section>

        {/* Story & Narration Card */}
        {story && (
          <section className="card">
            <div className="card-header">
              <h2 className="section-heading">Cinematic Narrative</h2>
              <button className="ghost-btn" onClick={handleCopyStory}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <article className="story-body">
              {story.split('\n').filter(Boolean).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </article>

            {/* Bulbul TTS Controls */}
            <div className="narration-panel">
              <h3 className="sub-heading">Bulbul Narration Controls</h3>
              <div className="controls-grid">
                <label className="control-field">
                  <span>Language</span>
                  <select
                    value={languageCode}
                    onChange={(e) => setLanguageCode(e.target.value)}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="control-field">
                  <span>Speaker</span>
                  <select
                    value={speaker}
                    onChange={(e) => setSpeaker(e.target.value)}
                  >
                    {SPEAKERS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="control-field">
                  <span>Pace ({Number(pace).toFixed(1)}x)</span>
                  <input
                    type="range"
                    min="0.7"
                    max="1.5"
                    step="0.1"
                    value={pace}
                    onChange={(e) => setPace(e.target.value)}
                  />
                </label>
              </div>

              <button
                className="btn-outline-gold"
                onClick={handleNarrate}
                disabled={narrating}
              >
                {narrating ? 'Generating Narration...' : 'Generate Audio (.wav)'}
              </button>

              {audioUrl && (
                <div className="audio-bar">
                  <audio
                    ref={audioRef}
                    controls
                    src={audioUrl}
                    className="native-audio"
                    onLoadedMetadata={() => {
                      if (audioRef.current) {
                        audioRef.current.playbackRate = playbackRate;
                      }
                    }}
                  />
                  <div className="speed-pills">
                    {[0.75, 1, 1.25, 1.5].map((rate) => (
                      <button
                        key={rate}
                        className={`pill-btn ${playbackRate === rate ? 'active' : ''}`}
                        onClick={() => changeSpeed(rate)}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Interactive Quiz Cards */}
        {quiz.length > 0 && (
          <section className="card">
            <h2 className="section-heading">Active-Recall Quiz</h2>
            <p className="muted-text quiz-hint">Click any card to reveal the answer.</p>
            <div className="quiz-grid">
              {quiz.map((item, idx) => {
                const isOpen = !!revealedCards[idx];
                const question =
                  typeof item === 'string' ? item : item.question || item.q;
                const answer =
                  typeof item === 'string' ? 'Review the narrative above.' : item.answer || item.a;

                return (
                  <button
                    key={idx}
                    type="button"
                    className={`quiz-card ${isOpen ? 'revealed' : ''}`}
                    onClick={() => toggleCard(idx)}
                    aria-expanded={isOpen}
                  >
                    <div className="quiz-card-top">
                      <span className="quiz-index">0{idx + 1}</span>
                      <span className="quiz-toggle-label">
                        {isOpen ? 'Hide answer' : 'Reveal answer'}
                      </span>
                    </div>
                    <p className="quiz-question">{question}</p>
                    {isOpen && (
                      <div className="quiz-answer">
                        <span className="answer-label">Answer</span>
                        <p>{answer}</p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}