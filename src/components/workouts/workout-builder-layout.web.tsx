import type { WorkoutBuilderLayoutProps } from './workout-builder-layout';
import { useLayoutEffect, useRef } from 'react';
export function WorkoutBuilderLayout({ children, panel, open }: WorkoutBuilderLayoutProps) {
  const panelRef = useRef<HTMLElement>(null);
  const hasPanel = !!panel;
  useLayoutEffect(() => {
    const node = panelRef.current;
    if (!node || !hasPanel) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = Math.max(104, node.getBoundingClientRect().top);
        node.style.height = `${Math.max(280, window.innerHeight - top - 16)}px`;
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node.parentElement!);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [hasPanel]);
  return <div className="workout-builder" data-open={open} data-enabled={hasPanel}>
    <style>{`
      .workout-builder {display:grid;grid-template-columns:minmax(0,1fr) 0px;gap:0;align-items:start;transition:grid-template-columns 300ms ease,gap 300ms ease}
      .workout-builder[data-open=true] {grid-template-columns:minmax(0,1fr) 390px;gap:24px}
      .workout-builder[data-enabled=false] {display:block}
      .workout-builder[data-enabled=false] .workout-builder-panel {display:none}
      .workout-builder-library {min-width:0}
      .workout-builder-panel {position:sticky;top:16px;min-width:0;height:calc(100dvh - 120px);overflow:hidden;opacity:0;transform:translateX(24px);transition:opacity 250ms ease,transform 300ms ease;visibility:hidden}
      .workout-builder[data-open=true] .workout-builder-panel {opacity:1;transform:translateX(0);visibility:visible}
      .workout-builder-panel [data-testid="composition-new-exercise"] {animation:workout-item-enter 220ms ease-out}
      @keyframes workout-item-enter {from {opacity:0;transform:translateY(6px)} to {opacity:1;transform:translateY(0)}}
      @media(prefers-reduced-motion:reduce){.workout-builder,.workout-builder-panel{transition:none}.workout-builder-panel [data-testid="composition-new-exercise"]{animation:none}}
    `}</style>
    <div className="workout-builder-library">{children}</div>
    <aside ref={panelRef} className="workout-builder-panel" aria-label="Composição do treino" aria-hidden={!open} inert={!open}>{panel}</aside>
  </div>;
}
