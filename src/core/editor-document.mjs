import {compileProject} from './timeline.mjs';

// The editor takes ownership of each published version. Freeze nested data
// once, including actor placements. Shared lines cannot be accidentally
// changed through a stale UI callback or an older undo snapshot.
function immutable(value){
 if(!value||typeof value!=='object'||Object.isFrozen(value))return value;
 Object.freeze(value);
 for(const child of Object.values(value))immutable(child);
 return value;
}

function draftFor(project,{sceneId,lineId}){
 // A reorder may change two lists. Their entries are shared. Only the current
 // line is editable, and metadata such as subtitle settings is replaced whole.
 const scenes=project.scenes.map(scene=>({...scene,entries:scene.entries.slice()}));
 const scene=scenes.find(item=>item.id===sceneId);
 const index=scene?.entries.findIndex(item=>item.id===lineId)??-1;
 const line=index<0?undefined:structuredClone(scene.entries[index]);
 if(line)scene.entries[index]=line;
 return {project:{...project,scenes},scene,line,selection:{sceneId,lineId}};
}

export class EditorDocument {
 #past=[];
 #future=[];
 #last=null;
 #textCache=new WeakMap();

 constructor(project,{previous}={}){
  this.replace(project);
  if(previous)this.#past.push({project:immutable(previous)});
 }
 get canUndo(){return this.#past.length>0;}
 get canRedo(){return this.#future.length>0;}

 // Compile before publishing. A rejected edit must leave both stacks, the
 // timeline and the snapshot used for autosave in the same valid state.
 replace(project){
  const compiled=compileProject(immutable(project),{textCache:this.#textCache});
  this.project=project;
  this.compiled=compiled;
  this.#last=null;
 }

 edit(selection,change,{key='',now=performance.now()}={}){
  const draft=draftFor(this.project,selection);
  if(change(draft)===false)return null;
  const last=this.#last;
  const together=key&&last?.key===key&&now-last.now<=750&&
   last.lineId===selection.lineId&&last.sceneId===selection.sceneId;
  const previous=this.project;
  this.replace(draft.project);
  if(!together){
   this.#past.push({project:previous,selection:{...selection}});
   if(this.#past.length>100)this.#past.shift();
  }
  this.#last={key,now,...selection};
  this.#future.length=0;
  return draft.selection;
 }

 step(direction,selection,localize=project=>project){
  const [from,to]=direction==='undo'?[this.#past,this.#future]:[this.#future,this.#past];
  const target=from.at(-1);
  if(!target)return null;
  const previous=this.project;
  this.replace(localize(target.project));
  from.pop();
  to.push({project:previous,selection:{...selection}});
  return target.selection??selection;
 }
}
