// Não funciona dentro de outra página (evita cliques enganosos)
if(window.top!==window.self){document.documentElement.replaceChildren();throw new Error('bloqueado em moldura')}
const SUPABASE_URL='https://jfpqiwdhbumltbmuvbyn.supabase.co';
const SUPABASE_ANON_KEY='sb_publishable_lHvKk9Mypn0qfP8A5JVk8Q_w-EXmPaX';
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{flowType:'implicit',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
const VOLTA='https://links.smartshield.com.br/painel-site/';

const $=s=>document.querySelector(s);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[x,y]of Object.entries(a)){if(x==='text')e.textContent=y;else if(x.startsWith('on'))e.addEventListener(x.slice(2),y);else e.setAttribute(x,y)}e.append(...k);return e};
const ICO={
  cv:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  wa:'<path d="M3.500 20.500l1.300-4.200A8.500 8.500 0 1 1 8 19.400z"/><path d="M9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.500-2-1-1 .800c-1-.400-1.800-1.200-2.200-2.200l.800-1-1-2z"/>',
  nt:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  del:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  chev:'<path d="M6 9l6 6 6-6"/>',
  em:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  ok:'<path d="M5 12.500l4.500 4.500L19 7.500"/>'
};
const ico=k=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICO[k];return s};

const toast=(m)=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600)};
const tz='America/Sao_Paulo';
const diaSP=d=>new Intl.DateTimeFormat('en-CA',{timeZone:tz}).format(d);
const quando=iso=>{
  const d=new Date(iso),hoje=new Date();
  const dias=Math.round((Date.parse(diaSP(hoje))-Date.parse(diaSP(d)))/864e5);
  const data=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:tz}).format(d);
  const hora=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:tz}).format(d);
  return dias===0?`hoje às ${hora}`:dias===1?`ontem às ${hora}`:dias<7?`há ${dias} dias (${data})`:data;
};
const semAcento=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

/* ---------- Login ---------- */
const tela=q=>{for(const i of ['login','cod','app'])$('#'+i).hidden=i!==q};
const limpar=()=>{fechar(false);for(const a of Object.values(ABAS))a.limpar();$('#quem').textContent='';$('#cc').value='';$('#ce').textContent='';$('#cod-k').textContent='';$('#cod-qr').removeAttribute('src');for(const d of document.querySelectorAll('dialog[open]'))d.close()};
// scope local: sair do painel não derruba a mesma conta em outros sistemas
const sair=()=>sb.auth.signOut({scope:'local'});
async function negar(msg){await sair();$('#le').textContent=msg;tela('login')}
// as abas ficam em arquivos carregados depois deste
const tudoCarregado=new Promise(ok=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',ok,{once:true}):ok());
async function mostrar(sessao){
  if(!sessao){tela('login');return}
  const {data:ok,error}=await sb.rpc('eh_equipe');
  if(error||!ok)return negar(error?'Não foi possível verificar o acesso. Tente de novo.':'Este e-mail não tem acesso ao painel. Peça para ser incluído na lista da equipe.');
  const {data:nivel,error:e2}=await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if(e2)return negar('Não foi possível verificar o acesso. Tente de novo.');
  if(nivel.currentLevel!=='aal2')return pedirCodigo();
  $('#quem').textContent=sessao.user.email;
  await tudoCarregado; // sem isto, quem já está logado podia abrir o painel vazio
  tela('app');aba(location.hash.slice(1));
}

/* ---------- Segundo fator (código do celular) ---------- */
let fator=null;
async function pedirCodigo(){
  const {data,error}=await sb.auth.mfa.listFactors();
  if(error)return negar('Não foi possível verificar o acesso. Tente de novo.');
  const pronto=data.totp.find(f=>f.status==='verified');
  if(pronto){
    fator=pronto.id;$('#cod-novo').hidden=true;
    $('#cod-h').textContent='Código de segurança';
    $('#cod-p').textContent='Abra o aplicativo autenticador no celular e digite o código da Smart Shield.';
  }else{
    // cadastros que ficaram pela metade
    for(const f of data.all.filter(f=>f.factor_type==='totp'&&f.status!=='verified'))await sb.auth.mfa.unenroll({factorId:f.id});
    const r=await sb.auth.mfa.enroll({factorType:'totp',issuer:'Smart Shield',friendlyName:'Painel '+new Date().toISOString()});
    if(r.error)return negar('Não foi possível ativar o código de segurança. Tente de novo.');
    fator=r.data.id;
    $('#cod-qr').src=r.data.totp.qr_code;$('#cod-k').textContent=r.data.totp.secret;$('#cod-novo').hidden=false;
    $('#cod-h').textContent='Proteja seu acesso';
    $('#cod-p').textContent='Só na primeira vez: leia este QR code com o Google Authenticator, ou outro aplicativo autenticador, e digite o código que aparecer.';
  }
  tela('cod');$('#cc').focus();
}
$('#cf').addEventListener('submit',async e=>{
  e.preventDefault();
  const code=$('#cc').value.replace(/\D/g,'');
  if(code.length!==6){$('#ce').textContent='Digite os 6 números do código.';return}
  $('#cb').disabled=true;$('#ce').textContent='';
  const {error}=await sb.auth.mfa.challengeAndVerify({factorId:fator,code});
  $('#cb').disabled=false;$('#cc').value='';
  if(error){$('#ce').textContent=/rate|limit/i.test(error.message)?'Muitas tentativas. Espere alguns minutos.':'Código incorreto ou vencido. Digite o código atual.';$('#cc').focus();return}
  $('#cod-k').textContent='';$('#cod-qr').removeAttribute('src');
  const {data}=await sb.auth.getSession();mostrar(data.session);
});
$('#cs').addEventListener('click',sair);

/* ---------- Sai sozinho depois de 30 minutos sem uso ---------- */
const PARADO=30*60*1000,USO='ss-painel-uso';
const uso=()=>Number(localStorage.getItem(USO))||0;
const marcar=()=>{if(Date.now()-uso()>15000)localStorage.setItem(USO,String(Date.now()))};
const venceu=()=>uso()>0&&Date.now()-uso()>PARADO;
async function conferirUso(){
  if($('#login').hidden&&venceu())await negar('Você saiu porque o painel ficou 30 minutos sem uso.');
}
for(const ev of ['pointerdown','keydown','scroll'])addEventListener(ev,()=>{if(!venceu())marcar()},{passive:true,capture:true});
setInterval(conferirUso,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)conferirUso()});

const emailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
$('#lf').addEventListener('submit',async e=>{
  e.preventDefault();
  const email=$('#em').value.trim(),password=$('#pw').value;
  $('#lo').textContent='';
  if(!emailOk(email)||!password){$('#le').textContent='Preencha o e-mail e a senha.';return}
  $('#lb').disabled=true;$('#le').textContent='';
  const {error}=await sb.auth.signInWithPassword({email,password});
  $('#lb').disabled=false;
  if(error){$('#le').textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':'Não foi possível entrar agora. Tente de novo.';return}
  $('#pw').value='';
});
$('#ml').addEventListener('click',async()=>{
  const email=$('#em').value.trim();
  $('#le').textContent='';$('#lo').textContent='';
  if(!emailOk(email)){$('#le').textContent='Digite seu e-mail primeiro.';$('#em').focus();return}
  $('#ml').disabled=true;
  const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:VOLTA}});
  $('#ml').disabled=false;
  if(error&&/rate|seconds|limit/i.test(error.message)){$('#le').textContent='Já enviamos um link há pouco. Espere alguns minutos e tente de novo.';return}
  if(error&&!/not found|signups not allowed/i.test(error.message)){$('#le').textContent='Não foi possível enviar o link agora. Tente de novo.';return}
  $('#lo').textContent='Se este e-mail tiver acesso, o link chega em instantes. Abra o e-mail neste aparelho.';
});
$('#sair').addEventListener('click',sair);
let mostrado=false;
sb.auth.onAuthStateChange((ev,sessao)=>{
  if(ev==='SIGNED_OUT'){mostrado=false;localStorage.removeItem(USO);limpar();tela('login')}
  if(ev==='INITIAL_SESSION'&&!sessao)mostrar(null);
  if((ev==='INITIAL_SESSION'||ev==='SIGNED_IN')&&sessao&&!mostrado){
    mostrado=true;
    const velho=ev==='INITIAL_SESSION'&&venceu();
    if(!velho)localStorage.setItem(USO,String(Date.now()));
    setTimeout(()=>velho?negar('Você saiu porque o painel ficou 30 minutos sem uso.'):mostrar(sessao),0);
  }
});

/* ---------- Abas ---------- */
const ABAS={}; // cada seção se registra aqui: parceiros.js e catalogo.js
let abaAtual='parceiros';
// título, texto e números da abertura mudam conforme a seção
function abertura(){
  const a=ABAS[abaAtual];$('.abre').dataset.aba=abaAtual;
  $('#ab-n').textContent=a.nome;$('#ab-t').textContent=a.titulo;$('#ab-s').textContent=a.sub;
  $('#ab-r').replaceChildren(...a.resumo().map(([n,t])=>el('li',{},el('b',{text:String(n)}),t)));
}
function aba(nome,foco){
  if(!ABAS[nome])nome='parceiros';
  abaAtual=nome;fechar(false);
  for(const b of document.querySelectorAll('.aba')){const on=b.dataset.aba===nome;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;if(on&&foco)b.focus()}
  for(const k of Object.keys(ABAS))$('#p-'+k).hidden=k!==nome;
  if(location.hash!=='#'+nome)history.replaceState(null,'','#'+nome);
  abertura();scrollTo(0,0);
  ABAS[nome].carregar();
}
for(const b of document.querySelectorAll('.aba'))b.addEventListener('click',()=>aba(b.dataset.aba));
$('.abas').addEventListener('keydown',e=>{
  const nomes=[...document.querySelectorAll('.aba')].map(b=>b.dataset.aba),i=nomes.indexOf(abaAtual);
  if(e.key==='ArrowRight'){e.preventDefault();aba(nomes[(i+1)%nomes.length],true)}
  else if(e.key==='ArrowLeft'){e.preventDefault();aba(nomes[(i+nomes.length-1)%nomes.length],true)}
});
addEventListener('hashchange',()=>{if(!$('#app').hidden&&location.hash.slice(1)!==abaAtual)aba(location.hash.slice(1))});

/* ---------- Cabeçalho escurece ao sair de cima da foto ---------- */
const vidro=()=>$('.topo').classList.toggle('claro',$('.abre').getBoundingClientRect().bottom<$('.topo').getBoundingClientRect().bottom);
for(const ev of ['scroll','resize'])addEventListener(ev,vidro,{passive:true});

/* ---------- Atualiza ao voltar para a aba ---------- */
let ultimoFoco=Date.now();
addEventListener('focus',()=>{if(!$('#app').hidden&&Date.now()-ultimoFoco>60000&&!document.querySelector('textarea:focus,dialog[open]'))ABAS[abaAtual].carregar();ultimoFoco=Date.now()});
/* ---------- Menu de status ---------- */
let aberto=null;
function fechar(volta){
  if(!aberto)return;
  const a=aberto;aberto=null;
  a.menu.remove();a.fundo.remove();a.btn.setAttribute('aria-expanded','false');
  removeEventListener('resize',a.fim);removeEventListener('scroll',a.fim,true);
  if(volta)a.btn.focus();
}
function abrirMenu(btn,atual,escolher,lista,rotulo){
  fechar();
  const fundo=el('div',{class:'fundo'});
  const menu=el('div',{class:'menu',role:'listbox','aria-label':rotulo});
  const itens=lista.map(([v,n,cor,desc])=>{
    const d=el('span',{class:'dot'});d.style.setProperty('--c',cor);
    const o=el('button',{class:'opt',type:'button',role:'option','aria-selected':String(v===atual),tabindex:'-1'},d,el('span',{class:'tx'},el('b',{text:n}),el('small',{text:desc})),ico('ok'));
    o.classList.add('ck-wrap');o.lastChild.classList.add('ck');
    o.addEventListener('click',()=>{fechar(true);escolher(v)});
    return o;
  });
  menu.append(...itens);
  document.body.append(fundo,menu);
  btn.setAttribute('aria-expanded','true');

  // posição (no celular o CSS vira uma folha na parte de baixo)
  const r=btn.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
  const left=Math.max(8,Math.min(r.left,innerWidth-w-8));
  const abaixo=innerHeight-r.bottom-8>=h||r.top<h;
  const top=abaixo?Math.min(r.bottom+6,innerHeight-h-8):r.top-h-6;
  menu.style.left=left+'px';menu.style.top=Math.max(8,top)+'px';
  menu.style.setProperty('--o-x',(r.left-left+r.width/2)+'px');menu.style.setProperty('--o-y',abaixo?'0':'100%');

  const fim=()=>fechar(false);
  aberto={btn,menu,fundo,fim};
  fundo.addEventListener('click',()=>fechar(true));
  addEventListener('resize',fim);addEventListener('scroll',fim,true);

  let i=Math.max(0,lista.findIndex(x=>x[0]===atual));
  const ir=n=>{i=(n+itens.length)%itens.length;itens.forEach((o,k)=>o.classList.toggle('foco',k===i));itens[i].focus()};
  menu.addEventListener('keydown',e=>{
    const k=e.key;
    if(k==='ArrowDown'){e.preventDefault();ir(i+1)}
    else if(k==='ArrowUp'){e.preventDefault();ir(i-1)}
    else if(k==='Home'){e.preventDefault();ir(0)}
    else if(k==='End'){e.preventDefault();ir(itens.length-1)}
    else if(k==='Escape'){e.preventDefault();fechar(true)}
    else if(k==='Tab'){fechar(true)}
  });
  ir(i);
}

/* ---------- Excluir ---------- */
const dlg=$('#dlg');
function confirmar(texto,titulo='Excluir?',botao='Excluir'){
  $('#dlg-p').textContent=texto;$('#dlg-t').textContent=titulo;$('#dlg-s').textContent=botao;
  return new Promise(ok=>{
    const fim=v=>{dlg.close();ok(v)};
    $('#dlg-n').onclick=()=>fim(false);$('#dlg-s').onclick=()=>fim(true);
    dlg.oncancel=()=>ok(false);
    dlg.showModal();$('#dlg-n').focus();
  });
}
