import {expect,it} from 'vitest';
import {transitionExecution,type ExecutionProgress} from '../../shared/student-execution';
import type {Prescription} from '../../shared/workouts';
import {silentYoutubeDocument} from '../../src/features/personal/silent-youtube';
const item={id:'p',exerciseId:'e',series:[{sets:2,repetitions:'10',restSeconds:60}],restSeconds:90} as Prescription;
const initial=():ExecutionProgress=>({prescription:'test',date:'2026-12-11',completedSets:[0],version:0});
it('registro manual confirma uma série atomicamente, preserva prescrição, carga e idempotência',()=>{
 const command={action:'start' as const,skipRest:true,revision:1,version:0,operationId:'manual-operation',repetitions:9};
 const result=transitionExecution(item,initial(),command,1000,[12],true,45);
 expect(result.pending).toBeNull();expect(result.completedSets).toEqual([1]);expect(result.loadSamples).toEqual([[12]]);expect(result.repetitionSamples).toEqual([[9]]);expect(item.series[0].restSeconds).toBe(60);
 expect(transitionExecution(item,result,command,2000,[99],true)).toEqual(result);
 expect(transitionExecution(item,initial(),{...command,skipRest:false},1000,[12],true).pending?.durationMs).toBe(60000);
 expect(()=>transitionExecution(item,result,{...command,operationId:'outdated-command'},2000,[12],true)).toThrow();
});
it('registro manual mantém as etapas do drop-set e permite desfazer somente a série confirmada',()=>{
 const drop={...item,dropSet:{stages:[{repetitions:'10',load:12},{repetitions:'8',load:8}]}} as Prescription;
 const first=transitionExecution(drop,initial(),{action:'start',skipRest:true,revision:1,version:0,operationId:'manual-drop-one'},1000,[12],true);
 expect(first.dropStage).toBe(1);expect(first.completedSets).toEqual([0]);
 const second=transitionExecution(drop,first,{action:'start',skipRest:true,revision:1,version:1,operationId:'manual-drop-two'},2000,[12],true);expect(second.completedSets).toEqual([1]);expect(second.pending).toBeNull();
 expect(transitionExecution(drop,second,{action:'undo',revision:1,version:2,operationId:'manual-drop-undo'},3000,[],true).completedSets).toEqual([0]);
});
it('player YouTube oferece apenas play/pause, silencia ao ficar pronto e bloqueia interação com o iframe',()=>{
 const html=silentYoutubeDocument('https://www.youtube-nocookie.com/embed/M7lc1UVf-VE','https://app.test',true);
 for(const value of ['autoplay:1','mute:1','controls:0','disablekb:1','player.mute()','player.setVolume(0)','pointer-events:none',"frame.setAttribute('aria-hidden','true')",'frame.tabIndex=-1','player.pauseVideo()','player.playVideo()','showPoster(true)','showPoster(false)'])expect(html).toContain(value);
 expect(html).not.toContain('unMute');
});
