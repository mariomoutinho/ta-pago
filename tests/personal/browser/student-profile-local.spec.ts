import { test, expect } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createDb } from '../../../server/db';
const enabled=process.env.RONALDO_LOCAL_REVIEW==='1',db=createDb(),base='http://localhost:3003';
let token='',accountId='',before='';
async function fingerprint(){const values=await Promise.all([db.user.findMany({orderBy:{id:'asc'}}),db.student.findMany({orderBy:{id:'asc'}}),db.workoutPlan.findMany({orderBy:{id:'asc'}}),db.workoutCompletion.findMany({orderBy:{id:'asc'}})]);return createHash('sha256').update(JSON.stringify(values)).digest('hex');}
test.beforeAll(async()=>{if(!enabled)return;const student=await db.student.findFirstOrThrow({where:{name:'Ronaldo',linkStatus:'active',accountId:{not:null}}});accountId=student.accountId!;before=await fingerprint();token=randomBytes(32).toString('hex');await db.session.create({data:{id:createHash('sha256').update(token).digest('hex'),userId:accountId,expiresAt:new Date(Date.now()+600000)}});});
test.afterAll(async()=>{if(token){await db.session.deleteMany({where:{id:createHash('sha256').update(token).digest('hex')}});const after=await fingerprint();writeFileSync('data/student-profile-ronaldo-preservation.json',JSON.stringify({unchanged:before===after,collections:['User','Student','WorkoutPlan','WorkoutCompletion']},null,2));expect(after).toBe(before);}await db.$disconnect();});
for(const theme of ['dark','light'])test(`perfil real local de Ronaldo: capturas ${theme}`,async({page,context})=>{
  test.skip(!enabled,'Capturas locais somente com RONALDO_LOCAL_REVIEW=1.');
  await context.addCookies([{name:'tapago_session',value:token,url:base,httpOnly:true,sameSite:'Strict'}]);await page.addInitScript(value=>localStorage.setItem('tapago.theme',value),theme);await page.setViewportSize({width:393,height:852});await page.goto(base+'/perfil');
  await expect(page.getByTestId('student-profile-identity')).toContainText('Ronaldo');await expect(page.getByRole('button',{name:'Abrir meu acompanhamento',exact:true}).first()).toBeVisible();await expect(page.getByTestId('student-profile-connect')).toBeVisible();
  await page.screenshot({path:`data/student-profile-ronaldo-top-${theme}.png`,animations:'disabled'});
  const content=await page.getByTestId('student-profile-content').boundingBox();await page.setViewportSize({width:393,height:Math.ceil(content!.height+220)});await page.screenshot({path:`data/student-profile-ronaldo-full-${theme}.png`,fullPage:true,animations:'disabled'});await page.setViewportSize({width:393,height:852});
  await page.getByTestId('student-profile-identity').screenshot({path:`data/student-profile-ronaldo-identity-${theme}.png`,animations:'disabled'});
  await page.locator('[data-testid^="student-profile-teacher-"]').first().screenshot({path:`data/student-profile-ronaldo-teacher-${theme}.png`,animations:'disabled'});
  const logout=page.getByRole('button',{name:'Sair da conta',exact:true});await logout.scrollIntoViewIfNeeded();await expect(logout).toBeInViewport();await page.screenshot({path:`data/student-profile-ronaldo-bottom-${theme}.png`,animations:'disabled'});
  const connection=await page.getByTestId('student-profile-connect').boundingBox(),account=await page.getByTestId('student-profile-account').boundingBox();expect(account!.y-connection!.y-connection!.height).toBeGreaterThanOrEqual(15);await page.screenshot({path:`data/student-profile-ronaldo-connection-account-${theme}.png`,clip:{x:account!.x,y:connection!.y,width:account!.width,height:account!.y+account!.height-connection!.y},animations:'disabled'});
  await page.setViewportSize({width:320,height:852});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.reload();await page.screenshot({path:`data/student-profile-ronaldo-320-${theme}.png`,animations:'disabled'});
  const small=await page.getByTestId('student-profile-content').boundingBox();await page.setViewportSize({width:320,height:Math.ceil(small!.height+220)});await page.screenshot({path:`data/student-profile-ronaldo-full-320-${theme}.png`,fullPage:true,animations:'disabled'});
});
