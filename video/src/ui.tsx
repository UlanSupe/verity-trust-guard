import React from 'react';
import { AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';

export const { fontFamily: SANS } = loadFont('normal', { weights: ['400', '600', '800', '900'], subsets: ['latin'] });
export const { fontFamily: MONO } = loadMono('normal', { weights: ['400', '700'], subsets: ['latin'] });

export const C = {
  bg: '#070B14',
  panel: '#0F1626',
  line: 'rgba(255,255,255,0.08)',
  text: '#EEF2FF',
  dim: '#8A94B0',
  green: '#22C55E',
  blue: '#3B82F6',
  red: '#F04B4B',
  amber: '#F5A524',
  violet: '#8B5CF6',
};

export const ease = Easing.bezier(0.22, 1, 0.36, 1);

export const useSpring = (delay = 0, damping = 14, mass = 0.7) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, mass } });
};

/** Animated dark background: drifting gradient blobs, grid and grain. */
export const Backdrop: React.FC<{ hue?: string; hue2?: string }> = ({ hue = C.blue, hue2 = C.violet }) => {
  const f = useCurrentFrame();
  const x = Math.sin(f / 90) * 120;
  const y = Math.cos(f / 110) * 80;
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', width: 1300, height: 1300, left: -300 + x, top: -500 + y, borderRadius: '50%', background: hue, opacity: 0.16, filter: 'blur(160px)' }} />
      <div style={{ position: 'absolute', width: 1100, height: 1100, right: -300 - x, bottom: -500 - y, borderRadius: '50%', background: hue2, opacity: 0.14, filter: 'blur(160px)' }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.line} 1px, transparent 1px), linear-gradient(90deg, ${C.line} 1px, transparent 1px)`,
          backgroundSize: '80px 80px',
          backgroundPosition: `${(f * 0.6) % 80}px ${(f * 0.3) % 80}px`,
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
          opacity: 0.6,
        }}
      />
    </AbsoluteFill>
  );
};

/** Film grain + vignette on top of everything. */
export const Finish: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
      <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: 'overlay' }}>
        <svg width="100%" height="100%">
          <filter id="g">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 30} />
          </filter>
          <rect width="100%" height="100%" filter="url(#g)" />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** A big word that slams in with scale and blur. */
export const Slam: React.FC<{ children: React.ReactNode; delay?: number; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, delay = 0, size = 120, color = C.text, style }) => {
  const f = useCurrentFrame();
  const s = useSpring(delay, 12, 0.6);
  const blur = interpolate(f - delay, [0, 6], [18, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        fontFamily: SANS,
        fontWeight: 900,
        fontSize: size,
        letterSpacing: -size * 0.035,
        lineHeight: 1,
        color,
        opacity: f < delay ? 0 : 1,
        transform: `scale(${interpolate(s, [0, 1], [1.6, 1])}) translateY(${interpolate(s, [0, 1], [30, 0])}px)`,
        filter: `blur(${blur}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Text that rises in word by word. */
export const Rise: React.FC<{ text: string; delay?: number; size?: number; color?: string; weight?: number; stagger?: number; style?: React.CSSProperties }> = ({ text, delay = 0, size = 56, color = C.text, weight = 800, stagger = 3, style }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: SANS, fontSize: size, fontWeight: weight, color, letterSpacing: -size * 0.02, lineHeight: 1.12, ...style }}>
      {text.split(' ').map((w, i) => {
        const p = interpolate(f - delay - i * stagger, [0, 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
        return (
          <span key={i} style={{ display: 'inline-block', marginRight: size * 0.26, opacity: p, transform: `translateY(${(1 - p) * 40}px)`, filter: `blur(${(1 - p) * 8}px)` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

export const Pill: React.FC<{ children: React.ReactNode; color: string; delay?: number; size?: number; solid?: boolean }> = ({ children, color, delay = 0, size = 30, solid }) => {
  const s = useSpring(delay, 11, 0.5);
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: `${size * 0.35}px ${size * 0.7}px`,
        borderRadius: 999,
        fontFamily: SANS,
        fontWeight: 800,
        fontSize: size,
        color: solid ? '#06110A' : color,
        background: solid ? color : `${color}22`,
        border: `2px solid ${color}`,
        boxShadow: `0 0 40px ${color}55`,
        transform: `scale(${s})`,
        opacity: s,
      }}
    >
      {children}
    </div>
  );
};

/** A real screenshot (753x995) inside a browser window. Cameras focus on image pixels (cx, cy) at zoom z;
 * children (Box) are positioned in image pixels and move with the camera. */
export type Cam = { at: number; cx: number; cy: number; z: number };
const IW = 753;
const IH = 995;
export const Shot: React.FC<{
  src: string;
  w?: number;
  h?: number;
  cams?: Cam[];
  delay?: number;
  tilt?: number;
  url?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ src, w = 760, h = 820, cams = [{ at: 0, cx: IW / 2, cy: 420, z: 1 }], delay = 0, tilt = 0, url = 'one-atlas-phpj.atlassian.net', style, children }) => {
  const f = useCurrentFrame();
  const enter = useSpring(delay, 15, 0.8);
  const at = cams.map((c) => c.at);
  const pick = (k: 'cx' | 'cy' | 'z') =>
    cams.length === 1 ? cams[0][k] : interpolate(f, at, cams.map((c) => c[k]), { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.65, 0, 0.35, 1) });
  const k = (w / IW) * pick('z');
  const tx = Math.min(0, Math.max(w - IW * k, w / 2 - pick('cx') * k));
  const ty = Math.min(0, Math.max(h - IH * k, h / 2 - pick('cy') * k));
  return (
    <div
      style={{
        position: 'absolute',
        width: w,
        borderRadius: 18,
        overflow: 'hidden',
        background: '#fff',
        boxShadow: '0 50px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.12)',
        transform: `perspective(1800px) rotateY(${interpolate(enter, [0, 1], [tilt - 18, tilt])}deg) translateY(${interpolate(enter, [0, 1], [140, 0])}px)`,
        opacity: enter,
        ...style,
      }}
    >
      <div style={{ height: 38, background: '#1B2233', display: 'flex', alignItems: 'center', gap: 9, paddingLeft: 16 }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
          <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />
        ))}
        <div style={{ marginLeft: 18, fontFamily: SANS, fontSize: 15, color: '#8A94B0' }}>{url}</div>
      </div>
      <div style={{ width: w, height: h, overflow: 'hidden', position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${k})` }}>
          <Img src={staticFile(`shots/${src}`)} style={{ width: IW, height: IH, display: 'block' }} />
          {children}
        </div>
      </div>
    </div>
  );
};

/** Glowing highlight box drawn over a screenshot, in image pixels. */
export const Box: React.FC<{ x: number; y: number; w: number; h: number; color?: string; delay?: number }> = ({ x, y, w, h, color = C.red, delay = 0 }) => {
  const f = useCurrentFrame();
  const p = interpolate(f - delay, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const pulse = 0.6 + 0.4 * Math.sin((f - delay) / 5);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 5,
        top: y - 5,
        width: (w + 10) * p,
        height: h + 10,
        border: `3px solid ${color}`,
        borderRadius: 8,
        background: `${color}14`,
        boxShadow: `0 0 ${18 * pulse}px ${color}`,
        opacity: p,
      }}
    />
  );
};

/** Animated number. */
export const Count: React.FC<{ from: number; to: number; start: number; dur?: number; style?: React.CSSProperties; format?: (n: number) => string }> = ({ from, to, start, dur = 24, style, format = (n) => String(Math.round(n)) }) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [start, start + dur], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  return <span style={style}>{format(v)}</span>;
};

/** RGB-split glitch wrapper, active between two frames. */
export const Glitch: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const f = useCurrentFrame();
  const on = f >= from && f < to;
  const dx = on ? (random(`g${f}`) - 0.5) * 30 : 0;
  const dy = on ? (random(`h${f}`) - 0.5) * 8 : 0;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {on && <div style={{ position: 'absolute', inset: 0, transform: `translate(${dx}px, ${dy}px)`, filter: 'drop-shadow(-6px 0 0 #ff0040) drop-shadow(6px 0 0 #00e5ff)', opacity: 0.8 }}>{children}</div>}
      <div style={{ position: 'absolute', inset: 0, transform: on ? `translate(${-dx / 3}px, 0) skewX(${dx / 6}deg)` : undefined }}>{children}</div>
    </div>
  );
};

/** Captions: the spoken line, a few words at a time, timed by character count. */
export const Captions: React.FC<{ text: string; start: number; frames: number }> = ({ text, start, frames }) => {
  const f = useCurrentFrame() - start;
  if (f < 0 || f > frames + 6) return null;
  const words = text.split(' ');
  const chunks: string[] = [];
  for (let i = 0; i < words.length; ) {
    let n = 0;
    let c = '';
    while (i < words.length && n < 5) {
      c += (c ? ' ' : '') + words[i];
      n++;
      if (/[.?!:,]$/.test(words[i++]) && n >= 2) break;
    }
    chunks.push(c);
  }
  const total = chunks.reduce((a, c) => a + c.length + 4, 0);
  let acc = 0;
  let cur = chunks[chunks.length - 1];
  for (const c of chunks) {
    const len = ((c.length + 4) / total) * frames;
    if (f < acc + len) {
      cur = c;
      break;
    }
    acc += len;
  }
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 54 }}>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 38, color: '#fff', background: 'rgba(5,8,16,0.72)', padding: '10px 26px', borderRadius: 14, backdropFilter: 'blur(8px)', maxWidth: 1500, textAlign: 'center' }}>
        {cur}
      </div>
    </AbsoluteFill>
  );
};

export const Logo: React.FC<{ size?: number; delay?: number }> = ({ size = 160, delay = 0 }) => {
  const f = useCurrentFrame();
  const s = useSpring(delay, 10, 0.8);
  const draw = interpolate(f - delay, [6, 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 100 115" style={{ transform: `scale(${s}) rotate(${(1 - s) * -30}deg)`, filter: `drop-shadow(0 0 ${30 * s}px ${C.green})` }}>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4ADE80" />
          <stop offset="1" stopColor="#15803D" />
        </linearGradient>
      </defs>
      <path d="M50 4 L92 20 V55 C92 82 72 101 50 111 C28 101 8 82 8 55 V20 Z" fill="url(#lg)" />
      <path d="M30 57 L45 72 L72 40" stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="70" strokeDashoffset={70 * (1 - draw)} />
    </svg>
  );
};
