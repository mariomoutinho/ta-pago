import type { Db } from './db';
import { brazilToday } from '../shared/notifications';
import { attendanceCalendars } from './attendance-batch';
/** A ficha é autorizada pela rota antes de consultar somente as datas agregadas. */
export async function attendanceCalendar(db: Db, studentId: string, input: unknown, today = brazilToday()) {
 const student=await db.student.findUniqueOrThrow({where:{id:studentId}});
 return (await attendanceCalendars(db,[student],input,today)).get(studentId)!;
}
