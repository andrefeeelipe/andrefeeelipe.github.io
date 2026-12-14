/* Painel do administrador: André Felipe - Design & Code */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const SB = 'https://zhcqrctsdvrouqbuwzsm.supabase.co';
const KEY = 'sb_publishable_2T78YWB3euh_t1T-kcOgtg_3MiOrYez';
const ADMIN_LOGIN = 'admin@painel.invalid';
const sb = createClient(SB, KEY, { auth: { persistSession: true, storageKey: 'afp_auth' } });
const root = document.getElementById('pn-app');

const STATUS = [['proposta', 'Proposta enviada'], ['aguardando_sinal', 'Aguardando o sinal'], ['em_andamento', 'Em produção'],
  ['aguardando_aprovacao', 'Aguardando aprovação do cliente'], ['em_alteracao', 'Em alteração'], ['aprovado', 'Aprovado'],
  ['entregue', 'Entregue'], ['encerrado', 'Encerrado'], ['cancelado', 'Cancelado']];
const SERVICOS = ['Identidade Visual', 'Criação de Logo', 'Criação de Mascote', 'Arte Final e Fechamento de Arquivo', 'Design para Impressão',
  'Catálogo', 'Apresentação', 'Posts para Redes Sociais', 'Anúncios Google e Meta', 'Banners para Site', 'Mockups', 'Edição de Fotos',
  'Jogo de Tabuleiro', 'Cartas e Baralhos', 'Site', 'Landing Page', 'Aplicativo', 'UX e UI', 'Brindes Personalizados', 'Outro'];

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c);
  return el;
}
const brl = (v) => v == null || v === '' ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const digits = (s) => String(s ?? '').replace(/\D/g, '');
const dt = (d) => d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '';
const dth = (d) => { const x = new Date(d); return x.toLocaleDateString('pt-BR') + ' ' + x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const msg = (cls, t) => h('p', { class: 'msg ' + cls, role: cls === 'err' ? 'alert' : 'status', text: t });
const safeName = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-90);
function fld(label, input, help) {
  if (!input.id) input.id = 'f' + Math.random().toString(36).slice(2, 8);
  return h('div', { class: 'fld' }, h('label', { for: input.id, text: label }), input, help ? h('small', { text: help }) : null);
}
function toast(box, cls, t) { box.innerHTML = ''; box.append(msg(cls, t)); }

let state = { clientes: [], cliente: null, pedido: null, filtro: '' };

// ---------- login ----------
async function init() {
  const { data } = await sb.auth.getSession();
  if (data.session && await souAdmin()) return app();
  telaLogin();
}
async function souAdmin() {
  const { data, error } = await sb.rpc('is_admin');
  return !error && data === true;
}
function telaLogin(aviso) {
  root.className = 'ac'; root.innerHTML = '';
  const pw = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const out = h('div', { 'aria-live': 'polite' });
  root.append(h('h1', { text: 'Painel' }),
    h('form', { class: 'box', onsubmit: async (ev) => {
      ev.preventDefault(); out.innerHTML = '';
      const { error } = await sb.auth.signInWithPassword({ email: ADMIN_LOGIN, password: pw.value });
      if (error) return toast(out, 'err', 'Senha incorreta.');
      if (!(await souAdmin())) { await sb.auth.signOut(); return toast(out, 'err', 'Este acesso não tem permissão de administrador.'); }
      app();
    } }, fld('Senha', pw), h('button', { class: 'btn btn-wa', type: 'submit', text: 'Entrar' }), out, aviso ? msg('info', aviso) : null));
  pw.focus();
}

// ---------- estrutura ----------
async function app() {
  root.className = 'adm'; root.innerHTML = '';
  const busca = h('input', { type: 'search', placeholder: 'Buscar por nome, e-mail, CPF...', 'aria-label': 'Buscar cliente', oninput: (e) => { state.filtro = e.target.value; lista(); } });
  const side = h('aside', null,
    h('div', { class: 'btns' }, h('button', { class: 'btn btn-wa btn-sm', type: 'button', text: '+ Novo cliente', onclick: () => abrirCliente(null) }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Meus dados', onclick: meusDados }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Avaliações', onclick: avaliacoes }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Modelo de contrato', onclick: modelo }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Sair', onclick: async () => { await sb.auth.signOut(); telaLogin('Você saiu do painel.'); } })),
    h('div', { class: 'fld' }, busca), h('ul', { class: 'lst', id: 'pn-lst' }));
  const main = h('section', { id: 'pn-main' }, h('div', { class: 'box' }, h('h2', { text: 'Escolha um cliente' }), h('p', { class: 'muted', text: 'Ou cadastre um cliente novo. O cliente só consegue entrar na Área do Cliente com o e-mail, celular, CPF ou CNPJ que estiverem aqui, e o código vai sempre para o e-mail cadastrado.' })));
  root.append(side, main);
  await carregarClientes();
  verificarEmail(main);
}
async function verificarEmail(main) {
  try {
    const { data } = await sb.functions.invoke('admin-entrega', { body: { acao: 'smtp_ok' } });
    if (data && data.ok === false) main.prepend(msg('err', 'O envio de e-mails ainda não está configurado. Sem ele, os clientes não recebem o código de acesso nem a entrega.'));
  } catch (e) { /* sem conexão com a função */ }
}
async function carregarClientes() {
  const { data, error } = await sb.from('clientes').select('*').order('nome');
  if (error) return document.getElementById('pn-main').prepend(msg('err', error.message));
  state.clientes = data; lista();
}
function lista() {
  const ul = document.getElementById('pn-lst'); if (!ul) return;
  const f = state.filtro.toLowerCase(), fd = digits(f);
  ul.innerHTML = '';
  state.clientes.filter((c) => !f || [c.nome, c.email, c.razao_social].some((x) => (x || '').toLowerCase().includes(f)) || (fd && [c.cpf, c.cnpj, c.celular].some((x) => (x || '').includes(fd))))
    .forEach((c) => ul.append(h('li', null, h('button', { type: 'button', 'aria-current': state.cliente && state.cliente.id === c.id ? 'true' : 'false', onclick: () => abrirCliente(c) },
      c.nome, h('small', { text: c.email || c.celular || '' })))));
}

// ---------- cliente ----------
function abrirCliente(c) {
  state.cliente = c; state.pedido = null; lista();
  const main = document.getElementById('pn-main'); main.innerHTML = '';
  const v = c || {};
  const F = {
    nome: h('input', { value: v.nome || '', required: true }), email: h('input', { type: 'email', value: v.email || '' }),
    celular: h('input', { value: v.celular || '', inputmode: 'numeric', placeholder: '11999998888' }),
    cpf: h('input', { value: v.cpf || '', inputmode: 'numeric' }), cnpj: h('input', { value: v.cnpj || '', inputmode: 'numeric' }),
    razao_social: h('input', { value: v.razao_social || '' }), endereco: h('input', { value: v.endereco || '' }),
    cidade: h('input', { value: v.cidade || '' }), uf: h('input', { value: v.uf || '', maxlength: '2' }), cep: h('input', { value: v.cep || '', inputmode: 'numeric' }),
    observacoes: h('textarea', { value: v.observacoes || '' }),
  };
  const out = h('div', { 'aria-live': 'polite' });
  const form = h('form', { class: 'box', onsubmit: async (ev) => {
    ev.preventDefault();
    const row = {
      nome: F.nome.value.trim(), email: F.email.value.trim().toLowerCase() || null, celular: digits(F.celular.value).replace(/^55(?=\d{10,11}$)/, '') || null,
      cpf: digits(F.cpf.value) || null, cnpj: digits(F.cnpj.value) || null, razao_social: F.razao_social.value.trim() || null,
      endereco: F.endereco.value.trim() || null, cidade: F.cidade.value.trim() || null, uf: F.uf.value.trim().toUpperCase() || null,
      cep: digits(F.cep.value) || null, observacoes: F.observacoes.value.trim() || null,
    };
    if (!row.email) return toast(out, 'err', 'O e-mail é obrigatório: é para ele que vai o código de acesso.');
    if (row.cpf && row.cpf.length !== 11) return toast(out, 'err', 'O CPF precisa ter 11 números.');
    if (row.cnpj && row.cnpj.length !== 14) return toast(out, 'err', 'O CNPJ precisa ter 14 números.');
    const q = c ? sb.from('clientes').update(row).eq('id', c.id).select().single() : sb.from('clientes').insert(row).select().single();
    const { data, error } = await q;
    if (error) return toast(out, 'err', error.code === '23505' ? 'Já existe outro cliente com esse e-mail, celular, CPF ou CNPJ.' : error.message);
    let extra = '';
    if (c) {
      try {
        const { data: peds } = await sb.from('pedidos').select('*').eq('cliente_id', data.id).eq('contrato_manual', false);
        const [modelo, eu] = [await carregarModelo(), await carregarEu()];
        let n = 0, nv = 0;
        for (const pd of peds || []) { const r = await atualizarContrato(pd, data, modelo, eu); if (r.mudou) n++; if (r.novaVersao) nv++; }
        if (n) extra = ` Atualizei o contrato de ${n} pedido${n > 1 ? 's' : ''}` + (nv ? `, e ${nv} vai precisar de novo aceite do cliente.` : '.');
      } catch (e) { extra = ' Não consegui atualizar os contratos: ' + e.message; }
    }
    await carregarClientes(); abrirCliente(data);
    document.getElementById('pn-main').prepend(msg('ok', 'Cliente salvo.' + extra));
  } },
    h('h2', { text: c ? c.nome : 'Novo cliente' }),
    fld('Nome completo', F.nome),
    h('div', { class: 'row2' }, fld('E-mail (recebe o código e a entrega)', F.email), fld('Celular com DDD', F.celular)),
    h('div', { class: 'row3' }, fld('CPF', F.cpf), fld('CNPJ', F.cnpj), fld('Razão social', F.razao_social)),
    fld('Endereço', F.endereco),
    h('div', { class: 'row3' }, fld('Cidade', F.cidade), fld('UF', F.uf), fld('CEP', F.cep)),
    fld('Observações internas (o cliente não vê)', F.observacoes),
    h('div', { class: 'btns' }, h('button', { class: 'btn btn-wa btn-sm', type: 'submit', text: 'Salvar cliente' }),
      c ? h('button', { class: 'btn btn-ghost btn-sm danger', type: 'button', text: 'Excluir cliente', onclick: () => excluirCliente(c) }) : null),
    out);
  main.append(form);
  if (c) pedidos(main, c);
}
async function excluirCliente(c) {
  if (!confirm(`Excluir ${c.nome} com todos os pedidos e arquivos? Isso não pode ser desfeito.`)) return;
  const { data: peds } = await sb.from('pedidos').select('id').eq('cliente_id', c.id);
  for (const p of peds || []) await apagarArquivosDoPedido(p.id);
  const { error } = await sb.from('clientes').delete().eq('id', c.id);
  if (error) return alert(error.message);
  state.cliente = null; await carregarClientes(); app();
}

// ---------- pedidos ----------
async function pedidos(main, c) {
  const box = h('div', { class: 'box' }, h('div', { class: 'pd-top' }, h('h2', { text: 'Pedidos' }),
    h('button', { class: 'btn btn-wa btn-sm', type: 'button', text: '+ Novo pedido', onclick: () => abrirPedido(null) })));
  const ul = h('ul', { class: 'lst', style: 'max-height:none' });
  box.append(ul); main.append(box, h('div', { id: 'pn-ped' }));
  const { data } = await sb.from('pedidos').select('id,numero,titulo,status,valor,created_at').eq('cliente_id', c.id).order('created_at', { ascending: false });
  if (!data || !data.length) ul.append(h('li', { class: 'muted', text: 'Nenhum pedido ainda.' }));
  (data || []).forEach((p) => ul.append(h('li', null, h('button', { type: 'button', onclick: () => abrirPedido(p.id) },
    `Nº ${p.numero} · ${p.titulo}`, h('small', { text: `${(STATUS.find((s) => s[0] === p.status) || [, p.status])[1]} · ${brl(p.valor)}` })))));
}

async function carregarModelo() {
  const { data } = await sb.from('config').select('valor').eq('chave', 'contrato_padrao').maybeSingle();
  return data?.valor || window.AF_CONTRATO_PADRAO || '';
}
async function carregarEu() {
  const { data } = await sb.from('config').select('valor').eq('chave', 'contratado').maybeSingle();
  try { return data?.valor ? JSON.parse(data.valor) : {}; } catch (e) { return {}; }
}
// gera o texto do contrato e grava no pedido; muda a versão se o cliente já aceitou a anterior
async function atualizarContrato(p, c, modelo, eu) {
  if (p.contrato_manual) return { mudou: false };
  const texto = AFContrato.preencher(modelo, eu, c, { ...p, data_contrato: p.created_at });
  if (texto === p.contrato_texto) return { mudou: false };
  const { data: ac } = await sb.from('aceites').select('id').eq('pedido_id', p.id).eq('contrato_versao', p.contrato_versao).limit(1);
  const aceito = !!(ac && ac.length);
  const upd = { contrato_texto: texto };
  if (aceito) upd.contrato_versao = (p.contrato_versao || 1) + 1;
  const { data, error } = await sb.from('pedidos').update(upd).eq('id', p.id).select().single();
  if (error) throw error;
  return { mudou: true, novaVersao: aceito, pedido: data };
}
function dicaFaltas(texto) {
  const f = AFContrato.faltas(texto || '');
  if (!f.length) return null;
  const meus = f.filter((x) => /^(seu|sua|cidade do foro)/.test(x)), cli = f.filter((x) => /cliente/.test(x)), ped = f.filter((x) => !meus.includes(x) && !cli.includes(x));
  return h('div', { class: 'msg err', role: 'status' }, h('b', { text: 'O contrato ainda não aparece para o cliente. Falta preencher:' }),
    h('ul', { style: 'margin:6px 0 0 18px' },
      meus.length ? h('li', null, meus.join(', ') + ' (botão ', h('b', { text: 'Meus dados' }), ')') : null,
      cli.length ? h('li', { text: cli.join(', ') + ' (cadastro do cliente, acima)' }) : null,
      ped.length ? h('li', { text: ped.join(', ') + ' (neste pedido)' }) : null));
}

async function abrirPedido(id) {
  const c = state.cliente;
  const wrap = document.getElementById('pn-ped'); wrap.innerHTML = '';
  let p = { cliente_id: c.id, titulo: '', servico: '', descricao: '', valor: null, urgente: false, prazo: null, status: 'proposta', sinal_pago: false, saldo_pago: false,
    forma_pagamento: '', alteracoes_incluidas: 3, alteracoes_usadas: 0, valor_alteracao_extra: 15, contrato_texto: '', contrato_versao: 1 };
  if (id) { const { data, error } = await sb.from('pedidos').select('*').eq('id', id).single(); if (error) return wrap.append(msg('err', error.message)); p = data; }
  state.pedido = p;
  const F = {
    titulo: h('input', { value: p.titulo, required: true, placeholder: 'Ex.: Logo da Padaria Pão Quente' }),
    servico: h('input', { value: p.servico || '', list: 'pn-serv' }),
    descricao: h('textarea', { value: p.descricao || '', placeholder: 'Escopo: o que está incluso, o que não está, etapas e arquivos de entrega. Vai para o Anexo I do contrato e o cliente vê.' }),
    valor: h('input', { type: 'number', step: '0.01', min: '0', value: p.valor ?? '' }),
    urgente: h('input', { type: 'checkbox', checked: p.urgente }),
    prazo: h('input', { type: 'date', value: p.prazo || '' }),
    status: h('select', null, STATUS.map(([k, t]) => h('option', { value: k, text: t }))),
    sinal_pago: h('input', { type: 'checkbox', checked: p.sinal_pago }), saldo_pago: h('input', { type: 'checkbox', checked: p.saldo_pago }),
    forma_pagamento: h('select', null, ['', 'Pix', 'Cartão de crédito à vista (link Mercado Pago)', 'Cartão de crédito parcelado (link Mercado Pago)'].map((x) => h('option', { value: x, text: x || 'Não definida' }))),
    alteracoes_incluidas: h('input', { type: 'number', min: '0', value: p.alteracoes_incluidas }),
    alteracoes_usadas: h('input', { type: 'number', min: '0', value: p.alteracoes_usadas }),
    valor_alteracao_extra: h('input', { type: 'number', step: '0.01', min: '0', value: p.valor_alteracao_extra }),
  };
  F.status.value = p.status; F.forma_pagamento.value = p.forma_pagamento || '';
  const out = h('div', { 'aria-live': 'polite' });
  const avisoPrazo = h('small');
  const checaPrazo = () => { const d = F.prazo.value ? new Date(F.prazo.value + 'T12:00:00').getDay() : -1; avisoPrazo.textContent = d === 0 || d === 6 ? 'Atenção: esse prazo cai no fim de semana, e você não entrega no fim de semana.' : ''; };
  F.prazo.addEventListener('change', checaPrazo); checaPrazo();
  const urg = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Somar 30% de urgência ao valor', onclick: () => {
    const v = Number(F.valor.value || 0); if (!v) return; F.valor.value = (Math.round(v * 130) / 100).toFixed(2); F.urgente.checked = true;
  } });

  const dados = () => ({
    cliente_id: c.id, titulo: F.titulo.value.trim(), servico: F.servico.value.trim() || null, descricao: F.descricao.value.trim() || null,
    valor: F.valor.value === '' ? null : Number(F.valor.value), urgente: F.urgente.checked, prazo: F.prazo.value || null, status: F.status.value,
    sinal_pago: F.sinal_pago.checked, saldo_pago: F.saldo_pago.checked, forma_pagamento: F.forma_pagamento.value || null,
    alteracoes_incluidas: Number(F.alteracoes_incluidas.value || 0), alteracoes_usadas: Number(F.alteracoes_usadas.value || 0),
    valor_alteracao_extra: Number(F.valor_alteracao_extra.value || 0),
  });
  async function salvar(extra) {
    const row = { ...dados(), ...(extra || {}) };
    if (!row.titulo) return toast(out, 'err', 'Dê um título ao pedido.');
    const q = p.id ? sb.from('pedidos').update(row).eq('id', p.id).select().single() : sb.from('pedidos').insert(row).select().single();
    const { data, error } = await q;
    if (error) return toast(out, 'err', error.message);
    let aviso = 'Pedido salvo. O contrato foi preenchido com os dados do cliente e do pedido.';
    try {
      const r = await atualizarContrato(data, c, await carregarModelo(), await carregarEu());
      if (r.novaVersao) aviso = `Pedido salvo. Como o cliente já tinha aceitado o contrato e ele mudou, agora está na versão ${r.pedido.contrato_versao} e o cliente precisa aceitar de novo.`;
    } catch (e) { aviso = 'Pedido salvo, mas não consegui atualizar o contrato: ' + e.message; }
    abrirCliente(c);
    await abrirPedido(data.id);
    document.getElementById('pn-ped').prepend(msg('ok', aviso));
  }

  // contrato: aparece pronto, preenchido sozinho; edição manual fica escondida
  const secaoContrato = h('div');
  const prev = h('div');
  const atualizarPrevia = async () => {
    const texto = p.contrato_manual ? (p.contrato_texto || '') : AFContrato.preencher(await carregarModelo(), await carregarEu(), c, { ...p, ...dados(), data_contrato: p.created_at });
    prev.innerHTML = '';
    prev.append(dicaFaltas(texto) || '', AFContrato.render(texto));
  };
  let tPrev; const agendar = () => { clearTimeout(tPrev); tPrev = setTimeout(atualizarPrevia, 400); };
  Object.values(F).forEach((x) => { x.addEventListener('input', agendar); x.addEventListener('change', agendar); });
  const editor = h('textarea', { value: p.contrato_texto || '', style: 'min-height:320px;font-size:14px', 'aria-label': 'Texto do contrato' });
  const areaEditar = h('div', { class: 'oculto' }, h('div', { class: 'fld' }, editor),
    h('div', { class: 'btns' },
      h('button', { class: 'btn btn-wa btn-sm', type: 'button', text: 'Salvar texto editado', onclick: async () => {
        const { data: ac } = await sb.from('aceites').select('id').eq('pedido_id', p.id).eq('contrato_versao', p.contrato_versao).limit(1);
        salvar({ contrato_texto: editor.value.trim() || null, contrato_manual: true, ...(ac && ac.length ? { contrato_versao: (p.contrato_versao || 1) + 1 } : {}) });
      } }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Cancelar', onclick: () => { areaEditar.classList.add('oculto'); prev.classList.remove('oculto'); } })));
  secaoContrato.append(
    h('div', { class: 'pd-top', style: 'margin-top:22px' }, h('h3', { text: 'Contrato', style: 'margin:0' }),
      p.id ? h('span', { class: 'st' + (p.contrato_manual ? ' wait' : ''), text: `Versão ${p.contrato_versao} · ${p.contrato_manual ? 'editado à mão' : 'preenchido sozinho'}` }) : null),
    h('p', { class: 'muted', text: p.id
      ? 'É assim que o cliente vê. O contrato se atualiza sozinho quando você salva o pedido ou o cadastro do cliente. Se o cliente já tinha aceitado e algo mudar, ele aceita a nova versão.'
      : 'Prévia do contrato. Ele é preenchido sozinho com os dados do cliente e deste pedido e fica pronto quando você salvar.' }),
    prev, areaEditar,
    h('div', { class: 'btns', style: 'margin-top:12px' },
      p.id && p.contrato_texto ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Imprimir ou salvar em PDF', onclick: () => AFContrato.imprimir(p.contrato_texto, 'Contrato pedido ' + p.numero) }) : null,
      p.id ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Editar o texto só deste contrato', onclick: () => { editor.value = p.contrato_texto || ''; areaEditar.classList.remove('oculto'); prev.classList.add('oculto'); editor.focus(); } }) : null,
      p.id && p.contrato_manual ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Voltar ao contrato automático', onclick: () => salvar({ contrato_manual: false }) }) : null));
  atualizarPrevia();

  const form = h('form', { class: 'box', onsubmit: (ev) => { ev.preventDefault(); salvar(false); } },
    h('h2', { text: p.id ? `Pedido nº ${p.numero}` : 'Novo pedido' }),
    h('div', { class: 'row2' }, fld('Título', F.titulo), fld('Serviço', F.servico)),
    h('datalist', { id: 'pn-serv' }, SERVICOS.map((s) => h('option', { value: s }))),
    fld('Escopo e descrição (o cliente vê)', F.descricao),
    h('div', { class: 'row3' }, fld('Valor total (R$)', F.valor), fld('Prazo de entrega', F.prazo), fld('Status', F.status)),
    avisoPrazo,
    h('div', { class: 'btns', style: 'align-items:center' }, h('label', { class: 'chk' }, F.urgente, 'Pedido urgente (+30%)'), urg),
    h('div', { class: 'row3' }, h('label', { class: 'chk' }, F.sinal_pago, 'Sinal de 50% pago'), h('label', { class: 'chk' }, F.saldo_pago, 'Saldo de 50% pago'), fld('Forma de pagamento', F.forma_pagamento)),
    h('div', { class: 'row3' }, fld('Alterações incluídas', F.alteracoes_incluidas), fld('Alterações usadas', F.alteracoes_usadas), fld('Valor de cada alteração extra (R$)', F.valor_alteracao_extra)),
    secaoContrato,
    h('div', { class: 'btns', style: 'margin-top:20px' }, h('button', { class: 'btn btn-wa btn-sm', type: 'submit', text: 'Salvar pedido' }),
      p.id ? h('button', { class: 'btn btn-ghost btn-sm danger', type: 'button', text: 'Excluir pedido', onclick: async () => {
        if (!confirm('Excluir este pedido com todos os arquivos? Isso não pode ser desfeito.')) return;
        await apagarArquivosDoPedido(p.id);
        const { error } = await sb.from('pedidos').delete().eq('id', p.id);
        if (error) return toast(out, 'err', error.message);
        abrirCliente(c);
      } }) : null),
    out);
  wrap.append(form);
  if (p.id) { aceites(wrap, p); arquivos(wrap, p, 'previa'); arquivos(wrap, p, 'final'); entrega(wrap, p); historico(wrap, p); }
}

async function aceites(wrap, p) {
  const { data } = await sb.from('aceites').select('*').eq('pedido_id', p.id).order('aceito_em', { ascending: false });
  if (!data || !data.length) return;
  wrap.append(h('div', { class: 'box' }, h('h2', { text: 'Aceites do contrato' }),
    h('ul', { class: 'hist' }, data.map((a) => h('li', null, h('time', { text: dth(a.aceito_em) + ' · versão ' + a.contrato_versao }),
      `${a.nome} · documento ${a.documento || '-'} · IP ${a.ip || '-'}`)))));
}

// ---------- arquivos ----------
async function marcaDagua(file) {
  const img = await createImageBitmap(file);
  const max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * s), hh = Math.round(img.height * s);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh);
  x.drawImage(img, 0, 0, w, hh);
  const fs = Math.max(16, Math.round(Math.max(w, hh) / 28));
  x.font = `700 ${fs}px Montserrat, Arial, sans-serif`;
  const txt = 'PRÉVIA · André Felipe Design & Code';
  const tw = x.measureText(txt).width;
  x.save(); x.translate(w / 2, hh / 2); x.rotate(-Math.PI / 6);
  const diag = Math.hypot(w, hh); let linha = 0;
  for (let y = -diag; y < diag; y += fs * 3.2, linha++) {
    for (let xx = -diag + (linha % 2) * (tw / 2); xx < diag; xx += tw + fs * 2) {
      x.lineWidth = Math.max(1, fs / 14); x.strokeStyle = 'rgba(0,0,0,.22)'; x.strokeText(txt, xx, y);
      x.fillStyle = 'rgba(255,255,255,.34)'; x.fillText(txt, xx, y);
    }
  }
  x.restore();
  return await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.82));
}
async function apagarArquivosDoPedido(pid) {
  const { data } = await sb.from('arquivos').select('tipo,path').eq('pedido_id', pid);
  for (const b of ['previa', 'final']) {
    const paths = (data || []).filter((a) => a.tipo === b).map((a) => a.path);
    if (paths.length) await sb.storage.from(b === 'previa' ? 'previas' : 'finais').remove(paths);
  }
}
async function arquivos(wrap, p, tipo) {
  const bucket = tipo === 'previa' ? 'previas' : 'finais';
  const box = h('div', { class: 'box' });
  wrap.append(box);
  const out = h('div', { 'aria-live': 'polite' });
  const { data: arqs } = await sb.from('arquivos').select('*').eq('pedido_id', p.id).eq('tipo', tipo).order('created_at');
  const vmax = Math.max(0, ...(arqs || []).map((a) => a.versao));
  const ver = h('input', { type: 'number', min: '1', value: tipo === 'previa' ? vmax + 1 || 1 : 1, style: 'max-width:120px' });
  const inp = h('input', { type: 'file', multiple: true, accept: tipo === 'previa' ? 'image/*' : null });
  inp.addEventListener('change', async () => {
    const files = [...inp.files]; if (!files.length) return;
    toast(out, 'info', `Enviando ${files.length} arquivo(s)...`);
    for (const f of files) {
      let body = f, nome = f.name, mime = f.type;
      if (tipo === 'previa') {
        try { body = await marcaDagua(f); } catch (e) { toast(out, 'err', `Não consegui abrir ${f.name}. Envie a prévia como JPG ou PNG.`); continue; }
        nome = f.name.replace(/\.[^.]+$/, '') + '.jpg'; mime = 'image/jpeg';
      } else if (f.size > 50 * 1024 * 1024) { toast(out, 'err', `${f.name} passa de 50 MB, o limite do plano gratuito. Compacte ou divida o arquivo.`); continue; }
      const path = `${p.id}/${Date.now()}-${safeName(nome)}`;
      const up = await sb.storage.from(bucket).upload(path, body, { contentType: mime || 'application/octet-stream', upsert: false });
      if (up.error) { toast(out, 'err', `${f.name}: ${up.error.message}`); continue; }
      const { error } = await sb.from('arquivos').insert({ pedido_id: p.id, tipo, nome, path, mime, tamanho: body.size, versao: Number(ver.value || 1) });
      if (error) { toast(out, 'err', error.message); continue; }
    }
    if (tipo === 'previa' && !['aguardando_aprovacao', 'aprovado', 'entregue', 'encerrado'].includes(p.status) &&
      confirm('Prévias enviadas. Mudar o status para "Aguardando aprovação do cliente"?')) {
      await sb.from('pedidos').update({ status: 'aguardando_aprovacao' }).eq('id', p.id);
    }
    abrirPedido(p.id);
  });
  box.append(h('h2', { text: tipo === 'previa' ? 'Prévias (com marca d\'água)' : 'Arquivos finais' }),
    h('p', { class: 'muted', text: tipo === 'previa'
      ? 'Envie imagens JPG ou PNG. O painel aplica a marca d\'água e reduz o tamanho antes de enviar. Para PDF, exporte as páginas como imagem.'
      : 'O cliente só consegue baixar depois que você enviar a entrega por e-mail (ou marcar o status como Entregue). Até 50 MB por arquivo.' }),
    h('div', { class: 'row2' }, tipo === 'previa' ? fld('Versão', ver) : null, fld('Adicionar arquivos', inp)), out);
  if (!arqs || !arqs.length) return box.append(h('p', { class: 'muted', text: 'Nenhum arquivo ainda.' }));
  if (tipo === 'previa') {
    const { data: urls } = await sb.storage.from(bucket).createSignedUrls(arqs.map((a) => a.path), 3600);
    box.append(h('div', { class: 'gal' }, arqs.map((a, i) => h('figure', null, h('img', { src: urls?.[i]?.signedUrl || '', alt: a.nome, loading: 'lazy' }),
      h('figcaption', null, h('span', { text: `v${a.versao} · ${a.nome}` }), h('button', { class: 'del', type: 'button', text: 'Excluir', onclick: () => apagar(a, bucket, p) }))))));
  } else {
    box.append(h('ul', { class: 'files' }, arqs.map((a) => h('li', null, h('span', { text: `${a.nome} (${(a.tamanho / 1048576).toFixed(1).replace('.', ',')} MB)` }),
      h('button', { class: 'btn btn-ghost btn-sm danger', type: 'button', text: 'Excluir', onclick: () => apagar(a, bucket, p) })))));
  }
}
async function apagar(a, bucket, p) {
  if (!confirm(`Excluir ${a.nome}?`)) return;
  await sb.storage.from(bucket).remove([a.path]);
  await sb.from('arquivos').delete().eq('id', a.id);
  abrirPedido(p.id);
}

// ---------- entrega e histórico ----------
function entrega(wrap, p) {
  const out = h('div', { 'aria-live': 'polite' });
  wrap.append(h('div', { class: 'box' }, h('h2', { text: 'Entrega' }),
    h('p', { class: 'muted', text: p.email_enviado_em ? `Entrega enviada em ${dth(p.email_enviado_em)}. Você pode reenviar se precisar.`
      : 'Quando tudo estiver pronto, envie a entrega. O cliente recebe um e-mail com os links dos arquivos finais (válidos por 7 dias), o pedido muda para Entregue e os arquivos ficam liberados na Área do Cliente.' }),
    p.saldo_pago ? null : msg('info', 'O saldo de 50% ainda está marcado como pendente.'),
    h('button', { class: 'btn btn-wa btn-sm', type: 'button', text: p.email_enviado_em ? 'Reenviar entrega por e-mail' : 'Enviar entrega por e-mail', onclick: async (ev) => {
      const { data: cli } = await sb.from('clientes').select('email').eq('id', p.cliente_id).single();
      if (!confirm(`Enviar a entrega para ${cli?.email}?`)) return;
      ev.target.disabled = true; toast(out, 'info', 'Enviando...');
      const { data, error } = await sb.functions.invoke('admin-entrega', { body: { acao: 'enviar_entrega', pedido_id: p.id } });
      let erro = error ? (await error.context?.json?.().catch(() => null))?.erro || error.message : data?.erro;
      if (erro) { ev.target.disabled = false; return toast(out, 'err', erro); }
      await abrirPedido(p.id);
      document.getElementById('pn-ped').prepend(msg('ok', `Entrega enviada para ${data.para}.`));
    } }), out));
}
async function historico(wrap, p) {
  const { data } = await sb.from('interacoes').select('*').eq('pedido_id', p.id).order('created_at', { ascending: false });
  const ta = h('textarea', { placeholder: 'Mensagem para o cliente (aparece no histórico do pedido)' });
  wrap.append(h('div', { class: 'box' }, h('h2', { text: 'Histórico' }),
    fld('Nova mensagem', ta),
    h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Adicionar ao histórico', onclick: async () => {
      if (!ta.value.trim()) return;
      await sb.from('interacoes').insert({ pedido_id: p.id, autor: 'admin', tipo: 'observacao', texto: ta.value.trim() });
      abrirPedido(p.id);
    } }),
    h('ul', { class: 'hist' }, (data || []).map((i) => h('li', null,
      h('time', { text: `${dth(i.created_at)} · ${i.autor === 'cliente' ? 'Cliente' : i.autor === 'admin' ? 'Você' : 'Sistema'} · ${i.tipo.replace('_', ' ')}` }),
      h('span', { style: 'white-space:pre-wrap', text: i.texto || '' }))))));
}

// ---------- avaliações do Google mostradas na home ----------
async function avaliacoes() {
  state.cliente = null; lista();
  const main = document.getElementById('pn-main'); main.innerHTML = '';
  const { data } = await sb.from('config').select('valor').eq('chave', 'avaliacoes_site').maybeSingle();
  let a = {}; try { a = data?.valor ? JSON.parse(data.valor) : {}; } catch (e) { a = {}; }
  const itens = a.itens || [];
  const url = h('input', { type: 'url', value: a.url || '', placeholder: 'https://share.google/...' });
  const nota = h('input', { type: 'number', step: '0.1', min: '1', max: '5', value: a.nota ?? '5' });
  const total = h('input', { type: 'number', min: '0', value: a.total ?? '' });
  const linhas = [0, 1, 2].map((i) => ({
    nome: h('input', { value: itens[i]?.nome || '', placeholder: 'Nome de quem avaliou' }),
    quando: h('input', { value: itens[i]?.quando || '', placeholder: 'Ex.: há 1 ano' }),
    texto: h('textarea', { value: itens[i]?.texto || '', placeholder: 'Copie aqui o comentário, do jeito que está no Google' }),
  }));
  const out = h('div', { 'aria-live': 'polite' });
  main.append(h('form', { class: 'box', onsubmit: async (ev) => {
    ev.preventDefault();
    const v = {
      url: url.value.trim() || null, nota: nota.value ? Number(nota.value) : null, total: total.value ? Number(total.value) : null,
      itens: linhas.map((l) => ({ nome: l.nome.value.trim(), quando: l.quando.value.trim(), texto: l.texto.value.trim(), nota: 5 })).filter((x) => x.nome && x.texto),
    };
    const { error } = await sb.from('config').upsert({ chave: 'avaliacoes_site', valor: JSON.stringify(v) });
    toast(out, error ? 'err' : 'ok', error ? error.message : `Salvo. A home mostra ${v.itens.length} avaliaç${v.itens.length === 1 ? 'ão' : 'ões'} em até 10 minutos.`);
  } }, h('h2', { text: 'Avaliações do Google na home' }),
    h('p', { class: 'muted', text: 'Grátis: copie do seu perfil no Google 3 avaliações de 5 estrelas com comentário. Use só avaliações reais, com o nome e o texto como estão lá. Se ficar vazio, a seção não aparece no site.' }),
    h('div', { class: 'row3' }, fld('Link do seu perfil no Google', url), fld('Nota no Google', nota), fld('Total de avaliações', total)),
    linhas.map((l, i) => h('div', { class: 'box', style: 'margin-top:16px' }, h('h3', { text: `Avaliação ${i + 1}`, style: 'margin-top:0' }),
      h('div', { class: 'row2' }, fld('Nome', l.nome), fld('Quando', l.quando)), fld('Comentário', l.texto))),
    h('button', { class: 'btn btn-wa btn-sm', type: 'submit', style: 'margin-top:16px', text: 'Salvar avaliações' }), out));
}

// ---------- meus dados (contratado) ----------
async function meusDados() {
  state.cliente = null; lista();
  const main = document.getElementById('pn-main'); main.innerHTML = '';
  const eu = await carregarEu();
  const F = {
    nome: h('input', { value: eu.nome || '', autocomplete: 'name' }),
    nacionalidade: h('input', { value: eu.nacionalidade || 'brasileiro' }),
    estado_civil: h('input', { value: eu.estado_civil || '', placeholder: 'solteiro, casado...' }),
    documento: h('input', { value: eu.documento || '', inputmode: 'numeric' }),
    endereco: h('input', { value: eu.endereco || '', placeholder: 'Rua, número, bairro, cidade/UF, CEP' }),
    cidade: h('input', { value: eu.cidade || '', placeholder: 'São Paulo/SP' }),
    foro: h('input', { value: eu.foro || '', placeholder: 'São Paulo/SP' }),
  };
  const out = h('div', { 'aria-live': 'polite' });
  main.append(h('form', { class: 'box', onsubmit: async (ev) => {
    ev.preventDefault();
    const v = {}; for (const [k, x] of Object.entries(F)) v[k] = x.value.trim();
    v.documento = digits(v.documento);
    const { error } = await sb.from('config').upsert({ chave: 'contratado', valor: JSON.stringify(v) });
    toast(out, error ? 'err' : 'ok', error ? error.message : 'Dados salvos. Os contratos novos já saem com eles. Para atualizar um pedido antigo, abra e salve o pedido.');
  } }, h('h2', { text: 'Meus dados para os contratos' }),
    h('p', { class: 'muted', text: 'Você preenche uma vez só. Esses dados entram como CONTRATADO em todos os contratos. Ficam guardados no seu painel e só aparecem no contrato de cada cliente.' }),
    fld('Nome completo', F.nome),
    h('div', { class: 'row3' }, fld('Nacionalidade', F.nacionalidade), fld('Estado civil', F.estado_civil), fld('CPF ou CNPJ', F.documento)),
    fld('Endereço completo', F.endereco),
    h('div', { class: 'row2' }, fld('Cidade onde o contrato é assinado', F.cidade), fld('Cidade do foro', F.foro, 'Normalmente a sua cidade.')),
    h('button', { class: 'btn btn-wa btn-sm', type: 'submit', text: 'Salvar meus dados' }), out));
}

// ---------- modelo de contrato ----------
async function modelo() {
  state.cliente = null; lista();
  const main = document.getElementById('pn-main'); main.innerHTML = '';
  const { data } = await sb.from('config').select('valor').eq('chave', 'contrato_padrao').maybeSingle();
  const ta = h('textarea', { value: data?.valor || window.AF_CONTRATO_PADRAO || '', style: 'min-height:60vh;font-size:14px' });
  const pv = h('div');
  const out = h('div', { 'aria-live': 'polite' });
  main.append(h('form', { class: 'box', onsubmit: async (ev) => {
    ev.preventDefault();
    const { error } = await sb.from('config').upsert({ chave: 'contrato_padrao', valor: ta.value });
    toast(out, error ? 'err' : 'ok', error ? error.message : 'Modelo salvo.');
  } }, h('h2', { text: 'Modelo de contrato' }),
    h('p', { class: 'muted', text: 'Este é o texto base de todos os contratos. O que está entre chaves duplas, como {{CLIENTE_NOME}}, é preenchido sozinho com os seus dados, os do cliente e os do pedido. Revise com um advogado antes de usar.' }),
    data?.valor ? null : msg('info', 'Este é o modelo inicial, adaptado das suas regras. Ele só fica guardado depois que você salvar.'),
    ta, h('div', { class: 'btns', style: 'margin-top:12px' }, h('button', { class: 'btn btn-wa btn-sm', type: 'submit', text: 'Salvar modelo' }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Ver como fica', onclick: () => { pv.innerHTML = ''; pv.append(AFContrato.render(ta.value)); } })), out, pv));
}

init();
