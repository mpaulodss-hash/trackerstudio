// Physical pixel aspect ratio expressed in normalized surface coordinates.
// A 2:1 image on a 0.7:1 paper must have a percent width/height of 2 / .7.
const finite=(v,f)=>v!==''&&v!=null&&Number.isFinite(Number(v))?Number(v):f;
export const imageRatio=value=>Math.max(.02,Math.min(50,finite(value,1)));
export const COVER_SURFACE_RATIO=(5/6)*(.797/.772);
export const JOURNAL_SURFACE_RATIO=.7;
export function fitImageBox(ratio,{surfaceRatio=1,maxW=55,maxH=55}={}){
  const relative=imageRatio(ratio)/Math.max(.02,finite(surfaceRatio,1));
  const w=Math.min(maxW,maxH*relative),h=w/relative;
  return {w,h};
}
export function resizeImageBox(box,patch,{surfaceRatio=1}={}){
  const ratio=imageRatio(box.imageRatio),relative=ratio/Math.max(.02,finite(surfaceRatio,1));
  if(!Number.isFinite(Number(box.imageRatio)))return {...box,...patch};
  const w=finite(patch.w,box.w),h=finite(patch.h,box.h);
  const useW=Object.hasOwn(patch,'w')&&(!Object.hasOwn(patch,'h')||Math.abs(w-box.w)/Math.max(.01,box.w)>=Math.abs(h-box.h)/Math.max(.01,box.h));
  const targetW=useW?w:h*relative;
  const maxW=Math.min(100,100*relative),minW=Math.min(maxW,Math.max(.01,Math.min(1,relative)));
  const nextW=Math.max(minW,Math.min(maxW,targetW)),nextH=nextW/relative;
  return {...box,...patch,w:nextW,h:nextH,x:Math.max(0,Math.min(100-nextW,finite(patch.x,box.x))),y:Math.max(0,Math.min(100-nextH,finite(patch.y,box.y)))};
}
