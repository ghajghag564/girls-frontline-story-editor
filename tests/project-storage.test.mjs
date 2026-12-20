import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {Readable} from 'node:stream';
import {ProjectStore} from '../src/server/project-store.mjs';
import {projectRoute} from '../src/server/project-routes.mjs';
import {EditorDocument} from '../src/core/editor-document.mjs';
import {ProjectSaveQueue} from '../src/core/project-save-queue.mjs';

const sample=title=>({formatVersion:1,title,catalogVersion:'test',scenes:[
 {id:'s',title:'test',entries:[{id:'line',kind:'dialogue',text:'简单测试',hold:1}]},
]});
async function setup(t){
 const temp=await fs.realpath(os.tmpdir());
 const root=await fs.mkdtemp(path.join(temp,'gfse-store-'));
 t.after(async()=>{
  assert.equal(path.dirname(await fs.realpath(root)),temp);
  await fs.rm(root,{recursive:true});
 });
 const store=new ProjectStore(root);
 await store.initialize();
 return {root,store};
}

test('project existence stops at the first record, repeated lists reuse only metadata',async t=>{
 const {store}=await setup(t);
 assert.equal(await store.hasProjects(),false);
 const one=await store.create(sample('one'));
 await store.create(sample('two'));
 let reads=0;
 const read=store.readRecord.bind(store);
 store.readRecord=(...args)=>{reads++;return read(...args);};
 assert.equal(await store.hasProjects(),true);
 assert.equal(reads,1);
 const list=await store.list();
 assert.equal(reads,2);
 list[0].title='mutated';
 assert.ok((await store.list()).every(row=>['one','two'].includes(row.title)));
 assert.equal(reads,2);
 await store.open(one.id);
 assert.equal(reads,3);
 await store.save(one.id,sample('new draft'),{recovery:true,expectedRevision:1});
 assert.equal(reads,3);
 const row=(await store.list()).find(p=>p.id===one.id);
 assert.equal(row.title,'one');
 assert.ok(row.recoveryToken);
 await store.save(one.id,sample('another'),{recovery:true,expectedRevision:1});
 await assert.rejects(store.delete(one.id,{expectedRevision:row.revision,expectedRecovery:row.recoveryToken}),e=>e.code==='CONFLICT');
 assert.equal((await store.openWithRecovery(one.id)).recovery.project.title,'another');
});

test('another writer, a damaged file and removal invalidate metadata without disturbing other records',async t=>{
 const {store,root}=await setup(t);
 const other=new ProjectStore(root);
 const {id}=await store.create(sample('before'));
 const good=await store.create(sample('good'));
 await store.open(id);
 await other.save(id,sample('update'),{expectedRevision:1});
 await assert.rejects(store.save(id,sample('stale'),{expectedRevision:1}),e=>e.code==='CONFLICT');
 assert.equal((await store.list()).find(row=>row.id===id).title,'update');
 const filename=id+'.gf2story.json';
 const bad=sample('broken');
 bad.scenes[0].entries[0].kind='unknown';
 await store.files.atomicWrite(filename,JSON.stringify({revision:2,savedAt:'2026-01-01',project:bad}));
 await store.list();
 await assert.rejects(store.save(id,sample('never'),{expectedRevision:2}),/条目/);
 await store.files.atomicWrite(filename,'invalid');
 assert.deepEqual((await store.list()).map(row=>row.id),[good.id]);
 await assert.rejects(store.save(id,sample('never'),{expectedRevision:2}),SyntaxError);
 await fs.unlink(path.join(root,filename));
 await assert.rejects(store.save(id,sample('never'),{expectedRevision:2}),error=>error.code==='ENOENT');
 assert.equal((await store.open(good.id)).project.title,'good');
});

test('the compact save protocol is optional and draft references are checked separately',async t=>{
 const {store}=await setup(t);
 const catalog={version:'test',characters:[],music:[],backgrounds:[]};
 const request=async(method,route,body)=>{
  const input=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
  input.method=method;input.headers={'content-type':'application/json'};
  const headers={};
  const response={setHeader:(key,value)=>{headers[key]=value;}};
  return {...await projectRoute(input,response,new URL('/api/projects'+route,'http://localhost'),{store,catalog}),headers};
 };
 assert.deepEqual((await request('GET','?exists=1')).data,{exists:false});
 const {data:record,status}=await request('POST','?summary=1',sample('A'));
 assert.equal(status,201);
 assert.deepEqual(Object.keys(record).sort(),['id','revision','savedAt']);
 const path='/'+record.id;
 assert.deepEqual((await request('GET','?exists=1')).data,{exists:true});
 const draft=sample('B');draft.scenes[0].entries[0].stage={background:'absent'};
 const backup=await request('PATCH',path+'?summary=1',{project:draft,expectedRevision:1});
 assert.equal(backup.data.revision,1);
 assert.equal(backup.data.project,undefined);
 const opened=(await request('GET',path)).data;
 assert.equal(opened.project.title,'A');
 assert.equal(opened.recovery.project.title,'B');
 assert.deepEqual(opened.missing,[]);
 assert.equal(opened.recoveryMissing[0].assetId,'absent');
 const saved=await request('PUT',path+'?summary=1',{project:sample('C'),expectedRevision:1});
 assert.equal(saved.data.revision,2);
 const downloaded=await request('GET',path+'/download');
 assert.match(downloaded.headers['Content-Disposition'],/gf2story/);
 assert.deepEqual(downloaded.data,sample('C'));
 assert.equal((await request('GET',path)).data.recovery,null);
 assert.deepEqual((await request('POST','',sample('legacy'))).data.project,sample('legacy'));
 assert.deepEqual((await request('PUT',path,{project:sample('D'),expectedRevision:2})).data.project,sample('D'));
});

test('queued immutable saves keep the old document and revision across edits and activation',async()=>{
 const calls=[];
 const saves=new ProjectSaveQueue(async(route,{method,body})=>{
  calls.push({route,method,body});return {id:'created',revision:method==='PATCH'?1:2};
 });
 const doc=new EditorDocument(sample('first'));
 saves.activate('A',1);
 const first=saves.saveSnapshot(doc.project);
 doc.edit({sceneId:'s',lineId:'line'},({project})=>{project.title='second';});
 const next=saves.saveSnapshot(doc.project,{manual:true});
 saves.activate('B',7);
 const third=saves.save(sample('other'),{manual:true});
 assert.equal((await first).current,false);
 assert.equal((await next).current,false);
 assert.equal((await third).current,true);
 assert.deepEqual(calls.map(c=>[c.route,c.body.project.title,c.body.expectedRevision]),[
  ['/projects/A','first',1],['/projects/A','second',1],['/projects/B','other',7],
 ]);
});
