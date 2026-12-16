# Signal — revenue analytics dashboard

A product-style analytics screen: KPI cards with sparklines, a revenue chart with a hover crosshair, plan mix, acquisition bars, and a sortable, paginated accounts table with loading and empty states.

- Live: https://mostafaessamdev.github.io/signal/
- Static site. No build step, no server, no API keys, no network calls at runtime.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Layout: sidebar, filter bar, KPI row, cards, table |
| `styles.css` | All styling (font embedded as base64 at the top) |
| `app.js` | Sample data, filters, charts, table, CSV export |

## How it works

- Data is generated in the browser from a fixed seed, so every visitor sees the same numbers. Nothing is fetched.
- Filters (date range, segment, plan, search) all recompute the same derived state: KPIs, chart, plan mix, bars and table.
- Charts are hand-drawn SVG. No chart library.
- Changing the range or a filter shows a short loading state; a filter that matches nothing shows the empty state.
- "Export CSV" writes the currently filtered accounts to a file in the browser.

## Notes

- Every figure is sample data. The account names are invented and do not represent real companies.
- The date range is anchored to the 120 days of generated history ending 16 Dec 2026.
