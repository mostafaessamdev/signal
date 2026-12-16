/* Signal — analytics dashboard on generated sample data. No network calls. */
(() => {
  'use strict';
  const fmtMoney = n => '$' + Math.round(n).toLocaleString('en-US');
  const fmtCompact = n => n >= 1000 ? '$' + (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : '$' + Math.round(n);

  /* ---------- seeded sample data ---------- */
  function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const rand = rng(20261216);

  const NAMES = ['Northwind Labs','Kite & Co','Harbor Analytics','Palisade','Cobalt Studio','Meridian Works','Fathom','Alder Health','Quill Press','Sundeck','Tessellate','Bright Ledger','Foundry Nine','Orbit Foods','Cinder','Loomwright','Vantage Point','Blue Harbor','Helio Group','Stackline','Marrow','Pinegrove','Signal Ridge','Atlas Freight','Kindred AI','Nimbus Park','Opaline','Rookery','Sable & Sons','Tidewater','Umber','Vellum','Wildcat Digital','Yarrow','Zephyr Supply','Arc Foundry','Bramble','Cascade Nine','Dovetail','Ember Lane','Fielder','Granite Bay'];
  const CHANNELS = ['Direct','Partner referral','Product-led','Content','Paid search','Community'];
  const PLANS = ['starter','growth','scale'];
  const PLAN_LABEL = { starter: 'Starter', growth: 'Growth', scale: 'Scale' };
  const STATUS = ['active','active','active','active','active','active','active','risk','churn'];

  const ACCOUNTS = NAMES.map((name, i) => {
    const plan = PLANS[Math.floor(rand() * 3)];
    const seats = 3 + Math.floor(rand() * 60);
    const perSeat = plan === 'scale' ? 38 : plan === 'growth' ? 24 : 14;
    return {
      id: i + 1,
      name,
      domain: name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) + '.com',
      plan,
      seats,
      mrr: Math.round(seats * perSeat * (0.85 + rand() * 0.4)),
      status: STATUS[Math.floor(rand() * STATUS.length)],
      channel: CHANNELS[Math.floor(rand() * CHANNELS.length)],
      joined: Math.floor(rand() * 300) + 4,
      segment: rand() > 0.62 ? 'new' : 'returning'
    };
  });

  const DAYS = 120;
  const SERIES = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(2026, 11, 16);
    date.setDate(date.getDate() - (DAYS - 1 - i));
    const trend = 5200 + i * 26;
    const weekly = Math.sin((i % 7) / 7 * Math.PI * 2) * 420;
    const noise = (rand() - 0.5) * 560;
    return { date, net: Math.max(1800, Math.round(trend + weekly + noise)) };
  });

  const state = { range: 30, segment: 'all', plan: 'all', search: '', sort: 'mrr', dir: 'desc', page: 1, pageSize: 7 };

  /* ---------- derived ---------- */
  const inRange = () => SERIES.slice(-state.range);
  const priorRange = () => SERIES.slice(-state.range * 2, -state.range);
  const sum = arr => arr.reduce((n, d) => n + d.net, 0);
  const segFactor = () => state.segment === 'new' ? 0.34 : state.segment === 'returning' ? 0.66 : 1;
  const filteredAccounts = () => ACCOUNTS.filter(a =>
    (state.plan === 'all' || a.plan === state.plan) &&
    (state.segment === 'all' || a.segment === state.segment) &&
    (!state.search || (a.name + ' ' + a.domain).toLowerCase().includes(state.search.toLowerCase()))
  );

  function kpis() {
    const cur = inRange(), prev = priorRange();
    const curNet = sum(cur) * segFactor(), prevNet = sum(prev) * segFactor();
    const accts = filteredAccounts();
    const active = accts.filter(a => a.status !== 'churn');
    const mrr = active.reduce((n, a) => n + a.mrr, 0);
    const churned = accts.filter(a => a.status === 'churn').length;
    const churnRate = accts.length ? churned / accts.length * 100 : 0;
    return [
      { key: 'mrr', label: 'MRR', value: fmtMoney(mrr), delta: pct(curNet, prevNet), spark: cur.map(d => d.net * segFactor()) },
      { key: 'net', label: 'Net revenue', value: fmtCompact(curNet), delta: pct(curNet, prevNet), spark: cur.map(d => d.net * segFactor()) },
      { key: 'accts', label: 'Active accounts', value: String(active.length), delta: pct(active.length, Math.max(1, active.length - Math.round(accts.length * 0.06))), spark: cur.map((d, i) => 40 + i * 0.3 + (d.net % 37) / 3) },
      { key: 'churn', label: 'Churn', value: churnRate.toFixed(1) + '%', delta: churnDelta(churnRate), spark: cur.map((d, i) => 20 + Math.sin(i / 3) * 4 + (d.net % 11) / 4), invert: true }
    ];
  }
  function pct(a, b) {
    if (!b) return { dir: 'flat', arrow: '•', text: '0.0%' };
    const d = (a - b) / b * 100;
    return { dir: d >= 0 ? 'up' : 'down', arrow: d >= 0 ? '▲' : '▼', text: (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + '%' };
  }
  function churnDelta(rate) {
    const diff = rate - 3.4;
    return { dir: diff > 0 ? 'down' : 'up', arrow: diff > 0 ? '▲' : '▼', text: (diff > 0 ? '+' : '−') + Math.abs(diff).toFixed(1) + ' pts' };
  }

  /* ---------- render ---------- */
  const $ = s => document.querySelector(s);

  function renderKpis() {
    const host = $('#kpis');
    host.classList.add('is-loading');
    host.innerHTML = kpis().map(k => `
      <article class="kpi">
        <h3>${k.label}</h3>
        <div class="val">${k.value}</div>
        <div class="delta ${k.delta.dir}">${k.delta.arrow} ${k.delta.text} <span style="color:#6f8598">vs prior</span></div>
        ${spark(k.spark, k.invert)}
      </article>`).join('');
    requestAnimationFrame(() => host.classList.remove('is-loading'));
  }

  function spark(values, invert) {
    const w = 120, h = 44, max = Math.max(...values), min = Math.min(...values);
    const pts = values.map((v, i) => [i / (values.length - 1) * w, h - 4 - ((v - min) / Math.max(1, max - min)) * (h - 10)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const color = invert ? '#3ddc97' : '#00d5ff';
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="g${Math.random().toString(36).slice(2, 7)}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity=".35"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </linearGradient></defs>
      <path d="${d} L${w} ${h} L0 ${h} Z" fill="${color}" opacity=".12"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>
    </svg>`;
  }

  function renderArea() {
    const svg = $('#areaChart');
    const box = $('#areaWrap');
    const W = Math.max(320, box.clientWidth), H = svg.clientHeight || 230;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    const cur = inRange().map(d => d.net * segFactor());
    const prev = priorRange().map(d => d.net * segFactor());
    const padL = 44, padR = 8, padT = 12, padB = 24;
    const all = cur.concat(prev);
    const max = Math.max(...all) * 1.12, min = Math.min(...all) * 0.82;
    const x = i => padL + (i / (cur.length - 1)) * (W - padL - padR);
    const y = v => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);
    const line = arr => arr.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    const area = line(cur) + ` L${x(cur.length - 1).toFixed(1)} ${H - padB} L${padL} ${H - padB} Z`;

    const ticks = 4;
    let grid = '';
    for (let i = 0; i <= ticks; i++) {
      const v = min + (max - min) * (i / ticks);
      const yy = y(v).toFixed(1);
      grid += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" stroke="#1a2436" stroke-width="1"/>`;
      grid += `<text x="6" y="${(+yy + 3).toFixed(1)}">${fmtCompact(v)}</text>`;
    }
    const dates = inRange();
    const xLabels = [0, Math.floor(cur.length / 2), cur.length - 1].map(i => {
      const d = dates[i].date;
      return `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === cur.length - 1 ? 'end' : 'middle'}">${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>`;
    }).join('');

    svg.innerHTML = `
      <defs>
        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#00d5ff" stop-opacity=".38"/>
          <stop offset="100%" stop-color="#00d5ff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${line(prev)}" fill="none" stroke="#3a4a60" stroke-width="1.4" stroke-dasharray="4 4"/>
      <path d="${area}" fill="url(#fill)"/>
      <path d="${line(cur)}" fill="none" stroke="#00d5ff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <line id="cross" x1="0" x2="0" y1="${padT}" y2="${H - padB}" stroke="#00d5ff" stroke-width="1" opacity="0"/>
      <circle id="hoverDot" r="4" fill="#00d5ff" stroke="#04121a" stroke-width="2" opacity="0"/>
      ${xLabels}
      <rect id="hit" x="${padL}" y="${padT}" width="${W - padL - padR}" height="${H - padT - padB}" fill="transparent"/>`;

    const tip = $('#areaTip'), cross = svg.querySelector('#cross'), dot = svg.querySelector('#hoverDot');
    svg.querySelector('#hit').addEventListener('pointermove', ev => {
      const rect = svg.getBoundingClientRect();
      const rel = (ev.clientX - rect.left) / rect.width * W;
      const i = Math.max(0, Math.min(cur.length - 1, Math.round((rel - padL) / (W - padL - padR) * (cur.length - 1))));
      const px = x(i), py = y(cur[i]);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('opacity', '.5');
      dot.setAttribute('cx', px); dot.setAttribute('cy', py); dot.setAttribute('opacity', '1');
      const d = dates[i].date;
      tip.hidden = false;
      tip.innerHTML = `<b>${fmtMoney(cur[i])}</b> · ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}<br><span style="color:#8fa3b8">prior ${fmtMoney(prev[i] || 0)}</span>`;
      tip.style.left = (px / W * 100) + '%';
      tip.style.top = (py / H * 100) + '%';
    });
    svg.querySelector('#hit').addEventListener('pointerleave', () => {
      tip.hidden = true; cross.setAttribute('opacity', '0'); dot.setAttribute('opacity', '0');
    });
  }

  function renderDonut() {
    const accts = filteredAccounts().filter(a => a.status !== 'churn');
    const totals = PLANS.map(p => ({ plan: p, v: accts.filter(a => a.plan === p).reduce((n, a) => n + a.mrr, 0) }));
    const total = totals.reduce((n, t) => n + t.v, 0) || 1;
    const colors = { starter: '#3a4a60', growth: '#0a8fb5', scale: '#00d5ff' };
    const R = 62, C = 2 * Math.PI * R;
    let offset = 0;
    $('#donut').innerHTML = totals.map(t => {
      const frac = t.v / total;
      const seg = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${colors[t.plan]}" stroke-width="16"
        stroke-dasharray="${(frac * C - 2).toFixed(1)} ${(C - frac * C + 2).toFixed(1)}"
        stroke-dashoffset="${(-offset * C).toFixed(1)}" transform="rotate(-90 80 80)" stroke-linecap="round"/>`;
      offset += frac;
      return seg;
    }).join('') + `<text x="80" y="76" text-anchor="middle" fill="#f4f7fc" font-size="17" font-family="Space,sans-serif" font-weight="600">${fmtCompact(total)}</text>
      <text x="80" y="94" text-anchor="middle" fill="#6f8598" font-size="9" font-family="monospace" letter-spacing="1.4">MRR</text>`;
    $('#donutLegend').innerHTML = totals.map(t => `<li><i style="background:${colors[t.plan]}"></i>${PLAN_LABEL[t.plan]}<b>${Math.round(t.v / total * 100)}%</b></li>`).join('');
  }

  function renderBars() {
    const accts = filteredAccounts();
    const rows = CHANNELS.map(c => ({ c, n: accts.filter(a => a.channel === c).length })).sort((a, b) => b.n - a.n);
    const max = Math.max(1, ...rows.map(r => r.n));
    $('#bars').innerHTML = rows.map(r => `<li>
      <div class="row"><b>${r.c}</b><span>${r.n} account${r.n === 1 ? '' : 's'}</span></div>
      <div class="track"><div class="fill" data-w="${(r.n / max * 100).toFixed(1)}"></div></div>
    </li>`).join('');
    requestAnimationFrame(() => document.querySelectorAll('.fill').forEach(f => f.style.width = f.dataset.w + '%'));
  }

  function renderTable() {
    const rows = filteredAccounts();
    const sorted = [...rows].sort((a, b) => {
      const k = state.sort;
      const va = a[k], vb = b[k];
      const cmp = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
      return state.dir === 'asc' ? cmp : -cmp;
    });
    const pages = Math.max(1, Math.ceil(sorted.length / state.pageSize));
    state.page = Math.min(state.page, pages);
    const slice = sorted.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

    $('#tbody').innerHTML = slice.map(a => `<tr>
      <td><b>${a.name}</b><span class="dom">${a.domain}</span></td>
      <td>${PLAN_LABEL[a.plan]}</td>
      <td class="num">${fmtMoney(a.mrr)}</td>
      <td class="num hide-sm">${a.seats}</td>
      <td><span class="pill ${a.status}"><i></i>${a.status === 'active' ? 'Active' : a.status === 'risk' ? 'At risk' : 'Churned'}</span></td>
    </tr>`).join('');

    $('#empty').hidden = sorted.length > 0;
    $('#table').hidden = sorted.length === 0;
    $('#tableNote').textContent = sorted.length + ' account' + (sorted.length === 1 ? '' : 's') + ' match';
    $('#pager').innerHTML = `<span>Page ${state.page} of ${pages}</span>
      <span style="display:flex;gap:6px">
        <button id="prev" ${state.page === 1 ? 'disabled' : ''} type="button">Previous</button>
        <button id="next" ${state.page === pages ? 'disabled' : ''} type="button">Next</button>
      </span>`;
    const prev = $('#prev'), next = $('#next');
    if (prev) prev.onclick = () => { state.page--; renderTable(); };
    if (next) next.onclick = () => { state.page++; renderTable(); };
  }

  function renderAll(loading) {
    $('#rangeLabel').textContent = state.range + ' days';
    $('#chartNote').textContent = 'Daily net revenue · ' + (state.segment === 'all' ? 'all customers' : state.segment === 'new' ? 'new customers' : 'returning customers');
    const clear = $('#clearBtn');
    clear.hidden = !(state.plan !== 'all' || state.segment !== 'all' || state.search);
    if (loading) {
      $('#kpis').classList.add('is-loading');
      setTimeout(() => { renderKpis(); renderArea(); renderDonut(); renderBars(); renderTable(); }, 320);
      return;
    }
    renderKpis(); renderArea(); renderDonut(); renderBars(); renderTable();
  }

  /* ---------- events ---------- */
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.seg button').forEach(o => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
    state.range = Number(b.dataset.range);
    state.page = 1;
    renderAll(true);
  }));
  $('#segment').addEventListener('change', e => { state.segment = e.target.value; state.page = 1; renderAll(true); });
  $('#plan').addEventListener('change', e => { state.plan = e.target.value; state.page = 1; renderAll(true); });
  let t;
  $('#search').addEventListener('input', e => {
    clearTimeout(t);
    t = setTimeout(() => { state.search = e.target.value.trim(); state.page = 1; renderTable(); renderDonut(); renderBars(); }, 180);
  });
  const clearAll = () => {
    state.plan = 'all'; state.segment = 'all'; state.search = '';
    $('#plan').value = 'all'; $('#segment').value = 'all'; $('#search').value = '';
    state.page = 1; renderAll(false);
  };
  $('#clearBtn').addEventListener('click', clearAll);
  $('#emptyClear').addEventListener('click', clearAll);

  document.querySelectorAll('th button').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.sort;
    if (state.sort === k) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
    else { state.sort = k; state.dir = k === 'name' || k === 'plan' || k === 'status' ? 'asc' : 'desc'; }
    document.querySelectorAll('th button').forEach(o => o.removeAttribute('data-dir'));
    b.setAttribute('data-dir', state.dir);
    renderTable();
  }));

  $('#exportBtn').addEventListener('click', () => {
    const rows = [['Account', 'Domain', 'Plan', 'MRR', 'Seats', 'Status', 'Channel', 'Segment']]
      .concat(filteredAccounts().map(a => [a.name, a.domain, PLAN_LABEL[a.plan], a.mrr, a.seats, a.status, a.channel, a.segment]));
    const csv = rows.map(r => r.map(c => /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'signal-accounts-sample.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(renderArea, 150); });

  $('#stamp').textContent = 'Generated ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const first = document.querySelector('th button[data-sort="mrr"]');
  if (first) first.setAttribute('data-dir', 'desc');
  renderAll(false);
})();
