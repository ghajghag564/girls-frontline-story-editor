import {api} from './api.mjs';
import {t} from './i18n.mjs';
import {waitForMedia,releaseVideo} from './video-frames.mjs';
import {uploadLocalAudio} from './audio-import.mjs';
import {uploadVideo} from './video-library.mjs';
import {validVideoMetadata,videoUrl,videoAudioIds,videoAudioLinks} from '/core/video.mjs';
import {projectPackage,readProjectFile} from '/core/project-package.mjs';

async function withProgress(text,action){
 const dialog=document.createElement('dialog');
 const title=document.createElement('h2'),bar=document.createElement('progress');
 title.textContent=t(text);dialog.setAttribute('aria-label',title.textContent);
 dialog.id='project-transfer';dialog.oncancel=e=>e.preventDefault();
 dialog.append(title,bar);document.body.append(dialog);
 try{
  dialog.showModal();
  return await action((done,total)=>{bar.max=total;bar.value=done});
 }finally{dialog.close();dialog.remove()}
}
async function videoInfo(item){
 const video=document.createElement('video'),url=URL.createObjectURL(item.blob);
 try{
  video.preload='auto';video.muted=true;video.src=url;
  await waitForMedia(video,'loadeddata',()=>video.readyState>=2);
  const info={name:item.name,format:item.format,width:video.videoWidth,height:video.videoHeight,seconds:video.duration,...videoAudioLinks(null,item)};
  if(!validVideoMetadata(info)||(item.seconds!=null&&Math.abs(info.seconds-item.seconds)>.05)){
   throw Error(t('工程包中的音视频与工程引用不一致'));
  }
  return info;
 }finally{releaseVideo(video);URL.revokeObjectURL(url)}
}
async function restore(items,catalog,progress){
 // Finish reading and checking every input before adding anything to a library.
 const pending=[];
 for(const item of items){
  if(item.kind==='audio'){
   const old=catalog.music.find(x=>x.id===item.id);
   if(!old||(old.videoOnly&&!item.videoOnly))pending.push({item});
  }else{
   const old=catalog.videos.find(x=>x.id===item.id);
   if(item.seconds!=null&&old&&Math.abs(old.seconds-item.seconds)>.05)throw Error(t('工程包中的音视频与工程引用不一致'));
   if(!old||videoAudioIds(item).some(id=>!videoAudioIds(old).includes(id))){
    videoAudioLinks(old,item);
    pending.push({item,info:await videoInfo(item)});
   }
  }
 }
 for(const [i,{item,info}] of pending.entries()){
  const result=info?await uploadVideo(info,item.blob):await uploadLocalAudio(item.name,item.blob,{videoOnly:item.videoOnly});
  if(result.id!==item.id)throw Error(t('工程包中的音视频与工程引用不一致'));
  progress(i+1,pending.length);
 }
}
const check=body=>api('/projects/check',{method:'POST',body});
export function importProjectFile(file,catalog,refresh){
 return withProgress('正在读取工程…',async progress=>{
  const incoming=await readProjectFile(file,check,progress);
  if(!incoming.media.length)return incoming;
  await refresh();
  await restore(incoming.media,catalog,progress);
  await refresh();
  return check(incoming.project);
 });
}
export function downloadBundle(project,catalog){
 return withProgress('正在整理工程和本机音视频…',async progress=>{
  const blob=await projectPackage(project,async({kind,id})=>{
   const audio=kind==='audio';
   const entry=(audio?catalog.music:catalog.videos).find(m=>m.id===id);
   if(!entry)return null;
   const request=await fetch(audio?'/assets/music/'+id+'/full':videoUrl(id));
   if(!request.ok)return null;
   return {name:entry.name,format:entry.format,blob:await request.blob()};
  },progress);
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=(project.title.replace(/[<>:"/\\|?*]/g,'_')||t('作品'))+'.gf2story.zip';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),6000);
 });
}
