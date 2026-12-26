const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const SHELF_ROWS={classic:[.335,.628,.923],arch:[.345,.61,.897],cottage:[.336,.595,.876]};
const shelfRows=shelf=>(SHELF_ROWS[shelf.variant]||SHELF_ROWS.classic).map(f=>shelf.y+(f-.5)*58*(Number(shelf.scale)||1));
const known=new Set(['desk','wall','shelf','mural','window','free']);
export function suggestedDecorPlacement(scene,meta={},art='',viewport={}){
  const surface=known.has(meta.anchor)?meta.anchor:'desk',cameraX=clamp(Number(scene?.camera?.x)||50,8,92);
  const objects=Object.values(scene?.objects||{}).filter(o=>o?.visible!==false&&o.type==='notebook');
  const props=(scene?.customObjects||[]).filter(o=>o?.visible!==false);
  const occupied=[...objects,...props].filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.y));
  if(meta.layer==='base'&&art==='atelier-linen-mat')return {x:cameraX,y:82,surface:'desk',scale:Number(meta.scale)||1};
  let candidates=[];
  if(surface==='shelf'){
    const shelf=scene?.objects?.shelf||{x:14,y:34,scale:1},s=Number(shelf.scale)||1;
    const trailing=meta.motion==='trailing'||String(art).includes('trailing')||String(art).includes('ivy');
    const rowsAbsolute=shelfRows(shelf);
    const worldWidth=Math.max(400,Number(viewport.width)||1500),worldHeight=Math.max(250,Number(viewport.height)||800);
    const width=Math.min(worldWidth*(Number(meta.width)||6.5)/100,Number(meta.maxPx)||100);
    const height=width/(Number(meta.ratio)||.82)*(Number(meta.scale)||1);
    const pivot=Number.isFinite(meta.pivot)?meta.pivot:(trailing?29:94);
    const contactOffset=(pivot/100-.5)*height/worldHeight*100;
    const rows=(trailing?rowsAbsolute.slice(0,2):rowsAbsolute).map(board=>board-shelf.y-contactOffset);
    candidates=rows.flatMap(y=>[-6,0,6].map(x=>({x:shelf.x+x*s,y:shelf.y+y})));
  }else if(surface==='wall'){
    candidates=[35,46,57,23,65,75,86].flatMap(x=>[35,45,11].map(y=>({x,y})));
    const fixtures=['shelf','wall','window','clock'].map(id=>scene?.objects?.[id]).filter(Boolean);
    candidates=candidates.filter(p=>!fixtures.some(f=>f.visible!==false&&Math.abs(p.x-f.x)<8*(f.scale||1)&&Math.abs(p.y-f.y)<12*(f.scale||1)));
  }else if(surface==='mural'||surface==='window'){
    const f=scene?.objects?.[surface==='mural'?'wall':'window']||{x:50,y:25};if(art==='atelier-sheer-curtain'){
      // Hang the drape on the side furthest from the clock and other wall furniture.
      const clock=scene?.objects?.clock,s=Number(f.scale)||1;const sign=clock&&clock.visible!==false&&clock.x<f.x?1:-1;
      const shift=7*s,x=f.x+sign*shift,other=f.x-sign*shift;
      candidates=[{x:x>4&&x<96?x:other,y:f.y}];
    }else candidates=[{x:f.x,y:f.y}];
  }else{
    candidates=[68,80,89].flatMap(y=>[-18,-12,-6,0,6,12,18].map(dx=>({x:clamp(cameraX+dx,6,94),y})));
  }
  if(!candidates.length)candidates=[{x:cameraX,y:surface==='wall'?44:76}];
  const score=p=>Math.min(20,...occupied.map(o=>Math.hypot((p.x-o.x)*1.25,p.y-o.y)))-Math.abs(p.x-cameraX)*.025;
  const chosen=candidates.reduce((a,b)=>score(b)>score(a)?b:a,candidates[0]);
  return {x:clamp(chosen.x,3,97),y:clamp(chosen.y,4,96),surface,scale:Number.isFinite(meta.scale)?meta.scale:1};
}

// An explicit editing command: support an item on the nearest board without
// relocating any other item or forcing all decorations to snap.
export function shelfContactPlacement(scene,object,dimensions={},meta={}){
 const shelf=scene?.objects?.shelf;if(!shelf||shelf.visible===false||!object)return null;
 const worldHeight=Number(dimensions.worldHeight),worldWidth=Number(dimensions.worldWidth),w=Number(dimensions.width),h=Number(dimensions.height);
 if(!(worldHeight>0&&worldWidth>0&&w>0&&h>0))return null;
 const scale=Number(object.scale)||1,s=Number(shelf.scale)||1,r=(Number(object.rotation)||0)*Math.PI/180;
 const pivot=Number.isFinite(meta.pivot)?meta.pivot:94;
 const contactOffset=((pivot/100-.5)*h*Math.cos(r)+(pivot>=70?Math.abs(w*Math.sin(r))/2:0))*scale/worldHeight*100;
 const candidates=shelfRows(shelf).slice(0,meta.motion==='trailing'?2:3);
 const feet=object.y+contactOffset,board=candidates.reduce((a,b)=>Math.abs(b-feet)<Math.abs(a-feet)?b:a,candidates[0]);
 const halfWidth=Math.min(8*s,(Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)))*scale/worldWidth*50);
 return {surface:'shelf',x:clamp(object.x,Math.max(0,shelf.x-9*s+halfWidth),Math.min(100,shelf.x+9*s-halfWidth)),y:clamp(board-contactOffset,0,100)};
}
