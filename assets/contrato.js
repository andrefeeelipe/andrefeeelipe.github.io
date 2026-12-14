/* Contrato: preenche o modelo com os dados e mostra como documento pronto. */
(function () {
  var brl = function (v) { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var dig = function (s) { return String(s == null ? '' : s).replace(/\D/g, ''); };
  function doc(s) {
    var d = dig(s);
    if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
    return s || '';
  }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var FALTA = function (t) { return '[falta: ' + t + ']'; };

  // eu: dados do André (Meus dados); c: cliente; p: pedido
  function preencher(modelo, eu, c, p) {
    eu = eu || {}; c = c || {}; p = p || {};
    var v = Number(p.valor || 0);
    var cdoc = c.cnpj ? doc(c.cnpj) : c.cpf ? doc(c.cpf) : FALTA('CPF ou CNPJ do cliente');
    var cend = [c.endereco, c.cidade && c.uf ? c.cidade + '/' + c.uf : c.cidade, c.cep ? 'CEP ' + c.cep : null].filter(Boolean).join(', ') || FALTA('endereço do cliente');
    var hoje = p.data_contrato ? new Date(p.data_contrato) : new Date();
    var local = eu.cidade || '';
    var map = {
      NUMERO: p.numero != null ? String(p.numero) : '(sai ao salvar)',
      CONTRATADO_NOME: eu.nome || FALTA('seu nome completo'),
      CONTRATADO_NACIONALIDADE: eu.nacionalidade || 'brasileiro',
      CONTRATADO_ESTADO_CIVIL: eu.estado_civil || FALTA('seu estado civil'),
      CONTRATADO_DOC: eu.documento ? doc(eu.documento) : FALTA('seu CPF ou CNPJ'),
      CONTRATADO_ENDERECO: eu.endereco || FALTA('seu endereço'),
      FORO: eu.foro || eu.cidade || FALTA('cidade do foro'),
      CLIENTE_NOME: c.razao_social || c.nome || FALTA('nome do cliente'),
      CLIENTE_DOC: cdoc, CLIENTE_ENDERECO: cend,
      CLIENTE_CONTATO: [c.celular, c.email].filter(Boolean).join(' / ') || FALTA('contato do cliente'),
      SERVICO: p.servico || p.titulo || FALTA('serviço'),
      VALOR: v ? brl(v) : FALTA('valor'), SINAL: v ? brl(v / 2) : FALTA('sinal'), SALDO: v ? brl(v / 2) : FALTA('saldo'),
      PRAZO: p.prazo ? 'até ' + new Date(p.prazo + 'T12:00:00').toLocaleDateString('pt-BR') : 'o combinado no Anexo I',
      URGENCIA: p.urgente ? 'Este pedido foi contratado com prazo de urgência, e o valor total já inclui o acréscimo.' : '',
      ALTERACOES: String(p.alteracoes_incluidas != null ? p.alteracoes_incluidas : 3),
      VALOR_ALTERACAO: brl(p.valor_alteracao_extra != null ? p.valor_alteracao_extra : 15),
      ESCOPO: p.descricao || FALTA('escopo do serviço'),
      LOCAL_DATA: (local ? local + ', ' : '') + hoje.getDate() + ' de ' + MESES[hoje.getMonth()] + ' de ' + hoje.getFullYear() + '.',
    };
    return modelo.replace(/\{\{([A-Z_]+)\}\}/g, function (m, k) { return k in map ? map[k] : m; }).replace(/[ \t]+\n/g, '\n');
  }

  function faltas(texto) { return (texto.match(/\[falta: [^\]]+\]|\{\{[A-Z_]+\}\}/g) || []).map(function (x) { return x.replace(/^\[falta: |\]$|\{\{|\}\}/g, ''); }); }

  function el(tag, cls, kids) {
    var e = document.createElement(tag); if (cls) e.className = cls;
    (kids || []).forEach(function (k) { if (k != null) e.append(k); }); return e;
  }
  // texto com destaque para o que falta preencher
  function inline(t) {
    var out = [], re = /\[falta: [^\]]+\]|\{\{[A-Z_]+\}\}/g, i = 0, m;
    while ((m = re.exec(t))) {
      if (m.index > i) out.push(t.slice(i, m.index));
      var s = el('mark', 'falta'); s.textContent = m[0].replace(/^\[falta: /, 'preencher ').replace(/\]$/, ''); out.push(s);
      i = m.index + m[0].length;
    }
    if (i < t.length) out.push(t.slice(i));
    return out;
  }
  function render(texto) {
    var linhas = String(texto || '').replace(/\r/g, '').split('\n');
    var d = el('article', 'cdoc'); var first = true, anexo = false;
    linhas.forEach(function (l, idx) {
      var t = l.trim(); if (!t) return;
      var m;
      if (first) { first = false; d.append(el('h2', 'cdoc-t', inline(t))); return; }
      if (idx === 1 && /^Pedido n/.test(t)) { d.append(el('p', 'cdoc-sub', inline(t))); return; }
      if (/^(CLÁUSULA|CLAUSULA)\s/i.test(t) || /^ANEXO\s/i.test(t)) {
        if (/^ANEXO/i.test(t)) anexo = true;
        d.append(el('h3', null, inline(t.replace(/^(CLÁUSULA \d+)\.\s*/i, '$1 · ')))); return;
      }
      if ((m = t.match(/^(CONTRATADO|CONTRATANTE):\s*(.*)$/))) { d.append(el('p', 'cdoc-parte', [el('b', null, [m[1] + ': '])].concat(inline(m[2])))); return; }
      if ((m = t.match(/^(\d+\.\d+\.)\s*(.*)$/))) { d.append(el('p', 'cdoc-it', [el('b', null, [m[1] + ' '])].concat(inline(m[2])))); return; }
      if ((m = t.match(/^([a-z]\))\s*(.*)$/))) { d.append(el('p', 'cdoc-sub-it', [el('b', null, [m[1] + ' '])].concat(inline(m[2])))); return; }
      if (/\d{1,2} de [a-zç]+ de \d{4}\.$/.test(t) && t.length < 90) { d.append(el('p', 'cdoc-data', inline(t))); return; }
      d.append(el('p', anexo ? 'cdoc-anexo' : null, inline(t)));
    });
    return d;
  }
  function imprimir(texto, titulo) {
    var w = window.open('', '_blank'); if (!w) return;
    var css = document.querySelector('link[href*="area.css"]');
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + (titulo || 'Contrato') + '</title>' +
      (css ? '<link rel="stylesheet" href="' + css.href + '">' : '') + '<style>body{background:#fff;margin:0}.cdoc{max-height:none;box-shadow:none;margin:0 auto}</style></head><body></body></html>');
    w.document.close();
    w.document.body.append(render(texto));
    setTimeout(function () { w.focus(); w.print(); }, 400);
  }
  window.AFContrato = { preencher: preencher, render: render, faltas: faltas, imprimir: imprimir };
})();
