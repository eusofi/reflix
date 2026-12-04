export interface TmdbAuthConfig {
  mode: 'v3_key' | 'v4_bearer' | 'none';
  token?: string;
  envSource?: string;
}

const CANDIDATE_ENV_KEYS = [
  'TMDB_ACCESS_TOKEN',
  'TMDB_READ_ACCESS_TOKEN',
  'TMDB_API_KEY',
  'TMDB_TOKEN',
  'TMDB_KEY',
  'VITE_TMDB_ACCESS_TOKEN',
  'VITE_TMDB_API_KEY',
] as const;

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Resolves TMDB credentials from process.env regardless of whether the user
 * supplied a v3 API key (32-char hex) or a v4 Read Access Token (JWT Bearer),
 * and regardless of which standard TMDB env variable name they used.
 */
export function resolveTmdbAuthConfig(
  env: Record<string, string | undefined>
): TmdbAuthConfig {
  for (const key of CANDIDATE_ENV_KEYS) {
    const raw = env[key];
    if (!raw) continue;

    let cleaned = stripWrappingQuotes(raw);
    if (!cleaned || cleaned.startsWith('MY_')) continue;

    if (cleaned.toLowerCase().startsWith('bearer ')) {
      cleaned = cleaned.slice(7).trim();
    }
    if (!cleaned) continue;

    // v4 Read Access Tokens are JWTs (start with eyJ and contain two dots) or long tokens
    const looksLikeJwt =
      cleaned.startsWith('eyJ') ||
      (cleaned.includes('.') && cleaned.length > 45);

    return {
      mode: looksLikeJwt ? 'v4_bearer' : 'v3_key',
      token: cleaned,
      envSource: key,
    };
  }

  return { mode: 'none' };
}
