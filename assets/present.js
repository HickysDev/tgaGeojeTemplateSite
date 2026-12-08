let { title, data } = BOOT;
const stage = document.getElementById('stage');
const W = 1920, H = 1080;
// ?pv=1: miniatura de prévia dentro do editor (recebe os dados ao vivo por postMessage)
const PV = new URLSearchParams(location.search).has('pv');
if (PV) document.body.classList.add('pv');
// prévia: jogos sorteados (sempre os mesmos enquanto a página está aberta), com o estilo do usuário
const CDN = 'https://cdn2.steamgriddb.com/grid/';
const SAMPLE = [['Dispatch', '33091a1cbb639483231e7bd0a030d6f9.png'], ['Cyberpunk 2077: Phantom Liberty', '8b69d3d879cf6a6766dece6a8df9eb63.png'], ['Pragmata', '2c655140a81f8a27d57576e3bf76fb90.png'], ['Mafia: Definitive Edition', 'edf9ea91fabfb986033870a6c317a7c4.png'], ['Kingdom Come: Deliverance', '107e5674373e2e3e4b1a0fc42b7bb190.png'],
  ['Elden Ring', 'a0abf0396a718b8982fce0b80181d8cb.png'], ['Hades', 'ce8a253393a1bbbb3d72cd2093b81ede.png'], ['Hollow Knight', 'd18c832e8c956b4ef8b92862e6bf470d.png'], ['Celeste', '074aed57c243ae7020971ca7c9fe0f29.png'], ['Stardew Valley', 'cf30b40a1573a32248fcd0ba94e67652.png'],
  ['The Witcher 3: Wild Hunt', '4904f82c12cecf6ec070fe77d7e913ce.png'], ['Hades II', 'ac0169aeecebc5576074bb1dce51e382.png'], ['Cuphead', '25dcf1554f13c36b512dfe907acc77d3.png'], ['Red Dead Redemption II', 'a5bff26f8f2adb1ec19661b4c4bc9f86.png'], ['Portal 2', '7668636048c4fbe8df8ffb388679e933.png'],
  ['Disco Elysium', 'e17233dc1c4e3457d5a259c06c7eb502.jpg'], ['Dark Souls III', '9085f5ef67f2f7f0f38e869ffb5016a1.png'], ['DOOM Eternal', '35a53eba9befcf53a42be3f0b22a39c2.png'], ['Resident Evil 4', '46cc597bae1fee3cd19314f32c6cb4f0.png'], ['God of War', '72d0eaa80cc3412fda4a133ca1f884e8.png'],
  ['Sekiro: Shadows Die Twice', '97771715c7dd7daf009feeb60c49915a.png'], ['Terraria', '9ef7f9b81c2532880cfe5cf53f0c906d.png']];
const TM = 'https://image.tmdb.org/t/p/w500';
const SAMPLE_M = [['Oppenheimer', '/dUPQszWoRSE9FucJTbVp2bwEi9G.jpg'], ['Parasita', '/bNGW8zYA91VqTZfV3jnKHPEKKvB.jpg'], ['Tudo em Todo o Lugar ao Mesmo Tempo', '/2dSZQGwijlXvMSyuGe0FSgrXnv0.jpg'], ['Duna: Parte Dois', '/VMy4UGsI2u3f4fALGeCqCdsQBb.jpg'], ['O Poderoso Chefão', '/oJagOzBu9Rdd9BrciseCm3U3MCU.jpg'],
  ['Pulp Fiction', '/tptjnB2LDbuUWya9Cx5sQtv5hqb.jpg'], ['Interestelar', '/tR1XVa5bxgdh2bRw2u0DzrgkO2l.jpg'], ['Batman: O Cavaleiro das Trevas', '/dutnVGV9ljCZh84bkTE1TVZ4s4Y.jpg'], ['Barbie', '/pP12F7Gutn6CpHYaIPBlDRHlMlk.jpg'], ['A Origem', '/9e3Dz7aCANy5aRUQF745IlNloJ1.jpg'], ['Whiplash', '/2msJb27jMeuA101ox4MuTQK4mDa.jpg']];
const pvMovies = BOOT.type === 'oscar';
const pvPicks = (pvMovies ? SAMPLE_M : SAMPLE).map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).slice(0, 5)
  .map(([, g]) => ({ name: g[0], gameId: 0, img: (pvMovies ? TM : CDN) + g[1], pos: null }));
const pvData = d => ({ year: d.year, theme: d.theme, style: d.style, categories: [{ name: BOOT.sample || 'Melhor Jogo', nominees: pvPicks, winner: 0 }] });
if (PV) data = pvData(data);
function applyStyle() {
  const sty = data.style || {};
  stage.className = 'theme-' + (['gala', 'retro', 'constel', 'noir', 'neon', 'papel'].includes(data.theme) ? data.theme : 'gala')
    + (sty.align ? ' al-' + sty.align : '') + (sty.layout ? ' lay-' + sty.layout : '') + (sty.bg ? ' has-bg' : '') + (sty.font ? ' has-font' : '');
  stage.style.cssText = stage.style.transform ? `transform:${stage.style.transform}` : '';
  if (sty.font) { stage.style.setProperty('--hf', `'${sty.font}', serif`); stage.style.setProperty('--bf', `'${sty.font}', sans-serif`); }
  if (sty.bg) { const a = (sty.dim ?? 45) / 100; stage.style.backgroundImage = `linear-gradient(rgba(0,0,0,${a}),rgba(0,0,0,${a})),url("${sty.bg}")`; stage.style.backgroundSize = 'cover'; stage.style.backgroundPosition = 'center'; }
}
applyStyle();

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
// Posição inicial em grade (% do palco), igual à do editor.
function gridPos(i, n) {
  const cols = Math.ceil(n / (n <= 6 ? 1 : n <= 14 ? 2 : 3));
  const rows = Math.ceil(n / cols), r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
  return { x: 50 + ((i % cols) - (inRow - 1) / 2) * (84 / cols), y: 30 + (rows === 1 ? 0.5 : (r + 0.5) / rows) * 62 };
}
function cover(n, cls = '') {
  const d = el('div', 'pcover ' + cls);
  if (n.img) { const i = el('img'); i.src = n.img; i.alt = n.name; d.append(i); } else d.append(el('span', '', n.name));
  return d;
}

// ---- monta a lista de slides ----
const slides = [];
let pvIdx = 0; // slide de indicados mostrado na prévia
function buildSlides() {
slides.length = 0; pvIdx = -1;
slides.push(() => { const s = el('div', 'slide s-title'); s.append(el('h1', '', title), el('div', 'gold-line'), el('p', '', data.year || '')); return s; });

const cats = (data.categories || []).filter(c => c.nominees.length);
cats.forEach((cat, i) => {
  slides.push(() => { const s = el('div', 'slide s-cat'); s.append(el('small', '', `Categoria ${i + 1} de ${cats.length}`), el('h2', '', cat.name)); return s; });
  if (pvIdx < 0 && cat.nominees.length > 1) pvIdx = slides.length;
  const hasW = cat.winner != null && !!cat.nominees[cat.winner], nn = cat.nominees.length;
  const inl = !!(data.style && data.style.winnerInline) && hasW; // vencedor no mesmo slide
  const one = !!(data.style && data.style.oneByOne);             // um jogo por vez
  slides.push({ max: (one ? nn : 0) + (inl ? 1 : 0), onStep(node, st, anim) {
    const figs = [...node.querySelectorAll('figure')], shown = one ? st : nn, won = inl && st === this.max;
    figs.forEach((f, i) => {
      const was = f.classList.contains('hid');
      f.classList.toggle('hid', i >= shown);
      f.classList.toggle('pop', anim && was && i < shown);
      f.classList.toggle('winner', won && i === cat.winner);
    });
    node.classList.toggle('won', won);
  }, build: () => {
    const s = el('div', 'slide s-noms'); s.style.setProperty('--n', cat.nominees.length); s.append(el('h3', '', cat.name), el('small', '', 'Indicados'));
    if (cat.free) s.classList.add('free');
    const row = el('div', cat.free ? 'free-layer' : 'noms-row');
    if (cat.free) row.style.setProperty('--cw', (cat.cw || 220) + 'px');
    cat.nominees.forEach((n, i) => {
      const f = el('figure'); f.append(cover(n), capt(n));
      if (cat.free) { const p = n.pos || gridPos(i, cat.nominees.length); f.style.left = p.x + '%'; f.style.top = p.y + '%'; }
      row.append(f);
    });
    s.append(row); return s;
  } });
  if (hasW && !inl) {
    const w = cat.nominees[cat.winner];
    slides.push({ max: 1, onStep: (node, st) => node.classList.toggle('revealed', st === 1), build: () => {
      const s = el('div', 'slide s-win');
      const q = el('div', 'drum', 'E o vencedor é…');
      const box = el('div', 'win-box'); box.append(cover(w, 'big'), el('h2', '', w.name), ...(w.film ? [el('div', 'film', w.film)] : []), el('div', 'badge', cat.name));
      s.append(q, box); return s;
    } });
  }
});

const winners = cats.filter(c => c.winner != null && c.nominees[c.winner]);
if (winners.length) slides.push(() => {
  const s = el('div', 'slide s-sum'); s.append(el('h3', '', 'Os grandes vencedores'));
  const row = el('div', 'sum-grid');
  winners.forEach(c => { const f = el('figure'); f.append(cover(c.nominees[c.winner]), el('figcaption', '', c.name)); row.append(f); });
  s.append(row); return s;
});
slides.push(() => { const s = el('div', 'slide s-title'); s.append(el('h1', '', 'Obrigado!'), el('div', 'gold-line'), el('p', '', title)); return s; });
}
buildSlides();

// ---- ajuste automático: tudo precisa caber no palco, em qualquer quantidade de jogos ----
function pad(cs, a, b) { return parseFloat(cs[a]) + parseFloat(cs[b]); }
// Escolhe colunas e tamanho de capa que maximizam a capa sem passar da área livre.
function fitGrid(slide, row, max, gap, extra, cap) {
  const n = row.children.length; if (!n) return;
  const cs = getComputedStyle(slide);
  const availW = slide.clientWidth - pad(cs, 'paddingLeft', 'paddingRight');
  const others = [...slide.children].filter(k => k !== row && getComputedStyle(k).position !== 'absolute');
  const availH = slide.clientHeight - pad(cs, 'paddingTop', 'paddingBottom') - others.reduce((h, k) => h + k.offsetHeight, 0) - 70;
  let best = { cw: 0, c: n };
  for (let c = 1; c <= n; c++) {
    const rows = Math.ceil(n / c);
    const cwW = (availW - gap * (c - 1)) / c - extra;
    const cwH = ((availH - gap * (rows - 1)) / rows - extra - cap) / 1.5;
    const cw = Math.min(max, cwW, cwH);
    if (cw >= best.cw) best = { cw, c };
  }
  const cw = Math.max(40, Math.floor(best.cw));
  row.style.setProperty('--cw', cw + 'px');
  row.style.maxWidth = (best.c * (cw + extra) + (best.c - 1) * gap + 2) + 'px';
}
function overflowing(box) {
  const kids = [...box.children].filter(k => getComputedStyle(k).position !== 'absolute');
  if (!kids.length) return false;
  const top = Math.min(...kids.map(k => k.offsetTop)), bot = Math.max(...kids.map(k => k.offsetTop + k.offsetHeight));
  return bot - top > box.clientHeight - 100 || kids.some(k => k.scrollWidth > k.clientWidth + 1);
}
// Reduz os títulos até o conteúdo caber.
function fitText(box) {
  box.querySelectorAll('h1,h2,h3').forEach(h => { h.style.fontSize = ''; });
  const hs = [...box.querySelectorAll('h1,h2,h3')];
  for (const h of hs) {
    let size = parseFloat(getComputedStyle(h).fontSize);
    while (size > 36 && (overflowing(box) || h.scrollWidth > h.clientWidth + 1)) { size *= 0.92; h.style.fontSize = size + 'px'; }
  }
}
function layout(node) {
  const nr = node.querySelector('.noms-row'), sg = node.querySelector('.sum-grid');
  if (nr) fitGrid(node, nr, 300, 44, 22, 110);
  if (sg) fitGrid(node, sg, 230, 34, 22, 90);
  fitText(node.classList.contains('s-win') ? node.querySelector('.win-box') : node);
}

// ---- navegação ----
let idx = PV ? Math.max(pvIdx, 0) : Math.min(Math.max(parseInt(location.hash.slice(1)) - 1 || 0, 0), slides.length - 1), step = 0;

function show() {
  const sl = slides[idx];
  const node = (typeof sl === 'function' ? sl : sl.build)();
  const old = stage.firstChild;
  node.classList.add('enter');
  stage.replaceChildren(node);
  layout(node);
  if (sl.onStep) sl.onStep(node, step, false);
  document.getElementById('count').textContent = `${idx + 1} / ${slides.length}`;
  document.getElementById('progress').style.width = ((idx + 1) / slides.length * 100) + '%';
  history.replaceState(null, '', '#' + (idx + 1));
}
function next() {
  const sl = slides[idx];
  if (sl.max && step < sl.max) { step++; sl.onStep(stage.firstChild, step, true); return; }
  if (idx < slides.length - 1) { idx++; step = 0; show(); }
}
function prev() {
  const sl = slides[idx];
  if (sl.max && step > 0) { step--; sl.onStep(stage.firstChild, step, false); return; }
  if (idx > 0) { idx--; step = 0; show(); }
}
function fs() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }

addEventListener('keydown', e => {
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
  else if (e.key === 'Home') { idx = 0; step = 0; show(); }
  else if (e.key === 'End') { idx = slides.length - 1; step = 0; show(); }
  else if (e.key.toLowerCase() === 'f') fs();
});
document.getElementById('viewport').onclick = e => { (e.clientX < innerWidth * 0.25 ? prev : next)(); };
document.getElementById('next').onclick = e => { e.stopPropagation(); next(); };
document.getElementById('prev').onclick = e => { e.stopPropagation(); prev(); };
document.getElementById('close').onclick = e => { e.stopPropagation(); if (document.fullscreenElement) document.exitFullscreen(); history.length > 1 ? history.back() : (location.href = '/'); };
document.getElementById('fs').onclick = e => { e.stopPropagation(); fs(); };
if (!document.documentElement.requestFullscreen) { document.getElementById('fs').hidden = true; const rf = document.getElementById('rotfs'); if (rf) rf.hidden = true; }
const rotfs = document.getElementById('rotfs');
if (rotfs) rotfs.onclick = e => { e.stopPropagation(); const r = document.documentElement.requestFullscreen(); (r && r.then ? r : Promise.resolve()).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); };
const rotEl = document.getElementById('rot'); if (rotEl) rotEl.addEventListener('click', e => e.stopPropagation());
function capt(n) { const c = el('figcaption', '', n.name); if (n.film) c.append(el('span', 'film', n.film)); return c; }
let tx = null;
addEventListener('touchstart', e => tx = e.touches[0].clientX, { passive: true });
addEventListener('touchend', e => { if (tx == null) return; const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) (d < 0 ? next : prev)(); tx = null; });

// palco 1920x1080 escalado para caber na tela
function fit() { stage.style.transform = `translate(-50%,-50%) scale(${Math.min(innerWidth / W, innerHeight / H)})`; }
addEventListener('resize', fit); fit();
// prévia dentro de uma aba escondida (celular) nasce com tamanho zero: refaz o layout quando aparece
if (PV) { let ow = innerWidth; addEventListener('resize', () => { if (innerWidth && ow !== innerWidth) { ow = innerWidth; buildSlides(); idx = Math.min(Math.max(idx, 0), slides.length - 1); step = 0; show(); } }); }
show();
if (PV) addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || !e.data.tgaPreview) return;
  title = e.data.title; data = pvData(e.data.data);
  applyStyle(); buildSlides(); idx = Math.max(pvIdx, 0); step = 0; show();
});
// prévia: repete os passos (um por vez / vencedor) para mostrar o efeito
if (PV) { let tick = 0; setInterval(() => {
  const sl = slides[idx]; if (!sl || !sl.max) { tick = 0; return; }
  tick++; const s2 = Math.min(tick % (sl.max + 3), sl.max), grew = s2 > step;
  if (s2 === step) return;
  step = s2; sl.onStep(stage.firstChild, step, grew);
}, 1300); }
// tela de carregamento: espera fontes e capas (no máximo 6 s) para a apresentação não abrir vazia
const boot = document.getElementById('boot');
if (boot) {
  const imgs = new Set(); (data.categories || []).forEach(c => c.nominees.forEach(n => n.img && imgs.add(n.img)));
  const loads = [...imgs].map(u => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = u; }));
  if (document.fonts) loads.push(document.fonts.ready);
  Promise.race([Promise.all(loads), new Promise(r => setTimeout(r, 6000))]).then(() => { boot.classList.add('off'); setTimeout(() => boot.remove(), 500); });
}
if (document.fonts) document.fonts.ready.then(() => { const n = stage.firstChild; if (n) layout(n); });
if (matchMedia('(pointer:coarse)').matches) { const hn = document.getElementById('hint'); if (hn) hn.textContent = 'Toque ou deslize para avançar'; }
