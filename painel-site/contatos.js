/* ---------- Contatos (visitas e cliques no WhatsApp do site) ---------- */
// Os números chegam somados do banco (supabase-site-contatos.sql).
const PERIODOS=[[1,'Hoje'],[7,'7 dias'],[30,'30 dias'],[90,'90 dias']];
const NOME_ORIGEM={direto:'Direto ou não informado',instagram:'Instagram',facebook:'Facebook',google:'Google',whatsapp:'WhatsApp',links:'Página de links',outro:'Outros sites'};
const NOME_PAGINA={inicio:'Início',catalogo:'Catálogo',produto:'Página de um produto',parceiros:'Parceiros',privacidade:'Privacidade'};
const NOME_APARELHO={celular:'Celular',computador:'Computador'};
let ct=null,ctDias=7,ctPedido=0,ctTudo=false;

ABAS.contatos={
  nome:'Contatos',titulo:'Quem o site está trazendo.',sub:'Visitas e pessoas que tocaram no botão do WhatsApp, com os produtos que mais geram conversa.',
  resumo:()=>[],
  carregar:carregarContatos,
  limpar:()=>{ct=null;ctDias=7;ctTudo=false;ctPedido++;$('#ct-chips').replaceChildren();$('#ct-corpo').replaceChildren()}
};

async function carregarContatos(){
  const vez=++ctPedido,b=$('#ct-atu');b.disabled=true;chipsContatos();
  const {data,error}=await sb.rpc('site_contatos_resumo',{dias:ctDias});
  if(vez!==ctPedido)return; // já pediram outro período
  b.disabled=false;
  if(error){
    const falta=error.code==='PGRST202'||error.code==='42883';
    $('#ct-corpo').replaceChildren(el('div',{class:'empty'},el('b',{text:falta?'Falta ligar a contagem':'Não foi possível carregar'}),falta?'Cole o comando da contagem no Supabase, uma única vez, e toque em Atualizar.':'Verifique a internet e toque em Atualizar.'));
    return;
  }
  ct=data;desenharContatos();
}
$('#ct-atu').addEventListener('click',carregarContatos);

function chipsContatos(){
  $('#ct-chips').replaceChildren(...PERIODOS.map(([d,nome])=>el('button',{class:'chip',type:'button','aria-pressed':String(d===ctDias),text:nome,onclick:()=>{
    if(d===ctDias)return;
    ctDias=d;ctTudo=false;carregarContatos();$('#ct-chips [aria-pressed="true"]').focus();
  }})));
}

const num=n=>Number(n).toLocaleString('pt-BR');
const plural=(n,um,varios)=>`${num(n)} ${n===1?um:varios}`;

function desenharContatos(){
  const d=ct;
  if(!d.desde){
    $('#ct-corpo').replaceChildren(el('div',{class:'empty'},el('b',{text:'Ainda sem visitas'}),'A contagem está ligada. Os números aparecem assim que alguém abrir o site.'));
    return;
  }
  // só compara quando o período anterior inteiro já estava sendo contado
  const inicioAntes=Date.now()-2*ctDias*864e5;
  const compara=Date.parse(d.desde)<=inicioAntes;
  const passado=ctDias===1?'ontem até esta hora':`os ${ctDias} dias anteriores`;
  const diferenca=(agora,antes)=>{
    if(!compara)return '';
    const x=agora-antes;
    return x===0?(ctDias===1?"igual a ontem até esta hora":`igual aos ${ctDias} dias anteriores`):`${num(Math.abs(x))} a ${x>0?'mais':'menos'} que ${passado}`;
  };
  const taxa=d.visitas?d.cliques/d.visitas*100:null;
  const numeros=el('dl',{class:'ct-num'},
    numero('Contatos no WhatsApp',num(d.cliques),diferenca(d.cliques,d.antes.cliques),true),
    numero('Visitas ao site',num(d.visitas),diferenca(d.visitas,d.antes.visitas)),
    numero('A cada 100 visitas',taxa===null?'–':taxa.toLocaleString('pt-BR',{maximumFractionDigits:taxa<10?1:0}),taxa===null?'':'contatos no WhatsApp'),
    numero('Cadastros de parceiro',num(d.cadastros),'pelo formulário do site'));
  const partes=[numeros];
  if(!compara)partes.push(el('p',{class:'ct-desde',text:`Contando desde ${new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:tz}).format(new Date(d.desde))}.`}));
  if(ctDias>1){
    const pontos=agrupar(d.por_dia);
    partes.push(el('div',{class:'ct-2'},grafico('Contatos no WhatsApp',pontos,'cliques','contato','contatos'),grafico('Visitas ao site',pontos,'visitas','visita','visitas')));
  }
  partes.push(el('div',{class:'ct-2 ct-lista'},
    produtosContatos(d.produtos),
    el('div',{class:'ct-lado'},
      tabela('De onde vieram',d.origens,NOME_ORIGEM),
      tabela('Aparelho',d.aparelhos,NOME_APARELHO),
      ranking('Página onde tocaram no WhatsApp',d.paginas.map(p=>({nome:NOME_PAGINA[p.id]||p.id,n:p.n})),'Nenhum contato neste período.'))));
  $('#ct-corpo').replaceChildren(...partes);
}

function numero(rotulo,valor,nota,forte){
  const c=el('div',{class:'c'+(forte?' forte':'')},el('dt',{text:rotulo}),el('dd',{},el('b',{text:valor})));
  if(nota)c.lastChild.append(el('small',{text:nota}));
  return c;
}

// em 90 dias, uma barra por semana; a última semana termina hoje
const dataBR=iso=>iso.slice(8,10)+'/'+iso.slice(5,7);
function agrupar(dias){
  if(dias.length<=31)return dias.map(x=>({...x,rotulo:dataBR(x.dia),nome:dataBR(x.dia)}));
  const grupos=[];
  for(let fim=dias.length;fim>0;fim-=7){
    const g=dias.slice(Math.max(0,fim-7),fim),soma=k=>g.reduce((t,x)=>t+x[k],0);
    grupos.unshift({rotulo:dataBR(g[0].dia),nome:`${dataBR(g[0].dia)} a ${dataBR(g.at(-1).dia)}`,visitas:soma('visitas'),cliques:soma('cliques')});
  }
  return grupos;
}

function grafico(titulo,pontos,campo,um,varios){
  const maior=Math.max(...pontos.map(p=>p[campo])),semana=pontos.length>1&&pontos[0].nome.includes(' a ');
  const topo=passoBonito(maior),dica=el('div',{class:'ct-dica',hidden:''});
  const barras=el('div',{class:'ct-barras',role:'group','aria-label':`${titulo}, ${semana?'por semana':'por dia'}`});
  const mostrarDica=(b,p)=>{
    dica.replaceChildren(el('b',{text:plural(p[campo],um,varios)}),el('span',{text:p.nome}));dica.hidden=false;
    const area=barras.getBoundingClientRect(),r=b.getBoundingClientRect(),meio=r.left-area.left+r.width/2,w=dica.offsetWidth/2;
    dica.style.left=Math.max(w,Math.min(area.width-w,meio))+'px';
  };
  const esconder=()=>{dica.hidden=true};
  pontos.forEach((p,i)=>{
    const b=el('button',{class:'ct-col',type:'button',tabindex:i===pontos.length-1?'0':'-1','aria-label':`${p.nome}: ${plural(p[campo],um,varios)}`,
      onpointerenter:()=>mostrarDica(b,p),onfocus:()=>mostrarDica(b,p),onclick:()=>mostrarDica(b,p),onblur:esconder},el('i'));
    b.style.setProperty('--h',p[campo]/topo);
    if(!p[campo])b.classList.add('zero');
    barras.append(b);
  });
  barras.addEventListener('pointerleave',esconder);
  barras.addEventListener('keydown',e=>{
    const todas=[...barras.querySelectorAll('.ct-col')],i=todas.indexOf(document.activeElement);
    const n={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:todas.length-1}[e.key];
    if(n===undefined||!todas[n])return;
    e.preventDefault();todas[i].tabIndex=-1;todas[n].tabIndex=0;todas[n].focus();
  });
  barras.append(dica);
  const caixa=el('section',{class:'c ct-graf '+campo},
    el('h2',{text:titulo}),el('p',{class:'ct-sub',text:semana?'Por semana':'Por dia'}),
    el('div',{class:'ct-area'},el('span',{class:'ct-max','aria-hidden':'true',text:num(topo)}),barras),
    el('div',{class:'ct-eixo','aria-hidden':'true'},el('span',{text:pontos[0].rotulo}),el('span',{text:semana?pontos.at(-1).rotulo:'hoje'})));
  const linhas=pontos.map(p=>el('tr',{},el('th',{scope:'row',text:p.nome}),el('td',{text:num(p[campo])}))).reverse();
  caixa.append(el('details',{},el('summary',{text:'Ver em tabela'}),el('table',{class:'ct-tab'},el('tbody',{},...linhas))));
  return caixa;
}
// topo do gráfico em número redondo: 1, 2, 5, 10, 20, 50...
function passoBonito(n){
  if(n<=1)return 1;
  const b=10**Math.floor(Math.log10(n));
  return [1,2,3,4,5,6,8,10].map(x=>x*b).find(x=>x>=n);
}

function linhasRanking(itens){
  const maior=Math.max(...itens.map(x=>x.n));
  return el('ol',{class:'ct-rank'},...itens.map(x=>{
    const barra=el('i',{'aria-hidden':'true'});barra.style.setProperty('--w',x.n/maior);
    return el('li',{},el('span',{text:x.nome}),el('b',{text:num(x.n)}),barra);
  }));
}
function ranking(titulo,itens,vazio){
  return el('section',{class:'c ct-bloco'},el('h2',{text:titulo}),itens.length?linhasRanking(itens):el('p',{class:'ct-nada',text:vazio}));
}
function produtosContatos(produtos){
  const itens=ctTudo?produtos:produtos.slice(0,10);
  const c=ranking('Produtos que mais geram contato',itens,'Nenhum contato pela página de um produto neste período.');
  if(produtos.length>10)c.append(el('button',{class:'btn soft sm',type:'button',text:ctTudo?'Mostrar só os 10 primeiros':`Ver os ${produtos.length} produtos`,onclick:()=>{ctTudo=!ctTudo;c.replaceWith(produtosContatos(produtos))}}));
  return c;
}
function tabela(titulo,itens,nomes){
  const c=el('section',{class:'c ct-bloco'},el('h2',{text:titulo}));
  if(!itens.length){c.append(el('p',{class:'ct-nada',text:'Nenhuma visita neste período.'}));return c}
  c.append(el('table',{class:'ct-tab'},
    el('thead',{},el('tr',{},el('td'),el('th',{scope:'col',text:'Visitas'}),el('th',{scope:'col',text:'Contatos'}))),
    el('tbody',{},...itens.map(x=>el('tr',{},el('th',{scope:'row',text:nomes[x.id]||x.id}),el('td',{text:num(x.visitas)}),el('td',{text:num(x.cliques)}))))));
  return c;
}
