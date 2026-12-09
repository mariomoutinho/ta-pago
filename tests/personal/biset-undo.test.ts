import {expect,it} from 'vitest';
import {prescriptionSchema} from '../../shared/workouts';
import {undoBisetExecution,type ExecutionProgress} from '../../shared/student-execution';
import {bisetUndoControl,bisetUndoRound} from '../../shared/training-methods';
const items=['a','b'].map(id=>({...prescriptionSchema.parse({exerciseId:id,groupId:'bi',groupCompletionMode:'individual',combination:{method:'bi-set',name:'Bi-set',sets:3,internalRestSeconds:0,restSeconds:60},series:[{sets:3,repetitions:'8-12',restSeconds:0}]}),id}));
const value=(count:number):ExecutionProgress=>({prescription:'',date:'2026-12-09',version:3,completedSets:[count],pending:null,loadSamples:[[20,25].slice(0,count)],repetitionSamples:[[10,9].slice(0,count)]});
const command={action:'undo' as const,revision:1,version:3,operationId:'undo-biset-test',undoGroup:[{id:'a',version:3},{id:'b',version:3}]};
it('desfaz uma rodada inteira preservando a série anterior e suas amostras',()=>{
 const progress={a:value(2),b:value(2)},next=undoBisetExecution(items,progress,command,1000);
 for(const id of ['a','b'])expect(next[id]).toMatchObject({completedSets:[1],loadSamples:[[20]],repetitionSamples:[[10]],version:4,lastOperation:command.operationId});
 expect(progress.a.completedSets).toEqual([2]);expect(progress.b.completedSets).toEqual([2]);
});
it('desfaz apenas a rodada incompleta sem retirar a série anterior do outro exercício',()=>{
 const progress={a:value(2),b:value(1)},next=undoBisetExecution(items,progress,command,1000);
 expect(bisetUndoRound(items,progress).map(item=>item.id)).toEqual(['a']);expect(next.a.completedSets).toEqual([1]);expect(next.b).toBe(progress.b);
});
it('recusa versão divergente e descanso pendente sem alterar nenhum participante',()=>{
 const progress={a:value(2),b:value(2)},before=JSON.stringify(progress);
 expect(()=>undoBisetExecution(items,progress,{...command,undoGroup:[{id:'a',version:3},{id:'b',version:2}]},1000)).toThrow('Atualize o treino');
 expect(JSON.stringify(progress)).toBe(before);
 const pending={...progress,c:{...progress.b,pending:{id:'rest',row:0,next:[3],load:null,durationMs:1000,deadline:2000,pausedMs:null,kind:'series' as const}}};
 expect(()=>undoBisetExecution(items,pending,command,1000)).toThrow('Encerre o descanso');
});
it('cancela o descanso da rodada e desfaz o primeiro exercício sem retirar a rodada anterior',()=>{
 const progress={a:value(2),b:{...value(1),pending:{id:'rest',row:0,next:[2],load:25,durationMs:1000,deadline:2000,pausedMs:null,kind:'series' as const}}};
 const next=undoBisetExecution(items,progress,command,1000);
 expect(next.a.completedSets).toEqual([1]);expect(next.b.completedSets).toEqual([1]);expect(next.b.pending).toBeNull();expect(next.b.loadSamples).toEqual([[20]]);
});
it('preserva marcação individual de preparação e combinações livres',()=>{
 expect(bisetUndoControl(items)).toBe(true);expect(bisetUndoControl(items.map(item=>({...item,stage:'preparation' as const})))).toBe(false);
 expect(bisetUndoControl(items.map(item=>({...item,combination:null})))).toBe(false);
 expect(bisetUndoControl(items.map(item=>({...item,combination:null,groupCompletionMode:'together' as const})))).toBe(true);
 expect(bisetUndoRound(items,{a:value(0),b:value(0)})).toEqual([]);
});
