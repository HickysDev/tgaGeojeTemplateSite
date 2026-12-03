const { title, data } = BOOT;
const stage = document.getElementById('stage');
const W = 1920, H = 1080;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function cover(n, cls = '') {
  const d = el('div', 'pcover ' + cls);
  if (n.img) { const i = el('img'); i.src = n.img; i.alt = n.name; d.append(i); } else d.append(el('span', '', n.name));
  return d;
}

// ---- monta a lista de slides ----
const slides = [];
slides.push(() => { const s = el('div', 'slide s-title'); s.append(el('h1', '', title), el('div', 'gold-line'), el('p', '', data.year || '')); return s; });

const cats = data.categories.filter(c => c.nominees.length);
cats.forEach((cat, i) => {
  slides.push(() => { const s = el('div', 'slide s-cat'); s.append(el('small', '', `Categoria ${i + 1} de ${cats.length}`), el('h2', '', cat.name)); return s; });
  slides.push(() => {
    const s = el('div', 'slide s-noms'); s.style.setProperty('--n', cat.nominees.length); s.append(el('h3', '', cat.name), el('small', '', 'Indicados'));
    const row = el('div', 'noms-row');
    cat.nominees.forEach(n => { const f = el('figure'); f.append(cover(n), el('figcaption', '', n.name)); row.append(f); });
    s.append(row); return s;
  });
  if (cat.winner != null && cat.nominees[cat.winner]) {
    const w = cat.nominees[cat.winner];
    slides.push({ reveal: true, build: () => {
      const s = el('div', 'slide s-win');
      const q = el('div', 'drum', 'E o vencedor é…');
      const box = el('div', 'win-box'); box.append(cover(w, 'big'), el('h2', '', w.name), el('div', 'badge', cat.name));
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

// ---- navegação ----
let idx = Math.min(Math.max(parseInt(location.hash.slice(1)) - 1 || 0, 0), slides.length - 1), step = 0;

function show() {
  const sl = slides[idx];
  const node = (typeof sl === 'function' ? sl : sl.build)();
  const old = stage.firstChild;
  node.classList.add('enter');
  stage.replaceChildren(node);
  if (sl.reveal && step === 1) node.classList.add('revealed');
  document.getElementById('count').textContent = `${idx + 1} / ${slides.length}`;
  document.getElementById('progress').style.width = ((idx + 1) / slides.length * 100) + '%';
  history.replaceState(null, '', '#' + (idx + 1));
}
function next() {
  const sl = slides[idx];
  if (sl.reveal && step === 0) { step = 1; stage.firstChild.classList.add('revealed'); return; }
  if (idx < slides.length - 1) { idx++; step = 0; show(); }
}
function prev() {
  const sl = slides[idx];
  if (sl.reveal && step === 1) { step = 0; stage.firstChild.classList.remove('revealed'); return; }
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
document.getElementById('fs').onclick = e => { e.stopPropagation(); fs(); };
let tx = null;
addEventListener('touchstart', e => tx = e.touches[0].clientX, { passive: true });
addEventListener('touchend', e => { if (tx == null) return; const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) (d < 0 ? next : prev)(); tx = null; });

// palco 1920x1080 escalado para caber na tela
function fit() { stage.style.transform = `translate(-50%,-50%) scale(${Math.min(innerWidth / W, innerHeight / H)})`; }
addEventListener('resize', fit); fit();
show();
