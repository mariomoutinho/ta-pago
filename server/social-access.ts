import type { Db } from './db';
import { HttpError } from './evaluations';
export type SocialContext = { viewer: string; blocked: string[]; friends: string[]; groups: string[] };
export const socialAuthorSelect = { id: true, name: true, socialProfile: { select: { bio: true, demo: true, avatarAssetId: true, discoverable: true } } } as const;
export const socialUser = (user: any) => ({ id: user.id, name: user.name, avatarUrl: user.socialProfile?.avatarAssetId ? `/api/social/users/${user.id}/avatar?v=${encodeURIComponent(user.socialProfile.avatarAssetId)}` : null, demo: user.socialProfile?.demo ?? false, bio: user.socialProfile?.bio ?? '' });
export const friendPair = (a: string, b: string) => [a, b].sort().join(':');
export async function socialContext(db: Db, viewer: string): Promise<SocialContext> {
  const [blocks, friends, groups] = await Promise.all([
    db.socialBlock.findMany({ where: { OR: [{ blockerId: viewer }, { blockedId: viewer }] }, select: { blockerId: true, blockedId: true } }),
    db.friendship.findMany({ where: { status: 'ACCEPTED', OR: [{ requesterId: viewer }, { recipientId: viewer }] }, select: { requesterId: true, recipientId: true } }),
    db.$queryRawUnsafe<{ id: string }[]>('SELECT g.id FROM FitnessGroup g WHERE g.ownerId=? OR EXISTS(SELECT 1 FROM FitnessGroupMember m JOIN Student s ON s.accountId=m.accountId AND s.personalId=g.ownerId AND s.linkStatus=\'active\' WHERE m.groupId=g.id AND m.accountId=?)', viewer, viewer),
  ]);
  const blocked = blocks.map(b => b.blockerId === viewer ? b.blockedId : b.blockerId);
  return { viewer, blocked, friends: friends.map(f => f.requesterId === viewer ? f.recipientId : f.requesterId).filter(id => !blocked.includes(id)), groups: groups.map(g => g.id) };
}
export function visiblePosts(ctx: SocialContext): any {
  return { deletedAt: null, published: true, authorId: { notIn: ctx.blocked }, OR: [{ authorId: ctx.viewer, visibility: { not: 'GROUP' } }, { visibility: 'PUBLIC' }, { visibility: 'FRIENDS', authorId: { in: ctx.friends } }, { visibility: 'GROUP', groupId: { in: ctx.groups } }] };
}
export async function requirePost(db: Db, ctx: SocialContext, id: string) {
  const post = await db.socialPost.findFirst({ where: { AND: [{ id }, visiblePosts(ctx)] } });
  if (!post) throw new HttpError(404, 'Publicação indisponível'); return post;
}
export function readCursor(input: unknown): { createdAt: Date; id: string } | null {
  if (input === undefined || input === '') return null;
  if (typeof input !== 'string' || input.length > 500) throw new HttpError(400, 'Página inválida');
  try { const cursor = JSON.parse(Buffer.from(input, 'base64url').toString('utf8')); const date = new Date(cursor.createdAt); if (!Number.isFinite(+date) || typeof cursor.id !== 'string' || cursor.id.length > 100) throw Error(); return { createdAt: date, id: cursor.id }; } catch { throw new HttpError(400, 'Página inválida'); }
}
export function cursorWhere(input: unknown, ascending = false) { const c = readCursor(input); const op = ascending ? 'gt' : 'lt'; return c ? { OR: [{ createdAt: { [op]: c.createdAt } }, { createdAt: c.createdAt, id: { [op]: c.id } }] } : {}; }
export function cursorPage<T extends { id: string; createdAt: Date }>(rows: T[], size: number) { const hasNext = rows.length > size, items = rows.slice(0, size), last = items.at(-1); return { items, nextCursor: hasNext && last ? Buffer.from(JSON.stringify({ id: last.id, createdAt: last.createdAt.toISOString() })).toString('base64url') : null }; }
