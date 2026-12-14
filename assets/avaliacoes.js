/* Avaliações do Google na home: 3 avaliações de 5 estrelas com comentário. */
(function () {
  var sec = document.getElementById('avaliacoes'); if (!sec) return;
  var URL_ = 'https://zhcqrctsdvrouqbuwzsm.supabase.co/functions/v1/avaliacoes';
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  var STAR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="url(#avg)" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/></svg>';
  fetch(URL_, { headers: { apikey: 'sb_publishable_2T78YWB3euh_t1T-kcOgtg_3MiOrYez' } }).then(function (r) { return r.json(); }).then(function (d) {
    var itens = (d && d.itens) || []; if (!itens.length) return;
    var grid = sec.querySelector('.av-grid');
    itens.forEach(function (v) {
      var card = el('figure', 'av-card');
      var stars = el('div', 'av-stars'); stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', v.nota + ' de 5 estrelas');
      stars.innerHTML = STAR.repeat(v.nota);
      var q = el('blockquote', 'av-txt', v.texto);
      var cap = el('figcaption', 'av-who');
      if (v.foto) { var im = el('img', 'av-img'); im.src = v.foto; im.alt = ''; im.width = 44; im.height = 44; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; cap.append(im); }
      else { var ini = el('span', 'av-img av-ini', (v.nome || '?').trim().charAt(0).toUpperCase()); ini.setAttribute('aria-hidden', 'true'); cap.append(ini); }
      var nm = el('span', 'av-nome'); nm.append(el('b', null, v.nome)); nm.append(el('small', null, 'Avaliação no Google' + (v.quando ? ' · ' + v.quando : '')));
      cap.append(nm);
      card.append(stars, q, cap); grid.append(card);
    });
    var meta = sec.querySelector('.av-meta');
    if (d.nota && d.total) meta.textContent = 'Nota ' + String(d.nota.toFixed ? d.nota.toFixed(1) : d.nota).replace('.', ',') + ' no Google, com ' + d.total + (d.total > 1 ? ' avaliações.' : ' avaliação.');
    var lk = sec.querySelector('.av-link');
    if (d.url && /^https:\/\/(maps\.google\.com|www\.google\.com|google\.com|maps\.app\.goo\.gl)\//.test(d.url)) { lk.href = d.url; lk.hidden = false; }
    sec.hidden = false;
  }).catch(function () {});
})();
