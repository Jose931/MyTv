// Contraseñas, códigos y cifrado con Web Crypto (research D-04, D-05 y D-08).
import type { Env } from './common';

const encoder = new TextEncoder();

/** Vueltas para contraseñas nuevas. Comprobado en el servicio publicado (research D-19, P-2). */
export const ITERATIONS = 100000;

type Bytes = Uint8Array<ArrayBuffer>;

export function toBase64(bytes: Bytes): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

export function fromBase64(text: string): Bytes {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function toHex(bytes: Bytes): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomBytes(n: number): Bytes {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** Compara sin que el tiempo dependa de en qué posición difieren. */
function sameBytes(a: Bytes, b: Bytes): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hmac(secret: string, text: string): Promise<Bytes> {
  // Sin secreto no se puede seguir: guardaría contraseñas peor protegidas sin que nadie se enterase.
  if (!secret) throw new Error('Falta PEPPER');
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

async function derive(env: Env, password: string, salt: Bytes, iterations: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', await hmac(env.PEPPER, password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

export interface PasswordRecord {
  pass_hash: string;
  pass_salt: string;
  pass_iter: number;
}

export async function hashPassword(env: Env, password: string): Promise<PasswordRecord> {
  const salt = randomBytes(16);
  const hash = await derive(env, password, salt, ITERATIONS);
  return { pass_hash: toBase64(hash), pass_salt: toBase64(salt), pass_iter: ITERATIONS };
}

export async function verifyPassword(env: Env, password: string, rec: PasswordRecord): Promise<boolean> {
  const hash = await derive(env, password, fromBase64(rec.pass_salt), rec.pass_iter);
  return sameBytes(hash, fromBase64(rec.pass_hash));
}

/** Código aleatorio de 32 bytes, en hexadecimal (sesiones y enlaces de recuperación). */
export function randomToken(): string {
  return toHex(randomBytes(32));
}

export async function sha256(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
}

function dataKey(env: Env): Promise<CryptoKey> {
  const raw = fromBase64(env.DATA_KEY || '');
  if (raw.length !== 32) throw new Error('DATA_KEY debe tener 32 bytes en base64');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Cifra con AES-GCM y un vector nuevo cada vez. Resultado: `vector.cifrado`, en base64. */
export async function encryptJson(env: Env, value: unknown): Promise<string> {
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await dataKey(env), encoder.encode(JSON.stringify(value)));
  return toBase64(iv) + '.' + toBase64(new Uint8Array(data));
}

export async function decryptJson<T>(env: Env, text: string): Promise<T> {
  const [iv, data] = text.split('.');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, await dataKey(env), fromBase64(data));
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

/** Huella de servidor + usuario: reconoce una IPTV sin guardar sus datos a la vista (D-08). */
export async function iptvKey(env: Env, server: string, username: string): Promise<string> {
  return toHex(await hmac(env.PEPPER, server + '|' + username));
}
