import React from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig, Easing, random } from 'remotion';
import { TransitionSeries, linearTiming, type TransitionPresentation } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { flip } from '@remotion/transitions/flip';
import { cube } from '@remotion/transitions/cube';
import { clockWipe } from '@remotion/transitions/clock-wipe';
import { pushCut } from '@remotion/transitions/push-cut';
import { SCENES, LEAD, T } from './script';
import { Backdrop, Box, C, Captions, Count, Finish, Glitch, Logo, MONO, Pill, Rise, SANS, Shot, Slam, ease, useSpring } from './ui';

export type VideoProps = { voFrames: number[]; sceneFrames: number[] };
type SP = { vo: number; dur: number; text: string; voFile: string; first?: boolean };

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const Sfx: React.FC<{ at: number; name: string; vol?: number }> = ({ at, name, vol = 0.6 }) => (
  <Sequence from={Math.max(0, Math.round(at))} layout="none">
    <Audio src={staticFile(`audio/${name}.mp3`)} volume={vol} />
  </Sequence>
);
/** Slow push-in over the whole scene, so no shot is ever fully static. */
const Drift: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ transform: `scale(${interpolate(f, [0, dur], [1, 1.045], clamp)})` }}>{children}</AbsoluteFill>;
};
/** Frame at fraction p of the voice line. */
const P = (vo: number, p: number) => Math.round(LEAD + vo * p);

const Shell: React.FC<SP & { children: React.ReactNode; hue?: string; hue2?: string; noCaptions?: boolean }> = ({ vo, dur, text, voFile, first, children, hue, hue2, noCaptions }) => (
  <AbsoluteFill>
    <Backdrop hue={hue} hue2={hue2} />
    <Drift dur={dur}>{children}</Drift>
    {!noCaptions && <Captions text={text} start={LEAD} frames={vo} />}
    <Sequence from={LEAD} layout="none">
      <Audio src={staticFile(`audio/${voFile}.mp3`)} volume={1} />
    </Sequence>
    {!first && <Sfx at={0} name="whoosh" vol={0.45} />}
  </AbsoluteFill>
);

const Label: React.FC<{ children: React.ReactNode; color?: string; delay?: number; style?: React.CSSProperties }> = ({ children, color = C.dim, delay = 0, style }) => {
  const f = useCurrentFrame();
  const p = interpolate(f - delay, [0, 12], [0, 1], { ...clamp, easing: ease });
  return <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color, opacity: p, transform: `translateY(${(1 - p) * 20}px)`, ...style }}>{children}</div>;
};

/* ---------------- 1. HOOK ---------------- */
const Hook: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const newAt = P(vo, 0.2), cut1 = P(vo, 0.36), cut2 = P(vo, 0.6), stampAt = P(vo, 0.86);
  const card = useSpring(2, 12, 0.6);
  const mail = useSpring(cut2, 12, 0.6);
  const stamp = useSpring(stampAt, 9, 0.5);
  const strike = interpolate(f, [newAt - 6, newAt + 4], [0, 1], clamp);
  const shake = f >= stampAt && f < stampAt + 8 ? (random(`s${f}`) - 0.5) * 24 : 0;
  const quote = 'You can return it within 30 days of delivery, no questions asked.';
  const typed = quote.slice(0, Math.max(0, Math.floor((f - cut2 - 6) * 2.4)));
  return (
    <Shell {...p} hue={C.red} hue2={C.violet}>
      <AbsoluteFill style={{ transform: `translateX(${shake}px)` }}>
        <div style={{ position: 'absolute', left: 110, top: 80, fontFamily: MONO, fontWeight: 700, fontSize: 64, color: f < cut1 ? C.green : C.amber }}>{f < cut1 ? '09:00' : '12:00'}</div>
        {f < cut1 + 6 && (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: interpolate(f, [cut1 - 4, cut1 + 6], [1, 0], clamp) }}>
            <div style={{ padding: '50px 80px', borderRadius: 30, background: C.panel, border: `2px solid ${C.green}`, boxShadow: `0 0 90px ${C.green}33`, transform: `scale(${card})`, opacity: card }}>
              <Label delay={4} color={C.green}>Finance · Company Fact Registry</Label>
              <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 56, color: C.dim, marginTop: 20 }}>Refund window</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 50, marginTop: 10 }}>
                <div style={{ position: 'relative', fontFamily: SANS, fontWeight: 900, fontSize: 150, color: C.red, opacity: 1 - 0.5 * strike }}>
                  30 days
                  <div style={{ position: 'absolute', left: 0, top: '52%', height: 12, width: `${strike * 100}%`, background: C.red, borderRadius: 6 }} />
                </div>
                <div style={{ fontSize: 90, color: C.dim, opacity: strike }}>→</div>
                <Slam delay={newAt} size={150} color={C.green}>14 days</Slam>
              </div>
            </div>
          </AbsoluteFill>
        )}
        {f >= cut1 && f < cut2 + 6 && (
          <Glitch from={cut1} to={cut1 + 6}>
            <div style={{ width: 1920, height: 1080, position: 'relative', opacity: interpolate(f, [cut2 - 4, cut2 + 6], [1, 0], clamp) }}>
              <Shot src="faq-page.jpg" url="verity-judge.atlassian.net" w={1150} h={860} delay={cut1 - 10} style={{ left: 385, top: 120 }} cams={[{ at: cut1, cx: 370, cy: 290, z: 1.5 }, { at: cut2, cx: 430, cy: 315, z: 2.2 }]}>
                <Box x={368} y={293} w={150} h={28} delay={cut1 + 10} />
              </Shot>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center' }}>
                <Slam delay={cut1 + 6} size={64} color={C.red}>Sales FAQ: still 30 days</Slam>
              </div>
            </div>
          </Glitch>
        )}
        {f >= cut2 && (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
            <div style={{ width: 1240, padding: '44px 56px', borderRadius: 28, background: '#F4F6FA', boxShadow: '0 50px 140px rgba(0,0,0,0.6)', transform: `translateY(${(1 - mail) * 200}px) rotate(${(1 - mail) * -4}deg)`, opacity: mail }}>
              <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 30, color: '#5E6C84' }}>Reply to customer · Refund request · order 4471</div>
              <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 52, color: '#172B4D', marginTop: 24, lineHeight: 1.3, minHeight: 140 }}>
                “{typed}
                <span style={{ opacity: f % 16 < 8 ? 1 : 0, color: C.blue }}>|</span>”
              </div>
            </div>
          </AbsoluteFill>
        )}
        {f >= stampAt && (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
            <div style={{ marginTop: 380, transform: `rotate(-8deg) scale(${interpolate(stamp, [0, 1], [3, 1])})`, opacity: stamp, border: `10px solid ${C.red}`, borderRadius: 24, padding: '14px 56px', background: 'rgba(40,5,8,0.9)', boxShadow: `0 0 120px ${C.red}` }}>
              <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 96, color: C.red, letterSpacing: 2, lineHeight: 1 }}>SENT · 30 DAYS</div>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <Sfx at={2} name="pop" vol={0.5} />
      <Sfx at={newAt} name="impact" vol={0.55} />
      <Sfx at={cut1} name="glitch" vol={0.5} />
      <Sfx at={cut2} name="typing" vol={0.4} />
      <Sfx at={stampAt} name="impact" vol={0.7} />
    </Shell>
  );
};

/* ---------------- 2. PROBLEM ---------------- */
const CHIPS = ['30 days', '14 days', '20%', '15%', 'SLA 4h', 'SLA 2h', '$49 Pro', 'PTO 20 days', 'Sales FAQ', 'Support macro', 'Handbook', 'Owner: ?'];
const Problem: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const lines: [string, number, string][] = [
    ['The new number: one place.', 0.0, C.green],
    ['The old one: everywhere.', 0.24, C.red],
    ['Even in customers’ inboxes.', 0.68, C.amber],
  ];
  return (
    <Shell {...p} hue={C.amber} hue2={C.red}>
      {CHIPS.map((c, i) => {
        const x = (random(`x${i}`) * 1700 + f * (random(`v${i}`) - 0.5) * 6 + 1920) % 1920;
        const y = random(`y${i}`) * 900 + Math.sin(f / 20 + i) * 20;
        const red = i % 2 === 0;
        return (
          <div key={c} style={{ position: 'absolute', left: x, top: y, fontFamily: MONO, fontSize: 30, padding: '10px 20px', borderRadius: 12, color: red ? C.red : C.dim, border: `2px solid ${red ? C.red : C.line}`, background: 'rgba(15,22,38,0.7)', opacity: 0.55, transform: `rotate(${(random(`r${i}`) - 0.5) * 20}deg)`, filter: 'blur(1px)' }}>
            {c}
          </div>
        );
      })}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 30, flexDirection: 'column' }}>
        {lines.map(([t, at, col]) => (
          <Slam key={t} delay={P(vo, at)} size={100} color={col}>
            {t}
          </Slam>
        ))}
      </AbsoluteFill>
      {lines.map(([t, at]) => <Sfx key={t} at={P(vo, at)} name="pop" vol={0.5} />)}
    </Shell>
  );
};

/* ---------------- 3. TITLE ---------------- */
const Title: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const flash = interpolate(f, [LEAD - 2, LEAD + 1, LEAD + 14], [0, 0.9, 0], clamp);
  return (
    <Shell {...p} hue={C.green} hue2={C.blue} noCaptions>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const x = interpolate(f, [LEAD - 10 + i * 3, LEAD + 30 + i * 3], [-600, 2400], clamp);
        return <div key={i} style={{ position: 'absolute', top: 160 + i * 140, left: x, width: 500, height: 3, background: `linear-gradient(90deg, transparent, ${i % 2 ? C.green : C.blue}, transparent)`, opacity: 0.8 }} />;
      })}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 26 }}>
        <div style={{ transform: `translateY(${Math.sin(f / 14) * 8}px)` }}>
          <Logo size={200} delay={LEAD - 4} />
        </div>
        <Slam delay={LEAD + 4} size={190}>Verity</Slam>
        <Rise text="One approved answer for every fact your teams repeat" delay={LEAD + 22} size={54} color={C.green} weight={700} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#fff', opacity: flash }} />
      <Sfx at={LEAD - 2} name="impact" vol={0.8} />
    </Shell>
  );
};

/* ---------------- shared bits ---------------- */
const Deduction: React.FC<{ pts: string; text: string; delay: number }> = ({ pts, text, delay }) => {
  const s = useSpring(delay, 13, 0.6);
  return (
    <div style={{ display: 'flex', gap: 22, alignItems: 'center', opacity: s, transform: `translateX(${(1 - s) * 80}px)`, marginTop: 18 }}>
      <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 40, color: C.red, width: 100 }}>{pts}</div>
      <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 32, color: C.text }}>{text}</div>
    </div>
  );
};
const Ring: React.FC<{ value: number; color: string; size?: number }> = ({ value, color, size = 300 }) => {
  const r = 120;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 300 300" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={150} cy={150} r={r} stroke={C.line} strokeWidth={22} fill="none" />
        <circle cx={150} cy={150} r={r} stroke={color} strokeWidth={22} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ filter: `drop-shadow(0 0 14px ${color})` }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 900, fontSize: size * 0.34, color }}>{Math.round(value)}</div>
    </div>
  );
};
const scoreColor = (v: number) => (v < 50 ? C.red : v < 85 ? C.amber : C.green);
const JUDGE = 'verity-judge.atlassian.net';

/* ---------------- 4. FACT REGISTRY ---------------- */
const RowCard: React.FC<{ value: string; extra: string; color: string; delay: number; strike?: number }> = ({ value, extra, color, delay, strike = 0 }) => {
  const s = useSpring(delay, 13, 0.6);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 26, marginTop: 18, padding: '20px 28px', borderRadius: 18, background: C.panel, border: `2px solid ${color}`, opacity: s * (1 - 0.45 * strike), transform: `translateX(${(1 - s) * 120}px)` }}>
      <div style={{ position: 'relative', fontFamily: SANS, fontWeight: 900, fontSize: 46, color, width: 200, flexShrink: 0, whiteSpace: 'nowrap' }}>
        {value}
        <div style={{ position: 'absolute', left: 0, top: '52%', height: 6, width: `${strike * 100}%`, background: C.red }} />
      </div>
      <div style={{ fontFamily: MONO, fontSize: 26, color: C.text }}>{extra}</div>
    </div>
  );
};
const Registry: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const aRow = P(vo, 0.62), aNew = P(vo, 0.7), aRest = P(vo, 0.9);
  const strike = interpolate(f, [aNew, aNew + 10], [0, 1], clamp);
  return (
    <Shell {...p} hue={C.green} hue2={C.blue}>
      <Shot src="registry.jpg" url={JUDGE} w={940} h={880} tilt={6} style={{ left: 90, top: 70 }} cams={[
        { at: 0, cx: 376, cy: 260, z: 1.05 },
        { at: P(vo, 0.22), cx: 376, cy: 300, z: 1.45 },
        { at: P(vo, 0.45), cx: 520, cy: 300, z: 1.7 },
        { at: aRow, cx: 230, cy: 350, z: 1.8 },
        { at: aRest, cx: 450, cy: 370, z: 1.5 },
      ]}>
        <Box x={42} y={258} w={668} h={40} color={C.amber} delay={P(vo, 0.25)} />
        <Box x={42} y={302} w={668} h={42} delay={aRow} />
        <Box x={42} y={347} w={668} h={42} color={C.green} delay={aNew} />
      </Shot>
      <div style={{ position: 'absolute', left: 1110, top: 110, width: 760 }}>
        <Label delay={4} color={C.green}>Company Fact Registry</Label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 22 }}>
          <Pill color={C.blue} size={30} delay={P(vo, 0.3)}>Value</Pill>
          <Pill color={C.violet} size={30} delay={P(vo, 0.38)}>Owner</Pill>
          <Pill color={C.amber} size={30} delay={P(vo, 0.48)}>Effective from</Pill>
        </div>
        <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 40, color: C.text, marginTop: 40, opacity: interpolate(f, [aRow - 6, aRow + 4], [0, 1], clamp) }}>Finance adds a row: refund window</div>
        <RowCard value="30 days" extra="Finance" color={C.red} delay={aRow} strike={strike} />
        <RowCard value="14 days" extra="Finance · from 2026-12-13" color={C.green} delay={aNew} />
        <div style={{ marginTop: 40 }}>
          <Pill color={C.green} size={40} delay={aRest} solid>Verity does the rest</Pill>
        </div>
      </div>
      {[P(vo, 0.3), P(vo, 0.38), P(vo, 0.48), aRow].map((a) => <Sfx key={a} at={a} name="pop" vol={0.45} />)}
      <Sfx at={aNew} name="chime" vol={0.45} />
      <Sfx at={aRest} name="impact" vol={0.5} />
    </Shell>
  );
};

/* ---------------- 5. STALE COPY ---------------- */
const Stale: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const swap = P(vo, 0.42), a65 = P(vo, 0.75), aCaution = P(vo, 0.88);
  const score = interpolate(f, [P(vo, 0.1), a65], [100, 65], { ...clamp, easing: Easing.bezier(0.6, 0, 0.3, 1) });
  return (
    <Shell {...p} hue={C.amber} hue2={C.blue}>
      {f < swap + 10 && (
        <Shot src="faq-page.jpg" url={JUDGE} w={940} h={880} tilt={6} style={{ left: 90, top: 70, opacity: interpolate(f, [swap, swap + 10], [1, 0], clamp) }} cams={[{ at: 0, cx: 370, cy: 300, z: 1.3 }, { at: P(vo, 0.2), cx: 380, cy: 315, z: 2.0 }, { at: swap, cx: 380, cy: 320, z: 2.2 }]}>
          <Box x={368} y={293} w={150} h={28} delay={P(vo, 0.14)} />
          <Box x={368} y={328} w={150} h={26} delay={P(vo, 0.28)} />
        </Shot>
      )}
      {f >= swap && (
        <Shot src="faq-panel.jpg" url={JUDGE} w={940} h={880} delay={swap} tilt={6} style={{ left: 90, top: 70 }} cams={[{ at: swap, cx: 520, cy: 330, z: 1.6 }, { at: a65 - 10, cx: 520, cy: 320, z: 1.9 }, { at: aCaution, cx: 520, cy: 260, z: 2.2 }]}>
          <Box x={340} y={430} w={372} h={28} color={C.green} delay={swap + 6} />
          <Box x={338} y={293} w={375} h={28} delay={P(vo, 0.6)} />
          <Box x={338} y={224} w={130} h={28} color={C.amber} delay={a65} />
          <Box x={338} y={266} w={330} h={16} color={C.amber} delay={aCaution} />
        </Shot>
      )}
      <div style={{ position: 'absolute', left: 1110, top: 110, width: 760 }}>
        <Label delay={6}>Trust score · Sales FAQ</Label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40, marginTop: 20 }}>
          <Ring value={score} color={scoreColor(score)} size={260} />
          <div style={{ fontFamily: SANS, fontSize: 34, color: C.dim, fontWeight: 600, lineHeight: 1.3 }}>
            checked against
            <br />
            <span style={{ color: C.text }}>the registry</span> + <span style={{ color: C.text }}>every page</span>
          </div>
        </div>
        <div style={{ marginTop: 30 }}>
          <Deduction pts="−25" text="30 days, 20% here · registry: 14 days, 15%" delay={P(vo, 0.32)} />
          <Deduction pts="−10" text="Never verified by a person" delay={P(vo, 0.66)} />
        </div>
        <div style={{ marginTop: 26 }}>
          <Pill color={C.green} size={30} delay={P(vo, 0.46)}>Registry wins, even over newer edits</Pill>
        </div>
        <div style={{ marginTop: 40 }}>
          <Label delay={aCaution - 6} color={C.amber}>Agents are told</Label>
          <div style={{ marginTop: 14 }}>
            <Pill color={C.amber} delay={aCaution} size={46} solid>CAUTION</Pill>
          </div>
        </div>
      </div>
      {[P(vo, 0.14), P(vo, 0.28), P(vo, 0.32), P(vo, 0.46), P(vo, 0.66)].map((a) => <Sfx key={a} at={a} name="pop" vol={0.45} />)}
      <Sfx at={swap} name="whoosh" vol={0.35} />
      <Sfx at={aCaution} name="impact" vol={0.55} />
    </Shell>
  );
};

/* ---------------- 6. HEALTH ---------------- */
const Check: React.FC<{ text: string; delay: number; color?: string }> = ({ text, delay, color = C.green }) => {
  const s = useSpring(delay, 12, 0.6);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 22, opacity: s, transform: `translateY(${(1 - s) * 30}px)`, marginTop: 22 }}>
      <div style={{ width: 52, height: 52, borderRadius: 26, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, color: '#06110A', fontWeight: 900, transform: `scale(${s})` }}>✓</div>
      <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 46, color: C.text }}>{text}</div>
    </div>
  );
};
const Health: React.FC<SP> = (p) => {
  const { vo } = p;
  return (
    <Shell {...p} hue={C.green} hue2={C.violet}>
      <div style={{ position: 'absolute', left: 120, top: 120, width: 880 }}>
        <Label delay={4} color={C.green}>Verity Health</Label>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 14 }}>
          <Count from={0} to={84} start={LEAD} dur={30} style={{ fontFamily: SANS, fontWeight: 900, fontSize: 190, color: C.green, lineHeight: 1 }} />
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 40, color: C.dim }}>space trust</div>
        </div>
        <div style={{ display: 'flex', gap: 20, marginTop: 20 }}>
          <Pill color={C.green} delay={LEAD + 18}><Count from={0} to={32} start={LEAD + 18} /> trusted</Pill>
          <Pill color={C.amber} delay={LEAD + 24}><Count from={0} to={6} start={LEAD + 24} /> warn</Pill>
          <Pill color={C.red} delay={LEAD + 30}><Count from={0} to={2} start={LEAD + 30} /> risk</Pill>
        </div>
        <div style={{ marginTop: 50 }}>
          <Check text="Pages that disagree with the registry" delay={P(vo, 0.3)} />
          <Check text="Which number is right" delay={P(vo, 0.56)} />
          <Check text="Who to ask" delay={P(vo, 0.8)} />
          <Check text="Respects each viewer’s permissions" delay={P(vo, 0.92)} color={C.blue} />
        </div>
      </div>
      <Shot src="health-biz.jpg" url={JUDGE} w={800} h={860} tilt={-7} style={{ left: 1020, top: 90 }} cams={[
        { at: 0, cx: 376, cy: 180, z: 1.35 },
        { at: P(vo, 0.3), cx: 376, cy: 430, z: 1.45 },
        { at: P(vo, 0.56), cx: 330, cy: 690, z: 1.6 },
        { at: P(vo, 0.8), cx: 260, cy: 740, z: 1.85 },
      ]}>
        <Box x={25} y={378} w={690} h={28} color={C.amber} delay={P(vo, 0.33)} />
        <Box x={25} y={492} w={690} h={28} color={C.amber} delay={P(vo, 0.4)} />
        <Box x={36} y={684} w={430} h={20} color={C.green} delay={P(vo, 0.58)} />
        <Box x={36} y={736} w={150} h={26} color={C.blue} delay={P(vo, 0.82)} />
      </Shot>
      {[0.3, 0.56, 0.8, 0.92].map((a) => <Sfx key={a} at={P(vo, a)} name="pop" vol={0.45} />)}
    </Shell>
  );
};

/* ---------------- 7. FACT RECALL ---------------- */
const Reply: React.FC<{ id: string; quote: string; delay: number; verdict: string; vColor: string; vAt: number; solid?: boolean }> = ({ id, quote, delay, verdict, vColor, vAt, solid }) => {
  const s = useSpring(delay, 13, 0.6);
  return (
    <div style={{ marginTop: 22, padding: '22px 28px', borderRadius: 20, background: C.panel, border: `2px solid ${C.line}`, opacity: s, transform: `translateY(${(1 - s) * 50}px)` }}>
      <div style={{ fontFamily: MONO, fontSize: 24, color: C.blue }}>{id}</div>
      <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 32, color: C.text, marginTop: 8, lineHeight: 1.3 }}>“{quote}”</div>
      <div style={{ marginTop: 14 }}>
        <Pill color={vColor} size={26} delay={vAt} solid={solid}>{verdict}</Pill>
      </div>
    </div>
  );
};
const Recall: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const swap = P(vo, 0.5), aCorrect = P(vo, 0.44), aDraft = P(vo, 0.6), aTrap = P(vo, 0.76), aAlone = P(vo, 0.93);
  return (
    <Shell {...p} hue={C.red} hue2={C.violet}>
      <div style={{ position: 'absolute', left: 110, top: 90, width: 860 }}>
        <Label delay={4} color={C.amber}>Fact Recall · replies already sent</Label>
        <Reply id="PAYD-7 · Acme Corp renewal" quote="…we can offer up to 20% discount if you sign this month." delay={P(vo, 0.18)} verdict="Sent after the change · correct it" vColor={C.red} vAt={aCorrect} solid />
        <Reply id="PAYD-5 · Refund request" quote="You can return it within 30 days of delivery." delay={P(vo, 0.26)} verdict="Draft ready · a person sends it" vColor={C.green} vAt={aDraft} />
        <Reply id="PAYD-6 · Refund status" quote="Refunds are processed within 30 days." delay={aTrap} verdict="Different fact · left alone ✓" vColor={C.dim} vAt={aAlone} />
      </div>
      {f < swap + 10 && (
        <Shot src="recall-1.jpg" url={JUDGE} w={800} h={860} tilt={-7} style={{ left: 1020, top: 90, opacity: interpolate(f, [swap, swap + 10], [1, 0], clamp) }} cams={[{ at: 0, cx: 520, cy: 380, z: 1.6 }, { at: P(vo, 0.3), cx: 520, cy: 470, z: 1.9 }, { at: swap, cx: 520, cy: 490, z: 2.0 }]}>
          <Box x={330} y={360} w={380} h={68} color={C.amber} delay={P(vo, 0.12)} />
          <Box x={525} y={440} w={152} h={18} delay={aCorrect - 4} />
          <Box x={338} y={498} w={372} h={36} delay={P(vo, 0.3)} />
        </Shot>
      )}
      {f >= swap && (
        <Shot src="recall-2.jpg" url={JUDGE} w={800} h={860} delay={swap} tilt={-7} style={{ left: 1020, top: 90 }} cams={[{ at: swap, cx: 520, cy: 390, z: 1.9 }, { at: aDraft + 10, cx: 520, cy: 430, z: 2.1 }, { at: aTrap + 40, cx: 520, cy: 470, z: 1.7 }]}>
          <Box x={345} y={370} w={155} h={20} delay={swap + 4} />
          <Box x={345} y={400} w={362} h={22} delay={swap + 10} />
          <Box x={345} y={429} w={365} h={26} color={C.green} delay={aDraft} />
        </Shot>
      )}
      <Sfx at={P(vo, 0.18)} name="pop" vol={0.45} />
      <Sfx at={P(vo, 0.26)} name="pop" vol={0.45} />
      <Sfx at={aCorrect} name="impact" vol={0.45} />
      <Sfx at={aDraft} name="chime" vol={0.45} />
      <Sfx at={aTrap} name="pop" vol={0.4} />
      <Sfx at={aAlone} name="pop" vol={0.45} />
    </Shell>
  );
};

/* ---------------- 8. ONE-CLICK FIX ---------------- */
const FIX_SHOTS = ['faq-panel.jpg', 'faq-preview.jpg', 'faq-applied.jpg', 'faq-fixed.jpg'];
const Fix: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const cuts = [0, P(vo, 0.2), P(vo, 0.48), P(vo, 0.74), 1e9];
  const cam = [
    [{ at: 0, cx: 530, cy: 450, z: 1.5 }, { at: cuts[1], cx: 530, cy: 535, z: 1.95 }],
    [{ at: cuts[1], cx: 530, cy: 560, z: 1.8 }, { at: cuts[2], cx: 520, cy: 590, z: 2.1 }],
    [{ at: cuts[2], cx: 530, cy: 560, z: 1.8 }, { at: cuts[3], cx: 530, cy: 565, z: 2.0 }],
    [{ at: cuts[3], cx: 380, cy: 260, z: 1.6 }, { at: cuts[3] + 150, cx: 380, cy: 290, z: 1.9 }],
  ];
  const boxes = [
    <Box key="b0" x={346} y={527} w={372} h={28} color={C.blue} delay={P(vo, 0.06)} />,
    <Box key="b1" x={350} y={605} w={56} h={30} color={C.green} delay={P(vo, 0.4)} />,
    <Box key="b2" x={342} y={543} w={382} h={38} color={C.green} delay={cuts[2] + 6} />,
    <Box key="b3" x={368} y={293} w={150} h={28} color={C.green} delay={cuts[3] + 10} />,
  ];
  const up = P(vo, 0.8);
  const score = interpolate(f, [up, up + 26], [65, 90], { ...clamp, easing: ease });
  const bump = interpolate(f, [up + 24, up + 30, up + 40], [1, 1.15, 1], clamp);
  const flash = interpolate(f, [cuts[2], cuts[2] + 3, cuts[2] + 14], [0, 0.55, 0], clamp);
  return (
    <Shell {...p} hue={C.green} hue2={C.violet}>
      <div style={{ position: 'absolute', left: 120, top: 110, width: 840 }}>
        <Label delay={4} color={C.green}>One click: Fix page</Label>
        <div style={{ marginTop: 26, padding: '28px 34px', borderRadius: 22, background: C.panel, border: `2px solid ${f >= cuts[2] ? C.green : C.line}`, fontFamily: MONO, fontSize: 40, lineHeight: 1.7 }}>
          <Rise text="Before  30 days" delay={P(vo, 0.24)} size={40} color={C.red} weight={700} />
          <Rise text="After   14 days" delay={P(vo, 0.3)} size={40} color={C.green} weight={700} />
          <Rise text="Source  Company Fact Registry" delay={P(vo, 0.37)} size={30} color={C.dim} weight={600} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 50, marginTop: 40 }}>
          <div style={{ transform: `scale(${bump})` }}>
            <Ring value={score} color={scoreColor(score)} size={260} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
            <Pill color={C.green} delay={P(vo, 0.55)} size={28} solid>Written as you · in page history</Pill>
            <Pill color={C.blue} delay={P(vo, 0.65)} size={28}>Discount 20% → 15%, same way</Pill>
            <Pill color={C.green} delay={up + 26} size={28}>Agents are told: USE</Pill>
          </div>
        </div>
      </div>
      {FIX_SHOTS.map((src, i) =>
        f >= cuts[i] && f < cuts[i + 1] + 8 ? (
          <Shot key={src} src={src} url={JUDGE} w={800} h={860} delay={i === 0 ? 0 : cuts[i]} tilt={-7} style={{ left: 1020, top: 90, opacity: interpolate(f, [cuts[i + 1], cuts[i + 1] + 8], [1, 0], clamp) }} cams={cam[i]}>
            {boxes[i]}
          </Shot>
        ) : null,
      )}
      <AbsoluteFill style={{ background: C.green, opacity: flash, pointerEvents: 'none' }} />
      {[P(vo, 0.24), P(vo, 0.3), P(vo, 0.37)].map((a) => <Sfx key={a} at={a} name="pop" vol={0.45} />)}
      <Sfx at={cuts[2]} name="impact" vol={0.5} />
      <Sfx at={up + 24} name="chime" vol={0.55} />
      {[0.55, 0.65].map((a) => <Sfx key={a} at={P(vo, a)} name="pop" vol={0.4} />)}
    </Shell>
  );
};

/* ---------------- 8b. DEAL GUARD ---------------- */
const Deal: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const typeAt = P(vo, 0.22), mathAt = P(vo, 0.4), capAt = P(vo, 0.7), holdAt = P(vo, 0.86);
  const quote = '"We can do Pro at $39/month if they sign this week."';
  const typed = quote.slice(0, Math.max(0, Math.floor((f - typeAt) * 1.6)));
  const bar = interpolate(f, [mathAt + 18, mathAt + 44], [0, 20.4], { ...clamp, easing: ease });
  const strike = interpolate(f, [capAt + 8, capAt + 16], [0, 1], clamp);
  const stamp = useSpring(holdAt, 9, 0.5);
  const shake = f >= holdAt && f < holdAt + 8 ? (random(`d${f}`) - 0.5) * 22 : 0;
  const flash = interpolate(f, [holdAt, holdAt + 3, holdAt + 14], [0, 0.45, 0], clamp);
  const cut = capAt;
  return (
    <Shell {...p} hue={C.amber} hue2={C.red}>
      <AbsoluteFill style={{ transform: `translateX(${shake}px)` }}>
        <div style={{ position: 'absolute', left: 120, top: 100, width: 840 }}>
          <Label delay={4} color={C.amber}>Deal guard · Jira</Label>
          <div style={{ marginTop: 22, padding: '22px 30px', borderRadius: 20, background: C.panel, border: `2px solid ${C.line}`, fontFamily: SANS, fontSize: 34, lineHeight: 1.4, color: C.text, minHeight: 100 }}>
            {typed}
            {f >= typeAt && typed.length < quote.length && <span style={{ color: C.amber }}>|</span>}
          </div>
          {f >= mathAt && (
            <div style={{ marginTop: 26, fontFamily: MONO, fontSize: 36, lineHeight: 1.6 }}>
              <Rise text="$39 vs list $49/month" delay={mathAt} size={36} color={C.text} weight={700} />
              <div style={{ position: 'relative', marginTop: 14, height: 54, borderRadius: 12, background: C.panel, border: `2px solid ${C.line}`, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(bar / 30) * 100}%`, background: bar > 15 ? C.red : C.amber, opacity: 0.85 }} />
                <div style={{ position: 'absolute', left: `${(15 / 30) * 100}%`, top: -4, bottom: -4, width: 4, background: C.green }} />
                <div style={{ position: 'absolute', left: 18, top: 6, fontFamily: MONO, fontWeight: 800, fontSize: 32, color: '#fff' }}>{bar.toFixed(1)}% off</div>
                <div style={{ position: 'absolute', left: `calc(${(15 / 30) * 100}% + 12px)`, top: 8, fontFamily: MONO, fontWeight: 800, fontSize: 26, color: '#fff' }}>cap 15%</div>
              </div>
            </div>
          )}
          {f >= capAt && (
            <div style={{ marginTop: 30, display: 'flex', alignItems: 'center', gap: 22, fontFamily: MONO, fontSize: 34 }}>
              <span style={{ color: C.dim }}>Max discount</span>
              <span style={{ position: 'relative', color: C.green, fontWeight: 800 }}>
                15%
                <span style={{ position: 'absolute', left: -4, top: '52%', height: 4, width: `${strike * 110}%`, background: C.red }} />
              </span>
              {strike > 0.5 && <span style={{ color: C.amber, fontWeight: 800 }}>25%</span>}
              {strike > 0.9 && <Pill color={C.amber} delay={capAt + 18} size={24}>v5 · not verified</Pill>}
            </div>
          )}
          {f >= holdAt && (
            <div style={{ marginTop: 34, display: 'inline-block', padding: '14px 30px', borderRadius: 14, border: `4px solid ${C.red}`, color: C.red, fontFamily: MONO, fontWeight: 900, fontSize: 40, transform: `rotate(-4deg) scale(${interpolate(stamp, [0, 1], [2.4, 1])})`, opacity: stamp, background: 'rgba(255,60,60,0.08)' }}>
              HELD · verified v4: 15% applies
            </div>
          )}
        </div>
        {f < cut + 8 && (
          <Shot src="deal-comment.jpg" url={JUDGE} w={800} h={860} delay={6} tilt={-7} style={{ left: 1020, top: 90, opacity: interpolate(f, [cut, cut + 8], [1, 0], clamp) }}
            cams={[{ at: 0, cx: 240, cy: 190, z: 1.7 }, { at: mathAt - 10, cx: 240, cy: 260, z: 1.6 }, { at: mathAt + 10, cx: 260, cy: 820, z: 1.75 }, { at: cut, cx: 260, cy: 840, z: 1.9 }]}>
            <Box x={36} y={168} w={340} h={44} color={C.amber} delay={typeAt + 10} />
            <Box x={88} y={752} w={322} h={184} color={C.red} delay={mathAt + 14} />
          </Shot>
        )}
        {f >= cut && (
          <Shot src="deal-block.jpg" url={JUDGE} w={800} h={860} delay={cut} tilt={-7} style={{ left: 1020, top: 90 }}
            cams={[{ at: cut, cx: 380, cy: 560, z: 1.3 }, { at: holdAt - 6, cx: 300, cy: 760, z: 1.6 }, { at: holdAt + 30, cx: 260, cy: 860, z: 1.95 }]}>
            <Box x={455} y={173} w={98} h={32} color={C.amber} delay={cut + 16} />
            <Box x={50} y={788} w={398} h={164} color={C.red} delay={holdAt} />
          </Shot>
        )}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: C.red, opacity: flash, pointerEvents: 'none' }} />
      <Sfx at={typeAt} name="typing" vol={0.35} />
      <Sfx at={mathAt} name="pop" vol={0.45} />
      <Sfx at={mathAt + 40} name="glitch" vol={0.35} />
      <Sfx at={capAt + 8} name="whoosh" vol={0.4} />
      <Sfx at={holdAt} name="impact" vol={0.6} />
    </Shell>
  );
};

/* ---------------- 8c. EVERY WORK ITEM + MEETING NOTES + ASK VERITY ---------------- */
// Shots: work-item.jpg is 800x1057 shown in the 753x995 frame (same aspect), so its pixels scale by 753/800.
const W = (n: number) => Math.round(n * 0.94125);
const Everywhere: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  // Beats from the voice line's word timings: ticket 0.12, comment 0.26, fourteen 0.36, why 0.48, meeting 0.53, row 0.62, Ask Verity 0.84.
  const ticketAt = P(vo, 0.12), commentAt = P(vo, 0.26), fourteenAt = P(vo, 0.36), whyAt = P(vo, 0.48), notesAt = P(vo, 0.53), rowAt = P(vo, 0.62), askAt = P(vo, 0.84);
  const strike = interpolate(f, [fourteenAt - 4, fourteenAt + 4], [0, 1], clamp);
  const row = ['Refund window', '21 days', 'Finance', '2027-02-01', 'We agreed… (Pricing council)'];
  const phase = f < notesAt ? 'ticket' : f < askAt ? 'notes' : 'ask';
  return (
    <Shell {...p} hue={C.blue} hue2={C.green}>
      <div style={{ position: 'absolute', left: 120, top: 100, width: 860 }}>
        <Label delay={4} color={C.blue}>{phase === 'notes' ? 'Meeting notes → registry' : phase === 'ask' ? 'Ask Verity → Rovo' : 'Fact check · every work item'}</Label>
        {phase === 'ticket' && (
          <>
            <div style={{ marginTop: 26 }}><Rise text="Every work item. Checked." delay={6} size={64} /></div>
            {f >= ticketAt && (
              <div style={{ marginTop: 36, display: 'flex', alignItems: 'baseline', gap: 28, fontFamily: MONO, fontWeight: 800 }}>
                <span style={{ position: 'relative', fontSize: 92, color: C.red }}>
                  30 days
                  <span style={{ position: 'absolute', left: -6, top: '52%', height: 8, width: `${strike * 108}%`, background: C.text }} />
                </span>
                {strike > 0.6 && <Slam delay={fourteenAt} size={110} color={C.green}>14 days</Slam>}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 30, alignItems: 'flex-start' }}>
              <Pill color={C.green} size={30} delay={fourteenAt + 18} solid>Owner Finance · since 2026-12-13</Pill>
              <Pill color={C.amber} size={30} delay={whyAt}>Why: most returns after two weeks were resold</Pill>
            </div>
          </>
        )}
        {phase === 'notes' && (
          <>
            <div style={{ marginTop: 26 }}><Rise text="Decided in a meeting?" delay={notesAt} size={64} /></div>
            <div style={{ marginTop: 30, fontFamily: MONO, fontSize: 30, color: C.dim }}>One click → a dated registry row</div>
            <div style={{ marginTop: 22, display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.9fr 1fr 1.6fr', borderRadius: 16, overflow: 'hidden', border: `2px solid ${C.line}` }}>
              {['Fact', 'Value', 'Owner', 'From', 'Why'].map((h) => (
                <div key={h} style={{ padding: '12px 14px', background: C.panel, fontFamily: SANS, fontWeight: 800, fontSize: 22, color: C.dim }}>{h}</div>
              ))}
              {row.map((c, i) => {
                const a = interpolate(f, [rowAt + i * 5, rowAt + i * 5 + 8], [0, 1], clamp);
                return (
                  <div key={i} style={{ padding: '14px', fontFamily: MONO, fontSize: i === 4 ? 18 : 24, fontWeight: 700, color: i === 1 ? C.green : C.text, opacity: a, transform: `translateY(${(1 - a) * 16}px)`, background: 'rgba(80,200,120,0.08)' }}>{c}</div>
                );
              })}
            </div>
            <div style={{ marginTop: 22 }}><Pill color={C.green} size={26} delay={rowAt + 30}>Written as you · reason attached</Pill></div>
          </>
        )}
        {phase === 'ask' && (
          <>
            <div style={{ marginTop: 26 }}><Rise text="Ask Verity." delay={askAt} size={84} /></div>
            <div style={{ marginTop: 26, fontFamily: SANS, fontSize: 40, color: C.dim }}>Rovo opens on that very ticket.</div>
          </>
        )}
      </div>
      {phase !== 'notes' && (
        <Shot src="work-item.jpg" w={800} h={860} delay={ticketAt - 6} tilt={-7} style={{ left: 1020, top: 90 }}
          cams={[{ at: 0, cx: W(330), cy: W(110), z: 2.2 }, { at: commentAt, cx: W(380), cy: W(285), z: 2.3 }, { at: whyAt + 20, cx: W(380), cy: W(290), z: 2.35 }, { at: askAt, cx: W(372), cy: W(220), z: 2.0 }]}>
          <Box x={W(392)} y={W(98)} w={W(50)} h={W(16)} color={C.red} delay={ticketAt + 8} />
          <Box x={W(196)} y={W(243)} w={W(352)} h={W(84)} color={C.green} delay={commentAt + 4} />
          <Box x={W(216)} y={W(278)} w={W(320)} h={W(22)} color={C.amber} delay={whyAt} />
          <Box x={W(330)} y={W(184)} w={W(86)} h={W(18)} color={C.violet} delay={askAt + 4} />
        </Shot>
      )}
      {phase === 'notes' && f < rowAt && (
        <Shot src="notes.jpg" w={800} h={860} delay={notesAt} tilt={-7} style={{ left: 1020, top: 90 }}
          cams={[{ at: notesAt, cx: 380, cy: 400, z: 1.3 }, { at: rowAt, cx: 370, cy: 460, z: 1.6 }]}>
          <Box x={90} y={446} w={570} h={26} color={C.amber} delay={notesAt + 12} />
        </Shot>
      )}
      {phase === 'notes' && f >= rowAt && (
        <Shot src="capture.jpg" w={800} h={860} delay={rowAt} tilt={-7} style={{ left: 1020, top: 90 }}
          cams={[{ at: rowAt, cx: 377, cy: 230, z: 1.2 }, { at: askAt, cx: 377, cy: 260, z: 1.3 }]}>
          <Box x={104} y={190} w={360} h={26} color={C.green} delay={rowAt + 10} />
          <Box x={294} y={318} w={236} h={38} color={C.blue} delay={rowAt + 26} />
        </Shot>
      )}
      <Sfx at={ticketAt} name="whoosh" vol={0.4} />
      <Sfx at={commentAt} name="glitch" vol={0.35} />
      <Sfx at={fourteenAt} name="impact" vol={0.5} />
      <Sfx at={whyAt} name="pop" vol={0.45} />
      <Sfx at={notesAt} name="whoosh" vol={0.4} />
      <Sfx at={rowAt} name="typing" vol={0.3} />
      <Sfx at={rowAt + 30} name="chime" vol={0.45} />
      <Sfx at={askAt} name="pop" vol={0.5} />
    </Shell>
  );
};

/* ---------------- 9. ROVO ---------------- */
const Rovo: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const askAt = P(vo, 0.08), ans = P(vo, 0.42);
  const q = 'What is our refund window?';
  const typed = q.slice(0, Math.max(0, Math.floor((f - askAt) * 1.4)));
  return (
    <Shell {...p} hue={C.green} hue2={C.violet}>
      <div style={{ position: 'absolute', left: 120, top: 120, width: 860 }}>
        <Label delay={4} color={C.violet}>Rovo · Verity agent</Label>
        <div style={{ marginTop: 26, fontFamily: SANS, fontSize: 52, fontWeight: 800, color: C.text, whiteSpace: 'nowrap' }}>
          “{typed}
          <span style={{ opacity: f % 16 < 8 ? 1 : 0, color: C.violet }}>|</span>”
        </div>
        <div style={{ marginTop: 40 }}>
          <Slam delay={ans} size={170} color={C.green}>14 days</Slam>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 30, alignItems: 'flex-start' }}>
          <Pill color={C.green} size={32} delay={ans + 12} solid>Approved by Finance · since 2026-12-13</Pill>
          <Pill color={C.blue} size={30} delay={P(vo, 0.6)}>Company Fact Registry · 90 trusted</Pill>
          <Pill color={C.amber} size={30} delay={P(vo, 0.78)}>Sales FAQ · out of date · 65</Pill>
        </div>
      </div>
      <Shot src="rovo-refund.jpg" url="home.atlassian.com" w={800} h={860} tilt={-6} style={{ left: 1020, top: 90 }} cams={[{ at: 0, cx: 450, cy: 130, z: 1.4 }, { at: ans, cx: 260, cy: 200, z: 1.6 }, { at: P(vo, 0.7), cx: 340, cy: 260, z: 1.3 }]}>
        <Box x={22} y={174} w={180} h={20} color={C.green} delay={ans} />
        <Box x={42} y={202} w={668} h={34} color={C.green} delay={P(vo, 0.6)} />
        <Box x={42} y={243} w={668} h={78} color={C.amber} delay={P(vo, 0.78)} />
      </Shot>
      <Sfx at={askAt} name="typing" vol={0.4} />
      <Sfx at={ans} name="impact" vol={0.55} />
      <Sfx at={P(vo, 0.6)} name="pop" vol={0.45} />
      <Sfx at={P(vo, 0.78)} name="pop" vol={0.45} />
    </Shell>
  );
};

/* ---------------- 10. SCHEDULED + MCP ---------------- */
const JSON_LINES: [string, string][] = [
  ['$ claude', C.dim],
  ['> What is our refund window?', C.text],
  ['● verity · get-trusted-context("refund window")', C.blue],
  ['{', C.dim],
  ['  "value": "14 days",', C.green],
  ['  "owner": "Finance", "from": "2026-12-13",', C.text],
  ['  "source": "Company Fact Registry",', C.text],
  ['  "stale": ["Sales FAQ · 30 days · CAUTION"],', C.red],
  ['  "scheduled": ["Premium SLA → 2 hours, 2027-01-12"]', C.amber],
  ['}', C.dim],
];
const TOOLS = ['get-trusted-context', 'get-page-trust', 'list-conflicts', 'create-fix-task', 'record-verdict', 'apply-fix'];
const Agents: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  const enter = useSpring(P(vo, 0.5), 15, 0.8);
  const sla = useSpring(P(vo, 0.12), 13, 0.6);
  const toolsAt = P(vo, 0.6);
  return (
    <Shell {...p} hue={C.violet} hue2={C.blue}>
      <div style={{ position: 'absolute', left: 1170, top: 110, width: 680 }}>
        <Label color={C.amber} delay={4}>Scheduled change</Label>
        <div style={{ marginTop: 18, padding: '26px 30px', borderRadius: 22, background: C.panel, border: `2px solid ${C.amber}`, boxShadow: `0 0 60px ${C.amber}33`, opacity: sla, transform: `translateY(${(1 - sla) * 60}px)` }}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 30, color: C.dim }}>Response SLA · Premium · owner Support</div>
          <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 64, color: C.text, marginTop: 8 }}>
            4h <span style={{ color: C.dim }}>→</span> <span style={{ color: C.amber }}>2h</span>
          </div>
          <div style={{ fontFamily: MONO, fontSize: 28, color: C.amber, marginTop: 6 }}>from 2027-01-12</div>
        </div>
        <div style={{ marginTop: 18 }}>
          <Pill color={C.amber} size={28} delay={P(vo, 0.4)} solid>Agents warned before the day</Pill>
        </div>
        <div style={{ marginTop: 36 }}>
          <Label color={C.violet} delay={toolsAt - 4}>6 MCP tools · any agent</Label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
            {TOOLS.map((t, i) => (
              <Pill key={t} color={i >= 3 ? C.amber : C.violet} size={24} delay={toolsAt + i * 6}>{t}</Pill>
            ))}
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 100, top: 120, width: 1020, borderRadius: 20, overflow: 'hidden', background: '#05080F', boxShadow: '0 50px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.12)', transform: `perspective(1800px) rotateY(${(1 - enter) * 20 + 6}deg) translateY(${(1 - enter) * 120}px)`, opacity: interpolate(f, [0, 10], [0.35, 1], clamp) * (0.35 + 0.65 * enter) }}>
        <div style={{ height: 44, background: '#1B2233', display: 'flex', alignItems: 'center', gap: 9, paddingLeft: 18 }}>
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
          <div style={{ marginLeft: 18, fontFamily: MONO, fontSize: 18, color: C.dim }}>Claude Code · MCP</div>
        </div>
        <div style={{ padding: '30px 36px', minHeight: 640 }}>
          {JSON_LINES.map(([t, col], i) => {
            const at = P(vo, 0.5) + i * Math.round((vo * 0.4) / JSON_LINES.length);
            const chars = i < 2 ? Math.max(0, Math.floor((f - at) * 2.2)) : t.length;
            return (
              <div key={i} style={{ fontFamily: MONO, fontSize: 28, color: col, lineHeight: 1.6, opacity: f >= at ? 1 : 0, whiteSpace: 'pre' }}>
                {t.slice(0, chars)}
              </div>
            );
          })}
        </div>
      </div>
      <Sfx at={P(vo, 0.12)} name="pop" vol={0.5} />
      <Sfx at={P(vo, 0.4)} name="chime" vol={0.4} />
      <Sfx at={P(vo, 0.5)} name="typing" vol={0.35} />
    </Shell>
  );
};

/* ---------------- 10. PROOF WALL ---------------- */
const Stat: React.FC<{ big: React.ReactNode; small: string; delay: number; color: string }> = ({ big, small, delay, color }) => {
  const s = useSpring(delay, 12, 0.6);
  return (
    <div style={{ width: 520, height: 300, borderRadius: 26, padding: 36, background: C.panel, border: `2px solid ${color}`, boxShadow: `0 0 60px ${color}33`, transform: `perspective(1200px) rotateX(${(1 - s) * 80}deg)`, opacity: s, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div style={{ fontFamily: SANS, fontWeight: 900, fontSize: 100, color, lineHeight: 1 }}>{big}</div>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 34, color: C.text, marginTop: 18 }}>{small}</div>
    </div>
  );
};
const TICKER = ['365 tests passing', 'What holds up work', 'Pages decide without a registry row', 'Fact check on every work item', 'Capture from meeting notes', 'Why column', 'Ask Verity', 'Deal guard: price = discount', 'Fact registry', 'Fact Recall', 'One-click Fix page', 'Scheduled changes', 'Rovo agent', '6 MCP tools', 'JQL: verityMinTrust < 50', 'Teamwork Graph', 'Forge SQL', 'Permission-aware'];
const Proof: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  return (
    <Shell {...p} hue={C.blue} hue2={C.green}>
      <div style={{ position: 'absolute', top: 120, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 40 }}>
        <Stat big={<Count from={0} to={0} start={0} />} small="false conflicts" delay={LEAD} color={C.green} />
        <Stat big={<Count from={0} to={5933} start={LEAD + 6} dur={40} format={(n) => Math.round(n).toLocaleString('en-US')} />} small="real pages scanned (Apache)" delay={LEAD + 6} color={C.blue} />
      </div>
      <div style={{ position: 'absolute', top: 470, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 40 }}>
        <Stat big="✓" small="tested on a brand-new site" delay={P(vo, 0.33)} color={C.blue} />
        <Stat big="0 bytes" small="leave Atlassian" delay={P(vo, 0.5)} color={C.violet} />
        <Stat big="0 LLM" small="calls inside Verity" delay={P(vo, 0.66)} color={C.amber} />
      </div>
      <div style={{ position: 'absolute', top: 805, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <Pill color={C.green} size={40} delay={P(vo, 0.82)} solid>✓ Runs on Atlassian</Pill>
      </div>
      <div style={{ position: 'absolute', bottom: 150, left: 0, whiteSpace: 'nowrap', transform: `translateX(${-((f * 4) % 1600)}px)`, fontFamily: MONO, fontSize: 30, color: C.dim }}>
        {[...TICKER, ...TICKER, ...TICKER].map((t, i) => (
          <span key={i} style={{ marginRight: 60 }}>◆ {t}</span>
        ))}
      </div>
      {[LEAD, LEAD + 6, P(vo, 0.33), P(vo, 0.5), P(vo, 0.66)].map((a) => <Sfx key={a} at={a} name="pop" vol={0.5} />)}
      <Sfx at={P(vo, 0.82)} name="impact" vol={0.6} />
    </Shell>
  );
};

/* ---------------- 11. OUTRO ---------------- */
const Outro: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const fadeOut = interpolate(f, [p.dur - 30, p.dur - 4], [0, 1], clamp);
  return (
    <Shell {...p} hue={C.green} hue2={C.blue} noCaptions>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 24 }}>
        <Logo size={150} delay={2} />
        <Slam delay={LEAD} size={150}>Verity</Slam>
        <Rise text="One approved answer, everywhere your teams repeat it." delay={LEAD + 30} size={52} color={C.green} weight={700} stagger={2} />
        <div style={{ marginTop: 40, display: 'flex', gap: 20 }}>
          <Pill color={C.blue} size={26} delay={LEAD + 70}>Codegeist 2026 · Apps for Business Teams</Pill>
          <Pill color={C.dim} size={26} delay={LEAD + 78}>Install link in README</Pill>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: '#000', opacity: fadeOut }} />
    </Shell>
  );
};

/* ---------------- 8d. WHAT HOLDS UP WORK + NO REGISTRY ROW ---------------- */
// Shots: health-decisions.jpg and notice-item.jpg are 800-wide captures scaled to 753, so W() maps their pixels.
const Holdup: React.FC<SP> = (p) => {
  const f = useCurrentFrame();
  const { vo } = p;
  // Beats from the voice line's word timings (19.07 s): ranks 0.13, refund 0.32, eight 0.39, names 0.44, no row 0.52, sixty 0.75, handbook 0.83, thirty 0.87, one click 0.91.
  const ranksAt = P(vo, 0.13), refundAt = P(vo, 0.32), eightAt = P(vo, 0.39), askAt = P(vo, 0.44), noRowAt = P(vo, 0.52), sixtyAt = P(vo, 0.75), handbookAt = P(vo, 0.83), thirtyAt = P(vo, 0.87), addAt = P(vo, 0.91);
  const strike = interpolate(f, [thirtyAt - 4, thirtyAt + 4], [0, 1], clamp);
  const phase = f < noRowAt ? 'queue' : f < addAt ? 'doc' : 'add';
  return (
    <Shell {...p} hue={C.amber} hue2={C.blue}>
      <div style={{ position: 'absolute', left: 120, top: 100, width: 860 }}>
        <Label delay={4} color={C.amber}>{phase === 'queue' ? 'Verity Health · what holds up work' : phase === 'doc' ? 'No registry row? The pages decide' : 'Ready for the fact registry'}</Label>
        {phase === 'queue' && (
          <>
            <div style={{ marginTop: 26 }}><Rise text="What's holding up the work?" delay={6} size={60} /></div>
            {f >= eightAt && (
              <div style={{ marginTop: 34, display: 'flex', alignItems: 'baseline', gap: 26 }}>
                <Slam delay={eightAt} size={150} color={C.amber}>8</Slam>
                <div style={{ fontFamily: SANS, fontSize: 40, fontWeight: 700, color: C.text, lineHeight: 1.2 }}>open tickets wait on<br />the refund window</div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 30, alignItems: 'flex-start' }}>
              <Pill color={C.blue} size={30} delay={ranksAt + 10}>Ranked by the work waiting on it</Pill>
              <Pill color={C.violet} size={30} delay={askAt}>Ask: the person who owns the answer</Pill>
            </div>
          </>
        )}
        {phase === 'doc' && (
          <>
            <div style={{ marginTop: 26 }}><Rise text="No registry row yet?" delay={noRowAt} size={64} /></div>
            {f >= sixtyAt && (
              <div style={{ marginTop: 36, display: 'flex', alignItems: 'baseline', gap: 28, fontFamily: MONO, fontWeight: 800 }}>
                <span style={{ position: 'relative', fontSize: 92, color: C.red }}>
                  60 days
                  <span style={{ position: 'absolute', left: -6, top: '52%', height: 8, width: `${strike * 108}%`, background: C.text }} />
                </span>
                {strike > 0.6 && <Slam delay={thirtyAt} size={110} color={C.green}>30 days</Slam>}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 30, alignItems: 'flex-start' }}>
              <Pill color={C.green} size={30} delay={handbookAt} solid>Documented in 2 pages you can open</Pill>
              <Pill color={C.amber} size={30} delay={thirtyAt + 12}>Not approved yet: says so</Pill>
            </div>
          </>
        )}
        {phase === 'add' && (
          <>
            <div style={{ marginTop: 26 }}><Rise text="One click." delay={addAt} size={84} /></div>
            <div style={{ marginTop: 26, fontFamily: SANS, fontSize: 40, color: C.dim }}>Pages that agree become a registry row.</div>
          </>
        )}
      </div>
      {phase !== 'doc' && (
        <Shot src="health-decisions.jpg" w={800} h={860} delay={phase === 'queue' ? ranksAt - 6 : addAt - 4} tilt={-7} style={{ left: 1020, top: 90 }}
          cams={phase === 'queue'
            ? [{ at: 0, cx: W(360), cy: W(300), z: 1.2 }, { at: refundAt, cx: W(350), cy: W(370), z: 1.3 }, { at: eightAt, cx: W(300), cy: W(395), z: 1.55 }]
            : [{ at: addAt, cx: W(356), cy: W(700), z: 1.1 }, { at: addAt + 24, cx: W(356), cy: W(745), z: 1.22 }]}>
          <Box x={W(40)} y={W(337)} w={W(630)} h={W(40)} color={C.amber} delay={refundAt} />
          <Box x={W(44)} y={W(389)} w={W(430)} h={W(24)} color={C.red} delay={eightAt} />
          <Box x={W(44)} y={W(422)} w={W(160)} h={W(30)} color={C.violet} delay={askAt + 4} />
          <Box x={W(34)} y={W(738)} w={W(480)} h={W(24)} color={C.green} delay={addAt + 6} />
          <Box x={W(555)} y={W(733)} w={W(122)} h={W(36)} color={C.blue} delay={addAt + 16} />
        </Shot>
      )}
      {phase === 'doc' && (
        <Shot src="notice-item.jpg" w={800} h={860} delay={noRowAt} tilt={-7} style={{ left: 1020, top: 90 }}
          cams={[{ at: noRowAt, cx: W(200), cy: W(300), z: 1.4 }, { at: sixtyAt - 8, cx: W(220), cy: W(200), z: 2.2 }, { at: handbookAt - 6, cx: W(220), cy: W(200), z: 2.2 }, { at: handbookAt + 10, cx: W(210), cy: W(470), z: 2.0 }]}>
          <Box x={W(262)} y={W(181)} w={W(106)} h={W(24)} color={C.red} delay={sixtyAt} />
          <Box x={W(74)} y={W(428)} w={W(292)} h={W(48)} color={C.green} delay={handbookAt} />
          <Box x={W(74)} y={W(563)} w={W(292)} h={W(50)} color={C.amber} delay={thirtyAt + 12} />
        </Shot>
      )}
      <Sfx at={ranksAt} name="whoosh" vol={0.4} />
      <Sfx at={refundAt} name="glitch" vol={0.35} />
      <Sfx at={eightAt} name="impact" vol={0.5} />
      <Sfx at={askAt} name="pop" vol={0.45} />
      <Sfx at={noRowAt} name="whoosh" vol={0.4} />
      <Sfx at={thirtyAt} name="impact" vol={0.5} />
      <Sfx at={addAt} name="pop" vol={0.5} />
      <Sfx at={addAt + 16} name="chime" vol={0.45} />
    </Shell>
  );
};

const COMPONENTS: Record<string, React.FC<SP>> = { hook: Hook, problem: Problem, title: Title, registry: Registry, stale: Stale, health: Health, recall: Recall, fix: Fix, deal: Deal, everywhere: Everywhere, holdup: Holdup, rovo: Rovo, agents: Agents, proof: Proof, outro: Outro };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TRANSITIONS: TransitionPresentation<any>[] = [
  pushCut({}),
  wipe({ direction: 'from-left' }),
  slide({ direction: 'from-right' }),
  cube({ direction: 'from-right' }),
  clockWipe({ width: 1920, height: 1080 }),
  slide({ direction: 'from-bottom' }),
  flip({ direction: 'from-left' }),
  slide({ direction: 'from-left' }),
  cube({ direction: 'from-bottom' }),
  slide({ direction: 'from-right' }),
  wipe({ direction: 'from-top-left' }),
  pushCut({}),
  slide({ direction: 'from-bottom' }),
  wipe({ direction: 'from-right' }),
];

export const Video: React.FC<VideoProps> = ({ voFrames, sceneFrames }) => {
  const { durationInFrames } = useVideoConfig();
  const starts = sceneFrames.map((_, i) => sceneFrames.slice(0, i).reduce((a, b) => a + b, 0) - T * i);
  const musicVol = (fr: number) => {
    const duck = Math.max(0, ...starts.map((s, i) => interpolate(fr, [s + LEAD - 6, s + LEAD, s + LEAD + voFrames[i], s + LEAD + voFrames[i] + 10], [0, 1, 1, 0], clamp)));
    return (0.3 - 0.255 * duck) * interpolate(fr, [0, 12, durationInFrames - 50, durationInFrames], [0, 1, 1, 0], clamp);
  };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <TransitionSeries>
        {SCENES.map((s, i) => {
          const Comp = COMPONENTS[s.id];
          return (
            <React.Fragment key={s.id}>
              <TransitionSeries.Sequence durationInFrames={sceneFrames[i]}>
                <Comp vo={voFrames[i]} dur={sceneFrames[i]} text={s.text} voFile={s.vo} first={i === 0} />
              </TransitionSeries.Sequence>
              {i < SCENES.length - 1 && <TransitionSeries.Transition presentation={TRANSITIONS[i]} timing={linearTiming({ durationInFrames: T })} />}
            </React.Fragment>
          );
        })}
      </TransitionSeries>
      <Audio src={staticFile('audio/music.mp3')} volume={musicVol} />
      <Sequence from={Math.max(0, starts[2] + LEAD - 62)} layout="none">
        <Audio src={staticFile('audio/riser.mp3')} volume={0.55} />
      </Sequence>
      <Finish />
    </AbsoluteFill>
  );
};
