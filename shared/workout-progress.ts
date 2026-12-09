import type { Prescription } from './workouts';
export const totalPrescribedSets = (items: Prescription[]) => items.reduce((sum,item)=>sum+prescribedSets(item).reduce((n,count)=>n+count,0),0);
export const prescribedSets = (item: Pick<Prescription,'series'|'sets'>): number[] => item.series.length ? item.series.map(row=>row.sets) : [item.sets ?? 1];
export const exerciseFinished = (sets: number[], completed: number[]) => sets.length > 0 && sets.every((total,i)=>(completed[i]??0)>=total);
