const repository = 'ghajghag564/girls-frontline-story-editor';
export const latestReleaseApi = `https://api.github.com/repos/${repository}/releases/latest`;
// Both badges use the GitHub "latest" release, not the newest commit or tag.
const sources = [
  {name:'GitHub', url:latestReleaseApi, accept:'application/vnd.github+json'},
  {name:'Shields.io', url:`https://img.shields.io/github/v/release/${repository}.json`, accept:'application/json'},
  {name:'Badgen', url:`https://badgen.net/github/release/${repository}/latest?cache=300`, accept:'image/svg+xml'},
];
// CSP source expressions use the path without the query string.
export const updateConnectSources = sources.map(({url}) => url.split('?')[0]).join(' ');

// GitHub supplies the stable release. A local RC with the same numbers precedes it.
function parseVersion(value) {
  if (typeof value !== 'string' || value.length > 128) return null;
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[a-z0-9-]+(?:\.[a-z0-9-]+)*)?(?:\+[a-z0-9-]+(?:\.[a-z0-9-]+)*)?$/i.exec(value);
  if (!match) return null;
  const parts = match.slice(1, 4).map(Number);
  if (!parts.every(Number.isSafeInteger)) return null;
  return {parts, prerelease: Boolean(match[4])};
}

export function compareRelease(currentVersion, release) {
  if (release?.draft !== false || release?.prerelease !== false) return {status:'invalid'};
  return compareVersion(currentVersion, release.tag_name);
}

function compareVersion(currentVersion, tag) {
  const current = parseVersion(currentVersion);
  const latest = parseVersion(tag);
  if (!current || !latest || latest.prerelease) {
    return {status: 'invalid'};
  }
  let status = current.prerelease ? 'available' : 'current';
  for (let i = 0; i < latest.parts.length; i++) {
    if (latest.parts[i] === current.parts[i]) continue;
    status = latest.parts[i] > current.parts[i] ? 'available' : 'ahead';
    break;
  }
  return {status, latest: latest.parts.join('.')};
}

async function readBadge(response, name) {
  const type = response.headers.get('content-type')?.split(';')[0].trim();
  if (type !== (name === 'Shields.io' ? 'application/json' : 'image/svg+xml') || !response.body) return;
  // The two badges are small. Bound the decoded bytes even on a chunked response.
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 32768) {
      await reader.cancel();
      return;
    }
    text += decoder.decode(value,{stream:true});
  }
  text += decoder.decode();
  if (name === 'Shields.io') {
    const badge = JSON.parse(text);
    if (badge?.label === 'release' && !badge.isError) return badge.message;
    return;
  }
  // Read only the plain version in the badge title. Never render the SVG.
  return /^<svg\b[^>]*>\s*<title>release: ([^<]{1,128})<\/title>/.exec(text)?.[1];
}

async function querySource(currentVersion, request, source) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await request(source.url, {
      headers: {Accept: source.accept}, signal: controller.signal,
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store',
    });
    if (response.status === 403 || response.status === 429) return {status: 'limited'};
    if (response.status === 404 && source.url === latestReleaseApi) return {status: 'unpublished'};
    if (!response.ok) return {status: 'unreachable'};
    if (source.url === latestReleaseApi) return compareRelease(currentVersion, await response.json());
    return compareVersion(currentVersion, await readBadge(response, source.name));
  } catch (error) {
    if (controller.signal.aborted) return {status:'timeout'};
    return {status: error instanceof SyntaxError ? 'invalid' : 'unreachable'};
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForUpdate(currentVersion, request = fetch, onProgress = () => {}) {
  let firstFailure;
  for (const source of sources) {
    onProgress(source.name);
    const result = await querySource(currentVersion, request, source);
    if (result.latest) return {...result, source:source.name};
    // A missing or unrecognized official release must not be replaced by a cached version.
    if (source.url === latestReleaseApi && ['unpublished','invalid'].includes(result.status)) return result;
    firstFailure ??= result;
  }
  return firstFailure;
}
