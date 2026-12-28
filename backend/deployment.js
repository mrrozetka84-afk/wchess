// Render terminates TLS before forwarding HTTP to Bun. Keep all API requests same-origin.
export function deployment(env) {
  const renderOrigin = env.RENDER_EXTERNAL_URL?.trim() || '';
  const render = Boolean(renderOrigin || env.RENDER_SERVICE_TYPE === 'web');
  const publicOrigin = (env.PUBLIC_ORIGIN || env.ORIGIN || '').trim();
  const port = Number(env.PORT || (render ? 10000 : 3000));
  const hostname = env.HOST || (render ? '0.0.0.0' : '127.0.0.1');
  for (const origin of [publicOrigin, renderOrigin]) {
    if (origin && new URL(origin).origin !== origin) throw Error('Invalid public origin: ' + origin);
  }
  const local = ['http://localhost:'+port,'http://127.0.0.1:'+port,'http://[::1]:'+port];
  function acceptOrigin(request) {
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    if (!origin || (site && site !== 'same-origin')) return false;
    const url = new URL(request.url);
    // Browser Host and Origin are automatically supplied and cannot be set by cross-site script.
    const host = request.headers.get('host') || url.host;
    if (render) {
      // Render routes existing custom domains to this service and redirects HTTP to HTTPS.
      if (origin !== 'https://' + host) return false;
      return !publicOrigin || origin === publicOrigin || origin === renderOrigin;
    }
    return publicOrigin ? origin === publicOrigin : local.includes(origin) && origin === url.origin;
  }
  return {render,renderOrigin,publicOrigin,port,hostname,acceptOrigin};
}
