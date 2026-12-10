import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {IMAGE_LIMITS} from '../src/core/custom-images.mjs';
import {PROJECT_LIMITS,limitText} from '../src/core/project-budget.mjs';
import {validateProject,validateProjectExportSettings} from '../src/core/project.mjs';
import {duplicateScene,duplicateTitle} from '../src/core/story-order.mjs';
import {ProjectStore} from '../src/server/project-store.mjs';

function project() {
 const line={id:'intro',kind:'pause',text:'',hold:1};
 return {formatVersion:1,title:'工程',catalogVersion:'test',scenes:[{id:'scene',title:'场景',entries:[line]}]};
}

test('copy names leave room for the suffix and do not split emoji',()=>{
 const prefix='甲'.repeat(PROJECT_LIMITS.title-9);
 const name=prefix+'😀'+'乙'.repeat(7);
 const suffix=' · Copy';
 assert.equal(name.length,PROJECT_LIMITS.title);
 const copy=duplicateTitle(name,suffix);
 assert.ok(copy.endsWith(suffix));
 assert.ok(copy.isWellFormed());
 assert.ok(copy.length<=PROJECT_LIMITS.title);
 assert.equal(limitText('甲😀乙',2),'甲');
 const sceneProject=project();
 sceneProject.scenes[0].title=name;
 let sequence=0;
 const sceneCopy=duplicateScene(sceneProject,'scene',()=>String(++sequence),suffix);
 assert.equal(sceneCopy.title,copy);
 assert.notEqual(sceneCopy.entries[0].id,sceneProject.scenes[0].entries[0].id);
 assert.doesNotThrow(()=>validateProject(sceneProject));
});

test('the same export preflight accepts decimal bitrate and editable ranges',()=>{
 const settings={ratio:'16:9',resolution:1080,fps:30,bitrateMbps:8.5,codec:'h264',start:2,end:1};
 assert.doesNotThrow(()=>validateProjectExportSettings(settings));
 for(const bitrateMbps of [NaN,0,151]){
  assert.throws(()=>validateProjectExportSettings({...settings,bitrateMbps}),/码率/);
 }
 assert.throws(()=>validateProjectExportSettings({...settings,start:-1}),/导出起点/);
 assert.throws(()=>validateProjectExportSettings({...settings,end:NaN}),/导出终点/);
});

test('legacy large saves and drafts reopen and new writes stay in the readable budget',async t=>{
 const tmp=await fs.realpath(os.tmpdir());
 const root=await fs.mkdtemp(path.join(tmp,'gfse-record-size-'));
 t.after(async()=>{
  assert.equal(path.dirname(await fs.realpath(root)),tmp);
  await fs.rm(root,{recursive:true});
 });
 const store=new ProjectStore(root);
 await store.initialize();
 const small=project();
 const {id,revision}=await store.create(small);
 const heavy=project();
 heavy.title='含  空格、"引号"和😀';
 const authored='保留 \t空格、\\、引号 ":\u3000"、换行\n和表情😀';
 heavy.scenes[0].entries[0].text=authored;
 const remembered={};
 const entryCount=730;
 for(let index=0;index<entryCount;index++){
  const actorId='d691c84c-51a8-4fad-a0ec-'+String(index).padStart(12,'0');
  remembered[actorId]={x:.12345678901,y:1.2345678901,scale:.93216547891};
  heavy.scenes[0].entries.push({
   id:'line-'+index,kind:'pause',text:'',hold:1,transition:0,
   stage:{actors:[{instanceId:actorId,assetId:'model'}],compositions:{'16:9':{actors:{...remembered}}}},
  });
 }
 const record={format:'gf2story-storage',revision,savedAt:'2026-12-03T00:00:00Z',project:heavy};
 const legacy=JSON.stringify(record,null,2);
 const cap=IMAGE_LIMITS.projectBytes+4096;
 assert.ok(Buffer.byteLength(legacy)>cap);
 assert.ok(Buffer.byteLength(JSON.stringify(record))<=cap);
 const draftFile=path.join(root,id+'.recovery.json');
 const savedFile=path.join(root,id+'.gf2story.json');
 await fs.writeFile(draftFile,legacy);
 const recovered=await store.openWithRecovery(id);
 assert.equal(recovered.project.title,small.title);
 assert.equal(recovered.recovery.project.title,heavy.title);
 assert.equal(recovered.recovery.project.scenes[0].entries[0].text,authored);
 assert.equal((await fs.stat(draftFile)).size,Buffer.byteLength(legacy));

 await fs.writeFile(savedFile,legacy);
 assert.equal((await store.list())[0].id,id);
 assert.equal((await store.open(id)).project.scenes[0].entries.length,entryCount+1);
 assert.equal((await fs.stat(savedFile)).size,Buffer.byteLength(legacy));

 const draft=await store.save(id,heavy,{recovery:true,expectedRevision:revision});
 assert.equal(draft.revision,revision);
 assert.ok((await fs.stat(draftFile)).size<=cap);
 const saved=await store.save(id,heavy,{expectedRevision:revision});
 assert.equal(saved.revision,revision+1);
 assert.ok((await fs.stat(savedFile)).size<=cap);
 assert.equal((await store.openWithRecovery(id)).project.title,heavy.title);
});

test('legacy whitespace handling cannot accept malformed tokens or oversized compact data',async t=>{
 const tmp=await fs.realpath(os.tmpdir());
 const root=await fs.mkdtemp(path.join(tmp,'gfse-record-budget-'));
 t.after(async()=>{
  assert.equal(path.dirname(await fs.realpath(root)),tmp);
  await fs.rm(root,{recursive:true});
 });
 const store=new ProjectStore(root);
 await store.initialize();
 const value=project();
 const id=(await store.create(value)).id;
 const file=path.join(root,id+'.gf2story.json');
 const cap=IMAGE_LIMITS.projectBytes+4096;
 value.extra='x'.repeat(cap);
 await assert.rejects(()=>store.save(id,value,{expectedRevision:1}),/超过48 MB/);
 assert.equal((await store.open(id)).revision,1);

 await fs.writeFile(file,' '.repeat(cap)+'{"value":1 2}');
 await assert.rejects(()=>store.open(id),SyntaxError);
 await fs.writeFile(file,'{"value":"'+value.extra+'"}');
 await assert.rejects(()=>store.open(id),/超过48 MB/);
});
