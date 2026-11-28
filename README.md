<p align="center"><img src="docs/logo.svg" width="96" alt="Meratab logo"></p>

# Meratab | مرتّب

**Egypt net salary calculator.** Type your gross salary, see the payslip: social insurance, income tax by bracket, martyrs fund, and what is left. Compare job offers on what you really keep after commute costs and benefits.

**Live:** https://yousefkhames.github.io/meratab/

![Calculator](docs/screenshot-calculator.png)

## Screenshots

Captured from the live site (https://yousefkhames.github.io/meratab/).

<p>
  <img src="docs/screenshots/live-desktop.png" alt="meratab desktop view" width="640">
  <img src="docs/screenshots/live-mobile.png" alt="meratab mobile view" width="200">
</p>

## Features

- **Net salary payslip** for 2025, 2026 and projected 2027 rules: employee insurance (11%, with the year's floor and cap), annual-method income tax, martyrs fund, optional private insurance and other deductions.
- **Bracket-by-bracket tax table**, including the phase-out above EGP 600,000 and the 27.5% band above EGP 1.2M.
- **Net to gross**: type the take-home you want, get the gross to negotiate for.
- **Compare up to 4 job offers**: yearly net, commute cost, in-kind benefits, a ranked verdict and the gap to the best.
- "Of each extra 1,000 EGP you keep" marginal figure, employer yearly cost, effective deduction rate.
- Save calculations, copy a share link, export CSV, print.
- Arabic (RTL) and English, mobile first, nothing leaves your device (localStorage only). Installable and works offline after the first visit.
- **Rules and sources page** that cites every rule used, with the limits listed.

| Compare offers | Desktop | Arabic |
|---|---|---|
| ![Compare](docs/screenshot-compare.png) | ![Desktop](docs/screenshot-desktop.png) | ![Arabic](docs/screenshot-arabic.png) |

## Rules used and sources

| Rule | Value | Source |
|---|---|---|
| Employee / employer insurance | 11% / 18.75% of insurable wage | PwC Tax Summaries (Egypt, other taxes) |
| Insurable wage limits | 2025: 2,300 to 14,500 · 2026: 2,700 to 16,700 · 2027 (projected): 3,200 to 19,300 | [NOSI, 30 Nov 2025](https://www.nosi.gov.eg/ar/News/Pages/2025-11-30.aspx), [PwC](https://taxsummaries.pwc.com/Egypt/Individual/Other-taxes) |
| Personal exemption | EGP 20,000 a year | [NPI Egypt](https://npiegypt.com/articles/tax-alerts/egypt-tax-rates-and-thresholds) |
| Brackets | 0% to 40k, 10% to 55k, 15% to 70k, 20% to 200k, 22.5% to 400k, 25% above; phase-out above 600k; 27.5% above 1.2M | NPI Egypt (Law 91/2005 art. 8 as amended) |
| Monthly method | annualize, deduct, round down to 10 EGP, apply brackets, divide by 12 | [ETA payroll FAQ](https://www.eta.gov.eg/sites/default/files/2026-05/faqs-payroll-system-v4.pdf), [SalaryEG](https://www.salaryeg.com/en/guides/how-monthly-salary-tax-is-calculated) |
| Martyrs fund | 0.05% of monthly gross | [Ops360](https://ops360erp.com/guides/egypt-payroll-income-tax/) |
| Minimum wage (warning only) | EGP 7,000 | PwC Tax Summaries |

## Tech

Plain HTML, CSS and JavaScript. No framework, no build, no server, no tracking. The calculation engine (`js/engine.js`) is a pure module tested with Node; the UI is verified in real Chrome over the DevTools Protocol.

```
node --test tests/engine.test.js     # 19 engine tests
tests/run-local.sh                   # real-browser click-through (needs Chrome)
node tests/e2e.mjs https://yousefkhames.github.io/meratab/   # same, against the live site
```

## Honest limits

- I did not read the official law text directly. The rules come from NOSI, the Egyptian Tax Authority and published summaries, so a payroll department can differ slightly. Check before relying on it for a contract.
- One published example (25,000 gross) differs by EGP 1.35 a year because it skips the round-down to 10 EGP that the other sources describe. The tests record this.
- Bonuses are spread over 12 months in the monthly figure; an employer may withhold their tax in the month paid.
- 2027 limits are projected from the NOSI schedule and assume the brackets stay the same.
- Not covered: stamp duty, capital gains, freelancers and the simplified regime, special exemptions.
- This is an estimate, not tax advice.

## License

MIT, see [LICENSE](LICENSE).


## Demo / portfolio project

Static GitHub Pages site. Data stays in your browser. Sample data is fictional and results are not professional, legal, medical or financial advice.

By Yousef Khames · من تطوير يوسف خميس
