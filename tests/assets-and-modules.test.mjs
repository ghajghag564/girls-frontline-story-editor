import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {StageRenderer} from '../src/core/stage.mjs';
import {AssetIntegrity} from '../src/server/asset-integrity.mjs';
import {staticFiles,staticMimeTypes} from '../src/server/web-files.mjs';

const read=file=>fs.readFile(new URL('../'+file,import.meta.url),'utf8');

test('decoded image cache protects both sides of a crossfade and releases old bitmaps',async()=>{
 const closed=[];
 const canvas={getContext:()=>({})};
 const renderer=new StageRenderer(canvas,{
  imageLoader:async id=>({width:4096,height:4096,close:()=>closed.push(id)}),
 });
 await renderer.image('one');await renderer.image('two');await renderer.image('one');
 await renderer.image('three');
 assert.deepEqual(closed,['two']);
 assert.deepEqual([...renderer.images.keys()],['one','three']);
 assert.equal(renderer.imageBytes,128*1024*1024);
 renderer.dispose();
 assert.equal(renderer.imageBytes,0);
 assert.deepEqual(closed,['two','one','three']);
});

test('two concurrent reads account for one cached asset and release both slots',async t=>{
 const tmp=await fs.realpath(os.tmpdir());
 const root=await fs.mkdtemp(path.join(tmp,'gfse-cache-'));
 t.after(async()=>{
  assert.equal(path.dirname(await fs.realpath(root)),tmp);
  await fs.rm(root,{recursive:true});
 });
 const name='sample.bin',bytes=Buffer.alloc(1024*1024,17);
 await fs.writeFile(path.join(root,name),bytes);
 const source=new AssetIntegrity(root,{cacheBytes:bytes.length*3});
 const digest=createHash('sha256').update(bytes).digest('hex');
 const copies=await Promise.all([source.read(name,digest),source.read(name,digest)]);
 for(const copy of copies){assert.deepEqual(copy.bytes,bytes);copy.release();}
 assert.equal(source.used,bytes.length);
 assert.equal(source.cache.size,1);
 assert.equal(source.active,0);
});

test('every browser import has a local route',async()=>{
 for(const dir of ['core','web','server']){
  for(const file of await fs.readdir(new URL('../src/'+dir+'/',import.meta.url))){
   if(!file.endsWith('.mjs'))continue;
   const source='src/'+dir+'/'+file;
   const code=await read(source);
   if(dir==='core')assert.doesNotMatch(code,/from\s+['"](?:node:|.*\/(?:server|web)\/)/);
   if(dir==='web')assert.equal(staticFiles.get('/'+file),source);
  }
 }
 for(const [route,source] of staticFiles){
  assert.ok(staticMimeTypes[path.extname(source)],source);
  if(!source.endsWith('.mjs'))continue;
  assert.match(source,/^src\/(?:web|core)\//);
  const code=await read(source);
  for(const [,specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew Worker\(\s*)['"]([^'"]+\.mjs)['"]/g)){
   const target=new URL(specifier,'http://localhost'+route).pathname;
   assert.ok(target==='/bootstrap.mjs'||staticFiles.has(target),source+' -> '+target);
  }
 }
});
