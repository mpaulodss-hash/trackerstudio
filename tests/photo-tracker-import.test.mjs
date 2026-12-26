import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAnnualGrid, normalizePhotoGeometry, buildPhotoTrackerPayload, renderPhotoImport, suggestPhotoLegend, photoRectsOverlap } from '../src/features/photo-tracker-import.js';

function photoGrid(cols,rows,x=58,y=120,stepX=25,stepY=24,thickness=1){
  const width=700,height=1000;
  const data=new Uint8ClampedArray(width*height*4).fill(255);
  const ink=(x,y)=>{for(let i=0;i<3;i++)data[(y*width+x)*4+i]=28;};
  for(let c=0;c<=cols;c++)for(let r=y;r<=y+rows*stepY;r++)for(let t=0;t<thickness;t++)ink(x+c*stepX+t,r);
  for(let r=0;r<=rows;r++)for(let c=x;c<=x+cols*stepX;c++)for(let t=0;t<thickness;t++)ink(c,y+r*stepY+t);
  return {width,height,data};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.4,a+' not near '+b);

test('detects an upright 13x32 annual table with headers on a normalized full sheet',()=>{
  const candidate=detectAnnualGrid(photoGrid(13,32));
  assert.ok(candidate);
  assert.equal(candidate.columns,13);assert.equal(candidate.rows,32);
  near(candidate.geometry.x,58*100/700);
  near(candidate.geometry.y,12);
  near(candidate.geometry.w,13*25*100/700);
  near(candidate.geometry.h,32*24*100/1000);
});
test('extends a 12x31 grid of day cells to leave space for the app headers',()=>{
  const candidate=detectAnnualGrid(photoGrid(12,31,58,120,25,24,2));
  assert.ok(candidate);
  assert.equal(candidate.columns,12);assert.equal(candidate.rows,31);
  near(candidate.geometry.x,33*100/700);
  near(candidate.geometry.y,9.6);
  near(candidate.geometry.w,13*25*100/700);
  near(candidate.geometry.h,32*24*100/1000);
});
test('blank or ruled-only paper and invalid raster produce no confident suggestion',()=>{
  const blank={width:200,height:300,data:new Uint8ClampedArray(200*300*4).fill(255)};
  assert.equal(detectAnnualGrid(blank),null);
  for(let y=20;y<280;y+=8)for(let x=10;x<190;x++)for(let c=0;c<3;c++)blank.data[(y*200+x)*4+c]=40;
  assert.equal(detectAnnualGrid(blank),null);
  assert.equal(detectAnnualGrid(null),null);
});
test('manual geometry is bounded exactly by the real journal editor',()=>{
  const grid=normalizePhotoGeometry('grid',{x:100,y:100,w:40,h:55});
  assert.deepEqual(grid,{x:60,y:45,w:40,h:55});
  assert.throws(()=>normalizePhotoGeometry('unknown',{}),/desconhecido/);
});
test('payload recreates editable layout, explicit legends and reference without day records',()=>{
  const src='data:image/png;base64,AAAA';
  const input={title:'Meu tracker físico',year:2027,src,keepReference:true,opacity:.35,allowMultiple:false,
    geometry:{grid:{x:15,y:20,w:45,h:67},title:{x:8,y:2,w:84,h:9},legend:{x:65,y:20,w:32,h:28}},
    legends:[{label:'Sol',color:'#e0ba85',emoji:'☀',display:'both'},{label:'Lua',color:'#a7adcc',emoji:'☾',display:'emoji'}]};
  const payload=buildPhotoTrackerPayload(input);
  assert.equal(payload.title,input.title);
  assert.equal(payload.tracker.year,2027);
  assert.equal(payload.tracker.allowMultiple,false);
  assert.deepEqual(payload.tracker.legends.map(l=>l.label),['Sol','Lua']);
  assert.equal(payload.tracker.legends[1].display,'emoji');
  assert.equal(payload.layout.backdrop.src,src);
  assert.equal(payload.layout.backdrop.fit,'stretch');
  assert.equal(payload.layout.backdrop.opacity,.35);
  assert.deepEqual(payload.layout.objects.map(o=>o.kind),['title','grid','legend']);
  assert.equal(payload.layout.objects[1].x,15);
  assert.equal(payload.layout.objects[1].h,67);
  assert.equal('trackerEntries' in payload,false);
  assert.equal(buildPhotoTrackerPayload({...input,keepReference:false}).layout.backdrop,null);
});
test('validation refuses missing explicit title/legend and unsafe reference',()=>{
  assert.throws(()=>buildPhotoTrackerPayload({title:'',year:2027,legends:[]}),/título/);
  assert.throws(()=>buildPhotoTrackerPayload({title:'A',year:1899,legends:[]}),/ano/);
  assert.throws(()=>buildPhotoTrackerPayload({title:'A',year:2027,legends:[{label:'  '}]}),/legenda/);
  assert.throws(()=>buildPhotoTrackerPayload({title:'A',year:2027,legends:[{label:'B'}],keepReference:true,src:'https://elsewhere.example/photo'}),/referência/);
});
test('rendered import dialog escapes user text and clearly requires explicit confirmation',()=>{
  const html=renderPhotoImport({id:'n',title:'<Nome>'},{});
  assert.match(html,/&lt;Nome&gt;/);
  assert.match(html,/data-photo-file/);
  assert.match(html,/data-photo-submit disabled/);
  assert.match(html,/dias vazios/);
  assert.match(html,/nenhuma imagem é enviada/);
  assert.doesNotMatch(html,/<Nome>/);
});


test('wide photograph grid relocates suggested legend into a free margin without moving the grid',()=>{
 const geometry={grid:{x:6,y:14,w:80,h:74},title:{x:6,y:2,w:88,h:8},legend:{x:59,y:16,w:35,h:44}};
 const before=JSON.stringify(geometry.grid),next=suggestPhotoLegend(geometry,1);
 assert.ok(next);assert.ok(next.y>=88);assert.equal(photoRectsOverlap(geometry.grid,next),false);
 assert.equal(photoRectsOverlap(geometry.title,next),false);assert.equal(JSON.stringify(geometry.grid),before);
 assert.equal(suggestPhotoLegend(geometry,8),null,'do not pretend eight categories fit in a narrow margin');
 const realCanvas={...geometry,grid:{x:6,y:14.2,w:80.4,h:74.6}};
 const fitted=suggestPhotoLegend(realCanvas,1);assert.ok(fitted);assert.ok(fitted.y>=88.8);assert.ok(fitted.y+fitted.h<=99.1);
});
test('photo import starts with clean paper and an explicit option to keep the reference',()=>{
 const html=renderPhotoImport({id:'b',title:'Teste'},{});
 assert.match(html,/data-photo-field="keepReference">/);
 assert.match(html,/Organizar folha/);
 assert.match(html,/linhas duplicadas/);
});
