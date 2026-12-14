/* Área do Cliente: André Felipe - Design & Code */
(function () {
  var FN = 'https://zhcqrctsdvrouqbuwzsm.supabase.co/functions/v1/cliente';
  var KEY = 'sb_publishable_2T78YWB3euh_t1T-kcOgtg_3MiOrYez';
  var WA = 'https://wa.me/5511924955997?text=';
  var TK = 'afc_tok', TE = 'afc_exp', ID = 'afc_id';
  var $ = function (s) { return document.querySelector(s); };
  var root = $('#ac-app');
  var ST = {
    proposta: ['Proposta enviada', ''], aguardando_sinal: ['Aguardando o sinal', 'wait'], em_andamento: ['Em produção', ''],
    aguardando_aprovacao: ['Aguardando sua aprovação', 'wait'], em_alteracao: ['Em alteração', ''], aprovado: ['Aprovado', 'done'],
    entregue: ['Entregue', 'done'], encerrado: ['Encerrado', 'done']
  };
  var ENT = ['entregue', 'encerrado'];

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }
  function brl(v) { return v == null ? 'A combinar' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function data(d) { if (!d) return ''; var x = d.length === 10 ? new Date(d + 'T12:00:00') : new Date(d); return x.toLocaleDateString('pt-BR'); }
  function dataHora(d) { var x = new Date(d); return x.toLocaleDateString('pt-BR') + ' às ' + x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function msg(cls, t) { return h('p', { class: 'msg ' + cls, role: cls === 'err' ? 'alert' : 'status', text: t }); }

  async function call(acao, extra) {
    var body = Object.assign({ acao: acao, token: localStorage.getItem(TK) || '' }, extra || {});
    var r, j;
    try {
      r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify(body) });
      j = await r.json();
    } catch (e) { throw new Error('Não consegui me conectar. Confira a sua internet e tente de novo.'); }
    if (r.status === 401 && j.erro === 'sessao') { sair(true); throw new Error('Sua sessão terminou. Entre de novo.'); }
    if (!r.ok) throw new Error(j.erro || 'Algo deu errado. Tente de novo.');
    return j;
  }
  function logado() {
    var t = localStorage.getItem(TK), e = localStorage.getItem(TE);
    return t && e && new Date(e) > new Date();
  }
  function sair(silencioso) {
    if (!silencioso && localStorage.getItem(TK)) call('sair').catch(function () {});
    localStorage.removeItem(TK); localStorage.removeItem(TE);
    telaEntrar(silencioso ? 'Sua sessão terminou. Entre de novo.' : '');
  }

  // ---------- telas de entrada ----------
  function telaEntrar(aviso) {
    root.innerHTML = '';
    var inp = h('input', { id: 'ac-id', name: 'identificador', autocomplete: 'username', required: true, placeholder: 'E-mail, celular, CPF ou CNPJ', value: localStorage.getItem(ID) || '' });
    var out = h('div', { 'aria-live': 'polite' });
    var btn = h('button', { class: 'btn btn-wa', type: 'submit', text: 'Receber código no e-mail' });
    var f = h('form', { class: 'box', onsubmit: async function (ev) {
      ev.preventDefault(); out.innerHTML = ''; btn.disabled = true;
      try {
        var v = inp.value.trim(); localStorage.setItem(ID, v);
        var r = await call('solicitar_codigo', { identificador: v });
        telaCodigo(v, r.msg);
      } catch (e) { out.appendChild(msg('err', e.message)); }
      btn.disabled = false;
    } },
      h('h2', { text: 'Entrar' }),
      h('p', { class: 'muted', text: 'Digite o e-mail, o celular, o CPF ou o CNPJ que você usou no cadastro. Eu te mando um código de 6 números no e-mail cadastrado.' }),
      h('div', { class: 'fld' }, h('label', { for: 'ac-id', text: 'Seu dado de cadastro' }), inp),
      btn, out,
      aviso ? msg('info', aviso) : null);
    root.appendChild(f);
  }
  function telaCodigo(ident, info) {
    root.innerHTML = '';
    var inp = h('input', { id: 'ac-cod', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]{6}', required: true, placeholder: '000000' });
    var out = h('div', { 'aria-live': 'polite' });
    var btn = h('button', { class: 'btn btn-wa', type: 'submit', text: 'Entrar' });
    root.appendChild(h('form', { class: 'box', onsubmit: async function (ev) {
      ev.preventDefault(); out.innerHTML = ''; btn.disabled = true;
      try {
        var r = await call('verificar_codigo', { identificador: ident, codigo: inp.value });
        localStorage.setItem(TK, r.token); localStorage.setItem(TE, r.expira_em);
        carregar();
      } catch (e) { out.appendChild(msg('err', e.message)); btn.disabled = false; }
    } },
      h('h2', { text: 'Digite o código' }),
      msg('info', info || 'Enviei um código para o e-mail cadastrado.'),
      h('div', { class: 'fld' }, h('label', { for: 'ac-cod', text: 'Código de 6 números' }), inp,
        h('small', { text: 'Não chegou? Olhe a caixa de spam. O código vale por 10 minutos.' })),
      h('div', { class: 'btns' }, btn, h('button', { class: 'btn btn-ghost', type: 'button', text: 'Voltar', onclick: function () { telaEntrar(); } })),
      out));
    inp.focus();
  }

  // ---------- painel do cliente ----------
  async function carregar() {
    root.innerHTML = '';
    root.appendChild(msg('info', 'Carregando os seus pedidos...'));
    try { var d = await call('dados'); render(d); }
    catch (e) { if (logado()) { root.innerHTML = ''; root.appendChild(msg('err', e.message)); } }
  }

  function render(d) {
    root.innerHTML = '';
    var nome = (d.cliente && d.cliente.nome || '').split(' ')[0];
    root.appendChild(h('div', { class: 'pd-top', style: 'margin-top:8px' },
      h('div', null, h('h2', { style: 'font-size:24px', text: 'Olá, ' + nome + '!' }), h('p', { class: 'muted', text: 'Aqui ficam todos os seus pedidos comigo.' })),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Sair', onclick: function () { sair(false); } })));
    var ab = d.pedidos.filter(function (p) { return ENT.indexOf(p.status) < 0; });
    var fe = d.pedidos.filter(function (p) { return ENT.indexOf(p.status) >= 0; });
    if (!d.pedidos.length) root.appendChild(h('div', { class: 'box' }, h('p', { text: 'Você ainda não tem pedidos cadastrados. Quando o seu projeto começar, ele aparece aqui.' })));
    if (ab.length) { root.appendChild(h('h2', { style: 'font-size:20px;margin-top:28px', text: 'Em andamento' })); ab.forEach(function (p) { root.appendChild(pedido(p)); }); }
    if (fe.length) { root.appendChild(h('h2', { style: 'font-size:20px;margin-top:32px', text: 'Concluídos' })); fe.forEach(function (p) { root.appendChild(pedido(p)); }); }
  }

  function lightbox(src, alt) {
    var lb = h('div', { class: 'lb', role: 'dialog', 'aria-label': alt, onclick: function (e) { if (e.target === lb) lb.remove(); } },
      h('img', { src: src, alt: alt, draggable: 'false', oncontextmenu: function (e) { e.preventDefault(); } }),
      h('button', { class: 'btn btn-white btn-sm', type: 'button', text: 'Fechar', onclick: function () { lb.remove(); } }));
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { lb.remove(); document.removeEventListener('keydown', esc); } });
    document.body.appendChild(lb);
  }

  function pedido(p) {
    var st = ST[p.status] || [p.status, ''];
    var ent = ENT.indexOf(p.status) >= 0;
    var out = h('div', { 'aria-live': 'polite' });
    var card = h('article', { class: 'pd' });
    card.appendChild(h('div', { class: 'pd-top' },
      h('div', null, h('h3', { text: p.titulo }), h('p', { text: 'Pedido nº ' + p.numero + (p.servico ? ' · ' + p.servico : '') })),
      h('span', { class: 'st ' + st[1], text: st[0] })));
    var usadas = p.alteracoes_usadas, inc = p.alteracoes_incluidas;
    card.appendChild(h('div', { class: 'kv' },
      h('div', null, h('span', { text: 'Valor' }), h('b', { text: brl(p.valor) + (p.urgente ? ' (urgente)' : '') })),
      p.prazo ? h('div', null, h('span', { text: 'Prazo' }), h('b', { text: data(p.prazo) })) : null,
      h('div', null, h('span', { text: 'Sinal de 50%' }), h('b', { text: p.sinal_pago ? 'Pago' : 'Pendente' })),
      h('div', null, h('span', { text: 'Saldo de 50%' }), h('b', { text: p.saldo_pago ? 'Pago' : 'Na entrega' })),
      h('div', null, h('span', { text: 'Alterações' }), h('b', { text: Math.min(usadas, inc) + ' de ' + inc + ' usadas' + (usadas > inc ? ' + ' + (usadas - inc) + ' extra' : '') }))));
    if (p.descricao) card.appendChild(h('p', { class: 'muted', style: 'white-space:pre-wrap', text: p.descricao }));

    function botaoPdf(p) { return h('p', null, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Imprimir ou salvar em PDF', onclick: function () { AFContrato.imprimir(p.contrato_texto, 'Contrato pedido ' + p.numero); } })); }
    // contrato
    if (p.contrato_texto) {
      var cbox = h('div');
      card.appendChild(h('h3', { text: 'Contrato' }));
      if (p.contrato_aceito) {
        cbox.appendChild(h('p', { class: 'muted', text: 'Aceito por ' + p.contrato_aceito.nome + ' em ' + dataHora(p.contrato_aceito.aceito_em) + '.' }));
        cbox.appendChild(h('details', null, h('summary', { text: 'Ver contrato' }), AFContrato.render(p.contrato_texto), botaoPdf(p)));
      } else {
        var nm = h('input', { id: 'cn-' + p.id, autocomplete: 'name', required: true });
        var dc = h('input', { id: 'cd-' + p.id, inputmode: 'numeric', required: true });
        var ck = h('input', { type: 'checkbox', id: 'ck-' + p.id, required: true });
        var co = h('div', { 'aria-live': 'polite' });
        cbox.appendChild(h('p', { class: 'muted', text: 'Leia o contrato abaixo. Para fechar o serviço, preencha os seus dados e marque que concorda.' }));
        var cd = AFContrato.render(p.contrato_texto); cd.tabIndex = 0; cd.setAttribute('aria-label', 'Contrato do pedido ' + p.numero); cbox.appendChild(cd); cbox.appendChild(botaoPdf(p));
        cbox.appendChild(h('form', { onsubmit: async function (ev) {
          ev.preventDefault(); co.innerHTML = '';
          try { await call('aceitar_contrato', { pedido_id: p.id, nome: nm.value, documento: dc.value, concordo: ck.checked }); carregar(); }
          catch (e) { co.appendChild(msg('err', e.message)); }
        } },
          h('div', { class: 'row2' },
            h('div', { class: 'fld' }, h('label', { for: nm.id, text: 'Nome completo ou razão social' }), nm),
            h('div', { class: 'fld' }, h('label', { for: dc.id, text: 'CPF ou CNPJ' }), dc)),
          h('label', { class: 'chk' }, ck, h('span', null, 'Li e concordo com este contrato e com o ', h('a', { href: 'regulamento.html', target: '_blank', text: 'Regulamento' }), '. Sei que ficam registrados o meu nome, o documento, a data, a hora e o endereço IP deste aceite.')),
          h('button', { class: 'btn btn-wa', type: 'submit', text: 'Aceitar o contrato' }), co));
      }
      card.appendChild(cbox);
    } else if (p.contrato_pendente) {
      card.appendChild(h('h3', { text: 'Contrato' }));
      card.appendChild(h('p', { class: 'muted', text: 'Estou finalizando o seu contrato. Ele aparece aqui em breve para você ler e aceitar.' }));
    }

    // prévias
    if (p.previas.length) {
      card.appendChild(h('h3', { text: ent ? 'Prévias aprovadas' : 'Prévias para você ver' }));
      if (!ent) card.appendChild(h('p', { class: 'muted', text: 'As prévias têm marca d\'água. Os arquivos finais, sem marca, chegam na entrega.' }));
      var vmax = Math.max.apply(null, p.previas.map(function (a) { return a.versao; }));
      card.appendChild(h('div', { class: 'gal' }, p.previas.slice().reverse().map(function (a) {
        if (!a.url) return null;
        var alt = 'Prévia ' + a.nome;
        return h('figure', null,
          h('img', { src: a.url, alt: alt, loading: 'lazy', draggable: 'false', oncontextmenu: function (e) { e.preventDefault(); }, onclick: function () { lightbox(a.url, alt); } }),
          h('figcaption', null, h('span', { text: 'Versão ' + a.versao + (a.versao === vmax ? ' (mais recente)' : '') }), h('span', { text: data(a.created_at) })));
      })));
    }

    // ações
    if (!ent && p.previas.length) {
      var ta = h('textarea', { id: 'tx-' + p.id, placeholder: 'Escreva aqui os ajustes que você quer, todos de uma vez.' });
      var prox = usadas + 1;
      var aviso = prox > inc ? 'Você já usou as ' + inc + ' alterações incluídas. Este pedido de alteração custa ' + brl(p.valor_alteracao_extra) + '.' :
        'Este será o pedido de alteração ' + prox + ' de ' + inc + ' incluídos. A partir do próximo pedido acima do limite, cada um custa ' + brl(p.valor_alteracao_extra) + '.';
      card.appendChild(h('h3', { text: 'O que achou?' }));
      card.appendChild(h('div', { class: 'fld' }, h('label', { for: ta.id, text: 'Ajustes ou observações' }), ta,
        h('small', { text: 'Um pedido de alteração é o conjunto de ajustes que você manda de uma vez, e não cada detalhe. ' + aviso })));
      card.appendChild(h('div', { class: 'btns' },
        h('button', { class: 'btn btn-wa btn-sm', type: 'button', text: 'Aprovar', onclick: async function () {
          if (!confirm('Aprovar esta versão? Depois da aprovação, eu preparo os arquivos finais.')) return;
          out.innerHTML = '';
          try { await call('aprovar', { pedido_id: p.id, texto: ta.value }); carregar(); } catch (e) { out.appendChild(msg('err', e.message)); }
        } }),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Pedir alteração', onclick: async function () {
          out.innerHTML = '';
          if (!ta.value.trim()) { out.appendChild(msg('err', 'Escreva o que você quer alterar.')); return; }
          if (prox > inc && !confirm('Este pedido de alteração custa ' + brl(p.valor_alteracao_extra) + '. Quer enviar?')) return;
          try { await call('pedir_alteracao', { pedido_id: p.id, texto: ta.value }); carregar(); } catch (e) { out.appendChild(msg('err', e.message)); }
        } }),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Só enviar observação', onclick: async function () {
          out.innerHTML = '';
          try { await call('observar', { pedido_id: p.id, texto: ta.value }); carregar(); } catch (e) { out.appendChild(msg('err', e.message)); }
        } })));
      card.appendChild(h('p', { class: 'muted', style: 'margin-top:12px' }, 'Prefere aprovar ou pedir ajustes pelo WhatsApp? Sem problema: ',
        h('a', { href: WA + encodeURIComponent('Olá, André! Sobre o pedido nº ' + p.numero + ' (' + p.titulo + '):'), target: '_blank', rel: 'noopener', text: 'me chame aqui' }), '.'));
      card.appendChild(out);
    }

    // arquivos finais
    if (ent && p.finais.length) {
      card.appendChild(h('h3', { text: 'Seus arquivos finais' }));
      var fo = h('div', { 'aria-live': 'polite' });
      card.appendChild(h('ul', { class: 'files' }, p.finais.map(function (f) {
        return h('li', null, h('span', { text: f.nome }), h('button', { class: 'btn btn-wa btn-sm', type: 'button', text: 'Baixar', onclick: async function () {
          fo.innerHTML = '';
          try { var r = await call('baixar', { pedido_id: p.id, arquivo_id: f.id }); location.href = r.url; } catch (e) { fo.appendChild(msg('err', e.message)); }
        } }));
      })));
      card.appendChild(fo);
    } else if (!ent && p.finais_bloqueados) {
      card.appendChild(msg('info', 'Os arquivos finais ficam liberados aqui na entrega.'));
    }

    // histórico
    if (p.historico.length) {
      card.appendChild(h('details', { style: 'margin-top:16px' }, h('summary', { text: 'Histórico do pedido' }),
        h('ul', { class: 'hist' }, p.historico.slice().reverse().map(function (i) {
          var quem = i.autor === 'cliente' ? 'Você' : i.autor === 'admin' ? 'André' : 'Sistema';
          return h('li', null, h('time', { text: dataHora(i.created_at) + ' · ' + quem }), h('span', { style: 'white-space:pre-wrap', text: i.texto || '' }));
        }))));
    }
    return card;
  }

  if (logado()) carregar(); else telaEntrar();
})();
