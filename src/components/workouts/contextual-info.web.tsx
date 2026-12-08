import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';

/** Portal para que a ajuda não seja cortada pelo carrossel nem altere sua altura. */
export function ContextualInfo({ label, text }: { label: string; text: string; context?: string }) {
  const t = useTheme(), anchor = useRef<HTMLButtonElement>(null), bubble = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false), [position, setPosition] = useState({ left: 8, top: 8 }), pinned = useRef(false);
  const hide = useCallback(() => { pinned.current = false; setOpen(false); }, []);
  function show() { const r = anchor.current?.getBoundingClientRect(); if (!r) return; setPosition({ left: Math.max(8, Math.min(r.right - 260, innerWidth - 276)), top: Math.max(8, Math.min(r.bottom + 6, innerHeight - 160)) }); setOpen(true); }
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!anchor.current?.contains(e.target as Node) && !bubble.current?.contains(e.target as Node)) hide(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); hide(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', key, true);
    const scroll = hide; window.addEventListener('resize', scroll); window.addEventListener('scroll', scroll, true);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key, true); window.removeEventListener('resize', scroll); window.removeEventListener('scroll', scroll, true); };
  }, [open, hide]);
  return <><button ref={anchor} type="button" aria-label={label} aria-expanded={open} onPointerEnter={e => { if (e.pointerType === 'mouse') show(); }} onPointerLeave={e => { if (e.pointerType === 'mouse' && !bubble.current?.contains(e.relatedTarget as Node)) hide(); }} onFocus={show} onBlur={e => { if (!bubble.current?.contains(e.relatedTarget as Node)) hide(); }} onClick={() => { if (pinned.current && open) { hide(); } else { show(); pinned.current = true; } }} style={{ width: 44, height: 44, padding: 0, border: 0, background: 'transparent', color: t.accent, cursor: 'pointer', font: `bold 14px ${Fonts.sans}`, flexShrink: 0 }}><span style={{ display: 'inline-flex', width: 16, height: 16, border: '1px solid currentColor', borderRadius: '50%', alignItems: 'center', justifyContent: 'center' }}>i</span></button>
    {open && createPortal(<div ref={bubble} role="tooltip" onPointerLeave={hide} style={{ position: 'fixed', ...position, width: 'min(260px, calc(100vw - 16px))', boxSizing: 'border-box', zIndex: 10000, border: `1px solid ${t.controlBorder}`, borderRadius: 10, padding: 12, color: t.text, background: t.backgroundSelected, font: `12px/18px ${Fonts.sans}`, boxShadow: `0 4px 16px ${t.overlay}` }}>{text}</div>, document.body)}</>;
}
