/* ---------- Catálogo de produtos ---------- */
const SITE_BASE='https://smart-shield-zeta.vercel.app/';
const PASTA_FOTOS=SUPABASE_URL+'/storage/v1/object/public/produtos/';
const COR_SELO=['badge-comum','badge-destaque','badge-premium'];
const CATS={peliculas:'Películas',maquinas:'Máquinas',acessorios:'Acessórios'};
const TIPOS_FOTO={'image/webp':'webp','image/png':'png','image/jpeg':'jpg'};
let prods=[],prFiltro='todos',prTermo='',editando=null,fotoNova=null,fotoPrev=null;

ABAS.catalogo={
  nome:'Catálogo',titulo:'O que aparece no site.',sub:'Crie, edite e escolha quais produtos os clientes veem. As mudanças entram no site na hora.',
  resumo:()=>prods.length?[[prods.filter(p=>p.ativo).length,'no site'],[prods.filter(p=>!p.ativo).length,'fora do site'],[prods.filter(p=>p.ativo&&p.destaque).length,'na página inicial']]:[],
  carregar:carregarProdutos,
  limpar:()=>{prods=[];prFiltro='todos';prTermo='';$('#pr-busca').value='';$('#pr-lista').replaceChildren();$('#pr-chips').replaceChildren()}
};

// fotos antigas do site são caminhos como ./imagens/..., as novas ficam no Supabase
const urlFoto=u=>!u?'':/^https:\/\//.test(u)?u:SITE_BASE+u.replace(/^\.\//,'');
const nossaFoto=u=>typeof u==='string'&&u.startsWith(PASTA_FOTOS);
const nomeDaFoto=u=>u.slice(PASTA_FOTOS.length);

async function carregarProdutos(){
  const b=$('#pr-atu');b.disabled=true;
  const {data,error}=await sb.from('site_produtos').select('*').order('ordem',{ascending:true}).order('criado_em',{ascending:true}).limit(1000);
  b.disabled=false;
  if(error){$('#pr-lista').replaceChildren(el('div',{class:'empty'},el('b',{text:'Não foi possível carregar'}),'Verifique a internet e toque em Atualizar.'));return}
  prods=data;desenharProdutos();
}
$('#pr-atu').addEventListener('click',carregarProdutos);
$('#pr-busca').addEventListener('input',e=>{prTermo=e.target.value;desenharProdutos()});
$('#pr-novo').addEventListener('click',()=>abrirEditor(null));
// as portas do topo filtram a lista, como no site
for(const b of document.querySelectorAll('.porta'))b.addEventListener('click',()=>{prFiltro=b.dataset.cat;desenharProdutos();$('#p-catalogo').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});

function chipsProdutos(){
  const n={todos:prods.length,inativos:prods.filter(p=>!p.ativo).length};
  Object.keys(CATS).forEach(k=>n[k]=prods.filter(p=>p.categoria===k).length);
  const itens=[['todos','Todos'],...Object.entries(CATS),['inativos','Fora do site']];
  $('#pr-chips').replaceChildren(...itens.map(([v,nome])=>{
    const c=el('button',{class:'chip',type:'button','aria-pressed':String(prFiltro===v),onclick:()=>{prFiltro=v;desenharProdutos()}});
    c.append(nome,el('i',{text:String(n[v])}));return c;
  }));
  if(abaAtual==='catalogo')abertura();
}

function desenharProdutos(){
  chipsProdutos();
  const q=semAcento(prTermo.trim());
  const lista=prods.filter(p=>(prFiltro==='todos'||(prFiltro==='inativos'?!p.ativo:p.categoria===prFiltro))&&(!q||semAcento(`${p.nome} ${p.id} ${p.badge||''}`).includes(q)));
  if(!lista.length){
    const vazio=!prods.length;
    $('#pr-lista').replaceChildren(el('div',{class:'empty'},el('b',{text:vazio?'Nenhum produto cadastrado':'Nada encontrado'}),vazio?'Toque em Novo produto para começar.':'Tente outro nome ou filtro.'));
    return;
  }
  $('#pr-lista').replaceChildren(...lista.map(cartaoProduto));
}

function cartaoProduto(p){
  const c=el('article',{class:'c pr'+(p.ativo?'':' inativo'),'aria-label':p.nome});
  const img=el('img',{alt:'',loading:'lazy'});img.src=urlFoto(p.imagem);
  const palco=el('div',{class:'foto-p'},img);
  if(!p.ativo)palco.append(el('span',{class:'lugar off',text:'Fora do site'}));
  else if(p.destaque)palco.append(el('span',{class:'lugar',text:'No início'}));
  c.append(palco,el('div',{class:'pr-i'},
    ...(p.badge?[el('div',{class:'selo '+(COR_SELO.includes(p.badge_class)?p.badge_class:''),text:p.badge})]:[]),
    el('h3',{class:'nm',text:p.nome}),
    el('p',{class:'desc',text:p.descricao}),
    el('div',{class:'meta',text:CATS[p.categoria]||p.categoria})));

  const sw=el('button',{class:'sw',type:'button',role:'switch','aria-checked':String(p.ativo),'aria-label':`Produto ${p.nome} ativo no site`},el('i'),el('span',{text:p.ativo?'No site':'Fora do site'}));
  sw.addEventListener('click',async()=>{
    const novo=!p.ativo;sw.disabled=true;
    const {error}=await sb.from('site_produtos').update({ativo:novo}).eq('id',p.id);
    sw.disabled=false;
    if(error){toast('Não foi possível mudar. Tente de novo.');return}
    p.ativo=novo;toast(novo?`${p.nome} voltou ao site.`:`${p.nome} saiu do site.`);desenharProdutos();
  });
  const ed=el('button',{class:'btn ed',type:'button','aria-label':'Editar '+p.nome},ico('nt'),'Editar produto');
  ed.addEventListener('click',()=>abrirEditor(p));
  const del=el('button',{class:'btn soft sm del',type:'button','aria-label':'Excluir '+p.nome},ico('del'));
  del.addEventListener('click',()=>excluirProduto(p));
  c.append(el('div',{class:'pr-a'},ed,sw,del));
  return c;
}

async function excluirProduto(p){
  if(!await confirmar(`${p.nome} sai do site e do painel para sempre. Não dá para desfazer. Se for só para esconder por um tempo, use a chave "No site".`,'Excluir produto?'))return;
  const {error}=await sb.from('site_produtos').delete().eq('id',p.id);
  if(error){toast('Não foi possível excluir. Tente de novo.');return}
  if(nossaFoto(p.imagem))sb.storage.from('produtos').remove([nomeDaFoto(p.imagem)]);
  prods=prods.filter(x=>x.id!==p.id);desenharProdutos();toast(`${p.nome} foi excluído.`);
}

/* ---------- Editor ---------- */
const pdlg=$('#pdlg');
const slug=t=>t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48);
const contador=(campo,alvo)=>{const f=()=>{$(alvo).textContent=`${$(campo).value.length}/${$(campo).maxLength}`};$(campo).addEventListener('input',f);f()};
contador('#pf-desc','#pf-desc-c');contador('#pf-sub','#pf-sub-c');

function linhaLista(tipo,dados={}){
  const x=el('button',{class:'x',type:'button','aria-label':'Remover'},'×');
  const campos=tipo==='feat'
    ?el('div',{class:'campos'},el('input',{class:'in',placeholder:'Título (ex.: Mais proteção)',maxlength:'80','aria-label':'Título do diferencial'}),el('textarea',{class:'in',placeholder:'Explicação curta',maxlength:'300',rows:'2','aria-label':'Texto do diferencial'}))
    :el('div',{class:'campos dois'},el('input',{class:'in',placeholder:'Nome (ex.: Resistência)',maxlength:'60','aria-label':'Nome do indicador'}),el('input',{class:'in',type:'number',min:'0',max:'100',step:'1',inputmode:'numeric',placeholder:'0–100','aria-label':'Valor de 0 a 100'}));
  const ent=campos.querySelectorAll('input,textarea');
  if(tipo==='feat'){ent[0].value=dados.titulo||'';ent[1].value=dados.texto||''}
  else{ent[0].value=dados.nome||'';ent[1].value=dados.valor??''}
  const linha=el('div',{class:'lin'},campos,x);
  x.addEventListener('click',()=>linha.remove());
  return linha;
}
$('#pf-feat-add').addEventListener('click',()=>{if($('#pf-feat').children.length>=8){toast('No máximo 8 diferenciais.');return}const l=linhaLista('feat');$('#pf-feat').append(l);l.querySelector('input').focus()});
$('#pf-stat-add').addEventListener('click',()=>{if($('#pf-stat').children.length>=8){toast('No máximo 8 indicadores.');return}const l=linhaLista('stat');$('#pf-stat').append(l);l.querySelector('input').focus()});

function mostrarFoto(src){const i=$('#pf-img');if(src){i.src=src;i.hidden=false}else{i.removeAttribute('src');i.hidden=true}}
function soltarPrev(){if(fotoPrev){URL.revokeObjectURL(fotoPrev);fotoPrev=null}}
$('#pf-file').addEventListener('change',()=>{
  const f=$('#pf-file').files[0];soltarPrev();fotoNova=null;$('#pf-err').textContent='';
  if(!f){mostrarFoto(editando?urlFoto(editando.imagem):'');return}
  if(!TIPOS_FOTO[f.type]){$('#pf-err').textContent='Envie a foto em WEBP, PNG ou JPG.';$('#pf-file').value='';mostrarFoto(editando?urlFoto(editando.imagem):'');return}
  if(f.size>2*1024*1024){$('#pf-err').textContent='A foto passa de 2 MB. Reduza e tente de novo.';$('#pf-file').value='';mostrarFoto(editando?urlFoto(editando.imagem):'');return}
  fotoNova=f;fotoPrev=URL.createObjectURL(f);mostrarFoto(fotoPrev);
});

let idManual=false;
$('#pf-id').addEventListener('input',()=>{idManual=true});
$('#pf-nome').addEventListener('input',()=>{if(!editando&&!idManual)$('#pf-id').value=slug($('#pf-nome').value)});

function abrirEditor(p){
  editando=p;fotoNova=null;idManual=false;soltarPrev();$('#pf-err').textContent='';$('#pf-file').value='';
  $('#pdlg-t').textContent=p?'Editar produto':'Novo produto';
  $('#pf-nome').value=p?.nome||'';
  $('#pf-cat').value=p?.categoria||'peliculas';
  $('#pf-id').value=p?.id||'';$('#pf-id').readOnly=!!p;
  $('#pf-id-d').hidden=!!p;
  $('#pf-badge').value=p?.badge||'';
  $('#pf-cor').value=p?.badge_class||'badge-comum';
  $('#pf-desc').value=p?.descricao||'';$('#pf-sub').value=p?.subtitulo||'';
  $('#pf-cbtn').value=p?.cta_botao||'Solicitar Informações';
  $('#pf-ctit').value=p?.cta_titulo||'';
  $('#pf-ord').value=p?p.ordem:(prods.reduce((m,x)=>Math.max(m,x.ordem),0)+10);
  $('#pf-dest').checked=!!p?.destaque;$('#pf-ativo').checked=p?p.ativo:true;
  $('#pf-feat').replaceChildren(...(p?.features||[]).map(f=>linhaLista('feat',f)));
  $('#pf-stat').replaceChildren(...(p?.stats||[]).map(s=>linhaLista('stat',s)));
  mostrarFoto(p?urlFoto(p.imagem):'');
  $('#pf-desc').dispatchEvent(new Event('input'));$('#pf-sub').dispatchEvent(new Event('input'));
  $('.pd-b').scrollTop=0;
  pdlg.showModal();$('#pf-nome').focus();
}
function fecharEditor(){soltarPrev();pdlg.close()}
$('#pf-x').addEventListener('click',fecharEditor);$('#pf-cancel').addEventListener('click',fecharEditor);

function coletar(){
  const t=id=>$(id).value.trim();
  const erro=(m,campo)=>{$('#pf-err').textContent=m;if(campo)$(campo).focus();return null};
  const nome=t('#pf-nome'),id=t('#pf-id'),desc=t('#pf-desc');
  if(nome.length<2)return erro('Informe o nome do produto.','#pf-nome');
  if(!/^[a-z0-9][a-z0-9-]{1,48}$/.test(id))return erro('O código precisa ter de 2 a 49 letras minúsculas, números ou hífen.','#pf-id');
  if(!editando&&prods.some(p=>p.id===id))return erro('Já existe um produto com este código. Mude o código.','#pf-id');
  if(desc.length<2)return erro('Escreva a descrição curta.','#pf-desc');
  if(!editando&&!fotoNova)return erro('Escolha a foto do produto.','#pf-file');
  const ordem=parseInt($('#pf-ord').value,10);
  if(!Number.isInteger(ordem)||ordem<0||ordem>9999)return erro('A posição precisa ser um número de 0 a 9999.','#pf-ord');
  const botao=t('#pf-cbtn');if(botao.length<2)return erro('Informe o texto do botão.','#pf-cbtn');
  const features=[];
  for(const l of $('#pf-feat').children){const [a,b]=l.querySelectorAll('input,textarea');const ti=a.value.trim(),tx=b.value.trim();
    if(!ti&&!tx)continue;if(!ti||!tx)return erro('Cada diferencial precisa de título e explicação.',ti?'#pf-feat textarea':'#pf-feat input');features.push({titulo:ti,texto:tx})}
  const stats=[];
  for(const l of $('#pf-stat').children){const [a,b]=l.querySelectorAll('input');const nm=a.value.trim(),v=b.value.trim();
    if(!nm&&!v)continue;const n=Number(v);if(!nm||v===''||!Number.isInteger(n)||n<0||n>100)return erro('Cada indicador precisa de nome e um valor inteiro de 0 a 100.','#pf-stat input');stats.push({nome:nm,valor:n})}
  return {id,dados:{nome,categoria:$('#pf-cat').value,descricao:desc,subtitulo:t('#pf-sub')||null,badge:t('#pf-badge')||null,badge_class:$('#pf-cor').value,
    destaque:$('#pf-dest').checked,ativo:$('#pf-ativo').checked,cta_titulo:t('#pf-ctit')||null,cta_botao:botao,features,stats,ordem}};
}

$('#pf').addEventListener('submit',async e=>{
  e.preventDefault();$('#pf-err').textContent='';
  const r=coletar();if(!r)return;
  const b=$('#pf-save');b.disabled=true;b.textContent='Salvando…';
  let enviada=null;
  try{
    const dados=r.dados;
    if(fotoNova){
      const nomeArq=`${r.id}-${Date.now()}.${TIPOS_FOTO[fotoNova.type]}`;
      const up=await sb.storage.from('produtos').upload(nomeArq,fotoNova,{contentType:fotoNova.type,upsert:false});
      if(up.error)throw new Error('foto');
      enviada=nomeArq;dados.imagem=PASTA_FOTOS+nomeArq;
    }
    const q=editando?sb.from('site_produtos').update(dados).eq('id',editando.id):sb.from('site_produtos').insert({id:r.id,...dados});
    const {data,error}=await q.select().single();
    if(error){const e2=new Error('banco');e2.code=error.code;throw e2}
    if(fotoNova&&editando&&nossaFoto(editando.imagem))sb.storage.from('produtos').remove([nomeDaFoto(editando.imagem)]);
    const i=prods.findIndex(x=>x.id===data.id);
    if(i>=0)prods[i]=data;else prods.push(data);
    prods.sort((a,b)=>a.ordem-b.ordem||a.criado_em.localeCompare(b.criado_em));
    toast(editando?`${data.nome} foi atualizado.`:`${data.nome} foi criado.`);
    fecharEditor();desenharProdutos();
  }catch(err){
    if(enviada)sb.storage.from('produtos').remove([enviada]);
    $('#pf-err').textContent=err.message==='foto'?'Não foi possível enviar a foto. Verifique a internet e tente de novo.'
      :err.code==='23505'?'Já existe um produto com este código. Mude o código.'
      :'Não foi possível salvar. Confira os campos e tente de novo.';
  }
  b.disabled=false;b.textContent='Salvar';
});
