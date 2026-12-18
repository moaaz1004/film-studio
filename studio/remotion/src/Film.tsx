import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export type SceneProps = {
  plate: string;
  words: string[];
  start: number;
  dur: number;
  zoom?: number;
  dim?: number;
  subtitleTop?: number;
  big?: string[];
  bigTop?: number;
  cap?: string;
  capTop?: number;
  bubbles?: boolean;
  hero?: {src: string; x: number; y: number; s: number; rise?: number};
  school?: {src?: string; x: number; y: number; s: number; op: number}[];
};

export type FilmProps = {
  scenes: SceneProps[];
  lead: number;
  tail: number;
  total: number;
  ink?: string;
  cream?: string;
  fontFile?: string;
  fontFamily?: string;
  fontSize?: number;
  grade?: string;
};

const DEFAULTS = {
  ink: '#1e150e',
  cream: '#f7ead0',
  fontFile: 'fonts/BalooFull.ttf',
  fontFamily: 'StudioArabic',
  fontSize: 84,
  grade: '#c9a25e',
};

const mulberry32 = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const Subtitle: React.FC<{words: string[]; hi: number; opacity: number; top: number; props: FilmProps}> = ({
  words,
  hi,
  opacity,
  top,
  props,
}) => {
  const cream = props.cream ?? DEFAULTS.cream;
  return (
    <div
      style={{
        position: 'absolute',
        top,
        width: '100%',
        textAlign: 'center',
        direction: 'rtl',
        fontFamily: `${props.fontFamily ?? DEFAULTS.fontFamily}, sans-serif`,
        fontWeight: 800,
        fontSize: props.fontSize ?? DEFAULTS.fontSize,
        lineHeight: 1.32,
        padding: '0 54px',
        color: cream,
        WebkitTextStroke: `9px ${props.ink ?? DEFAULTS.ink}`,
        paintOrder: 'stroke fill',
        textShadow: '0 10px 18px rgba(0,0,0,0.55)',
        opacity,
      }}
    >
      {words.map((w, i) => (
        <span key={i} style={{color: i === hi ? '#ffffff' : cream}}>
          {w}{' '}
        </span>
      ))}
    </div>
  );
};

export const Film: React.FC<FilmProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const scenes = props.scenes ?? [];

  let idx = 0;
  for (let i = 0; i < scenes.length; i++) if (t >= scenes[i].start) idx = i;
  const sc = scenes[idx];
  const prev = idx > 0 ? scenes[idx - 1] : null;
  if (!sc) return <AbsoluteFill style={{backgroundColor: '#000'}} />;

  const local = Math.min(sc.dur, Math.max(0, t - sc.start));
  const prog = sc.dur > 0 ? Math.min(1, local / sc.dur) : 0;
  const fade = idx === 0 ? Math.min(1, t / 0.8) : Math.min(1, local / 0.6);
  const globalFade = Math.min(1, t / 0.7) * Math.min(1, (props.total - t) / 1.0);

  const rnd = mulberry32(11);
  const bubbles = [];
  const bubbleCount = sc.bubbles === false ? 0 : 26;
  for (let i = 0; i < bubbleCount; i++) {
    const bx = 60 + rnd() * 960;
    const speed = 18 + rnd() * 40;
    const start = rnd() * 1920;
    const r = 2.5 + rnd() * 7;
    const y = ((start - speed * t) % 2000 + 2000) % 2000;
    bubbles.push(
      <g key={i} opacity={0.35 + 0.2 * Math.sin(t * 2 + i)}>
        <circle cx={bx} cy={y} r={r} fill="none" stroke="#fff8dc" strokeWidth={1.3} opacity={0.5} />
        <circle cx={bx - r * 0.3} cy={y - r * 0.35} r={r * 0.28} fill="#fff" opacity={0.5} />
      </g>
    );
  }

  const hero = sc.hero;
  const heroY = hero ? (hero.rise ? hero.y - hero.rise * prog : hero.y) : 0;

  return (
    <AbsoluteFill style={{backgroundColor: '#120d08', overflow: 'hidden'}}>
      <style>{`@font-face{font-family:'${props.fontFamily ?? DEFAULTS.fontFamily}';src:url(${staticFile(
        props.fontFile ?? DEFAULTS.fontFile
      )}) format('truetype');font-weight:400 800;}`}</style>

      <AbsoluteFill style={{opacity: globalFade}}>
        <AbsoluteFill style={{opacity: fade}}>
          <Img
            src={staticFile(sc.plate)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${(sc.zoom ?? 1.04) + 0.02 * prog}) translate(${2 * Math.sin(t * 0.3)}px, ${-6 * prog}px)`,
            }}
          />
        </AbsoluteFill>

        {prev && fade < 1 && (
          <AbsoluteFill style={{opacity: 1 - fade}}>
            <Img
              src={staticFile(prev.plate)}
              style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${prev.zoom ?? 1.04})`}}
            />
          </AbsoluteFill>
        )}

        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          {bubbles}
          <rect width={1080} height={1920} fill={props.grade ?? DEFAULTS.grade} opacity={0.06} />
          <rect width={1080} height={1920} fill="url(#vig)" />
          <defs>
            <radialGradient id="vig" cx="50%" cy="44%" r="72%">
              <stop offset="58%" stopColor="#000" stopOpacity={0} />
              <stop offset="100%" stopColor="#000" stopOpacity={0.45} />
            </radialGradient>
          </defs>
        </svg>

        {(sc.school ?? []).map((f, i) => (
          <Img
            key={i}
            src={staticFile(f.src ?? 'assets/grey.png')}
            style={{
              position: 'absolute',
              left: f.x + 12 * Math.sin(t * 0.7 + i),
              top: f.y + 9 * Math.cos(t * 0.6 + i),
              width: 760 * f.s,
              opacity: f.op,
              transform: `rotate(${-5 + 4 * Math.sin(t * 0.5 + i)}deg)`,
            }}
          />
        ))}

        {hero && (
          <Img
            src={staticFile(hero.src)}
            style={{
              position: 'absolute',
              left: hero.x + 9 * Math.sin(t * 0.8),
              top: heroY + 11 * Math.cos(t * 0.65),
              width: 900 * hero.s,
              transform: `rotate(${-2 + 3 * Math.sin(t * 0.6)}deg) scale(${1 + 0.012 * Math.sin(t * 2.1)}, ${1 - 0.012 * Math.sin(t * 2.1)})`,
              filter: 'drop-shadow(0 26px 30px rgba(0,0,0,0.45))',
            }}
          />
        )}

        {(sc.dim ?? 0) > 0 && <AbsoluteFill style={{backgroundColor: `rgba(10,7,4,${sc.dim})`}} />}

        {sc.big && sc.big.length > 0 ? (
          <div
            style={{
              position: 'absolute',
              top: sc.bigTop ?? 1210,
              width: '100%',
              textAlign: 'center',
              direction: 'rtl',
              fontFamily: `${props.fontFamily ?? DEFAULTS.fontFamily}, sans-serif`,
              fontWeight: 800,
              fontSize: 132,
              lineHeight: 1.2,
              padding: '0 44px',
              color: props.cream ?? DEFAULTS.cream,
              WebkitTextStroke: `12px ${props.ink ?? DEFAULTS.ink}`,
              paintOrder: 'stroke fill',
              textShadow: '0 12px 22px rgba(0,0,0,0.6)',
              opacity: Math.min(1, local / 0.3),
            }}
          >
            {sc.big.map((w, i) => {
              const hi = Math.min(sc.big!.length - 1, Math.floor(prog * sc.big!.length));
              return (
                <span
                  key={i}
                  style={{
                    color: i === hi ? '#ffffff' : props.cream ?? DEFAULTS.cream,
                  }}
                >
                  {w}{'\u00A0'}
                </span>
              );
            })}
          </div>
        ) : null}

        {sc.cap ? (
          <div
            style={{
              position: 'absolute',
              top: sc.capTop ?? 1470,
              width: '100%',
              textAlign: 'center',
              direction: 'rtl',
              fontFamily: `${props.fontFamily ?? DEFAULTS.fontFamily}, sans-serif`,
              fontWeight: 700,
              fontSize: 46,
              lineHeight: 1.4,
              padding: '0 70px',
              color: props.cream ?? DEFAULTS.cream,
              WebkitTextStroke: `7px ${props.ink ?? DEFAULTS.ink}`,
              paintOrder: 'stroke fill',
              opacity: Math.min(1, local / 0.35),
            }}
          >
            {sc.cap}
          </div>
        ) : null}

        {!sc.big && !sc.cap && sc.words?.length > 0 && (
          <Subtitle
            words={sc.words}
            hi={Math.min(sc.words.length - 1, Math.floor(prog * sc.words.length))}
            opacity={Math.min(1, local / 0.35)}
            top={sc.subtitleTop ?? 1090}
            props={props}
          />
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
