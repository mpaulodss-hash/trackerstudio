import { escapeHtml } from '../ui/icons.js';
import {renderRoomKitPicker} from './room-kits.js';
import {PLANT_ARTS,safePlantArt} from './rose-layered-art.js';
import {forgetBookPlacement} from './book-placement.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function arrangeSceneBooks(scene) {
  const objects=scene.objects||{}; const books=Object.values(objects).filter(o=>o.type==='notebook'&&o.visible!==false);
  if(!books.length)return objects;
  const layered=scene.theme==='rose-layered',rose=scene.theme!=='classic', cols=Math.min(5,books.length), rows=Math.ceil(books.length/cols);
  const next={...objects};
  books.forEach((o,i)=>{const row=Math.floor(i/cols),col=i%cols,count=Math.min(cols,books.length-row*cols);
    const x=count===1?56:(layered?29:28)+col*((layered?48:58)/(count-1));
    const y=rose?(rows===1?78:70+16*row/Math.max(1,rows-1)):(rows===1?58:49+28*row/Math.max(1,rows-1));
    const scale=clamp(rows===1?(count===5?.9:1):.81-(rows-2)*.06,.65,1);
    next[o.id]={...forgetBookPlacement(o),x,y,scale,rotation:[-5,2,-2,5,1][col]};
  });return next;
}
export function nextNotebookPlacement(scene) {
  const occupied=Object.values(scene?.objects||{}).filter(o=>o.type==='notebook'&&o.visible!==false);
  const rose=scene?.theme!=='classic',layered=scene?.theme==='rose-layered';const slots=(rose?[78,68,88]:[58,43,74]).flatMap(y=>(layered?[27,39,51,63,75]:[28,42,56,70,84]).map(x=>({x,y})));
  const score=p=>occupied.length?Math.min(...occupied.map(o=>Math.hypot((p.x-o.x)/13,(p.y-o.y)/22))):10;
  const best=slots.reduce((a,b)=>score(b)>score(a)?b:a,slots[0]);return {...best,scale:occupied.length>=5?.72:.9,rotation:3,visible:true};
}
export function sceneBookDepth(object) { return `--scene-depth:${clamp(Number(object.y)||75,0,100)};z-index:${2+Math.round(clamp(Number(object.y)||75,0,100)/20)};`; }
const options={tone:{label:'Atmosfera',values:{natural:'Luz natural',sage:'Verde suave',evening:'Fim de tarde'}},wood:{label:'Madeira',values:{oak:'Carvalho',walnut:'Nogueira',light:'Madeira clara'}},wall:{label:'Parede',values:{warm:'Areia',white:'Branco quente',sage:'Verde sálvia'}},theme:{label:'Cenário',values:{'rose-layered':'Papelaria Rosé panorâmica (camadas)',rose:'Papelaria Rosé original (imagem)',classic:'Ilustração clássica editável'}}};
export function renderSceneTools(scene) {return `<div class="scene-workbench"><div class="scene-workbench-head"><strong>Ateliê do ambiente</strong><small>${scene.theme==='rose'?'Mova cadernos e adornos. Para editar a arquitetura, experimente o Rosé panorâmico.':'Mova arquitetura, livros e objetos em camadas independentes.'}</small></div><div class="scene-material-controls">${Object.entries(options).map(([key,{label,values}])=>`<label><span>${label}</span><select data-scene-option="${key}">${Object.entries(values).map(([value,name])=>`<option value="${value}" ${scene[key]===value?'selected':''}>${escapeHtml(name)}</option>`).join('')}</select></label>`).join('')}${scene.theme==='rose-layered'?`<label><span>Planta ou flores junto à janela</span><select data-scene-plant>${PLANT_ARTS.map(i=>`<option value="${i.art}" ${safePlantArt(scene.objects?.plant?.art)===i.art?'selected':''}>${escapeHtml(i.label)}</option>`).join('')}</select></label>`:''}</div>${scene.theme==='rose-layered'?renderRoomKitPicker(scene.kit):''}<button class="button button-soft button-small" data-action="arrange-scene-books">Organizar cadernos na mesa</button><small class="scene-layout-warning">Traz os cadernos visíveis de volta à mesa, soltos. Seus registros e capas não mudam.</small></div>`;}
export function sceneOptionPatch(key,value){return Object.hasOwn(options,key)&&Object.hasOwn(options[key].values,value)?{[key]:value}:null;}
