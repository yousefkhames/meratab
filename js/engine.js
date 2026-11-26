/* Meratab engine: Egypt salary net calculator. Pure functions, no DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MeratabEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Social insurance wage limits (monthly, EGP). Source: NOSI news 30/11/2025; PwC Tax Summaries.
  var YEARS = {
    2025: { insMin: 2300, insMax: 14500, projected: false },
    2026: { insMin: 2700, insMax: 16700, projected: false },
    2027: { insMin: 3200, insMax: 19300, projected: true }
  };
  var CONST = {
    employeeRate: 0.11,      // Law 148/2019, employee share
    employerRate: 0.1875,    // employer share
    exemption: 20000,        // personal exemption, annual, salary income (Art. 13 as amended)
    martyrsRate: 0.0005,     // 5 per 10,000 of gross monthly salary (Law 16/2018, ext. Law 4/2021)
    minWage: 7000            // national minimum wage (PwC, reviewed Aug 2026)
  };
  // Article 8, Law 91/2005 as replaced (annual net income, EGP). Band = [upper limit, rate].
  var BANDS = [[40000, 0], [55000, 0.10], [70000, 0.15], [200000, 0.20], [400000, 0.225], [Infinity, 0.25]];

  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function r2(x) { return Math.round(x * 100) / 100; }

  // Annual income tax on annual net income (after exemption and deductions).
  function annualTax(net) {
    net = Math.floor(num(net) / 10) * 10; // rounded down to nearest 10 EGP
    if (net <= 0) return 0;
    if (net > 1200000) return 0.25 * 1200000 + 0.275 * (net - 1200000);
    var start = 0;
    if (net > 900000) start = 4;
    else if (net > 800000) start = 3;
    else if (net > 700000) start = 2;
    else if (net > 600000) start = 1;
    var tax = 0, prev = 0;
    for (var i = start; i < BANDS.length; i++) {
      var hi = BANDS[i][0], rate = BANDS[i][1];
      if (net > prev) tax += (Math.min(net, hi) - prev) * rate;
      prev = hi;
      if (net <= hi) break;
    }
    return tax;
  }

  // Per-band breakdown for display.
  function bandBreakdown(net) {
    net = Math.floor(num(net) / 10) * 10;
    var out = [];
    if (net > 1200000) {
      out.push({ from: 0, to: 1200000, rate: 0.25, amount: 1200000, tax: 300000 });
      out.push({ from: 1200000, to: null, rate: 0.275, amount: net - 1200000, tax: 0.275 * (net - 1200000) });
      return out;
    }
    var start = net > 900000 ? 4 : net > 800000 ? 3 : net > 700000 ? 2 : net > 600000 ? 1 : 0;
    var prev = 0;
    for (var i = start; i < BANDS.length && net > prev; i++) {
      var hi = BANDS[i][0], rate = BANDS[i][1];
      var amt = Math.min(net, hi) - prev;
      out.push({ from: prev, to: hi === Infinity ? null : hi, rate: rate, amount: amt, tax: amt * rate });
      prev = hi;
    }
    return out;
  }

  /**
   * calc(opts)
   * gross: monthly gross; insurable: monthly insurable wage (defaults to gross); insured: bool
   * bonus: annual taxable extras (not insured); privIns: monthly deductible private insurance
   * otherDed: monthly after-tax deductions (loans, union, etc.); year: 2025|2026|2027
   */
  function calc(o) {
    o = o || {};
    var y = YEARS[o.year] || YEARS[2026];
    var gross = num(o.gross), bonus = num(o.bonus), priv = num(o.privIns), other = num(o.otherDed);
    var insured = o.insured !== false;
    var insurable = (o.insurable === undefined || o.insurable === '' || o.insurable === null) ? gross : num(o.insurable);
    insurable = Math.min(insurable, gross); // cannot insure more than is paid
    var base = 0;
    if (insured && gross > 0) base = Math.min(Math.max(insurable, y.insMin), y.insMax);
    var insEmp = r2(base * CONST.employeeRate);
    var insEr = r2(base * CONST.employerRate);
    var annualGross = gross * 12 + bonus;
    var annualIns = insEmp * 12;
    var annualPriv = priv * 12;
    var taxable = annualGross - annualIns - annualPriv - (annualGross > 0 ? CONST.exemption : 0);
    if (taxable < 0) taxable = 0;
    var rounded = Math.floor(taxable / 10) * 10;
    var taxYear = r2(annualTax(taxable));
    var martyrs = r2(gross * CONST.martyrsRate);
    var taxMonth = r2(taxYear / 12);
    var netMonth = r2(gross - insEmp - priv - taxMonth - martyrs - other + bonus / 12);
    // Note: bonus is spread over 12 months in the monthly figure; its tax is inside taxYear.
    var netYear = r2(netMonth * 12);
    var totalDed = r2(insEmp * 12 + priv * 12 + taxYear + martyrs * 12 + other * 12);
    var effective = annualGross > 0 ? (taxYear + insEmp * 12 + martyrs * 12) / annualGross : 0;
    var avgTax = annualGross > 0 ? taxYear / annualGross : 0;
    // Marginal: how much of an extra 1,000 EGP/month gross is kept.
    var marginalKeep = 0;
    if (gross > 0 && !o._nm) {
      var o2 = {}; for (var k in o) o2[k] = o[k];
      o2.gross = gross + 1000; o2._nm = true;
      if (o.insurable !== undefined && o.insurable !== '' && o.insurable !== null) o2.insurable = num(o.insurable) + 1000;
      marginalKeep = (calc(o2).netMonth - netMonth) / 1000;
    }
    return {
      year: o.year in YEARS ? Number(o.year) : 2026, projected: y.projected,
      gross: gross, bonus: bonus, insurableUsed: base, insEmp: insEmp, insEr: insEr,
      annualGross: r2(annualGross), taxable: taxable, taxableRounded: rounded, taxYear: taxYear,
      taxMonth: taxMonth, martyrs: martyrs, priv: priv, other: other,
      netMonth: netMonth, netYear: netYear, totalDeductionsYear: totalDed,
      effectiveRate: effective, incomeTaxRate: avgTax, marginalKeep: marginalKeep,
      employerCostYear: r2(annualGross + insEr * 12),
      belowMinWage: gross > 0 && gross < CONST.minWage,
      bands: bandBreakdown(taxable)
    };
  }
  // Find the monthly gross that gives a target monthly net (same other inputs).
  function grossForNet(target, o) {
    target = num(target);
    if (!target) return 0;
    var lo = 0, hi = Math.max(target * 3, 10000);
    var base = {}; for (var k in (o || {})) base[k] = o[k];
    base.insurable = undefined; // reverse mode insures the full gross, within limits
    function f(g) { base.gross = g; return calc(base).netMonth; }
    while (f(hi) < target && hi < 1e8) hi *= 2;
    for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2; if (f(mid) < target) lo = mid; else hi = mid; }
    return r2(hi);
  }

  // Compare offers. offers: [{name, gross, bonus, privIns, insured, commute, benefits}]
  function compare(offers, year) {
    var rows = (offers || []).map(function (of, i) {
      var c = calc({ gross: of.gross, bonus: of.bonus, privIns: of.privIns, insured: of.insured, year: year, otherDed: 0 });
      var commute = num(of.commute) * 12;
      var benefits = num(of.benefits) * 12;
      var cash = c.netYear;
      var real = r2(cash - commute);
      return { idx: i, name: of.name || ('#' + (i + 1)), calc: c, commuteYear: commute, benefitsYear: benefits,
        cashYear: cash, realYear: real, totalValueYear: r2(real + benefits) };
    });
    var best = null;
    rows.forEach(function (r) { if (!best || r.totalValueYear > best.totalValueYear) best = r; });
    rows.forEach(function (r) { r.gapToBest = best ? r2(best.totalValueYear - r.totalValueYear) : 0; r.isBest = best && r.idx === best.idx; });
    return { rows: rows, best: best };
  }

  return { YEARS: YEARS, CONST: CONST, BANDS: BANDS, annualTax: annualTax, bandBreakdown: bandBreakdown,
           calc: calc, grossForNet: grossForNet, compare: compare };
});
