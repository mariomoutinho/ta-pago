import {expect,it} from 'vitest';
import {recommendWorkout,type SequenceEvent} from '../../shared/training-session';
const event=(id:string,workoutId:string,date:string,performedAt=date+'T12:00:00Z'):SequenceEvent=>({id,workoutId,completedOn:date,performedAt,createdAt:'2026-12-09T22:00:00Z'});
it('C, B, C, A mantém A pendente e depois sugere B',()=>{
 const ids=['A','B','C'],events:SequenceEvent[]=[];expect(recommendWorkout(ids,events)?.workoutId).toBe('A');
 for(const [index,id] of ['C','B','C','A'].entries()){events.push(event('event-'+index,id,`2026-12-0${index+1}`));expect(recommendWorkout(ids,events)?.workoutId).toBe(index===3?'B':'A');}
});
it('ABCD sugere D se for o treino realizado há mais tempo',()=>{
 const events=[event('d','D','2026-11-01'),event('a','A','2026-12-01'),event('b','B','2026-12-02'),event('c','C','2026-12-03')];
 expect(recommendWorkout(['A','B','C','D'],events)?.workoutId).toBe('D');
});
it('inserção retroativa usa a data realizada, não a data da postagem',()=>{
 const events=[event('a','A','2026-12-01'),event('b','B','2026-12-02'),event('c','C','2026-12-03'),event('a-old','A','2026-10-01')];
 expect(recommendWorkout(['A','B','C'],events.reverse())?.workoutId).toBe('A');
});
it('no mesmo dia usa o horário realizado; empates e ausência seguem a ordem da rotina',()=>{
 const events=[event('c','C','2026-12-01','2026-12-01T08:00:00Z'),event('a','A','2026-12-01','2026-12-01T09:00:00Z'),event('b','B','2026-12-01','2026-12-01T10:00:00Z')];
 expect(recommendWorkout(['A','B','C'],events)?.workoutId).toBe('C');
 expect(recommendWorkout(['B','A','C'],events.map(value=>({...value,performedAt:'2026-12-01T08:00:00Z'})))?.workoutId).toBe('B');
 expect(recommendWorkout(['B','A','C'],[])?.workoutId).toBe('B');
});
it('ignora IDs fora da rotina e eventos repetidos, com suporte a treino único',()=>{
 const value=event('a','A','2026-12-01');
 expect(recommendWorkout(['A'],[value,value,event('outside','B','2026-12-02')])).toEqual({workoutId:'A',cycles:1});expect(recommendWorkout([],[])).toBeNull();
});
