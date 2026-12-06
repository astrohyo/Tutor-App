export function tutorApiUrl(baseUrl, route) {
  if (!baseUrl) throw new Error('Tutor API base URL is missing');
  return new URL(route, baseUrl.replace(/\/+$/, '') + '/').href;
}
