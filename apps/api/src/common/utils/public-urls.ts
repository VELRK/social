export function publicWebOrigin() {
  const list = (process.env.WEB_ORIGIN ?? 'http://localhost:3001')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return list.find((origin) => origin.includes(':3001')) ?? list[0] ?? 'http://localhost:3001';
}

export function publicApiBase() {
  if (process.env.PUBLIC_API_URL) return process.env.PUBLIC_API_URL.replace(/\/$/, '');
  const port = process.env.API_PORT ?? '4000';
  const prefix = process.env.API_PREFIX ?? 'api/v1';
  return `http://localhost:${port}/${prefix}`;
}

export function publicOrigin() {
  if (process.env.PUBLIC_ORIGIN) return process.env.PUBLIC_ORIGIN.replace(/\/$/, '');
  return publicApiBase().replace(/\/api\/v1$/, '');
}

export function absolutePublicUrl(pathOrUrl: string) {
  if (!pathOrUrl) return pathOrUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin = publicOrigin();
  return `${origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function metaWebhookUrl() {
  return `${publicApiBase()}/webhooks/meta`;
}

export function metaOAuthRedirectUrl() {
  return `${publicApiBase()}/webhooks/meta/oauth`;
}
