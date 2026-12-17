import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react';
import { Sprout } from 'lucide-react';

/* ---------- Loading screen ---------- */
export const LoadingScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const c = animate(0, 100, { duration: 1.6, ease: [0.65, 0, 0.35, 1], onUpdate: (v) => setPct(Math.round(v)), onComplete: () => setTimeout(onDone, 250) });
    return () => c.stop();
  }, [onDone]);
  return (
    <motion.div
      role="status"
      aria-label="Loading CropYield AI"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#06180f] text-white"
      exit={{ clipPath: 'inset(0 0 100% 0)' }}
      initial={{ clipPath: 'inset(0 0 0% 0)' }}
      transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="absolute inset-0 rounded-full border border-[#c6f432]/50" style={{ animation: 'cy-pulse-ring 2s ease-out infinite' }} />
        <span className="absolute inset-0 rounded-full border border-[#c6f432]/50" style={{ animation: 'cy-pulse-ring 2s ease-out .9s infinite' }} />
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-[#c6f432] to-[#10b981] text-[#06180f]">
          <Sprout className="h-10 w-10" />
        </motion.div>
      </div>
      <p className="font-display mt-8 text-2xl font-bold tracking-tight">CropYield <span className="text-[#c6f432]">AI</span></p>
      <div className="mt-5 h-[3px] w-56 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-[#10b981] to-[#c6f432]" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-3 font-mono text-xs tabular-nums text-emerald-200/70">Calibrating field models {pct}%</p>
    </motion.div>
  );
};

/* ---------- Magnetic wrapper: nudges its child toward the cursor ---------- */
export const Magnetic: React.FC<{ children: React.ReactNode; strength?: number; className?: string }> = ({ children, strength = 0.3, className }) => {
  const ref = useRef<HTMLDivElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  const onMove = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => { x.set(0); y.set(0); };
  return (
    <motion.div ref={ref} style={{ x, y }} onPointerMove={onMove} onPointerLeave={reset} className={`inline-block ${className ?? ''}`}>
      {children}
    </motion.div>
  );
};

/* ---------- Animated number (counts up when visible) ---------- */
export const AnimatedNumber: React.FC<{ value: number; decimals?: number; className?: string }> = ({ value, decimals = 0, className }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, value, { duration: 1.4, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [inView, value]);
  return <span ref={ref} className={`tabular-nums ${className ?? ''}`}>{shown.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</span>;
};

/* ---------- Confidence / score ring (0-1) ---------- */
export const ScoreRing: React.FC<{ value: number; size?: number; label: string; dark?: boolean }> = ({ value, size = 132, label, dark }) => {
  const v = Math.max(0, Math.min(1, value));
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label} ${(v * 100).toFixed(1)} percent`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? 'rgba(255,255,255,.14)' : 'rgba(6,24,15,.1)'} strokeWidth="8" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#cy-ring)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v) }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1], delay: 0.3 }} />
        <defs><linearGradient id="cy-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c6f432" /><stop offset="1" stopColor="#10b981" /></linearGradient></defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-display text-2xl font-bold tabular-nums ${dark ? 'text-white' : 'text-[#06180f]'}`}>{(v * 100).toFixed(1)}</span>
        <span className={`text-[10px] ${dark ? 'text-emerald-200/70' : 'text-slate-500'}`}>{label}</span>
      </div>
    </div>
  );
};

/* ---------- Parallax image layer ---------- */
export const ParallaxImage: React.FC<{ src: string; alt?: string; className?: string; range?: number }> = ({ src, alt = '', className, range = 120 }) => {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 800], [0, range]);
  const scale = useTransform(scrollY, [0, 800], [1.08, 1.25]);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <motion.img src={src} alt={alt} referrerPolicy="no-referrer" onError={() => setFailed(true)} style={{ y, scale }} className={`absolute inset-0 h-full w-full object-cover ${className ?? ''}`} />;
};

/* ---------- Text reveal: words rise out of a mask ---------- */
export const RevealText: React.FC<{ text: string; className?: string; delay?: number; as?: 'h1' | 'h2' | 'p' }> = ({ text, className, delay = 0, as = 'h1' }) => {
  const Tag = motion[as];
  return (
    <Tag className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true" className="mr-[0.22em] inline-block overflow-hidden align-bottom pb-[0.06em]">
          <motion.span className="inline-block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.9, delay: delay + i * 0.07, ease: [0.22, 1, 0.36, 1] }}>{w}</motion.span>
        </span>
      ))}
    </Tag>
  );
};
