import '@fontsource/bricolage-grotesque/800.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "SLAYD LENTALARI" — fourteenth @TaqdimotKerakBot video, a retest of yesterday's "many slides at once" direction as a
// different video. Four tilted conveyor belts of real sample slides (36 slides from six decks: suv, jahon, atom, healthy,
// quyosh, marketing) drift across the upper half on a midnight-navy night, alternate belts in opposite directions. From
// frame one many slides are visible and a gold selection frame already sits on one of them; at 0.9 s it lifts that slide
// out of its belt, straightens it and holds it large and readable, then puts it back and glides along the belts to the next
// one. Five stops: suv/02, jahon/03, atom/02, healthy/03, marketing/01 (the last one stays up for the ending).
// Text below: "Taqdimot buyurtma qiling" -> "Matni yozilgan slaydlar" -> "Narxlarni botda ko‘ring" -> @TaqdimotKerakBot,
// "Telegramda qidiring". Silent (no voice), calm music.
const ID = 'V20261209b';
const HEAD = "'Bricolage Grotesque', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette from the quyosh and jahon decks: background family midnight navy (the decks' own cover night), accent warm gold
// #f5c451 (the quyosh deck's numbers, complementary to the navy), neutral warm white #f6f3ea and navy ink #0a1230.
// No extra hue: the slides bring their own colours.
const NAVY1 = '#13224a';
const NAVY2 = '#0c1636';
const NAVY3 = '#060b1e';
const INK = '#0a1230';
const GOLD = '#f5c451';
const WHITE = '#f6f3ea';

const FRAMES = 585; // 19.5 s

// ---------- belts ----------
const SW = 420; // slide on a belt
const SH = 236;
const PITCH = 452;
const N = 9; // slots per belt
const CYCLE = N * PITCH;
const PX = 540; // pivot of the tilted belt layer
const PY = 520;
const ANG = -12; // degrees
const TH = (ANG * Math.PI) / 180;
const BELT_Y = [PY - 393, PY - 131, PY + 131, PY + 393];
const DIR = [1, -1, 1, -1];
const PHASE = [-120, 60, -260, 150];

const STOPS = [
  {belt: 1, src: 'suv/02', g: 0, L: 26, D: 94},
  {belt: 2, src: 'jahon/03', g: 106, L: 120, D: 190},
  {belt: 1, src: 'atom/02', g: 202, L: 216, D: 286},
  {belt: 2, src: 'healthy/03', g: 298, L: 312, D: 382},
  {belt: 1, src: 'marketing/01', g: 394, L: 408, D: 10000},
];
const LIFT = 14;
const DROP = 12;

// the other 31 slides, interleaved by deck
const POOL = [
  'jahon/01', 'healthy/01', 'atom/01', 'quyosh/01', 'suv/01', 'marketing/02',
  'jahon/02', 'healthy/02', 'quyosh/02', 'suv/03', 'marketing/03', 'atom/03',
  'jahon/04', 'healthy/04', 'quyosh/03', 'suv/04', 'marketing/04', 'atom/04',
  'jahon/05', 'healthy/05', 'quyosh/04', 'jahon/06', 'healthy/07', 'jahon/07',
  'healthy/08', 'jahon/08', 'healthy/09', 'jahon/09', 'healthy/10', 'jahon/10', 'healthy/11',
];

// belt speed: drifting, almost still while a slide is held up
const speedAt = (f: number) => {
  let k = 1;
  for (const s of STOPS) {
    const a = interpolate(f, [s.L - 4, s.L + 8, s.D, s.D + DROP + 4], [0, 1, 1, 0], clamp);
    k = Math.min(k, 1 - a * 0.85);
  }
  return 1.5 * k;
};
const CUM: number[] = [0];
for (let f = 0; f < FRAMES + 2; f++) CUM.push(CUM[f] + speedAt(f));
const cum = (f: number) => {
  const i = Math.max(0, Math.min(CUM.length - 2, Math.floor(f)));
  return CUM[i] + (CUM[i + 1] - CUM[i]) * (f - i);
};

const wrap = (v: number) => ((v % CYCLE) + CYCLE) % CYCLE;
// local (unrotated) x of a slot's centre
const slotX = (b: number, k: number, f: number) => wrap(k * PITCH + PHASE[b] + DIR[b] * cum(f) + 1300) - 1300 + PX - 900;
const toScreen = (lx: number, ly: number) => {
  const dx = lx - PX;
  const dy = ly - PY;
  return {x: PX + dx * Math.cos(TH) - dy * Math.sin(TH), y: PY + dx * Math.sin(TH) + dy * Math.cos(TH)};
};

// assign each stop to the slot nearest the frame's centre line at its lift time
const BELTS: string[][] = [[], [], [], []];
const STOP_SLOT: number[] = [];
{
  const used = new Set<string>();
  STOPS.forEach((s) => {
    const want = PX + (BELT_Y[s.belt] - PY) * Math.tan(TH);
    let best = -1;
    let bd = 1e9;
    for (let k = 0; k < N; k++) {
      if (used.has(`${s.belt}:${k}`)) continue;
      const d = Math.abs(slotX(s.belt, k, s.L) - want);
      if (d < bd) { bd = d; best = k; }
    }
    used.add(`${s.belt}:${best}`);
    STOP_SLOT.push(best);
  });
  let p = 0;
  for (let b = 0; b < 4; b++) {
    for (let k = 0; k < N; k++) {
      const si = STOPS.findIndex((s, i) => s.belt === b && STOP_SLOT[i] === k);
      BELTS[b].push(si >= 0 ? STOPS[si].src : POOL[p++ % POOL.length]);
    }
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// the held slide
const BIG_W = 960;
const BIG_H = 540;
const BIG_CX = 540;
const BIG_CY = 548;

type Pose = {x: number; y: number; s: number; r: number};
const slotPose = (i: number, f: number): Pose => {
  const s = STOPS[i];
  const p = toScreen(slotX(s.belt, STOP_SLOT[i], f), BELT_Y[s.belt]);
  return {x: p.x, y: p.y, s: SW / BIG_W, r: ANG};
};
const BIG: Pose = {x: BIG_CX, y: BIG_CY, s: 1, r: 0};
const lerpPose = (a: Pose, b: Pose, t: number): Pose =>
  ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t),
    r: a.r + (b.r - a.r) * t});

// which stop (if any) is off its belt, and its pose
const heldAt = (f: number): {i: number; pose: Pose; up: number} | null => {
  for (let i = 0; i < STOPS.length; i++) {
    const s = STOPS[i];
    if (f >= s.L && f <= s.D + DROP) {
      if (f < s.L + LIFT) {
        const t = ease((f - s.L) / LIFT);
        return {i, pose: lerpPose(slotPose(i, f), BIG, t), up: t};
      }
      if (f <= s.D) {
        const breathe = 1 + 0.012 * Math.sin(((f - s.L - LIFT) / 70) * Math.PI);
        return {i, pose: {...BIG, s: breathe}, up: 1};
      }
      const t = ease((f - s.D) / DROP);
      return {i, pose: lerpPose(BIG, slotPose(i, f), t), up: 1 - t};
    }
  }
  return null;
};

// the gold frame while it travels on the belts (local coordinates of the tilted layer)
const frameOnBelt = (f: number): {x: number; y: number; a: number} | null => {
  for (let i = 0; i < STOPS.length; i++) {
    const s = STOPS[i];
    if (f >= s.g && f < s.L) {
      const tx = slotX(s.belt, STOP_SLOT[i], f);
      const ty = BELT_Y[s.belt];
      if (i === 0) return {x: tx, y: ty, a: 1};
      const prev = STOPS[i - 1];
      const fx = slotX(prev.belt, STOP_SLOT[i - 1], f);
      const fy = BELT_Y[prev.belt];
      const t = ease(Math.min(1, (f - s.g) / (s.L - s.g - 2)));
      return {x: fx + (tx - fx) * t, y: fy + (ty - fy) * t, a: 1};
    }
  }
  return null;
};

const OPEN_OUT = 128;
const BLOCKS = [
  {at: 142, out: 262, lines: ['Matni', 'yozilgan', 'slaydlar'], hi: 1},
  {at: 278, out: 386, lines: ['Narxlarni', 'botda', 'ko‘ring'], hi: 1},
];
const END = 404;
const TG = 426;

const ALL_TEXT = 'Taqdimot buyurtma qiling Matni yozilgan slaydlar Narxlarni botda ko‘ring @TaqdimotKerakBot Telegramda qidiring';

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const all = Array.from(new Set(BELTS.flat()));
    const images = all.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`800 10px 'Bricolage Grotesque'`, ALL_TEXT),
      document.fonts.load(`800 10px 'Manrope'`, ALL_TEXT),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 150, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});

// ---------- background: midnight with a faint gold glow and slow dust ----------

const DUST = Array.from({length: 46}, (_, i) => {
  const r = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  return {x: r(1) * 1080, y: r(2) * 1920, s: 2 + r(3) * 3.5, v: 0.15 + r(4) * 0.35, o: 0.18 + r(5) * 0.4};
});

const Background: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${NAVY1} 0%, ${NAVY2} 48%, ${NAVY3} 100%)`, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: -200, top: 120, width: 1480, height: 900,
      background: 'radial-gradient(closest-side, rgba(245,196,81,.13), rgba(245,196,81,0))'}} />
    <div style={{position: 'absolute', left: -300, top: 1180, width: 1100, height: 900,
      background: 'radial-gradient(closest-side, rgba(70,100,190,.20), rgba(70,100,190,0))'}} />
    {DUST.map((d, i) => (
      <div key={i} style={{position: 'absolute', left: d.x, top: ((d.y - f * d.v) % 1920 + 1920) % 1920, width: d.s, height: d.s,
        borderRadius: 99, background: i % 4 === 0 ? GOLD : WHITE, opacity: d.o * 0.6}} />
    ))}
  </AbsoluteFill>
);

// ---------- the belts ----------

const Tile: React.FC<{src: string; x: number; y: number; empty?: boolean}> = ({src, x, y, empty}) => (
  <div style={{position: 'absolute', left: x - SW / 2, top: y - SH / 2, width: SW, height: SH, borderRadius: 12,
    overflow: 'hidden', background: empty ? 'transparent' : '#fff',
    border: empty ? '3px dashed rgba(245,196,81,.55)' : undefined,
    boxShadow: empty ? undefined : '0 0 0 2px rgba(246,243,234,.28), 0 18px 34px rgba(0,0,0,.45)'}}>
    {empty ? null : <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: '100%', height: '100%', display: 'block'}} />}
  </div>
);

const SelFrame: React.FC<{w: number; h: number; pad: number; stroke: number; dot: number}> = ({w, h, pad, stroke, dot}) => (
  <div style={{position: 'absolute', left: -pad, top: -pad, width: w + pad * 2, height: h + pad * 2, pointerEvents: 'none'}}>
    <div style={{position: 'absolute', inset: 0, border: `${stroke}px solid ${GOLD}`, borderRadius: 14 + pad,
      boxShadow: `0 0 ${stroke * 6}px rgba(245,196,81,.45)`}} />
    {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => (
      <div key={`${u}${v}`} style={{position: 'absolute', left: u * (w + pad * 2) - dot / 2, top: v * (h + pad * 2) - dot / 2,
        width: dot, height: dot, borderRadius: 99, background: GOLD, boxShadow: `0 0 0 ${stroke}px ${NAVY2}`}} />
    ))}
  </div>
);

const Belts: React.FC<{f: number}> = ({f}) => {
  const held = heldAt(f);
  const fr = frameOnBelt(f);
  const dim = held ? held.up : 0;
  return (
    <div style={{position: 'absolute', inset: 0,
      WebkitMaskImage: 'linear-gradient(180deg, #000 0px, #000 850px, rgba(0,0,0,0) 990px)',
      maskImage: 'linear-gradient(180deg, #000 0px, #000 850px, rgba(0,0,0,0) 990px)'}}>
      <div style={{position: 'absolute', inset: 0, transform: `rotate(${ANG}deg)`, transformOrigin: `${PX}px ${PY}px`}}>
        {BELT_Y.map((by, b) => (
          <React.Fragment key={b}>
            {/* the belt itself: a soft track under the slides */}
            <div style={{position: 'absolute', left: -900, top: by - SH / 2 - 16, width: 2900, height: SH + 32,
              background: 'rgba(246,243,234,.045)', borderTop: '1px solid rgba(246,243,234,.08)',
              borderBottom: '1px solid rgba(246,243,234,.08)'}} />
            {BELTS[b].map((src, k) => {
              const x = slotX(b, k, f);
              if (x < -700 || x > 1800) return null;
              const isHeld = held && STOPS[held.i].belt === b && STOP_SLOT[held.i] === k;
              return <Tile key={k} src={src} x={x} y={by} empty={!!isHeld} />;
            })}
          </React.Fragment>
        ))}
        {fr ? (
          <div style={{position: 'absolute', left: fr.x - SW / 2, top: fr.y - SH / 2, width: SW, height: SH}}>
            <SelFrame w={SW} h={SH} pad={9} stroke={5} dot={16} />
          </div>
        ) : null}
      </div>
      <div style={{position: 'absolute', inset: 0, background: NAVY3, opacity: dim * 0.62}} />
    </div>
  );
};

const Held: React.FC<{f: number}> = ({f}) => {
  const held = heldAt(f);
  if (!held) return null;
  const {pose} = held;
  const src = STOPS[held.i].src;
  return (
    <div style={{position: 'absolute', left: pose.x - BIG_W / 2, top: pose.y - BIG_H / 2, width: BIG_W, height: BIG_H,
      transform: `rotate(${pose.r}deg) scale(${pose.s})`, transformOrigin: '50% 50%'}}>
      <div style={{position: 'absolute', inset: 0, borderRadius: 18, overflow: 'hidden', background: '#fff',
        boxShadow: `0 ${20 + 30 * held.up}px ${40 + 50 * held.up}px rgba(0,0,0,.55)`}}>
        <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: '100%', height: '100%', display: 'block'}} />
      </div>
      <SelFrame w={BIG_W} h={BIG_H} pad={12} stroke={5} dot={20} />
    </div>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 800, color: WHITE, letterSpacing: -2, lineHeight: 1.02};

const Lines: React.FC<{f: number; at: number; lines: string[]; hi: number; size: number; still?: boolean}> =
  ({f, at, lines, hi, size, still}) => (
    <>
      {lines.map((l, i) => {
        const a = still ? 1 : sp(f, at + i * 4);
        return (
          <div key={l} style={{...head, fontSize: size, whiteSpace: 'nowrap', color: i === hi ? GOLD : WHITE,
            opacity: Math.min(1, a * 1.8), transform: `scale(${0.88 + 0.12 * a})`, transformOrigin: '0% 60%'}}>{l}</div>
        );
      })}
    </>
  );

const Hook: React.FC<{f: number; still?: boolean}> = ({f, still}) => (
  <Lines f={f} at={-20} lines={['Taqdimot', 'buyurtma', 'qiling']} hi={0} size={156} still={still} />
);

const leaveStyle = (f: number, out: number): React.CSSProperties => {
  const t = interpolate(f, [out, out + 9], [0, 1], clamp);
  return {opacity: 1 - t, transform: `translateY(${ease(t) * 50}px)`};
};

const Opening: React.FC<{f: number}> = ({f}) => {
  if (f > OPEN_OUT + 10) return null;
  return (
    <div style={{position: 'absolute', left: 70, top: 1010, width: 820, ...leaveStyle(f, OPEN_OUT)}}>
      <Hook f={f} still />
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]; hi: number}> = ({f, at, out, lines, hi}) => {
  if (f < at - 2 || f > out + 10) return null;
  return (
    <div style={{position: 'absolute', left: 70, top: 1020, width: 820, ...leaveStyle(f, out)}}>
      <Lines f={f} at={at} lines={lines} hi={hi} size={146} />
    </div>
  );
};

const BotCard: React.FC = () => (
  <div style={{display: 'inline-block', background: GOLD, borderRadius: 28, padding: '26px 40px 32px',
    boxShadow: '0 20px 44px rgba(0,0,0,.45)'}}>
    <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 70, color: INK, letterSpacing: -1.4, whiteSpace: 'nowrap'}}>
      @TaqdimotKerakBot
    </div>
  </div>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: 1010, opacity: Math.min(1, a * 2), transform: `scale(${0.86 + a * 0.14})`,
        transformOrigin: '0% 50%'}}>
        <BotCard />
      </div>
      <div style={{position: 'absolute', left: 70, top: 1190, width: 820}}>
        <Lines f={f} at={TG} lines={['Telegramda', 'qidiring']} hi={1} size={134} />
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: NAVY2}}>
      <Background f={f} />
      <Belts f={f} />
      <Held f={f} />
      <Opening f={f} />
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.26, 0.26, 0], clamp)} />
      {STOPS.map((s) => (
        <Sequence key={s.L} from={s.L - 2}><Audio src={staticFile('audio/lift.wav')} volume={0.1} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

// ---------- cover: frame one — the belts full of real slides, the gold frame on one, the offer in plain words ----------

const COVER_F = 10; // frame one: the belts, the gold frame on suv/02

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: NAVY2}}>
      <Background f={COVER_F} />
      <Belts f={COVER_F} />
      <Held f={COVER_F} />
      <div style={{position: 'absolute', left: 70, top: 1010, width: 860}}>
        <Hook f={0} still />
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
