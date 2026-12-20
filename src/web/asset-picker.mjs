import {createAssetSearch} from '../core/asset-search.mjs';
import {catalogSpeakerName} from '../core/catalog-labels.mjs';
import {t,interfaceLanguage} from './i18n.mjs';
import {actorLabel,actorCapabilities,expressionCountNote} from './actor-info.mjs';

const $=id=>document.getElementById(id);

function releaseAudio(audio){
 audio.onplay=null;
 audio.pause();
 audio.removeAttribute('src');
 audio.load();
 audio.remove();
}

// A long list can contain hundreds of tracks. Only nearby rows need native
// media controls. Keep an offscreen player alive while it is being auditioned.
function createAuditions(dialog,grid){
 function attach(slot){
  if(slot.firstChild)return;
  const audio=document.createElement('audio');
  audio.controls=true;audio.preload='none';
  audio.volume=Number($('monitor-volume').value)/100;
  audio.src='/assets/music/'+encodeURIComponent(slot.dataset.track)+'/full';
  audio.setAttribute('aria-label',slot.dataset.name);
  audio.onplay=()=>grid.querySelectorAll('audio').forEach(other=>{if(other!==audio)other.pause();});
  slot.append(audio);
 }
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const {target:slot,isIntersecting} of entries){
   if(!dialog.open||!grid.contains(slot))continue;
   if(isIntersecting)attach(slot);
   else if(slot.firstChild?.paused&&!slot.matches(':focus-within'))releaseAudio(slot.firstChild);
  }
 },{root:grid,rootMargin:'150px'});
 return {
  add(card,item,label){
   const slot=document.createElement('div');
   slot.className='audio-preview';
   slot.dataset.track=item.id;slot.dataset.name=label;
   card.append(slot);
   if(observer)observer.observe(slot);else attach(slot);
  },
  stop(){grid.querySelectorAll('audio').forEach(audio=>audio.pause());},
  clear(){
   observer?.disconnect();
   grid.querySelectorAll('audio').forEach(releaseAudio);
   grid.replaceChildren();
  },
 };
}

export function createAssetPicker({node,button,run,getCatalog,pause,refreshAudio,importAudio,apply}){
 const dialog=$('asset-dialog'),grid=$('asset-grid'),search=$('asset-search'),category=$('asset-category');
 const auditions=createAuditions(dialog,grid);
 const back=$('asset-back');
 let type,index,group=null,listView=null;
 function title(){
  if(type==='background')return t('选择背景');
  if(type==='music')return t('选择背景音乐');
  return group===null?t('选择人物'):t('{0} · 选择造型',catalogSpeakerName(index.cover(group),interfaceLanguage()));
 }
 function appendCharacterNotes(card,item){
  const support=actorCapabilities(item);
  card.append(node('small',expressionCountNote(item),'capability-note'));
  const unavailable=[!support.mouth&&t('无嘴部动态'),!support.blink&&t('无自动眨眼')].filter(Boolean);
  if(unavailable.length)card.append(node('small',unavailable.join(' · '),'capability-note'));
  if(item.nameVerified===false)card.append(node('small',t('此处使用角色描述，正式姓名待确认。'),'capability-note'));
 }
 function cardFor(row){
  const {item}=row;
  const card=node('article',undefined,'asset-card');
  const character=type==='character',showGroups=character&&group===null;
  const label=character?(showGroups?catalogSpeakerName(item,interfaceLanguage()):actorLabel(item)):row.label??item.name;
  if(type!=='music'){
   const img=node('img');
   img.loading='lazy';img.alt=label;
   if(character)img.className='character-thumbnail';
   img.src=item.thumbnailUrl??'/assets/'+type+'/'+encodeURIComponent(item.id)+'/thumb';
   card.append(img);
  }
  card.append(node('p',label));
  if(showGroups)card.append(node('small',t('{0} 套本地造型',row.count),'muted'));
  if(character&&!item.expressionsComplete)card.append(node('small',t('模型表情尚未接入'),'muted'));
  if(type==='music'){
   if(item.source==='local')card.append(node('small',t('本地音频'),'muted'));
   if(label!==item.name)card.title=item.name;
   if(Number.isFinite(item.duration)){
    const seconds=Math.round(item.duration);
    card.append(node('small',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),'muted track-duration'));
   }
   auditions.add(card,item,label);
  }
  if(character&&!showGroups)appendCharacterNotes(card,item);
  if(showGroups)card.append(button(t('选择造型'),()=>{
   listView={query:search.value,scrollTop:grid.scrollTop,focusGroup:row.group};
   group=row.group;
   render();
   back.focus({preventScroll:true});
  }));
  else{
   const kind=type==='background'?t('背景'):character?t('人物'):t('音乐');
   card.append(button(t('使用这个{0}',kind),()=>{
    if(apply(type,item)){auditions.stop();dialog.close();}
   }));
  }
  return card;
 }
 function render({scrollTop=0,focusGroup}={}){
  if(!index)return;
  auditions.clear();
  const rows=index.find(search.value,category.value,group);
  back.hidden=group===null;
  $('asset-title').textContent=title();
  const hint=type==='background'?t('可按分类筛选，或搜索背景名称、原始编号。'):
   type==='character'?t('可搜索人物名、造型名或原始编号。'):t('试听音量不改变作品音量。');
  $('asset-count').textContent=t('共 {0} 项，已全部列出。{1}',rows.length,hint);
  const content=document.createDocumentFragment();
  let trigger;
  for(const row of rows){
   const card=cardFor(row);
   if(row.group===focusGroup)trigger=card.querySelector('button');
   content.append(card);
  }
  if(!rows.length)content.append(node('p',t('未找到匹配的素材。'),'muted'));
  grid.append(content);
  grid.scrollTop=scrollTop;
  trigger?.focus();
 }
 function refresh(){
  const previous=category.value;
  index=createAssetSearch(type,getCatalog(),interfaceLanguage());
  if(group!==null&&!index.cover(group))group=null;
  $('asset-category-filter').hidden=!index.categories.length;
  category.replaceChildren(new Option(t('全部分类'),''),...index.categories.map(({value,label})=>new Option(t(label),value)));
  if(index.categories.some(option=>option.value===previous))category.value=previous;
  search.placeholder=t(type==='background'?'搜索背景名称或原始编号':'搜索素材名称');
  $('import-audio-from-picker').hidden=type!=='music'||!importAudio;
  render({scrollTop:grid.scrollTop});
 }
 search.oninput=category.onchange=()=>render();
 back.onclick=()=>{
  group=null;
  search.value=listView.query;
  render(listView);
  listView=null;
 };
 $('import-audio-from-picker').onclick=()=>{auditions.stop();dialog.close();importAudio?.();};
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  auditions.clear();index=null;group=null;listView=null;
 });
 return {
  open(kind){
   pause();type=kind;group=null;category.value='';search.value='';
   refresh();dialog.showModal();grid.scrollTop=0;grid.focus({preventScroll:true});
   if(kind==='music'&&refreshAudio)run(async()=>{
    if(await refreshAudio()&&dialog.open&&type==='music')refresh();
   });
  },
  refresh(){if(dialog.open)refresh();},
  stop:auditions.stop,
 };
}
