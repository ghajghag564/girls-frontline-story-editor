import {catalogSpeakerKey as nameKey,catalogSpeakerName} from './catalog-labels.mjs';

/** An explicit array, including [], takes precedence over a legacy single speaker. */
export const speakerIds=line=>Array.isArray(line?.speakerInstanceIds)?line.speakerInstanceIds:line?.speakerInstanceId?[line.speakerInstanceId]:[];
export const isSpeakingActor=(line,id)=>speakerIds(line).includes(id);

// Project defaults follow the role across outfits. Imported portraits with the
// same filename or label still have separate identities.
export function projectSpeakerName(project,def,language){
 return project.speakerNames?.[nameKey(def)]??catalogSpeakerName(def,language);
}

export function editSpeakerName(line,value){
 line.speaker=value;
 line.speakerManual=true;
}

function singleAssetId(entry){
 if(entry?.line.kind!=='dialogue')return;
 const ids=speakerIds(entry.line);
 if(ids.length!==1)return;
 return entry.stage.actors.find(a=>a.instanceId===ids[0])?.assetId;
}

// Correct a known old outfit label when continuing a dialogue, without
// editing the original line or translating the author's existing dialogue.
export function nextSpeakerName(project,entry,characters,language='zh-CN'){
 const line=entry?.line,name=line?.speaker??'';
 if(!name||line.speakerManual)return name;
 const id=singleAssetId(entry);
 if(!id)return name;
 const def=characters.find(item=>item.id===id);
 if(!def||def.source==='custom'||name===project.speakerNames?.[nameKey(def)])return name;
 // A raw caption may be identical in two languages. Prefer the current interface in that case.
 if(name===def.displayNames?.[language]?.name)return projectSpeakerName(project,def,language);
 if(name===def.name||name===def.legacySpeakerName)return projectSpeakerName(project,def,'zh-CN');
 for(const lang of ['zh-TW','en','ja']){
  if(name===def.displayNames?.[lang]?.name)return projectSpeakerName(project,def,lang);
 }
 return name;
}

// Use the compiled stage: most lines inherit their cast from an earlier cue.
// Never guess a role from caption text or strip arbitrary parenthesized names.
export function speakerNamePlan(project,entries,selected,characters,language){
 const byId=new Map(characters.map(def=>[def.id,def]));
 const single=entry=>byId.get(singleAssetId(entry));
 const def=single(selected);
 if(!def)return null;
 const key=nameKey(def),original=catalogSpeakerName(def,language);
 const cache=new Map();
 const automatic=(line,item)=>{
  if(!line.speaker||line.speakerManual)return false;
  if(cache.has(item))return cache.get(item).has(line.speaker);
  const defaults=new Set([project.speakerNames?.[key],item.name]);
  if(item.legacySpeakerName)defaults.add(item.legacySpeakerName);
  for(const lang of ['zh-CN','zh-TW','en','ja']){
   defaults.add(catalogSpeakerName(item,lang));
   const label=item.displayNames?.[lang]?.name;
   if(label)defaults.add(label);
  }
  cache.set(item,defaults);
  return defaults.has(line.speaker);
 };
 const current=selected.line;
 const suggested=automatic(current,def)?projectSpeakerName(project,def,language):current.speaker?.trim()||original;
 const ids=new Set([current.id]);
 for(const e of entries){
  const actor=single(e);
  if(actor&&nameKey(actor)===key&&automatic(e.line,actor))ids.add(e.line.id);
 }
 return {original,suggested,count:ids.size,apply(draft,value){
  const name=value.trim()||original;
  if(name.length>200||draft.line.id!==current.id)return false;
  const names={...draft.project.speakerNames};
  if(name===original)delete names[key];else names[key]=name;
  if(Object.keys(names).length)draft.project.speakerNames=names;
  else delete draft.project.speakerNames;
  for(const scene of draft.project.scenes){
   scene.entries=scene.entries.map(line=>{
    if(!ids.has(line.id)||line.speaker===name&&!line.speakerManual)return line;
    const copy={...line,speaker:name};
    delete copy.speakerManual;
    return copy;
   });
  }
 }};
}

// An older editor copied resource keys into the editable speaker caption.
// Only replace an exact generated caption for the speakers actually on stage.
export function localizeLegacySpeakers(project,characters){
 const byAsset=new Map([...characters,...(project.customImages??[])].map(item=>[item.id,item]));
 let actors=[],changed=false;
 const caption=names=>[...new Set(names)].join('、').slice(0,200);
 const scenes=project.scenes.map(scene=>{
  let sceneChanged=false;
  const entries=scene.entries.map(line=>{
   if(line.stage?.actors)actors=line.stage.actors;
   if(line.kind!=='dialogue'||!line.speaker||line.speakerManual)return line;
   const definitions=speakerIds(line).map(id=>byAsset.get(actors.find(actor=>actor.instanceId===id)?.assetId));
   if(!definitions.some(d=>d?.legacySpeakerName)||definitions.some(d=>!d))return line;
   const oldCaption=caption(definitions.map(d=>d.legacySpeakerName??d.name));
   if(line.speaker!==oldCaption)return line;
   changed=sceneChanged=true;
   return {...line,speaker:caption(definitions.map(d=>catalogSpeakerName(d,'zh-CN')))};
  });
  return sceneChanged?{...scene,entries}:scene;
 });
 return changed?{...project,scenes}:project;
}

export const characterDisplayRecord = character => character;
