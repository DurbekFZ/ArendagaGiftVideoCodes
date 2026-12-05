import '@fontsource/bricolage-grotesque/800.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, mix, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "RAQAMLAR" — Surge Board #3194 (Rune Nova). A flat Swiss-style poster in four numbers: 850 so‘m a day, 3–30 days,
// 0,5% (Fried Egg symbol), then the price again with the bot. The board sits large on a gold disc in the lower half;
// at every change it dashes forward along its own diagonal and a new colour field sweeps across the frame behind it in
// the same direction (a slipstream wipe), so the board seems to carry the next number in. One violet family whose
// lightness changes scene to scene, gold accent, ink and cream neutrals. Silent, calm pad music.
const ID = 'V20261205c';
const GIFT = 'surgeboard-3194'; // Rune Nova model 2%, Shamrock Green backdrop 1.5%, Fried Egg symbol 0.5%; 850 so‘m a day
const HEAD = "'Bricolage Grotesque', sans-serif";

// Palette. Gift: grey stone deck, violet star core, lilac rune wheels, mint runes, gold ring. Background family: the
// star's violet at four lightness steps; accent: gold (violet's complement, the gift's own ring); neutrals: violet ink
// and warm cream. Mint stays on the gift only.
const BG = ['#efe7fd', '#bea4f2', '#2a1660', '#efe7fd'];
const VIOLET = '#6a3cd0';
const GOLD = '#f5be3e';
const INK = '#1b0f36';
const CREAM = '#fff8ec';

// Timeline (30 fps). WIPES: a new colour field sweeps in (14 frames), the old text has faded out just before.
const FRAMES = 597; // 19.9 s
const WIPES = [136, 268, 412];
const WIPE = 14;
const FADE = 6;
const TEXT_IN = [0, 150, 282, 426];
const BOT_IN = 458;
const LINK_IN = 492;

// The board's diagonal (upper left → lower right), measured on its poses: about 40° below the horizontal.
const ANG = 40;
const DX = Math.cos((ANG * Math.PI) / 180);
const DY = Math.sin((ANG * Math.PI) / 180);

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`800 10px "Bricolage Grotesque"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 850 so‘m 3–30 kun 0,5% ↑ @ArendagaGiftBot o‘g‘ SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const scene = (f: number) => WIPES.filter((w) => f >= w + WIPE / 2).length;

/** Swiss grid lines and the colour fields; each new field sweeps in along the board's diagonal. */
const Field: React.FC<{f: number}> = ({f}) => {
  const fields = WIPES.map((w, i) => ({i: i + 1, p: interpolate(f, [w, w + WIPE], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)})}));
  const dark = scene(f) === 2;
  const line = dark ? 'rgba(255,248,236,.09)' : 'rgba(27,15,54,.08)';
  return (
    <AbsoluteFill style={{background: BG[0], overflow: 'hidden'}}>
      {fields.map(({i, p}) => p > 0 && (
        <div key={i} style={{position: 'absolute', left: 540 - 2400, top: 960 - 2400, width: 4800, height: 4800,
          transform: `rotate(${ANG}deg)`}}>
          {/* gold leading band, then the new field */}
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: interpolate(p, [0, 1], [700, 4800]) + 90, background: GOLD}} />
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: interpolate(p, [0, 1], [700, 4800]), background: BG[i]}} />
        </div>
      ))}
      {[70, 470, 870].map((x) => <div key={x} style={{position: 'absolute', left: x, top: 0, width: 2, height: 1920, background: line}} />)}
      {[236, 830].map((y) => <div key={y} style={{position: 'absolute', left: 0, top: y, width: 1080, height: 2, background: line}} />)}
    </AbsoluteFill>
  );
};

// Board placement: the deck spans about 22–78% of its box both ways. Large in the lower half, smaller at the end so the
// bot card fits under it. Centred on x = 470, left of Instagram's button column.
const place = (f: number) => {
  const t = interpolate(f, [WIPES[2], WIPES[2] + 18], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  return {x: 470, y: interpolate(t, [0, 1], [1190, 1010]), size: interpolate(t, [0, 1], [1200, 860]), disc: interpolate(t, [0, 1], [350, 250])};
};
// Dash along the diagonal: at 0.3 s (the hook) and at every wipe.
const DASHES = [9, ...WIPES];
const dash = (f: number) => DASHES.reduce((acc, d) => {
  const t = f - d;
  if (t < 0 || t > 30) return acc;
  return acc + Math.sin(Math.min(1, t / 30) * Math.PI) * 70 * Math.exp(-t / 22);
}, 0);

/** The gift, seeked to an always-increasing frame (60 fps Lottie, 180-frame cycle, real speed). Seeked twice so lottie-web
 * never keeps a stale state. */
const Board: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still === undefined ? (f * 2) % 180 : still;
  const {x, y, size, disc} = place(f);
  const d = still === undefined ? dash(f) + Math.sin(f / 20) * 10 : 0;
  const bx = x + d * DX;
  const by = y + d * DY;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  const trail = Math.min(1, dash(f) / 45);
  return (
    <>
      {/* gold disc behind the board */}
      <div style={{position: 'absolute', left: x - disc, top: y - disc, width: disc * 2, height: disc * 2, borderRadius: '50%',
        background: `radial-gradient(circle at 38% 32%, ${mix(GOLD, '#ffffff', 0.25)} 0%, ${GOLD} 55%, ${mix(GOLD, '#c47a12', 0.35)} 100%)`}} />
      {/* speed lines behind the board while it dashes */}
      {trail > 0.02 && [-1, 0, 1].map((k) => (
        <div key={k} style={{position: 'absolute', left: bx - 40 * DX + k * 70 * DY - 260, top: by - 40 * DY - k * 70 * DX - 6,
          width: 260 * trail, height: 12, borderRadius: 6, background: k === 0 ? CREAM : INK, opacity: 0.55 * trail,
          transformOrigin: '260px 6px', transform: `translateX(${260 * (1 - trail)}px) rotate(${ANG}deg)`}} />
      ))}
      <div style={{position: 'absolute', left: bx - size / 2, top: by - size / 2, width: size, height: size,
        filter: 'drop-shadow(0 26px 30px rgba(27,15,54,.32))'}}>
        <Freeze frame={target}>
          <Lottie animationData={data.gift} renderer="canvas" style={{width: size, height: size}}
            onAnimationLoaded={(a) => {
              anim.current = a;
              a.goToAndStop(target === 0 ? 1 : target - 1, true);
              a.goToAndStop(target, true);
            }} />
        </Freeze>
      </div>
    </>
  );
};

/** Four-segment progress strip under the account bar: tells the viewer there are four numbers. */
const Progress: React.FC<{f: number}> = ({f}) => {
  const s = scene(f);
  const dark = s === 2;
  return (
    <div style={{position: 'absolute', left: 70, top: 246, width: 800, display: 'flex', gap: 14}}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} style={{flex: 1, height: 10, borderRadius: 5,
          background: i <= s ? (dark ? GOLD : INK) : (dark ? 'rgba(255,248,236,.22)' : 'rgba(27,15,54,.16)')}} />
      ))}
    </div>
  );
};

const big = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 800, fontSize: size, color, lineHeight: 0.92, letterSpacing: -size * 0.035, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.05, whiteSpace: 'nowrap'});

const Pill: React.FC<{text: string; bg: string; color: string}> = ({text, bg, color}) => (
  <div style={{display: 'inline-block', ...body(40, color), background: bg, padding: '12px 22px 14px', borderRadius: 14, letterSpacing: 1}}>{text}</div>
);

/** One block of text. Enters whole (rise + fade, 8 frames), stays, fades out whole before the next wipe. */
const Block: React.FC<{f: number; at: number; out?: number; children: React.ReactNode}> = ({f, at, out, children}) => {
  const tin = at === 0 ? 1 : interpolate(f, [at, at + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const tout = out === undefined ? 1 : interpolate(f, [out - FADE, out], [1, 0], clamp);
  if (tin <= 0 || tout <= 0) return null;
  return <div style={{position: 'absolute', left: 70, top: 288, opacity: tin * tout, transform: `translateY(${(1 - tin) * 40}px)`}}>{children}</div>;
};

const Price: React.FC<{color: string; head?: boolean}> = ({color, head}) => (
  <div>
    {head && <Pill text="TELEGRAM NFT SOVG‘A IJARASI" bg={INK} color={CREAM} />}
    <div style={{...body(92, INK), marginTop: head ? 34 : 0}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 6}}>
      <div style={big(300, color)}>850</div>
      <div style={big(132, INK)}>so‘m</div>
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <Pill text="MUDDAT" bg={INK} color={CREAM} />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 34}}>
      <div style={big(270, INK)}>3–30</div>
      <div style={big(132, INK)}>kun</div>
    </div>
    <div style={{...body(84, INK), marginTop: 30}}>Profilingizda turadi</div>
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Pill text="SURGE BOARD" bg={GOLD} color={INK} />
    <div style={{...big(300, GOLD), marginTop: 34}}>0,5%</div>
    <div style={{...body(84, CREAM), marginTop: 30}}>Fried Egg belgisi</div>
  </div>
);

const Bot: React.FC<{f: number}> = ({f}) => {
  const b = spring({frame: f - BOT_IN, fps: 30, config: {damping: 14, stiffness: 160}});
  const l = interpolate(f, [LINK_IN, LINK_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <div style={{position: 'absolute', left: 70, top: 1300}}>
      {f >= BOT_IN && (
        <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 34px 10px 10px', borderRadius: 999,
          background: INK, opacity: Math.min(1, b * 1.4), transform: `translateY(${(1 - b) * 50}px) scale(${0.9 + 0.1 * b})`,
          transformOrigin: 'left center'}}>
          <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%'}} />
          <div style={body(54, GOLD)}>@ArendagaGiftBot</div>
        </div>
      )}
      {l > 0 && (
        <div style={{...body(46, INK), marginTop: 20, marginLeft: 12, opacity: l, transform: `translateY(${(1 - l) * 24}px)`}}>
          ↑ Havola profilda
        </div>
      )}
    </div>
  );
};

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: BG[0], overflow: 'hidden'}}>
      <Field f={f} />
      <Board data={data} f={f} />
      <Progress f={f} />
      <Block f={f} at={TEXT_IN[0]} out={WIPES[0]}><Price color={VIOLET} head /></Block>
      <Block f={f} at={TEXT_IN[1]} out={WIPES[1]}><Term /></Block>
      <Block f={f} at={TEXT_IN[2]} out={WIPES[2]}><Rare /></Block>
      <Block f={f} at={TEXT_IN[3]}><Price color={VIOLET} head /></Block>
      <Bot f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {DASHES.map((d, i) => (
        <Sequence key={d} from={Math.max(0, d - 2)}><Audio src={staticFile('audio/slipstream.wav')} volume={i === 0 ? 0.3 : 0.2} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/silk.wav')} volume={0.1} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: BG[0], overflow: 'hidden'}}>
      <Field f={0} />
      <Board data={data} f={0} still={0} />
      <Progress f={0} />
      <Block f={0} at={0}><Price color={VIOLET} head /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
