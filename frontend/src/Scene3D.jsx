import { useEffect, useRef, useState } from "react";

const SHEETS = [
  [44, 66, -14], [82, 34, 10], [112, 88, -6], [248, 88, 8], [278, 34, -12], [316, 66, 14],
];

/** The still version: shown while Three.js loads, and instead of it when motion or WebGL is off. */
const StillArt = () => (
  <svg className="scene-still" viewBox="0 0 360 120" fill="none" stroke="currentColor">
    {SHEETS.map(([x, y, turn]) => (
      <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`} strokeWidth="1.2">
        <rect x="-12" y="-16" width="24" height="32" rx="1.5" className="scene-sheet" />
        <path d="M-7-9H7M-7-3H7M-7 3H7M-7 9H2" opacity=".55" />
      </g>
    ))}
    <circle cx="176" cy="54" r="27" strokeWidth="5.5" />
    <path d="m196 74 23 23" strokeWidth="7.5" strokeLinecap="round" />
  </svg>
);

/**
 * Decorative header art: loose pages circling a magnifying lens.
 * Three.js is downloaded only once the art is on screen, and never under reduced motion.
 */
export default function Scene3D() {
  const host = useRef(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let cancelled = false;
    let dispose = () => {};
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      import("./scene.js")
        .then(({ mountScene }) => {
          if (cancelled || !host.current) return;
          dispose = mountScene(host.current);
          setLive(true);
        })
        .catch(() => {}); // No WebGL or a failed download: the still art stays.
    });
    seen.observe(host.current);
    return () => {
      cancelled = true;
      seen.disconnect();
      dispose();
    };
  }, []);

  return (
    <div ref={host} className={live ? "scene-3d is-live" : "scene-3d"} aria-hidden="true">
      <StillArt />
    </div>
  );
}
