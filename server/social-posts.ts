import type { Db } from './db';
import { createHash } from 'node:crypto';
import { HttpError } from './evaluations';
import { socialSubmissionSchema, socialPostEditSchema } from '../shared/social';
import { localTrainingDate } from '../shared/training-session';
import { socialAuthorSelect, socialUser, type SocialContext } from './social-access';
import { reconcileSequence } from './training-sessions';

export async function deleteSocialPost(db: Db, ctx: SocialContext, id: string, deleteFromCalendar: boolean, now: number) {
  return db.$transaction(async tx => {
    const post = await tx.socialPost.findFirst({ where: { id, authorId: ctx.viewer, deletedAt: null } });
    if (!post) throw new HttpError(404, 'Publicação indisponível');
    let calendarRemoved = false;
    if (deleteFromCalendar && post.sessionId) {
      const session = await tx.trainingSession.findFirst({ where: { id: post.sessionId, accountId: ctx.viewer } });
      if (!session || session.status !== 'COMPLETED') throw new HttpError(409, 'Atividade concluída indisponível para exclusão.');
      // Preserva fotos/snapshot para outras publicações, retirando o evento das estatísticas.
      await tx.trainingSession.update({ where: { id: session.id }, data: { status: 'ABANDONED', activeKey: null } });
      await tx.workoutCompletion.deleteMany({ where: { sessionId: session.id } });
      if (session.planId && await tx.workoutPlan.findUnique({ where: { id: session.planId } })) {
        await tx.workoutPlan.update({ where: { id: session.planId }, data: { sequenceState: { nextWorkoutId: '', processed: [], cycles: 0 } } });
        await reconcileSequence(tx, session.planId);
      }
      calendarRemoved = true;
    }
    await tx.socialPost.update({ where: { id }, data: { deletedAt: new Date(now) } });
    return { ok: true, calendarRemoved };
  });
}

export async function socialReactionInfo(db: Db, ctx: SocialContext, ids: string[], comment = false) {
  const model: any = comment ? db.socialCommentReaction : db.socialPostReaction, key = comment ? 'commentId' : 'postId';
  const scope = { [key]: { in: ids }, userId: { notIn: ctx.blocked } };
  if (!ids.length) return new Map();
  const table = comment ? 'SocialCommentReaction' : 'SocialPostReaction';
  const [counts, mine, recent] = await Promise.all([model.groupBy({ by: [key, 'type'], where: scope, _count: { _all: true } }), model.findMany({ where: { [key]: { in: ids }, userId: ctx.viewer } }), db.$queryRawUnsafe<any[]>(`SELECT * FROM (SELECT "${key}","userId",type,ROW_NUMBER() OVER(PARTITION BY "${key}" ORDER BY createdAt DESC,id DESC) rn FROM "${table}" WHERE "${key}" IN (${ids.map(()=>'?').join(',')}) ${ctx.blocked.length?`AND userId NOT IN (${ctx.blocked.map(()=>'?').join(',')})`:''}) WHERE rn<=3`, ...ids, ...ctx.blocked)]);
  const people = await db.user.findMany({ where: { id: { in: [...new Set<string>(recent.map(v=>v.userId))] } }, select: socialAuthorSelect });
  const users = recent.map(v=>({...v,user:people.find(u=>u.id===v.userId)}));
  return new Map(ids.map(id => { const summary = counts.filter((v: any) => v[key] === id).map((v: any) => ({ type: v.type, count: v._count._all })); return [id, { total: summary.reduce((sum: number, v: any) => sum + v.count, 0), mine: mine.find((v: any) => v[key] === id)?.type ?? null, summary, users: users.filter((v: any) => v[key] === id).slice(0, 3).map((v: any) => ({ ...socialUser(v.user), type: v.type })) }]; }));
}
export async function serializePosts(db: Db, ctx: SocialContext, rows: any[]) {
  if (!rows.length) return [];
  const ids = rows.map(p => p.id);
  const [authors, media, reactions, comments] = await Promise.all([
    db.user.findMany({ where: { id: { in: [...new Set<string>(rows.map(p => p.authorId))] } }, select: socialAuthorSelect }),
    db.socialPostMedia.findMany({ where: { postId: { in: ids }, OR: [{ assetId: { not: null } }, { sessionPhotoId: { not: null } }] }, orderBy: { position: 'asc' }, select: { id: true, postId: true, assetId: true, sessionPhotoId: true } }),
    socialReactionInfo(db, ctx, ids), db.socialComment.groupBy({ by: ['postId'], where: { postId: { in: ids }, deletedAt: null, authorId: { notIn: ctx.blocked } }, _count: { _all: true } }),
  ]);
  return rows.map(p => ({ id: p.id, author: socialUser(authors.find(u => u.id === p.authorId)), caption: p.caption, modality: p.modality, activityName: p.activityName, activityDate: p.activityDate, sessionId: p.sessionId, groupId: p.groupId, challengeId: p.challengeId, visibility: p.visibility, createdAt: p.createdAt, updatedAt: p.updatedAt, mine: p.authorId === ctx.viewer, demo: p.demo, media: media.filter(m => m.postId === p.id).map(m => ({ id: m.id, assetId: p.authorId === ctx.viewer ? m.assetId : undefined, sessionPhotoId: p.authorId === ctx.viewer ? m.sessionPhotoId : undefined, url: `/api/social/media/${m.id}`, thumbnail: `/api/social/media/${m.id}?thumbnail=1` })), reactions: reactions.get(p.id), commentCount: comments.find(c => c.postId === p.id)?._count._all ?? 0 }));
}
async function validateTarget(tx: any, ctx: SocialContext, visibility: string, groupId?: string | null, challengeId?: string | null) {
  if (visibility === 'GROUP' && (!groupId || !ctx.groups.includes(groupId))) throw new HttpError(403, 'Entre no grupo antes de publicar.');
  if (visibility !== 'GROUP' && groupId) throw new HttpError(400, 'Selecione a visibilidade Grupo para publicar neste grupo.');
  if (challengeId) { const c = await tx.fitnessChallenge.findUnique({ where: { id: challengeId } }); if (!c || !ctx.groups.includes(c.groupId) || c.groupId !== groupId || visibility !== 'GROUP') throw new HttpError(403, 'Desafio indisponível neste grupo.'); }
}
export async function savePostMedia(tx: any, ctx: SocialContext, postId: string, references: { assetId?: string; sessionPhotoId?: string }[], sessionId?: string | null, saveToCalendar = false) {
  const seen = new Set<string>(); let position = 0;
  for (const ref of references) {
    if (!!ref.assetId === !!ref.sessionPhotoId) throw new HttpError(400, 'Selecione uma fotografia válida.');
    const key = ref.assetId ?? ref.sessionPhotoId!; if (seen.has(key)) throw new HttpError(400, 'Fotografia repetida.'); seen.add(key);
    let assetId = ref.assetId ?? null, sessionPhotoId = ref.sessionPhotoId ?? null;
    if (assetId) {
      const asset = await tx.socialAsset.findFirst({ where: { id: assetId, ownerId: ctx.viewer } });
      const copied = !asset && saveToCalendar && sessionId ? await tx.trainingSessionPhoto.findUnique({ where: { sessionId_requestId: { sessionId, requestId: `social:${assetId}` } } }) : null;
      if (!asset && !copied) throw new HttpError(404, 'Fotografia indisponível');
      if (copied) { assetId = null; sessionPhotoId = copied.id; }
      if (asset && saveToCalendar && sessionId) {
        if (await tx.trainingSessionPhoto.count({ where: { sessionId } }) >= 12 && !await tx.trainingSessionPhoto.findUnique({ where: { sessionId_requestId: { sessionId, requestId: `social:${asset.id}` } } })) throw new HttpError(400, 'Limite de fotografias no calendário.');
        const photo = await tx.trainingSessionPhoto.upsert({ where: { sessionId_requestId: { sessionId, requestId: `social:${asset.id}` } }, create: { sessionId, requestId: `social:${asset.id}`, image: asset.image, thumbnail: asset.thumbnail }, update: {} });
        sessionPhotoId = photo.id; assetId = null;
      }
    } else if (!sessionId || !await tx.trainingSessionPhoto.findFirst({ where: { id: sessionPhotoId!, sessionId, session: { accountId: ctx.viewer, status: 'COMPLETED' } } })) throw new HttpError(404, 'Fotografia da atividade indisponível');
    await tx.socialPostMedia.create({ data: { postId, assetId, sessionPhotoId, position: position++ } });
    if (ref.assetId && !assetId) await tx.socialAsset.deleteMany({ where: { id: ref.assetId, media: { none: {} }, avatars: { none: {} } } });
  }
}
export async function createSocialPost(db: Db, ctx: SocialContext, body: unknown, now: number) {
  const data = socialSubmissionSchema.parse(body);
  return db.$transaction(async tx => {
    const old = await tx.socialPost.findUnique({ where: { authorId_requestId: { authorId: ctx.viewer, requestId: data.requestId } } }); if (old) return old;
    if (data.shareToFeed && !await tx.socialProfile.findUnique({ where: { userId: ctx.viewer } })) throw new HttpError(409, 'Ative seu perfil social para continuar.');
    await validateTarget(tx, ctx, data.visibility, data.groupId, data.challengeId);
    if (data.sessionId && data.activity) throw new HttpError(400, 'Associe uma sessão ou registre uma atividade complementar.');
    let session = data.sessionId ? await tx.trainingSession.findFirst({ where: { id: data.sessionId, accountId: ctx.viewer } }) : null;
    if (data.sessionId && (!session || session.status !== 'COMPLETED')) throw new HttpError(409, 'Finalize a sessão pelos controles do treino antes de compartilhar.');
    if (data.activity && data.modality !== data.activity.modality) throw new HttpError(400, 'Confira a modalidade da atividade.');
    if (data.activity) {
      const start = new Date(data.activity.startedAt); if (+start + data.activity.durationSeconds * 1000 > now) throw new HttpError(400, 'Não registre uma atividade futura.');
      if (data.saveToCalendar) session = await tx.trainingSession.create({ data: { ...data.activity, accountId: ctx.viewer, requestId: `social:${data.requestId}`, startedAt: start, endedAt: new Date(+start + data.activity.durationSeconds * 1000), localDate: localTrainingDate(start), status: 'COMPLETED', prescription: { exercises: [] } } });
    }
    if (data.saveToCalendar && !session) throw new HttpError(400, 'Selecione uma sessão concluída ou preencha a atividade para salvar no calendário.');
    if (!data.shareToFeed && (!data.saveToCalendar || !session)) throw new HttpError(400, 'Ative o calendário para salvar uma atividade privada.');
    if (!data.caption && !data.media.length && !session && !data.activity) throw new HttpError(400, 'Adicione uma legenda, fotografia ou atividade.');
    const post = await tx.socialPost.create({ data: { authorId: ctx.viewer, requestId: data.requestId, caption: data.caption, modality: session?.modality ?? data.modality, activityName: session?.name ?? data.activity?.name ?? '', activityDate: session?.localDate ?? (data.activity ? localTrainingDate(new Date(data.activity.startedAt)) : null), sessionId: session?.id ?? null, groupId: data.groupId, challengeId: data.challengeId, visibility: data.shareToFeed ? data.visibility : 'PRIVATE', published: data.shareToFeed } });
    await savePostMedia(tx, ctx, post.id, data.media, session?.id, data.saveToCalendar);
    return post;
  });
}
export async function editSocialPost(db: Db, ctx: SocialContext, id: string, body: unknown) {
  const data = socialPostEditSchema.parse(body);
  return db.$transaction(async tx => {
    const p = await tx.socialPost.findFirst({ where: { id, authorId: ctx.viewer, deletedAt: null, published: true } }); if (!p) throw new HttpError(404, 'Publicação indisponível');
    const groupId = data.visibility === 'GROUP' ? data.groupId ?? p.groupId : null;
    await validateTarget(tx, ctx, data.visibility, groupId, groupId === p.groupId ? p.challengeId : null);
    if (data.sessionId && data.activity) throw new HttpError(400, 'Associe uma sessão ou registre uma atividade.');
    const targetId = data.sessionId === undefined ? p.sessionId : data.sessionId;
    let session = targetId ? await tx.trainingSession.findFirst({ where: { id: targetId, accountId: ctx.viewer, status: 'COMPLETED' } }) : null;
    if (targetId && !session) throw new HttpError(409, 'Selecione uma sessão sua já concluída.');
    if (data.saveToCalendar && data.activity) {
        const activity = data.activity, start = new Date(activity.startedAt);
        if ((data.modality ?? p.modality) !== activity.modality || +start + activity.durationSeconds * 1000 > Date.now()) throw new HttpError(400, 'Confira a modalidade e a data da atividade.');
        const fingerprint = createHash('sha256').update([activity.name, activity.modality, activity.startedAt, String(activity.durationSeconds), activity.comment ?? ''].join('\n')).digest('hex').slice(0,24), requestId = `social-edit:${id}:${fingerprint}`;
        session = await tx.trainingSession.upsert({ where: { accountId_requestId: { accountId: ctx.viewer, requestId } }, update: {}, create: { ...activity, accountId: ctx.viewer, requestId, startedAt: start, endedAt: new Date(+start + activity.durationSeconds * 1000), localDate: localTrainingDate(start), status: 'COMPLETED', prescription: { exercises: [] } } });
    }
    if (data.saveToCalendar && !session) throw new HttpError(400, 'Selecione uma atividade para salvar no calendário.');
    if (session && data.modality && data.modality !== session.modality) throw new HttpError(400, 'O tipo de atividade deve corresponder ao treino selecionado.');
    const changedSession = p.sessionId !== (session?.id ?? null);
    const modality = session?.modality ?? data.modality ?? p.modality;
    const activityName = session?.name ?? (changedSession || modality !== p.modality ? '' : p.activityName);
    if (!data.caption && !(data.media?.length ?? await tx.socialPostMedia.count({ where: { postId: id } })) && !session && !activityName) throw new HttpError(400, 'A publicação precisa de conteúdo.');
    await tx.socialPost.update({ where: { id }, data: { caption: data.caption, modality, visibility: data.visibility, groupId, challengeId: groupId === p.groupId ? p.challengeId : null, sessionId: session?.id ?? null, activityName, activityDate: session?.localDate ?? (changedSession || modality !== p.modality ? null : p.activityDate) } });
    const references = data.media ?? (data.saveToCalendar || changedSession ? (await tx.socialPostMedia.findMany({ where: { postId: id }, orderBy: { position: 'asc' } })).map(m => m.assetId ? { assetId: m.assetId } : { sessionPhotoId: m.sessionPhotoId! }) : undefined);
    if (references) { const moved = await moveEditedPostPhotos(tx, ctx, references, session?.id); await tx.socialPostMedia.deleteMany({ where: { postId: id } }); await savePostMedia(tx, ctx, id, moved, session?.id, data.saveToCalendar || changedSession); }
  });
}

async function moveEditedPostPhotos(tx: any, ctx: SocialContext, references: {assetId?: string; sessionPhotoId?: string}[], sessionId?: string) {
  const result = [];
  for (const ref of references) {
    if (!ref.sessionPhotoId || ref.assetId) { result.push(ref); continue; }
    const source = await tx.trainingSessionPhoto.findFirst({ where: { id: ref.sessionPhotoId, session: { accountId: ctx.viewer, status: 'COMPLETED' } } });
    if (!source) throw new HttpError(404, 'Fotografia da atividade indisponível');
    if (source.sessionId === sessionId) { result.push(ref); continue; }
    const requestId = `social-photo:${source.id}`;
    if (sessionId) {
      const old = await tx.trainingSessionPhoto.findUnique({ where: { sessionId_requestId: { sessionId, requestId } } });
      if (!old && await tx.trainingSessionPhoto.count({ where: { sessionId } }) >= 12) throw new HttpError(400, 'Limite de fotografias no calendário.');
      const copy = old ?? await tx.trainingSessionPhoto.create({ data: { sessionId, requestId, image: source.image, thumbnail: source.thumbnail } }); result.push({ sessionPhotoId: copy.id });
    } else {
      const copy = await tx.socialAsset.upsert({ where: { ownerId_requestId: { ownerId: ctx.viewer, requestId } }, update: {}, create: { ownerId: ctx.viewer, requestId, image: source.image, thumbnail: source.thumbnail } }); result.push({ assetId: copy.id });
    }
  }
  return result;
}
