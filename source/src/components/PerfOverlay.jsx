// Frame-rate counter (optional) and a one-time notice when the browser draws with the integrated GPU.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/useStore.js';
import { gpuName, isIntegratedGpu } from '../render/gfx.js';

/** How to put the browser on the gaming card. A page cannot do it, nor open a browser's own settings: hence the button that copies the address. */
export function GpuSteps() {
  const [copied, setCopied] = useState(false);
  const edge = /\bEdg\//.test(navigator.userAgent), firefox = /firefox/i.test(navigator.userAgent), name = edge ? 'Edge' : 'Chrome', url = `${edge ? 'edge' : 'chrome'}://flags/#force-high-performance-gpu`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* clipboard blocked: the address can be selected by hand */ } };
  const settings = <>Windows <b>Settings → System → Display → Graphics</b>: choose your browser (or add it with <i>Browse</i>), <i>Options</i>, <b>High performance</b>. Then close <b>every</b> browser window and open the site again.</>;
  if (firefox) return <p>{settings}</p>;
  return (
    <>
      <ol className="ml-4 list-decimal space-y-1">
        <li>Open a new tab and paste this address: <code className="select-all break-all text-gold-soft">{url}</code> <button type="button" onClick={copy} className="hud-btn !min-h-[26px] !px-2 !text-[11px]">{copied ? 'Copied' : 'Copy'}</button></li>
        <li>Set <b>Force High Performance GPU</b> to <b>Enabled</b>.</li>
        <li>Press <b>Relaunch</b> at the bottom of that page, then open this site again.</li>
      </ol>
      <p className="mt-1.5">If {name} has no such switch: {settings}</p>
    </>
  );
}

function GpuNotice() {
  const isMobile = useStore((s) => s.isMobile);
  const [gpu, setGpu] = useState('');
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('tow.igpu.dismissed.2') === '1'; } catch { return false; } });
  useEffect(() => { if (!isMobile) setGpu(gpuName()); }, [isMobile]);
  if (hidden || isMobile || !isIntegratedGpu(gpu) || !/windows/i.test(navigator.userAgent)) return null;
  const close = () => { setHidden(true); try { localStorage.setItem('tow.igpu.dismissed.2', '1'); } catch { /* storage blocked */ } };
  return (
    <div className="glass-solid fixed left-1/2 top-[var(--below-header)] z-[85] w-[min(560px,94vw)] -translate-x-1/2 px-4 py-3.5 text-[12px] leading-snug text-slate-300" role="alert">
      <div className="mb-1.5 flex items-start justify-between gap-3">
        <b className="pt-1 text-[13px] text-gold-soft">The browser is using the integrated graphics chip</b>
        <button className="icon-btn !h-8 !min-h-[32px] !w-8 !min-w-[32px] flex-none" onClick={close} aria-label="Dismiss"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
      <p className="mb-1.5 text-slate-400">It reports <i>{gpu.replace(/^ANGLE \(|\)$/g, '')}</i>. On laptops with two graphics chips the browser normally stays on the power-saving one, whatever a website asks for. To use your gaming card:</p>
      <GpuSteps />
    </div>
  );
}

function FpsMeter() {
  const [txt, setTxt] = useState('');
  const raf = useRef(0);
  useEffect(() => {
    let last = performance.now(), frames = 0, acc = 0, worst = 0, t0 = last;
    const loop = (now) => {
      const d = now - last; last = now; frames++; acc += d; worst = Math.max(worst, d);
      if (now - t0 > 500) {
        const r = window.__towRender;
        const res = r ? ` · ${r.w}×${r.h} (${Math.round(r.scale * 100)}%)${r.gpu ? ` · graphics card ${r.gpu.toFixed(1)} ms` : ''}` : '';
        setTxt(`${Math.round((frames * 1000) / acc)} fps · ${(acc / frames).toFixed(1)} ms · worst ${worst.toFixed(0)} ms${res}`);
        frames = 0; acc = 0; worst = 0; t0 = now;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  return <div className="pointer-events-none fixed bottom-[calc(var(--timeline-collapsed)+var(--safe-b)+8px)] left-3 z-[90] rounded-md bg-black/70 px-2 py-1 font-mono text-[11px] text-lime-300">{txt}</div>;
}

export default function PerfOverlay() {
  const fps = useStore((s) => s.gfx.fpsCounter === 'on');
  return (<>{fps && <FpsMeter />}<GpuNotice /></>);
}
