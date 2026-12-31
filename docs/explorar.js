// "Explorar" tab: every number is computed in the browser from the 10-minute records.
// Layout of medicoes.bin is described in pagina.py. Slot i starts i * 10 minutes after 2018-01-01 00:00.
(() => {
const N = 52560, GAP = 65535, T0 = Date.UTC(2018, 0, 1), DAY = 144, MWH = 1 / 6000;
const SETOR = [...Array(12)].map((_, i) => `${30 * i}° a ${30 * i + 30}°`);
const FAIXA = [[0, 3], [3, 6], [6, 9], [9, 12], [12, 26]], FN = FAIXA.map(([a, b]) => b > 25 ? `${a} m/s ou mais` : `${a} a ${b} m/s`);
const when = i => new Date(T0 + i * 6e5), iso = d => when(d * DAY).toISOString().slice(0, 10);
const dayOf = s => Math.round((Date.parse(s + "T00:00Z") - T0) / 864e5), ok = s => { const d = dayOf(s); return d >= 0 && d < 365 };
const br = i => when(i).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const hm = i => when(i).toISOString().slice(11, 16);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let P, V, X, G, S, month, stops, sel = [], loading;

function decode(buf) {
  const u = new Uint16Array(buf), c = k => u.subarray(k * N, (k + 1) * N);
  S = c(4); P = Float32Array.from(c(0), v => v / 10 - 10); V = Float32Array.from(c(1), v => v / 100);
  X = Float32Array.from(c(2), v => v / 10); G = Float32Array.from(c(3), v => v / 10);
  month = Uint8Array.from({ length: 365 }, (_, d) => when(d * DAY).getUTCMonth());
  stops = [];
  for (let i = 0; i < N; i++) if (S[i] === 1) {
    const a = i; let loss = 0;
    while (i < N && S[i] === 1) { loss += (X[i] - P[i]) * MWH; i++ }
    stops.push({ i: a, n: i - a, h: (i - a) / 6, mwh: loss });
  }
}
const sector = i => Math.floor(G[i] % 360 / 30), band = i => FAIXA.findIndex(([a, b]) => V[i] >= a && V[i] < b);
function range() { let a = dayOf($("de").value), b = dayOf($("ate").value); return a <= b ? [a, b] : [b, a] }
function choose() {
  const [a, b] = range(), st = $("setor").value, fx = $("faixa").value; sel = [];
  for (let i = a * DAY; i < (b + 1) * DAY; i++)
    if (S[i] !== GAP && (st === "" || sector(i) === +st) && (fx === "" || band(i) === +fx)) sel.push(i);
}
function sums(list, key) {
  const m = new Map();
  for (const i of list) { const k = key(i); let r = m.get(k); if (!r) m.set(k, r = { n: 0, e: 0, x: 0, l: [0, 0, 0] });
    r.n++; r.e += P[i] * MWH; r.x += X[i] * MWH; r.l[S[i] === 1 ? 0 : S[i] === 2 ? 1 : 2] += (X[i] - P[i]) * MWH }
  return m;
}
function tiles() {
  const r = sums(sel, () => 0).get(0), loss = r ? r.x - r.e : 0;
  const data = r ? [[fmt(r.e, 0) + " MWh", "gerados na seleção."], [r.x > 0 ? fmt(100 * r.e / r.x, 0) + "%" : "sem vento", "do que a curva do fabricante previa."],
    [fmt(loss, 0) + " MWh", "de diferença em relação à curva."], [fmt(r.l[0], 0) + " MWh", "dessa diferença com a turbina parada e vento."]] : [];
  $("xtiles").replaceChildren(...data.map(([a, b]) => { const c = document.createElement("div"), x = document.createElement("b"), s = document.createElement("span"); c.className = "card tile"; x.textContent = a; s.textContent = b; c.append(x, s); return c }));
  $("aviso").textContent = r ? `${fmt(r.n, 0)} medições selecionadas de ${fmt(50530, 0)}.` : "Nenhuma medição com esses filtros. Amplie o período ou limpe os filtros.";
}
function groups() {
  const g = $("grupo").value, pct = $("medida").value === "pct";
  const [key, names] = { mes: [i => month[Math.floor(i / DAY)], MES], hora: [i => Math.floor(i % DAY / 6), [...Array(24)].map((_, h) => h + "h")], setor: [sector, SETOR], vento: [band, FN] }[g];
  const m = sums(sel, key), rows = names.map((label, k) => [label, m.get(k)]).filter(r => r[1]);
  // A slightly negative class means output above the curve; it stays in the tooltip and in the total.
  bars($("grupos"), rows.map(([label, r]) => { const f = pct ? (r.x > 0 ? 100 / r.x : 0) : 1, t = (r.x - r.e) * f, u = pct ? "%" : " MWh";
    return { label, val: fmt(t, pct ? 0 : t < 10 ? 1 : 0) + (pct ? "%" : ""), parts: r.l.map((v, j) => [Math.max(0, v * f), ["var(--accent)", "var(--mid)", "var(--soft)"][j]]),
      tip: `${label}: ${fmt(t, 1)}${u}\nParada com vento: ${fmt(r.l[0] * f, 1)}${u}\nAbaixo de 80%: ${fmt(r.l[1] * f, 1)}${u}\nPerto da curva: ${fmt(r.l[2] * f, 1)}${u}\nGerado: ${fmt(r.e, 0)} de ${fmt(r.x, 0)} MWh` } }), 104, 56);
}
function calendar() {
  const m = sums(sel, i => Math.floor(i / DAY)), c = 12, L = 34, T = 18, W = L + 53 * c + 4, s = el("svg", { viewBox: `0 0 ${W} ${T + 7 * c + 26}` });
  const max = 30, first = new Date(T0).getUTCDay(), chosen = dayOf($("dia").value), span = +$("janela").value;
  ["dom", "", "ter", "", "qui", "", "sáb"].forEach((d, k) => d && el("text", { x: 0, y: T + k * c + 9, style: "font-size:9px" }, s, d));
  for (let d = 0; d < 365; d++) {
    const col = Math.floor((d + first) / 7), row = (d + first) % 7, r = m.get(d), loss = r ? r.x - r.e : 0;
    if (when(d * DAY).getUTCDate() === 1) el("text", { x: L + col * c, y: 11, style: "font-size:9px" }, s, MES[month[d]].slice(0, 3).toLowerCase());
    let gap = 0; for (let i = d * DAY; i < (d + 1) * DAY; i++) gap += S[i] === GAP;
    const share = Math.round(100 * Math.min(1, Math.max(0, loss) / max)), on = d >= chosen && d < chosen + span;
    const q = el("rect", { class: "d", x: L + col * c + 1, y: T + row * c + 1, width: c - 2, height: c - 2, rx: 2, fill: r ? `color-mix(in srgb, var(--accent) ${share}%, var(--grid))` : "transparent",
      stroke: on ? "var(--ink)" : gap > 72 ? "var(--ink2)" : r ? "none" : "var(--grid)", "stroke-width": on ? 1.6 : .8, "stroke-dasharray": !on && gap > 72 ? "2 1.5" : "none" }, s);
    tip(q, `${br(d * DAY)}\n` + (r ? `Perda: ${fmt(loss, 1)} MWh\nParada com vento: ${fmt(r.l[0], 1)} MWh\nGerado: ${fmt(r.e, 1)} MWh` : "Fora da seleção ou sem registros") + (gap ? `\nFaltam ${fmt(gap / 6, 1)} h de registros` : ""));
    q.onclick = () => open(d, 1); q.onkeydown = e => { if (e.key === "Enter") open(d, 1) };
  }
  const y = T + 7 * c + 18; el("text", { x: L, y, style: "font-size:9px" }, s, "0");
  for (let k = 0; k < 6; k++) el("rect", { x: L + 10 + k * 14, y: y - 8, width: 13, height: 9, fill: `color-mix(in srgb, var(--accent) ${k * 20}%, var(--grid))` }, s);
  el("text", { x: L + 98, y, style: "font-size:9px" }, s, `${max} MWh por dia ou mais`); $("calendario").replaceChildren(s);
}
function open(d, span) { $("dia").value = iso(Math.max(0, Math.min(364, d))); if (span) $("janela").value = span; calendar(); day(); save(); $("cdia").scrollIntoView({ behavior: "smooth", block: "nearest" }) }
function day() {
  const span = +$("janela").value, d = Math.min(dayOf($("dia").value), 365 - span), a = d * DAY, b = a + span * DAY;
  const box = $("serie"), W = Math.max(280, box.clientWidth), H = 260, L = 46, R = 10, T = 10, B = 26, x = i => L + (i - a) / (b - a) * (W - L - R), y = v => H - B - Math.max(0, v) / 3700 * (H - T - B), s = el("svg", { viewBox: `0 0 ${W} ${H}` });
  [0, 1000, 2000, 3000].forEach(v => { el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "var(--grid)" }, s); el("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, s, fmt(v, 0)) });
  const step = span === 1 ? DAY / (W < 480 ? 4 : 8) : DAY; for (let i = a; i < b; i += step) el("text", { x: x(i), y: H - 6 }, s, span === 1 ? hm(i) : br(i));
  let e = 0, exp = 0, lost = 0, n = 0; const path = [["", X, "var(--warm)", 1.5], ["", P, "var(--accent)", 2]];
  for (let i = a; i < b; i++) if (S[i] === 1) { const k = i; while (i < b && S[i] === 1) i++; el("rect", { x: x(k), y: T, width: Math.max(1, x(i) - x(k)), height: H - T - B, fill: "var(--accent)", opacity: .14 }, s) }
  let pen = false; for (let i = a; i < b; i++) { if (S[i] === GAP) { pen = false; continue } n++; e += P[i] * MWH; exp += X[i] * MWH; if (S[i] === 1) lost += (X[i] - P[i]) * MWH; path.forEach(q => q[0] += (pen ? "L" : "M") + x(i).toFixed(1) + "," + y(q[1][i]).toFixed(1)); pen = true }
  path.forEach(([p, , c, w]) => p && el("path", { d: p, fill: "none", stroke: c, "stroke-width": w, "stroke-linejoin": "round" }, s));
  const cross = el("line", { y1: T, y2: H - B, stroke: "var(--ink2)", opacity: 0 }, s), hit = el("rect", { x: L, y: T, width: W - L - R, height: H - T - B, class: "hit" }, s), t = $("tip");
  hit.onpointermove = ev => { const r = s.getBoundingClientRect(), i = Math.max(a, Math.min(b - 1, a + Math.floor(((ev.clientX - r.left) / r.width * W - L) / (W - L - R) * (b - a))));
    cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("opacity", 1);
    t.textContent = `${br(i)} ${hm(i)}\n` + (S[i] === GAP ? "Sem registro" : `Medida: ${fmt(P[i], 0)} kW\nPrevista: ${fmt(X[i], 0)} kW\nVento: ${fmt(V[i], 1)} m/s, ${fmt(G[i], 0)}°`); t.style.opacity = 1;
    t.style.left = Math.max(4, Math.min(ev.clientX + 12, innerWidth - t.offsetWidth - 8)) + "px"; t.style.top = Math.max(4, ev.clientY - t.offsetHeight - 10) + "px" };
  hit.onpointerleave = () => { t.style.opacity = 0; cross.setAttribute("opacity", 0) };
  $("tdia").textContent = "Medições de " + (span === 1 ? br(a) : `${br(a)} a ${br(b - 1)}`);
  $("ndia").textContent = n ? `Gerou ${fmt(e, 1)} de ${fmt(exp, 1)} MWh esperados. Perda com a turbina parada: ${fmt(lost, 1)} MWh.${n < b - a ? ` Faltam ${fmt((b - a - n) / 6, 1)} h de registros.` : ""} Os filtros de direção e vento não se aplicam aqui.` : "Não há registros nesse período.";
  box.replaceChildren(s); $("antes").disabled = d <= 0; $("depois").disabled = d + span >= 365;
}
function curve() {
  const c = $("curva"), W = c.clientWidth || 600, H = Math.min(420, Math.max(280, W * .45)), k = devicePixelRatio || 1; c.style.height = H + "px"; c.width = W * k; c.height = H * k;
  const g = c.getContext("2d"); g.scale(k, k); const L = 48, R = 12, T = 10, B = 40, x = v => L + v / 26 * (W - L - R), y = p => H - B - Math.max(0, p) / 3700 * (H - T - B);
  g.font = "12px system-ui"; g.fillStyle = css("--ink2"); g.strokeStyle = css("--grid"); g.lineWidth = 1;
  [0, 1000, 2000, 3000].forEach(v => { g.beginPath(); g.moveTo(L, y(v)); g.lineTo(W - R, y(v)); g.stroke(); g.textAlign = "right"; g.fillText(fmt(v, 0), L - 6, y(v) + 4) });
  g.textAlign = "center"; [0, 5, 10, 15, 20, 25].forEach(v => g.fillText(v, x(v), H - B + 16)); g.fillText("Vento (m/s). Vertical: potência (kW)", L + (W - L - R) / 2, H - 6);
  const col = [css("--soft"), css("--accent"), css("--mid"), css("--soft")];
  [3, 0, 2, 1].forEach(st => { g.fillStyle = col[st]; g.globalAlpha = .55; for (const i of sel) if (S[i] === st) g.fillRect(x(V[i]) - 1, y(P[i]) - 1, 2, 2) }); g.globalAlpha = 1;
  const sum = new Float64Array(261), cnt = new Uint32Array(261); for (let i = 0; i < N; i++) if (S[i] !== GAP) { const b = Math.round(V[i] * 10); sum[b] += X[i]; cnt[b]++ }
  g.strokeStyle = css("--warm"); g.lineWidth = 2; g.beginPath(); let on = false; for (let b = 0; b < 261; b++) if (cnt[b]) { g[on ? "lineTo" : "moveTo"](x(b / 10), y(sum[b] / cnt[b])); on = true } g.stroke();
  $("ncurva").textContent = `Cada ponto é uma medição da seleção (${fmt(sel.length, 0)}). Os pontos azuis junto ao zero são as paradas com vento.`;
}
function list() {
  const [a, b] = range(), min = +$("dur").value, o = $("ordem").value, all = stops.filter(p => p.i >= a * DAY && p.i < (b + 1) * DAY && p.h >= min - 1e-9);
  all.sort((p, q) => o === "i" ? p.i - q.i : q[o] - p[o]); const total = all.reduce((s, p) => s + p.mwh, 0), show = all.slice(0, 20);
  $("nlista").textContent = all.length ? `${fmt(all.length, 0)} ${all.length > 1 ? "paradas somam" : "parada soma"} ${fmt(total, 0)} MWh${all.length > 20 ? ". Mostrando as 20 primeiras" : ""}. Toque em uma para ver as medições. Aqui vale só o filtro de período.` : "Nenhuma parada com essa duração no período.";
  const t = document.createElement("table"), hd = t.createTHead().insertRow(); ["Início", "Fim", "Duração", "Perda"].forEach(c => { const h = document.createElement("th"); h.textContent = c; hd.append(h) });
  const tb = t.createTBody(); show.forEach(p => { const r = tb.insertRow(), end = p.i + p.n; r.tabIndex = 0; [`${br(p.i)} ${hm(p.i)}`, `${end < N ? br(end) + " " + hm(end) : "31/12 24:00"}`, fmt(p.h, 1) + " h", fmt(p.mwh, 1) + " MWh"].forEach(c => r.insertCell().textContent = c);
    r.onclick = () => { const d = Math.floor(p.i / DAY), days = Math.floor((end - 1) / DAY) - d + 1; open(d, days > 3 ? 7 : days > 1 ? 3 : 1) }; r.onkeydown = e => { if (e.key === "Enter") r.onclick() } });
  $("lista").replaceChildren(...(show.length ? [t] : []));
}
const KEYS = ["de", "ate", "setor", "faixa", "grupo", "medida", "dia", "janela", "dur", "ordem"];
const START = { de: "2018-01-01", ate: "2018-12-31", setor: "", faixa: "", grupo: "mes", medida: "mwh", dia: "2018-01-24", janela: "3", dur: "1", ordem: "mwh" };
function save() { const q = new URLSearchParams(); KEYS.forEach(k => $(k).value !== START[k] && q.set(k, $(k).value)); history.replaceState(null, "", "#explorar" + (q.size ? "?" + q : "")) }
function restore() {
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  KEYS.forEach(k => { const v = q.get(k), e = $(k); e.value = START[k]; if (v === null) return; if (e.type === "date" ? ok(v) : [...e.options].some(o => o.value === v)) e.value = v });
  period();
}
function period() { const a = $("de").value, b = $("ate").value, m = [...$("mes").options].find(o => o.dataset.a === a && o.dataset.b === b); $("mes").value = m ? m.value : "x" }
function update() { choose(); tiles(); groups(); calendar(); day(); curve(); list(); save() }
function csv() {
  const est = ["sem_vento", "parada_com_vento", "abaixo_da_curva", "perto_da_curva"], n = (v, d) => v.toFixed(d).replace(".", ",");
  const text = "\ufeffinstante;potencia_kw;esperada_kw;vento_ms;direcao_graus;estado\r\n" + sel.map(i => `${when(i).toISOString().slice(0, 16).replace("T", " ")};${n(P[i], 1)};${n(X[i], 1)};${n(V[i], 2)};${n(G[i], 1)};${est[S[i]]}`).join("\r\n");
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.href = u; a.download = `aerogerador_${$("de").value}_${$("ate").value}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function setup() {
  const add = (s, v, t, d) => { const o = new Option(t, v); Object.assign(o.dataset, d || {}); $(s).append(o) };
  add("mes", "ano", "Ano todo", { a: START.de, b: START.ate });
  MES.forEach((m, k) => add("mes", k, m, { a: new Date(Date.UTC(2018, k, 1)).toISOString().slice(0, 10), b: new Date(Date.UTC(2018, k + 1, 0)).toISOString().slice(0, 10) })); add("mes", "x", "Personalizado");
  add("setor", "", "Todas"); SETOR.forEach((t, k) => add("setor", k, t)); add("faixa", "", "Todas"); FN.forEach((t, k) => add("faixa", k, t));
  $("mes").onchange = e => { const o = e.target.selectedOptions[0]; if (o.dataset.a) { $("de").value = o.dataset.a; $("ate").value = o.dataset.b; update() } };
  ["de", "ate"].forEach(k => $(k).onchange = () => { if (!ok($(k).value)) $(k).value = START[k]; period(); update() });
  ["setor", "faixa"].forEach(k => $(k).onchange = update); ["grupo", "medida"].forEach(k => $(k).onchange = () => { groups(); save() }); ["dur", "ordem"].forEach(k => $(k).onchange = () => { list(); save() });
  $("dia").onchange = () => { if (!ok($("dia").value)) $("dia").value = START.dia; calendar(); day(); save() }; $("janela").onchange = () => { calendar(); day(); save() };
  const move = s => { $("dia").value = iso(Math.max(0, Math.min(365 - +$("janela").value, dayOf($("dia").value) + s * +$("janela").value))); calendar(); day(); save() };
  $("antes").onclick = () => move(-1); $("depois").onclick = () => move(1); $("csv").onclick = csv;
  $("limpar").onclick = () => { ["de", "ate", "setor", "faixa"].forEach(k => $(k).value = START[k]); period(); update() };
  let z; addEventListener("resize", () => { clearTimeout(z); z = setTimeout(() => { if (S && !$("explorar").hidden) { groups(); day(); curve() } }, 150) });
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => S && !$("explorar").hidden && curve());
}
function show(tab) {
  const x = tab === "explorar"; $("explorar").hidden = !x; $("resumo").hidden = x; $("aba-explorar").setAttribute("aria-selected", x); $("aba-resumo").setAttribute("aria-selected", !x);
  if (!x) { if (location.hash) history.replaceState(null, "", location.pathname); redrawResumo(); return }
  if (S) { if (location.hash.includes("?")) restore(); update(); return }
  loading ??= fetch("medicoes.bin").then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(b => { decode(b); restore(); if (!$("explorar").hidden) update() })
    .catch(() => { loading = null; $("aviso").textContent = "Não foi possível carregar as medições. Recarregue a página." });
}
setup(); $("aba-resumo").onclick = () => show("resumo");
$("aba-explorar").onclick = () => show("explorar");
addEventListener("hashchange", () => show(location.hash.startsWith("#explorar") ? "explorar" : "resumo"));
if (location.hash.startsWith("#explorar")) show("explorar");
})();
