import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {encodeLocalWave} from '../src/core/local-audio.mjs';
import {mediaRequests, projectPackage, readProjectFile} from '../src/core/project-package.mjs';
import {videoAudioLinks} from '../src/core/video.mjs';
import {missingResources} from '../src/core/project.mjs';

const id = (prefix, bytes) => prefix + createHash('sha256').update(Buffer.from(bytes)).digest('hex');
function track(value) {
  const bytes = encodeLocalWave({
    length: 100, sampleRate: 48000, numberOfChannels: 1,
    getChannelData: () => new Float32Array(100).fill(value),
  });
  return {id: id('local_audio_', bytes), name: '录音', blob: new Blob([bytes])};
}
const song = track(.5), speech = track(.2), alternate = track(.201), spare = track(.9);
const container = new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,0,0,0,0,105,115,111,109]);
const video = {id: id('video_local_', container), name: '片头', format: 'mp4', blob: new Blob([container])};
const media = new Map([song, speech, alternate, spare, video].map(asset => [asset.id, asset]));
const clip = audioId => ({kind:'cutscene', video:{assetId:video.id, seconds:1, audioId}});
const bg = {stage:{background:video.id}};
const music = {music:{op:'play',assetId:song.id}};
const story = (...entries) => ({title:'物語 · A', scenes:[{entries}]});
const validate = project => ({project, missing:[]});
const pack = doc => projectPackage(doc, ({id}) => media.get(id));

test('JSON and desktop storage documents remain readable, including a BOM', async () => {
  const project = story(bg, music);
  for (const data of [project, {format:'gf2story-storage', project}]) {
    const file = new Blob(['\ufeff',JSON.stringify(data)]);
    const read = await readProjectFile(file,validate);
    assert.deepEqual(read.project,project);
    assert.deepEqual(read.media,[]);
  }
});

test('only active local references travel and a muted background adds no extra WAV', async () => {
  const ignored = {music:{op:'stop',assetId:spare.id}};
  assert.deepEqual(mediaRequests(story(bg,ignored)),[{kind:'video',id:video.id}]);
  const project = story(bg,ignored,clip(speech.id),music,bg,music);
  const file = await pack(project);
  const read = await readProjectFile(file,validate);
  assert.deepEqual(read.project,project);
  assert.deepEqual(read.media.map(m=>m.id),[speech.id,song.id,video.id]);
  assert.equal(read.media[0].videoOnly,true);
  assert.equal(read.media[1].videoOnly,false);
  assert.equal(read.media[2].audioId,speech.id);
  for (const item of read.media) {
    assert.deepEqual(await item.blob.arrayBuffer(),await media.get(item.id).blob.arrayBuffer());
  }
  assert.equal(mediaRequests(story(clip(song.id), music))[0].videoOnly,false);
});

test('two decodes of a single movie can coexist without changing earlier drafts', async () => {
  const project = story(clip(speech.id),clip(alternate.id));
  const read = await readProjectFile(await pack(project),validate);
  const movie = read.media.find(m=>m.kind==='video');
  const old = {audioId:alternate.id};
  const links = videoAudioLinks(old,movie);
  assert.deepEqual(links,{audioId:alternate.id,alternateAudioIds:[speech.id]});
  const library = {music:[speech,alternate],videos:[{id:video.id,seconds:1,...old}]};
  assert.equal(missingResources(project,library).length,1);
  Object.assign(library.videos[0],links);
  assert.deepEqual(missingResources(project,library),[]);
  assert.deepEqual(old,{audioId:alternate.id});
  assert.equal(mediaRequests(story(clip(alternate.id))).length,2);
});
test('missing or damaged media and incomplete packages are rejected before import', async () => {
  const doc = story(music);
  await assert.rejects(projectPackage(doc,()=>null), /缺少本机音视频/);
  const incorrect = await projectPackage(doc,()=>speech);
  await assert.rejects(readProjectFile(incorrect,validate),/与工程引用不一致/);
  const file = await pack(doc);
  const bytes = Buffer.from(await file.arrayBuffer());
  const at = bytes.indexOf('RIFF');
  assert.ok(at>0);
  bytes[at+50]^=1;
  for (const broken of [file.slice(0,-2),new Blob([file,'extra']),new Blob([bytes])]) {
    await assert.rejects(readProjectFile(broken,validate),/工程包不完整/);
  }
});
