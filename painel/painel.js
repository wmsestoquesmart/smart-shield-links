// Não funciona dentro de outra página (evita cliques enganosos)
if(window.top!==window.self){document.documentElement.replaceChildren();throw new Error('bloqueado em moldura')}
const SUPABASE_URL='https://jfpqiwdhbumltbmuvbyn.supabase.co';
const SUPABASE_ANON_KEY='sb_publishable_lHvKk9Mypn0qfP8A5JVk8Q_w-EXmPaX';
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{flowType:'implicit',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
const VOLTA='https://links.smartshield.com.br/painel/';

const STATUS=[
  ['novo','Novo','#FF4000','Acabou de chegar'],
  ['em_analise','Em análise','#E0A100','Estamos olhando o currículo'],
  ['entrevista','Entrevista','#2F6FED','Conversa marcada ou feita'],
  ['contratado','Contratado','#1E9E5A','Entrou para a equipe'],
  ['descartado','Descartado','#9A9A9A','Sem vaga no momento']
];
const ST=Object.fromEntries(STATUS.map(([v,n,c,d])=>[v,{n,c,d}]));
const $=s=>document.querySelector(s);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[x,y]of Object.entries(a)){if(x==='text')e.textContent=y;else if(x.startsWith('on'))e.addEventListener(x.slice(2),y);else e.setAttribute(x,y)}e.append(...k);return e};
const ICO={
  cv:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  wa:'<path d="M3.500 20.500l1.300-4.200A8.500 8.500 0 1 1 8 19.400z"/><path d="M9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.500-2-1-1 .800c-1-.400-1.800-1.200-2.200-2.200l.800-1-1-2z"/>',
  nt:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  del:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  chev:'<path d="M6 9l6 6 6-6"/>',
  ok:'<path d="M5 12.500l4.500 4.500L19 7.500"/>'
};
const ico=k=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICO[k];return s};

let todos=[],filtro='todos',termo='';
const toast=(m)=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600)};
const fone=d=>d.length===11?`(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`:d.length===10?`(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`:d;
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
const limpar=()=>{fechar(false);todos=[];termo='';$('#busca').value='';$('#lista').replaceChildren();$('#chips').replaceChildren();$('#quem').textContent='';$('#cc').value='';$('#ce').textContent='';$('#cod-k').textContent='';$('#cod-qr').removeAttribute('src');if(dlg.open)dlg.close()};
// scope local: sair do painel não derruba a mesma conta em outros sistemas
const sair=()=>sb.auth.signOut({scope:'local'});
async function negar(msg){await sair();$('#le').textContent=msg;tela('login')}
async function mostrar(sessao){
  if(!sessao){tela('login');return}
  const {data:ok,error}=await sb.rpc('eh_equipe');
  if(error||!ok)return negar(error?'Não foi possível verificar o acesso. Tente de novo.':'Este e-mail não tem acesso ao painel. Peça para ser incluído na lista da equipe.');
  const {data:nivel,error:e2}=await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if(e2)return negar('Não foi possível verificar o acesso. Tente de novo.');
  if(nivel.currentLevel!=='aal2')return pedirCodigo();
  $('#quem').textContent=sessao.user.email;
  tela('app');carregar();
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

/* ---------- Dados ---------- */
async function carregar(){
  const b=$('#atu');b.disabled=true;
  const {data,error}=await sb.from('talentos').select('*').order('criado_em',{ascending:false}).limit(2000);
  b.disabled=false;
  if(error){$('#lista').replaceChildren(el('div',{class:'empty'},el('b',{text:'Não foi possível carregar'}),'Verifique a internet e toque em Atualizar.'));return}
  todos=data;desenhar();
}
$('#atu').addEventListener('click',carregar);
let ultimoFoco=Date.now();
addEventListener('focus',()=>{if(!$('#app').hidden&&Date.now()-ultimoFoco>60000&&!document.querySelector('textarea:focus'))carregar();ultimoFoco=Date.now()});
$('#busca').addEventListener('input',e=>{termo=e.target.value;desenhar()});

function chips(){
  const n={todos:todos.length};STATUS.forEach(([v])=>n[v]=todos.filter(t=>t.status===v).length);
  $('#chips').replaceChildren(...[['todos','Todos',null],...STATUS].map(([v,nome,cor])=>{
    const c=el('button',{class:'chip',type:'button','aria-pressed':String(filtro===v),onclick:()=>{filtro=v;desenhar()}});
    if(cor){const d=el('span',{class:'dot'});d.style.setProperty('--c',cor);c.append(d)}
    c.append(nome,el('i',{text:String(n[v])}));return c;
  }));
}

function desenhar(){
  chips();
  const q=semAcento(termo.trim()),qd=termo.replace(/\D/g,'');
  const lista=todos.filter(t=>(filtro==='todos'||t.status===filtro)&&(!q||semAcento(t.nome+' '+t.sobrenome).includes(q)||(qd.length>=3&&t.telefone.includes(qd))));
  if(!lista.length){
    const vazio=!todos.length;
    $('#lista').replaceChildren(el('div',{class:'empty'},el('b',{text:vazio?'Nenhum candidato ainda':'Nada encontrado'}),vazio?'Os currículos enviados pelo formulário aparecem aqui.':'Tente outro nome, telefone ou status.'));
    return;
  }
  $('#lista').replaceChildren(...lista.map(cartao));
}

function cartao(t){
  const nome=`${t.nome} ${t.sobrenome}`;
  const c=el('article',{class:'c','aria-label':nome});

  // status
  const dot=el('span',{class:'dot'});dot.style.setProperty('--c',ST[t.status].c);
  const rot=el('span',{text:ST[t.status].n});
  const stb=el('button',{class:'stb',type:'button','aria-haspopup':'listbox','aria-expanded':'false'},dot,rot,ico('chev'));
  const rotular=()=>stb.setAttribute('aria-label',`Status de ${nome}: ${ST[t.status].n}. Alterar`);
  rotular();
  const mudar=async novo=>{
    if(novo===t.status)return;
    stb.disabled=true;
    const {error}=await sb.from('talentos').update({status:novo}).eq('id',t.id);
    stb.disabled=false;
    if(error){toast('Não foi possível mudar o status.');return}
    t.status=novo;dot.style.setProperty('--c',ST[novo].c);rot.textContent=ST[novo].n;rotular();chips();toast(`${t.nome}: ${ST[novo].n}`);
    if(filtro!=='todos'&&filtro!==novo)setTimeout(desenhar,600);
  };
  stb.addEventListener('click',()=>{if(aberto&&aberto.btn===stb)fechar(true);else abrirMenu(stb,t.status,mudar)});

  c.append(el('div',{class:'r1'},
    el('div',{},el('div',{class:'nm',text:nome}),el('div',{class:'meta'},el('b',{text:fone(t.telefone)}),' · enviado '+quando(t.criado_em))),
    el('div',{class:'st'},stb)
  ));

  // ações
  const cv=el('button',{class:'btn sm',type:'button'},ico('cv'),'Currículo');
  cv.addEventListener('click',async()=>{
    const w=window.open('','_blank');if(w)w.opener=null;
    const pdf=/\.pdf$/i.test(t.curriculo_nome);
    const {data,error}=await sb.storage.from('curriculos').createSignedUrl(t.curriculo_path,120,pdf?{}:{download:t.curriculo_nome});
    if(error||!data){w&&w.close();toast('Não foi possível abrir o currículo.');return}
    if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl;
  });
  const msg=`Olá, ${t.nome}! Aqui é da Smart Shield. Recebemos seu currículo pelo nosso banco de talentos.`;
  const wa=el('a',{class:'btn soft sm',href:`https://wa.me/55${t.telefone}?text=${encodeURIComponent(msg)}`,target:'_blank',rel:'noopener'},ico('wa'),'WhatsApp');
  const nb=el('button',{class:'btn soft sm'+(t.notas?' has-n':''),type:'button','aria-expanded':'false'},ico('nt'),'Anotações');
  const del=el('button',{class:'btn soft sm del',type:'button','aria-label':'Excluir '+nome},ico('del'),'Excluir');
  del.addEventListener('click',()=>excluir(t));
  c.append(el('div',{class:'acts'},cv,wa,nb,del));

  // anotações
  const ta=el('textarea',{class:'in','aria-label':'Anotações sobre '+nome,placeholder:'Escreva aqui o que a equipe precisa saber sobre este candidato.',maxlength:'5000'});
  ta.value=t.notas||'';
  const s=el('span',{class:'s'});
  const box=el('div',{class:'nt'},ta,s);box.hidden=true;
  nb.addEventListener('click',()=>{box.hidden=!box.hidden;nb.setAttribute('aria-expanded',String(!box.hidden));if(!box.hidden)ta.focus()});
  let h,salvo=t.notas||'';
  const salvar=async()=>{
    clearTimeout(h);const v=ta.value.trim();if(v===salvo)return;
    s.textContent='Salvando…';
    const {error}=await sb.from('talentos').update({notas:v||null}).eq('id',t.id);
    if(error){s.textContent='Não salvou. Verifique a internet e tente de novo.';return}
    salvo=v;t.notas=v||null;nb.classList.toggle('has-n',!!v);s.textContent='Salvo';
  };
  ta.addEventListener('input',()=>{s.textContent='';clearTimeout(h);h=setTimeout(salvar,900)});
  ta.addEventListener('blur',salvar);
  c.append(box);
  return c;
}

/* ---------- Menu de status ---------- */
let aberto=null;
function fechar(volta){
  if(!aberto)return;
  const a=aberto;aberto=null;
  a.menu.remove();a.fundo.remove();a.btn.setAttribute('aria-expanded','false');
  removeEventListener('resize',a.fim);removeEventListener('scroll',a.fim,true);
  if(volta)a.btn.focus();
}
function abrirMenu(btn,atual,escolher){
  fechar();
  const fundo=el('div',{class:'fundo'});
  const menu=el('div',{class:'menu',role:'listbox','aria-label':'Status do candidato'});
  const itens=STATUS.map(([v,n,cor,desc])=>{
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

  let i=Math.max(0,STATUS.findIndex(x=>x[0]===atual));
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
function confirmar(texto){
  $('#dlg-p').textContent=texto;
  return new Promise(ok=>{
    const fim=v=>{dlg.close();ok(v)};
    $('#dlg-n').onclick=()=>fim(false);$('#dlg-s').onclick=()=>fim(true);
    dlg.oncancel=()=>ok(false);
    dlg.showModal();$('#dlg-n').focus();
  });
}
async function excluir(t){
  const nome=`${t.nome} ${t.sobrenome}`;
  if(!await confirmar(`${nome} e o currículo dele saem do banco de talentos para sempre. Não dá para desfazer.`))return;
  const r1=await sb.storage.from('curriculos').remove([t.curriculo_path]);
  if(r1.error){toast('Não foi possível apagar o currículo.');return}
  const {error}=await sb.from('talentos').delete().eq('id',t.id);
  if(error){toast('Não foi possível excluir. Tente de novo.');return}
  todos=todos.filter(x=>x.id!==t.id);desenhar();toast(`${nome} foi excluído.`);
}
