import {duplicateScene,moveLine,moveScene} from '../core/story-order.mjs';
import {PROJECT_LIMITS,limitText} from '../core/project-budget.mjs';
import {t,interfaceLanguage} from './i18n.mjs';

// Keep handlers tied to stable IDs. Title changes, moves and language changes
// rebuild the structure. Playback just moves the highlight between two rows.
function sameStructure(before,next){
 return before?.scenes.length===next.scenes.length&&next.scenes.every((scene,index)=>{
  const old=before.scenes[index];
  return scene.id===old.id&&scene.title===old.title&&scene.entries.length===old.entries.length&&
   scene.entries.every((line,i)=>line.id===old.entries[i].id);
 });
}

export function createOutline({list,node,button,run,uid,select,edit,emptyScene,videoAsset}){
 const rows=new Map();
 let project,locale,active,drag,drop;
 function clearDrop(){
  drop?.classList.remove('drop-before','drop-after');
  drop=null;
 }
 function draggable(handle,kind,id){
  handle.draggable=true;
  handle.ondragstart=event=>{
   drag={kind,id};
   event.dataTransfer.effectAllowed='move';
   event.dataTransfer.setData('text/x-gf2-'+kind,id);
  };
  handle.ondragend=()=>{drag=null;clearDrop();};
 }
 function droppable(target,kind,apply,end=false){
  const after=event=>{
   if(end)return true;
   const rect=target.getBoundingClientRect();
   return event.clientY>rect.top+rect.height/2;
  };
  target.ondragover=event=>{
   if(drag?.kind!==kind)return;
   event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='move';
   clearDrop();
   drop=target;
   drop.classList.add(after(event)?'drop-after':'drop-before');
  };
  target.ondragleave=event=>{if(drop===target&&!target.contains(event.relatedTarget))clearDrop();};
  target.ondrop=event=>{
   if(drag?.kind!==kind)return;
   event.preventDefault();event.stopPropagation();
   const moving=drag.id,toEnd=after(event);
   drag=null;clearDrop();
   run(()=>apply(moving,toEnd));
  };
 }
 function updateText(row,line){
  const clip=line.kind==='cutscene'?videoAsset(line.video.assetId):null;
  const title=line.kind==='cutscene'?t("过场视频"):line.kind==='narration'?t("旁白"):
   line.kind==='pause'?(line.stage?.background===null&&line.stage?.color==='#000000'?t("黑场"):t("停顿")):
   line.speaker||t("角色台词");
  const excerpt=line.kind==='cutscene'?(clip?.name??t('视频素材不存在。')):
   line.kind==='pause'?t("停留 {0} 秒",line.hold??1.5):line.text||t("（等待输入）");
  const name=row.querySelector('strong'),body=row.querySelector('.excerpt');
  if(name.textContent!==title)name.textContent=title;
  if(body.textContent!==excerpt)body.textContent=excerpt;
 }
 function reorderLine(id,sceneId,targetId=null,after=false){
  edit(({project,selection})=>{
   if(!moveLine(project,id,sceneId,targetId,after))return false;
   selection.sceneId=sceneId;selection.lineId=id;
  },{fields:true});
 }
 function rowFor(id,sceneId,index,number){
  const row=button('',()=>select(id,sceneId)),copy=node('span',undefined,'line-copy');
  row.className='line-item';
  row.dataset.lineId=id;
  row.setAttribute('aria-current','false');
  row.title=t("拖动到台词上半部或下半部排序；Alt+↑/↓ 在本场景内移动");
  copy.append(node('strong'),node('span',undefined,'excerpt'));
  row.append(node('span',String(number).padStart(2,'0'),'number'),copy);
  draggable(row,'line',id);
  droppable(row,'line',(moving,after)=>reorderLine(moving,sceneId,id,after));
  row.onkeydown=event=>{
   if(!event.altKey||!['ArrowUp','ArrowDown'].includes(event.key))return;
   event.preventDefault();
   const next=index+(event.key==='ArrowDown'?1:-1);
   const neighbor=project.scenes.find(s=>s.id===sceneId)?.entries[next];
   if(!neighbor)return;
   reorderLine(id,sceneId,neighbor.id,next>index);
   rows.get(id)?.focus();
  };
  rows.set(id,row);
  return row;
 }
 function heading(id,index){
  const scene=project.scenes[index];
  const head=node('div',undefined,'scene-heading'),title=node('input');
  title.maxLength=PROJECT_LIMITS.title;title.value=title.title=scene.title;
  title.setAttribute('aria-label',t("场景 {0} 名称",index+1));
  title.onchange=()=>edit(({project})=>{
   const target=project.scenes.find(item=>item.id===id);
   if(!target)return false;
   title.value=target.title=limitText(title.value,PROJECT_LIMITS.title)||t("未命名场景");
  });
  const handle=button('⠿',()=>select(project.scenes[index].entries[0]?.id,id));
  handle.className='scene-drag-handle';
  handle.setAttribute('aria-label',t("拖动场景 {0}",scene.title));
  handle.title=t("拖动调整场景顺序，也可使用上下按钮");
  draggable(handle,'scene',id);
  const move=(from,to,after)=>edit(({project})=>moveScene(project,from,to,after),{fields:true});
  const controls=node('div',undefined,'menu-panel scene-actions');
  function control(text,label,change){
   const element=button(text,change);
   element.title=t(label,scene.title);
   element.setAttribute('aria-label',element.title);
   controls.append(element);
   return element;
  }
  control('↑',"上移场景 {0}",()=>move(id,project.scenes[index-1].id,false)).disabled=index===0;
  control('↓',"下移场景 {0}",()=>move(id,project.scenes[index+1].id,true)).disabled=index===project.scenes.length-1;
  control('⧉',"复制场景 {0}",()=>edit(({project,selection})=>{
   const copy=duplicateScene(project,id,uid,t(" · 副本"));
   selection.sceneId=copy.id;selection.lineId=copy.entries[0]?.id;
  },{fields:true}));
  control('×',"删除场景 {0}",()=>edit(({project})=>{
   project.scenes.splice(index,1);
   if(!project.scenes.length)project.scenes.push(emptyScene());
  },{fields:true}));
  const menu=node('details',undefined,'toolbar-menu scene-menu'),toggle=node('summary','⋯');
  toggle.title=t("场景操作");toggle.setAttribute('aria-label',toggle.title);
  menu.append(toggle,controls);head.append(handle,title,menu);
  menu.addEventListener('toggle',()=>{
   if(!menu.open)return;
   const clipped=controls.getBoundingClientRect().bottom-list.getBoundingClientRect().bottom;
   if(clipped>0)list.scrollTop+=Math.ceil(clipped);
  });
  droppable(head,'scene',(from,after)=>move(from,id,after));
  return head;
 }
 function rebuild(){
  const offset=list.scrollTop,fragment=document.createDocumentFragment();
  rows.clear();active=null;drag=null;clearDrop();
  let count=0;
  project.scenes.forEach(({id,entries},index)=>{
   const section=node('section');
   section.dataset.sceneId=id;
   section.append(heading(id,index));
   entries.forEach((line,i)=>{
    const row=rowFor(line.id,id,i,++count);
    updateText(row,line);
    section.append(row);
   });
   const end=button(entries.length?t("拖入本场景末尾"):t("空场景 · 拖入台词或添加下一句"),
    ()=>select(project.scenes[index].entries.at(-1)?.id,id));
   end.className='scene-drop-end';end.dataset.dropScene=id;
   droppable(end,'line',moving=>reorderLine(moving,id),true);
   section.append(end);fragment.append(section);
  });
  list.replaceChildren(fragment);
  list.scrollTop=offset;
 }
 return function render(next,lineId,follow=false){
  const before=project;
  project=next;
  if(locale!==interfaceLanguage()||(before!==next&&!sameStructure(before,next))){
   locale=interfaceLanguage();
   rebuild();
  }else if(before!==next){
   next.scenes.forEach((scene,i)=>scene.entries.forEach((line,j)=>{
    if(line!==before.scenes[i].entries[j])updateText(rows.get(line.id),line);
   }));
  }
  const row=rows.get(lineId);
  if(active!==row){
   active?.classList.remove('active');
   active?.setAttribute('aria-current','false');
   row?.classList.add('active');
   row?.setAttribute('aria-current','true');
   active=row;
  }
  if(follow&&row){
   const view=list.getBoundingClientRect(),item=row.getBoundingClientRect();
   const header=row.parentElement.querySelector('.scene-heading').offsetHeight;
   if(item.top<view.top+header)list.scrollTop+=item.top-view.top-header;
   else if(item.bottom>view.bottom)list.scrollTop+=item.bottom-view.bottom;
  }
 };
}
