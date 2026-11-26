(function () {
  'use strict';
  var E = window.MeratabEngine, $ = function (id) { return document.getElementById(id); };
  var KEY = 'meratab.v1';
  var state = load();

  function defaults() {
    return { lang: (navigator.language || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar', year: 2026, tab: 'calc',
      f: { gross: '', insured: true, insurable: '', bonus: '', priv: '', other: '' },
      target: '', revInsured: true,
      offers: [{ name: '', gross: '', bonus: '', commute: '', benefits: '', insured: true }, { name: '', gross: '', bonus: '', commute: '', benefits: '', insured: true }],
      saved: [] };
  }
  function load() {
    var d = defaults();
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) { for (var k in s) d[k] = s[k]; } } catch (e) {}
    var h = location.hash.match(/^#s=(.+)$/);
    if (h) { try { var p = JSON.parse(decodeURIComponent(escape(atob(h[1])))); if (p && p.f) { d.f = p.f; d.year = p.year || d.year; d.tab = 'calc'; } } catch (e) {} }
    return d;
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function T() { return window.I18N[state.lang]; }
  function fmt(n, dec) {
    n = Number(n) || 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: dec === undefined ? (Math.abs(n % 1) > 0.004 ? 2 : 0) : dec, maximumFractionDigits: dec === undefined ? 2 : dec });
  }
  function pct(x, d) { return (x * 100).toLocaleString('en-US', { maximumFractionDigits: d === undefined ? 1 : d }) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('show'); }, 2200); }

  function applyLang() {
    var t = T();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = state.lang === 'ar' ? 'مرتّب | Meratab: حاسبة صافي المرتب في مصر' : 'Meratab: Egypt net salary calculator';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { var v = t[el.getAttribute('data-i18n')]; if (typeof v === 'string') el.textContent = v; });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) { el.placeholder = t[el.getAttribute('data-i18n-ph')]; });
    $('langBtn').textContent = state.lang === 'ar' ? 'EN' : 'عربي';
  }

  function inputs() {
    var f = state.f;
    return { gross: f.gross, insured: f.insured, insurable: f.insurable, bonus: f.bonus, privIns: f.priv, otherDed: f.other, year: state.year };
  }

  function slipHTML(c, t, title, extra) {
    if (!c.gross) return '<div class="slip-in"><h3>' + esc(title) + '</h3><p class="empty">' + t.empty + '</p></div>';
    var rows = [[t.mGross, c.gross, '']];
    if (c.bonus) rows.push([t.mBonus, c.bonus / 12, '']);
    rows.push([t.mIns, -c.insEmp, 'neg']);
    rows.push([t.mTax, -c.taxMonth, 'neg']);
    rows.push([t.mMartyrs, -c.martyrs, 'neg']);
    if (c.priv) rows.push([t.mPriv, -c.priv, 'neg']);
    if (c.other) rows.push([t.mOther, -c.other, 'neg']);
    var h = '<div class="slip-in"><h3>' + esc(title) + '</h3><dl class="lines">';
    rows.forEach(function (r) { h += '<div class="ln ' + r[2] + '"><dt>' + r[0] + '</dt><i></i><dd>' + (r[1] < 0 ? '−' : '') + fmt(Math.abs(r[1])) + '</dd></div>'; });
    h += '</dl><div class="netbox"><span>' + t.mNet + '</span><b id="netVal">' + fmt(c.netMonth) + ' <small>' + t.egp + '</small></b></div>';
    h += '<div class="facts"><div><small>' + t.yNet + '</small><b>' + fmt(c.netYear, 0) + '</b></div><div><small>' + t.eff + '</small><b>' + pct(c.effectiveRate) + '</b></div></div>';
    h += '<p class="margin">' + t.margin + ' <b>' + fmt(c.marginalKeep * 1000, 0) + '</b> ' + t.egp + '</p>';
    h += '<p class="margin dim">' + t.employer + ': <b>' + fmt(c.employerCostYear, 0) + '</b></p>';
    if (extra) h += extra;
    return h + '</div>';
  }

  function renderCalc() {
    var t = T(), c = E.calc(inputs());
    $('slip').innerHTML = slipHTML(c, t, t.slipTitle);
    var w = [];
    if (c.belowMinWage) w.push(t.warnMin);
    if (c.projected) w.push(t.warnProj);
    $('warn').textContent = w.join(' ');
    $('insurableRow').hidden = !state.f.insured;
    // split bar per 100
    var legend = $('legend'), bar = $('bar');
    if (!c.gross) { bar.innerHTML = ''; legend.innerHTML = ''; $('splitCard').hidden = true; $('bandsCard').hidden = true; }
    else {
      $('splitCard').hidden = false; $('bandsCard').hidden = false;
      var tot = c.gross + c.bonus / 12;
      var parts = [['net', c.netMonth, t.sNet], ['tax', c.taxMonth, t.sTax], ['ins', c.insEmp, t.sIns], ['oth', Math.max(0, tot - c.netMonth - c.taxMonth - c.insEmp), t.sOther]];
      var bh = '', lh = '';
      parts.forEach(function (p) {
        var share = tot > 0 ? Math.max(0, p[1]) / tot : 0;
        if (share < 0.0005) return;
        bh += '<span class="seg ' + p[0] + '" style="flex:' + share + '"></span>';
        lh += '<li><i class="dot ' + p[0] + '"></i>' + p[2] + ' <b>' + fmt(share * 100, 1) + '</b></li>';
      });
      bar.innerHTML = bh; legend.innerHTML = lh;
      bar.setAttribute('aria-label', t.splitTitle);
      var bd = '<p class="hint">' + t.bTaxable + ': <b>' + fmt(c.taxableRounded, 0) + '</b></p>';
      if (!c.bands.length) bd += '<p>' + t.bNone + '</p>';
      else {
        bd += '<table class="tbl"><thead><tr><th>' + t.bFrom + '</th><th>' + t.bTo + '</th><th>' + t.bRate + '</th><th>' + t.bAmt + '</th><th>' + t.bTax + '</th></tr></thead><tbody>';
        c.bands.forEach(function (b) { bd += '<tr><td>' + fmt(b.from, 0) + '</td><td>' + (b.to === null ? t.above : fmt(b.to, 0)) + '</td><td>' + pct(b.rate) + '</td><td>' + fmt(b.amount, 0) + '</td><td>' + fmt(b.tax) + '</td></tr>'; });
        bd += '</tbody></table><p class="hint">' + fmt(c.taxYear) + ' / ' + t.perYear + '</p>';
      }
      $('bands').innerHTML = bd;
    }
    var mini = $('mini');
    mini.hidden = !c.gross || state.tab !== 'calc';
    $('miniVal').textContent = fmt(c.netMonth) + ' ' + t.egp;
    renderSaved();
  }

  function renderRev() {
    var t = T(), tg = Number(state.target) || 0;
    if (!tg) { $('revSlip').innerHTML = slipHTML({ gross: 0 }, t, t.revNeed); return; }
    var g = E.grossForNet(tg, { insured: state.revInsured, year: state.year });
    var c = E.calc({ gross: g, insured: state.revInsured, year: state.year });
    var head = '<div class="need"><small>' + t.revNeed + '</small><b id="needVal">' + fmt(g, 0) + ' <em>' + t.egp + '</em></b></div>';
    $('revSlip').innerHTML = slipHTML(c, t, t.slipTitle, '<p class="hint">' + t.revNote + '</p>').replace('<div class="slip-in">', '<div class="slip-in">' + head);
  }

  function renderOffers() {
    var t = T(), h = '';
    state.offers.forEach(function (o, i) {
      h += '<div class="card offer" data-i="' + i + '"><div class="oh"><input class="nm" data-k="name" value="' + esc(o.name) + '" placeholder="' + t.offerDef + ' ' + (i + 1) + '" aria-label="' + t.offerName + '">' +
        (state.offers.length > 2 ? '<button class="x" type="button" data-rm="' + i + '" aria-label="' + t.remove + '">×</button>' : '') + '</div>' +
        '<div class="two"><label class="f"><span>' + t.offerGross + '</span><input data-k="gross" type="number" inputmode="decimal" min="0" step="any" value="' + esc(o.gross) + '"></label>' +
        '<label class="f"><span>' + t.offerBonus + '</span><input data-k="bonus" type="number" inputmode="decimal" min="0" step="any" value="' + esc(o.bonus) + '"></label></div>' +
        '<div class="two"><label class="f"><span>' + t.offerCommute + '</span><input data-k="commute" type="number" inputmode="decimal" min="0" step="any" value="' + esc(o.commute) + '"></label></div>' +
        '<label class="f"><span>' + t.offerBen + '</span><input data-k="benefits" type="number" inputmode="decimal" min="0" step="any" value="' + esc(o.benefits) + '"></label></div>' +
        '<label class="chk"><input data-k="insured" type="checkbox"' + (o.insured ? ' checked' : '') + '><span>' + t.offerIns + '</span></label></div>';
    });
    $('offers').innerHTML = h;
    $('addOffer').hidden = state.offers.length >= 4;
    renderCmp();
  }
  function renderCmp() {
    var t = T();
    var valid = state.offers.map(function (o, i) { return { o: o, i: i }; }).filter(function (x) { return Number(x.o.gross) > 0; });
    if (valid.length < 2) { $('cmpResult').innerHTML = '<p class="empty">' + t.needTwo + '</p>'; return; }
    var offers = valid.map(function (x) { var o = x.o; return { name: o.name || (t.offerDef + ' ' + (x.i + 1)), gross: o.gross, bonus: o.bonus, commute: o.commute, benefits: o.benefits, insured: o.insured }; });
    var r = E.compare(offers, state.year);
    var sorted = r.rows.slice().sort(function (a, b) { return b.totalValueYear - a.totalValueYear; });
    var second = sorted[1];
    var gap = second ? Math.round(sorted[0].totalValueYear - second.totalValueYear) : 0;
    var h = '<p class="verdict" id="verdict">' + t.verdict(esc(r.best.name), gap > 0 ? fmt(gap, 0) : '') + '</p><div class="scroll"><table class="tbl cmp"><thead><tr><th></th>';
    sorted.forEach(function (x) { h += '<th class="' + (x.isBest ? 'best' : '') + '">' + esc(x.name) + (x.isBest ? ' <em>' + t.rBest + '</em>' : '') + '</th>'; });
    h += '</tr></thead><tbody>';
    function row(label, fn, cls) { h += '<tr class="' + (cls || '') + '"><th>' + label + '</th>'; sorted.forEach(function (x) { h += '<td>' + fn(x) + '</td>'; }); h += '</tr>'; }
    row(t.mGross, function (x) { return fmt(x.calc.gross); });
    row(t.rNetM, function (x) { return fmt(x.calc.netMonth, 2); });
    row(t.rCash, function (x) { return fmt(x.cashYear, 0); });
    row(t.rCommute, function (x) { return x.commuteYear ? '−' + fmt(x.commuteYear, 0) : '—'; });
    row(t.rBen, function (x) { return x.benefitsYear ? '+' + fmt(x.benefitsYear, 0) : '—'; });
    row(t.rTotal, function (x) { return fmt(x.totalValueYear, 0); }, 'tot');
    row(t.eff, function (x) { return pct(x.calc.effectiveRate); });
    row(t.rGap, function (x) { return x.isBest ? '—' : fmt(x.gapToBest, 0); });
    $('cmpResult').innerHTML = h + '</tbody></table></div>';
  }

  function renderRules() {
    var t = T(), y = Object.assign({ year: state.year }, E.YEARS[state.year]);
    var h = '<h2>' + t.rulesTitle + '</h2><p class="hint">' + t.rulesNote + ' ' + t.verified + '</p><dl class="rules">';
    [['rIns', t.rInsDesc(y)], ['rEx', t.rExDesc], ['rBr', t.rBrDesc], ['rMonth', t.rMonthDesc], ['rMar', t.rMarDesc], ['rMin', t.rMinDesc]].forEach(function (p) {
      h += '<div><dt>' + t[p[0]] + '</dt><dd>' + p[1] + '</dd></div>';
    });
    h += '</dl><h3>' + t.srcTitle + '</h3><ol class="src">';
    window.SOURCES.forEach(function (s) { h += '<li><a href="' + s.u + '" target="_blank" rel="noopener">' + esc(s.t) + '</a></li>'; });
    h += '</ol><h3>' + t.limTitle + '</h3><ul>';
    t.lim.forEach(function (l) { h += '<li>' + l + '</li>'; });
    $('rulesBox').innerHTML = h + '</ul>';
  }

  function renderSaved() {
    var t = T(), ul = $('saved');
    $('savedCard').hidden = !state.saved.length;
    ul.innerHTML = state.saved.map(function (s, i) {
      var c = E.calc({ gross: s.f.gross, insured: s.f.insured, insurable: s.f.insurable, bonus: s.f.bonus, privIns: s.f.priv, otherDed: s.f.other, year: s.year });
      return '<li><div><b>' + esc(s.name) + '</b><small>' + fmt(s.f.gross, 0) + ' → ' + fmt(c.netMonth) + ' (' + s.year + ')</small></div><span><button type="button" class="mini" data-load="' + i + '">' + t.load + '</button><button type="button" class="mini danger" data-del="' + i + '">' + t.del + '</button></span></li>';
    }).join('');
  }

  function showTab(n) {
    state.tab = n;
    document.querySelectorAll('.tab').forEach(function (s) { s.hidden = s.getAttribute('data-tab') !== n; });
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === n); });
    $('mini').hidden = state.tab !== 'calc' || !Number(state.f.gross);
    persist(); window.scrollTo(0, 0);
  }
  function renderAll() { applyLang(); renderCalc(); renderRev(); renderOffers(); renderRules(); }

  function syncForm() {
    var f = state.f;
    $('gross').value = f.gross; $('insured').checked = !!f.insured; $('insurable').value = f.insurable;
    $('bonus').value = f.bonus; $('priv').value = f.priv; $('other').value = f.other;
    $('target').value = state.target; $('revInsured').checked = !!state.revInsured; $('year').value = String(state.year);
  }

  // events
  ['gross', 'insurable', 'bonus', 'priv', 'other'].forEach(function (id) {
    $(id).addEventListener('input', function () { state.f[id] = this.value; persist(); renderCalc(); });
  });
  $('insured').addEventListener('change', function () { state.f.insured = this.checked; persist(); renderCalc(); });
  $('calcForm').addEventListener('submit', function (e) { e.preventDefault(); });
  $('target').addEventListener('input', function () { state.target = this.value; persist(); renderRev(); });
  $('revInsured').addEventListener('change', function () { state.revInsured = this.checked; persist(); renderRev(); });
  $('year').addEventListener('change', function () { state.year = Number(this.value); persist(); renderAll(); });
  $('langBtn').addEventListener('click', function () { state.lang = state.lang === 'ar' ? 'en' : 'ar'; persist(); renderAll(); });
  document.querySelectorAll('.tabs button').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-go')); }); });
  $('resetBtn').addEventListener('click', function () { state.f = defaults().f; persist(); syncForm(); renderCalc(); history.replaceState(null, '', location.pathname); });
  $('saveBtn').addEventListener('click', function () {
    if (!Number(state.f.gross)) return;
    state.saved.unshift({ name: T().savedName + ' ' + fmt(state.f.gross, 0), f: JSON.parse(JSON.stringify(state.f)), year: state.year });
    state.saved = state.saved.slice(0, 20); persist(); renderSaved(); toast(T().saved);
  });
  $('saved').addEventListener('click', function (e) {
    var l = e.target.getAttribute('data-load'), d = e.target.getAttribute('data-del');
    if (l !== null) { var s = state.saved[+l]; state.f = JSON.parse(JSON.stringify(s.f)); state.year = s.year; persist(); syncForm(); renderCalc(); window.scrollTo(0, 0); }
    if (d !== null) { state.saved.splice(+d, 1); persist(); renderSaved(); }
  });
  $('shareBtn').addEventListener('click', function () {
    var enc = btoa(unescape(encodeURIComponent(JSON.stringify({ f: state.f, year: state.year }))));
    var url = location.origin + location.pathname + '#s=' + enc;
    history.replaceState(null, '', '#s=' + enc);
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast(T().copied); }, function () { toast(T().copied); });
  });
  $('csvBtn').addEventListener('click', function () {
    var c = E.calc(inputs()); if (!c.gross) return;
    var rows = [['item', 'EGP'], ['year_rules', c.year], ['gross_month', c.gross], ['bonus_year', c.bonus], ['insurance_employee_month', c.insEmp], ['income_tax_month', c.taxMonth], ['martyrs_fund_month', c.martyrs], ['private_insurance_month', c.priv], ['other_deductions_month', c.other], ['net_month', c.netMonth], ['net_year', c.netYear], ['effective_rate', c.effectiveRate.toFixed(4)], ['employer_cost_year', c.employerCostYear]];
    var blob = new Blob(['\ufeff' + rows.map(function (r) { return r.join(','); }).join('\n')], { type: 'text/csv' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'meratab.csv'; document.body.appendChild(a); a.click(); a.remove(); toast(T().csvDone);
  });
  $('printBtn').addEventListener('click', function () { window.print(); });
  $('addOffer').addEventListener('click', function () { if (state.offers.length < 4) { state.offers.push({ name: '', gross: '', bonus: '', commute: '', benefits: '', insured: true }); persist(); renderOffers(); } });
  $('offers').addEventListener('input', function (e) {
    var card = e.target.closest('.offer'); if (!card) return;
    var k = e.target.getAttribute('data-k'); state.offers[+card.getAttribute('data-i')][k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    persist(); renderCmp();
  });
  $('offers').addEventListener('click', function (e) {
    var r = e.target.getAttribute('data-rm'); if (r !== null) { state.offers.splice(+r, 1); persist(); renderOffers(); }
  });

  syncForm(); renderAll(); showTab(state.tab || 'calc');
  window.__meratab = { state: state };
})();

;if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
