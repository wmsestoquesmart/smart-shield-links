/* ---------- Parceiros (cadastros do site) ---------- */
const STATUS_P=[
  ['novo','Novo','#FF4000','Acabou de se cadastrar'],
  ['em_contato','Em contato','#2F6FED','Estamos conversando'],
  ['fechado','Fechado','#1E9E5A','Virou parceiro'],
  ['descartado','Descartado','#9A9A9A','Não vai seguir']
];
const STP=Object.fromEntries(STATUS_P.map(([v,n,c,d])=>[v,{n,c,d}]));
const NOME_INTERESSE={aluguel:'Aluguel de máquina',venda:'Compra de máquina',insumos:'Insumos'};
let parc=[],pcFiltro='todos',pcTermo='';

ABAS.parceiros={
  nome:'Parceiros',titulo:'Quem quer vender Smart Shield.',sub:'Lojistas que se cadastraram pelo site. Chame no WhatsApp e acompanhe cada conversa.',
  resumo:()=>parc.length?[[parc.length,parc.length===1?'cadastro':'cadastros'],[parc.filter(p=>p.status==='novo').length,'para responder'],[parc.filter(p=>p.status==='fechado').length,parc.filter(p=>p.status==='fechado').length===1?'fechado':'fechados']]:[],
  carregar:carregarParceiros,
  limpar:()=>{parc=[];pcFiltro='todos';pcTermo='';$('#pc-busca').value='';$('#pc-lista').replaceChildren();$('#pc-chips').replaceChildren()}
};

async function carregarParceiros(){
  const b=$('#pc-atu');b.disabled=true;
  const {data,error}=await sb.from('site_parceiros').select('*').order('criado_em',{ascending:false}).limit(2000);
  b.disabled=false;
  if(error){$('#pc-lista').replaceChildren(el('div',{class:'empty'},el('b',{text:'Não foi possível carregar'}),'Verifique a internet e toque em Atualizar.'));return}
  parc=data;desenharParceiros();
}
$('#pc-atu').addEventListener('click',carregarParceiros);
$('#pc-busca').addEventListener('input',e=>{pcTermo=e.target.value;desenharParceiros()});

function chipsParceiros(){
  const n={todos:parc.length};STATUS_P.forEach(([v])=>n[v]=parc.filter(p=>p.status===v).length);
  $('#pc-chips').replaceChildren(...[['todos','Todos',null],...STATUS_P].map(([v,nome,cor])=>{
    const c=el('button',{class:'chip',type:'button','aria-pressed':String(pcFiltro===v),onclick:()=>{pcFiltro=v;desenharParceiros()}});
    if(cor){const d=el('span',{class:'dot'});d.style.setProperty('--c',cor);c.append(d)}
    c.append(nome,el('i',{text:String(n[v])}));return c;
  }));
  if(abaAtual==='parceiros')abertura();
}

function desenharParceiros(){
  chipsParceiros();
  const q=semAcento(pcTermo.trim()),qd=pcTermo.replace(/\D/g,'');
  const lista=parc.filter(p=>(pcFiltro==='todos'||p.status===pcFiltro)&&(!q||semAcento(`${p.nome} ${p.cidade} ${p.estado} ${p.contato}`).includes(q)||(qd.length>=3&&p.contato.replace(/\D/g,'').includes(qd))));
  if(!lista.length){
    const vazio=!parc.length;
    $('#pc-lista').replaceChildren(el('div',{class:'empty'},el('b',{text:vazio?'Nenhum parceiro ainda':'Nada encontrado'}),vazio?'Os cadastros feitos em Seja um parceiro aparecem aqui.':'Tente outro nome, cidade ou status.'));
    return;
  }
  $('#pc-lista').replaceChildren(...lista.map(cartaoParceiro));
}

// contato pode ser telefone ou e-mail
function linkContato(p){
  const c=p.contato.trim();
  if(c.includes('@'))return {href:'mailto:'+encodeURIComponent(c).replace('%40','@'),texto:'E-mail',icone:'em'};
  let d=c.replace(/\D/g,'');
  if(d.length<10||d.length>13)return null;
  if(!(d.startsWith('55')&&d.length>=12))d='55'+d;
  const msg=`Olá, ${p.nome.split(' ')[0]}! Aqui é da Smart Shield. Recebemos seu cadastro para ser parceiro.`;
  return {href:`https://wa.me/${d}?text=${encodeURIComponent(msg)}`,texto:'WhatsApp',icone:'wa'};
}

function cartaoParceiro(p){
  const c=el('article',{class:'c','aria-label':p.nome});

  const dot=el('span',{class:'dot'});dot.style.setProperty('--c',STP[p.status].c);
  const rot=el('span',{text:STP[p.status].n});
  const stb=el('button',{class:'stb',type:'button','aria-haspopup':'listbox','aria-expanded':'false'},dot,rot,ico('chev'));
  const rotular=()=>stb.setAttribute('aria-label',`Status de ${p.nome}: ${STP[p.status].n}. Alterar`);
  rotular();
  const mudar=async novo=>{
    if(novo===p.status)return;
    stb.disabled=true;
    const {error}=await sb.from('site_parceiros').update({status:novo}).eq('id',p.id);
    stb.disabled=false;
    if(error){toast('Não foi possível mudar o status.');return}
    p.status=novo;dot.style.setProperty('--c',STP[novo].c);rot.textContent=STP[novo].n;rotular();chipsParceiros();toast(`${p.nome}: ${STP[novo].n}`);
    if(pcFiltro!=='todos'&&pcFiltro!==novo)setTimeout(desenharParceiros,600);
  };
  stb.addEventListener('click',()=>{if(aberto&&aberto.btn===stb)fechar(true);else abrirMenu(stb,p.status,mudar,STATUS_P,'Status do parceiro')});

  c.append(el('div',{class:'r1'},
    el('div',{},el('div',{class:'nm',text:p.nome}),el('div',{class:'meta'},el('b',{text:p.contato}),` · ${p.cidade}/${p.estado} · enviado ${quando(p.criado_em)}`)),
    el('div',{class:'st'},stb)
  ));

  // o que o parceiro quer
  const tags=el('div',{class:'tags'},...p.interesses.map(i=>el('span',{class:'pill',text:NOME_INTERESSE[i]||i})));
  const det=[];
  if(p.interesses.includes('aluguel')&&(p.aluguel_qtd||p.aluguel_prazo))det.push(['Aluguel',[p.aluguel_qtd,p.aluguel_prazo&&'prazo de '+p.aluguel_prazo].filter(Boolean).join(', ')]);
  if(p.interesses.includes('venda')&&(p.venda_qtd||p.venda_pagamento))det.push(['Compra',[p.venda_qtd,p.venda_pagamento].filter(Boolean).join(', ')]);
  if(p.interesses.includes('insumos')&&p.insumo_tipo?.length)det.push(['Insumos',p.insumo_tipo.join(', ')]);
  c.append(tags);
  if(det.length)c.append(el('div',{class:'det'},...det.map(([k,v])=>el('div',{},el('b',{text:k+': '}),v))));

  const lk=linkContato(p);
  const nb=el('button',{class:'btn soft sm'+(p.notas?' has-n':''),type:'button','aria-expanded':'false'},ico('nt'),'Anotações');
  const del=el('button',{class:'btn soft sm del',type:'button','aria-label':'Excluir '+p.nome},ico('del'),'Excluir');
  del.addEventListener('click',async()=>{
    if(!await confirmar(`${p.nome} sai da lista de parceiros para sempre. Não dá para desfazer.`,'Excluir parceiro?'))return;
    const {error}=await sb.from('site_parceiros').delete().eq('id',p.id);
    if(error){toast('Não foi possível excluir. Tente de novo.');return}
    parc=parc.filter(x=>x.id!==p.id);desenharParceiros();toast(`${p.nome} foi excluído.`);
  });
  c.append(el('div',{class:'acts'},...(lk?[el('a',{class:'btn sm',href:lk.href,target:'_blank',rel:'noopener'},ico(lk.icone),lk.texto)]:[]),nb,del));

  const ta=el('textarea',{class:'in','aria-label':'Anotações sobre '+p.nome,placeholder:'Escreva aqui o que a equipe precisa saber sobre este parceiro.',maxlength:'5000'});
  ta.value=p.notas||'';
  const s=el('span',{class:'s'});
  const box=el('div',{class:'nt'},ta,s);box.hidden=true;
  nb.addEventListener('click',()=>{box.hidden=!box.hidden;nb.setAttribute('aria-expanded',String(!box.hidden));if(!box.hidden)ta.focus()});
  let h,salvo=p.notas||'';
  const salvar=async()=>{
    clearTimeout(h);const v=ta.value.trim();if(v===salvo)return;
    s.textContent='Salvando…';
    const {error}=await sb.from('site_parceiros').update({notas:v||null}).eq('id',p.id);
    if(error){s.textContent='Não salvou. Verifique a internet e tente de novo.';return}
    salvo=v;p.notas=v||null;nb.classList.toggle('has-n',!!v);s.textContent='Salvo';
  };
  ta.addEventListener('input',()=>{s.textContent='';clearTimeout(h);h=setTimeout(salvar,900)});
  ta.addEventListener('blur',salvar);
  c.append(box);
  return c;
}
