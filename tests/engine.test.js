const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/engine.js');
const near = (a, b, d = 0.02) => assert.ok(Math.abs(a - b) <= d, `${a} vs ${b}`);

test('tax brackets: boundaries', () => {
  assert.equal(E.annualTax(0), 0);
  assert.equal(E.annualTax(40000), 0);
  near(E.annualTax(55000), 1500);
  near(E.annualTax(70000), 3750);
  near(E.annualTax(200000), 29750);
  near(E.annualTax(400000), 74750);
  near(E.annualTax(500000), 99750);
});
test('tax rounds net down to nearest 10', () => {
  assert.equal(E.annualTax(86809), E.annualTax(86800));
});
test('tax above 600k: lower bands fall away', () => {
  near(E.annualTax(650000), 55000 * 0.10 + 15000 * 0.15 + 130000 * 0.2 + 200000 * 0.225 + 250000 * 0.25);
  near(E.annualTax(750000), 70000 * 0.15 + 130000 * 0.2 + 200000 * 0.225 + 350000 * 0.25);
  near(E.annualTax(850000), 200000 * 0.2 + 200000 * 0.225 + 450000 * 0.25);
  near(E.annualTax(1000000), 400000 * 0.225 + 600000 * 0.25);
  near(E.annualTax(1300000), 300000 + 100000 * 0.275);
});
test('worked example 10,000 gross (2026) matches Ops360 published example', () => {
  const c = E.calc({ gross: 10000, year: 2026 });
  assert.equal(c.insEmp, 1100);
  near(c.taxMonth, 592.5);
  assert.equal(c.martyrs, 5);
  near(c.netMonth, 8302.5);
});
test('insurance cap and floor', () => {
  assert.equal(E.calc({ gross: 25000, year: 2026 }).insEmp, 1837);
  assert.equal(E.calc({ gross: 25000, year: 2025 }).insEmp, 1595);
  assert.equal(E.calc({ gross: 2000, year: 2026 }).insurableUsed, 2000 > 2700 ? 2000 : 2700);
});
test('25,000 gross matches published example within the 10-pound rounding rule', () => {
  const c = E.calc({ gross: 25000, year: 2026 });
  near(c.taxYear, 42788.75, 0.01); // published 42,790.10 does not round down to 10 EGP
  near(c.netMonth, 19584.77, 0.02);
});
test('not insured: no insurance', () => {
  const c = E.calc({ gross: 10000, insured: false });
  assert.equal(c.insEmp, 0);
  assert.ok(c.netMonth > 8302.5);
});
test('custom insurable wage is capped by gross and limits', () => {
  assert.equal(E.calc({ gross: 10000, insurable: 5000 }).insEmp, 550);
  assert.equal(E.calc({ gross: 10000, insurable: 99999 }).insEmp, 1100);
});
test('zero and junk input never NaN', () => {
  for (const g of [0, '', null, undefined, 'abc', -5]) {
    const c = E.calc({ gross: g });
    assert.equal(c.netMonth, 0); assert.ok(Number.isFinite(c.effectiveRate));
  }
});
test('low salary: no tax under the exemption', () => {
  const c = E.calc({ gross: 3000 });
  assert.equal(c.taxMonth, 0);
});
test('bonus raises tax and net', () => {
  const a = E.calc({ gross: 12000 }), b = E.calc({ gross: 12000, bonus: 24000 });
  assert.ok(b.taxYear > a.taxYear); assert.ok(b.netYear > a.netYear);
});
test('private insurance lowers taxable base', () => {
  const a = E.calc({ gross: 20000 }), b = E.calc({ gross: 20000, privIns: 500 });
  assert.ok(b.taxMonth < a.taxMonth);
});
test('net is monotonic in gross', () => {
  let prev = -1;
  for (let g = 1000; g <= 90000; g += 997) { const n = E.calc({ gross: g }).netMonth; assert.ok(n >= prev - 0.05, g); prev = n; }
});
test('law cliff at 600k taxable is reproduced, not smoothed', () => {
  assert.ok(E.annualTax(600010) - E.annualTax(600000) > 3900);
});
test('reverse: grossForNet round-trips', () => {
  for (const g of [4000, 8000, 15000, 40000, 120000]) {
    const n = E.calc({ gross: g }).netMonth;
    near(E.grossForNet(n, {}), g, 1.5);
  }
});
test('year rules differ', () => {
  assert.equal(E.calc({ gross: 30000, year: 2026 }).insEmp, 1837);
  assert.equal(E.calc({ gross: 30000, year: 2027 }).insEmp, 2123);
  assert.equal(E.calc({ gross: 30000, year: 2027 }).projected, true);
});
test('marginal keep is between 0 and 1', () => {
  for (const g of [5000, 15000, 60000]) { const m = E.calc({ gross: g }).marginalKeep; assert.ok(m > 0.5 && m < 1, String(m)); }
});
test('compare ranks by real yearly value and accounts for commute', () => {
  const r = E.compare([{ name: 'A', gross: 20000, commute: 0 }, { name: 'B', gross: 20500, commute: 1500 }], 2026);
  assert.equal(r.best.name, 'A');
  assert.equal(r.rows.find(x => x.name === 'B').gapToBest > 0, true);
  const r2 = E.compare([{ name: 'A', gross: 20000 }, { name: 'B', gross: 20000, benefits: 800 }], 2026);
  assert.equal(r2.best.name, 'B');
});
test('min wage flag', () => {
  assert.equal(E.calc({ gross: 6000 }).belowMinWage, true);
  assert.equal(E.calc({ gross: 7000 }).belowMinWage, false);
});
