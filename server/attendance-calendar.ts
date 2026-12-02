import type { Db } from './db';
import { calendarMonthSchema, monthRange, type StudentCalendar } from '../shared/student-calendar';

// A autorização da ficha é feita antes desta consulta. Fotografias privadas não são expostas.
export async function attendanceCalendar(db: Db, studentId: string, input: unknown): Promise<StudentCalendar> {
  const month = calendarMonthSchema.parse(input), range = monthRange(month);
  const student = await db.student.findUniqueOrThrow({ where: { id: studentId } });
  const accountId = student.linkStatus === 'active' ? student.accountId : null;
  const sessions = accountId ? await db.trainingSession.findMany({
    where: { accountId, status: 'COMPLETED', localDate: { gte: range.start, lte: range.end } },
    select: { localDate: true },
  }) : [];
  const legacy = await db.workoutCompletion.findMany({
    where: { sessionId: null, completedOn: { gte: range.start, lte: range.end }, workout: { plan: { student: accountId ? { accountId } : { id: studentId } } } },
    select: { completedOn: true },
  });
  const manual = accountId ? [] : await db.trackingRecord.findMany({
    where: { studentId, kind: 'training', date: { gte: range.start, lte: range.end } }, select: { date: true, data: true },
  });
  const dates = [...sessions.map(s => s.localDate), ...legacy.map(s => s.completedOn), ...manual.filter(s => (s.data as { status?: string }).status === 'realizado').map(s => s.date)];
  const days = new Map<string, number>();
  for (const date of dates) days.set(date, (days.get(date) ?? 0) + 1);
  return { month, days: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })), total: dates.length };
}
