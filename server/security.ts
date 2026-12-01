import {
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { INITIAL_PASSWORD_PREFIX } from '../shared/password';
const scrypt = promisify(scryptCb);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string) {
  if (stored.startsWith(INITIAL_PASSWORD_PREFIX)) stored = stored.slice(INITIAL_PASSWORD_PREFIX.length);
  const [salt, key] = stored.split(":");
  if (!salt || !key || !/^[a-f0-9]{128}$/.test(key)) return false;
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  const expected = Buffer.from(key, "hex");
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}
export const sessionKey = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("hex");
