import type { Db } from './db';
import { calendarMonthSchema, monthRange, type StudentCalendar } from '../shared/student-calendar';
import { brazilToday } from '../shared/notifications';
type Person = { id: string; accountId: string | null; linkStatus: string };
type Aggregate = { studentId?: string; accountId?: string | null; date?: string; count?: bigint | number; lastDate?: string | null };
/** Somente fichas já autorizadas; seis consultas agrupadas para qualquer tamanho de carteira. */
export async function attendanceCalendars(db: Db, students: Person[], input: unknown, today = brazilToday()): Promise<Map<string,StudentCalendar>> {
 const month=calendarMonthSchema.parse(input),range=monthRange(month),cutoff=new Date(today+'T12:00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-27);
 const since=cutoff.toISOString().slice(0,10),monthEnd=range.end<today?range.end:today;
 const accounts=[...new Set(students.filter(s=>s.linkStatus==='active'&&s.accountId).map(s=>s.accountId!))],manual=students.filter(s=>s.linkStatus!=='active'||!s.accountId).map(s=>s.id);
 const placeholders=(values:string[])=>values.map(()=>'?').join(',');
 const grouped=(sql:string,parameters:unknown[])=>db.$queryRawUnsafe<Aggregate[]>(sql,...parameters);
 const window=(column:string)=>`((${column}>=? AND ${column}<=?) OR (${column}>=? AND ${column}<=?))`,periods=[range.start,monthEnd,since,today];
 const owners=[...(accounts.length?[`s.accountId IN (${placeholders(accounts)})`]:[]),...(manual.length?[`s.id IN (${placeholders(manual)})`]:[])];
 const legacyBase=` FROM WorkoutCompletion c JOIN Workout w ON w.id=c.workoutId JOIN WorkoutPlan p ON p.id=w.planId JOIN Student s ON s.id=p.studentId WHERE (${owners.join(' OR ')||'0=1'}) AND c.sessionId IS NULL`;
 const manualBase=` FROM TrackingRecord WHERE studentId IN (${placeholders(manual)}) AND kind='training' AND json_extract(data,'$.status')='realizado'`;
 const [sessionDays,sessionLast,legacyDays,legacyLast,manualDays,manualLast]=await Promise.all([
  accounts.length?grouped(`SELECT accountId,localDate AS date,COUNT(*) AS count FROM TrainingSession WHERE accountId IN (${placeholders(accounts)}) AND status='COMPLETED' AND ${window('localDate')} GROUP BY accountId,localDate`,[...accounts,...periods]):[],
  accounts.length?grouped(`SELECT accountId,MAX(localDate) AS lastDate FROM TrainingSession WHERE accountId IN (${placeholders(accounts)}) AND status='COMPLETED' AND localDate<=? GROUP BY accountId`,[...accounts,today]):[],
  students.length?grouped(`SELECT s.id AS studentId,s.accountId,c.completedOn AS date,COUNT(*) AS count${legacyBase} AND ${window('c.completedOn')} GROUP BY s.id,s.accountId,c.completedOn`,[...accounts,...manual,...periods]):[],
  students.length?grouped(`SELECT s.id AS studentId,s.accountId,MAX(c.completedOn) AS lastDate${legacyBase} AND c.completedOn<=? GROUP BY s.id,s.accountId`,[...accounts,...manual,today]):[],
  manual.length?grouped(`SELECT studentId,date,COUNT(*) AS count${manualBase} AND ${window('date')} GROUP BY studentId,date`,[...manual,...periods]):[],
  manual.length?grouped(`SELECT studentId,MAX(date) AS lastDate${manualBase} AND date<=? GROUP BY studentId`,[...manual,today]):[],
 ]);
 const dates=new Map<string,Map<string,number>>(),last=new Map<string,string>();
 function add(key:string,row:Aggregate){if(row.date){const days=dates.get(key)??new Map<string,number>();days.set(row.date,(days.get(row.date)??0)+Number(row.count));dates.set(key,days);}if(row.lastDate&&row.lastDate>(last.get(key)??''))last.set(key,row.lastDate);}
 for(const row of [...sessionDays,...sessionLast])add('account:'+row.accountId,row);
 for(const row of [...legacyDays,...legacyLast]){add('student:'+row.studentId,row);if(row.accountId)add('account:'+row.accountId,row);}
 for(const row of [...manualDays,...manualLast])add('student:'+row.studentId,row);
 return new Map(students.map(student=>{const account=student.linkStatus==='active'&&student.accountId,key=account?'account:'+account:'student:'+student.id,all=[...(dates.get(key)??[])];
  const days=all.filter(([date])=>date>=range.start&&date<=monthEnd).sort(([a],[b])=>a.localeCompare(b)).map(([date,count])=>({date,count}));
  const recent=all.filter(([date])=>date>=since&&date<=today).reduce((sum,[,count])=>sum+count,0);
  return [student.id,{month,days,total:days.reduce((sum,day)=>sum+day.count,0),overview:{asOf:today,since,completedLast28Days:recent,weeklyAverage:recent/4,lastDate:last.get(key)??null,source:account?'sessions':'manual'}}];
 }));
}
