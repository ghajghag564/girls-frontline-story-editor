import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {release} from '../src/core/release.mjs';
import {checkForUpdate,compareRelease,latestReleaseApi,updateConnectSources} from '../src/core/update-check.mjs';

const published = tag_name => ({tag_name, draft: false, prerelease: false});

test('editor and service identify the same local version', async () => {
  const html = await readFile(new URL('../src/web/index.html',import.meta.url),'utf8');
  assert.equal(html.match(/data-editor-version="([^"]+)"/)?.[1], release.version);
});

test('compare stable release numbers numerically, including local builds and RCs', () => {
  for (const [local,tag,status] of [
    ['0.1.60','v0.1.60','current'],
    ['0.1.60+local','0.1.60','current'],
    ['0.1.60-rc.2','v0.1.60','available'],
    ['0.1.60','v0.1.100','available'],
    ['0.9.99','v0.10.0','available'],
    ['1.0.0','v0.99.99','ahead'],
    ['0.1.60','v0.1.9','ahead'],
  ]) {
    assert.deepEqual(compareRelease(local,published(tag)),{status,latest:tag.replace(/^v/,'')});
  }
});

test('malformed, draft or pre-release data never produces an update verdict', () => {
  const stable = published('v0.1.60');
  for (const item of [
    null, {}, {tag_name:'v0.1.60'}, {...stable,draft:true}, {...stable,prerelease:true},
    ...[123,'v0.1','v0.1.61-beta.1','v0.01.60','v0.1.9007199254740992','<b>v1.0.0</b>'].map(published),
  ]) assert.deepEqual(compareRelease('0.1.60',item),{status:'invalid'});
  assert.deepEqual(compareRelease('unknown',stable),{status:'invalid'});
});

test('the request uses the public latest-release endpoint without credentials or local data', async () => {
  assert.equal(latestReleaseApi,'https://api.github.com/repos/ghajghag564/girls-frontline-story-editor/releases/latest');
  let calls = 0;
  const result = await checkForUpdate('0.1.60', async (url,options) => {
    calls++;
    const request = new Request(url,options);
    assert.equal(url,latestReleaseApi);
    assert.equal(request.method,'GET');
    assert.equal(request.body,null);
    assert.equal(request.credentials,'omit');
    assert.equal(request.referrerPolicy,'no-referrer');
    assert.equal(request.redirect,'error');
    assert.equal(request.cache,'no-store');
    assert.deepEqual([...request.headers.keys()],['accept']);
    return Response.json({...published('v0.2.0'),html_url:'https://example.org',body:'untrusted'});
  });
  assert.equal(calls,1);
  assert.deepEqual(result,{status:'available',latest:'0.2.0',source:'GitHub'});
});

test('offline, rate limited and malformed responses are distinct from being up to date', async () => {
  for (const [code,status] of [[403,'limited'],[429,'limited'],[404,'unpublished'],[503,'unreachable'],[200,'invalid']]) {
    assert.deepEqual(await checkForUpdate('0.1.60',async () => new Response('not JSON',{status:code})),{status});
  }
  assert.deepEqual(await checkForUpdate('0.1.60',async () => {throw new TypeError('offline')}),{status:'unreachable'});
});

const shields = 'https://img.shields.io/github/v/release/ghajghag564/girls-frontline-story-editor.json';
const badgen = 'https://badgen.net/github/release/ghajghag564/girls-frontline-story-editor/latest?cache=300';
const svg = title => new Response('<svg role="img"><title>'+title+'</title></svg>',
  {headers:{'Content-Type':'image/svg+xml; charset=utf-8'}});

test('a blocked GitHub request falls back to the exact public release badge without credentials', async () => {
  const calls = [], progress = [];
  const result = await checkForUpdate('0.1.60',async (url,options) => {
    calls.push(new Request(url,options));
    if (url === latestReleaseApi) throw new TypeError('offline');
    return Response.json({label:'release',message:'v0.1.100',link:['https://example.org']});
  },name => progress.push(name));
  assert.deepEqual(result,{status:'available',latest:'0.1.100',source:'Shields.io'});
  assert.deepEqual(calls.map(r => r.url),[latestReleaseApi,shields]);
  assert.deepEqual(progress,['GitHub','Shields.io']);
  for (const r of calls) {
    assert.equal(r.credentials,'omit');
    assert.equal(r.referrerPolicy,'no-referrer');
    assert.equal(r.redirect,'error');
    assert.equal(r.body,null);
    assert.deepEqual([...r.headers.keys()],['accept']);
  }
  assert.equal(updateConnectSources,[latestReleaseApi,shields,badgen.split('?')[0]].join(' '));
});

test('rate limited GitHub and invalid Shields results fall through to the latest-release badge', async () => {
  for (const invalid of [{label:'tag',message:'v1.0.0'},{label:'release',message:'v0.2.0-rc.1'},
    {label:'release',message:'v9.0.0',isError:true},{label:'release',message:'unknown'}]) {
    const calls = [];
    const result = await checkForUpdate('0.1.60',async url => {
      calls.push(url);
      if (url === latestReleaseApi) return new Response(null,{status:429});
      if (url === shields) return Response.json(invalid);
      return svg('release: v0.1.60');
    });
    assert.deepEqual(calls,[latestReleaseApi,shields,badgen]);
    assert.deepEqual(result,{status:'current',latest:'0.1.60',source:'Badgen'});
  }
});

test('no usable source means no verdict, including HTML or non-release badge text', async () => {
  for (const response of [svg('release: v1.0.0-beta'),svg('tag: v1.0.0'),svg('release: <b>v1.0.0</b>'),
    new Response('<svg><title>release: v1.0.0</title></svg>',{headers:{'content-type':'text/html'}})]) {
    const result = await checkForUpdate('0.1.60',async url => {
      if (url !== badgen) throw new TypeError('unreachable');
      return response;
    });
    assert.deepEqual(result,{status:'unreachable'});
  }
});

test('missing or unrecognized official releases cannot be overridden by cached badges', async () => {
  for (const [response,status] of [[new Response(null,{status:404}),'unpublished'],
    [Response.json(published('future-version')),'invalid'],[Response.json({...published('v1.0.0'),draft:true}),'invalid']]) {
    const result = await checkForUpdate('0.1.60',async url => url === latestReleaseApi
      ? response : Response.json({label:'release',message:'v0.1.60'}));
    assert.deepEqual(result,{status});
  }
});

test('an oversized backup response is discarded before extracting its version', async () => {
  const result = await checkForUpdate('0.1.60',async url => {
    if (url === latestReleaseApi) throw new TypeError('unreachable');
    if (url === shields) return Response.json({label:'release',message:'v9.0.0',padding:'x'.repeat(32768)});
    return svg('release: v0.1.61');
  });
  assert.deepEqual(result,{status:'available',latest:'0.1.61',source:'Badgen'});
});
