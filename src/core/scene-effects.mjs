export const dataFlowDuration=Object.freeze({min:.1,max:30,default:2.5});

export function validateDataFlow(effect){
 const duration=effect?.duration;
 if(!Number.isFinite(duration)||duration<dataFlowDuration.min||duration>dataFlowDuration.max){
  throw new Error('数据流时长须在 0.1 至 30 秒之间');
 }
}

export function dataFlowAt(entry,time){
 const duration=Math.min(entry.line.effects?.dataFlow?.duration??0,entry.end-entry.start);
 const elapsed=time-entry.start;
 if(elapsed<=0||elapsed>=duration)return null;
 const fade=Math.min(.24,duration/3);
 let seed=2166136261;
 for(const character of entry.line.id)seed=Math.imul(seed^character.charCodeAt(0),16777619)>>>0;
 return {elapsed,opacity:Math.min(1,elapsed/fade,(duration-elapsed)/fade),seed};
}

export function drawDataFlow(ctx,w,h,{elapsed,opacity,seed}){
 const columns=10,columnWidth=w/columns,rowHeight=24,rowCount=9;
 ctx.save();
 try{
  ctx.font='500 13px monospace';
  ctx.textAlign='left';
  ctx.textBaseline='top';
  ctx.globalAlpha=.09*opacity;
  ctx.fillStyle='#047ba7';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#9debff';
  for(let column=0;column<columns;column++){
   const key=(seed+Math.imul(column+1,2654435761))>>>0;
   const x=column*columnWidth+8+key%28;
   const speed=62+key%69;
   const distance=(key%h)+elapsed*speed;
   const tile=Math.floor(distance/rowHeight);
   const head=distance%h;
   const strength=column===4||column===5?.42:1;
   for(let row=0;row<rowCount;row++){
    const y=(head+(rowCount*rowHeight<h?h:2*h)-row*rowHeight)%h;
    const frame=(key^Math.imul(tile-row,1597334677))>>>0;
    const packet=frame.toString(16).toUpperCase().padStart(8,'0');
    ctx.globalAlpha=opacity*strength*(.62-row*.052);
    ctx.fillText(packet.slice(0,4)+' '+packet.slice(4),x,y);
    if(row===0)ctx.fillRect(x,y-4,22+key%25,1);
   }
  }
 }finally{ctx.restore();}
}
