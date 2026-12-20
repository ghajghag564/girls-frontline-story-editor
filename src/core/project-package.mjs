import {IMAGE_LIMITS} from './custom-images.mjs';
import {LOCAL_AUDIO,isLocalAudioId,readLocalWaveHeader} from './local-audio.mjs';
import {isLocalVideoId,videoAudioLinks,VIDEO_LIMITS,videoTypes,matchesVideoContainer} from './video.mjs';

// A .gf2story.json contains the script, image data and local media IDs.
// A .gf2story.zip adds the exact local media used by the story. Store members
// uncompressed so a reader can validate and slice one Blob at a time.
const ZIP_LIMIT=0xffffffff, INDEX_LIMIT=4*1024*1024, MEMBER_LIMIT=65534;
const PROJECT='project.gf2story.json', INDEX='media.json';
const encoder=new TextEncoder();
function requireValid(ok,reason='工程包不完整或格式不受支持'){
 if(!ok)throw Error(reason);
}
function requireSpace(ok){requireValid(ok,'工程包过大，请拆分工程或单独发送本机音视频')}
const jsonBlob=data=>new Blob([JSON.stringify(data)+'\n'],{type:'application/json'});
export function projectDocument(data){
 return data?.format==='gf2story-storage'?data.project:data;
}
async function documentFrom(blob,limit){
 requireValid(blob.size>0&&blob.size<=limit,'工程文件过大');
 try{return JSON.parse((await blob.text()).replace(/^\uFEFF/,''))}
 catch{throw Error('无法读取工程，请选择有效的 .gf2story.json 文件。')}
}

// Whitelist only actual references. Do not enumerate a device's media library.
// A muted video used as a background does not add its separate WAV track.
export function mediaRequests(project){
 const items=new Map();
 function audio(id,videoOnly){
  if(!isLocalAudioId(id))return;
  const prev=items.get(id);
  if(!prev||!videoOnly)items.set(id,{kind:'audio',id,videoOnly});
 }
 function video(id,audioId,seconds){
  if(!isLocalVideoId(id))return;
  const item=items.get(id)??{kind:'video',id};
  if(isLocalAudioId(audioId))Object.assign(item,videoAudioLinks(item,{audioId}));
  if(seconds!=null){
   requireValid(item.seconds==null||Math.abs(item.seconds-seconds)<=.05,'工程包中的音视频与工程引用不一致');
   item.seconds=seconds;
  }
  items.set(id,item);
 }
 for(const scene of project.scenes)for(const line of scene.entries){
  if(line.kind==='cutscene'){
   video(line.video.assetId,line.video.audioId,line.video.seconds);
   audio(line.video.audioId,true);
  }else{
   if(line.music?.op==='play')audio(line.music.assetId,false);
   video(line.stage?.background);
  }
 }
 // Restore sound before clips that reference it.
 return [...items.values()].sort((a,b)=>Number(a.kind==='video')-Number(b.kind==='video'));
}

function label(name){
 return Array.from(String(name??'').replace(/[\x00-\x1f\x7f]/g,'').trim()).slice(0,80).join('').slice(0,100).replace(/[\uD800-\uDBFF]$/,'')||'Media';
}
function member(item,meta){
 requireValid(meta&&meta.id===item.id&&typeof meta.name==='string'&&label(meta.name)===meta.name);
 if(item.kind==='audio'){
  return {path:'media/'+item.id+'.wav',type:'audio/wav',limit:LOCAL_AUDIO.headerBytes+LOCAL_AUDIO.maxSeconds*LOCAL_AUDIO.sampleRate*LOCAL_AUDIO.bytesPerFrame};
 }
 requireValid(meta.format==='mp4'||meta.format==='webm');
 return {path:'media/'+item.id+'.'+meta.format,type:videoTypes[meta.format],limit:VIDEO_LIMITS.maxBytes};
}
const table=Uint32Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);
 return v;
});
async function checksum(blob){
 let crc=-1;
 for(let at=0;at<blob.size;at+=1048576){
  const block=new Uint8Array(await blob.slice(at,at+1048576).arrayBuffer());
  for(let i=0;i<block.length;i++)crc=(crc>>>8)^table[(crc^block[i])&255];
 }
 return (crc^-1)>>>0;
}
function header(name,size,crc,offset){
 const central=offset!==undefined,base=central?46:30;
 const bytes=encoder.encode(name),view=new DataView(new ArrayBuffer(base+bytes.length));
 let n=0;
 function u16(v){view.setUint16(n,v,true);n+=2}
 function u32(v){view.setUint32(n,v,true);n+=4}
 u32(central?0x02014b50:0x04034b50);
 if(central)u16(20);
 u16(20);u16(0);u16(0);u16(0);u16(33);
 u32(crc);u32(size);u32(size);u16(bytes.length);u16(0);
 if(central){u16(0);u16(0);u16(0);u32(0);u32(offset)}
 new Uint8Array(view.buffer,n).set(bytes);
 return new Uint8Array(view.buffer);
}
function directory(entries,offset){
 const end=new DataView(new ArrayBuffer(22));
 const length=entries.reduce((s,x)=>s+x.length,0);
 requireSpace(entries.length<=MEMBER_LIMIT&&offset+length+22<ZIP_LIMIT);
 end.setUint32(0,0x06054b50,true);
 end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true);
 end.setUint32(12,length,true);end.setUint32(16,offset,true);
 return new Blob([...entries,end]);
}
const bytesOf=async blob=>new Uint8Array(await blob.arrayBuffer());
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
async function validateAsset(item,blob){
 let samples;
 const head=await bytesOf(blob.slice(0,LOCAL_AUDIO.headerBytes));
 if(item.kind==='audio')samples=readLocalWaveHeader(head,blob.size);
 else requireValid(matchesVideoContainer(head,item.format));
 const bytes=await blob.arrayBuffer();
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 requireValid(item.id.endsWith('_'+hex),'工程包中的音视频与工程引用不一致');
 // Detach a selected file before storing it. Android may revoke the URI later.
 item.blob=new Blob([bytes],{type:blob.type});
 return samples;
}

export async function projectPackage(project,resolveAsset,progress=()=>{}){
 const requests=mediaRequests(project),parts=[],entries=[],metadata=[],sources=[];
 requireSpace(requests.length+2<=MEMBER_LIMIT);
 const doc=jsonBlob(project);
 requireValid(doc.size<=IMAGE_LIMITS.projectBytes,'工程文件过大');
 let offset=0;
 async function append(name,blob){
  requireSpace(blob.size>0&&offset+blob.size<ZIP_LIMIT);
  const crc=await checksum(blob),prefix=header(name,blob.size,crc);
  parts.push(prefix,blob);
  entries.push(header(name,blob.size,crc,offset));
  offset+=prefix.length+blob.size;
 }
 await append(PROJECT,doc);
 for(const req of requests){
  const source=await resolveAsset(req);
  requireValid(source?.blob?.size,'缺少本机音视频，请补齐素材后再导出工程包');
  const meta={id:req.id,name:label(source.name)};
  if(req.kind==='video')meta.format=source.format;
  const spec=member(req,meta);
  requireValid(source.blob.size<=spec.limit);
  metadata.push(meta);sources.push({path:spec.path,blob:source.blob});
  progress(sources.length,requests.length*2);
 }
 const index=jsonBlob({format:'gf2story-media',version:1,items:metadata});
 requireSpace(index.size<=INDEX_LIMIT);
 await append(INDEX,index);
 for(const [i,source] of sources.entries()){
  await append(source.path,source.blob);
  progress(requests.length+i+1,requests.length*2);
 }
 return new Blob([...parts,directory(entries,offset)],{type:'application/zip'});
}

// Only accept the writer's flat, stored ZIP layout. Member names are derived
// from validated project IDs. No archive-supplied path is opened or extracted.
export async function readProjectFile(file,validate,progress=()=>{}){
 const magic=await bytesOf(file.slice(0,4));
 if(!equal(magic,[80,75,3,4])){
  const data=projectDocument(await documentFrom(file,IMAGE_LIMITS.projectBytes));
  return {...await validate(data),media:[]};
 }
 requireSpace(file.size<ZIP_LIMIT);
 let offset=0;
 const entries=[];
 async function read(name,limit,type){
  const head=await bytesOf(file.slice(offset,offset+30+name.length));
  requireValid(head.length===30+name.length);
  const view=new DataView(head.buffer);
  const size=view.getUint32(18,true),crc=view.getUint32(14,true);
  requireValid(size>0&&size<=limit&&offset+head.length+size<=file.size);
  requireValid(equal(head,header(name,size,crc)));
  entries.push(header(name,size,crc,offset));
  offset+=head.length;
  const part=file.slice(offset,offset+size,type);
  offset+=size;
  requireValid(await checksum(part)===crc);
  return part;
 }
 const doc=await read(PROJECT,IMAGE_LIMITS.projectBytes,'application/json');
 const checked=await validate(projectDocument(await documentFrom(doc,IMAGE_LIMITS.projectBytes)));
 const refs=mediaRequests(checked.project);
 requireSpace(refs.length+2<=MEMBER_LIMIT);
 const index=await documentFrom(await read(INDEX,INDEX_LIMIT,'application/json'),INDEX_LIMIT);
 requireValid(index?.format==='gf2story-media'&&index.version===1&&Array.isArray(index.items)&&index.items.length===refs.length);
 const media=[];
 for(const [i,request] of refs.entries()){
  const meta=index.items[i],spec=member(request,meta);
  const blob=await read(spec.path,spec.limit,spec.type);
  const item={...request,name:meta.name,blob};
  if(item.kind==='video')item.format=meta.format;
  const samples=await validateAsset(item,blob);
  if(item.kind==='audio')item.samples=samples;
  media.push(item);
  progress(i+1,refs.length);
 }
 const expected=directory(entries,offset);
 requireValid(file.size===offset+expected.size&&equal(await bytesOf(file.slice(offset)),await bytesOf(expected)));
 return {...checked,media};
}
