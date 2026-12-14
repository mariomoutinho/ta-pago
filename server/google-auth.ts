import { Router, type Request, type Response } from 'express';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Db } from './db';
import { hashPassword } from './security';
import { HttpError } from './evaluations';
import { enrollmentOrigin } from './enrollment';

export type GoogleSettings = { clientId: string; clientSecret: string; origin: string };
type GoogleIdentity = { sub: string; email: string; name: string };
type GoogleUser = { id: string; name: string; email: string; role: string; professionalAuthorized?: boolean; passwordHash?: string };
export type GoogleOptions = { settings?: GoogleSettings; request?: typeof fetch; registrationEnabled?: boolean };
const callbackPath = '/api/auth/google/callback';
const tokenEndpoint = 'https://oauth2.googleapis.com/token';
const profileEndpoint = 'https://openidconnect.googleapis.com/v1/userinfo';

export function googleSettings(settings?: GoogleSettings): GoogleSettings | null {
  const value = settings ?? { clientId: process.env.PERSONAL_GOOGLE_CLIENT_ID ?? '', clientSecret: process.env.PERSONAL_GOOGLE_CLIENT_SECRET ?? '', origin: process.env.PERSONAL_GOOGLE_ORIGIN ?? enrollmentOrigin() };
  try {
    const url = new URL(value.origin);
    if (!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(value.clientId) || !value.clientSecret || url.origin !== value.origin || (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) || url.username || url.password) return null;
    return value;
  } catch { return null; }
}
export function googleReturnTo(input: unknown, origin: string): string {
  if (typeof input !== 'string' || input.length > 2048 || !input.startsWith('/') || input.startsWith('//') || /[\\\x00-\x20\x7f]/.test(input)) return '/';
  try { const url = new URL(input, origin); return url.origin === origin && !url.pathname.startsWith('/api/') ? url.pathname + url.search + url.hash : '/'; } catch { return '/'; }
}
export function googleIdentity(value: unknown): GoogleIdentity {
  const profile = value as Record<string, unknown> | null;
  if (!profile || typeof profile.sub !== 'string' || !/^[a-zA-Z0-9_-]{1,191}$/.test(profile.sub) || profile.email_verified !== true || typeof profile.email !== 'string' || !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/i.test(profile.email) || profile.email.length > 254) throw new HttpError(401, 'Use uma conta Gmail verificada para continuar com Google.');
  const email = profile.email.toLowerCase();
  const name = typeof profile.name === 'string' ? profile.name.trim().slice(0,120) : '';
  return { sub: profile.sub, email, name: name.length >= 2 ? name : email.split('@')[0].slice(0,120).padEnd(2, ' ') };
}
export async function googleProfile(settings: GoogleSettings, code: string, verifier: string, request = fetch): Promise<GoogleIdentity> {
  const token = await request(tokenEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: settings.clientId, client_secret: settings.clientSecret, redirect_uri: settings.origin + callbackPath, code_verifier: verifier }), redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!token.ok) throw new HttpError(401, 'Não foi possível confirmar o acesso Google.');
  const data = await token.json() as { access_token?: unknown; token_type?: unknown };
  if (typeof data.access_token !== 'string' || !data.access_token || data.access_token.length > 4096 || data.token_type !== 'Bearer' || /[\r\n]/.test(data.access_token)) throw new HttpError(401, 'Resposta Google inválida.');
  const profile = await request(profileEndpoint, { headers: { Authorization: 'Bearer ' + data.access_token }, redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!profile.ok) throw new HttpError(401, 'Não foi possível confirmar o acesso Google.');
  return googleIdentity(await profile.json());
}
export function googleAuthRoutes(db: Db, allowed: (user: GoogleUser) => boolean, establish: (req: Request, res: Response, user: GoogleUser, status?: number, returnTo?: string) => Promise<void>, options: GoogleOptions = {}) {
  const router = Router();
  router.get('/settings', (_req,res) => res.json({ enabled: !!googleSettings(options.settings) }));
  router.get('/start', (req,res) => {
    const settings = googleSettings(options.settings);
    if (!settings) { res.redirect('/entrar?googleError=1'); return; }
    const secure = settings.origin.startsWith('https:'), cookieName = secure ? '__Host-tapago_google' : 'tapago_google';
    const state = randomBytes(32).toString('hex'), verifier = randomBytes(32).toString('base64url');
    const cookie = { state, verifier, created: Date.now(), returnTo: googleReturnTo(req.query.returnTo, settings.origin) };
    res.cookie(cookieName, Buffer.from(JSON.stringify(cookie)).toString('base64url'), { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 600000 });
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({ client_id: settings.clientId, redirect_uri: settings.origin + callbackPath, response_type: 'code', scope: 'openid email profile', state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account', access_type: 'online' }).toString();
    res.redirect(url.toString());
  });
  router.get('/callback', async (req,res) => {
    const settings = googleSettings(options.settings), secure = settings?.origin.startsWith('https:') ?? process.env.NODE_ENV === 'production', cookieName = secure ? '__Host-tapago_google' : 'tapago_google';
    const raw = req.cookies[cookieName];
    res.clearCookie(cookieName, { httpOnly: true, secure, sameSite: 'lax', path: '/' });
    try {
      if (!settings || typeof raw !== 'string' || raw.length > 4096) throw new Error('state');
      const state = JSON.parse(Buffer.from(raw, 'base64url').toString()) as { state: string; verifier: string; created: number; returnTo: string };
      if (typeof req.query.state !== 'string' || !/^[a-f0-9]{64}$/.test(req.query.state) || typeof state.state !== 'string' || !/^[a-f0-9]{64}$/.test(state.state) || !timingSafeEqual(Buffer.from(req.query.state),Buffer.from(state.state)) || !Number.isFinite(state.created) || Date.now() - state.created > 600000 || state.created > Date.now() || typeof state.verifier !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(state.verifier) || req.query.error || typeof req.query.code !== 'string' || !req.query.code || req.query.code.length > 4096) throw new Error('state');
      const profile = await googleProfile(settings, req.query.code, state.verifier, options.request);
      const user = await db.$transaction(async tx => {
        let account = await tx.user.findUnique({ where: { googleSubject: profile.sub } });
        if (account) { if (!allowed(account)) throw new Error('account'); return account; }
        account = await tx.user.findUnique({ where: { email: profile.email } });
        if (account) {
          if (account.googleSubject || !allowed(account)) throw new Error('account');
          const linked = await tx.user.updateMany({ where: { id: account.id, googleSubject: null }, data: { googleSubject: profile.sub } });
          if (linked.count !== 1) throw new Error('account');
          return { ...account, googleSubject: profile.sub };
        }
        if (options.registrationEnabled === false) throw new Error('registration');
        return tx.user.create({ data: { email: profile.email, name: profile.name, role: 'student', googleSubject: profile.sub, passwordHash: await hashPassword(randomBytes(48).toString('hex')) } });
      });
      await establish(req,res,user,200,googleReturnTo(state.returnTo,settings.origin));
    } catch { res.redirect('/entrar?googleError=1'); }
  });
  return router;
}
