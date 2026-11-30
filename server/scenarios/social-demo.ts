import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createDb, type Db } from '../db';
import { friendPair } from '../social-access';
import { localTrainingDate } from '../../shared/training-session';
import { socialPreservation, socialDemoPrefix } from './social-preservation';

export { socialDemoPrefix, socialPreservation } from './social-preservation';
const tag=(value:string)=>socialDemoPrefix+value;
const names=['Camila Ribeiro','Lucas Andrade','Helena Vidal','Rafael Moura','Duda Prado','Beatriz Teixeira','Pedro Almeida','Mariana Costa'];
const modes=['Musculação','Corrida','Alongamento','Ciclismo','Caminhada','Yoga','Natação','Pilates'];
const captions=['Treino de superiores concluído! 💪\nFoco e constância! 🔥','Corrida de 5 km hoje! 🏃\nRitmo melhorando a cada semana.','Alongamento e mobilidade pra fechar o dia.\nCorpo solto, mente leve! 🧘','Mais um dia de movimento. Cada passo conta!','Hoje respeitei meu ritmo e mantive a constância.','Pequenas conquistas, grandes mudanças. Vamos juntos!','Atividade concluída. Energia renovada!','Fim de treino com aquela sensação boa. 💪'];
const messages=['Treino pesado! 👏 Evolução nítida, parabéns! 💪','Disciplina e constância! É isso aí! 🔥','Bora! Inspiração pra manter o foco! 👏','Excelente treino! Constância é o caminho! 💪','Muito bom acompanhar essa evolução.','Mais um dia tá pago! 🔥','Parabéns pela conquista!','Movimento faz bem. Vamos juntos!'];

export function assertLocalSocialDatabase(url:string) {
  if(process.env.NODE_ENV==='production'||!url.startsWith('file:')||/https?:|mysql:|postgres:/i.test(url))throw new Error('O cenário social só pode ser aplicado em SQLite local de desenvolvimento.');
  const file=resolve(url.slice(5));if(!file.startsWith(resolve('data')+'\\')&&!file.startsWith(resolve('data')+'/'))throw new Error('O banco de demonstração deve estar dentro de data/.');return file;
}
export async function removeSocialDemo(db:Db) {
  await db.$transaction(async tx=>{
    // Somente IDs reservados criados pelo cenário; nunca apagar sessões do Ronaldo.
    await tx.socialNotification.deleteMany({where:{id:{startsWith:socialDemoPrefix}}});
    await tx.socialPost.deleteMany({where:{id:{startsWith:socialDemoPrefix},demo:true}});
    await tx.friendship.deleteMany({where:{id:{startsWith:socialDemoPrefix}}});
    await tx.socialBlock.deleteMany({where:{id:{startsWith:socialDemoPrefix}}});
    await tx.fitnessGroup.deleteMany({where:{id:{startsWith:socialDemoPrefix}}});
    await tx.socialProfile.deleteMany({where:{id:{startsWith:socialDemoPrefix},demo:true}});
    await tx.socialAsset.deleteMany({where:{id:{startsWith:socialDemoPrefix}}});
    await tx.student.deleteMany({where:{id:{startsWith:socialDemoPrefix},account:{socialProfile:{is:null}}}});
    await tx.user.deleteMany({where:{id:{startsWith:socialDemoPrefix},email:{endsWith:'@example.test'}}});
  });
}
export async function seedSocialDemo(db:Db, now=Date.now()) {
  const r=await db.user.findUnique({where:{email:'ronaldo.aluno@example.test'},include:{profiles:{where:{linkStatus:'active'},take:1}}});
  if(!r||r.role!=='student'||!r.profiles[0])throw new Error('O cenário exige a conta de testes Ronaldo já vinculada ao professor. Nenhuma conta existente será recriada.');
  const teacher=r.profiles[0].personalId,before=await socialPreservation(db),today=localTrainingDate(now),month=today.slice(0,7),join=new Date(now-45*86400000),users=names.map((name,i)=>({id:tag('user-'+i),name}));
  const picture=['camila','lucas','helena'];
  for(let i=0;i<users.length;i++){
    const u=users[i],file=picture[i%3],photo=readFileSync(`assets/demo-social/${file}.jpg`),thumb=readFileSync(`assets/demo-social/${file}-avatar.jpg`);
    await db.user.upsert({where:{id:u.id},create:{...u,email:`social.demo.${i}@example.test`,role:'student',passwordHash:'disabled-demo:'+randomBytes(32).toString('hex')},update:{}});
    await db.student.upsert({where:{id:tag('student-'+i)},create:{id:tag('student-'+i),accountId:u.id,personalId:teacher,linkStatus:'active',name:u.name,startDate:month+'-01',mainGoal:'Demonstração de atividades'},update:{}});
    if(i<3)await db.socialAsset.upsert({where:{id:tag('avatar-'+i)},create:{id:tag('avatar-'+i),ownerId:u.id,requestId:tag('avatar-'+i),image:photo,thumbnail:thumb},update:{}});
    await db.socialProfile.upsert({where:{userId:u.id},create:{id:tag('profile-'+i),userId:u.id,bio:'Perfil fictício para demonstração do Tá Pago.',demo:true,...(i<3?{avatarAssetId:tag('avatar-'+i)}:{})},update:{}});
    const wide=readFileSync(`assets/demo-social/${file}-wide.jpg`),mini=readFileSync(`assets/demo-social/${file}-thumb.jpg`);
    await db.socialAsset.upsert({where:{id:tag('photo-'+i)},create:{id:tag('photo-'+i),ownerId:u.id,requestId:tag('photo-'+i),image:wide,thumbnail:mini},update:{image:wide,thumbnail:mini}});
    const plan=tag('plan-'+i),workout=tag('workout-'+i);
    await db.workoutPlan.upsert({where:{id:plan},create:{id:plan,studentId:tag('student-'+i),title:'Rotina fictícia de demonstração',objective:'Constância',difficulty:'Iniciante',startsAt:month+'-01',status:'ativo',publishedAt:join},update:{}});
    await db.workout.upsert({where:{id:workout},create:{id:workout,planId:plan,name:'Treino fictício de demonstração',orderIndex:0},update:{}});
    for(let n=0;n<6;n++){const start=new Date(now-(n+1+i%3)*86400000-3600000),session=tag(`session-${i}-${n}`),strength=n<4;await db.trainingSession.upsert({where:{id:session},create:{id:session,accountId:u.id,requestId:session,name:strength?'Treino de demonstração':modes[i],modality:strength?'Musculação':modes[i]==='Musculação'?'Mobilidade':modes[i],status:'COMPLETED',startedAt:start,endedAt:new Date(+start+1800000),durationSeconds:1800,localDate:localTrainingDate(start),prescription:{exercises:[],demo:true},...(strength?{workoutId:workout,planId:plan}:{})},update:{}});if(strength)await db.workoutCompletion.upsert({where:{id:tag(`completion-${i}-${n}`)},create:{id:tag(`completion-${i}-${n}`),workoutId:workout,sessionId:session,completedOn:localTrainingDate(start),createdAt:new Date(+start+1800000),sessionSnapshot:[]},update:{}});}
  }
  await db.socialProfile.upsert({where:{userId:r.id},create:{id:tag('ronaldo-profile'),userId:r.id,demo:true},update:{}});
  for(let a=0;a<users.length;a++)for(let b=a+1;b<users.length;b++)await db.friendship.upsert({where:{pairKey:friendPair(users[a].id,users[b].id)},create:{id:tag(`friend-demo-${a}-${b}`),pairKey:friendPair(users[a].id,users[b].id),requesterId:users[a].id,recipientId:users[b].id,status:'ACCEPTED',createdAt:join},update:{}});
  for(const i of [0,1,2,3,4,5]){const incoming=i===4;await db.friendship.upsert({where:{pairKey:friendPair(r.id,users[i].id)},create:{id:tag('friend-'+i),pairKey:friendPair(r.id,users[i].id),requesterId:incoming?users[i].id:r.id,recipientId:incoming?r.id:users[i].id,status:i<4?'ACCEPTED':'PENDING',createdAt:join},update:{}});}
  await db.socialBlock.upsert({where:{blockerId_blockedId:{blockerId:r.id,blockedId:users[7].id}},create:{id:tag('block'),blockerId:r.id,blockedId:users[7].id},update:{}});
  const groupNames=['Maromba Tá Pago','Movimento Todo Dia','Corre Tá Pago','Grupo privado de demonstração'];
  for(let g=0;g<4;g++){await db.fitnessGroup.upsert({where:{id:tag('group-'+g)},create:{id:tag('group-'+g),ownerId:teacher,name:groupNames[g],description:'Grupo fictício de demonstração. Compartilhe movimento e constância.',inviteCode:createHash('sha256').update(tag('group-'+g)).digest('hex').slice(0,48),createdAt:join},update:{}});for(const member of [...users.map(u=>u.id),...(g<3?[r.id]:[])])await db.fitnessGroupMember.upsert({where:{groupId_accountId:{groupId:tag('group-'+g),accountId:member}},create:{id:tag(`member-${g}-${member}`),groupId:tag('group-'+g),accountId:member,joinedAt:join},update:{}});}
  const titles=['Desafio 30 dias de movimento','Desafio 12 treinos no mês','Desafio Constância ABC'];
  for(let n=0;n<3;n++)await db.fitnessChallenge.upsert({where:{id:tag('challenge-'+n)},create:{id:tag('challenge-'+n),groupId:tag('group-'+n),title:titles[n],startsAt:localTrainingDate(now-30*86400000),endsAt:today,goal:n===0?30:12,metric:n===0?'DAYS':'WORKOUTS'},update:{}});
  const completed=await db.trainingSession.findFirst({where:{accountId:r.id,status:'COMPLETED'},orderBy:{startedAt:'desc'},include:{photos:{take:6}}});
  for(let n=0;n<40;n++){
    const own=n===3||n===20,u=own?r:users[n%8],privatePost=n>=32&&n%4===0,g=n>=24&&n<32?(n%4):null,visibility=privatePost?'PRIVATE':g!==null?'GROUP':n%3===0?'PUBLIC':'FRIENDS';
    const post=tag('post-'+String(n).padStart(2,'0')),createdAt=new Date(now-(n<3?[2,5,8][n]*3600000:(n-2)*17*3600000));
    const previous=own?await db.socialPost.findUnique({where:{id:post},select:{sessionId:true}}):null;
    const linked=own?(previous?(previous.sessionId?await db.trainingSession.findUnique({where:{id:previous.sessionId},include:{photos:{take:6}}}):null):completed):null;
    const activity={modality:linked?.modality??(own?'Musculação':modes[n%8]),activityName:linked?.name??'Atividade de demonstração',activityDate:linked?.localDate??localTrainingDate(createdAt)};
    await db.socialPost.upsert({where:{id:post},create:{id:post,authorId:u.id,requestId:post,caption:own?'Treino concluído! Cada dia de constância faz diferença. 💪':captions[n%8],...activity,visibility,groupId:g!==null?tag('group-'+g):null,challengeId:g!==null&&g<3?tag('challenge-'+g):null,demo:true,createdAt,updatedAt:createdAt,...(linked?{sessionId:linked.id}:{})},update:linked?activity:{}});
    if(!own&&n%5!==4)for(let pos=0;pos<(n===8?2:1);pos++)await db.socialPostMedia.upsert({where:{postId_position:{postId:post,position:pos}},create:{id:tag(`media-${n}-${pos}`),postId:post,position:pos,assetId:n===8&&pos===1?tag('avatar-0'):tag('photo-'+n%8)},update:{assetId:n===8&&pos===1?tag('avatar-0'):tag('photo-'+n%8)}});
    if(linked)for(const [pos,p] of linked.photos.entries())await db.socialPostMedia.upsert({where:{postId_position:{postId:post,position:pos}},create:{id:tag(`media-${n}-${pos}`),postId:post,position:pos,sessionPhotoId:p.id},update:{}});
  }
  const posts=await db.socialPost.findMany({where:{id:{startsWith:tag('post-')}},orderBy:{createdAt:'desc'}});let reactions=0,comments=0;const reactionIds:string[]=[],commentIds:string[]=[];
  const accepted=new Set(users.slice(0,4).map(u=>u.id));
  for(const [pindex,p] of posts.entries()){
    const eligible=[...users.map(u=>u.id),r.id].filter(uid=>p.visibility==='PRIVATE'?uid===p.authorId:uid===r.id?(p.authorId!==users[7].id&&(p.visibility==='PUBLIC'||(p.visibility==='GROUP'&&p.groupId!==tag('group-3'))||p.authorId===r.id||accepted.has(p.authorId))):p.authorId!==r.id||p.visibility==='PUBLIC'||p.visibility==='GROUP'||accepted.has(uid));
    for(const [j,uid] of eligible.entries())if(reactions<130&&p.visibility!=='PRIVATE'&&!(pindex===0&&uid===r.id)){const rid=tag(`reaction-${pindex}-${j}`),createdAt=new Date(+p.createdAt+60000+(eligible.length-j)*1000);reactionIds.push(rid);await db.socialPostReaction.upsert({where:{postId_userId:{postId:p.id,userId:uid}},create:{id:rid,postId:p.id,userId:uid,type:['FIRE','STRONG','CLAP','LOVE','LAUGH'][(j+pindex)%5],createdAt},update:{createdAt}});reactions++;}
    for(let j=0;j<Math.min(pindex===0?4:3,eligible.length)&&comments<72&&p.visibility!=='PRIVATE';j++){const authorId=eligible[j],comment=tag(`comment-${pindex}-${j}`);commentIds.push(comment);await db.socialComment.upsert({where:{id:comment},create:{id:comment,postId:p.id,authorId,requestId:comment,content:messages[(j+pindex)%messages.length],createdAt:new Date(+p.createdAt+120000+j*1000),updatedAt:new Date(+p.createdAt+120000+j*1000)},update:{}});await db.socialCommentReaction.upsert({where:{commentId_userId:{commentId:comment,userId:authorId}},create:{id:tag(`comment-reaction-${pindex}-${j}`),commentId:comment,userId:authorId,type:'STRONG'},update:{}});comments++;}
  }
  await db.socialPostReaction.deleteMany({where:{id:{startsWith:tag('reaction-'),notIn:reactionIds}}});await db.socialComment.deleteMany({where:{id:{startsWith:tag('comment-'),notIn:commentIds}}});
  const ownPost=tag('post-03');
  const events=[['POST_REACTION',0,'Camila reagiu à sua publicação com 🔥.',ownPost],['COMMENT',1,'Lucas comentou sua publicação.',ownPost],['FRIEND_REQUEST',4,'Duda enviou uma solicitação de amizade.',null],['FRIEND_ACCEPTED',3,'Rafael aceitou sua solicitação de amizade.',null],['GROUP_INVITE',0,'Sua comunidade de demonstração está pronta. Abra Grupos para conhecer.',null],['CHALLENGE',2,'O desafio de constância já tem atividades registradas.',null]] as const;
  for(const [n,event] of events.entries())await db.socialNotification.upsert({where:{eventKey:tag('notification-'+n)},create:{id:tag('notification-'+n),eventKey:tag('notification-'+n),recipientId:r.id,actorId:users[event[1]].id,kind:event[0],content:event[2],postId:event[3],createdAt:new Date(now-n*3600000),readAt:n>3?new Date(now):null},update:{}});
  const after=await socialPreservation(db);if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Falha na verificação de preservação dos registros preexistentes.');
  return {users:users.length,posts:posts.length,reactions:await db.socialPostReaction.count({where:{id:{startsWith:socialDemoPrefix}}}),comments:await db.socialComment.count({where:{id:{startsWith:socialDemoPrefix}}}),groups:4,challenges:3,notifications:6,preserved:true};
}
async function main(){const url=process.env.PERSONAL_DATABASE_URL??'file:./data/tapago.db',file=assertLocalSocialDatabase(url);mkdirSync('data',{recursive:true});const sqlite=new DatabaseSync(file);const backup=resolve('data',`social-before-${Date.now()}.db`);sqlite.exec(`VACUUM INTO '${backup.replaceAll("'","''")}'`);sqlite.close();const db=createDb(url);try{const before=await socialPreservation(db);if(process.argv.includes('--remove')){await removeSocialDemo(db);const after=await socialPreservation(db);if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Registros preexistentes alterados.');console.log('Somente o cenário social de demonstração foi removido.');}else{const report=await seedSocialDemo(db);writeFileSync('data/social-demo-result.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}}finally{await db.$disconnect();}}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/social-demo.ts'))void main().catch(e=>{console.error(e.message);process.exitCode=1;});
