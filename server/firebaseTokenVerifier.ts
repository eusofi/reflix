import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

interface CertCacheEntry {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCacheEntry | null = null;
let cachedProjectId: string | null = null;
let cachedAuthDomain: string | null = null;

function readFirebaseAppletConfig(): { projectId?: string; authDomain?: string } {
  const configPath = path.resolve(__dirname, '../firebase-applet-config.json');
  return JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId?: string;
    authDomain?: string;
  };
}

export function getConfiguredFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  const raw = readFirebaseAppletConfig();
  if (!raw.projectId || typeof raw.projectId !== 'string') {
    throw new Error('Firebase projectId ausente em firebase-applet-config.json');
  }
  cachedProjectId = raw.projectId;
  return cachedProjectId;
}

export function getConfiguredFirebaseAuthDomain(): string {
  if (cachedAuthDomain) return cachedAuthDomain;
  const raw = readFirebaseAppletConfig();
  if (raw.authDomain && typeof raw.authDomain === 'string') {
    cachedAuthDomain = raw.authDomain;
    return cachedAuthDomain;
  }
  cachedAuthDomain = `${getConfiguredFirebaseProjectId()}.firebaseapp.com`;
  return cachedAuthDomain;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 60 ? parsed : 3600;
}

async function fetchGooglePublicCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAtMs > now) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`Falha ao obter chaves públicas do Google (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(segment.length / 4) * 4, '=');
  const raw = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(raw) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const padded = segment
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(segment.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

export interface VerifyTokenOptions {
  projectId?: string;
  nowMs?: number;
  certResolver?: (kid: string) => Promise<string | undefined>;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  options: VerifyTokenOptions = {}
): Promise<VerifiedFirebaseUser> {
  if (typeof idToken !== 'string' || idToken.length < 40 || idToken.length > 8192) {
    throw new Error('Token de autenticação inválido.');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Formato JWT inválido.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  try {
    header = decodeBase64UrlJson(headerB64);
    payload = decodeBase64UrlJson(payloadB64);
  } catch {
    throw new Error('Não foi possível decodificar o token.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Algoritmo ou identificador de chave não suportado.');
  }

  const projectId = options.projectId || getConfiguredFirebaseProjectId();
  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);

  if (payload.aud !== projectId) {
    throw new Error('Audiência do token não corresponde ao projeto.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Emissor do token inválido.');
  }
  if (
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128
  ) {
    throw new Error('Subject do token inválido.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
    throw new Error('Token emitido no futuro.');
  }
  if (
    typeof payload.email !== 'string' ||
    payload.email_verified !== true ||
    !payload.email.includes('@')
  ) {
    throw new Error('Conta Google com e-mail verificado é obrigatória.');
  }

  let certPem: string | undefined;
  if (options.certResolver) {
    certPem = await options.certResolver(header.kid);
  } else {
    let certs = await fetchGooglePublicCerts(false);
    certPem = certs[header.kid];
    if (!certPem) {
      certs = await fetchGooglePublicCerts(true);
      certPem = certs[header.kid];
    }
  }

  if (!certPem) {
    throw new Error('Chave pública de verificação não encontrada.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigBuf = decodeBase64UrlBuffer(signatureB64);
  const validSignature = verifier.verify(certPem, sigBuf);
  if (!validSignature) {
    throw new Error('Assinatura do token Firebase inválida.');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    name: typeof payload.name === 'string' ? payload.name.slice(0, 80) : undefined,
  };
}
