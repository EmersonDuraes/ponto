(function(){
const $=id=>document.getElementById(id), CHAVE='ponto-equipe-demo';
const TIPOS=['Entrada','Saída para intervalo','Retorno do intervalo','Saída'];
let marcas=[], eu='', locais=[];
const CHAVE_L='ponto-equipe-locais';
function semSalvar(){$('status').textContent='Este navegador não permitiu salvar. Os registros somem ao fechar a página.';}
function carregar(){try{marcas=JSON.parse(localStorage.getItem(CHAVE))||[];locais=JSON.parse(localStorage.getItem(CHAVE_L))||[];}catch(e){semSalvar();}}
function salvar(){try{localStorage.setItem(CHAVE,JSON.stringify(marcas));}catch(e){semSalvar();}}
carregar();
const data=t=>new Date(t).toLocaleDateString('pt-BR');
const hora=t=>new Date(t).toLocaleTimeString('pt-BR');
function el(tag,texto,cls){const e=document.createElement(tag);if(texto!=null)e.textContent=texto;if(cls)e.className=cls;return e;}
function tabela(cab,linhas){const t=el('table'),h=t.insertRow();cab.forEach(c=>h.append(el('th',c)));linhas.forEach(l=>{const r=t.insertRow();l.forEach(c=>r.insertCell().textContent=c);});return t;}
// soma os períodos entre (Entrada ou Retorno) e (Saída para intervalo ou Saída)
function totalDia(lista){
 let inicio=null,soma=0,incompleto=false;
 lista.forEach(m=>{
  const abre=m.tipo===TIPOS[0]||m.tipo===TIPOS[2];
  if(abre){if(inicio!==null)incompleto=true;else inicio=m.t;}
  else if(inicio===null)incompleto=true;
  else{soma+=(Math.floor(m.t/1000)-Math.floor(inicio/1000))*1000;inicio=null;}
 });
 const min=Math.floor(soma/60000);
 return Math.floor(min/60)+'h'+String(min%60).padStart(2,'0')+(inicio!==null||incompleto?' (há marcação sem par: conferir)':'');
}
// distância em metros entre dois pontos (fórmula de haversine)
function distancia(a,b){const r=x=>x*Math.PI/180,h=Math.sin(r(b.lat-a.lat)/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lon-a.lon)/2)**2;return 12742000*Math.asin(Math.sqrt(h));}
// considera a margem de erro do aparelho
function avaliar(pos){
 const base={lat:pos.latitude,lon:pos.longitude,margem:Math.round(pos.accuracy)};
 if(!locais.length)return Object.assign(base,{sit:'Sem local cadastrado'});
 const lista=locais.map(l=>({l,d:distancia(base,l)})).sort((a,b)=>a.d-b.d);
 const dentro=lista.find(x=>x.d+base.margem<=x.l.raio);
 const talvez=lista.find(x=>x.d-base.margem<=x.l.raio);
 const x=dentro||talvez||lista[0];
 return Object.assign(base,{sit:dentro?'Dentro da área':talvez?'A confirmar':'Fora da área',local:x.l.nome,end:x.l.end,dist:Math.round(x.d)});
}
function posicao(ok,falha){
 if(!navigator.geolocation)return falha('navegador sem suporte');
 navigator.geolocation.getCurrentPosition(p=>ok(p.coords),e=>falha(e.code===1?'permissão negada':e.code===3?'tempo esgotado':'posição indisponível'),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
}
function resumo(g){
 if(!g)return 'Localização não obtida';
 if(g.erro)return 'Não confirmada ('+g.erro+')';
 let t=g.sit;
 if(g.local)t+=(g.sit==='Dentro da área'?': ':' · local mais próximo: ')+g.local+' ('+g.end+') · '+g.dist+' m do ponto cadastrado';
 return t+' · margem de erro '+g.margem+' m';
}
function linkMapa(g){const a=el('a','Ver no mapa');a.href='https://www.google.com/maps?q='+encodeURIComponent(g.lat+','+g.lon);a.target='_blank';a.rel='noopener noreferrer';return a;}
function blocoMapa(m,titulo){
 const d=el('div',null,'comprovante');d.append(el('strong',titulo+' · '+data(m.t)+' às '+hora(m.t)));
 const g=m.geo;
 if(!g||g.erro){d.append(el('small','Mapa indisponível: localização não obtida.'));return d;}
 const f=el('iframe',null,'mapa'),k=0.003,caixa=[g.lon-k,g.lat-k,g.lon+k,g.lat+k].join(',');
 f.title='Mapa: '+titulo;f.loading='lazy';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups');
 f.src='https://www.openstreetmap.org/export/embed.html?bbox='+encodeURIComponent(caixa)+'&layer=mapnik&marker='+encodeURIComponent(g.lat+','+g.lon);
 d.append(el('div',g.sit==='Dentro da área'?'Endereço do local cadastrado: '+g.end:'Endereço não confirmado para esta marcação.'),f,el('small','Coordenadas: '+g.lat+', '+g.lon),el('small','Posição aproximada (margem de erro de '+g.margem+' m). Se o mapa não aparecer, use o link.'),linkMapa(g));
 return d;
}
// mapa da marcação; na saída, mostra também a entrada correspondente do mesmo dia
function mapas(m){
 const d=el('div',null,'comprovante');
 if(m.tipo===TIPOS[3]){
  const ent=marcas.filter(x=>x.nome.toLowerCase()===m.nome.toLowerCase()&&data(x.t)===data(m.t)&&x.t<=m.t&&x.n<m.n&&(x.tipo===TIPOS[0]||x.tipo===TIPOS[3])).pop();
  if(ent&&ent.tipo===TIPOS[0])d.append(blocoMapa(ent,'Local da entrada'));
 }
 const nomes=['Local da entrada','Local da saída para intervalo','Local do retorno do intervalo','Local da saída'];
 d.append(blocoMapa(m,nomes[TIPOS.indexOf(m.tipo)]));
 return d;
}
function botaoImprimir(alvo){
 const b=el('button','Imprimir comprovante','imprimir');b.type='button';
 b.onclick=()=>{
  limparImpressao();
  for(let n=alvo;n!==document.body;n=n.parentElement)[...n.parentElement.children].forEach(x=>{if(x!==n)x.classList.add('fora-impressao');});
  window.print();
 };
 return b;
}
function limparImpressao(){document.querySelectorAll('.fora-impressao').forEach(x=>x.classList.remove('fora-impressao'));}
addEventListener('afterprint',limparImpressao);
function botaoComprovante(id){
 const d=el('div',null,'comprovante'),b=el('button','Ver comprovante com mapa','sec');b.type='button';let aberto=null;
 b.onclick=()=>{
  if(aberto){aberto.remove();aberto=null;b.textContent='Ver comprovante com mapa';return;}
  const m=marcas.find(x=>x.id===id);if(!m)return;
  aberto=el('div',null,'comprovante');
  aberto.append(el('strong','Comprovante simulado · Registro nº '+m.n),el('div',m.nome+' · '+m.tipo),el('div',data(m.t)+' às '+hora(m.t)),el('div',resumo(m.geo)),mapas(m),el('small','Sem assinatura digital e sem validade legal.'));
  aberto.append(botaoImprimir(aberto));
  d.append(aberto);b.textContent='Fechar comprovante';
 };
 d.append(b);return d;
}
function mostrarLocais(){
 const box=$('locais');box.textContent='';
 locais.forEach(l=>{const d=el('div',null,'total');const b=el('button','Remover','sec');b.type='button';b.onclick=()=>{carregar();locais=locais.filter(x=>x.id!==l.id);salvarLocais();mostrarLocais();};d.append(el('div',l.nome),el('small',l.end+' · raio de '+l.raio+' m '),b);box.append(d);});
 if(!locais.length)box.append(el('p','Nenhum local cadastrado.'));
}
function salvarLocais(){try{localStorage.setItem(CHAVE_L,JSON.stringify(locais));}catch(e){semSalvar();}}
function relogio(){const n=Date.now();$('relogio').textContent=hora(n);$('hoje').textContent=new Date(n).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});}
let diaAtual=new Date().toDateString();
setInterval(()=>{relogio();const d=new Date().toDateString();if(d!==diaAtual){diaAtual=d;sugerir();}},1000);relogio();
const minhas=()=>marcas.filter(m=>m.nome.toLowerCase()===eu.toLowerCase());
// cada marcação aparece uma única vez por dia, sempre na ordem de TIPOS
function proximo(){return TIPOS[minhas().filter(m=>data(m.t)===data(Date.now())).reduce((a,m)=>Math.max(a,TIPOS.indexOf(m.tipo)+1),0)];}
let travado=false;
function sugerir(){
 if(!eu)return;
 const p=proximo();
 $('tipo').textContent=p?'Próxima marcação: '+p:'Você já fez todas as marcações de hoje.';
 $('bater').textContent=p?'Registrar '+p:'Jornada de hoje concluída';
 $('bater').disabled=travado||!p;
}
function historico(){
 const box=$('telaHist');box.textContent='';box.append(el('h2','Meu histórico'));
 const dias=[...new Set(minhas().map(m=>data(m.t)))].reverse();
 if(!dias.length)box.append(el('p','Nenhuma marcação ainda.'));
 dias.forEach(d=>{const l=minhas().filter(m=>data(m.t)===d);box.append(el('strong',d),tabela(['Hora','Marcação','Nº'],l.map(m=>[hora(m.t),m.tipo,m.n])),el('div','Total trabalhado: '+totalDia(l),'total'));l.forEach(m=>{box.append(el('small','Registro nº '+m.n+' · '+m.tipo),botaoComprovante(m.id));});});
}
function aba(h){if(!h){carregar();sugerir();}$('telaBater').hidden=h;$('telaHist').hidden=!h;$('abaBater').className=h?'sec':'';$('abaHist').className=h?'':'sec';if(h){carregar();historico();}}
function painel(){
 mostrarLocais();
 const box=$('lista');box.textContent='';box.append(el('h2','Marcações'));
 if(!marcas.length)box.append(el('p','Nenhuma marcação ainda.'));
 [...marcas].reverse().forEach(m=>{
  const d=el('div',null,'marca '+(m.geo&&m.geo.sit==='Dentro da área'?'ok':'alerta'));
  d.append(el('strong','Nº '+m.n+' · '+m.nome),el('div',m.tipo+' · '+data(m.t)+' '+hora(m.t)),el('div',resumo(m.geo)));
  d.append(botaoComprovante(m.id));
  box.append(d);
 });
}
$('entrada').onsubmit=e=>{e.preventDefault();eu=$('nome').value.trim().replace(/\s+/g,' ');if(!eu)return;carregar();$('entrada').hidden=true;$('func').hidden=false;$('ola').textContent='Olá, '+eu;$('comp').hidden=true;aba(false);sugerir();};
$('gestorBtn').onclick=()=>{carregar();$('entrada').hidden=true;$('gestor').hidden=false;painel();};
document.querySelectorAll('.sair').forEach(b=>b.onclick=()=>{$('func').hidden=$('gestor').hidden=true;$('entrada').hidden=false;$('nome').value='';eu='';});
$('abaBater').onclick=()=>aba(false);$('abaHist').onclick=()=>aba(true);
$('bater').onclick=()=>{
 carregar();
 const tipo=proximo();
 if(travado||!tipo){sugerir();return;}
 // pausa curta para um toque duplo não registrar a marcação seguinte
 travado=true;setTimeout(()=>{travado=false;sugerir();},5000);
 const m={id:Date.now()+'-'+Math.random().toString(36).slice(2),n:marcas.reduce((a,x)=>Math.max(a,x.n),0)+1,nome:eu,tipo,t:Date.now(),geo:null};
 marcas.push(m);salvar();
 const c=$('comp');c.textContent='';c.hidden=false;
 const onde=el('div','Localização: consultando...');
 c.append(el('h2','✓ Comprovante simulado'),el('div','Registro nº '+m.n),el('div','Funcionário: '+m.nome),el('div','Marcação: '+m.tipo),el('div','Data e hora do aparelho: '+data(m.t)+' às '+hora(m.t)),onde,el('small','Sem assinatura digital e sem validade legal.'));
 sugerir();
 const anexar=g=>{carregar();const r=marcas.find(x=>x.id===m.id);if(r){r.geo=g;salvar();}onde.textContent='Localização: '+resumo(g);if(r)onde.after(mapas(r));if(onde.isConnected)c.append(botaoImprimir(c));if(!$('gestor').hidden)painel();};
 posicao(p=>{carregar();anexar(avaliar(p));},erro=>anexar({erro}));
};
$('aqui').onclick=()=>{$('lMsg').textContent='Consultando sua posição...';posicao(p=>{$('lCoord').value=p.latitude.toFixed(6)+', '+p.longitude.toFixed(6);$('lMsg').textContent='Posição preenchida. Margem de erro: '+Math.round(p.accuracy)+' m.';},e=>{$('lMsg').textContent='Não foi possível obter a posição: '+e+'.';});};
$('novoLocal').onsubmit=e=>{
 e.preventDefault();
 const c=$('lCoord').value.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*$/),nome=$('lNome').value.trim(),[rua,num,bairro,cidade]=['lRua','lNum','lBairro','lCidade'].map(i=>$(i).value.trim()),uf=$('lUF').value;
 if(!c||Math.abs(+c[1])>90||Math.abs(+c[2])>180){$('lMsg').textContent='Confira as coordenadas. Use ponto nas casas decimais.';return;}
 if(!nome||!rua||!num||!bairro||!cidade||!uf)return;
 const end=rua+', '+num+' - '+bairro+', '+cidade+' - '+uf;
 carregar();locais.push({id:String(Date.now()),nome,end,lat:+c[1],lon:+c[2],raio:+$('lRaio').value});salvarLocais();
 $('novoLocal').reset();$('lMsg').textContent='Local cadastrado.';mostrarLocais();
};
$('exportar').onclick=()=>{
 carregar();
 const campo=v=>{let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const linhas=[['Registro','Funcionário','Data','Hora','Marcação','Situação do local','Coordenadas'],...marcas.map(m=>[m.n,m.nome,data(m.t),hora(m.t),m.tipo,resumo(m.geo),m.geo&&!m.geo.erro?'lat '+m.geo.lat+' / lon '+m.geo.lon:''])];
 const a=el('a');a.href=URL.createObjectURL(new Blob(['﻿'+linhas.map(l=>l.map(campo).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='ponto-teste.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('limpar').onclick=()=>{if(confirm('Apagar todos os registros de teste deste navegador?')){marcas=[];salvar();painel();}};
addEventListener('storage',()=>{carregar();sugerir();if(!$('gestor').hidden)painel();});
})();
