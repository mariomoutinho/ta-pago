import type { Db } from './db';
/** Mesma pontuação nas áreas social e legada; posts/fotos não são eventos. */
export async function challengeRanking(db: Db, challenge: {groupId:string;startsAt:string;endsAt:string;metric:string;group:{ownerId:string}}, blocked:string[]=[]){
      const members = await db.fitnessGroupMember.findMany({ where: { groupId: challenge.groupId, accountId: { notIn: blocked }, account: { profiles: { some: { personalId: challenge.group.ownerId, linkStatus: 'active' } } } }, select: { accountId: true, joinedAt: true, account: { select: { name: true } } } });
      const ids = members.map(m => m.accountId);
      const completions = await db.workoutCompletion.findMany({ where: { completedOn: { gte: challenge.startsAt, lte: challenge.endsAt }, workout: { plan: { student: { accountId: { in: ids }, personalId: challenge.group.ownerId } } } }, select: { id: true, completedOn: true, createdAt: true, sessionId: true, workout: { select: { plan: { select: { student: { select: { accountId: true } } } } } } } });
      const sessions = challenge.metric !== 'WORKOUTS' ? await db.trainingSession.findMany({ where: { accountId: { in: ids }, status: 'COMPLETED', localDate: { gte: challenge.startsAt, lte: challenge.endsAt } }, select: { id: true, accountId: true, localDate: true, startedAt: true } }) : [];
      const ranking = members.map(m => { const legacy = completions.filter(v => v.workout.plan.student.accountId === m.accountId && v.createdAt >= m.joinedAt && (challenge.metric === 'WORKOUTS' || !v.sessionId)); const activities = sessions.filter(v => v.accountId === m.accountId && v.startedAt >= m.joinedAt); const dates = [...legacy.map(v => v.completedOn), ...activities.map(v => v.localDate)]; return { id: m.accountId, name: m.account.name, count: challenge.metric === 'DAYS' ? new Set(dates).size : dates.length }; }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return ranking;
}
