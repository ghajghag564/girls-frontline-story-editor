import {mediaRequests} from '/core/project-package.mjs';
import {downloadBundle,importProjectFile} from './project-transfer.mjs';
import {setupCredits,renderNoticeBody,teamCredits} from '/credits.mjs';
import {cloneProject,withProjectImages} from '/core/custom-images.mjs';
import {speakerIds,editSpeakerName,speakerNamePlan,projectSpeakerName,nextSpeakerName,localizeLegacySpeakers,characterDisplayRecord} from '/core/speakers.mjs';
import {catalogCharacterNames,catalogExpressionName} from '/core/catalog-labels.mjs';
import {musicLabels} from '/core/music-labels.mjs';
import {isMusicTrack} from '/core/asset-search.mjs';
import {actorLabel,actorCapabilities,expressionAvailabilityNote,expressionCountNote} from './actor-info.mjs';
import {createAssetPicker} from './asset-picker.mjs';
import {catalogBackgroundName} from '/core/background-labels.mjs';
import {dataFlowDuration} from '/core/scene-effects.mjs';
import {setupImageImport,loadBackgroundImage} from '/image-import.mjs';
import {setupTutorial} from '/tutorial.mjs';
import {starterExampleInfo,createStarterExample,localizeStarterExample as localizeExample} from '/core/starter-example.mjs';
import {rightsNotice} from '/core/rights-notice.mjs';
import {ProjectSaveQueue} from '/core/project-save-queue.mjs';
import {PROJECT_LIMITS,limitText} from '/core/project-budget.mjs';
import {validateProjectExportSettings} from '/core/project.mjs';
import {createBlankLine,duplicateTitle,insertFollowingLine,insertOffscreenLine,lineTiming,setTextOrTiming} from '/core/story-order.mjs';
import {EditorDocument} from '/core/editor-document.mjs';
import {createOutline} from './outline.mjs';
import {defaultActorPlacement,defaultStagePositions} from '/core/actor-state.mjs';
import {VideoFrames} from './video-frames.mjs';
import {setupVideoLibrary} from './video-library.mjs';
import {isLocalVideoId} from '/core/video.mjs';
import {t,translateMessage,interfaceLanguage,setInterfaceLanguage,setupLanguageControls} from './i18n.mjs';
import * as session from '/bootstrap.mjs';
import {isEditorTheme,isPreviewResolution,readEditorView} from '/core/editor-view.mjs';
import {api} from './api.mjs';
const supportsLocalAudio=session.localAudioImport===true;
import {entryAt,stateAt,validateExport,hasSpeechPause,endsWithSpeechPause} from '/core/timeline.mjs';
import {StageRenderer} from '/core/stage.mjs';
import {exportSnapshot,cancelExport,exportCapabilities} from '/export.mjs';
import {MusicTransport} from '/music.mjs';
import {ActorRenderer} from '/actors.mjs';
const $=id=>document.getElementById(id),clone=value=>value?.formatVersion===1&&Array.isArray(value.scenes)?cloneProject(value):structuredClone(value),uid=()=>crypto.randomUUID(),fmt=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
const button=(text,action)=>{const e=node('button',text);e.onclick=()=>run(action);return e;};
const run=action=>Promise.resolve().then(action).catch(reportError);
let catalog,baseCatalog,localExample,actorRenderer,openImageImport,openAudioImport,tutorial,project,compiled,projectId,selectedScene,selectedLine,time=0,transport,renderer,videoFrames,videoLibrary;
let editor,dirty=false,editVersion=0,saveTimer,toastTimer;
let revealed=true,hiddenText=false,renderPending=false,rendering=false,picker,lastRenderKey='',lastRenderedTimeline=null;
let playbackVersion=0,preparingPlayback=false,frameRequest=null;
const saves=new ProjectSaveQueue((route,options)=>api(route+'?summary=1',options));let projectSwitching=false,exitInProgress=false,editorExited=false;
const previewFrameRate=60;
let editorView=readEditorView(session.editorView),editorViewWrites=Promise.resolve();
function saveEditorView(patch){
 editorView={...editorView,...patch};
 editorViewWrites=editorViewWrites.catch(()=>{}).then(()=>api('/editor-view',{method:'POST',body:patch}));
 editorViewWrites.catch(()=>toast(t('无法保存预览或主题偏好')));
}
function bindEditorView(){
 const theme=$('editor-theme'),resolution=$('preview-resolution');
 document.documentElement.dataset.theme=editorView.theme;
 theme.value=editorView.theme;
 resolution.value=String(editorView.previewResolution);
 theme.onchange=()=>{
  if(!isEditorTheme(theme.value)||theme.value===editorView.theme)return;
  document.documentElement.dataset.theme=theme.value;
  saveEditorView({theme:theme.value});
 };
 resolution.onchange=()=>{
  const value=Number(resolution.value);
  if(!isPreviewResolution(value)||value===editorView.previewResolution)return;
  saveEditorView({previewResolution:value});
  if(compiled)queueRender();
 };
}
async function switchProject(action,{savingCopy=false}={}){
 if(projectSwitching){toast(t("正在切换工程，请稍候"));return;}
 projectSwitching=true;pause();cancelAutoSave();
 const surfaces=[document.querySelector('header'),document.querySelector('.workspace'),$('author-credit')].filter(Boolean);
 for(const surface of surfaces)surface.inert=true;
 try{
  await saves.pending.catch(()=>{});
  if(project&&(dirty||savingCopy)){
   try{await persist(false);}
   catch(error){if(!savingCopy||![404,409].includes(error.status))throw error;}
  }
  return await action();
 }
 finally{for(const surface of surfaces)surface.inert=false;projectSwitching=false;}
}
const defaults=()=>({ratio:'16:9',resolution:1080,fps:30,bitrateMbps:16,codec:'h264',start:0,end:null,watermark:{enabled:false,text:''}});
const blankLine=kind=>createBlankLine(uid(),kind);
const blankProject=()=>({formatVersion:1,actorFramingRevision:2,title:t("未命名作品"),catalogVersion:catalog.version,scenes:[{id:uid(),title:t("场景一"),entries:[blankLine()]}],exportSettings:defaults(),subtitleSettings:{mode:'game',fontLanguage:interfaceLanguage()}});
const scene=()=>project.scenes.find(s=>s.id===selectedScene);
const line=()=>scene()?.entries.find(l=>l.id===selectedLine);
const entry=()=>compiled.entries.find(e=>e.line.id===selectedLine);
let trackLabels=new Map();
const videoAsset=id=>baseCatalog.videos.find(asset=>asset.id===id);
function toast(message){$('toast').textContent=translateMessage(message);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
function reportError(error){console.error(error);toast(error.message);}
function message(title,text,actions=[['知道了',()=>{}]]){return new Promise(resolve=>{
 $('message-title').textContent=title;$('message-text').textContent=text;$('message-actions').replaceChildren();
 for(const [label,action] of actions)$('message-actions').append(button(t(label),async()=>{$('message-dialog').close();await action();resolve(label);}));
 $('message-dialog').showModal();$('message-dialog').oncancel=()=>resolve('取消');
});}
let saveCopy=null,saveError=false;
function renderSaveState(){
 if(saveCopy===null)return;
 $('save-status').classList.toggle('error-status',saveError);
 const status=$('save-status');
 status.textContent=translateMessage(saveCopy);
 status.title=status.textContent;
 status.toggleAttribute('data-dirty',dirty);
}
function setSaveState(text){saveCopy=text;saveError=false;renderSaveState();}
function cancelAutoSave(){clearTimeout(saveTimer);saveTimer=null;}
function scheduleAutoSave(){cancelAutoSave();saveTimer=setTimeout(()=>{saveTimer=null;run(()=>persist(false));},900);}
function markDirty(){dirty=true;editVersion++;setSaveState('有未保存修改');scheduleAutoSave();}
function stopPreviewLoop(){
 playbackVersion++;
 preparingPlayback=false;
 if(frameRequest!==null)cancelAnimationFrame(frameRequest);
 frameRequest=null;
 videoFrames?.pause();
}
function pause(){
 stopPreviewLoop();
 if(transport){time=transport.pause();$('play').textContent=t("▶ 播放");}
}
const selection=()=>({sceneId:selectedScene,lineId:selectedLine});
function edit(change,{key='',fields=false}={}){
 pause();
 let next;
 try{next=editor.edit(selection(),change,{key});}
 catch(error){
  // Discard the attempted input while keeping the last valid save state.
  renderAll();toast(error.message);return false;
 }
 if(!next)return false;
 syncDocument(next);
 markDirty();
 if(key==='line-text')updateMouthPunctuationHint(line());
 renderOutline(fields);
 if(fields)renderInspector();else renderEntryDuration(entry());
 updateSettingsSummary();selectPreviewTime();queueRender();
 return true;
}
let catalogImages;
function syncDocument({sceneId,lineId}){
 ({project,compiled}=editor);
 selectedScene=sceneId;selectedLine=lineId;
 ensureSelection();
 if(catalogImages!==project.customImages){
  catalogImages=project.customImages;
  catalog=catalogImages?.length?withProjectImages(baseCatalog,project):baseCatalog;
  actorRenderer.definitions=new Map(catalog.characters.map(x=>[x.id,x]));
  renderCoverage();
 }
 $('scrub').max=compiled.duration||1;
 const ruler=$('timeline-ruler');
 if(ruler.dataset.duration!==String(compiled.duration)){
  ruler.dataset.duration=compiled.duration;
  const marks=compiled.duration>=5?[0,.25,.5,.75,1]:[0,1];
  const labels=marks.map(fraction=>fmt(compiled.duration*fraction));
  ruler.replaceChildren(...labels.map(label=>node('span',label)));
 }
 $('undo').disabled=!editor.canUndo;
 $('redo').disabled=!editor.canRedo;
}
function renderEntryDuration(selected){
 $('entry-duration').textContent=selected
  ?t(selected.video?"过场 {0} 秒 · 作品共 {1} 秒":"本句约 {0} 秒 · 作品共 {1} 秒",(selected.end-selected.start).toFixed(1),compiled.duration.toFixed(1))
  :'';
}
function selectPreviewTime(){const e=entry();time=e?Math.min(e.end,e.start+e.transition+.00001):0;if(transport)transport.position=time;revealed=true;}
function historyStep(direction){
 if(!editor)return;
 let next;
 try{next=editor.step(direction,selection(),value=>localizeExample(value,interfaceLanguage()));}
 catch(error){toast(error.message);return;}
 if(!next)return;
 pause();syncDocument(next);markDirty();renderAll();
}
function ensureSelection(){if(!project.scenes.some(s=>s.id===selectedScene))selectedScene=project.scenes[0]?.id;if(!scene()?.entries.some(l=>l.id===selectedLine))selectedLine=scene()?.entries[0]?.id;}
const subtitleColorInputs = {
 speaker: "subtitle-speaker-color",
 text: "subtitle-text-color",
 accent: "subtitle-accent-color",
};
function renderSubtitleSettings() {
 const { mode, fontLanguage, colors } = compiled.subtitleSettings;
 $("subtitle-mode").value = mode;
 $("subtitle-font-language").value = fontLanguage;
 $("subtitle-colors").hidden = mode !== "theater";
 $("subtitle-active").textContent = t(mode === "theater" ? "小剧场" : "原版样式");
 for (const [part, input] of Object.entries(subtitleColorInputs)) $(input).value = colors[part];
}
function displayProjectTitle(){
 const title=$('project-title');
 title.maxLength=PROJECT_LIMITS.title;
 title.value=project.title;
 title.title=project.title;
}
function renderAll(){$('delete-current-project').disabled=!projectId;ensureSelection();displayProjectTitle();renderOutline(true);renderInspector();renderSubtitleSettings();renderSettings();selectPreviewTime();queueRender();}
function select(id,sceneId){pause();selectedScene=sceneId;selectedLine=id;revealed=true;renderOutline();renderInspector();selectPreviewTime();queueRender();}
const drawOutline=createOutline({
 list:$('scene-list'),node,button,run,uid,select,edit,videoAsset,
 emptyScene:()=>({id:uid(),title:t("场景一"),entries:[blankLine()]}),
});
function renderOutline(followSelection=false){drawOutline(project,selectedLine,followSelection);}
function selectInspectorTab(tab){
 const group=$('inspector-tabs');
 if(tab.getAttribute('aria-selected')==='true')return;
 for(const button of group.querySelectorAll('[role=tab]')){
  const selected=button===tab;
  button.setAttribute('aria-selected',String(selected));
  button.tabIndex=selected?0:-1;
  $(button.getAttribute('aria-controls')).hidden=!selected;
 }
 document.querySelector('.inspector-content').scrollTop=0;
}
function revealInspectorControl(control){
 const panel=control?.closest('.inspector-content [role=tabpanel]');
 if(panel)selectInspectorTab($(panel.getAttribute('aria-labelledby')));
}
function bindInspectorTabs(){
 const group=$('inspector-tabs');
 group.addEventListener('click',event=>{
  const tab=event.target.closest('[role=tab]');
  if(tab)selectInspectorTab(tab);
 });
 group.addEventListener('keydown',event=>{
  const tabs=[...group.querySelectorAll('[role=tab]:not([hidden])')];
  const index=tabs.indexOf(event.target);
  if(index<0)return;
  let destination;
  switch(event.key){
   case 'ArrowLeft': destination=(index+tabs.length-1)%tabs.length;break;
   case 'ArrowRight': destination=(index+1)%tabs.length;break;
   case 'Home': destination=0;break;
   case 'End': destination=tabs.length-1;break;
   default: return;
  }
  event.preventDefault();
  selectInspectorTab(tabs[destination]);
  tabs[destination].focus();
 });
}
function renderInspector(){
 const panel=document.querySelector('.inspector-content'),top=panel.scrollTop,left=panel.scrollLeft;
 const active=document.activeElement,focusKey=panel.contains(active)?active.dataset.inspectorFocus:undefined;
 try{return updateInspector();}
 finally{
  // Rebuilt controls keep keyboard focus without asking the browser to reveal them.
  if(focusKey&&!active.isConnected){
   const replacement=panel.querySelector('[data-inspector-focus="'+CSS.escape(focusKey)+'"]');
   if(replacement&&!replacement.disabled)replacement.focus({preventScroll:true});
  }
  panel.scrollLeft=left;panel.scrollTop=top;
 }
}
function updateMouthPunctuationHint(line){
 const hint=$('mouth-punctuation-hint');
 if(line?.kind!=='dialogue'||endsWithSpeechPause(line.text)){hint.hidden=true;return;}
 const message=hasSpeechPause(line.text)
  ?t("要让角色在句末停口，请在末尾加上句号、问号或感叹号。")
  :t("请在需要停口的地方加标点，例如“收到，现在出发。”逗号让角色稍停，句号让角色收口。");
 if(hint.textContent!==message)hint.textContent=message;
 hint.hidden=false;
}
function updateInspector(){
 const l=line(),e=entry(),indicator=$('entry-position');
 renderEntryDuration(e);
 const index=compiled.entries.indexOf(e);
 indicator.hidden=index<0;
 if(index>=0){
  indicator.textContent=String(index+1).padStart(2,'0')+' / '+compiled.entries.length;
  indicator.title=t("第 {0} 条，共 {1} 条",index+1,compiled.entries.length);
 }
 updateMouthPunctuationHint(l);
 document.querySelectorAll('.inspector-content :is(input,select,textarea,button),.inspector-actions button').forEach(x=>x.disabled=!l);
 const cutscene=l?.kind==='cutscene';
 const backgroundVideo=l&&!cutscene?videoAsset(e?.stage.background):null;
 $('video-background-tip').hidden=!backgroundVideo;
 if(cutscene)selectInspectorTab($('entry-tab'));
 for(const id of ['background-tab','actor-tab','audio-tab'])$(id).hidden=Boolean(cutscene);
 $('entry-text-fields').hidden=Boolean(cutscene);
 $('cutscene-fields').hidden=!cutscene;
 if(!l)return;
 $('line-kind').value=l.kind;$('speaker').value=l.speaker??'';$('speaker-label').hidden=l.kind!=='dialogue';
 const ids=speakerIds(l);
 $('speaker-tools').hidden=l.kind!=='dialogue'||ids.length!==1||!e?.stage.actors.some(a=>a.instanceId===ids[0]&&catalog.characters.some(def=>def.id===a.assetId));
 if(cutscene){
  const clip=videoAsset(l.video.assetId);
  $('replace-cutscene').textContent=clip?.name??t('选择过场视频');
  $('cutscene-audio-label').hidden=!clip?.audioId;
  $('cutscene-audio').checked=Boolean(l.video.audioId);
  return;
 }
 const lineText=$('line-text');
 const otherText=compiled.entries.reduce((total,compiledEntry)=>total+compiledEntry.line.text.length,0)-l.text.length;
 lineText.maxLength=Math.min(PROJECT_LIMITS.lineText,PROJECT_LIMITS.totalText-otherText);
 lineText.value=l.text;lineText.disabled=l.kind==='pause';
 const shakeValue=String(l.effects?.shake?.amount??0);$('shake-amount').querySelector('option[data-custom]')?.remove();if(![...$('shake-amount').options].some(o=>o.value===shakeValue)){const option=node('option',t("自定义强度"));option.value=shakeValue;option.dataset.custom='true';$('shake-amount').append(option);}$('shake-amount').value=shakeValue;$('shake-duration').value=l.effects?.shake?.duration??.5;
 const flow=l.effects?.dataFlow;
 $('data-flow-enabled').checked=Boolean(flow);
 $('data-flow-duration-label').hidden=!flow;
 $('data-flow-duration').value=flow?.duration??dataFlowDuration.default;
 const timing=lineTiming(l);
 $('text-speed').value=Number(timing.charactersPerSecond.toFixed(2));
 $('hold').value=timing.hold;$('transition').value=timing.transition;
 const bg=catalog.backgrounds.find(x=>x.id===e?.stage.background);
 const inherit=l.stage?.background===undefined?t("继承 · "):'';
 $('choose-background').textContent=backgroundVideo?t("选择背景"):inherit+(bg?catalogBackgroundName(bg,interfaceLanguage()):t("纯色画面"));
 $('choose-video-background').textContent=backgroundVideo?inherit+backgroundVideo.name:t('选择视频背景');
 $('stage-color').value=e?.stage.color??'#000000';
 $('restore-background').disabled=!bg&&!backgroundVideo;
 const tint=l.stage?.tint??'';$('stage-tint').querySelector('[data-custom]')?.remove();if(![...$('stage-tint').options].some(o=>o.value===tint)){const option=node('option',t("已保存色调"));option.value=tint;option.dataset.custom='true';$('stage-tint').append(option);}$('stage-tint').value=tint;
 const crop=e?.stage.compositions?.[project.exportSettings.ratio]?.background??{};$('crop-x').value=crop.x??.5;$('crop-y').value=crop.y??.5;$('crop-scale').value=crop.scale??1;
 $('music-op').value=l.music?.op??'inherit';const track=catalog.music.find(x=>x.id===l.music?.assetId);$('choose-music').textContent=trackLabels.get(track?.id)??track?.name??t("选择音乐");$('choose-music').hidden=(l.music?.op??'inherit')!=='play';$('music-options').hidden=(l.music?.op??'inherit')!=='play';
 $('music-volume').value=(l.music?.volume??.7)*100;$('music-loop').checked=l.music?.loop??true;$('fade-in').value=l.music?.fadeIn??.5;$('fade-out').value=l.music?.fadeOut??.5;
 renderActors();
}
const defaultBackgroundCrop = Object.freeze({x:.5,y:.5,scale:1});
function setBackgroundCrop(draft,crop=defaultBackgroundCrop){
 const l=draft.line;l.stage??={};l.stage.compositions??=clone(entry()?.stage.compositions??{});l.stage.compositions['16:9']??={};l.stage.compositions['16:9'].background=clone(crop);
}
function actorsForEdit(draft){draft.line.stage??={};draft.line.stage.actors??=clone(entry()?.stage.actors??[]);return draft.line.stage.actors;}
function moveActor(draft,id,changes){const ratio=draft.project.exportSettings.ratio,l=draft.line;l.stage??={};l.stage.compositions??=clone(entry()?.stage.compositions??{});l.stage.compositions[ratio]??={};l.stage.compositions[ratio].actors??={};l.stage.compositions[ratio].actors[id]={...l.stage.compositions[ratio].actors[id],...changes};}
// The legacy single-speaker field remains readable by older project versions.
function setSpeakers(draft,ids,chorus){
 const l=draft.line,actors=l.stage?.actors??entry()?.stage.actors??[],active=new Set(actors.map(a=>a.instanceId));ids=[...new Set(ids)].filter(id=>active.has(id));if(!chorus)ids=ids.slice(0,1);
 const keepCaption=l.speakerManual&&ids.length===1&&speakerIds(l).length===1&&ids[0]===speakerIds(l)[0];
 l.speakerInstanceId=ids[0]??null;if(chorus)l.speakerInstanceIds=ids;else delete l.speakerInstanceIds;
 if(keepCaption)return;
 const names=ids.map(id=>{const a=actors.find(a=>a.instanceId===id),definition=catalog.characters.find(d=>d.id===a.assetId)??draft.project.customImages?.find(d=>d.id===a.assetId);
  return definition?projectSpeakerName(draft.project,definition,interfaceLanguage()):t("人物");});if(names.length){delete l.speakerManual;const language=interfaceLanguage();l.speaker=[...new Set(names)].join(language==='en'||language==='zh-TW'?', ':'、').slice(0,200);}
}
function addActor(draft,definition){
 const actors=actorsForEdit(draft);if(actors.length>=10)throw new Error(t("最多同时添加 10 人"));const a={instanceId:uid(),assetId:definition.id,...defaultActorPlacement(definition),opacity:1,layer:actors.length};actors.push(a);
 if(draft.line.kind==='dialogue'&&draft.line.speaker&&!speakerIds(draft.line).length)return;
 const chorus=Array.isArray(draft.line.speakerInstanceIds);setSpeakers(draft,chorus?[...speakerIds(draft.line),a.instanceId]:[a.instanceId],chorus);
}
function renderChorus(actors){
 const l=line(),chorus=Array.isArray(l?.speakerInstanceIds),ids=speakerIds(l),dialogue=l?.kind==='dialogue';
 $('chorus-enabled').checked=chorus;$('chorus-enabled').disabled=!dialogue;$('chorus-panel').hidden=!chorus||!dialogue;$('single-speaker-label').hidden=chorus||!dialogue;$('chorus-actors').replaceChildren();
 for(const actor of actors){const definition=catalog.characters.find(d=>d.id===actor.assetId),label=node('label',undefined,'compact'),check=node('input');check.type='checkbox';check.value=actor.instanceId;check.checked=ids.includes(actor.instanceId);check.dataset.inspectorFocus='chorus/'+actor.instanceId;check.onchange=()=>edit(draft=>setSpeakers(draft,check.checked?[...speakerIds(draft.line),actor.instanceId]:speakerIds(draft.line).filter(id=>id!==actor.instanceId),true),{fields:true});label.append(check,document.createTextNode(definition?actorLabel(definition):actor.assetId));$('chorus-actors').append(label);}
 const count=actors.filter(a=>ids.includes(a.instanceId)).length;$('chorus-count').textContent=!actors.length?t("请先添加在场人物。"):count>=2?t("已选 {0} 人，同时高亮并同步使用可用口型。",count):count===1?t("已选 1 人，再勾选至少 1 人即可齐声发言。"):t("尚未选择发言人物；此时作为画外发言。");
}
function renderActors(){
 const advancedOpen=new Set([...document.querySelectorAll('#actors .actor-control')].filter(b=>b.querySelector('.actor-advanced')?.open).map(b=>b.dataset.instanceId));
 const actors=entry()?.stage.actors??[],selected=$('stage-actor').value,content=document.createDocumentFragment();content.append(node('p',t("调整人物在横屏画面中的位置。"),'muted'));$('speaker-actor').replaceChildren();$('stage-actor').replaceChildren();
 const empty=node('option',t("画外人物／无人高亮"));empty.value='';$('speaker-actor').append(empty);
 for(const actor of actors){
  const definition=catalog.characters.find(x=>x.id===actor.assetId),name=definition?actorLabel(definition):actor.assetId;
  for(const select of [$('speaker-actor'),$('stage-actor')]){const option=node('option',name);option.value=actor.instanceId;select.append(option);}
  const box=node('section',undefined,'actor-control');box.dataset.assetId=actor.assetId;box.dataset.instanceId=actor.instanceId;box.append(node('strong',name));
  if(!definition){box.append(node('p',t("缺少原人物素材，已保留引用。"),'muted'));content.append(box);continue;}
  const capabilities=actorCapabilities(definition);box.append(node('small',expressionCountNote(definition),'capability-note'));
  const expression=node('select');expression.setAttribute('aria-label',t("{0} 模型表情",name));const def=node('option',definition.source==='custom'?t("导入图片（静态）"):t("模型默认姿态"));def.value='';expression.append(def);
  for(const item of definition.expressions){const name=catalogExpressionName(item,interfaceLanguage()),option=node('option',name);option.title=[name,expressionAvailabilityNote(definition,item)].filter(Boolean).join(' · ');option.value=item.id;expression.append(option);}expression.value=actor.expression??'';expression.disabled=!definition.expressions.length;expression.onchange=()=>edit(draft=>{const target=actorsForEdit(draft).find(x=>x.instanceId===actor.instanceId);if(expression.value)target.expression=expression.value;else delete target.expression;},{fields:true});box.append(expression);const expressionNote=expressionAvailabilityNote(definition,definition.expressions.find(e=>e.id===actor.expression));if(expressionNote)box.append(node('small',expressionNote,'capability-note'));if(definition.expressions.length){const preview=button(t("查看表情预览"),()=>expressionPicker(actor,definition));preview.dataset.expressionPreview='';box.append(preview);}if(!definition.expressionsComplete)box.append(node('small',t("此造型的模型表情尚未接入。"),'muted'));
  const placement=node('div',undefined,'actor-positions');for(const [label,x] of defaultStagePositions)placement.append(button(t(label),()=>edit(draft=>moveActor(draft,actor.instanceId,{x}),{fields:true})));box.append(placement);
  const composition=entry().stage.compositions?.[project.exportSettings.ratio]?.actors?.[actor.instanceId]??{};
  const vertical=node('div',undefined,'actor-positions');for(const [label,delta] of [[t("上移"),-.03],[t("下移"),.03]]){const control=button(label,()=>edit(draft=>moveActor(draft,actor.instanceId,{y:Math.max(-.5,Math.min(2,Math.round(((composition.y??actor.y??1)+delta)*100)/100))}),{fields:true}));control.setAttribute('aria-label',name+' '+label);vertical.append(control);}box.append(vertical);box.append(button(t("恢复默认大小与高度"),()=>edit(draft=>{const {y,scale}=defaultActorPlacement(definition);moveActor(draft,actor.instanceId,{y,scale});},{fields:true})));
  const sizeLabel=node('label',t("人物大小")),sizeOutput=node('output'),sizeSlider=node('input'),originalScale=defaultActorPlacement(definition).scale,currentScale=composition.scale??actor.scale??1;
  sizeSlider.type='range';sizeSlider.min=Math.min(.1,currentScale);sizeSlider.max=Math.max(3,Math.ceil(currentScale));sizeSlider.step='.01';sizeSlider.value=currentScale;sizeSlider.dataset.actorScale='true';sizeSlider.setAttribute('aria-label',t("{0} 人物缩放",name));sizeOutput.textContent=Math.round(currentScale/originalScale*100)+'%';sizeOutput.title=t("相对于默认大小");
  sizeSlider.oninput=()=>{const value=Number(sizeSlider.value);sizeOutput.textContent=Math.round(value/originalScale*100)+'%';const numeric=box.querySelector('[data-actor-property="scale"]');if(numeric)numeric.value=value;edit(draft=>moveActor(draft,actor.instanceId,{scale:value}),{key:actor.instanceId+'scale-slider'});};sizeLabel.append(sizeOutput,sizeSlider);box.append(sizeLabel);
  const advanced=node('details',undefined,'actor-advanced');advanced.open=advancedOpen.has(actor.instanceId);advanced.append(node('summary',t("精细调整：位置、透明度与层级")));
  for(const [key,title,min,max,step] of [['x',t("水平位置"),-1,2,.01],['y',t("垂直位置"),-.5,2,.01],['scale',t("人物大小"),.01,10,.01],['opacity',t("不透明度"),0,1,.01],['layer',t("前后层级"),-10,10,1]]){
   const label=node('label',title),input=node('input');input.type='number';input.min=min;input.max=max;input.step=step;input.value=composition[key]??actor[key]??({x:.5,y:1,scale:1,opacity:1,layer:0}[key]);input.setAttribute('aria-label',name+' '+title);input.dataset.actorProperty=key;input.onchange=()=>{if(!input.checkValidity()||input.value==='')return;edit(draft=>{if(['x','y','scale'].includes(key))moveActor(draft,actor.instanceId,{[key]:Number(input.value)});else actorsForEdit(draft).find(x=>x.instanceId===actor.instanceId)[key]=Number(input.value);},{key:actor.instanceId+key,fields:true});};label.append(input);advanced.append(label);
  }
  for(const [key,title,defaultValue] of [['flip',t("水平翻转"),false],['blink',t("自然眨眼"),true],['mouth',t("发言时嘴部动态"),true],...(definition?.rifleSwitch?[['showRifle',t('显示步枪'),false]]:[]),['communication',t('远程通讯（蓝色半透明）'),false],['approach',t('贴近（背景虚化）'),false]]){
   const label=node('label',undefined,'compact'),input=node('input'),supported=capabilities[key]??true;input.type='checkbox';input.dataset.actorControl=key;input.checked=supported&&(actor[key]??defaultValue);input.disabled=!supported;
   input.onchange=()=>{if(!supported)return;edit(draft=>{actorsForEdit(draft).find(x=>x.instanceId===actor.instanceId)[key]=input.checked;});};label.append(input,document.createTextNode(title));box.append(label);
   const explanation=key==='blink'&&!supported?t("此造型未提供可用的自动眨眼。"):key==='mouth'?(!supported?t("此造型不支持嘴部动态。"):t("口型随对白时间和标点变化。")):'';
   if(explanation){const note=node('small',explanation,'capability-note');note.id='capability-'+actor.instanceId+'-'+key;input.setAttribute('aria-describedby',note.id);box.append(note);}
  }
  box.append(advanced);
  box.append(button(t("从本句退场（删除）"),()=>edit(draft=>{draft.line.stage??={};draft.line.stage.actors=actorsForEdit(draft).filter(x=>x.instanceId!==actor.instanceId);if(speakerIds(draft.line).includes(actor.instanceId))setSpeakers(draft,speakerIds(draft.line).filter(id=>id!==actor.instanceId),Array.isArray(draft.line.speakerInstanceIds));},{fields:true})));
  for(const control of box.querySelectorAll('button,input,select,summary')){
   const key=control.dataset.actorProperty??control.dataset.actorControl??control.getAttribute('aria-label')??control.textContent;
   control.dataset.inspectorFocus=actor.instanceId+'/'+control.tagName+'/'+key;
  }
  content.append(box);
 }
 $('actors').replaceChildren(content);renderChorus(actors);
 $('speaker-actor').value=line()?.speakerInstanceId??'';if(actors.some(x=>x.instanceId===selected))$('stage-actor').value=selected;
 $('add-actor').disabled=actors.length>=10;$('import-actor').disabled=actors.length>=10;$('stage-actor').disabled=!actors.length;
}
let expressionPickerVersion=0;
async function expressionPicker(actor,definition){
 actor=entry()?.stage.actors.find(x=>x.instanceId===actor.instanceId)??actor;
 const version=++expressionPickerVersion,actorRenderer=new ActorRenderer(catalog);$('expression-title').textContent=t("{0} · 模型表情",catalogCharacterNames(definition,interfaceLanguage()).name);$('expression-grid').replaceChildren();$('expression-dialog').showModal();
 const close=()=>{expressionPickerVersion++;$('expression-dialog').close();};$('close-expressions').onclick=close;$('expression-dialog').oncancel=()=>{expressionPickerVersion++;};
 const options=[{id:'',name:t("模型默认姿态")},...definition.expressions];
 try{for(let i=0;i<options.length;i++){
  if(version!==expressionPickerVersion)break;const option=options[i],name=option.id?catalogExpressionName(option,interfaceLanguage()):option.name,card=node('button',undefined,'expression-card'),canvas=node('canvas');canvas.width=160;canvas.height=180;canvas.setAttribute('aria-label',t("{0}预览",name));const note=expressionAvailabilityNote(definition,option);card.title=[name,note].filter(Boolean).join(' · ');card.append(canvas,node('span',name));if(note)card.append(node('small',note,'capability-note'));card.setAttribute('aria-pressed',String((actor.expression??'')===option.id));
  card.onclick=()=>run(()=>{edit(draft=>{const target=actorsForEdit(draft).find(x=>x.instanceId===actor.instanceId);if(!target)throw new Error(t("此人物已不在当前句中"));if(option.id)target.expression=option.id;else delete target.expression;},{fields:true});close();});$('expression-grid').append(card);
  const instance={...actor,expression:option.id||undefined,x:.5,y:2.15,scale:2.15,opacity:1,blink:false,mouth:false,flip:false},state={actors:[instance],time:0,speaking:false,entry:{start:0,transition:0,speed:25,chars:[],line:{}}};
  await actorRenderer.prepareFrame(state,canvas);if(version!==expressionPickerVersion)break;actorRenderer.draw(canvas.getContext('2d'),instance,{w:canvas.width,h:canvas.height,brightness:1});card.dataset.ready='true';$('expression-progress').textContent=t("已显示 {0} / {1} 个表情预览",i+1,options.length);
 }}finally{actorRenderer.dispose();}
}
function speakerDialog(){
 const plan=speakerNamePlan(project,compiled.entries,entry(),catalog.characters,interfaceLanguage());
 if(!plan)return;
 const modal=$('speaker-dialog'),field=$('project-speaker-name');
 field.value=plan.suggested;field.placeholder=plan.original;
 $('speaker-scope').textContent=t('本工程中「{0}」的所有造型都将使用此姓名。同步本句及自动署名，共 {1} 句。其他手写姓名、画外音和多人台词保持不变。清空可恢复原名。',plan.original,plan.count);
 $('cancel-speaker').onclick=()=>modal.close();
 modal.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  modal.close();
  edit(draft=>plan.apply(draft,field.value),{fields:true});
 };
 modal.showModal();field.select();
}
function addLine(kind,black=false){
 insertEntry(draft=>{
  const next=insertFollowingLine(draft,uid(),kind,black);
  if(next.kind==='dialogue'&&!black)next.speaker=nextSpeakerName(draft.project,entry(),catalog.characters,interfaceLanguage());
 });
}
function insertEntry(change){
 if(!edit(change,{fields:true}))return;
 revealInspectorControl($('line-text'));$('line-text').focus();
}
async function persist(manual){
 cancelAutoSave();
 const version=editVersion,owner=saves.session;
 setSaveState(manual?'正在保存…':'正在自动保存…');
 try{
  const {record,session,current}=await saves.saveSnapshot(project,{manual});
  if(current){
   projectId=session.id;
   $('delete-current-project').disabled=!projectId;
   if(version===editVersion){if(manual)dirty=false;setSaveState(manual?'已保存':'自动恢复副本已保存');}
   else setSaveState('有更新的修改，等待保存');
  }
  return record;
 }catch(error){
  if(owner===saves.session&&version===editVersion){
   saveCopy=error.message;saveError=true;renderSaveState();
  }
  throw error;
 }
}
async function exitEditor(saveBeforeExit){
 if(exitInProgress||projectSwitching||editorExited)return;
 exitInProgress=true;pause();picker.stop();cancelAutoSave();
 const surfaces=[document.querySelector('header'),document.querySelector('.workspace'),$('author-credit')].filter(Boolean);
 for(const surface of surfaces)surface.inert=true;
 try{
  // Finish pending writes before shutting down the local service.
  await Promise.allSettled([saves.pending,editorViewWrites]);
  if(!saveBeforeExit&&dirty){
   const choice=await message(t("不保存并退出？"),t("当前修改尚未手动保存。退出后保留上次手动保存的工程和已有自动恢复副本；尚未自动备份的修改会丢失。"),[['继续编辑',()=>{}],['不保存并退出',()=>{}]]);
   if(choice!=='不保存并退出')return;
  }
  if(saveBeforeExit)await persist(true);
  await api('/shutdown',{method:'POST',body:{}});
  editorExited=true;dirty=false;
  document.body.replaceChildren(node('main',saveBeforeExit?t("工程已保存，编辑器已退出。可以关闭此页；下次双击“启动编辑器”继续创作。"):t("编辑器已退出，未执行手动保存。已有自动恢复副本会保留。可以关闭此页；下次双击“启动编辑器”继续创作。"),'tip'));
 }finally{
  exitInProgress=false;
  if(!editorExited){
   for(const surface of surfaces)surface.inert=false;
   if(dirty)scheduleAutoSave();
  }
 }
}
function activateProject(next,{id=null,revision=0,hasEdits=false,previous}={}){
 const ready={...next,exportSettings:{...(next.exportSettings??defaults()),ratio:'16:9'}};
 editor=new EditorDocument(ready,{previous:previous?{...previous,exportSettings:ready.exportSettings}:null});
 projectId=id;
 saves.activate(id,revision);
 dirty=hasEdits;
 editVersion++;
 const initial=ready.scenes[0];
 syncDocument({sceneId:initial.id,lineId:initial.entries[0]?.id});
 renderAll();
}
async function openRecord(id){return switchProject(async()=>{
 const record=await api('/projects/'+id);let data=record.project;
 if(record.recovery)await message(t("发现自动恢复副本"),t("这个工程有尚未手动保存的修改，可以恢复继续编辑。"),[['打开手动保存版',()=>{}],['恢复修改',()=>{data=record.recovery.project;}] ]);
 await refreshReferencedMedia(data);
 const named=localizeLegacySpeakers(data,baseCatalog.characters);
 activateProject(localizeExample(named,interfaceLanguage()),{
  id,revision:record.revision,hasEdits:data!==record.project||named!==data,
 });
 setSaveState(named!==data?'已更新旧工程的发言姓名，请保存':dirty?'已恢复未保存修改':'已打开');
 const missing=data===record.project?record.missing:record.recoveryMissing??record.missing;
 if(missing.length)await message(t("工程有缺失素材"),t("已保留工程引用，未替换素材。缺失 {0} 项：\n{1}",missing.length,missing.slice(0,8).map(x=>(x.kind==='background'&&x.name?catalogBackgroundName(x,interfaceLanguage()):x.name??x.assetId)+(x.reason?'：'+x.reason:t("（缺少{0}素材）",x.kind))).join('\n')));
});}
async function newProject(data,options){return switchProject(async()=>{
 if(data)await refreshReferencedMedia(data);
 const named=localizeLegacySpeakers(data??blankProject(),baseCatalog.characters);
 activateProject(localizeExample(named,interfaceLanguage()),{hasEdits:true});
 await persist(true);
 return projectId;
},options);}
async function openExampleCopy(){
 const language=interfaceLanguage();
 const id=await newProject(localExample?clone(localExample):createStarterExample(catalog.version,language));
 if(id)toast(t("已建立《{0}》练习副本",localExample?.title??starterExampleInfo(interfaceLanguage()).title));
 return id;
}
function exampleDialog(){
 pause();
 const starter=starterExampleInfo(interfaceLanguage());
 $('example-title').textContent=localExample?.title??starter.title;
 $('example-description').textContent=localExample?t("在副本上编辑可保留源工程。"):starter.description;
 $('example-note').hidden=!localExample;
 $('example-note').textContent=t("本地示例保留它的剧本文字。");
 $('example-error').textContent='';
 $('open-example').disabled=false;
 $('examples-dialog').showModal();
}
async function refreshProjectList(){
 const savedProjects=await api('/projects'),rows=document.createDocumentFragment();
 for(const saved of savedProjects){
  const displayName=saved.title.trim()||t("未命名作品");
  const row=node('div',undefined,'saved-project'),title=node('div',displayName);
  row.dataset.projectId=saved.id;
  title.append(node('small',new Date(saved.savedAt).toLocaleString(interfaceLanguage())));
  const actions=node('div',undefined,'project-row-actions');
  const open=button(t("打开"),async()=>{$('projects-dialog').close();await openRecord(saved.id);});
  const remove=button(t("删除"),()=>deleteProject(saved));
  remove.className='delete-project danger-quiet';remove.setAttribute('aria-label',t("删除工程 {0}",displayName));
  actions.append(open,remove);row.append(title,actions);rows.append(row);
 }
 if(!savedProjects.length)rows.append(node('p',t("尚未保存工程。"),'muted'));
 $('project-list').replaceChildren(rows);
}
async function projectDialog(){
 await refreshProjectList();
 if(!$('projects-dialog').open)$('projects-dialog').showModal();
}
function clearDeletedProject(){
 activateProject(blankProject());
 setSaveState('已删除工程');
}
async function deleteProject(saved){
 const id=saved?.id??projectId;
 if(!id||projectSwitching||exitInProgress)return;
 const current=id===projectId,resumeAutoSave=current&&Boolean(saveTimer);
 const dialog=$('delete-project-dialog'),cancel=$('cancel-delete-project'),confirm=$('confirm-delete-project');
 const hint=$('delete-project-hint'),fromList=$('projects-dialog').open;
 let deleted=false,stale=false,cleanupPending=false,problem='';
 projectSwitching=true;pause();
 if(current)cancelAutoSave();
 cancel.disabled=false;confirm.disabled=true;
 $('delete-project-name').textContent=(saved?.title??project.title).trim()||t("未命名作品");
 $('delete-project-date').textContent='';
 hint.textContent=current?t("本机保存的工程、自动恢复副本和当前编辑内容将被删除。"):t("本机保存的工程和自动恢复副本将被删除。");
 const decision=new Promise(resolve=>{
  cancel.onclick=()=>{dialog.close();resolve(false);};
  confirm.onclick=()=>resolve(true);
  dialog.oncancel=event=>{event.preventDefault();if(!cancel.disabled)cancel.click();};
 });
 try{
  dialog.showModal();cancel.focus();
  if(current)await saves.pending.catch(()=>{});
  const record=saved??(await api('/projects')).find(item=>item.id===id);
  if(!dialog.open)return;
  if(!record){stale=true;throw new Error(t("这个工程已在其他窗口删除。当前内容可用「另存为」保存。"));}
  if(!saved&&record.revision!==saves.session.revision){
   stale=true;throw new Error(t("工程已在其他窗口保存了新版本。请重新打开工程核对，或用「另存为」保留当前内容。"));
  }
  $('delete-project-name').textContent=record.title.trim()||t("未命名作品");
  $('delete-project-date').textContent=t("保存于 {0}",new Date(record.savedAt).toLocaleString(interfaceLanguage()));
  confirm.disabled=false;
  if(!await decision)return;
  cancel.disabled=confirm.disabled=true;
  const result=await api('/projects/'+id,{method:'DELETE',body:{expectedRevision:record.revision,expectedRecovery:record.recoveryToken}});
  deleted=true;cleanupPending=result.cleanupPending===true;
  if(current)clearDeletedProject();
 }catch(error){
  if(!dialog.open)return;
  stale=stale||error.status===404||error.status===409;
  problem=error.message;
 }finally{
  if(dialog.open)dialog.close();projectSwitching=false;
  if(resumeAutoSave&&!deleted&&!stale)scheduleAutoSave();
 }
 if(fromList&&(deleted||stale))await refreshProjectList();
 if(problem){await message(t("未删除工程"),problem);return;}
 if(cleanupPending)await message(t("工程已删除"),t("正在使用的恢复文件将在下次启动时清理。"));
 else if(deleted&&!current)toast(t("工程已删除"));
}
function registerAudioAsset(track){
 const existing=transport.assets.get(track.id);
 if(existing&&existing.videoOnly===track.videoOnly)return false;
 transport.addAsset(track);
 const index=baseCatalog.music.findIndex(item=>item.id===track.id);
 if(index<0)baseCatalog.music.unshift(track);else baseCatalog.music[index]=track;
 return true;
}
async function refreshLocalAudio(){
 const tracks=await api('/local-audio');
 let changed=false;
 for(const track of tracks.reverse())changed=registerAudioAsset(track)||changed;
 if(changed)renderCoverage();
 return changed;
}
async function refreshVideos(){
 const {videos,tracks}=await api('/videos?withAudio=1');
 for(const track of tracks)registerAudioAsset(track);
 baseCatalog.videos.splice(0,baseCatalog.videos.length,...videos);
}
async function refreshReferencedMedia(data){
 const entries=data.scenes.flatMap(scene=>scene.entries);
 const audio=entries.some(item=>[item.music?.assetId,item.video?.audioId].some(id=>id?.startsWith('local_audio_')&&!transport.assets.has(id)));
 const video=entries.some(item=>[item.stage?.background,item.video?.assetId].some(id=>isLocalVideoId(id)&&!videoAsset(id)));
 await Promise.all([audio&&supportsLocalAudio?refreshLocalAudio():null,video?refreshVideos():null]);
}
async function openVideos(purpose){
 pause();
 await refreshVideos();
 const selectedId=purpose==='background'?entry()?.stage.background:purpose==='replace'?line()?.video?.assetId:null;
 videoLibrary.open({purpose,selectedId,onUse:asset=>{
  if(!line())return;
  edit(draft=>{
   if(purpose==='background'){
    draft.line.stage??={};draft.line.stage.background=asset.id;
    setBackgroundCrop(draft);
    return;
   }
   const item=purpose==='insert'?blankLine('cutscene'):draft.line;
   item.kind='cutscene';
   item.video={assetId:asset.id,seconds:asset.seconds,...(asset.audioId?{audioId:asset.audioId}:{})};
   if(purpose==='insert'){
    const entries=draft.scene.entries;
    entries.splice(entries.findIndex(entry=>entry.id===selectedLine)+1,0,item);
    draft.selection.lineId=item.id;
   }
  },{fields:true});
 }});
}
function useMusic(draft,track){
 const previous=draft.line.music??{};
 const newLocal=track.source==='local'&&previous.assetId!==track.id;
 draft.line.music={
  ...previous,op:'play',assetId:track.id,volume:previous.volume??.7,
  loop:newLocal?false:previous.loop??true,fadeIn:newLocal?0:previous.fadeIn??.5,fadeOut:previous.fadeOut??.5,
  ...(newLocal?{offset:0}:{}),
 };
}
function applyAsset(type,item){
 return edit(draft=>{
  if(type==='background'){
   draft.line.stage??={};
   draft.line.stage.background=item.id;
   setBackgroundCrop(draft,defaultBackgroundCrop);
  }else if(type==='character')addActor(draft,item);
  else useMusic(draft,item);
 },{fields:true});
}
function queueRender(){
 renderPending=true;
 if(rendering)return;
 rendering=true;run(drainRender);
}
async function drainRender(){
 try{while(renderPending){renderPending=false;
  const {ratio,watermark}=project.exportSettings,target=compiled,at=time;
  const height=editorView.previewResolution,width=height*16/9;
  // Preview playback is timed independently of the project's export frame rate.
  const videoPlaying=transport.playing;
  const frameAt=videoPlaying?Math.floor(at*previewFrameRate)/previewFrameRate:at;
  const renderKey=`${frameAt}|${videoPlaying}|${editVersion}|${hiddenText}|${revealed}|${width}|${height}`;
  if(renderKey!==lastRenderKey||target!==lastRenderedTimeline){
   if($('stage').width!==width||$('stage').height!==height){$('stage').width=width;$('stage').height=height;}
   $('stage-error').hidden=true;
   try{await renderer.render(target,frameAt,{ratio,hideText:hiddenText,showCompleteText:revealed,watermark,videoPlaying});lastRenderKey=renderKey;lastRenderedTimeline=target;}
   catch(error){
    if(target!==compiled)continue;
    $('stage-error').textContent=translateMessage(error.message);$('stage-error').hidden=false;
    if(transport.playing)pause();
   }
  }
  if(target!==compiled)continue;
  $('time-label').textContent=`${fmt(at)} / ${fmt(target.duration)}`;$('scrub').value=at;
  const progress=target.duration?Math.min(100,at/target.duration*100):0;
  $('scrub').style.setProperty('--progress',progress+'%');
  $('dimensions').textContent=`${width} × ${height}`;$('preview-ratio').textContent=t("16:9 横屏");
 }}finally{rendering=false;}
}
function followEntry(current){
 if(!current)return;
 const changed=selectedLine!==current.line.id;
 selectedScene=current.sceneId;selectedLine=current.line.id;
 renderOutline(true);
 if(changed)renderInspector();
}
async function playFrom(position){
 // Seeking can require a new audio buffer. Retire the old frame loop and
 // restart exactly once, after the most recent preparation finishes.
 stopPreviewLoop();
 const version=playbackVersion;
 time=position;revealed=false;preparingPlayback=true;
 $('play').textContent=t("正在准备…");
 try{await transport.play(compiled,position);}
 finally{
  if(version===playbackVersion){
   preparingPlayback=false;
   $('play').textContent=transport.playing?t("Ⅱ 暂停"):t("▶ 播放");
  }
 }
 if(version!==playbackVersion||!transport.playing)return;
 followEntry(entryAt(compiled,transport.time));
 frameRequest=requestAnimationFrame(tick);
}
async function play(){
 if(transport.playing||preparingPlayback){pause();queueRender();return;}
 if(compiled.entries.length)await playFrom(time>=compiled.duration-.01?0:time);
}
function tick(){
 frameRequest=null;
 if(!transport.playing)return;
 const before=entryAt(compiled,time);time=transport.time;const after=entryAt(compiled,time);
 if(before!==after){
  if(!$('auto-play').checked){pause();time=Math.max(before.start,before.end-1e-6);transport.position=time;revealed=true;queueRender();return;}
  revealed=false;followEntry(after);
 }
 if(time>=compiled.duration){pause();time=compiled.duration;revealed=true;}
 queueRender();if(transport.playing)frameRequest=requestAnimationFrame(tick);
}
async function seek(value){
 const position=Math.max(0,Math.min(compiled.duration,value));
 if(transport.playing||preparingPlayback)return playFrom(position);
 const version=playbackVersion;
 time=position;revealed=false;
 await transport.seek(compiled,time);
 if(version!==playbackVersion)return;
 followEntry(entryAt(compiled,time));queueRender();
}
async function skip(toEnd=false){
 const state=stateAt(compiled,time);if(!state)return;
 const next=toEnd?null:compiled.entries[compiled.entries.indexOf(state.entry)+1];
 if(next){await seek(next.start);return;}
 pause();await seek(compiled.duration);revealed=true;queueRender();
}
async function advance(direction=1){
 const state=stateAt(compiled,time);if(!state)return;
 if(direction>0&&!state.complete&&!revealed){revealed=true;queueRender();return;}
 const index=compiled.entries.indexOf(state.entry),next=compiled.entries[index+direction];if(next){revealed=false;await seek(next.start);}else if(direction>0){await skip(true);}
}
let mediaCapabilities=null, exportingVideo=false;
function renderExportEncoder(){
 if(!mediaCapabilities)return;
 const {codecs,windowsCodecs,ffmpegCodecs}=mediaCapabilities,codec=$('export-codec').value;
 for(const option of $('export-codec').options)option.disabled=!codecs.includes(option.value);
 $('start-export').disabled=exportingVideo||!codecs.includes(codec);
 $('export-encoder-status').textContent=windowsCodecs.includes(codec)?t("优先使用 Windows Media Foundation，导出前检查所选档位。"):
  ffmpegCodecs.includes(codec)?t("此编码使用外置 FFmpeg。"):t("当前编码不可用，请切换编码或检查本地配置。");
}
function renderSettings(s=project.exportSettings){
 $('export-ratio').value=s.ratio;$('export-resolution').value=s.resolution;$('export-fps').value=s.fps;$('export-bitrate').value=s.bitrateMbps;$('export-codec').value=s.codec;$('export-start').value=s.start??0;$('export-end').value=s.end??compiled.duration;$('export-whole').checked=s.end===null||s.end===undefined;$('watermark-enabled').checked=s.watermark?.enabled??false;$('watermark-text').value=s.watermark?.text??'';updateSettingsSummary(s);renderExportEncoder();
}
function updateSettingsSummary(settings=project.exportSettings,formError){
 $('export-start').disabled=$('export-end').disabled=$('export-whole').checked;
 if(formError){$('export-summary').textContent=translateMessage(formError.message);return;}
 try{const x=validateExport(settings,compiled.duration);$('export-summary').textContent=t("{0} × {1} · {2} 秒 · 约 {3} MB",x.width,x.height,(x.end-x.start).toFixed(2),(x.estimatedBytes/1024/1024).toFixed(1));}
 catch(error){$('export-summary').textContent=translateMessage(error.message);}
}
function openExportSettings(settings=project.exportSettings){
 renderSettings(settings);$('settings-dialog').showModal();
}
function openQuickExport(){
 const settings=project.exportSettings;
 const codecs=[...$('export-codec').options].filter(option=>!option.disabled).map(option=>option.value);
 const codec=codecs.includes(settings.codec)?settings.codec:codecs[0]??settings.codec;
 openExportSettings({...settings,codec,start:0,end:compiled.duration>3?3:null});
 $('start-export').focus();
}
function bindMenus(){
 function closeMenu(menu){
  if(!menu)return;
  menu.open=false;
  menu.querySelector(':scope > summary')?.focus({preventScroll:true});
 }
 document.addEventListener('click',event=>{
  if(event.target.closest('.menu-panel button'))closeMenu(event.target.closest('.toolbar-menu[open]'));
 },true);
 document.addEventListener('pointerdown',event=>{
  for(const menu of document.querySelectorAll('.toolbar-menu[open]')){
   if(!menu.contains(event.target))menu.open=false;
  }
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const menu=event.target.closest('.toolbar-menu[open]');
  if(menu){event.preventDefault();closeMenu(menu);}
 });
}
function bindPreviewViewport(){
 const viewport=$('stage-fit'),frame=$('stage-wrap'),zoom=$('preview-zoom'),reset=$('reset-preview-view');
 const levels=Array.from(zoom.options,option=>Number(option.value));
 let scale=1,panX=0,panY=0,drag=null;
 let wheelDistance=0,lastWheelTime=0;
 const constrain=(offset,available,scaled)=>{
  const visible=Math.min(48,available/2,scaled/2);
  const limit=available/2+scaled/2-visible;
  return Math.max(-limit,Math.min(limit,offset));
 };
 function updateViewport(){
  panX=constrain(panX,viewport.clientWidth,frame.offsetWidth*scale);
  panY=constrain(panY,viewport.clientHeight,frame.offsetHeight*scale);
  const fitted=scale===1&&panX===0&&panY===0;
  frame.style.transform=fitted?'':'translate('+panX+'px, '+panY+'px) scale('+scale+')';
  zoom.value=String(scale);
  reset.disabled=fitted;
 }
 function zoomTo(level,anchorX=0,anchorY=0){
  if(level===scale)return;
  const ratio=level/scale;
  panX=anchorX+(panX-anchorX)*ratio;
  panY=anchorY+(panY-anchorY)*ratio;
  scale=level;
  updateViewport();
 }
 zoom.onchange=()=>zoomTo(Number(zoom.value));
 reset.onclick=()=>{
  scale=1;
  panX=panY=0;
  wheelDistance=0;
  updateViewport();
 };
 viewport.addEventListener('wheel',event=>{
  if(document.fullscreenElement||event.ctrlKey||event.metaKey||!event.deltaY||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
  event.preventDefault();
  const delta=event.deltaMode===1?event.deltaY*16:event.deltaMode===2?event.deltaY*viewport.clientHeight:event.deltaY;
  if(event.timeStamp-lastWheelTime>180||Math.sign(wheelDistance)!==Math.sign(delta))wheelDistance=0;
  lastWheelTime=event.timeStamp;
  wheelDistance+=delta;
  if(Math.abs(wheelDistance)<40)return;
  const step=wheelDistance<0?1:-1,current=levels.indexOf(scale);
  wheelDistance=0;
  const next=levels[Math.max(0,Math.min(levels.length-1,current+step))];
  const rect=viewport.getBoundingClientRect();
  zoomTo(next,event.clientX-rect.left-rect.width/2,event.clientY-rect.top-rect.height/2);
 },{passive:false});
 function finishPan(event){
  if(drag?.id!==event.pointerId)return;
  drag=null;
  viewport.classList.remove('is-preview-panning');
  if(viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);
 }
 viewport.addEventListener('pointerdown',event=>{
  if(event.button!==1||event.buttons!==4||document.fullscreenElement||drag)return;
  event.preventDefault();
  drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add('is-preview-panning');
 });
 viewport.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  if(!(event.buttons&4)){finishPan(event);return;}
  panX+=event.clientX-drag.x;
  panY+=event.clientY-drag.y;
  drag.x=event.clientX;
  drag.y=event.clientY;
  updateViewport();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,finishPan);
 for(const type of ['mousedown','auxclick'])viewport.addEventListener(type,event=>{
  if(event.button===1)event.preventDefault();
 });
 new ResizeObserver(updateViewport).observe(viewport);
 updateViewport();
}
function bind(){
 bindMenus();
 bindUpdateCheck();
 bindInspectorTabs();
 bindPreviewViewport();
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
 $('project-title').oninput=()=>edit(draft=>{
  const title=$('project-title');
  draft.project.title=limitText(title.value,PROJECT_LIMITS.title);
  if(title.value!==draft.project.title)title.value=draft.project.title;
  title.title=draft.project.title;
 },{key:'title'});
 $('line-kind').onchange=()=>{
  const kind=$('line-kind').value;
  if(kind==='cutscene'){$('line-kind').value=line().kind;run(()=>openVideos('replace'));return;}
  edit(draft=>{draft.line.kind=kind;delete draft.line.video;},{fields:true});
 };
 $('speaker').oninput=()=>edit(draft=>editSpeakerName(draft.line,$('speaker').value),{key:'speaker'});
 $('set-speaker-name').onclick=()=>run(speakerDialog);
 $('line-text').oninput=()=>{
  const field=$('line-text'),current=line();
  if(!current)return;
  const value=limitText(field.value,field.maxLength);
  if(field.value!==value)field.value=value;
  if(current.text!==value)edit(draft=>setTextOrTiming(draft.line,'text',value),{key:'line-text'});
 };
 for(const [id,key] of [['text-speed','charactersPerSecond'],['hold','hold'],['transition','transition']]){
  const field=$(id);
  field.onchange=()=>{
   if(!field.checkValidity()||field.value==='')return;
   const value=field.valueAsNumber;
   edit(draft=>setTextOrTiming(draft.line,key,value),{key:id});
  };
 }
 $('add-line').onclick=()=>run(()=>addLine());$('add-narration').onclick=()=>run(()=>addLine('narration'));
 $('add-commander').onclick=()=>run(()=>insertEntry(draft=>insertOffscreenLine(draft,uid(),t('指挥官'))));
 $('add-pause').onclick=()=>run(()=>addLine('pause'));$('add-black').onclick=()=>run(()=>addLine('pause',true));
 $('add-cutscene').onclick=()=>run(()=>openVideos('insert'));
 $('replace-cutscene').onclick=()=>run(()=>openVideos('replace'));
 $('choose-video-background').onclick=()=>run(()=>openVideos('background'));
 $('cutscene-audio').onchange=()=>edit(draft=>{
  const clip=draft.line.video,asset=videoAsset(clip.assetId);
  if($('cutscene-audio').checked&&asset?.audioId)clip.audioId=asset.audioId;else delete clip.audioId;
 },{fields:true});
 for(const id of ['shake-amount','shake-duration'])$(id).onchange=()=>{if(!$('shake-duration').checkValidity())return;run(()=>edit(draft=>{draft.line.effects??={};const amount=Number($('shake-amount').value);if(amount===0)delete draft.line.effects.shake;else draft.line.effects.shake={amount,duration:Number($('shake-duration').value)};},{key:'shake'}));};
 const flowEnabled=$('data-flow-enabled'),flowDuration=$('data-flow-duration');
 flowDuration.min=dataFlowDuration.min;
 flowDuration.max=dataFlowDuration.max;
 flowEnabled.onchange=flowDuration.onchange=()=>{
  if(flowEnabled.checked&&(!Number.isFinite(flowDuration.valueAsNumber)||!flowDuration.checkValidity()))return;
  edit(draft=>{
   const current=draft.line;
   if(flowEnabled.checked){current.effects??={};current.effects.dataFlow={duration:flowDuration.valueAsNumber};}
   else if(current.effects)delete current.effects.dataFlow;
  },{key:'data-flow',fields:true});
 };
 $('add-scene').onclick=()=>edit(draft=>{const next={id:uid(),title:t("场景 {0}",draft.project.scenes.length+1),entries:[blankLine('narration')]};draft.project.scenes.push(next);draft.selection.sceneId=next.id;draft.selection.lineId=next.entries[0].id;},{fields:true});
 $('duplicate-line').onclick=()=>edit(draft=>{const l=clone(draft.line);l.id=uid();const list=draft.scene.entries;list.splice(list.findIndex(x=>x.id===selectedLine)+1,0,l);draft.selection.lineId=l.id;},{fields:true});
 $('delete-line').onclick=()=>edit(draft=>{const list=draft.scene.entries,index=list.findIndex(x=>x.id===selectedLine);list.splice(index,1);if(!list.length)list.push(blankLine());draft.selection.lineId=list[Math.min(index,list.length-1)].id;},{fields:true});
 $('undo').onclick=()=>historyStep('undo');$('redo').onclick=()=>historyStep('redo');
 $('examples-button').onclick=()=>run(exampleDialog);$('open-example').onclick=()=>run(async()=>{await openExampleCopy();$('examples-dialog').close();});
 $('new-project').onclick=()=>run(()=>newProject());$('open-project').onclick=()=>run(projectDialog);$('delete-current-project').onclick=()=>run(()=>deleteProject());$('save-project').onclick=()=>run(()=>persist(true));
 $('save-as').onclick=()=>run(async()=>{const copy=clone(project);copy.title=duplicateTitle(copy.title,t(" · 副本"));await newProject(copy,{savingCopy:true});toast(t("已另存为新工程"));});
 $('download-project').onclick=()=>run(async()=>{await persist(true);const blob=await api('/projects/'+projectId+'/download',{download:true,fallback:'工程下载失败'});const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=(project.title.replace(/[<>:"/\\|?*]/g,'_')||t("作品"))+'.gf2story.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 $('project-menu').addEventListener('toggle',()=>{
  if($('project-menu').open)$('download-bundle').hidden=!project||!mediaRequests(project).length;
 });
 $('download-bundle').onclick=()=>run(async()=>{
  pause();await persist(true);
  await downloadBundle(project,baseCatalog);
 });
 $('import-project').onchange=()=>run(async()=>{
  const input=$('import-project'),f=input.files[0];if(!f)return;
  try{
   const checked=await importProjectFile(f,baseCatalog,()=>Promise.all([refreshLocalAudio(),refreshVideos()]));
   $('projects-dialog').close();
   await newProject(checked.project);
   if(checked.missing.length)await message(t("工程缺少素材"),t("缺失 {0} 项素材。已保留原引用，没有替换。",checked.missing.length));
  }finally{input.value=''}
 });
 $('add-actor').onclick=()=>picker.open('character');$('inherit-actors').onclick=()=>edit(draft=>{if(draft.line.stage)delete draft.line.stage.actors;},{fields:true});
 $('speaker-actor').onchange=()=>edit(draft=>setSpeakers(draft,$('speaker-actor').value?[$('speaker-actor').value]:[],false),{fields:true});
 $('chorus-enabled').onchange=()=>edit(draft=>setSpeakers(draft,speakerIds(draft.line),$('chorus-enabled').checked),{fields:true});
 $('import-actor').onclick=()=>openImageImport('actor');$('import-background').onclick=()=>openImageImport('background');
 let drag; $('stage').onpointerdown=event=>{if(line()?.kind==='cutscene'||event.button!==0||!$('drag-actor').checked||!$('stage-actor').value)return;pause();const id=$('stage-actor').value,a=entry().stage.actors.find(x=>x.instanceId===id),c=entry().stage.compositions?.[project.exportSettings.ratio]?.actors?.[id]??{},rect=$('stage').getBoundingClientRect();drag={id,x:c.x??a.x??.5,y:c.y??a.y??1,clientX:event.clientX,clientY:event.clientY,rect};$('stage').setPointerCapture(event.pointerId);};
 $('stage').onpointermove=event=>{if(!drag)return;const x=Math.max(-5,Math.min(5,drag.x+(event.clientX-drag.clientX)/drag.rect.width)),y=Math.max(-5,Math.min(5,drag.y+(event.clientY-drag.clientY)/drag.rect.height));edit(draft=>moveActor(draft,drag.id,{x,y}),{key:'drag-'+drag.id});};
 $('stage').onpointerup=$('stage').onpointercancel=()=>{if(drag){drag=null;renderInspector();}};
 $('stage-tint').onchange=()=>edit(draft=>{draft.line.stage??={};if($('stage-tint').value)draft.line.stage.tint=$('stage-tint').value;else delete draft.line.stage.tint;},{fields:true});
 $('choose-background').onclick=()=>picker.open('background');$('choose-music').onclick=()=>picker.open('music');
 $('import-audio').onclick=()=>openAudioImport();
 $('restore-background').onclick=()=>edit(draft=>setBackgroundCrop(draft),{fields:true});
 $('inherit-background').onclick=()=>edit(draft=>{const crop=entry()?.previous.compositions?.['16:9']?.background??{x:.5,y:.5,scale:1};if(draft.line.stage){delete draft.line.stage.background;delete draft.line.stage.color;}setBackgroundCrop(draft,crop);},{fields:true});
 $('clear-background').onclick=()=>edit(draft=>{draft.line.stage??={};draft.line.stage.background=null;draft.line.stage.color=$('stage-color').value;},{fields:true});
 $('stage-color').oninput=()=>edit(draft=>{draft.line.stage??={};draft.line.stage.background=null;draft.line.stage.color=$('stage-color').value;},{key:'color'});
 for(const [id,key] of [['crop-x','x'],['crop-y','y'],['crop-scale','scale']])$(id).oninput=()=>edit(draft=>{const ratio=draft.project.exportSettings.ratio,l=draft.line;l.stage??={};l.stage.compositions??=clone(entry()?.stage.compositions??{});l.stage.compositions[ratio]??={};l.stage.compositions[ratio].background??={};l.stage.compositions[ratio].background[key]=Number($(id).value);},{key:id});
 $('music-op').onchange=()=>{
  if($('music-op').value==='play'&&!line().music?.assetId){picker.open('music');$('music-op').value=line().music?.op??'inherit';return;}
  edit(draft=>{draft.line.music={...draft.line.music,op:$('music-op').value};},{fields:true});
 };
 for(const [id,key] of [['fade-in','fadeIn'],['fade-out','fadeOut'],['music-volume','volume']])$(id).onchange=()=>{if(!$(id).checkValidity())return;run(()=>edit(draft=>{draft.line.music??={op:'inherit'};draft.line.music[key]=Number($(id).value)/(key==='volume'?100:1);},{key:id}));};
 $('music-loop').onchange=()=>edit(draft=>{draft.line.music??={op:'inherit'};draft.line.music.loop=$('music-loop').checked;});
 $('skip-line').onclick=()=>run(()=>skip());$('skip-all').onclick=()=>run(()=>skip(true));
 $('play').onclick=()=>run(play);$('next-line').onclick=()=>run(()=>advance());$('previous-line').onclick=()=>run(()=>advance(-1));$('stage').onclick=event=>{if(event.button===0&&(!$('drag-actor').checked||line()?.kind==='cutscene'))run(()=>advance());};$('scrub').oninput=()=>run(()=>seek(Number($('scrub').value)));
 $('monitor-volume').oninput=()=>transport.setMonitor(Number($('monitor-volume').value)/100);
 $('hide-text').onclick=()=>{hiddenText=!hiddenText;$('hide-text').textContent=hiddenText?t("显示文字"):t("隐藏文字");queueRender();};$('fullscreen').onclick=()=>run(()=>$('stage').requestFullscreen());
 $('history-button').onclick=()=>{
  $('history-list').replaceChildren();
  for(const e of compiled.entries.filter(entry=>entry.start<=time&&entry.line.kind!=='pause')){
   const b=button('',()=>{run(()=>seek(e.start));$('history-dialog').close();});
   const clip=e.video&&videoAsset(e.video.assetId);
   const name=e.video?t('过场视频'):e.line.kind==='narration'?t("旁白"):e.line.speaker||t("角色台词");
   b.className='history-entry';
   b.append(node('strong',name),node('p',e.video?(clip?.name??t('视频素材不存在。')):e.line.text));
   $('history-list').append(b);
  }
  $('history-dialog').showModal();
 };
 $("subtitle-button").onclick = () => {
  renderSubtitleSettings();
  $("subtitle-dialog").showModal();
 };
 $("subtitle-mode").onchange = () => {
  edit(draft => { draft.project.subtitleSettings = { ...compiled.subtitleSettings, mode: $("subtitle-mode").value }; });
  renderSubtitleSettings();
 };
 $("subtitle-font-language").onchange = () => {
  edit(draft => { draft.project.subtitleSettings = { ...compiled.subtitleSettings, fontLanguage: $("subtitle-font-language").value }; });
 };
 for (const [part, input] of Object.entries(subtitleColorInputs)) {
  $(input).oninput = () => {
   const settings = compiled.subtitleSettings;
   edit(draft => {
    draft.project.subtitleSettings = { ...settings, colors: { ...settings.colors, [part]: $(input).value } };
   }, { key: input });
  };
 }
 $('settings-button').onclick=()=>openExportSettings();
 const settingChange=()=>{
  const whole=$('export-whole').checked;
  const settings={
   ...project.exportSettings,ratio:'16:9',resolution:Number($('export-resolution').value),
   fps:Number($('export-fps').value),codec:$('export-codec').value,bitrateMbps:$('export-bitrate').valueAsNumber,
   start:whole?0:$('export-start').valueAsNumber,end:whole?null:$('export-end').valueAsNumber,
   watermark:{enabled:$('watermark-enabled').checked,text:$('watermark-text').value},
  };
  try{validateProjectExportSettings(settings);}
  catch(error){updateSettingsSummary(settings,error);return false;}
  return edit(draft=>{draft.project.exportSettings=settings;},{key:'settings',fields:true});
 };
 $('watermark-text').oninput=()=>run(settingChange);
 for(const id of ['export-ratio','export-resolution','export-fps','export-bitrate','export-codec','export-start','export-end','export-whole','watermark-enabled','watermark-text'])$(id).onchange=()=>run(settingChange);
 $('export-preset').onchange=()=>edit(draft=>{const keep=draft.project.exportSettings.watermark;draft.project.exportSettings={...defaults(),watermark:keep,...($('export-preset').value==='reference'?{resolution:1440,fps:60,bitrateMbps:60}:{})};renderSettings(draft.project.exportSettings);},{fields:true});
 $('preview-export').onclick=()=>run(async()=>{if(!settingChange())return;pause();$('settings-dialog').close();await seek(project.exportSettings.start??0);});
 $('start-export').onclick=()=>run(async()=>{
  if(exportingVideo||!settingChange())return;
  exportingVideo=true;renderExportEncoder();
  $('export-progress').hidden=false;$('export-download').hidden=true;
  try{
   pause();
   const snapshot={project,compiled,catalog};
   await persist(true);
   const result=await exportSnapshot(snapshot,snapshot.project.exportSettings,status=>{$('cancel-export').hidden=!['preparing','rendering','encoding'].includes(status.state);$('export-progress').value=status.progress;$('export-status').textContent=({preparing:t("正在检查编码器并准备音频…"),rendering:t("正在绘制 {0} / {1} 帧",status.completedFrames,status.frames),encoding:t("正在完成视频编码…"),completed:t("导出完成"),cancelled:t("导出已取消"),failed:translateMessage(status.error)})[status.state];});$('export-status').textContent=t("导出完成 · {0}",result.output);$('export-download').href='/exports/'+result.id+'.mp4';$('export-download').hidden=false;toast(t("MP4 已保存到 exports 文件夹"));}
  // A deliberate cancel is not an error: no red status, no toast, no console error.
  catch(error){$('export-status').textContent=translateMessage(error.message);if(error.code!=='EXPORT_CANCELLED')throw error;}
  finally{exportingVideo=false;renderExportEncoder();$('cancel-export').hidden=true;}
 });
 $('cancel-export').onclick=()=>run(cancelExport);
 $('exit-editor-top').onclick=()=>run(()=>exitEditor(true));
 $('quit-editor-top').onclick=()=>run(()=>exitEditor(false));
 document.addEventListener('keydown',event=>{if(document.querySelector('#image-import-dialog[open],#audio-import-dialog[open],#tutorial-dialog[open],#delete-project-dialog[open],#projects-dialog[open]')&&(event.ctrlKey||event.metaKey)&&['s','z'].includes(event.key.toLowerCase())){event.preventDefault();return;}if(projectSwitching||exitInProgress||editorExited)return;if(event.ctrlKey||event.metaKey){if(event.key.toLowerCase()==='s'){event.preventDefault();run(()=>persist(true));}if(event.key.toLowerCase()==='z'){event.preventDefault();historyStep(event.shiftKey?'redo':'undo');}}else if(event.code==='Space'&&!['INPUT','TEXTAREA','SELECT','BUTTON','SUMMARY'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]')){event.preventDefault();run(()=>advance());}});
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
}
function renderAuthorCredit(){setupCredits(session);}
let noticeDialogState=null;
function markNoticeSection(){
 const body=$('rights-notice-body'),toc=$('rights-notice-toc');
 const top=body.getBoundingClientRect().top+26;
 const buttons=[...toc.querySelectorAll('[data-notice-section]')].filter(button=>!button.hidden);
 let current=buttons[0];
 const jump=noticeDialogState?.sectionJump;
 if(jump?.scrollTop===body.scrollTop){
  // The last sections may be visible together when the viewport reaches its scroll limit.
  current=buttons.find(button=>button.dataset.noticeSection===jump.id)??current;
 }else{
  if(noticeDialogState)noticeDialogState.sectionJump=null;
  for(const button of buttons){
   const heading=$(button.dataset.noticeSection);
   if(heading.getBoundingClientRect().top>top)break;
   current=button;
  }
  if(body.scrollTop>0&&body.scrollTop+body.clientHeight>=body.scrollHeight-2)current=buttons.at(-1);
 }
 for(const button of buttons){
  if(button===current)button.setAttribute('aria-current','location');
  else button.removeAttribute('aria-current');
 }
}
function scrollNoticeTo(heading){
 const body=$('rights-notice-body');
 body.scrollTop+=heading.getBoundingClientRect().top-body.getBoundingClientRect().top-20;
 if(noticeDialogState)noticeDialogState.sectionJump={id:heading.id,scrollTop:body.scrollTop};
 markNoticeSection();
}
function prepareRightsNotice(){
 const dialog=$('rights-notice-dialog'),confirm=$('rights-notice-confirm'),accept=$('accept-rights-notice'),decline=$('decline-rights-notice'),errorText=$('rights-notice-error');
 renderRightsCopy();
 const body=$('rights-notice-body'),toc=$('rights-notice-toc');
 body.addEventListener('scroll',markNoticeSection,{passive:true});
 toc.addEventListener('click',event=>{
  const button=event.target.closest('[data-notice-section]');
  const heading=button&&$(button.dataset.noticeSection);
  if(!heading)return;
  scrollNoticeTo(heading);
  heading.focus({preventScroll:true});
 });
 $('open-rights-notice').onclick=()=>run(()=>showRightsNotice(false));
 for(const id of ['close-rights-notice','return-from-notice'])$(id).onclick=()=>dialog.close();
 confirm.onchange=()=>{accept.disabled=!confirm.checked||noticeDialogState?.busy;};
 dialog.addEventListener('cancel',event=>{if(noticeDialogState?.required)event.preventDefault();});
 dialog.addEventListener('close',()=>{
  const state=noticeDialogState;if(!state)return;
  // A required decision cannot be bypassed with Esc or a native close event.
  if(state.required&&!state.accepted&&!editorExited){dialog.showModal();return;}
  noticeDialogState=null;state.resolve(!state.required||state.accepted);
 });
 const busy=value=>{confirm.disabled=value;decline.disabled=value;accept.disabled=value||!confirm.checked;};
 const failure=error=>{errorText.textContent=translateMessage(error.message);errorText.hidden=false;};
 accept.onclick=async()=>{
  const state=noticeDialogState;if(!state||state.busy||!confirm.checked)return;
  state.busy=true;busy(true);errorText.hidden=true;accept.textContent=t("正在确认…");
  try{await api('/notice/accept',{method:'POST',body:{...session.noticeDisclosures[interfaceLanguage()],accepted:true}});state.accepted=true;dialog.close();}
  catch(error){failure(new Error(t("未能记录同意状态：{0} 请重试，或选择“不同意并退出”。",translateMessage(error.message))));}
  finally{state.busy=false;busy(false);accept.textContent=t("我已阅读并同意，进入软件");}
 };
 decline.onclick=async()=>{
  const state=noticeDialogState;if(!state||state.busy)return;
  state.busy=true;busy(true);errorText.hidden=true;
  try{
   await exitEditor(false);
   if(editorExited){noticeDialogState=null;state.resolve(false);}
  }catch(error){failure(new Error(t("退出未完成：{0} 也可关闭此页面和启动终端。",error.message)));}
  finally{state.busy=false;busy(false);}
 };
}
function showRightsNotice(required=false){
 if(noticeDialogState)return noticeDialogState.promise;
 if(transport)pause();
 const state={required,accepted:false,busy:false};state.promise=new Promise(resolve=>{state.resolve=resolve;});noticeDialogState=state;
 $('rights-notice-error').hidden=true;$('rights-notice-confirm').checked=false;$('accept-rights-notice').disabled=true;
 for(const id of ['rights-notice-confirm-label','decline-rights-notice','accept-rights-notice'])$(id).hidden=!required;
 for(const id of ['close-rights-notice','return-from-notice'])$(id).hidden=required;
 $('rights-notice-hint').hidden=required;
 renderRightsCopy();
 $('rights-notice-dialog').showModal();
 $('rights-notice-body').scrollTop=0;
 markNoticeSection();
 $('rights-notice-title').focus({preventScroll:true});
 return state.promise;
}
function renderRightsCopy(){
 const toc=$('rights-notice-toc');
 const current=toc.querySelector('[aria-current]')?.dataset.noticeSection;
 const body=$('rights-notice-body');
 renderNoticeBody(body,rightsNotice,teamCredits(session.author,session.coAuthors));
 for(const button of toc.querySelectorAll('[data-notice-section]'))button.hidden=!$(button.dataset.noticeSection);
 if($('rights-notice-dialog').open){
  const heading=current&&$(current);
  if(heading)scrollNoticeTo(heading);
  else markNoticeSection();
 }
 if(noticeDialogState?.busy)$('accept-rights-notice').textContent=t('正在确认…');
}
function bindUpdateCheck(){
 const dialog=$('update-dialog'),retry=$('retry-update'),status=$('update-status');
 const messages={
  checking:'正在通过 {0} 查询最新正式版…',
  current:'已是最新版本',
  available:'发现新版本，可前往 GitHub 查看更新内容。',
  ahead:'当前版本高于 GitHub 最新正式版。',
  limited:'GitHub 暂时限制了请求，请稍后再试。',
  unpublished:'未找到公开的正式版，请查看 GitHub 发布页。',
  invalid:'无法识别版本号，请查看 GitHub 发布页。',
  unreachable:'无法获取版本信息，请检查网络后重试。',
  timeout:'查询版本超时，请稍后重试。',
  restart:'无法加载更新检查。请保存并退出编辑器，然后重新启动。',
 };
 let worker,timer;
 function stop(){
  clearTimeout(timer);
  worker?.terminate();
  worker=null;
  retry.disabled=false;
 }
 function show({status:state,latest,source}){
  $('update-latest').textContent=latest?'v'+latest:'—';
  status.dataset.state=state;
  status.textContent=t(messages[state],source);
  const note=$('update-source');
  note.hidden=!latest||source==='GitHub';
  note.textContent=note.hidden?'':t('版本信息来自 {0}，新版本可能稍后才会显示。',source);
 }
 function check(){
  if(worker)return;
  show({status:'checking',source:'GitHub'});
  retry.disabled=true;
  try{
   const task=new Worker('/update-worker.mjs',{type:'module'});
   worker=task;
   const finish=result=>{
    if(task!==worker)return;
    stop();
    show(result);
   };
   task.onmessage=({data})=>{
    if(task!==worker)return;
    if(data.status==='checking')show(data);
    else finish(data);
   };
   task.onerror=()=>finish({status:'restart'});
   timer=setTimeout(()=>finish({status:'timeout'}),14000);
   task.postMessage(session.release.version);
  }catch{stop();show({status:'restart'});}
 }
 $('check-update').onclick=()=>{
  pause();
  $('update-current').textContent='v'+session.release.version;
  $('update-release').href='https://github.com/ghajghag564/girls-frontline-story-editor/releases/latest';
  dialog.showModal();
  check();
 };
 dialog.onclose=stop;
 retry.onclick=check;
 $('check-update').hidden=!session.release?.version;
}
function renderCoverage(){
 const release=session.release;
 const uiVersion=document.documentElement.dataset.editorVersion;
 const versionLabel=release?`v${release.version}`:t("服务待重启");
 $('release-label').textContent=t("{0} · 本地离线",versionLabel);
 $('release-label').hidden=false;
 $('library-summary').textContent=t("{0} 套人物造型 / {1} 张背景 / {2} 首 BGM",catalog.characters.length,catalog.backgrounds.length,catalog.music.filter(isMusicTrack).length);
 $('restart-notice').hidden=release?.version===uiVersion;
 if(release?.version!==uiVersion){
  $('restart-notice').textContent=t("界面已更新至 v{0}。保存并退出后重新启动，可更新本地服务。",uiVersion);
 }
}
function refreshExampleLanguage(language){
 const localized=localizeExample(project,language);
 if(localized===project)return;
 const playing=transport.playing||preparingPlayback;
 if(playing)pause();
 const previous=entryAt(compiled,time);
 try{editor.replace(localized);}catch(error){toast(error.message);return;}
 syncDocument(selection());
 const entry=previous&&compiled.entries.find(item=>item.line.id===previous.line.id);
 if(entry)time=entry.start+Math.min(entry.end-entry.start,Math.max(0,time-previous.start));
 else time=Math.min(time,compiled.duration);
 transport.position=time;
 displayProjectTitle();
 queueRender();
 if(playing)run(play);
}
let languageWrites=Promise.resolve();
function changeLanguage(value){
 if(!setInterfaceLanguage(value))return;
 clearTimeout(toastTimer);
 $('toast').hidden=true;
 renderAuthorCredit();
 renderRightsCopy();
 renderSaveState();
 if(project){
  trackLabels=musicLabels(baseCatalog.music,value);
  refreshExampleLanguage(value);
  renderCoverage();renderOutline(true);renderInspector();renderSubtitleSettings();renderSettings();
  $('play').textContent=transport.playing?t('Ⅱ 暂停'):t('▶ 播放');
  $('hide-text').textContent=hiddenText?t('显示文字'):t('隐藏文字');
  $('preview-ratio').textContent=t('16:9 横屏');
  picker?.refresh();
  tutorial?.refreshLocale();
  videoLibrary?.refresh();
 }
 languageWrites=languageWrites.catch(()=>{}).then(()=>api('/language',{method:'POST',body:{language:value}}));
 languageWrites.catch(()=>toast(t('无法保存界面语言')));
}
async function initialize(){
 setupLanguageControls(session.interfaceLanguage,changeLanguage);
 bindEditorView();
 renderAuthorCredit();prepareRightsNotice();
 if(session.noticeAccepted!==true&&!await showRightsNotice(true))return;
 const [received,configuredExample]=await Promise.all([api('/catalog'),api('/example')]);
 localExample=configuredExample;
 baseCatalog=catalog={...received,videos:received.videos??[],characters:received.characters.map(characterDisplayRecord)};
 trackLabels=musicLabels(catalog.music,interfaceLanguage());
 renderCoverage();
 mediaCapabilities=await exportCapabilities();renderExportEncoder();
 actorRenderer=new ActorRenderer(catalog);
 videoFrames=new VideoFrames(baseCatalog);
 renderer=new StageRenderer($('stage'),{actorRenderer:actorRenderer.draw,imageLoader:id=>loadBackgroundImage(catalog,id),videoFrames});
 transport=new MusicTransport(catalog.music,{onError:error=>{pause();toast(error.message);queueRender();}});
 const saved=await api('/projects?exists=1');
 const firstProject=Array.isArray(saved)?saved.length===0:!saved.exists;
 activateProject(firstProject&&localExample?localizeExample(clone(localExample),interfaceLanguage()):blankProject());
 setSaveState(firstProject&&localExample?localExample.title+' · 可直接播放或编辑':'请选择工程，或开始新作品');
 openImageImport=setupImageImport({api,getProject:()=>project,onPause:pause,onImport:item=>edit(draft=>{
  draft.project.customImages=[...(draft.project.customImages??[]).filter(i=>i.id!==item.id),item];
  if(item.kind==='background'){draft.line.stage??={};draft.line.stage.background=item.id;setBackgroundCrop(draft,defaultBackgroundCrop);}
  else addActor(draft,{...item,source:'custom'});
 },{fields:true})});
 if(supportsLocalAudio){
  const {setupAudioImport}=await import('/audio-import.mjs');
  openAudioImport=setupAudioImport({onPause:pause,onImport:track=>{
   if(registerAudioAsset(track))renderCoverage();
   edit(draft=>useMusic(draft,track),{fields:true});
  }});
  $('import-audio').hidden=false;
 }
 picker=createAssetPicker({
  node,button,run,getCatalog:()=>catalog,pause,apply:applyAsset,
  refreshAudio:supportsLocalAudio?refreshLocalAudio:null,importAudio:openAudioImport,
 });
 videoLibrary=setupVideoLibrary({
  getVideos:()=>baseCatalog.videos,onPause:pause,
  onImport:asset=>{
   const index=baseCatalog.videos.findIndex(video=>video.id===asset.id);
   if(index<0)baseCatalog.videos.unshift(asset);else baseCatalog.videos[index]=asset;
  },
  onAudio:track=>{if(registerAudioAsset(track))renderCoverage();},
 });
 tutorial=setupTutorial({
  api,onError:reportError,onPause:pause,getProject:()=>project,
  selectEntry:(sceneId,lineId)=>select(lineId,sceneId),
  revealControl:revealInspectorControl,
  actions:{
   example:openExampleCopy,
   quickExample:openExampleCopy,
   resumeExample:async id=>{
    if(projectId!==id)await openRecord(id);
    if(projectId!==id)throw new Error(t("练习副本尚未打开，请再试一次。"));
   },
   subtitle:()=>$('subtitle-button').click(),
   quickExport:openQuickExport,
   export:openExportSettings,
  }
 });
 bind();await tutorial.firstRun();
}
run(initialize);
