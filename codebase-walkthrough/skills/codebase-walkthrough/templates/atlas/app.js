{
const DATA = JSON.parse(document.getElementById('data').textContent);
// Project keys and display names come from build.py (--apps / --names) via DATA._meta.
const ORDER = (DATA._meta && DATA._meta.order) || ['moneypulse','auratutor','coxd','docupulse'];
const NAMES = (DATA._meta && DATA._meta.names) || {moneypulse:'MoneyPulse',auratutor:'AuraTutor',coxd:'coxd',docupulse:'DocuPulse'};
const ST = {shipped:'Shipped',in_review:'In review',queued:'Queued',planned:'Planned'};
const STC = {shipped:'var(--ok)',in_review:'var(--wip)',queued:'var(--todo)',planned:'var(--rule)'};
const KIND = {ui:'Screen',api:'API / service',job:'Job / worker',llm:'AI model',data:'Data store',external:'Outside world',active:'Working',waiting:'Waiting',human:'Needs you',terminal:'Finished'};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = (s, r=document) => r.querySelector(s), $$ = (s, r=document) => [...r.querySelectorAll(s)];
const app = $('#app'), tabs = $('#tabs');
const views = ['overview', ...ORDER.filter(k => DATA[k]), 'grill'];
tabs.innerHTML = views.map(v => {
  const lab = v==='overview' ? 'Overview' : v==='grill' ? 'Grill me' : NAMES[v];
  return `<button class="tab ${v==='grill'?'grill':''} ${ORDER.includes(v)?'p-'+v:''}" role="tab" data-v="${v}" aria-selected="false">${ORDER.includes(v)?'<i></i>':''}${lab}</button>`;
}).join('');
tabs.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) { location.hash = b.dataset.v; } });

function wrapText(t, n) { const w = String(t).split(/\s+/); const out = []; let cur = '';
  for (const x of w) { if ((cur + ' ' + x).trim().length > n && cur) { out.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); }
  if (cur) out.push(cur); if (out.length > 3) { out.length = 3; out[2] = out[2].replace(/.{0,2}$/, '…'); } return out; }

/* ---------- layered diagram ---------- */
function diagram(id, layers, nodes, edges) {
  const NW = 168, NH = 62, GX = 22, PADL = 26, BANDH = 104, TOP = 6;
  const rows = []; // split wide layers into sub-rows of max 6
  layers.forEach(L => { const ns = nodes.filter(n => n.layer === L.id);
    for (let i = 0; i < Math.max(ns.length,1); i += 6) rows.push({L, ns: ns.slice(i, i+6), first: i===0}); });
  const maxN = Math.max(...rows.map(r => r.ns.length), 1);
  const W = Math.max(760, PADL + maxN * (NW + GX) + 20), H = TOP + rows.length * BANDH + 8;
  const pos = {};
  rows.forEach((r, ri) => { const tw = r.ns.length * NW + (r.ns.length - 1) * GX; const x0 = PADL + (W - PADL - tw) / 2;
    r.ns.forEach((n, i) => pos[n.id] = {x: x0 + i * (NW + GX), y: TOP + ri * BANDH + 30, n}); });
  let bands = '', ri = 0, lastL = null;
  rows.forEach((r, i) => { if (r.L !== lastL) { const cnt = rows.filter(x => x.L === r.L).length;
      bands += `<rect class="band-bg" x="4" y="${TOP + i*BANDH + 2}" width="${W-8}" height="${cnt*BANDH - 6}" rx="12" opacity="${ri%2?.55:1}"/><text class="band-t" x="16" y="${TOP + i*BANDH + 19}">${esc(r.L.label)}</text>`; ri++; lastL = r.L; } });
  const ep = edges.filter(e => pos[e.from] && pos[e.to]).map((e, i) => {
    const a = pos[e.from], b = pos[e.to]; let d;
    if (Math.abs(a.y - b.y) < 2) { const y = a.y; const x1 = a.x + NW/2, x2 = b.x + NW/2; const h = 26 + Math.min(40, Math.abs(x2-x1)/8);
      d = `M${x1},${y} C${x1},${y-h} ${x2},${y-h} ${x2},${y}`; }
    else { const down = b.y > a.y; const x1 = a.x + NW/2 + ((i%3)-1)*14, y1 = down ? a.y + NH : a.y, x2 = b.x + NW/2 + ((i%3)-1)*14, y2 = down ? b.y : b.y + NH; const m = (y1+y2)/2;
      d = `M${x1},${y1} C${x1},${m} ${x2},${m} ${x2},${y2}`; }
    return `<g class="e" data-f="${esc(e.from)}" data-t="${esc(e.to)}"><path d="${d}" marker-end="url(#ah-${id})"/></g>`; }).join('');
  const np = Object.values(pos).map(({x, y, n}) => { const lines = wrapText(n.label, 22);
    const ty = y + NH/2 - (lines.length - 1) * 7.5 + 4;
    return `<g class="n k-${esc(n.kind)}" data-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.label)}"><rect x="${x}" y="${y}" width="${NW}" height="${NH}" rx="10"/>${lines.map((l, k) => `<text x="${x + NW/2}" y="${ty + k*15}" text-anchor="middle">${esc(l)}</text>`).join('')}</g>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Architecture diagram"><defs><marker id="ah-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="var(--ink2)"/></marker></defs>${bands}${ep}${np}</svg>`;
}
function wireDiagram(root, nodes, edges, kinds) {
  const side = $('.side', root), byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const pick = id => { const n = byId[id]; if (!n) return;
    $$('.n', root).forEach(g => { g.classList.toggle('sel', g.dataset.id === id); });
    const nb = new Set([id]); $$('.e', root).forEach(g => { const hot = g.dataset.f === id || g.dataset.t === id; g.classList.toggle('hot', hot); g.classList.toggle('dim', !hot); if (hot) { nb.add(g.dataset.f); nb.add(g.dataset.t); } });
    $$('.n', root).forEach(g => g.classList.toggle('dim', !nb.has(g.dataset.id)));
    const outs = edges.filter(e => e.from === id), ins = edges.filter(e => e.to === id);
    side.innerHTML = `<div class="kind">${esc(KIND[n.kind] || n.kind)}</div><h3>${esc(n.label)}</h3>${n.detail ? `<p style="margin:0;font-size:14.5px">${esc(n.detail)}</p>` : ''}
      ${outs.length ? `<div class="kind">Sends to</div><ul>${outs.map(e => `<li><b>${esc(byId[e.to]?.label || e.to)}</b>: ${esc(e.label)}</li>`).join('')}</ul>` : ''}
      ${ins.length ? `<div class="kind">Gets from</div><ul>${ins.map(e => `<li><b>${esc(byId[e.from]?.label || e.from)}</b>: ${esc(e.label)}</li>`).join('')}</ul>` : ''}
      <button class="btn ghost" data-clear>Show everything</button>`; };
  root.addEventListener('click', e => { const g = e.target.closest('.n'); if (g) pick(g.dataset.id);
    if (e.target.closest('[data-clear]')) { $$('.n,.e', root).forEach(x => x.classList.remove('dim','hot','sel')); side.innerHTML = side.dataset.def; } });
  root.addEventListener('keydown', e => { const g = e.target.closest('.n'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.id); } });
  side.dataset.def = side.innerHTML;
}
const keyRow = kinds => `<div class="keys">${kinds.map(k => `<span class="k-${k}"><i style="border-color:var(--${({ui:'acc',api:'ink2',job:'wip',llm:'at',data:'todo',external:'ink2',active:'acc',waiting:'todo',human:'wip',terminal:'ok'})[k]})"></i>${KIND[k]}</span>`).join('')}</div>`;

/* ---------- wireframes ---------- */
function region(r) { const it = r.items || [], t = esc(r.label);
  switch (r.type) {
    case 'header': return `<div class="w-header"><b>${esc(it[0] || r.label)}</b><div class="w-badges">${it.slice(1).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>`;
    case 'nav': return `<div class="w-nav">${it.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    case 'tabs': return `<div class="w-tabs">${it.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    case 'badge-row': return `<div class="w-badges">${it.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    case 'button-row': return `<div class="w-btns">${it.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    case 'banner': return `<div class="w-banner">${esc(it.join(' · ') || r.label)}</div>`;
    case 'stat-row': return `<div class="w-stats">${it.map(x => { const [a, ...b] = String(x).split(':'); return `<div><b>${esc(b.join(':').trim() || a)}</b>${esc(b.length ? a : '')}</div>`; }).join('')}</div>`;
    case 'table': { const cols = it.slice(0, 6); return `<div class="w-table"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${[0,1,2].map(() => `<tr>${cols.map(() => '<td><span></span></td>').join('')}</tr>`).join('')}</tbody></table></div>`; }
    case 'chart': return `<div class="w-chart"><div class="w-t">${t}</div><svg viewBox="0 0 300 90" preserveAspectRatio="none"><polyline points="0,70 40,62 80,66 120,48 160,52 200,34 240,40 300,22" fill="none" stroke="var(--acc)" stroke-width="2.5"/><line x1="0" y1="86" x2="300" y2="86" stroke="var(--rule)"/></svg><div class="muted" style="font-size:12px">${esc(it.join(' · '))}</div></div>`;
    case 'form': return `<div class="w-form"><div class="w-t">${t}</div>${it.map(x => `<label>${esc(x)}</label><div class="in"></div>`).join('')}</div>`;
    case 'image': return `<div class="w-image">${esc(it[0] || r.label)}</div>`;
    case 'sheet': return `<div class="w-sheet"><div class="w-t">${t}</div>${it.map(x => `<p style="margin:3px 0">${esc(x)}</p>`).join('')}</div>`;
    case 'list': return `<div class="w-list"><div class="w-t">${t}</div>${it.map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
    default: return `<div class="w-card"><div class="w-t">${t}</div>${it.map(x => `<p>${esc(x)}</p>`).join('')}</div>`; } }
const screenHTML = s => `<div class="browser"><div class="bbar"><i></i><i></i><i></i><span class="url">${esc(s.path || '/')}</span></div><div class="canvas">${(s.regions || []).map(region).join('')}</div></div>`;

/* ---------- project view ---------- */
function project(key) {
  const d = DATA[key], A = d.architecture || {layers:[],nodes:[],edges:[]}, F = d.features || [];
  const cnt = s => F.filter(f => f.status === s).length;
  const areas = [...new Set(F.map(f => f.area).filter(Boolean))];
  const sm = d.state_machine;
  const TK = (DATA._talk||{})[key], SH = (DATA._shots||{})[key]||[];
  const sections = [...(TK?[['talk','Talk about it']]:[]),['arch','Architecture'],['flows','How it flows'],...(sm?[['states','Task states']]:[]),['features','Features'],['screens','Screens'],...(SH.length?[['gallery','Screenshots']]:[]),['howto','How do I…'],...(d.ocr_ladder?[['ladder','OCR ladder']]:[]),['principles','Design rules'],['time','Timeline & next'],['risks','Risks']];
  app.innerHTML = `<section class="view p-${key}">
  <div class="sec"><h1>${esc(d.project)}</h1><p class="lead" style="font-size:18px;color:var(--ink)">${esc(d.one_liner)}</p></div>
  <div class="hero"><div class="ps"><div class="prob"><div class="lab">The problem</div><p>${esc(d.big_problem)}</p></div><div class="arrow"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 9h11M10 4l5 5-5 5" stroke="var(--ink2)" stroke-width="2" fill="none"/></svg></div><div class="sol"><div class="lab">What we built</div><p>${esc((d.principles||[])[0] || '')}</p></div></div>
    <div class="box"><div class="nums"><div><b>${F.length}</b><span>features tracked</span></div><div><b>${d.stats?.shipped_since_nov25 ?? cnt('shipped')}</b><span>merged since Nov 25</span></div><div><b>${d.stats?.open_prs ?? cnt('in_review')}</b><span>open PRs</span></div><div><b>${d.stats?.queued_issues ?? cnt('queued')}</b><span>queued issues</span></div></div>
      <div class="seg">${['shipped','in_review','queued','planned'].map(s => cnt(s) ? `<span style="width:${cnt(s)/F.length*100}%;background:${STC[s]}"></span>` : '').join('')}</div>
      <div class="legend">${['shipped','in_review','queued','planned'].map(s => `<span><b style="background:${STC[s]}"></b>${ST[s]} ${cnt(s)}</span>`).join('')}</div></div></div>
  <nav class="jump" aria-label="Sections">${sections.map(([i, l]) => `<a href="#${key}" data-jump="${i}">${l}</a>`).join('')}</nav>

  ${TK ? `<div class="sec" id="s-talk"><h2>Talk about it</h2><p class="lead">Pick your audience. Each track has an opening line, the story, a short demo path that uses the screens below, and answers to the usual questions.</p>
    <div class="box elev"><b>In one breath:</b> ${esc(TK.elevator)}</div>
    <div class="filt" id="aud"><button class="chipbtn" data-aud="nontech" aria-pressed="true">Non-technical people</button><button class="chipbtn" data-aud="tech" aria-pressed="false">Technical people</button></div>
    <div id="talk"></div></div>` : ''}
  <div class="sec" id="s-arch"><h2>How the pieces fit</h2><p class="lead">Each band is one layer, top to bottom: what you touch, the services behind it, data, AI, and the outside world. Tap a box to light up its connections and read what flows along each line.</p>
    <div class="diag" id="arch"><div class="dframe">${diagram(key, A.layers || [], A.nodes || [], A.edges || [])}</div><div class="side box"><div class="kind">Tip</div><h3>Tap any box</h3><p style="margin:0;font-size:14.5px">The panel shows what it does, what it sends and what it receives.</p>${keyRow(['ui','api','job','llm','data','external'])}</div></div></div>
  <div class="sec" id="s-flows"><h2>How it flows, step by step</h2><p class="lead">Pick a journey, then press Next to walk it one step at a time.</p><div class="flows box" id="flows"></div></div>
  ${sm ? `<div class="sec" id="s-states"><h2>Life of a task</h2><p class="lead">Every card on the board is in one of these states. Tap a state to see where it can go next.</p><div class="diag" id="sm"><div class="dframe">${diagram(key+'sm', [{id:'waiting',label:'Waiting'},{id:'active',label:'Working on its own'},{id:'human',label:'Needs you'},{id:'terminal',label:'Finished'}], sm.states.map(s => ({...s, layer: s.kind, detail: ''})), sm.transitions)}</div><div class="side box"><div class="kind">Tip</div><h3>Tap a state</h3><p style="margin:0;font-size:14.5px">Arrows show each move and why it happens.</p>${keyRow(['waiting','active','human','terminal'])}</div></div></div>` : ''}
  <div class="sec" id="s-features"><h2>Features</h2><p class="lead">Filter by status or area. Open a card for how it works, what you see and how to use it.</p>
    <div class="filt" id="fs">${['all','shipped','in_review','queued','planned'].map(s => `<button class="chipbtn" data-s="${s}" aria-pressed="${s==='all'}">${s==='all'?'All':ST[s]}</button>`).join('')}</div>
    ${areas.length > 1 ? `<div class="filt" id="fa">${['All areas', ...areas].map((a, i) => `<button class="chipbtn" data-a="${i ? esc(a) : ''}" aria-pressed="${!i}">${esc(a)}</button>`).join('')}</div>` : ''}
    <div class="grid" id="fg"></div></div>
  <div class="sec" id="s-screens"><h2>Screens</h2><p class="lead">Wireframes drawn from the code, with made-up sample content. Pick a screen; the steps beside it show how to use it.</p><div class="slist" id="sl"></div><div class="scr" id="sv"></div></div>

  ${SH.length ? `<div class="sec" id="s-gallery"><h2>Screenshots</h2><p class="lead">Real screens from the app running with made-up demo data. Tap one to see it large.</p><div class="gal">${SH.map((s,i) => `<button class="shot" data-i="${i}"><img loading="lazy" src="${esc(s.src)}" alt="${esc(s.title)}"><span><b>${esc(s.title)}</b>${s.kind==='phone'?' · phone':''}<small>${esc(s.caption)}</small></span></button>`).join('')}</div></div>` : ''}
  <div class="sec" id="s-howto"><h2>How do I…</h2><input class="search" id="hq" type="search" placeholder="Search tasks, e.g. receipt, resume, deploy" aria-label="Search how-to guides"><div class="hows" id="hw"></div></div>
  ${d.ocr_ladder ? `<div class="sec" id="s-ladder"><h2>The OCR ladder</h2><p class="lead">Cheapest, most trustworthy step first; each rung only runs when the one above can't read the page.</p><div class="ladder">${d.ocr_ladder.map((r, i) => `<div class="rung"><b class="n1">${i+1}</b><div><b>${esc(r.rung)}</b><small>${esc(r.what)}</small><small><i>When:</i> ${esc(r.when_used)}</small></div></div>`).join('')}</div></div>` : ''}
  <div class="sec" id="s-principles"><h2>Design rules</h2><ul class="clean">${(d.principles||[]).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
  <div class="sec" id="s-time"><div class="two"><div class="box"><h2 style="margin-bottom:12px">Timeline</h2><div class="tl">${(d.timeline||[]).slice().sort((a,b)=>a.date<b.date?-1:1).map(t => `<div class="ev ${t.date >= '2026-11-25' ? 'new' : ''}"><span class="d">${esc(t.date)}</span><span class="ln"></span><p>${esc(t.event)}</p></div>`).join('')}</div></div>
    <div class="box"><h2 style="margin-bottom:12px">What's next, in order</h2><div class="next">${(d.pipeline_next||[]).map((p, i) => `<div class="it"><span class="n1">${i+1}</span><div><b>${esc(p.name)}</b><small>${esc(p.why)}</small>${p.blocked_by ? `<small>Waiting on: ${esc(p.blocked_by)}</small>` : ''}</div></div>`).join('')}</div></div></div></div>
  <div class="sec" id="s-risks"><h2>Risks and open questions</h2><ul class="clean risk">${(d.risks_and_open_questions||[]).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
  </section>`;
  $$('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); $('#s-' + a.dataset.jump)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); }));
  wireDiagram($('#arch'), A.nodes || [], A.edges || []);
  if (sm) wireDiagram($('#sm'), sm.states.map(s => ({...s, detail: ''})), sm.transitions);
  // flows
  const fl = d.flows || [], nodeLab = Object.fromEntries((A.nodes||[]).map(n => [n.id, n.label]));
  let fi = 0, step = -1; const fbox = $('#flows');
  const drawFlow = () => { const f = fl[fi]; if (!f) { fbox.innerHTML = '<p class="muted">No flows recorded.</p>'; return; }
    fbox.innerHTML = `<div class="ftabs">${fl.map((x, i) => `<button class="chipbtn" data-fi="${i}" aria-pressed="${i===fi}">${esc(x.name)}</button>`).join('')}</div>
      <ol class="steps">${f.steps.map((s, i) => `<li class="${step >= 0 && i > step ? 'later' : ''} ${i === step ? 'now' : ''}"><span class="num">${i+1}</span><span class="who">${esc(nodeLab[s.actor] || s.actor)}</span><span class="txt">${esc(s.text)}</span></li>`).join('')}</ol>
      <div class="fctl"><button class="btn" data-next>${step < 0 ? 'Walk through it' : step >= f.steps.length - 1 ? 'Start again' : 'Next step'}</button>${step >= 0 ? '<button class="btn ghost" data-all>Show all steps</button>' : ''}<span class="muted" style="font-size:13px">${step >= 0 ? `Step ${step+1} of ${f.steps.length}` : `${f.steps.length} steps`}</span></div>`; };
  fbox.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; const f = fl[fi];
    if (t.dataset.fi) { fi = +t.dataset.fi; step = -1; }
    else if ('next' in t.dataset) { step = step >= f.steps.length - 1 ? 0 : step + 1; }
    else if ('all' in t.dataset) step = -1;
    drawFlow(); });
  drawFlow();
  // features
  let fs = 'all', fa = ''; const fg = $('#fg'), scrById = Object.fromEntries((d.screens||[]).map(s => [s.id, s]));
  const drawF = () => { const list = F.filter(f => (fs === 'all' || f.status === fs) && (!fa || f.area === fa));
    fg.innerHTML = list.map(f => `<div class="feat" role="button" tabindex="0" aria-expanded="false" data-id="${esc(f.id)}">
      <div class="meta"><span class="pill st-${esc(f.status)}">${ST[f.status] || esc(f.status)}</span>${f.area ? `<span>${esc(f.area)}</span>` : ''}${f.pr ? `<span class="mono">${esc(f.pr)}</span>` : ''}${f.shipped_date ? `<span class="mono">${esc(f.shipped_date)}</span>` : ''}</div>
      <div class="name">${esc(f.name)}</div><p class="sum">${esc(f.solution)}</p>
      <div class="det"><div><div class="k">Problem</div><p>${esc(f.problem)}</p><div class="k" style="margin-top:10px">What you see</div><p>${esc(f.user_sees)}</p></div>
        <div><div class="k">How it works</div><ol>${(f.how_it_works||[]).map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
        <div><div class="k">How to use it</div><ol>${(f.how_to_use||[]).map(x => `<li>${esc(x)}</li>`).join('')}</ol>${f.screen && scrById[f.screen] ? `<p style="margin-top:10px"><button class="go" data-scr="${esc(f.screen)}">See the ${esc(scrById[f.screen].title)} screen</button></p>` : ''}</div></div></div>`).join('') || '<p class="muted">Nothing matches these filters.</p>'; };
  $('#fs').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; fs = b.dataset.s; $$('#fs [data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawF(); });
  $('#fa')?.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; fa = b.dataset.a; $$('#fa [data-a]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawF(); });
  const toggle = c => c.setAttribute('aria-expanded', c.getAttribute('aria-expanded') !== 'true');
  fg.addEventListener('click', e => { const g = e.target.closest('[data-scr]'); if (g) { e.stopPropagation(); showScr(g.dataset.scr); $('#s-screens').scrollIntoView(); return; } const c = e.target.closest('.feat'); if (c) toggle(c); });
  fg.addEventListener('keydown', e => { const c = e.target.closest('.feat'); if (c && (e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); toggle(c); } });
  drawF();
  // screens
  const scr = d.screens || []; const sl = $('#sl'), sv = $('#sv'); let scrMode = 'shot', curScr = null;
  const showScr = id => { const s = scr.find(x => x.id === id) || scr[0]; curScr = s && s.id; if (!s) { sv.innerHTML = '<p class="muted">No screens recorded.</p>'; return; }
    $$('#sl button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === s.id));
    const feats = F.filter(f => f.screen === s.id);
    const shot = SH.find(x => x.screen_id === s.id && x.kind !== 'phone') || SH.find(x => x.screen_id === s.id);
    const vis = shot && scrMode === 'shot' ? `<figure class="realshot"><img src="${esc(shot.src)}" alt="${esc(shot.title)}"><figcaption>${esc(shot.caption)}</figcaption></figure>` : screenHTML(s);
    const tog = shot ? `<div class="filt" style="margin-bottom:8px"><button class="chipbtn" data-mode="shot" aria-pressed="${scrMode==='shot'}">Screenshot</button><button class="chipbtn" data-mode="wire" aria-pressed="${scrMode!=='shot'}">Wireframe</button></div>` : '';
    sv.innerHTML = `<div>${tog}${vis}</div><div class="box howbox"><div class="kind mono muted">${esc(s.path)}</div><h3 style="margin:4px 0 6px">${esc(s.title)}</h3><p style="margin:0 0 12px">${esc(s.purpose)}</p><ol>${(s.how_to||[]).map(x => `<li>${esc(x)}</li>`).join('')}</ol>${feats.length ? `<p class="muted" style="margin:14px 0 0;font-size:13.5px">Features on this screen: ${feats.map(f => esc(f.name)).join(', ')}</p>` : ''}</div>`; };
  sl.innerHTML = scr.map(s => `<button class="chipbtn" data-id="${esc(s.id)}" aria-pressed="false">${esc(s.title)}</button>`).join('');
  sl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) showScr(b.dataset.id); });
  sv.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) { scrMode = b.dataset.mode; showScr(curScr); } const im = e.target.closest('.realshot img'); if (im) openLb(im.src, im.alt); });
  showScr(scr[0]?.id);
  $('.gal')?.addEventListener('click', e => { const b = e.target.closest('.shot'); if (b) { const s = SH[+b.dataset.i]; openLb(s.src, s.title + ' — ' + s.caption); } });
  if (TK) { const tb = $('#talk'); const scrT = Object.fromEntries(scr.map(s => [s.id, s.title]));
    const li = a => (a||[]).map(x => `<p>${esc(x)}</p>`).join('');
    const faq = f => (f||[]).map(x => `<details class="how"><summary>${esc(x.q)}</summary><p style="margin:0;padding:0 16px 14px">${esc(x.a)}</p></details>`).join('');
    const demo = dp => `<ol class="steps">${(dp||[]).map((x,i) => `<li><span class="num">${i+1}</span><span class="who">${x.screen_id && scrT[x.screen_id] ? `<button class="go" data-goscr="${esc(x.screen_id)}">${esc(scrT[x.screen_id])}</button>` : 'Show'}</span><span class="txt"><b>${esc(x.step)}</b><br><span class="muted">Say: “${esc(x.say)}”</span></span></li>`).join('')}</ol>`;
    const drawT = a => { const t = TK[a] || {};
      tb.innerHTML = `<div class="talk"><div class="box"><div class="kind">Open with</div><p class="hook">${esc(t.hook)}</p><div class="kind">The story</div><div class="story">${li(t.story)}</div></div>
      ${a==='nontech' ? `<div class="box"><div class="kind">Short demo</div>${demo(t.demo_path)}${t.analogies?.length ? `<div class="kind" style="margin-top:12px">Handy comparisons</div><ul>${t.analogies.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` :
        `<div class="box"><div class="kind">Stack</div><div class="w-table"><table><tbody>${(t.stack||[]).map(x=>`<tr><th>${esc(x.layer)}</th><td>${esc(x.tech)}</td></tr>`).join('')}</tbody></table></div><div class="kind" style="margin-top:12px">Numbers</div><ul>${(t.numbers||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="box" style="grid-column:1/-1"><div class="kind">Design decisions</div><div class="decs">${(t.decisions||[]).map(x=>`<div><b>${esc(x.choice)}</b><p>${esc(x.why)}</p><small>Trade-off: ${esc(x.tradeoff)}</small></div>`).join('')}</div></div>`}
      <div style="grid-column:1/-1"><div class="kind" style="margin-bottom:6px">Questions you'll get</div><div class="hows">${faq(t.faq)}</div></div>
      ${TK.do_not_say?.length ? `<div class="box dont" style="grid-column:1/-1"><div class="kind">Don't say</div><ul>${TK.do_not_say.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</div>`; };
    $('#aud').addEventListener('click', e => { const b = e.target.closest('[data-aud]'); if (!b) return; $$('#aud [data-aud]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawT(b.dataset.aud); });
    tb.addEventListener('click', e => { const g = e.target.closest('[data-goscr]'); if (g) { showScr(g.dataset.goscr); $('#s-screens').scrollIntoView(); } });
    drawT('nontech'); }
  // how-to
  const hw = $('#hw'), hows = d.how_to || [];
  const drawH = q => { q = q.trim().toLowerCase(); const l = hows.filter(h => !q || (h.task + ' ' + h.steps.join(' ')).toLowerCase().includes(q));
    hw.innerHTML = l.map(h => `<details class="how"><summary>${esc(h.task)}</summary><ol>${h.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`).join('') || '<p class="muted">No guide matches. Try another word.</p>'; };
  $('#hq').addEventListener('input', e => drawH(e.target.value)); drawH('');
}

/* ---------- overview ---------- */
/* EDIT per atlas: the overview hero sentence and mapSVG() boxes/arrows describe the specific
   projects (this copy: four home lab projects). Rewrite them for the projects you include. */
function overview() {
  const ks = ORDER.filter(k => DATA[k]);
  const tot = ks.reduce((a, k) => a + (DATA[k].stats?.shipped_since_nov25 || 0), 0);
  app.innerHTML = `<section class="view"><div class="ovhero"><h1>Four home lab projects, one map</h1><p>A household finance app, a study tutor, the coding factory that builds them, and a document filer. All run at home; private data stays home. ${tot} changes merged across them since November 25.</p></div>
  <div class="box map"><h2 style="margin-bottom:8px">How they connect</h2>${mapSVG()}</div>
  <div class="pcards">${ks.map(k => { const d = DATA[k], F = d.features || []; return `<button class="pcard p-${k}" data-go="${k}"><h2>${NAMES[k]}</h2><p>${esc(d.one_liner)}</p><div class="nums"><div><b>${F.filter(f=>f.status==='shipped').length}</b><span>shipped</span></div><div><b>${F.filter(f=>f.status!=='shipped').length}</b><span>open or planned</span></div><div><b>${d.stats?.shipped_since_nov25 ?? 0}</b><span>merged since Nov 25</span></div></div><span style="font-weight:700;color:var(--acc)">Open the ${NAMES[k]} sheet →</span></button>`; }).join('')}</div>
  <div class="sec"><h2>Every "How do I…" in one place</h2><input class="search" id="hq" type="search" placeholder="Search all four projects" aria-label="Search all how-to guides"><div class="hows" id="hw"></div></div></section>`;
  $$('[data-go]').forEach(b => b.addEventListener('click', () => location.hash = b.dataset.go));
  const all = ks.flatMap(k => (DATA[k].how_to || []).map(h => ({...h, k})));
  const drawH = q => { q = q.trim().toLowerCase(); const l = all.filter(h => !q || (h.task + ' ' + h.steps.join(' ')).toLowerCase().includes(q));
    $('#hw').innerHTML = l.map(h => `<details class="how p-${h.k}"><summary><span><span class="pill" style="background:color-mix(in srgb,var(--acc) 15%,var(--panel));color:var(--acc);margin-right:6px">${NAMES[h.k]}</span>${esc(h.task)}</span></summary><ol>${h.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`).join('') || '<p class="muted">No guide matches.</p>'; };
  $('#hq').addEventListener('input', e => drawH(e.target.value)); drawH('');
}
function mapSVG() {
  const box = (x, y, w, c, t, s) => `<g><rect x="${x}" y="${y}" width="${w}" height="64" rx="12" fill="color-mix(in srgb,var(--${c}) 14%,var(--panel))" stroke="var(--${c})" stroke-width="2"/><text x="${x+w/2}" y="${y+28}" text-anchor="middle">${t}</text><text class="sm" x="${x+w/2}" y="${y+47}" text-anchor="middle">${s}</text></g>`;
  const ar = (d, l, lx, ly) => `<path d="${d}" fill="none" stroke="var(--ink2)" stroke-width="1.6" marker-end="url(#mah)"/><text class="sm" x="${lx}" y="${ly}" text-anchor="middle">${l}</text>`;
  return `<div class="dframe" style="border:0"><svg viewBox="0 0 900 330" width="900" height="330" role="img" aria-label="Map of the four projects"><defs><marker id="mah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--ink2)"/></marker></defs>
  <rect x="6" y="6" width="888" height="318" rx="16" fill="var(--panel2)"/><text class="sm" x="22" y="28">Home server (containers behind a private web gateway)</text>
  ${box(340, 44, 220, 'cx', 'coxd', 'issue → reviewed PR')}
  ${box(40, 200, 220, 'mp', 'MoneyPulse', 'finance, receipts, advice')}
  ${box(340, 200, 220, 'at', 'AuraTutor', 'notes → study guides')}
  ${box(640, 200, 220, 'dp', 'DocuPulse', 'scan → filed document')}
  ${ar('M380,108 C300,150 200,160 150,198', 'writes code for', 225, 150)}
  ${ar('M450,108 L450,198', 'writes code for', 500, 158)}
  ${ar('M520,108 C600,150 700,160 750,198', 'writes code for', 690, 150)}
  <text class="sm" x="150" y="288" text-anchor="middle">Bank files, receipts → local only</text><text class="sm" x="450" y="288" text-anchor="middle">Uses OpenAI for guides (moderated)</text><text class="sm" x="750" y="288" text-anchor="middle">Document text never leaves home</text>
  <text class="sm" x="450" y="38" text-anchor="middle">You review and merge every PR</text></svg></div>`;
}

/* ---------- quiz ---------- */
function grill() {
  const ks = ORDER.filter(k => DATA[k]); let pool = 'all', qs = [], i = 0, ans = {};
  const build = () => { qs = ks.filter(k => pool === 'all' || pool === k).flatMap(k => (DATA[k].grill_questions || []).map(q => ({...q, k}))); i = 0; ans = {}; draw(); };
  const draw = () => { const q = qs[i]; const right = Object.values(ans).filter(Boolean).length;
    app.innerHTML = `<section class="view"><div class="sec"><h1>Grill me</h1><p class="lead">Check you understand why each project is built the way it is. Pick an answer to see the reason.</p></div>
    <div class="filt" id="qp">${['all', ...ks].map(k => `<button class="chipbtn ${k!=='all'?'p-'+k:''}" data-p="${k}" aria-pressed="${pool===k}">${k==='all'?'All projects':NAMES[k]}</button>`).join('')}</div>
    <div class="qnav"><div class="pips">${qs.map((x, j) => `<i class="${ans[j]===true?'r':ans[j]===false?'w':''} ${j===i?'c':''}"></i>`).join('')}</div><b class="mono">${right} / ${Object.keys(ans).length} right</b></div>
    ${q ? `<div class="qcard p-${q.k}"><span class="pill" style="align-self:flex-start;background:color-mix(in srgb,var(--acc) 15%,var(--panel));color:var(--acc)">${NAMES[q.k]} · ${i+1} of ${qs.length}</span><div class="q">${esc(q.q)}</div>
      <div class="opts">${q.choices.map((c, j) => { const done = i in ans; const cls = done ? (j === q.answer_index ? 'right' : (ans['pick'+i] === j ? 'wrong' : '')) : ''; return `<button class="opt ${cls}" data-o="${j}" ${done ? 'disabled' : ''}><span class="L">${'ABCD'[j]}</span><span>${esc(c)}</span></button>`; }).join('')}</div>
      ${i in ans ? `<div class="why"><b>${ans[i] ? 'Right.' : 'Not quite.'}</b> ${esc(q.why)}</div>` : ''}
      <div class="qnav"><button class="btn ghost" data-prev ${i===0?'disabled':''}>Back</button><button class="btn" data-nx>${i === qs.length - 1 ? 'Start over' : 'Next question'}</button></div></div>` : '<p class="muted">No questions.</p>'}</section>`; };
  app.onclick = e => { if (!location.hash.startsWith('#grill')) return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { pool = b.dataset.p; build(); return; }
    if (b.dataset.o !== undefined && !(i in ans)) { const j = +b.dataset.o; ans[i] = j === qs[i].answer_index; ans['pick'+i] = j; draw(); return; }
    if ('prev' in b.dataset) { i = Math.max(0, i - 1); draw(); return; }
    if ('nx' in b.dataset) { if (i === qs.length - 1) build(); else { i++; draw(); } } };
  build();
}

const lb = document.createElement('div'); lb.className = 'lb'; lb.hidden = true; lb.innerHTML = '<button class="btn" aria-label="Close">Close</button><img alt=""><p></p>'; document.body.appendChild(lb);
function openLb(src, cap) { $('img', lb).src = src; $('p', lb).textContent = cap || ''; lb.hidden = false; $('button', lb).focus(); }
lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('button')) lb.hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape') lb.hidden = true; });
function route() { let v = location.hash.slice(1); if (!views.includes(v)) v = 'overview';
  $$('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.v === v));
  if (v !== 'grill') app.onclick = null;
  if (v === 'overview') overview(); else if (v === 'grill') grill(); else project(v);
  window.scrollTo(0, 0); }
addEventListener('hashchange', route); route();
}
