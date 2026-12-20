import {PROJECT_LIMITS,limitText} from './project-budget.mjs';

// With no text to reveal, a 0 + 0 cue would have zero duration. Keep the
// empty entry playable and saveable, while the controls retain the author's
// two zeros. An intentional 0.01 s transition has no marker and stays intact.
const emptyTransition=.01;
const textCue=line=>line?.kind==='dialogue'||line?.kind==='narration';
function transitionFor(line){
 if(textCue(line)&&line.transitionWhileEmpty===true&&line.text===''&&line.hold===0&&line.transition===emptyTransition)return 0;
 return line?.transition??.25;
}

export function lineTiming(line){
 return {
  charactersPerSecond:line?.charactersPerSecond??25,
  hold:line?.hold??1.5,
  transition:transitionFor(line),
 };
}

function reserveEmptyDuration(line){
 if(textCue(line)&&line.text===''&&line.hold===0&&line.transition===0){
  line.transition=emptyTransition;
  line.transitionWhileEmpty=true;
 }
}

export function createBlankLine(id,kind='dialogue',timing){
 const entry={id,kind,speaker:'',text:'',music:{op:'inherit'},...lineTiming(timing)};
 reserveEmptyDuration(entry);
 return entry;
}

export function setTextOrTiming(line,key,value){
 if(line.transitionWhileEmpty){
  line.transition=transitionFor(line);
  delete line.transitionWhileEmpty;
 }
 line[key]=value;
 reserveEmptyDuration(line);
}

// Copy the values at insertion time. Reordering or editing the source later
// must never retime existing entries. A clip or a long pause is not a text cue.
export function insertFollowingLine({line,scene,selection},id,kind,black=false){
 const index=scene.entries.indexOf(line);
 const nextKind=kind??(line?.kind==='cutscene'?'dialogue':line?.kind??'dialogue');
 let timing;
 if(nextKind==='dialogue'||nextKind==='narration'){
  for(let i=index;i>=0;i--){
   const candidate=scene.entries[i];
   if(textCue(candidate)){timing=candidate;break;}
  }
 }else if(kind===undefined&&nextKind==='pause')timing=line;
 const next=createBlankLine(id,nextKind,timing);
 next.speaker=line?.speaker??'';
 if(line?.speakerManual)next.speakerManual=true;
 next.speakerInstanceId=line?.speakerInstanceId??null;
 if(Array.isArray(line?.speakerInstanceIds))next.speakerInstanceIds=[...line.speakerInstanceIds];
 if(black){
  next.stage={background:null,color:'#000000',actors:[]};
  next.speakerInstanceId=null;delete next.speakerInstanceIds;next.transition=.5;
 }
 scene.entries.splice(index+1,0,next);
 selection.lineId=next.id;
 return next;
}

// A shortcut for a normal dialogue line. Leave the stage and timing inheritance intact.
export function insertOffscreenLine(draft,id,speaker){
 const next=insertFollowingLine(draft,id,'dialogue');
 next.speaker=speaker;
 next.speakerInstanceId=null;
 delete next.speakerInstanceIds;
 delete next.speakerManual;
}

/** Move the original entries without rewriting their explicit stage/music changes. */
export function moveScene(project,sourceId,targetId,after=false){
 const items=project.scenes,from=items.findIndex(s=>s.id===sourceId),target=items.findIndex(s=>s.id===targetId);
 if(from<0||target<0||from===target)return false;
 let to=target+(after?1:0);if(from<to)to--;if(from===to)return false;
 items.splice(to,0,items.splice(from,1)[0]);return true;
}
export function moveLine(project,sourceId,targetSceneId,targetLineId=null,after=false){
 const source=project.scenes.find(s=>s.entries.some(l=>l.id===sourceId)),target=project.scenes.find(s=>s.id===targetSceneId);
 if(!source||!target||sourceId===targetLineId)return false;
 const from=source.entries.findIndex(l=>l.id===sourceId);
 let to=targetLineId===null?target.entries.length:target.entries.findIndex(l=>l.id===targetLineId);
 if(to<0)return false;if(targetLineId!==null&&after)to++;
 if(source===target){if(from<to)to--;if(from===to)return false;}
 target.entries.splice(to,0,source.entries.splice(from,1)[0]);return true;
}
export function duplicateTitle(title,suffix=' · 副本'){
 return limitText(title,PROJECT_LIMITS.title-suffix.length)+suffix;
}
export function duplicateScene(project,sourceId,newId,suffix){
 const index=project.scenes.findIndex(s=>s.id===sourceId);if(index<0)return null;
 const copy=structuredClone(project.scenes[index]);copy.id=newId();copy.title=duplicateTitle(copy.title,suffix);
 for(const entry of copy.entries)entry.id=newId();project.scenes.splice(index+1,0,copy);return copy;
}
