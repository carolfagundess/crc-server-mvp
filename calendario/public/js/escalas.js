// Dados da escala vêm do servidor (escala.json). Formato interno igual ao original.
let sheet=[],saturdayOff=[],shortOff={},mobileOff={},holidays={},vacations=[],presets=[],tableTimes={};
const areas=['Fila','Fila / Projeto','Grid','DigiSac'];
const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const $=id=>document.getElementById('crc-'+id);
const d=n=>new Date(Date.UTC(2026,11,14+n));
const dateFmt=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'UTC'});
const fullFmt=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'});
const namesFmt=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'});
const firstUpper=s=>s.charAt(0).toUpperCase()+s.slice(1);
const holName=n=>n>=0?holidays[d(n).toISOString().slice(0,10)]||null:null;
const isHol=n=>!!holName(n);
const off=n=>n>=0&&n%7===5&&!isHol(n)?saturdayOff[Math.floor(n/7)%saturdayOff.length]:null;
function onVacation(n){const key=d(n).toISOString().slice(0,10);return vacations.filter(v=>v[1]<=key&&key<=v[2]);}
// Reforços vêm do servidor (públicos para leitura; gravação só na /admin com JWT).
const BASE=location.pathname.replace(/\/(admin|login)?\/?$/,'/');
const ADMIN=/\/admin\/?$/.test(location.pathname);
const TOKEN_KEY='crc-token';
let token=localStorage.getItem(TOKEN_KEY)||'';
let all=[], reinforcements={}, editing=null;
const nOf=iso=>Math.round((Date.parse(iso+'T00:00:00Z')-d(0))/86400000);
const isoOf=n=>d(n).toISOString().slice(0,10);
const extras=n=>(reinforcements[n]||[]).filter(a=>a.id!==editing);
async function api(method,path,data){
 const r=await fetch(BASE+'api/'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});
 if(r.status===401&&ADMIN){localStorage.removeItem(TOKEN_KEY);location.href=BASE+'login';throw new Error('login');}
 if(!r.ok){let m='Erro '+r.status;try{m=(await r.json()).error||m;}catch{}throw new Error(m);}
 return r.status===204?null:r.json();
}
async function loadEscala(){
 const e=await api('GET','escala');
 sheet=e.agentes.map(a=>[a.id,a.nome,a.dias,a.entrada,a.intervalo,a.saida,a.area]);
 saturdayOff=e.folgaSabado;holidays=e.feriados;vacations=e.ferias.map(v=>[v.agente,v.inicio,v.fim]);presets=e.horariosPredefinidos||[];
 shortOff={};mobileOff={};tableTimes={};
 for(const a of e.agentes){shortOff[a.id]=a.apelido||a.nome;mobileOff[a.id]=a.apelidoCurto||a.apelido||a.nome;if(a.tabela)tableTimes[a.id]=[a.tabela.entrada,a.tabela.intervalo,a.tabela.saida];}
 $('template').replaceChildren(new Option('Escolha um horário',''),...presets.map(h=>new Option(h.entrada+'–'+h.inicioIntervalo+' / '+h.fimIntervalo+'–'+h.saida+(h.rotulo?' · '+h.rotulo:''),[h.codigo||'',h.entrada,h.inicioIntervalo,h.fimIntervalo,h.saida].join('|'))));
}
async function loadReinforcements(){
 try{all=await api('GET','reforcos');}catch{all=[];}
 reinforcements={};for(const a of all){const n=nOf(a.date);if(n>=0)(reinforcements[n]=reinforcements[n]||[]).push(a);}
}
const coversLate=(start,end,from,to)=>start<='18:00'&&end>='19:00'&&(!from||to<='18:00'||from>='19:00');
const pendingCoverage=(n,away)=>!isHol(n)&&n%7<=4&&away.some(v=>v[0]==='luis')&&!extras(n).some(a=>coversLate(a.start,a.end,a.from,a.to));
// Terça a sábado: na semana da folga de sábado, trabalha na segunda (semana vira segunda a sexta).
const weekOff=n=>n>=0?saturdayOff[Math.floor(n/7)%saturdayOff.length]||null:null;
const regularCrew=(n,away)=>isHol(n)?[]:sheet.filter(p=>p[0]!==off(n)&&!away.some(v=>v[0]===p[0])&&(p[2]==='TS'?(n%7>=1&&n%7<=5)||(n%7===0&&weekOff(n-7)===p[0]):n%7<=4));
const extraMonday=(n,people)=>n%7===0&&!isHol(n)?people.find(p=>p[2]==='TS'&&weekOff(n-7)===p[0])||null:null;
const crew=(n,away)=>[...regularCrew(n,away),...extras(n).map(a=>[a.agentId||a.id,a.name,'R',a.start,a.from?a.from+'–'+a.to:'',a.end,'Fila'])];
const needsSaturday=(n,people)=>n%7===5&&!isHol(n)&&people.filter(p=>p[6]==='Fila'||p[6]==='Fila / Projeto').length<2;
let month=0, selected=0;
function el(tag,text,cls){const x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x;}
function renderDetail(){const n=selected, away=onVacation(n), people=crew(n,away), absent=sheet.find(p=>p[0]===off(n));
$('coverage').hidden=!pendingCoverage(n,away);
$('vacations').hidden=!away.length;
$('solo').hidden=!needsSaturday(n,people);$('holiday').hidden=!isHol(n);$('holiday').textContent=isHol(n)?'⚑ FERIADO · '+holName(n)+(people.length?'. Apenas agentes adicionados manualmente.':'. Ninguém escalado na Fila neste dia.') :'';
$('vacations').textContent=away.length?'Férias: '+away.map(([id,from,to])=>sheet.find(p=>p[0]===id)[1]+' ('+fullFmt.format(new Date(from))+' a '+fullFmt.format(new Date(to))+')').join(' · '):'';
$('day').textContent=firstUpper(namesFmt.format(d(n)));
$('count').textContent=people.length+(people.length===1?' pessoa escalada':' pessoas escaladas');
$('off').hidden=!absent;$('off').textContent=absent?'Folga do ciclo: '+absent[1]+(away.some(v=>v[0]===absent[0])?' (também em férias nesta data).':'.'):'';
$('crews').replaceChildren();
if(!people.length){$('crews').append(el('p',isHol(n)?'Feriado: ninguém escalado.':'Sem equipe escalada nesta data.','muted empty-state'));return;}
for(const area of areas){const list=people.filter(p=>p[6]===area);if(!list.length)continue;
const sec=el('section','','crew');sec.dataset.area=area;
const ul=el('ul');for(const [id,name,dias,start,interval,end] of list){const li=el('li');const xm=dias==='TS'&&n%7===0;const st=el('strong',name);if(xm)st.append(' ',el('span','⇄ segunda extra','cal-chip cal-xtra'));li.append(st,el('small',start+'–'+end+(interval?' · Intervalo '+interval:' · Sem intervalo registrado')));ul.append(li);}sec.append(el('h3',area+' · '+list.length),ul);$('crews').append(sec);}}
const monthFmt=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
const dayMs=86400000;
const areaAbbr=['F','P','G','D'];
const areaCell=['Fila','Projeto','Grid','DigiSac'];
function selectDay(n){selected=n;for(const b of $('dates').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.n)===n));renderDetail();renderReinforcement(n);}
function showMonth(m,keep=null){
 month=Math.max(0,m);
 const start=new Date(Date.UTC(2026,11+month,1));
 const next=new Date(Date.UTC(2026,12+month,1));
 const n0=(start-d(0))/dayMs, total=(next-start)/dayMs;
 const leading=(start.getUTCDay()+6)%7;
 $('period').textContent=firstUpper(monthFmt.format(start));$('prev').disabled=month===0;
 const board=$('dates');board.replaceChildren();
 for(const label of weekdays)board.append(el('span',label,'month-wd'));
 const slots=Math.ceil((leading+total)/7)*7;
 for(let i=0;i<slots;i++){
  const j=i-leading,n=n0+j;
  if(j<0||j>=total){const x=el('span','','month-blank');x.setAttribute('aria-hidden','true');board.append(x);continue;}
  if(n<0){const x=el('span',String(j+1),'month-blank in-month-before');x.title='Antes do início da escala';board.append(x);continue;}
  const away=onVacation(n), people=crew(n,away), absent=off(n), gap=pendingCoverage(n,away), solo=needsSaturday(n,people), hol=holName(n);
  const b=el('button','','date'+(i%7>=5?' weekend':'')+(absent?' has-off':'')+(hol?' is-holiday':'')+((gap||solo)?' has-gap':''));
  b.type='button';b.dataset.n=n;
  const counts=areas.map(area=>people.filter(p=>p[6]===area||(area==='Fila'&&p[6]==='Fila / Projeto')).length);
  const info=areas.map((a,k)=>counts[k]&&k!==1?a+': '+counts[k]:'').filter(Boolean).join(', ');
  b.setAttribute('aria-label',namesFmt.format(d(n))+(info?', '+info:', sem escala')+(absent?', folga de '+shortOff[absent]:'')+(hol?', FERIADO: '+hol:'')+(solo?', sábado com menos de dois agentes na Fila':'')+(gap?', Fila das 18h às 19h sem cobertura':''));
  b.append(el('span',String(j+1),'day-num'));
  if(people.length){const box=el('span','','cal-counts');box.setAttribute('aria-hidden','true');counts.forEach((v,k)=>{if(!v||k===1||k===2)return;const chip=el('span','','cal-chip a'+k);chip.title=areas[k]+': '+v;chip.append(el('span',areaCell[k]+' ','full-label'),el('span',areaAbbr[k]+' ','mini-label'),document.createTextNode(String(v)));box.append(chip);});b.append(box);}
  else if(!hol)b.append(el('span','Sem escala','mini'));
  {const xm=extraMonday(n,people);if(xm){b.classList.add('has-xtra');const label=el('span','⇄ '+(mobileOff[xm[0]]||xm[1])+' · segunda extra','cal-chip cal-xtra cell-off');label.title='Trabalha fora da escala padrão (compensa folga de sábado)';b.append(label);}}
  if(hol){const label=el('span','⚑ FERIADO','cal-chip cal-hol cell-off');label.title=hol;b.append(label);}
  if(absent){const label=el('span',mobileOff[absent]+' · Folga','cal-chip cal-off cell-off');label.title='Folga: '+shortOff[absent];b.append(label);}
  if(gap){const label=el('span','Fila 18h–19h','cal-chip cal-gap cell-off');label.title='Cobertura pendente na Fila';b.append(label);}
  if(solo){const label=el('span','⚑ Sábado: '+people.length+(people.length===1?' agente':' agentes'),'cal-chip cal-gap cell-off');label.title='Sábado com menos de dois agentes na Fila';b.append(label);}
  b.addEventListener('click',ev=>{selectDay(n);if(ev.target.closest('.cell-off')){const t=document.querySelector('#crc-crews .cal-xtra')&&ev.target.closest('.cal-xtra')?document.querySelector('#crc-crews .cal-xtra').closest('li'):$('day');requestAnimationFrame(()=>t.scrollIntoView({block:'center'}));if(t.tagName==='LI'){t.classList.add('flash');setTimeout(()=>t.classList.remove('flash'),1600);}}});board.append(b);
 }
 selectDay(keep!==null&&keep>=Math.max(0,n0)&&keep<n0+total?keep:Math.max(0,n0));
}
const normalizeName=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
function availableAgents(n,away,people){return sheet.filter(p=>p[0]!==off(n)&&!away.some(v=>v[0]===p[0])&&!people.some(q=>normalizeName(q[1])===normalizeName(p[1])));}
function syncTimeMode(){
 const manual=$('time-mode').value==='manual';
 $('template-field').hidden=manual;$('template').disabled=manual;
 for(const label of $('reinforce').querySelectorAll('[data-manual-time]')){label.hidden=!manual;label.querySelector('input').disabled=!manual;}
}
$('time-mode').addEventListener('change',syncTimeMode);
function renderReinforcement(n){
 const away=onVacation(n),people=crew(n,away),late=pendingCoverage(n,away),sat=needsSaturday(n,people),form=$('reinforce');
 if(!editing){form.reset();syncTimeMode();}form.hidden=!ADMIN||!(editing||isHol(n)||late||sat);$('submit').textContent=editing?'Salvar alteração':'Adicionar à escala';$('cancel').hidden=!editing;
 $('reinforce-info').textContent=fullFmt.format(d(n))+' · '+(isHol(n)?'Feriado sem escala regular. Adicione os agentes que vão cobrir a Fila nesta data.':late?'Reforço necessário na Fila das 18h às 19h. O horário precisa cobrir todo esse período.':sat?'Reforço necessário para completar dois agentes na Fila.':extras(n).length?'Cobertura regularizada com o reforço registrado.':'Sem alerta de cobertura. Selecione um dia com alerta no calendário.');
 const suggestions=availableAgents(n,away,people).map(p=>{const o=el('option');o.value=p[1];return o;});$('agent-list').replaceChildren(...suggestions);
 if(late&&!editing){$('start').value='18:00';$('end').value='19:00';}
}
const hours=a=>(a.code?a.code+' ':'')+a.start+(a.from?'–'+a.from+' / '+a.to:'')+'–'+a.end;
function renderAdminList(){
 const list=$('reinforce-list');list.replaceChildren();
 const rows=[...all].sort((x,y)=>(x.date+x.start).localeCompare(y.date+y.start));
 if(!rows.length){const tr=el('tr'),td=el('td','Nenhum reforço registrado.','muted');td.colSpan=4;tr.append(td);list.append(tr);return;}
 for(const a of rows){const tr=el('tr'),act=el('td'),ed=el('button','editar','linkbtn'),rm=el('button','remover','linkbtn danger');
  ed.type=rm.type='button';ed.setAttribute('aria-label','Editar reforço de '+a.name);rm.setAttribute('aria-label','Remover reforço de '+a.name);
  ed.addEventListener('click',()=>startEdit(a));rm.addEventListener('click',()=>removeReinforcement(a));act.append(ed,' · ',rm);
  tr.append(el('td',dateFmt.format(new Date(a.date+'T00:00:00Z'))),el('td',a.name),el('td',hours(a)),act);list.append(tr);}
}
const monthOf=iso=>(Number(iso.slice(0,4))-2026)*12+Number(iso.slice(5,7))-12;
function startEdit(a){
 editing=a.id;const n=nOf(a.date);showMonth(monthOf(a.date),n);
 $('agent').value=a.name;$('time-mode').value='manual';syncTimeMode();
 $('start').value=a.start;$('end').value=a.end;$('break-start').value=a.from||'';$('break-end').value=a.to||'';
 $('reinforce-status').textContent='Editando reforço de '+a.name+'.';$('admin').scrollIntoView({behavior:'smooth'});
}
async function removeReinforcement(a){
 if(!confirm('Remover o reforço de '+a.name+' em '+fullFmt.format(new Date(a.date+'T00:00:00Z'))+'?'))return;
 try{await api('DELETE','reforcos/'+a.id);if(editing===a.id)editing=null;await refreshReinforcement(nOf(a.date),'Reforço removido.');}catch(e){$('reinforce-status').textContent=e.message;}
}
async function refreshReinforcement(n,message){
 await loadReinforcements();showMonth(month,n);renderAdminList();$('reinforce-status').textContent=message;
}
$('cancel').addEventListener('click',()=>{editing=null;$('reinforce').reset();syncTimeMode();showMonth(month,selected);});
$('reinforce').addEventListener('submit',async event=>{
 event.preventDefault();const n=selected,away=onVacation(n),people=crew(n,away),late=pendingCoverage(n,away);
 if(!editing&&!isHol(n)&&!late&&!needsSaturday(n,people))return;
 const name=$('agent').value.trim().replace(/\s+/g,' '),key=normalizeName(name);
 const manual=$('time-mode').value==='manual';
 const [code,start,from,to,end]=manual?['',$('start').value,$('break-start').value,$('break-end').value,$('end').value]:$('template').value.split('|');
 const fail=message=>{$('reinforce-status').textContent=message;};
 if(!key)return fail('Informe o nome do agente.');
 if(!start||!end||start>=end)return fail('Informe um horário de início anterior ao fim.');
 if((from||to)&&(!from||!to||from>=to||from<start||to>end||(from===start&&to===end)))return fail('Informe um intervalo válido dentro do horário.');
 if(late&&!coversLate(start,end,from,to))return fail('O agente precisa cobrir das 18h às 19h sem intervalo nesse período.');
 if(people.some(p=>normalizeName(p[1])===key))return fail('Esse agente já está escalado neste dia.');
 const known=sheet.find(p=>normalizeName(p[1])===key);
 if(known&&!availableAgents(n,away,people).includes(known))return fail('Esse agente está de férias ou de folga neste dia.');
 const item={date:isoOf(n),agentId:known?known[0]:'reforco-'+key,name:known?known[1]:name,start,end,from:from||'',to:to||'',code:code||''};
 try{
  if(editing){await api('PUT','reforcos/'+editing,item);editing=null;await refreshReinforcement(n,'Reforço atualizado.');}
  else{await api('POST','reforcos',item);await refreshReinforcement(n,'Agente adicionado à Fila.');}
 }catch(e){fail(e.message);}
});
$('prev').addEventListener('click',()=>showMonth(month-1));$('next').addEventListener('click',()=>showMonth(month+1));
// Tema: claro por padrão, lua alterna escuro; preferência salva no navegador.
const paintTheme=()=>{const dark=document.documentElement.dataset.theme==='dark';$('theme').textContent=dark?'☀️':'🌙';$('theme').title=dark?'Usar tema claro':'Usar tema escuro';};
$('theme').addEventListener('click',()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('crc-tema',t);paintTheme();});paintTheme();
$('logout').addEventListener('click',()=>{localStorage.removeItem(TOKEN_KEY);location.href=BASE;});
(async()=>{
 if(ADMIN){
  if(!token){location.href=BASE+'login';return;}
  const me=await api('GET','me');
  $('admin-tag').hidden=false;$('login-link').hidden=true;$('who').hidden=false;$('who').textContent=me.user;$('logout').hidden=false;
  $('admin').hidden=false;$('admin-list').hidden=false;$('sector-card').hidden=true;document.title='CRC Escalas · Gestão';
  setTimeout(()=>{localStorage.removeItem(TOKEN_KEY);location.href=BASE+'login?expirou=1';},Math.max(0,me.exp*1000-Date.now()));
 }
 await loadEscala();renderRoster();await loadReinforcements();showMonth(0);if(ADMIN)renderAdminList();
})();
// Escala regular do setor, conforme a tabela de referência; independente do calendário diário.
function renderRoster(){
 const adjustments=tableTimes;
 const displayName=name=>name.toLocaleLowerCase('pt-BR').split(' ').map((part,i)=>i&&['da','das','de','do','dos'].includes(part)?part:firstUpper(part)).join(' ');
 const recurring=sheet.map(([id,name,days,start,interval,end,area])=>{const [a,b,c]=adjustments[id]||[start,interval,end];return {name:displayName(name),days,start:a,interval:b,end:c,area};});
 const row=(name,values)=>{const tr=el('tr'),th=el('th',name);th.scope='row';tr.append(th,...values.map(v=>el('td',String(v))));return tr;};
 $('sector-roster').replaceChildren(...recurring.map(p=>row(p.name,[p.days==='TS'?'Terça a sábado':'Segunda a sexta',p.start,p.interval,p.end,p.area])),row('Vaga 12927902',['Segunda a sexta','—','—','—','Vaga aberta']));
}
