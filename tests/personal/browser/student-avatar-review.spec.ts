import {test,expect} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import type {Server} from 'node:http';
import {createDb,type Db} from '../../../server/db';
import {createTestApp} from '../fixtures';
import {socialPreservation} from '../../../server/scenarios/social-preservation';

const enabled=process.env.AVATAR_LOCAL_REVIEW==='1',base='http://127.0.0.1:3215',out='data/avatar-review';
const folder=path.resolve('data/avatar-review-fixture-'+randomBytes(5).toString('hex'));
let db:Db,source:Db,server:Server,userId='',name='',token='',originalAsset:string|null=null,before='';
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function fingerprint(){return hash([await socialPreservation(source),await source.socialProfile.findUnique({where:{userId}}),await source.socialAsset.count(),await source.trainingSessionPhoto.count()]);}
test.beforeAll(async()=>{
  if(!enabled)return;mkdirSync(out,{recursive:true});mkdirSync(folder);
  source=createDb();const user=await source.user.findFirstOrThrow({where:{name:'Ronaldo',role:'student'}});userId=user.id;name=user.name;before=await fingerprint();
  const copy=path.join(folder,'review.db').replaceAll('\\','/');await source.$executeRawUnsafe(`VACUUM INTO '${copy.replaceAll("'","''")}'`);db=createDb('file:'+copy);
  const profile=await db.socialProfile.findUnique({where:{userId}});originalAsset=profile?.avatarAssetId??null;
  if(!originalAsset){const asset=await db.socialAsset.create({data:{ownerId:userId,requestId:'avatar-review-original',image:readFileSync('assets/demo-social/lucas.jpg'),thumbnail:readFileSync('assets/demo-social/lucas-thumb.jpg')}});originalAsset=asset.id;}
  await db.socialProfile.upsert({where:{userId},create:{userId,avatarAssetId:originalAsset,discoverable:false},update:{avatarAssetId:originalAsset}});
  token=randomBytes(32).toString('hex');await db.session.create({data:{id:createHash('sha256').update(token).digest('hex'),userId,expiresAt:new Date('9999-12-31T00:00:00Z')}});
  process.env.PERSONAL_APP_ORIGINS=base;server=createTestApp(db).listen(3215,'127.0.0.1');
});
test.afterAll(async()=>{
  if(!enabled)return;
  try{await new Promise<void>(r=>server.close(()=>r()));await db.$disconnect();const unchanged=before===await fingerprint();writeFileSync(out+'/preservation.json',JSON.stringify({unchanged,method:'SQLite VACUUM INTO: alterações e capturas em cópia isolada; original somente leitura',originalAvatarUntouched:true},null,2));expect(unchanged).toBe(true);}finally{await source.$disconnect();if(!folder.startsWith(path.resolve('data')+path.sep))throw Error('Pasta inesperada');rmSync(folder,{recursive:true,force:true});}
});
for(const theme of ['dark','light'])test(`avatar de Ronaldo em cópia isolada, estados e larguras ${theme}`,async({page,context})=>{
  test.skip(!enabled,'Somente AVATAR_LOCAL_REVIEW=1.');test.setTimeout(180000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await db.socialProfile.update({where:{userId},data:{avatarAssetId:originalAsset}});
  await context.addCookies([{name:'tapago_session',value:token,url:base,httpOnly:true,sameSite:'Strict'}]);await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:393,height:852});
  const shot=async(label:string)=>{await page.screenshot({path:`${out}/${theme}-${label}.png`,animations:'disabled'});};
  const edit=()=>page.getByRole('button',{name:'Alterar foto do perfil',exact:true});
  const close=()=>page.getByTestId('dialog-panel').getByRole('button',{name:'Fechar Foto do perfil',exact:true});
  await page.goto(base+'/perfil');await expect(page.getByTestId('avatar-camera')).toBeVisible();await shot('01-profile-photo');
  const avatar=await edit().boundingBox();expect(avatar!.width).toBe(112);expect(Math.abs(avatar!.x+56-393/2)).toBeLessThan(2);await expect(page.getByText('Alterar foto do perfil',{exact:true})).toHaveCount(0);
  await edit().click();await shot('02-manager-photo');await expect(page.getByRole('button',{name:'Salvar',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Ampliar foto do perfil',exact:true}).click();await expect(page.getByRole('img',{name:'Fotografia do perfil ampliada',exact:true})).toBeVisible();await shot('03-expanded');await page.getByTestId('dialog-panel').getByRole('button',{name:'Fechar Fotografia do perfil',exact:true}).click();
  await page.getByRole('button',{name:'Remover foto',exact:true}).click();await shot('04-remove-confirm');await page.getByRole('button',{name:'Continuar editando',exact:true}).click();await close().click();
  await edit().focus();await expect(edit()).toBeFocused();await page.keyboard.press('Enter');await expect(page.getByTestId('dialog-panel')).toBeVisible();await close().click();
  for(const width of [320,360,390,393,430,768,1440]){
    await page.setViewportSize({width,height:852});await shot(`profile-${width}`);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const target=await edit().boundingBox(),identity=await page.getByTestId('student-profile-identity').boundingBox();expect(Math.abs(target!.x+56-identity!.x-identity!.width/2)).toBeLessThan(2);
    await edit().click();const panel=await page.getByTestId('dialog-panel').boundingBox();expect(panel!.x).toBeGreaterThanOrEqual(0);expect(panel!.x+panel!.width).toBeLessThanOrEqual(width);await shot(`manager-${width}`);await close().click();
  }
  await page.setViewportSize({width:393,height:852});await edit().click();
  const choose=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Escolher da galeria',exact:true}).click();await(await choose).setFiles('assets/demo-social/helena.jpg');await expect(page.getByRole('button',{name:'Salvar',exact:true})).toBeVisible();await shot('05-new-photo');
  await close().click();await shot('06-discard-confirm');await page.getByRole('button',{name:'Descartar alteração',exact:true}).click();expect((await db.socialProfile.findUniqueOrThrow({where:{userId}})).avatarAssetId).toBe(originalAsset);
  await edit().click();const selected=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Escolher da galeria',exact:true}).click();await(await selected).setFiles('assets/demo-social/helena.jpg');await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.getByTestId('dialog-panel')).toHaveCount(0);await shot('07-saved');
  const saved=(await db.socialProfile.findUniqueOrThrow({where:{userId}})).avatarAssetId;expect(saved).not.toBe(originalAsset);
  const post=await db.socialPost.create({data:{authorId:userId,requestId:'avatar-review-post-'+theme,caption:'Registro de validação visual do avatar',modality:'Musculação',visibility:'FRIENDS',demo:true}});
  await page.goto(base);const card=page.getByTestId('social-post-'+post.id);await expect(card.getByRole('img',{name:`Avatar de ${name}`,exact:true})).toBeVisible();await shot('08-feed-updated');
  await card.getByRole('button',{name:'Ver 0 comentários',exact:true}).click();await page.getByLabel('Escreva um comentário',{exact:true}).fill('Avatar atualizado no comentário');await page.getByRole('button',{name:'Enviar comentário',exact:true}).click();await expect(page.getByText('Avatar atualizado no comentário',{exact:true})).toBeVisible();await shot('09-comment-updated');
  await page.goto(base+'/perfil');await page.reload();await expect(page.getByTestId('avatar-camera')).toBeVisible();await edit().click();await page.getByRole('button',{name:'Remover foto',exact:true}).click();await page.getByRole('button',{name:'Confirmar remoção',exact:true}).click();await expect(page.getByTestId('dialog-panel')).toHaveCount(0);await expect(page.getByTestId('avatar-add')).toBeVisible();await shot('10-profile-empty');
  await page.getByRole('button',{name:'Adicionar foto do perfil',exact:true}).click();await expect(page.getByRole('button',{name:'Remover foto',exact:true})).toHaveCount(0);await shot('11-manager-empty');await page.getByTestId('dialog-backdrop').click({position:{x:2,y:2}});await expect(page.getByTestId('dialog-panel')).toHaveCount(0);
  await page.goto(base);await expect(page.getByTestId('social-post-'+post.id).getByRole('img',{name:`Avatar de ${name}`,exact:true})).toBeVisible();await shot('12-feed-empty-avatar');
  expect(errors).toEqual([]);
});
