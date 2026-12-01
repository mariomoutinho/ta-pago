import { randomInt } from 'node:crypto';
import type { Db } from './db';
import { HttpError } from './evaluations';
import { hashPassword, newToken, sessionKey } from './security';
import { INITIAL_PASSWORD_PREFIX } from '../shared/password';

/** A senha inicial só sai na resposta privada de emissão; o banco guarda seu hash. */
export async function issueStudentAccess(tx: Pick<Db, 'enrollmentRequest' | 'user' | 'student' | 'invitation'>, student: { id: string; name: string; email: string; phone: string; accountId: string | null; linkStatus: string }, origin: string) {
  if (!student.email || student.linkStatus === 'ended') throw new HttpError(409, 'Confira o e-mail e o vínculo do aluno antes de enviar o acesso.');
  const enrollment = await tx.enrollmentRequest.findUnique({ where: { studentId: student.id } });
  if (enrollment && enrollment.status !== 'active') throw new HttpError(409, 'Aprove o cadastro antes de enviar o acesso.');
  const existing = await tx.user.findUnique({ where: student.accountId ? { id: student.accountId } : { email: student.email.toLowerCase() } });
  if (existing && existing.role !== 'student') throw new HttpError(409, 'Este e-mail já pertence a uma conta profissional. Use o e-mail do aluno.');
  const email = existing?.email ?? student.email.toLowerCase();
  let url = `${origin}/entrar?email=${encodeURIComponent(email)}`, linked = !!student.accountId, password: string | undefined;
  if (!existing || (linked && existing.passwordHash.startsWith(INITIAL_PASSWORD_PREFIX))) {
    password = String(randomInt(0, 10000)).padStart(4, '0');
    const passwordHash = INITIAL_PASSWORD_PREFIX + await hashPassword(password);
    const account = existing ? await tx.user.update({ where: { id: existing.id }, data: { passwordHash } }) : await tx.user.create({ data: { name: student.name, email, role: 'student', passwordHash } });
    await tx.student.update({ where: { id: student.id }, data: { accountId: account.id, linkStatus: 'active' } });
    await tx.invitation.deleteMany({ where: { studentId: student.id } });
    linked = true;
  } else if (!linked) {
    const code = newToken();
    await tx.invitation.deleteMany({ where: { studentId: student.id } });
    await tx.invitation.create({ data: { studentId: student.id, tokenHash: sessionKey(code), expiresAt: new Date(Date.now() + 172800000) } });
    url = `${origin}/ativar?convite=${code}`;
  }
  return { name: student.name, email, phone: student.phone, url, linked, ...(password ? { password } : {}) };
}
