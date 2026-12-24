/* Pacotes da Pelo Mundo: lê data/lista.json (cards) e data/pacotes.json (roteiro completo).
   Os dois arquivos são gerados por atualizar_pacotes.py todo dia 5. */
var PM = (function(){
  var WA = "5521995194597";
  var MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function num(v){ return v.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function preco(a){
    if(!a) return "";
    var sim = {BRL:"R$",USD:"USD",EUR:"€"}[a.moeda] || a.moeda;
    return sim + " " + num(a.valor);
  }
  function data(iso, txt){
    if(!iso) return txt || "";
    var p = iso.split("-");
    return parseInt(p[2],10) + " de " + MESES[parseInt(p[1],10)-1] + " de " + p[0];
  }
  function dataCurta(iso){
    var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0];
  }
  function nacional(p){ return (p.regioes || []).indexOf("Brasil") > -1; }
  function wa(msg){ return "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg); }

  function card(p){
    var inc = (p.incluso || []).slice(0,2).map(function(i){ return "<li>" + esc(i.replace(/;\s*$/,"")) + "</li>"; }).join("");
    var taxa = p.a_partir_de && p.a_partir_de.moeda !== "BRL" ? ", sem taxas" : "";
    return '<article class="pk">' +
      '<a class="foto" href="pacote.html?p=' + encodeURIComponent(p.slug) + '" tabindex="-1" aria-hidden="true">' +
        '<img src="' + esc(p.imagem) + '" loading="lazy" alt="' + esc(p.titulo) + '">' +
        '<span class="tag">' + (nacional(p) ? "Brasil" : "Internacional") + '</span></a>' +
      '<div class="corpo">' +
        '<h3>' + esc(p.titulo) + '</h3>' +
        '<p class="meta">Saída em ' + esc(data(p.saida_iso, p.saida)) + (p.subtitulo ? " · " + esc(p.subtitulo) : "") + '</p>' +
        '<ul>' + inc + '</ul>' +
        '<div class="preco"><div><small>a partir de</small><strong>' + preco(p.a_partir_de) + '</strong>' +
          '<span class="por">por pessoa em apto duplo' + taxa + '</span></div>' +
          '<a class="btn btn-dark" href="pacote.html?p=' + encodeURIComponent(p.slug) + '">Ver roteiro</a></div>' +
      '</div></article>';
  }

  /* pacote cuja saída já passou some do site sozinho, mesmo antes da atualização do dia 5 */
  function carrega(url){
    return fetch(url, {cache:"no-cache"}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(d){
      var h = new Date(), hoje = h.getFullYear() + "-" + ("0" + (h.getMonth()+1)).slice(-2) + "-" + ("0" + h.getDate()).slice(-2);
      d.pacotes = d.pacotes.filter(function(p){ return !p.saida_iso || p.saida_iso > hoje; });
      return d;
    });
  }

  function home(gridId, totalId, atualId){
    var grid = document.getElementById(gridId);
    carrega("data/lista.json").then(function(d){
      var lim = new Date(Date.now() + 14*864e5).toISOString().slice(0,10);
      var futuros = d.pacotes.filter(function(p){ return (p.saida_iso || "9999") >= lim; });
      /* os mais baratos, um por destino (sem isso os 3 internacionais seriam Buenos Aires) */
      futuros = futuros.filter(function(p){ return p.a_partir_de; })
        .sort(function(a,b){ return a.a_partir_de.valor - b.a_partir_de.valor; });
      var vistos = {}, inter = [], br = [];
      futuros.forEach(function(p){
        var k = (p.regioes || []).slice(-1)[0] || p.destino;
        if(k === "Chile") k = "Santiago"; /* a NewIt marca Santiago dos dois jeitos */
        if(vistos[k]) return; vistos[k] = 1;
        (nacional(p) ? br : inter).push(p);
      });
      var escolha = inter.slice(0,3).concat(br.slice(0,3));
      grid.innerHTML = escolha.map(card).join("") || '<p class="pk-vazio">Novos pacotes em breve.</p>';
      if(totalId) document.getElementById(totalId).textContent = "(" + d.pacotes.length + ")";
      if(atualId) document.getElementById(atualId).textContent = "Valores atualizados em " + dataCurta(d.atualizado_em) + ", sujeitos a disponibilidade.";
    }).catch(function(){ grid.innerHTML = '<p class="pk-vazio">Não foi possível carregar os pacotes agora. <a href="pacotes.html">Ver todos</a>.</p>'; });
  }

  function lista(){
    var grid = document.getElementById("pk-lista"), q = document.getElementById("pk-q"),
        reg = document.getElementById("pk-reg"), mes = document.getElementById("pk-mes"), n = document.getElementById("pk-n");
    carrega("data/lista.json").then(function(d){
      document.getElementById("pk-atual").textContent = "Valores atualizados em " + dataCurta(d.atualizado_em) + ", sujeitos a disponibilidade.";
      var meses = {};
      d.pacotes.forEach(function(p){ if(p.saida_iso) meses[p.saida_iso.slice(0,7)] = 1; });
      Object.keys(meses).sort().forEach(function(m){
        var p = m.split("-"), o = document.createElement("option");
        o.value = m; o.textContent = MESES[parseInt(p[1],10)-1].replace(/^./, function(c){ return c.toUpperCase(); }) + " de " + p[0];
        mes.appendChild(o);
      });
      var params = new URLSearchParams(location.search);
      if(params.get("q")) q.value = params.get("q");
      function norm(s){ return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""); }
      function filtra(){
        var t = norm(q.value.trim()), r = reg.value, m = mes.value;
        var res = d.pacotes.filter(function(p){
          if(r === "br" && !nacional(p)) return false;
          if(r === "int" && nacional(p)) return false;
          if(m && (p.saida_iso || "").slice(0,7) !== m) return false;
          if(t && norm([p.titulo, p.destino, p.subtitulo].concat(p.regioes || []).join(" ")).indexOf(t) < 0) return false;
          return true;
        });
        n.textContent = res.length + (res.length === 1 ? " pacote" : " pacotes");
        grid.innerHTML = res.map(card).join("") || '<p class="pk-vazio">Nenhum pacote com esse filtro. Fale com a Izabella: ela monta a viagem sob medida.</p>';
      }
      [q, reg, mes].forEach(function(el){ el.addEventListener("input", filtra); });
      filtra();
    }).catch(function(){ grid.innerHTML = '<p class="pk-vazio">Não foi possível carregar os pacotes agora.</p>'; });
  }

  function detalhe(){
    var alvo = document.getElementById("pacote");
    var slug = new URLSearchParams(location.search).get("p");
    carrega("data/pacotes.json").then(function(d){
      var p = d.pacotes.filter(function(x){ return x.slug === slug; })[0];
      if(!p){
        alvo.innerHTML = '<section><div class="wrap"><h2>Este pacote não está mais disponível.</h2><p class="sub">Ele pode ter esgotado ou saído do ar. <a href="pacotes.html">Veja os pacotes à venda</a> ou fale com a Izabella.</p></div></section>';
        return;
      }
      document.title = p.titulo + ", saída em " + data(p.saida_iso, p.saida) + " | Pelo Mundo Viagens";
      var desc = "Pacote " + p.titulo + " com saída em " + data(p.saida_iso, p.saida) + ", a partir de " + preco(p.a_partir_de) + " por pessoa. Veja roteiro, hotéis e o que está incluso.";
      document.querySelector('meta[name="description"]').setAttribute("content", desc);
      var can = document.createElement("link"); can.rel = "canonical";
      can.href = "https://pelomundoviagens.com/pacote.html?p=" + encodeURIComponent(p.slug); document.head.appendChild(can);
      var msg = "Oi, Izabella! Quero saber do pacote " + p.titulo + ", saída em " + data(p.saida_iso, p.saida) + ".";
      flut.href = wa(msg);
      var inc = (p.incluso || []).map(function(i){ return "<li>" + esc(i.replace(/;\s*$/,"")) + "</li>"; }).join("");
      var gal = (p.galeria || []).slice(0,8).map(function(u){ return '<img src="' + esc(u) + '" loading="lazy" alt="" onerror="this.remove()">'; }).join("");
      var taxa = p.a_partir_de && p.a_partir_de.moeda !== "BRL" ? ", sem taxas" : "";
      alvo.innerHTML =
        '<div class="page-hero"><div class="bg"><img src="' + esc(p.imagem_topo || p.imagem) + '" alt=""></div><div class="wrap">' +
          '<a class="voltar" href="pacotes.html">← Todos os pacotes</a>' +
          '<div class="eyebrow">Saída em ' + esc(data(p.saida_iso, p.saida)) + '</div>' +
          '<h1>' + esc(p.titulo) + '</h1>' +
          (p.subtitulo && p.titulo.toLowerCase().indexOf(p.subtitulo.toLowerCase()) < 0 ? '<p class="lead">' + esc(p.subtitulo) + '</p>' : '') +
        '</div></div>' +
        '<section><div class="wrap pacote-layout"><div class="conteudo">' +
          (inc ? '<div class="kicker">O que está incluso</div><ul class="lista-check">' + inc + '</ul>' : '') +
          (gal ? '<h3>Fotos do destino</h3><div class="galeria">' + gal + '</div>' : '') +
          (p.roteiro_html.replace(/<[^>]+>/g,'').trim().length > 20 ? '<h3>Roteiro</h3>' + p.roteiro_html : '') +
          (p.precos_html ? '<h3>Preços, hotéis e voos</h3>' + p.precos_html : '') +
          (p.pagamento_html ? '<h3>Forma de pagamento</h3>' + p.pagamento_html : '') +
          '<p class="aviso">Valores atualizados em ' + dataCurta(d.atualizado_em) + ', por pessoa, sujeitos a disponibilidade e confirmação na reserva.</p>' +
        '</div><aside class="sticky-preco"><small>a partir de</small><strong>' + preco(p.a_partir_de) + '</strong>' +
          '<small>por pessoa em apto duplo' + taxa + '</small>' +
          '<a class="btn btn-coral" href="' + wa(msg) + '" target="_blank" rel="noopener">Reservar com a Izabella</a>' +
          '<p class="aviso">Você fala direto com a Izabella pelo WhatsApp. Ela confirma a disponibilidade e tira as dúvidas antes de reservar.</p>' +
        '</aside></div></section>';
    }).catch(function(){ alvo.innerHTML = '<section><div class="wrap"><p class="sub">Não foi possível carregar o pacote agora.</p></div></section>'; });
  }

  /* menu no celular */
  var bt = document.querySelector(".menu-bt"), menu = document.getElementById("menu");
  if(bt && menu){
    var abre = function(v){ menu.classList.toggle("aberto", v); bt.setAttribute("aria-expanded", v); bt.textContent = v ? "Fechar" : "Menu"; };
    bt.addEventListener("click", function(){ abre(!menu.classList.contains("aberto")); });
    menu.addEventListener("click", function(e){ if(e.target.closest("a")) abre(false); });
    document.addEventListener("keydown", function(e){ if(e.key === "Escape" && menu.classList.contains("aberto")){ abre(false); bt.focus(); } });
  }

  /* botão flutuante do WhatsApp, em todas as páginas */
  var flut = document.createElement("a");
  flut.className = "wpp"; flut.target = "_blank"; flut.rel = "noopener";
  flut.setAttribute("aria-label", "Falar com a Izabella no WhatsApp");
  flut.href = wa(/caravana-turquia/.test(location.pathname) ? "Oi, Izabella! Quero participar da caravana para a Turquia em maio de 2027." : "Oi, Izabella! Vim pelo site e quero conversar sobre uma viagem.");
  flut.innerHTML = '<span>Fale com a Izabella</span><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';
  document.body.appendChild(flut);

  return {home:home, lista:lista, detalhe:detalhe, wa:wa};
})();
