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
    await carregarClientes(); abrirCliente(data);
    document.getElementById('pn-main').prepend(msg('ok', 'Cliente salvo.'));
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

function preencherContrato(modelo, c, p) {
  const doc = c.cnpj ? `${c.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')}` : c.cpf ? c.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : '[CPF/CNPJ]';
  const end = [c.endereco, c.cidade && c.uf ? `${c.cidade}/${c.uf}` : c.cidade, c.cep ? 'CEP ' + c.cep : null].filter(Boolean).join(', ') || '[ENDEREÇO]';
  const v = Number(p.valor || 0);
  const map = {
    NUMERO: p.numero ?? '', CLIENTE_NOME: c.razao_social || c.nome, CLIENTE_DOC: doc, CLIENTE_ENDERECO: end,
    CLIENTE_CONTATO: [c.celular, c.email].filter(Boolean).join(' / '), SERVICO: p.servico || p.titulo,
    VALOR: v ? brl(v) : '[VALOR]', SINAL: v ? brl(v / 2) : '[SINAL]', SALDO: v ? brl(v / 2) : '[SALDO]',
    PRAZO: p.prazo ? `até ${dt(p.prazo)}` : '[PRAZO]',
    URGENCIA: p.urgente ? 'Este pedido foi contratado com prazo de urgência, e o valor total já inclui o acréscimo.' : '',
    ALTERACOES: String(p.alteracoes_incluidas ?? 3), VALOR_ALTERACAO: brl(p.valor_alteracao_extra ?? 15),
    ESCOPO: p.descricao || '[Escopo do serviço, o que não está incluído, etapas, prazos e arquivos de entrega]',
  };
  return modelo.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in map ? map[k] : m));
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
    forma_pagamento: h('select', null, ['', 'Pix', 'Cartão de débito (link Mercado Pago)', 'Cartão de crédito (link Mercado Pago)'].map((x) => h('option', { value: x, text: x || 'Não definida' }))),
    alteracoes_incluidas: h('input', { type: 'number', min: '0', value: p.alteracoes_incluidas }),
    alteracoes_usadas: h('input', { type: 'number', min: '0', value: p.alteracoes_usadas }),
    valor_alteracao_extra: h('input', { type: 'number', step: '0.01', min: '0', value: p.valor_alteracao_extra }),
    contrato_texto: h('textarea', { value: p.contrato_texto || '', style: 'min-height:260px;font-size:14px' }),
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
    valor_alteracao_extra: Number(F.valor_alteracao_extra.value || 0), contrato_texto: F.contrato_texto.value.trim() || null,
  });
  async function salvar(novaVersao) {
    const row = dados();
    if (!row.titulo) return toast(out, 'err', 'Dê um título ao pedido.');
    if (p.id && novaVersao) row.contrato_versao = (p.contrato_versao || 1) + 1;
    const q = p.id ? sb.from('pedidos').update(row).eq('id', p.id).select().single() : sb.from('pedidos').insert(row).select().single();
    const { data, error } = await q;
    if (error) return toast(out, 'err', error.message);
    abrirCliente(c);
    await abrirPedido(data.id);
    document.getElementById('pn-ped').prepend(msg('ok', novaVersao ? `Pedido salvo. O contrato agora está na versão ${data.contrato_versao} e o cliente precisa aceitar de novo.` : 'Pedido salvo.'));
  }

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
    h('h3', { text: 'Contrato' }),
    h('p', { class: 'muted', text: p.id ? `Versão ${p.contrato_versao}. Se o cliente já aceitou e você mudar o texto, salve como nova versão para ele aceitar de novo.` : 'Salve o pedido primeiro e depois gere o contrato a partir do modelo.' }),
    F.contrato_texto,
    h('div', { class: 'btns', style: 'margin-top:12px' },
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Gerar contrato do modelo', onclick: async () => {
        const { data } = await sb.from('config').select('valor').eq('chave', 'contrato_padrao').maybeSingle();
        const modelo = data?.valor || window.AF_CONTRATO_PADRAO || '';
        if (!modelo) return toast(out, 'err', 'Cadastre o modelo de contrato primeiro.');
        if (F.contrato_texto.value.trim() && !confirm('Substituir o texto atual do contrato?')) return;
        F.contrato_texto.value = preencherContrato(modelo, c, { ...p, ...dados() });
      } }),
      p.id ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Salvar como nova versão do contrato', onclick: () => salvar(true) }) : null),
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

// ---------- modelo de contrato ----------
async function modelo() {
  state.cliente = null; lista();
  const main = document.getElementById('pn-main'); main.innerHTML = '';
  const { data } = await sb.from('config').select('valor').eq('chave', 'contrato_padrao').maybeSingle();
  const ta = h('textarea', { value: data?.valor || window.AF_CONTRATO_PADRAO || '', style: 'min-height:60vh;font-size:14px' });
  const out = h('div', { 'aria-live': 'polite' });
  main.append(h('form', { class: 'box', onsubmit: async (ev) => {
    ev.preventDefault();
    const { error } = await sb.from('config').upsert({ chave: 'contrato_padrao', valor: ta.value });
    toast(out, error ? 'err' : 'ok', error ? error.message : 'Modelo salvo.');
  } }, h('h2', { text: 'Modelo de contrato' }),
    h('p', { class: 'muted', text: 'Troque o que está entre colchetes pelos seus dados uma vez só. O que está entre chaves duplas, como {{CLIENTE_NOME}}, é preenchido sozinho com os dados de cada cliente e pedido. Revise com um advogado antes de usar.' }),
    data?.valor ? null : msg('info', 'Este é o modelo inicial, adaptado das suas regras. Ele só fica guardado depois que você salvar.'),
    ta, h('button', { class: 'btn btn-wa btn-sm', type: 'submit', style: 'margin-top:12px', text: 'Salvar modelo' }), out));
}

init();
