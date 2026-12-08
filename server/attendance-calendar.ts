import type { Db } from './db';
import { calendarMonthSchema, monthRange, type StudentCalendar } from '../shared/student-calendar';
import { brazilToday } from '../shared/notifications';

// A autorização da ficha precede a consulta. Apenas datas agregadas, sem fotos ou sessões privadas.
export async function attendanceCalendar(db: Db, studentId: string, input: unknown, today = brazilToday()): Promise<StudentCalendar> {
  const month = calendarMonthSchema.parse(input), range = monthRange(month);
  const cutoff = new Date(today + 'T12:00:00Z'); cutoff.setUTCDate(cutoff.getUTCDate() - 27);
  const since = cutoff.toISOString().slice(0, 10);
  const student = await db.student.findUniqueOrThrow({ where: { id: studentId } });
  const accountId = student.linkStatus === 'active' ? student.accountId : null;
  const periods = [{ gte: range.start, lte: range.end < today ? range.end : today }, { gte: since, lte: today }];
  const legacyOwner = { plan: { student: accountId ? { accountId } : { id: studentId } } };
  const [sessions, legacy, manual, lastSession, lastLegacy, manualHistory] = await Promise.all([
    accountId ? db.trainingSession.findMany({ where: { accountId, status: 'COMPLETED', OR: periods.map(localDate => ({ localDate })) }, select: { localDate: true } }) : [],
    db.workoutCompletion.findMany({ where: { sessionId: null, workout: legacyOwner, OR: periods.map(completedOn => ({ completedOn })) }, select: { completedOn: true } }),
    accountId ? [] : db.trackingRecord.findMany({ where: { studentId, kind: 'training', OR: periods.map(date => ({ date })) }, select: { date: true, data: true } }),
    accountId ? db.trainingSession.findFirst({ where: { accountId, status: 'COMPLETED', localDate: { lte: today } }, orderBy: { localDate: 'desc' }, select: { localDate: true } }) : null,
    db.workoutCompletion.findFirst({ where: { sessionId: null, workout: legacyOwner, completedOn: { lte: today } }, orderBy: { completedOn: 'desc' }, select: { completedOn: true } }),
    accountId ? [] : db.trackingRecord.findMany({ where: { studentId, kind: 'training', date: { lte: today } }, orderBy: { date: 'desc' }, select: { date: true, data: true } }),
  ]);
  const validManual = (record: { data: unknown }) => (record.data as { status?: string })?.status === 'realizado';
  const dates = [...sessions.map(s => s.localDate), ...legacy.map(s => s.completedOn), ...manual.filter(validManual).map(s => s.date)];
  const monthly = dates.filter(date => date >= range.start && date <= range.end && date <= today);
  const days = new Map<string, number>();
  for (const date of monthly) days.set(date, (days.get(date) ?? 0) + 1);
  const completedLast28Days = dates.filter(date => date >= since && date <= today).length;
  const lastDate = [lastSession?.localDate, lastLegacy?.completedOn, manualHistory.find(validManual)?.date].filter((date): date is string => !!date).sort().at(-1) ?? null;
  return { month, days: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })), total: monthly.length,
    overview: { asOf: today, since, completedLast28Days, weeklyAverage: completedLast28Days / 4, lastDate, source: accountId ? 'sessions' : 'manual' } };
}
