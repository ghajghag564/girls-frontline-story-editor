import {t} from './i18n.mjs';
import {token} from '/bootstrap.mjs';
import {ModelMeshRenderer} from '/core/model-renderer.mjs';
import {actorParameters,actorTransform} from '/core/actor-state.mjs';
async function api(route,body){const response=await fetch('/api'+route,{method:body?'POST':'GET',headers:{'x-gf2-token':token,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});const data=await response.json();if(!response.ok)throw new Error(data.error??t("人物计算失败"));return data;}

// In the reference the skin catches the blue light while dark costume detail
// stays dark. As the speaker dims, more of the background shows through.
function applyCommunication(image,{x,y,width,height},amount,time,brightness,outputHeight=image.height,yOffset=0){
 const {data,width:stride}=image;
 const activity=Math.max(0,Math.min(1,(brightness-.45)/.55));
 const redGain=.21+.15*activity,greenGain=.59+.13*activity;
 const alphaBase=.38+.21*activity,alphaLight=(.10+.09*activity)/(255*Math.max(.45,brightness));
 const colorRange=Math.max(.45,brightness);
 const radians=2*Math.PI;
 for(let row=y;row<y+height;row++){
  const position=(row+yOffset+.5)*720/outputHeight-time*22;
  const line=(.5+.5*Math.cos(radians*position/8.4))**5;
  const band=.5+.5*Math.cos(radians*(position/124-time*.37));
  const transmission=.94+.06*band-(.19-.08*activity)*line;
  const lineLight=.96+.04*band+(.11+.14*(1-activity)*band)*line;
  const end=(row*stride+x+width)*4;
  for(let i=(row*stride+x)*4;i<end;i+=4){
   if(!data[i+3])continue;
   const r=data[i],g=data[i+1],b=data[i+2];
   const light=.2126*r+.7152*g+.0722*b;
   // Saturated yellow-green detail (for example an iris) stays visible in the projection.
   const yellowGreen=Math.max(0,Math.min(1,(g-b-36*colorRange)/(82*colorRange)));
   const remoteR=light*(redGain+.14*yellowGreen)+.28*(r-light);
   const green=light*greenGain+.58*(g-light);
   const remoteG=(green+(g-green)*.72*yellowGreen)*lineLight;
   const remoteB=(light*.96+(.24+.62*yellowGreen)*(b-light)+4*activity)*lineLight;
   const remoteAlpha=(alphaBase+light*alphaLight)*transmission;
   data[i]=r+(remoteR-r)*amount;
   data[i+1]=g+(remoteG-g)*amount;
   data[i+2]=b+(remoteB-b)*amount;
   data[i+3]*=1+(remoteAlpha-1)*amount;
  }
 }
}

function staticPortrait(ctx,image,actor,box,brightness,opacity=1){
 const {x,y,left,top,width,height}=box;
 ctx.save();
 try{
  ctx.globalAlpha=opacity;
  ctx.filter='brightness('+brightness+')';
  ctx.translate(x,y);
  ctx.scale(actor.flip?-1:1,1);
  ctx.drawImage(image,left,top,width,height);
 }finally{ctx.restore();}
}

export class ActorRenderer {
 constructor(catalog){this.definitions=new Map(catalog.characters.map(x=>[x.id,x]));this.canvas=document.createElement('canvas');this.snapshots=new Map();this.staticImages=new Map();this.draw=this.draw.bind(this);this.draw.prepareFrame=this.prepareFrame.bind(this);this.draw.dispose=()=>this.dispose();}
 async prepareFrame(state,canvas){
  this.snapshots.clear();if(!state?.actors.length)return;
  if(state.actors.some(a=>this.definitions.get(a.assetId)?.source!=='custom'))this.mesh??=new ModelMeshRenderer(this.canvas);
  if(this.canvas.width!==canvas.width)this.canvas.width=canvas.width;if(this.canvas.height!==canvas.height)this.canvas.height=canvas.height;
  const activeAssets=new Set(state.actors.map(a=>a.assetId));for(const id of this.mesh?.models.keys()??[])if(!activeAssets.has(id))this.mesh.release(id);
  for(const id of this.staticImages.keys())if(!activeAssets.has(id))this.staticImages.delete(id);
  const instances=[];
  for(const actor of state.actors){const definition=this.definitions.get(actor.assetId);if(!definition)throw new Error(t("缺少人物素材：{0}",actor.assetId));
   if(definition.source==='custom'){if(!this.staticImages.has(actor.assetId)){const image=new Image();image.src=definition.imageUrl;await image.decode();this.staticImages.set(actor.assetId,image);}continue;}
   if(!this.mesh.models.has(actor.assetId)){
    const description=await api('/models/'+encodeURIComponent(actor.assetId)),textures=[];
    for(const texture of definition.textures){const image=new Image();image.src='/assets/character/'+encodeURIComponent(actor.assetId)+'/texture-'+texture.index;await image.decode();textures.push([texture.index,image]);}
    await this.mesh.prepare(actor.assetId,description,textures);
   }
   instances.push({instanceId:actor.instanceId,assetId:actor.assetId,parameters:actorParameters(actor,definition,state)});
  }
  for(let offset=0;offset<instances.length;offset+=10)for(const snapshot of await api('/models/evaluate',{instances:instances.slice(offset,offset+10)}))this.snapshots.set(snapshot.instanceId,snapshot);
 }
 draw(ctx,actor,{w,h,brightness=1,time=0}){
  const definition=this.definitions.get(actor.assetId);
  const communication=actor.communicationAmount??Number(actor.communication===true);
  const opacity=actor.opacity??1;
  if(definition?.source==='custom'){
   const image=this.staticImages.get(actor.assetId);
   if(!image)throw new Error(t("自定义立绘尚未加载"));
   const [l,t,r,b]=definition.framing.bounds;
   const height=h*(actor.scale??1)/(b-t),width=height*image.width/image.height;
   const box={x:(actor.x??.5)*w,y:(actor.y??1)*h,left:-(l+r)/2*width,top:-b*height,width,height};
   if(communication)this.drawCommunicationPortrait(ctx,image,actor,box,{w,h,brightness,time,communication,opacity});
   else staticPortrait(ctx,image,actor,box,brightness,opacity);
   return;
  }
  const snapshot=this.snapshots.get(actor.instanceId);if(!snapshot)throw new Error(t("人物帧缺失"));
  const model=this.mesh.models.get(actor.assetId);
  const transform=actorTransform(actor,definition,model.description.canvas,w,h);
  this.mesh.render(actor.assetId,snapshot,{brightness,transform});
  // Explicit CPU transfer avoids changing Canvas2D's background resampling backend
  // after its first GPU-canvas draw. Preview and export must use identical pixels.
  const width=this.canvas.width,height=this.canvas.height,size=width*height*4;
  if(this.image?.width!==width||this.image?.height!==height){this.pixels=new Uint8Array(size);this.image=new ImageData(width,height);this.surface=document.createElement('canvas');this.surface.width=width;this.surface.height=height;this.surfaceContext=this.surface.getContext('2d',{willReadFrequently:true});}
  // A model only covers its own screen rectangle, so only that rectangle is read back
  // and un-premultiplied. Pixels outside it are cleared instead of computed, which gives
  // exactly the same image as converting the whole canvas.
  const box=this.screenBox(snapshot,transform,width,height)??{x:0,y:0,width,height};
  const bx=box.x,by=box.y,bw=box.width,bh=box.height,source=this.pixels,target=this.image.data;
  if(bx||by||bw!==width||bh!==height)target.fill(0);
  const gl=this.mesh.gl;gl.readPixels(bx,height-by-bh,bw,bh,gl.RGBA,gl.UNSIGNED_BYTE,source);
  for(let row=0;row<bh;row++){
   const sourceRow=row*bw*4,targetRow=((by+bh-1-row)*width+bx)*4;
   for(let column=0;column<bw;column++){
    const sourcePixel=sourceRow+column*4,targetPixel=targetRow+column*4,alpha=source[sourcePixel+3];
    target[targetPixel+3]=alpha;
    if(!alpha){target[targetPixel]=0;target[targetPixel+1]=0;target[targetPixel+2]=0;continue;}
    if(alpha===255){target[targetPixel]=source[sourcePixel];target[targetPixel+1]=source[sourcePixel+1];target[targetPixel+2]=source[sourcePixel+2];continue;}
    target[targetPixel]=Math.round(source[sourcePixel]*255/alpha);
    target[targetPixel+1]=Math.round(source[sourcePixel+1]*255/alpha);
    target[targetPixel+2]=Math.round(source[sourcePixel+2]*255/alpha);
   }
  }
  if(communication)applyCommunication(this.image,box,communication,time,brightness);
  this.surfaceContext.putImageData(this.image,0,0);
  ctx.save();try{ctx.globalAlpha=opacity;ctx.drawImage(this.surface,0,0,w,h);}finally{ctx.restore();}
 }
 drawCommunicationPortrait(ctx,image,actor,box,{w,h,brightness,time,communication,opacity}){
  const canvas=this.communicationCanvas??=document.createElement('canvas');
  const sx=ctx.canvas.width/w,sy=ctx.canvas.height/h;
  const left=actor.flip?-box.left-box.width:box.left;
  const {a,d,e,f}=ctx.getTransform();
  // The stage transform may expose pixels outside the unshaken viewport.
  const x=Math.floor(Math.max(box.x+left,-e/a)*sx);
  const y=Math.floor(Math.max(box.y+box.top,-f/d)*sy);
  const width=Math.ceil(Math.min(box.x+left+box.width,(ctx.canvas.width-e)/a)*sx)-x;
  const height=Math.ceil(Math.min(box.y+box.top+box.height,(ctx.canvas.height-f)/d)*sy)-y;
  if(width<=0||height<=0)return;
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const surface=canvas.getContext('2d',{willReadFrequently:true});
  surface.resetTransform();
  surface.clearRect(0,0,width,height);
  surface.setTransform(sx,0,0,sy,-x,-y);
  staticPortrait(surface,image,actor,box,brightness);
  const frame=surface.getImageData(0,0,width,height);
  applyCommunication(frame,{x:0,y:0,width,height},communication,time,brightness,ctx.canvas.height,y);
  surface.putImageData(frame,0,0);
  ctx.save();
  try{
   ctx.globalAlpha=opacity;
   ctx.drawImage(canvas,x/sx,y/sy,width/sx,height/sy);
  }finally{ctx.restore();}
 }
 /** Screen-space rectangle covered by the drawn geometry, or null when it cannot be bounded. */
 screenBox(snapshot,transform,width,height){
  const scale=transform?.scale,origin=transform?.origin;
  if(!scale||!origin)return null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const drawable of snapshot.drawables){
   const points=drawable.positions;
   if(!drawable.visible||!points?.length)continue;
   for(let index=0;index<points.length;index+=2){
    const x=points[index]*scale[0]+origin[0],y=points[index+1]*scale[1]+origin[1];
    if(!Number.isFinite(x)||!Number.isFinite(y))return null;
    if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
   }
  }
  if(!(maxX>=minX)||!(maxY>=minY))return null;
  // Rasterised coverage stays inside the geometry; two pixels absorb edge clamping.
  const padding=2;
  const x0=Math.max(0,Math.floor((minX+1)/2*width)-padding),x1=Math.min(width,Math.ceil((maxX+1)/2*width)+padding);
  const y0=Math.max(0,Math.floor((1-maxY)/2*height)-padding),y1=Math.min(height,Math.ceil((1-minY)/2*height)+padding);
  if(x1<=x0||y1<=y0)return null;
  return {x:x0,y:y0,width:x1-x0,height:y1-y0};
 }
 dispose(){this.mesh?.dispose();this.mesh=null;this.pixels=null;this.image=null;this.surface=null;this.surfaceContext=null;this.communicationCanvas=null;this.snapshots.clear();this.staticImages.clear();}
}
