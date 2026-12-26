import {escapeHtml as esc,icon} from '../ui/icons.js';
import {renderBoard,renderReminders,renderBirthdays,renderWallBoard,reminderSummary,upcomingBirthdays} from './life-board.js';
import {renderFinance} from './life-finance.js';
import {renderReading,renderGoals,renderShelfBooks} from './life-personal.js';
import {renderCycle,renderCycleDesk} from './life-cycle.js';
import {renderAssets} from './life-assets.js';
import {renderDrawing} from './life-drawing.js';
import {renderWeather,renderWindowWeather} from './life-weather.js';
export {renderWallBoard,renderShelfBooks,renderWindowWeather};
export const LIFE_TABS=Object.freeze({
 overview:{title:'Meu espaço',label:'Visão geral',icon:'home',desc:'Um lugar para tudo que você quer guardar.'},
 board:{title:'Mural magnético',label:'Mural',icon:'image',desc:'Vision board, fotografias e pequenas notas.'},
 reminders:{title:'Lembretes',label:'Lembretes',icon:'checkCircle',desc:'O que você quer lembrar, no seu ritmo.'},
 birthdays:{title:'Aniversários',label:'Aniversários',icon:'heart',desc:'Pessoas e datas que merecem carinho.'},
 finance:{title:'Caderno financeiro',label:'Finanças',icon:'wallet',desc:'Organize contas fixas, vencimentos e métodos de pagamento.'},
 reading:{title:'Minha biblioteca',label:'Leituras',icon:'books',desc:'Histórias e livros para sua estante.'},
 drawing:{title:'Ateliê de desenho',label:'Desenho',icon:'edit',desc:'Uma folha transparente para criar seus próprios adesivos.'},
 assets:{title:'Biblioteca de elementos',label:'Elementos',icon:'sparkle',desc:'Imagens e adesivos reutilizáveis em seus cadernos.'},
 goals:{title:'Minhas intenções',label:'Metas',icon:'target',desc:'Pequenos passos, definidos por você.'},
 weather:{title:'Pela janela',label:'Clima',icon:'cloudSun',desc:'Veja o tempo e escolha sua paisagem.'},
 cycle:{title:'Meu ciclo',label:'Ciclo (opcional)',icon:'leaf',desc:'Acompanhamento privado e estimativas opcionais.'},
});
export function lifeTab(value){return Object.hasOwn(LIFE_TABS,value)?value:'overview';}
export function lifeLink(tab,{className='life-link',caption}={}){const item=LIFE_TABS[lifeTab(tab)];return '<button class="'+className+'" data-action="open-life" data-life-tab="'+tab+'">'+icon(item.icon,17)+'<span>'+esc(caption||item.label)+'</span></button>';}
function boardTodaySummary(section={}){return {openReminders:reminderSummary(section?.reminders).pending,todayBirthdays:upcomingBirthdays(section?.birthdays).filter(b=>b.today).length};}
export function renderLifeHub(state, view={}) {
 const tab=lifeTab(view.lifeTab),life=state.life||{},meta=LIFE_TABS[tab],routes={board:()=>renderBoard(life.board,{...view,state}),reminders:()=>renderReminders(life.board,{...view,state}),birthdays:()=>renderBirthdays(life.board,{...view,state}),finance:()=>renderFinance(life.finance,{...view,state}),reading:()=>renderReading(life.reading,{...view,state}),assets:()=>renderAssets(life.assets,{...view,state}),drawing:()=>renderDrawing(view),goals:()=>renderGoals(life.goals,{...view,state}),weather:()=>renderWeather(life.weather,{...view,state}),cycle:()=>renderCycle(life.cycle,{...view,state})};
 const financeBook=state.notebooks?.find(b=>b.pages.some(p=>p.type==='finance'));
 return '<section class="life-hub"><header class="life-heading"><div><button class="back-link" data-action="navigate" data-route="desk">'+icon('back',15)+' Voltar à mesa</button><span class="eyebrow">UM LUGAR SÓ SEU</span><h1>'+esc(meta.title)+'<em>.</em></h1><p>'+esc(meta.desc)+'</p></div>'+(tab==='finance'&&financeBook?'<button class="button button-soft" data-action="open-notebook" data-id="'+esc(financeBook.id)+'">'+icon('book',18)+' Abrir caderno</button>':'')+(tab==='assets'?'<button class="button button-soft" data-action="open-life" data-life-tab="drawing">'+icon('edit',15)+' Criar desenho</button>':'')+(['reminders','birthdays'].includes(tab)?'<div class="calendar-export-control"><button type="button" data-action="export-life-calendar" data-calendar-kind="'+tab+'" class="button button-soft">'+icon('calendar',16)+' Exportar agenda (.ics)</button><small>Arquivo local com títulos e datas às 9h. Importe em um calendário privado e confira seus avisos.</small></div>':'')+'</header><nav class="life-tabs" aria-label="Seu espaço pessoal">'+Object.entries(LIFE_TABS).map(([key,item])=>'<button data-action="open-life" data-life-tab="'+key+'" aria-current="'+(tab===key?'page':'false')+'">'+icon(item.icon,16)+'<span>'+item.label+'</span></button>').join('')+'</nav><div class="life-content">'+(tab==='overview'?renderOverview(state):routes[tab]())+'</div></section>';
}
function renderOverview(state){
 const summary=boardTodaySummary(state.life?.board);
 const desc={board:'Monte um cantinho de inspirações e memórias visuais.',reminders:summary?.openReminders?summary.openReminders+' lembrete(s) em aberto.':'Nenhum lembrete em aberto.',birthdays:summary?.todayBirthdays?summary.todayBirthdays+' aniversário(s) hoje.':'Nenhum aniversário hoje cadastrado.',finance:'Contas e pagamentos, com clareza.',reading:'Livros da sua estante e progresso de leitura.',assets:'Seus próprios desenhos e adesivos para qualquer caderno.',drawing:'Pinte, rabisque e crie elementos feitos por você.',goals:'Escolha pequenos passos possíveis.',weather:'Acompanhe a luz do dia e a previsão.',cycle:'Recurso opcional, desativado por padrão.'};
 return '<section class="life-overview-grid">'+Object.keys(desc).map((key,i)=>'<button class="life-overview-card tone-'+i%4+'" data-action="open-life" data-life-tab="'+key+'"><span class="life-card-icon">'+icon(LIFE_TABS[key].icon,23)+'</span><strong>'+LIFE_TABS[key].title+'</strong><small>'+esc(desc[key])+'</small><i>↗</i></button>').join('')+'</section><p class="life-privacy-note">'+icon('heart',15)+' Seus registros recebem atenção, não julgamento. Tudo o que você cria pode ser editado no seu ritmo.</p>';
}
export function renderLivingHome(state){
 const life=state.life||{},summary=boardTodaySummary(life.board);
 const alerts=renderCycleDesk(life.cycle,state); // This renderer returns nothing until opt-in + explicit desk visibility.
 const birthday=summary?.todayBirthdays??0,reminders=summary?.openReminders??0;
 return '<section class="living-home-extras"><article class="life-home-card"><span class="eyebrow">PEQUENOS REGISTROS</span><h2>Seu dia, até aqui</h2><div class="life-home-actions">'+lifeLink('board',{caption:'Seu mural'})+lifeLink('finance',{caption:'Caderno financeiro'})+lifeLink('reading',{caption:'Minha biblioteca'})+lifeLink('goals',{caption:'Minhas intenções'})+'</div>'+ (alerts||'') +'</article><article class="life-home-card"><span class="eyebrow">NA SUA AGENDA</span><h2>Próximos momentos</h2><button class="life-home-note" data-action="open-life" data-life-tab="reminders"><span>✓</span><div><strong>Lembretes</strong><small>'+(reminders?reminders+' em aberto':'Nada pendente por aqui')+'</small></div><i>↗</i></button><button class="life-home-note birthday" data-action="open-life" data-life-tab="birthdays"><span>🎂</span><div><strong>Aniversários</strong><small>'+(birthday?birthday+' aniversariante(s) hoje':'Nenhum aniversariante hoje cadastrado')+'</small></div><i>↗</i></button></article></section>';
}
