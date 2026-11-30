import { challengeRanking } from './group-ranking';
import { Router } from 'express';
import { z } from 'zod';
import type { Db } from './db';
import { HttpError } from './evaluations';
import { socialProfileSchema } from '../shared/social';
import { friendPair, socialAuthorSelect, socialUser, visiblePosts, type SocialContext } from './social-access';
export async function socialNotify(db: Db, recipientId: string, actorId: string, kind: string, target: string, content: string, postId: string | null = null) {
  if (recipientId === actorId) return;
  if (!await db.socialProfile.findFirst({ where: { userId: recipientId, notificationsEnabled: true } }) || await db.socialBlock.findFirst({ where: { OR: [{ blockerId: actorId, blockedId: recipientId }, { blockerId: recipientId, blockedId: actorId }] } })) return;
  const eventKey = `${kind}:${target}:${actorId}`;
  await db.socialNotification.upsert({ where: { eventKey }, create: { eventKey, recipientId, actorId, kind, postId, content }, update: {} });
}
export function socialCommunityRoutes(db: Db) {
  const r = Router(), ctx = (res: any) => res.locals.social as SocialContext;
  r.get('/me', async (_req, res) => { const profile = await db.socialProfile.findUnique({ where: { userId: ctx(res).viewer } }); res.json({ enabled: !!profile, profile }); });
  r.put('/profile', async (req, res) => {
    const data = socialProfileSchema.parse(req.body), userId = ctx(res).viewer;
    if (data.avatarAssetId && !await db.socialAsset.findFirst({ where: { id: data.avatarAssetId, ownerId: userId } })) throw new HttpError(404, 'Fotografia indisponível');
    await db.socialProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data }); res.json({ ok: true });
  });
  r.get('/users', async (req, res) => {
    const query = z.string().trim().min(2).max(80).parse(req.query.q), c = ctx(res);
    const users = await db.user.findMany({ where: { id: { notIn: [...c.blocked, c.viewer] }, name: { contains: query }, socialProfile: { discoverable: true } }, select: socialAuthorSelect, take: 20, orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    res.json(users.map(socialUser));
  });
  r.get('/users/:id', async (req, res) => {
    const c = ctx(res), id = String(req.params.id);
    const user = c.blocked.includes(id) ? null : await db.user.findFirst({ where: { id, socialProfile: { isNot: null } }, select: socialAuthorSelect });
    if (!user) throw new HttpError(404, 'Perfil indisponível');
    const friendship = id === c.viewer ? null : await db.friendship.findUnique({ where: { pairKey: friendPair(id, c.viewer) } });
    const count = await db.socialPost.count({ where: { AND: [visiblePosts(c), { authorId: id }] } });
    res.json({ ...socialUser(user), activityCount: count, friendship: friendship ? { id: friendship.id, status: friendship.status, incoming: friendship.recipientId === c.viewer } : null });
  });
  r.get('/friends', async (_req, res) => {
    const c = ctx(res), rows = await db.friendship.findMany({ where: { status: { in: ['PENDING', 'ACCEPTED'] }, OR: [{ requesterId: c.viewer }, { recipientId: c.viewer }], requesterId: { notIn: c.blocked }, recipientId: { notIn: c.blocked } }, include: { requester: { select: socialAuthorSelect }, recipient: { select: socialAuthorSelect } }, orderBy: { updatedAt: 'desc' }, take: 200 });
    res.json(rows.map(f => ({ id: f.id, status: f.status, incoming: f.recipientId === c.viewer, user: socialUser(f.requesterId === c.viewer ? f.recipient : f.requester) })));
  });
  r.post('/friends/:id', async (req, res) => {
    const c = ctx(res), target = String(req.params.id);
    if (target === c.viewer || c.blocked.includes(target) || !await db.socialProfile.findUnique({ where: { userId: target } }) || !await db.socialProfile.findUnique({ where: { userId: c.viewer } })) throw new HttpError(404, 'Perfil indisponível');
    const pairKey = friendPair(c.viewer, target);
    const friendship = await db.$transaction(async tx => { const f = await tx.friendship.findUnique({ where: { pairKey } }); if (f && f.status !== 'REJECTED') return f; return tx.friendship.upsert({ where: { pairKey }, create: { pairKey, requesterId: c.viewer, recipientId: target }, update: { requesterId: c.viewer, recipientId: target, status: 'PENDING' } }); });
    if (friendship.requesterId === c.viewer && friendship.status === 'PENDING') await socialNotify(db, target, c.viewer, 'FRIEND_REQUEST', friendship.id, `${res.locals.user.name} enviou uma solicitação de amizade.`);
    res.json({ id: friendship.id, status: friendship.status });
  });
  r.put('/friends/:id', async (req, res) => {
    const { action } = z.object({ action: z.enum(['ACCEPT', 'REJECT']) }).strict().parse(req.body), c = ctx(res);
    const f = await db.friendship.findFirst({ where: { id: String(req.params.id), recipientId: c.viewer, requesterId: { notIn: c.blocked } } }); if (!f) throw new HttpError(404, 'Solicitação indisponível');
    if (f.status === (action === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED')) { res.json({ ok: true }); return; }
    if (f.status !== 'PENDING') throw new HttpError(409, 'Solicitação já respondida.');
    await db.friendship.update({ where: { id: f.id }, data: { status: action === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED' } });
    if (action === 'ACCEPT') await socialNotify(db, f.requesterId, c.viewer, 'FRIEND_ACCEPTED', f.id, `${res.locals.user.name} aceitou sua solicitação de amizade.`);
    res.json({ ok: true });
  });
  r.delete('/friends/:id', async (req, res) => { z.object({ confirm: z.literal(true) }).strict().parse(req.body); const c = ctx(res); await db.friendship.deleteMany({ where: { id: String(req.params.id), OR: [{ requesterId: c.viewer }, { recipientId: c.viewer }] } }); res.json({ ok: true }); });
  r.get('/blocks', async (_req, res) => { const rows = await db.socialBlock.findMany({ where: { blockerId: ctx(res).viewer }, select: { blocked: { select: { id: true, name: true } } } }); res.json(rows.map(v => v.blocked)); });
  r.put('/blocks/:id', async (req, res) => {
    z.object({ blocked: z.boolean() }).strict().parse(req.body); const c = ctx(res), blockedId = String(req.params.id); if (blockedId === c.viewer || !await db.user.findUnique({ where: { id: blockedId } })) throw new HttpError(404, 'Perfil indisponível');
    await db.$transaction(async tx => { if (req.body.blocked) { await tx.socialBlock.upsert({ where: { blockerId_blockedId: { blockerId: c.viewer, blockedId } }, create: { blockerId: c.viewer, blockedId }, update: {} }); await tx.friendship.deleteMany({ where: { pairKey: friendPair(c.viewer, blockedId) } }); } else await tx.socialBlock.deleteMany({ where: { blockerId: c.viewer, blockedId } }); }); res.json({ ok: true });
  });
  r.get('/notifications', async (_req, res) => {
    const c = ctx(res), where = { recipientId: c.viewer, actorId: { notIn: c.blocked }, OR: [{ postId: null }, { post: visiblePosts(c) }] };
    const [rows, unreadCount] = await Promise.all([db.socialNotification.findMany({ where, include: { actor: { select: socialAuthorSelect } }, orderBy: { createdAt: 'desc' }, take: 80 }), db.socialNotification.count({ where: { ...where, readAt: null } })]);
    res.json({ unreadCount, items: rows.map(v => ({ id: v.id, actor: socialUser(v.actor), kind: v.kind, content: v.content, postId: v.postId, readAt: v.readAt, createdAt: v.createdAt, url: v.postId ? `/social/comentarios?publicacao=${v.postId}` : '/social/amigos' })) });
  });
  r.post('/notifications/read', async (req, res) => { const { ids } = z.object({ ids: z.array(z.string()).max(80) }).strict().parse(req.body); await db.socialNotification.updateMany({ where: { id: { in: ids }, recipientId: ctx(res).viewer, readAt: null }, data: { readAt: new Date() } }); res.json({ ok: true }); });
  r.get('/groups', async (_req, res) => {
    const c = ctx(res), groups = await db.fitnessGroup.findMany({ where: { id: { in: c.groups } }, include: { _count: { select: { members: true } } }, orderBy: { name: 'asc' } });
    res.json(groups.map(g => ({ id: g.id, name: g.name, description: g.description, members: g._count.members })));
  });
  r.get('/groups/:id/members', async (req, res) => {
    const c = ctx(res), id = String(req.params.id); if (!c.groups.includes(id)) throw new HttpError(404, 'Grupo indisponível');
    const members = await db.fitnessGroupMember.findMany({ where: { groupId: id, accountId: { notIn: c.blocked } }, select: { account: { select: socialAuthorSelect } }, take: 100 }); res.json(members.map(m => socialUser(m.account)));
  });
  r.get('/challenges', async (_req, res) => {
    const c = ctx(res), challenges = await db.fitnessChallenge.findMany({ where: { groupId: { in: c.groups } }, include: { group: { select: { name: true, ownerId: true } } }, orderBy: { createdAt: 'desc' }, take: 30 });
    const result = [];
    for (const challenge of challenges) {
      const ranking = await challengeRanking(db,challenge,c.blocked);
      result.push({ id: challenge.id, groupId: challenge.groupId, groupName: challenge.group.name, title: challenge.title, startsAt: challenge.startsAt, endsAt: challenge.endsAt, goal: challenge.goal, metric: challenge.metric, ranking, progress: ranking.find(m => m.id === c.viewer)?.count ?? 0 });
    }
    res.json(result);
  });
  return r;
}
