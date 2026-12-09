import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '@/hooks/use-theme';

const flipStyles=`.exercise-flip-rotor{position:relative;width:100%;transform-style:preserve-3d;transition:transform 480ms cubic-bezier(.22,.75,.25,1)}.exercise-flip-rotor[data-flipped=true]{transform:rotateY(180deg)}.exercise-flip-face{position:absolute;top:0;left:0;width:100%;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:12px;box-sizing:border-box}.exercise-flip-face[data-side=back]{transform:rotateY(180deg)}.exercise-flip-halo{position:absolute;inset:0;border-radius:12px;pointer-events:none;opacity:0}.exercise-flip-halo[data-rotating=true]{animation:exercise-flip-light 480ms ease-in-out}@keyframes exercise-flip-light{0%,100%{opacity:0}50%{opacity:.8}}@media(prefers-reduced-motion:reduce){.exercise-flip-rotor{transition:none}.exercise-flip-halo{animation:none!important}}`;

export function ExerciseFlip({flipped,front,back}:{flipped:boolean;front:ReactNode;back:ReactNode}){
 const t=useTheme(),outer=useRef<HTMLDivElement>(null),[height,setHeight]=useState<number>(),[rotating,setRotating]=useState(false),initial=useRef(true);
 useEffect(()=>{if(initial.current){initial.current=false;return;}if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){queueMicrotask(()=>setRotating(false));return;}const focus=document.activeElement;if(focus instanceof HTMLElement&&outer.current?.contains(focus))focus.blur();const frame=requestAnimationFrame(()=>setRotating(true));const timer=setTimeout(()=>{setRotating(false);outer.current?.querySelector<HTMLButtonElement>('[data-flip-active="true"] [data-flip-toggle]')?.focus({preventScroll:true});},500);return()=>{cancelAnimationFrame(frame);clearTimeout(timer);};},[flipped]);
 useEffect(()=>{const active=outer.current?.querySelector<HTMLElement>('[data-flip-active="true"]');if(!active)return;const measure=()=>setHeight(active.offsetHeight),observer=new ResizeObserver(measure);observer.observe(active);measure();return()=>observer.disconnect();},[flipped]);
 return <div ref={outer} data-testid="exercise-flip" data-flipped={flipped} aria-busy={rotating} style={{position:'relative',width:'100%',perspective:1100,height,isolation:'isolate'}}>
  <style>{flipStyles}</style>
  <div className="exercise-flip-rotor" data-testid="exercise-flip-rotor" data-flipped={flipped} style={{pointerEvents:rotating?'none':undefined}}>
   {[[false,front],[true,back]].map(([side,content],i)=><div key={i} className="exercise-flip-face" data-side={side?'back':'front'} data-flip-active={flipped===side} aria-hidden={flipped!==side} inert={flipped!==side} style={{background:t.background,padding:12,border:'1px solid '+t.accent,boxShadow:'inset 0 1px 12px '+t.brand+'15'}}>{content as ReactNode}<div className="exercise-flip-halo" data-rotating={rotating} style={{background:`linear-gradient(90deg,transparent 86%,${t.brand}88)`,boxShadow:`4px 0 16px ${t.brand}55`}}/></div>)}
  </div>
 </div>;
}
