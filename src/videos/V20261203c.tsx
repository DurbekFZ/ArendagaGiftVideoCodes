import '@fontsource/fraunces/900.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "OTKRITKA" — Surge Board #25384 (Graffiti). The whole video is a postcard meant to be passed on: a cream card with an
// airmail border lies on a sapphire desk, the board rides its own paint wave in the card's picture window (the gift's real
// Sapphire backdrop with its Tulip pattern), and every new line is stamped onto the card with a soft postmark. The new
// thing aimed at reach, not retention: a block on screen that gives a reason to send the video on —
// "Sörfni sevadigan do‘stingizga yuboring" — with a paper plane leaving the card. Silent, calm pad music.
const ID = 'V20261203c';
const GIFT = 'surgeboard-25384'; // Graffiti model 4%, Sapphire backdrop 1.2%, Tulip symbol 0.4%; 850 so‘m a day
const HEAD = "'Fraunces', serif";

// Palette. Gift: cyan, magenta, yellow, lime and coral graffiti on a blue-rimmed board; backdrop Sapphire (#58a3c8/#5379c2).
// Background family: sapphire (the gift's own backdrop, deepened for the desk); accent: tangerine-coral (complementary to
// sapphire, already in the graffiti); neutral: postcard cream and navy ink. No extra hue.
const DESK_0 = '#1d3577';
const DESK_1 = '#2a4c9c';
const DESK_2 = '#3a63b8';
const CORAL = '#ef5a32';
const CORAL_L = '#ff8a64';
const CREAM = '#fbf5ea';
const PAPER = '#f4ecdc';
const INK = '#15224d';
const SAPPHIRE = '#3f6cc4';

// Timeline (30 fps). CHANGES: the board dives and its paint wave lifts it; text changes ride on it.
const FRAMES = 597; // 19.9 s
const FIRST_WAVE = 36;
const CHANGES = [128, 246, 360, 462];
const BOT_IN = 492;
const WAVES = [FIRST_WAVE, ...CHANGES];

// Card and picture window.
const CARD = {x: 56, y: 206, w: 968, h: 1420};
const PIC = {x: 104, y: 800, w: 736, h: 700};
// Gift box: the board spans about 58% of the 512 px box. Centred inside the picture window, left of the button column.
const GX = 472;
const GY = 1150;
const GS = 1180;

// The board's 180-frame cycle (1:1 at 30 fps): 0–8 and 166–179 calm long diagonal (facing the viewer, hold only these);
// 10–36 it dives and turns (shorter mid-turn, never hold); 44–70 a paint wave rises under it; 70–160 it rides the wave
// with splashes. Keys map video frame → unwrapped Lottie time.
const KEYS: Array<[number, number]> = (() => {
  const k: Array<[number, number]> = [[0, 172]];
  WAVES.forEach((c, i) => {
    const base = 180 * (i + 1);
    k.push([c - 24, base], [c - 6, base + 44], [c + 10, base + 72]);
    const next = WAVES[i + 1];
    if (next !== undefined) k.push([next - 30, base + 172]);
    else k.push([c + 84, base + 168], [FRAMES, base + 186]);
  });
  return k;
})();
const pose = (f: number) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1];
    const [f1, a1] = KEYS[i];
    if (f <= f1) return Math.round(a0 + ((a1 - a0) * (f - f0)) / (f1 - f0)) % 180;
  }
  return 4;
};
const COVER_POSE = 2;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`900 10px Fraunces`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 850 so‘m Sörfni do‘stingizga 4% ↑ @ArendagaGiftBot o‘g‘')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Sapphire desk: soft light, faint cancellation waves drifting, a few paper flecks. */
const Desk: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(160deg, ${DESK_0} 0%, ${DESK_1} 55%, ${DESK_2} 100%)`}}>
    <AbsoluteFill style={{background: 'radial-gradient(60% 40% at 30% 20%, rgba(255,255,255,.12) 0%, rgba(255,255,255,0) 100%)'}} />
    <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 0.12}}>
      {Array.from({length: 9}, (_, i) => {
        const y = 60 + i * 230 + Math.sin(f / 40 + i) * 8;
        const shift = (f * 0.8 + i * 70) % 160;
        let d = `M ${-160 + shift} ${y}`;
        for (let x = -160 + shift; x < W + 160; x += 80) d += ` q 20 -18 40 0 t 40 0`;
        return <path key={i} d={d} fill="none" stroke={CREAM} strokeWidth={6} />;
      })}
    </svg>
  </AbsoluteFill>
);

/** Airmail chevron border built from the palette (coral and sapphire stripes on cream). */
const Airmail: React.FC<{w: number; h: number}> = ({w, h}) => {
  const band = 22;
  const stripes = `repeating-linear-gradient(135deg, ${CORAL} 0 26px, ${CREAM} 26px 40px, ${SAPPHIRE} 40px 66px, ${CREAM} 66px 80px)`;
  const edge: React.CSSProperties = {position: 'absolute', background: stripes};
  return (
    <>
      <div style={{...edge, left: 0, top: 0, width: w, height: band}} />
      <div style={{...edge, left: 0, top: h - band, width: w, height: band}} />
      <div style={{...edge, left: 0, top: 0, width: band, height: h}} />
      <div style={{...edge, left: w - band, top: 0, width: band, height: h}} />
    </>
  );
};

/** The picture window: the gift's own Sapphire backdrop with its Tulip pattern, a thin white photo frame. */
const Picture: React.FC<{data: GiftData; f: number}> = ({data, f}) => {
  const {center, edge} = data.meta.colors;
  const size = 1300;
  return (
    <div style={{position: 'absolute', left: PIC.x - CARD.x, top: PIC.y - CARD.y, width: PIC.w, height: PIC.h, borderRadius: 26,
      overflow: 'hidden', boxShadow: `0 0 0 12px #ffffff, 0 14px 30px rgba(21,34,77,.25)`,
      background: `radial-gradient(70% 70% at 50% 46%, ${center} 0%, ${edge} 60%, #2f4f9e 100%)`}}>
      <div style={{position: 'absolute', left: PIC.w / 2 - size / 2, top: PIC.h / 2 - size / 2, width: size, height: size,
        opacity: 0.55, transform: `rotate(${f * 0.03}deg)`, WebkitMaskImage: 'radial-gradient(circle, #000 25%, transparent 66%)'}}>
        <Lottie animationData={data.pattern} playbackRate={0.0001} style={{width: size, height: size}} />
      </div>
    </div>
  );
};

/** Postage stamp in the card's top-right corner: perforated edge, a tiny board on sapphire. */
const Stamp: React.FC<{data: GiftData}> = ({data}) => {
  const w = 168;
  const h = 204;
  // lottie-web mutates the data it is given: the stamp gets its own copy so it never disturbs the main board.
  const own = useMemo(() => JSON.parse(JSON.stringify(data.gift)), [data]);
  const holes: Array<[number, number]> = [];
  for (let x = 0; x <= w; x += 17) holes.push([x, 0], [x, h]);
  for (let y = 17; y < h; y += 17) holes.push([0, y], [w, y]);
  return (
    <div style={{position: 'absolute', left: 800 - CARD.x, top: 250 - CARD.y, width: w, height: h, transform: 'rotate(4deg)',
      filter: 'drop-shadow(0 5px 6px rgba(21,34,77,.22))'}}>
      <svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        <rect x={0} y={0} width={w} height={h} fill="#ffffff" />
        {holes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill={CREAM} />)}
      </svg>
      <div style={{position: 'absolute', left: 14, top: 14, width: w - 28, height: h - 28, overflow: 'hidden',
        background: `linear-gradient(180deg, ${data.meta.colors.center}, ${data.meta.colors.edge})`}}>
        <Freeze frame={2}><Lottie animationData={own} style={{position: 'absolute', left: -48, top: -30, width: 240, height: 240}} /></Freeze>
      </div>
    </div>
  );
};

/** A round postmark (no text: double ring and wavy cancellation lines), thumped onto the stamp at every wave. */
const Postmark: React.FC<{f: number}> = ({f}) => {
  const last = WAVES.filter((c) => c - 6 <= f).pop();
  if (last === undefined) return null;
  const q = interpolate(f, [last - 6, last], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
  const scale = 1.35 - 0.35 * q;
  const turn = (WAVES.indexOf(last) % 2 ? -1 : 1) * 14;
  return (
    <svg width={260} height={200} viewBox="0 0 260 200" style={{position: 'absolute', left: 792 - CARD.x, top: 300 - CARD.y, transformOrigin: '35% 50%',
      opacity: 0.2 + 0.6 * q, transform: `scale(${scale * 0.72}) rotate(${turn}deg)`}}>
      <circle cx={92} cy={100} r={70} fill="none" stroke={INK} strokeWidth={7} />
      <circle cx={92} cy={100} r={52} fill="none" stroke={INK} strokeWidth={3} />
      {[64, 92, 120, 148].map((y) => (
        <path key={y} d={`M 150 ${y - 30} q 14 -12 28 0 t 28 0 t 28 0 t 28 0`} fill="none" stroke={INK} strokeWidth={6} />
      ))}
    </svg>
  );
};

/**
 * The board. In parallel renders lottie-web sometimes paints a stale or empty state after a single seek (the same
 * initialisation bug @remotion/lottie works around once at load), so every frame is seeked twice here: first to a
 * neighbouring frame, then to the wanted pose.
 */
const Board: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const bob = Math.sin(f / 24) * 7;
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still === undefined ? pose(f) : still;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob, width: GS, height: GS}}>
      {/* a soft cast shadow drawn as a gradient (a CSS filter on the large canvas made parallel renders tear) */}
      <div style={{position: 'absolute', left: GS * 0.2, top: GS * 0.6, width: GS * 0.6, height: GS * 0.22, transform: 'rotate(38deg)',
        background: 'radial-gradient(closest-side, rgba(15,26,70,.38), rgba(15,26,70,0))'}} />
      <Freeze frame={target}>
        <Lottie animationData={data.gift} renderer="canvas" style={{width: GS, height: GS}}
          onAnimationLoaded={(a) => {
            anim.current = a;
            a.goToAndStop(target === 0 ? 1 : target - 1, true);
            a.goToAndStop(target, true);
          }} />
      </Freeze>
    </div>
  );
};

/** A text block stamped onto the card (from slightly larger, settled and legible within 7 frames) and lifted off before the next. */
const Block: React.FC<{f: number; from: number; to?: number; top: number; children: React.ReactNode}> =
  ({f, from, to, top, children}) => {
    if (f < from || (to !== undefined && f >= to)) return null;
    const t = from === 0 ? 1 : interpolate(f, [from, from + 7], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    const out = to === undefined ? 0 : interpolate(f, [to - 7, to], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
    return (
      <div style={{position: 'absolute', left: 112, top, opacity: t * (1 - out), transformOrigin: '0% 50%',
        transform: `translateY(${-out * 50}px) scale(${1 + (1 - t) * 0.16}) rotate(${(1 - t) * -2}deg)`}}>
        {children}
      </div>
    );
  };

const Chip: React.FC<{text: string; coral?: boolean; size?: number}> = ({text, coral, size = 33}) => (
  <div style={{display: 'inline-block', padding: '10px 24px', borderRadius: 10, background: coral ? CORAL : INK,
    fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: 1.2, color: CREAM, lineHeight: 1.1, whiteSpace: 'nowrap'}}>{text}</div>
);

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 900, fontSize: size, color, lineHeight: 0.98, whiteSpace: 'nowrap', letterSpacing: -1});

const Price: React.FC<{big?: number}> = ({big = 236}) => (
  <div style={{display: 'flex', alignItems: 'baseline', gap: 22}}>
    <div style={head(big, CORAL)}>850</div>
    <div style={head(Math.round(big * 0.46), INK)}>so‘m</div>
  </div>
);

const Opening: React.FC = () => (
  <div>
    <Chip text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(104, INK), marginTop: 26}}>Kuniga</div>
    <Price />
  </div>
);

/** A folded paper plane (generic, drawn here) flying off the card with a dashed trail. */
const Plane: React.FC<{f: number; from: number}> = ({f, from}) => {
  const q = interpolate(f, [from + 6, from + 60], [0, 1], {...clamp, easing: Easing.inOut(Easing.sin)});
  if (f < from) return null;
  const x0 = 640;
  const y0 = 640;
  const x = x0 + q * 520;
  const y = y0 - Math.sin(q * Math.PI) * 120 - q * 160;
  const fade = interpolate(f, [from, from + 6], [0, 1], clamp);
  let trail = '';
  for (let s = 0; s <= 24; s++) {
    const p = (q * s) / 24;
    trail += `${s ? 'L' : 'M'} ${x0 - 60 + p * 520 + 0} ${y0 + 40 - Math.sin(p * Math.PI) * 120 - p * 160} `;
  }
  return (
    <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: fade}}>
      <path d={trail} fill="none" stroke={CORAL} strokeWidth={5} strokeDasharray="14 14" strokeLinecap="round" />
      <g transform={`translate(${x} ${y}) rotate(${-18 - q * 10}) scale(1.5)`}>
        <path d="M -60 40 L 60 -40 L -6 52 Z" fill={CREAM} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <path d="M -60 40 L 60 -40 L -20 18 Z" fill="#ffffff" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <path d="M -20 18 L -6 52 L 2 26 Z" fill={CORAL} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      </g>
    </svg>
  );
};

const Card: React.FC<{data: GiftData; f: number; cover?: boolean}> = ({data, f, cover}) => {
  const sway = Math.sin(f / 50) * 0.35;
  const [c1, c2, c3, c4] = CHANGES;
  return (
    <div style={{position: 'absolute', left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, transform: `rotate(${-1.6 + sway}deg)`,
      transformOrigin: '50% 40%'}}>
      <div style={{position: 'absolute', inset: 0, borderRadius: 18, background: `linear-gradient(180deg, ${CREAM} 0%, ${PAPER} 100%)`,
        boxShadow: '0 40px 70px rgba(8,16,48,.45)', overflow: 'hidden'}}>
        <Airmail w={CARD.w} h={CARD.h} />
      </div>
      <Picture data={data} f={f} />
      <Stamp data={data} />
      <Postmark f={cover ? 0 : f} />
      <div style={{position: 'absolute', left: -CARD.x, top: -CARD.y, width: W, height: 1920}}>
        {cover ? (
          <Block f={100} from={0} top={262}><Opening /></Block>
        ) : (
          <>
            <Block f={f} from={0} to={c1} top={262}><Opening /></Block>
            <Block f={f} from={c1} to={c2} top={270}>
              <div style={head(90, INK)}>Profilingizda</div>
              <div style={{...head(150, CORAL), marginTop: 4}}>turadi</div>
              <div style={{marginTop: 26}}><Chip text="3–30 KUN" coral size={56} /></div>
            </Block>
            <Block f={f} from={c2} to={c3} top={270}>
              <Chip text="SURGE BOARD" />
              <div style={{...head(120, INK), marginTop: 24}}>Graffiti</div>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 4}}>
                <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 72, color: INK}}>modeli</div>
                <div style={head(220, CORAL)}>4%</div>
              </div>
            </Block>
            <Block f={f} from={c3} to={c4} top={282}>
              <div style={head(76, INK)}>Sörfni sevadigan</div>
              <div style={{...head(100, CORAL), marginTop: 10}}>do‘stingizga</div>
              <div style={{...head(100, INK), marginTop: 6}}>yuboring</div>
            </Block>
            <Block f={f} from={c4} top={250}>
              <Chip text="NARXI" coral />
              <div style={{...head(86, INK), marginTop: 18}}>Kuniga</div>
              <Price big={184} />
            </Block>
          </>
        )}
      </div>
    </div>
  );
};

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  const c3 = CHANGES[2];
  return (
    <AbsoluteFill style={{background: DESK_1, overflow: 'hidden'}}>
      <Desk f={f} />
      <Card data={data} f={f} />
      <Board data={data} f={f} />
      {f >= c3 && f < CHANGES[3] && <Plane f={f} from={c3 + 10} />}
      {f >= BOT_IN && (
        <Block f={f} from={BOT_IN} top={612}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, padding: '10px 30px 10px 10px', borderRadius: 999,
            background: INK, boxShadow: '0 10px 26px rgba(8,16,48,.35)'}}>
            <Img src={staticFile('logo.png')} style={{width: 70, height: 70, borderRadius: '50%'}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: CREAM, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 8, marginLeft: 18, fontFamily: BODY, fontWeight: 800, fontSize: 42, color: INK}}>↑ Havola profilda</div>
        </Block>
      )}
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {WAVES.map((c, i) => (
        <Sequence key={c} from={c - 6}><Audio src={staticFile('audio/inkstamp.wav')} volume={i === 0 ? 0.22 : 0.14} /></Sequence>
      ))}
      <Sequence from={c3 + 12}><Audio src={staticFile('audio/draft.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: DESK_1, overflow: 'hidden'}}>
      <Desk f={40} />
      <Card data={data} f={40} cover />
      <Board data={data} f={40} still={COVER_POSE} />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
