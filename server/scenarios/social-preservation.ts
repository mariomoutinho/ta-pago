import { createHash } from 'node:crypto';
import type { Db } from '../db';
export const socialDemoPrefix='social-demo-v1-';

/** Snapshot dos registros preexistentes, sem persistir conteúdo pessoal. */
export async function socialPreservation(db:Db) {
  const result:Record<string,{count:number;sha256:string}>={};
  const tables=await db.$queryRawUnsafe<{name:string}[]>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma_%' AND name NOT LIKE 'Social%' AND name<>'Friendship'");
  for(const {name} of tables){if(!/^[A-Za-z]+$/.test(name))continue;const rows=await db.$queryRawUnsafe<any[]>(`SELECT * FROM "${name}" WHERE id NOT LIKE '${socialDemoPrefix}%' ORDER BY id`);for(const r of rows)if(name==='FitnessChallenge')delete r.metric;const json=JSON.stringify(rows,(_k,v)=>typeof v==='bigint'?v.toString():v instanceof Uint8Array?Buffer.from(v).toString('base64'):v);result[name]={count:rows.length,sha256:createHash('sha256').update(json).digest('hex')};}
  return result;
}
