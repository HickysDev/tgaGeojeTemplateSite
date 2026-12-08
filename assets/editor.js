const { id, csrf } = BOOT;
const data = BOOT.data;
const T = BOOT.tipo;
const $ = s => document.querySelector(s);
const titleEl = $('#title'), yearEl = $('#year'), statusEl = $('#status');
titleEl.value = BOOT.title; yearEl.value = data.year || '';

function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  kids.forEach(k => n.append(k));
  return n;
}

async function api(body) {
  const r = await fetch('api.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': csrf }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Erro ' + r.status);
  return j;
}

// ---- salvar (automático) ----
let timer, saving = false;
function dirty() { statusEl.textContent = 'alterações não salvas…'; statusEl.classList.add('dirty'); clearTimeout(timer); timer = setTimeout(save, 1500); pvSend(); }
// prévia ao vivo: a miniatura é a própria apresentação (present.php?pv=1) recebendo os dados
const pv = $('#pv');
function pvSend() { if (pv.contentWindow) pv.contentWindow.postMessage({ tgaPreview: 1, title: titleEl.value, data }, location.origin); }
pv.onload = () => { $('#pvwrap').classList.remove('ld'); pvSend(); };
async function save() {
  clearTimeout(timer);
  if (saving) return dirty();
  saving = true; statusEl.textContent = 'salvando…'; statusEl.classList.remove('dirty'); statusEl.classList.add('busy');
  data.year = yearEl.value;
  try { await api({ action: 'save', id, title: titleEl.value, data }); statusEl.textContent = 'salvo ✓'; }
  catch (e) { statusEl.textContent = 'erro ao salvar: ' + e.message; }
  saving = false; statusEl.classList.remove('busy');
}
$('#save').onclick = save;
const themeBtns = [...document.querySelectorAll('#themes .th')];
const showTheme = () => themeBtns.forEach(b => { const on = b.dataset.v === (data.theme || 'gala'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
themeBtns.forEach(b => b.onclick = () => { data.theme = b.dataset.v; showTheme(); dirty(); });
showTheme();
// ---- personalização ----
const st = data.style = Object.assign({ font: '', align: '', layout: '', bg: '', dim: 45, oneByOne: false, winnerInline: false }, data.style);
for (const [id, k] of [['s-one', 'oneByOne'], ['s-inl', 'winnerInline']]) { const c = $('#' + id); c.checked = !!st[k]; c.onchange = () => { st[k] = c.checked; dirty(); }; }
for (const k of ['font', 'align', 'layout']) { const sel = $('#s-' + k); sel.value = st[k]; sel.onchange = () => { st[k] = sel.value; dirty(); }; }
const dimEl = $('#s-dim'), bgDel = $('#s-bgdel'), bgMsg = $('#s-bgmsg'), bgFile = $('#s-bgfile');
dimEl.value = st.dim; dimEl.oninput = () => { st.dim = +dimEl.value; dirty(); };
function showBg() { bgDel.hidden = !st.bg; bgFile.previousElementSibling.textContent = st.bg ? 'Trocar foto' : 'Escolher foto'; }
showBg();
bgDel.onclick = () => { st.bg = ''; showBg(); dirty(); };
bgFile.onchange = async () => {
  const f = bgFile.files[0]; if (!f) return;
  bgMsg.textContent = 'Enviando…'; bgMsg.classList.add('busy');
  const fd = new FormData(); fd.append('action', 'upload'); fd.append('file', f);
  try {
    const r = await fetch('api.php', { method: 'POST', headers: { 'X-CSRF': csrf }, body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Erro ' + r.status);
    st.bg = j.path; showBg(); dirty(); bgMsg.textContent = 'Foto enviada ✓';
  } catch (e) { bgMsg.textContent = e.message; }
  bgMsg.classList.remove('busy'); bgFile.value = '';
};

titleEl.oninput = yearEl.oninput = dirty;
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } });

// ---- modal de capas ----
const modal = $('#modal'), mbody = $('#mbody');
let afterClose = null;
function closeModal() { modal.hidden = true; if (afterClose) { const f = afterClose; afterClose = null; f(); } }
$('#mclose').onclick = closeModal;
modal.onclick = e => { if (e.target === modal) closeModal(); };
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || modal.hidden) return;
  const p = modal.querySelector('.preview');
  if (p) p.remove(); else closeModal();
});

// Capa própria: a pessoa enquadra a imagem num quadro 2:3 (já centralizada), arrastando e dando zoom;
// o recorte é gerado no navegador (600x900) e enviado. Chama done(caminho) ao confirmar.
// Capa de ator/atriz: pôster do filme desfocado ao fundo, foto da pessoa na frente (600x900).
async function composeCover(photoUrl, posterUrl) {
  const load = u => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('Não consegui carregar a imagem.')); i.src = u + '?cors=1'; }); // o ?cors evita pegar do cache a cópia carregada sem CORS
  const [photo, poster] = await Promise.all([load(photoUrl), load(posterUrl)]);
  const W = 600, H = 900, c = el('canvas', { width: W, height: H }), x = c.getContext('2d');
  const k = Math.max(W / poster.naturalWidth, H / poster.naturalHeight);
  x.filter = 'brightness(.85)';
  x.drawImage(poster, (W - poster.naturalWidth * k) / 2, (H - poster.naturalHeight * k) / 2, poster.naturalWidth * k, poster.naturalHeight * k);
  x.filter = 'none';
  const pw = 380, ph = Math.round(pw * photo.naturalHeight / photo.naturalWidth), px = (W - pw) / 2, py = H - ph - 60;
  x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 30; x.shadowOffsetY = 10;
  x.fillStyle = '#fff'; x.fillRect(px - 6, py - 6, pw + 12, ph + 12);
  x.shadowColor = 'transparent'; x.drawImage(photo, px, py, pw, ph);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Não foi possível montar a capa.');
  const fd = new FormData(); fd.append('action', 'upload'); fd.append('file', blob, 'capa.jpg');
  const res = await fetch('api.php', { method: 'POST', headers: { 'X-CSRF': csrf }, body: fd });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'Erro ' + res.status);
  return j.path;
}

function cropCover(file, done) {
  const FW = 280, FH = 420, url = URL.createObjectURL(file);
  const box = el('div', { className: 'preview crop' });
  const img = el('img', { src: url, alt: '', draggable: false });
  const frame = el('div', { className: 'cframe' }, img);
  const zoom = el('input', { type: 'range', min: 1, max: 4, step: 0.01, value: 1 });
  const msg = el('small', { className: 'muted', textContent: 'Arraste para enquadrar. O quadro é o formato da capa.' });
  const back = el('button', { type: 'button', className: 'btn', textContent: '← Cancelar' });
  const ok = el('button', { type: 'button', className: 'btn gold', textContent: 'Usar este recorte' });
  const close = () => { URL.revokeObjectURL(url); box.remove(); };
  back.onclick = close;
  box.append(frame, el('label', { className: 'zoom' }, 'Zoom ', zoom), msg, el('div', { className: 'row' }, back, ok));
  modal.querySelector('.card').append(box);
  let s0 = 1, s = 1, ox = 0, oy = 0;
  const clamp = () => { ox = Math.min(0, Math.max(FW - img.naturalWidth * s, ox)); oy = Math.min(0, Math.max(FH - img.naturalHeight * s, oy)); };
  const draw = () => { clamp(); img.style.cssText = `width:${img.naturalWidth * s}px;height:${img.naturalHeight * s}px;left:${ox}px;top:${oy}px`; };
  const start = () => { s0 = Math.max(FW / img.naturalWidth, FH / img.naturalHeight); s = s0; ox = (FW - img.naturalWidth * s) / 2; oy = (FH - img.naturalHeight * s) / 2; zoom.value = 1; draw(); };
  img.onload = start;
  zoom.oninput = () => { // mantém o centro do quadro no lugar
    const cx = (FW / 2 - ox) / s, cy = (FH / 2 - oy) / s;
    s = s0 * +zoom.value; ox = FW / 2 - cx * s; oy = FH / 2 - cy * s; draw();
  };
  let from = null;
  frame.onpointerdown = e => { from = { x: e.clientX - ox, y: e.clientY - oy }; frame.setPointerCapture(e.pointerId); };
  frame.onpointermove = e => { if (from) { ox = e.clientX - from.x; oy = e.clientY - from.y; draw(); } };
  frame.onpointerup = () => { from = null; };
  ok.onclick = async () => {
    ok.disabled = true; ok.classList.add('busy'); msg.textContent = 'Enviando…';
    const c = el('canvas', { width: 600, height: 900 });
    c.getContext('2d').drawImage(img, -ox / s, -oy / s, FW / s, FH / s, 0, 0, 600, 900);
    try {
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
      const fd = new FormData(); fd.append('action', 'upload'); fd.append('file', blob, 'capa.jpg');
      const r = await fetch('api.php', { method: 'POST', headers: { 'X-CSRF': csrf }, body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Erro ' + r.status);
      close(); done(j.path);
    } catch (e) { msg.textContent = e.message; ok.disabled = false; ok.classList.remove('busy'); }
  };
}

// Modal: busca o jogo no SteamGridDB, lista os resultados e mostra as capas do jogo escolhido.
// add=true: o jogo ainda não existe; escolher a capa define nome e capa e então chama after().
function pickCover(nominee, after, add = false) {
  afterClose = null;
  modal.querySelectorAll('.preview').forEach(n => n.remove());
  modal.hidden = false;
  $('#mtitle').textContent = add ? 'Adicionar ' + T.noun : 'Escolher capa';
  const input = el('input', { value: add ? '' : nominee.name, placeholder: 'Nome do ' + T.noun + (T.source === 'tmdb' ? ', ator ou atriz no TMDB' : ' no SteamGridDB'), className: 'search' });
  const games = el('div', { className: 'gamelist' });
  const grid = el('div', { className: 'grids' });
  const bar = el('div', { className: 'mbar' }, input);
  mbody.replaceChildren(bar, games, grid);
  if (add) {
    const only = el('button', { type: 'button', className: 'btn', textContent: 'Adicionar só com o nome' });
    only.onclick = () => { if (input.value.trim()) { nominee.name = input.value.trim(); modal.hidden = true; after(); dirty(); } };
    bar.append(only);
    input.focus();
  }
  const fileIn = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true });
  const mine = el('button', { type: 'button', className: 'btn', textContent: 'Enviar minha capa' });
  mine.onclick = () => fileIn.click();
  fileIn.onchange = () => {
    const f = fileIn.files[0]; fileIn.value = ''; if (!f) return;
    if (add && !input.value.trim()) { input.focus(); input.placeholder = 'Digite o nome do ' + T.noun + ' antes de enviar a capa'; return; }
    cropCover(f, path => { if (add) nominee.name = input.value.trim(); nominee.film = ''; nominee.img = path; modal.hidden = true; after(); dirty(); });
  };
  bar.append(mine, fileIn);

  // Prévia grande: mostra a capa ampliada e pede confirmação antes de usar.
  function preview(g) {
    const box = el('div', { className: 'preview' });
    const close = () => box.remove();
    const use = el('button', { type: 'button', className: 'btn gold', textContent: 'Usar esta capa' });
    use.onclick = () => { nominee.film = ''; nominee.img = g.url; modal.hidden = true; after(); dirty(); };
    const back = el('button', { type: 'button', className: 'btn', textContent: '← Voltar às capas' });
    back.onclick = close;
    box.onclick = e => { if (e.target === box) close(); };
    const row = el('div', { className: 'row' }, back, use);
    if (g.kind) { // ator/atriz: foto na frente + capa de filme atrás
      const mix = el('button', { type: 'button', className: 'btn', textContent: g.kind === 'photo' ? 'Foto na frente de um filme…' : 'Com a foto dela na frente…' });
      mix.onclick = () => pairPick(g);
      row.append(mix);
    }
    box.append(el('img', { src: g.url, alt: '' }), row);
    modal.querySelector('.card').append(box);
    use.focus();
  }
  const msg = (text, cls = 'muted') => grid.replaceChildren(el('p', { className: cls }, text));
  const wait = text => grid.replaceChildren(el('p', { className: 'muted loading' }, el('span', { className: 'spin' }), text));

  let lastGrids = [];
  // Escolhe o par: a foto vai na frente, a capa do filme atrás.
  function pairPick(g) {
    const want = g.kind === 'photo' ? 'poster' : 'photo';
    const box = el('div', { className: 'preview' });
    const msgp = el('p', { className: 'muted', textContent: g.kind === 'photo' ? 'Escolha a capa do filme que vai ficar atrás da foto:' : 'Escolha a foto que vai ficar na frente da capa:' });
    const back = el('button', { type: 'button', className: 'btn', textContent: '← Voltar' });
    back.onclick = () => box.remove();
    const tiles = el('div', { className: 'grids' }, ...lastGrids.filter(x => x.kind === want).map(x => {
      const im = el('img', { src: x.thumb, alt: '', loading: 'lazy' });
      im.onclick = async () => {
        msgp.textContent = 'Montando a capa…'; tiles.style.opacity = .4; tiles.style.pointerEvents = 'none';
        try {
          const path = await composeCover(g.kind === 'photo' ? g.url : x.url, g.kind === 'photo' ? x.url : g.url);
          nominee.img = path; nominee.film = (g.kind === 'photo' ? x : g).title || ''; modal.hidden = true; after(); dirty();
        } catch (e) { msgp.textContent = e.message; tiles.style.opacity = 1; tiles.style.pointerEvents = ''; }
      };
      return el('div', { className: 'gtile' }, im);
    }));
    box.append(msgp, tiles, el('div', { className: 'row' }, back));
    modal.querySelector('.card').append(box);
  }
  async function showGrids(game) {
    nominee.gameId = game.id;
    if (add) nominee.name = game.name.replace(' (ator/atriz)', '');
    games.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id == game.id));
    wait('Carregando capas…');
    try {
      const { grids } = await api({ action: 'grids', gameId: game.id, source: T.source });
      if (!grids.length) { msg('Nenhuma capa para esse ' + T.noun + '. Escolha outro resultado acima.', 'err'); return false; }
      lastGrids = grids;
      // Capas já usadas em outras categorias (a deste jogo em edição não conta).
      const used = new Map();
      data.categories.forEach(c => c.nominees.forEach(n => {
        if (n === nominee || !n.img) return;
        used.set(n.img, [...(used.get(n.img) || []), c.name || 'sem nome']);
      }));
      grid.replaceChildren(...grids.map(g => {
        const img = el('img', { src: g.thumb, loading: 'lazy', alt: '', title: 'Clique para ver maior', className: 'ld' });
        img.onload = img.onerror = () => img.classList.remove('ld');
        img.onclick = () => preview(g);
        const tile = el('div', { className: 'gtile' }, img);
        const cats = used.get(g.url);
        if (cats) {
          const where = 'Já usada em: ' + [...new Set(cats)].join(', ');
          img.title = where + ' · clique para ver maior';
          tile.append(el('span', { className: 'used', textContent: '✓ Já usada' }));
        } else if (g.url === nominee.img) tile.append(el('span', { className: 'used cur', textContent: 'Capa atual' }));
        return tile;
      }));
      return true;
    } catch (e) { msg(e.message, 'err'); return false; }
  }
  // sem nada digitado, mostra os filmes populares para não deixar a tela vazia
  async function popular() {
    games.replaceChildren(); wait('Carregando ' + T.plural + ' populares…');
    try {
      const r = await api({ action: T.source === 'tmdb' ? 'popular' : 'popular_games', source: T.source });
      if (input.value.trim().length >= 2 || !r.games.length) return msg('');
      grid.replaceChildren(el('p', { className: 'muted', textContent: 'Populares agora — escolha um ou pesquise acima.' }), ...r.games.map(g => {
        const img = el('img', { src: g.thumb, loading: 'lazy', alt: g.name, title: g.name, className: 'ld' });
        img.onload = () => img.classList.remove('ld');
        img.onerror = () => { if (g.alt && img.src !== g.alt) img.src = g.alt; else img.classList.remove('ld'); };
        const tile = el('div', { className: 'gtile' }, img, el('small', { textContent: g.name }));
        tile.onclick = async () => {
          games.replaceChildren(el('button', { type: 'button', className: 'btn on', textContent: g.name }));
          if (T.source === 'tmdb') return showGrids(g);
          // popular da Steam: acha o jogo no SteamGridDB pelo nome
          wait('Carregando capas…');
          try {
            const s = await api({ action: 'search', q: g.name, source: T.source });
            if (!s.games.length) return msg('Esse jogo não está no SteamGridDB. Pesquise outro acima.', 'err');
            showGrids({ id: s.games[0].id, name: g.name });
          } catch (e) { msg(e.message, 'err'); }
        };
        return tile;
      }));
    } catch (e) { msg(e.message, 'err'); }
  }
  async function search() {
    if (input.value.trim().length < 2) return popular();
    wait('Buscando…');
    try {
      const r = await api({ action: 'search', q: input.value, source: T.source });
      if (!r.games.length) { games.replaceChildren(); return msg('Nenhum ' + T.noun + ' encontrado.', 'err'); }
      games.replaceChildren(...r.games.map(g => {
        const b = el('button', { type: 'button', className: 'btn', textContent: g.name });
        b.dataset.id = g.id; b.onclick = () => showGrids(g);
        return b;
      }));
      msg('Escolha o ' + T.noun + ' acima.');
      // Abre o jogo já escolhido; senão o primeiro resultado que tiver capas.
      const cur = r.games.find(g => g.id === nominee.gameId);
      if (cur) return showGrids(cur);
      for (const g of r.games.slice(0, 4)) if (await showGrids(g)) return;
    } catch (e) { msg(e.message, 'err'); }
  }
  let t; input.oninput = () => { clearTimeout(t); t = setTimeout(search, 400); };
  input.onkeydown = e => { if (e.key === 'Enter') { clearTimeout(t); search(); } };
  search();
}

// ---- posição livre (arrastar as capas sobre o palco, como no PowerPoint) ----
// Posição inicial em grade (% do palco), abaixo da área do título.
function gridPos(i, n) {
  const cols = Math.ceil(n / (n <= 6 ? 1 : n <= 14 ? 2 : 3));
  const rows = Math.ceil(n / cols), r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
  return { x: 50 + ((i % cols) - (inRow - 1) / 2) * (84 / cols), y: 30 + (rows === 1 ? 0.5 : (r + 0.5) / rows) * 62 };
}
// Tamanho de capa que cabe na grade inicial (px no palco de 1920x1080).
function autoCw(n) {
  const cols = Math.ceil(n / (n <= 6 ? 1 : n <= 14 ? 2 : 3)), rows = Math.ceil(n / cols);
  return Math.max(60, Math.min(220, Math.floor(Math.min(1613 / cols - 30, (670 / rows - 140) / 1.5) / 10) * 10));
}
function freeEditor(cat) {
  const n = cat.nominees.length;
  if (!n) return alert('Adicione ' + T.plural + ' à categoria antes de posicionar.');
  afterClose = render;
  modal.querySelectorAll('.preview').forEach(p => p.remove());
  $('#mtitle').textContent = 'Posição na tela — ' + cat.name;
  modal.hidden = false;
  const touch = () => { cat.free = true; dirty(); };
  if (!cat.free) cat.cw = autoCw(n);
  const canvas = el('div', { className: 'fcanvas' });
  if (st.bg) canvas.style.backgroundImage = `linear-gradient(rgba(0,0,0,${st.dim / 100}),rgba(0,0,0,${st.dim / 100})),url("${st.bg}")`;
  canvas.append(el('div', { className: 'fguide' }, el('small', { textContent: 'Indicados' }), el('b', { textContent: cat.name })));
  const size = () => canvas.style.setProperty('--fcw', (cat.cw / 19.2) + 'cqw');
  const place = (f, p) => { f.style.left = p.x + '%'; f.style.top = p.y + '%'; };
  cat.nominees.forEach((nm, i) => {
    const f = el('figure', { className: 'ffig' }, nm.img ? el('img', { src: nm.img, alt: '', draggable: false }) : el('span', { className: 'noimg', textContent: 'sem capa' }), el('figcaption', { textContent: nm.name }));
    place(f, nm.pos || gridPos(i, n));
    f.onpointerdown = e => {
      e.preventDefault(); f.setPointerCapture(e.pointerId); f.classList.add('drag');
      const r = canvas.getBoundingClientRect(), p0 = nm.pos || gridPos(i, n), sx = e.clientX, sy = e.clientY;
      f.onpointermove = m => {
        nm.pos = { x: Math.max(0, Math.min(100, p0.x + (m.clientX - sx) / r.width * 100)), y: Math.max(0, Math.min(100, p0.y + (m.clientY - sy) / r.height * 100)) };
        place(f, nm.pos);
      };
      f.onpointerup = f.onpointercancel = () => { f.onpointermove = f.onpointerup = f.onpointercancel = null; f.classList.remove('drag'); touch(); };
    };
    canvas.append(f);
  });
  size();
  const range = el('input', { type: 'range', min: 60, max: 420, step: 10, value: cat.cw });
  range.oninput = () => { cat.cw = +range.value; size(); touch(); };
  const reset = el('button', { type: 'button', className: 'btn', textContent: 'Redistribuir em grade' });
  reset.onclick = () => { cat.nominees.forEach((nm, i) => { nm.pos = gridPos(i, n); }); touch(); freeEditor(cat); };
  const auto = el('button', { type: 'button', className: 'btn', textContent: 'Voltar ao automático' });
  auto.onclick = () => { cat.free = false; cat.nominees.forEach(nm => { nm.pos = null; }); dirty(); closeModal(); };
  const done = el('button', { type: 'button', className: 'btn gold', textContent: 'Concluir' });
  done.onclick = closeModal;
  mbody.replaceChildren(
    el('p', { className: 'muted', textContent: 'Arraste cada ' + T.noun + ' para onde quiser. No modo automático, as capas se ajustam sozinhas para caber.' }),
    canvas,
    el('div', { className: 'row between fctl' }, el('label', { className: 'row' }, 'Tamanho das capas', range), el('div', { className: 'row' }, auto, reset, done)));
}

// ---- adicionar jogo ----
function addTile(cat, rerender) {
  const b = el('button', { type: 'button', className: 'cover addtile', title: 'Adicionar ' + T.noun }, el('span', { textContent: '+' }));
  b.onclick = () => { const n = { name: '', gameId: 0, img: '' }; pickCover(n, () => { cat.nominees.push(n); rerender(); }, true); };
  return el('div', { className: 'nom' }, b, el('span', { className: 'muted', textContent: 'Adicionar ' + T.noun }));
}

// ---- render ----
let openCat = 0; // categoria aberta (as outras ficam recolhidas)
let shownCat = -2; // última categoria aberta já mostrada (só anima quando muda)
function render() {
  const box = $('#cats'); box.replaceChildren();
  data.categories.forEach((cat, ci) => {
    const open = openCat === ci;
    const nameIn = el('input', { value: cat.name, className: 'catname', maxLength: 120, ariaLabel: 'Nome da categoria' });
    nameIn.oninput = () => { cat.name = nameIn.value; dirty(); };
    const mv = (d) => { const j = ci + d; if (j < 0 || j >= data.categories.length) return; [data.categories[ci], data.categories[j]] = [data.categories[j], data.categories[ci]]; if (open) openCat = j; render(); dirty(); };
    const del = el('button', { className: 'btn danger', textContent: 'Excluir', type: 'button' });
    del.onclick = () => { if (confirm('Excluir a categoria “' + cat.name + '”?')) { data.categories.splice(ci, 1); if (openCat >= data.categories.length) openCat = -1; render(); dirty(); } };
    const fr = el('button', { className: 'btn', textContent: cat.free ? 'Posição livre ●' : 'Posição na tela', type: 'button', title: 'Arrastar ' + T.plural + ' pelo palco' }); fr.onclick = () => freeEditor(cat);
    const up = el('button', { className: 'btn', textContent: '↑', type: 'button', ariaLabel: 'Subir categoria' }); up.onclick = () => mv(-1);
    const dn = el('button', { className: 'btn', textContent: '↓', type: 'button', ariaLabel: 'Descer categoria' }); dn.onclick = () => mv(1);
    const tg = el('button', { className: 'chev', type: 'button', textContent: '▸', ariaLabel: open ? 'Recolher' : 'Abrir', ariaExpanded: String(open) });
    const toggle = () => { openCat = open ? -1 : ci; render(); };

    const head = el('div', { className: 'chead' }, tg, nameIn);
    head.onclick = (e) => { if (open && e.target.closest('input')) return; toggle(); };
    if (!open) {
      const th = el('span', { className: 'thumbs' }, ...cat.nominees.filter(n => n.img).slice(0, 5).map(n => el('img', { src: n.img, alt: '' })));
      head.append(th);
    }
    if (cat.winner != null) head.append(el('span', { className: 'pill ok', textContent: '★ vencedor' }));
    head.append(el('span', { className: 'pill', textContent: cat.nominees.length ? cat.nominees.length + (cat.nominees.length === 1 ? ' ' + T.noun : ' ' + T.plural) : 'vazia' }));
    const sec = el('section', { className: 'card cat' + (open ? ' open' : '') + (open && shownCat !== ci ? ' fresh' : '') }, head);
    if (open) {
      const grid = el('div', { className: 'noms' });
      const rerender = () => { grid.replaceChildren(...cat.nominees.map((n, ni) => nominee(cat, n, ni, rerender)), addTile(cat, rerender)); };
      rerender();
      sec.append(grid, el('div', { className: 'row ctools' }, fr, up, dn, del));
    }
    box.append(sec);
  });
  shownCat = openCat;
}

// abas do celular (Categorias | Estilo | Prévia)
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  document.body.dataset.tab = b.dataset.tab;
  document.querySelectorAll('.tabs button').forEach(o => o.setAttribute('aria-selected', String(o === b)));
  scrollTo(0, 0);
});

let drag = null;
function nominee(cat, n, ni, rerender) {
  const win = cat.winner === ni;
  const cover = el('div', { className: 'cover' + (win ? ' winner' : '') });
  if (n.img) cover.append(el('img', { src: n.img, alt: '', draggable: false })); else cover.append(el('span', { textContent: 'sem capa' }));
  if (win) cover.append(el('b', { className: 'crown', textContent: '★ VENCEDOR' }));
  const name = el('input', { value: n.name, maxLength: 120 }); name.oninput = () => { n.name = name.value; dirty(); };
  const w = el('button', { type: 'button', className: 'btn' + (win ? ' gold' : ''), textContent: win ? 'Vencedor ★' : 'Marcar vencedor' });
  w.onclick = () => { cat.winner = win ? null : ni; rerender(); dirty(); };
  const c = el('button', { type: 'button', className: 'btn', textContent: 'Trocar capa' }); c.onclick = () => pickCover(n, rerender);
  const x = el('button', { type: 'button', className: 'btn danger', textContent: '✕' });
  x.onclick = () => {
    cat.nominees.splice(ni, 1);
    if (cat.winner === ni) cat.winner = null; else if (cat.winner > ni) cat.winner--;
    rerender(); dirty();
  };
  const to = (d) => { const k = ni + d; if (k < 0 || k >= cat.nominees.length) return; const winner = cat.winner != null ? cat.nominees[cat.winner] : null; cat.nominees.splice(k, 0, cat.nominees.splice(ni, 1)[0]); cat.winner = winner ? cat.nominees.indexOf(winner) : null; rerender(); dirty(); };
  const lf = el('button', { type: 'button', className: 'btn', textContent: '◀', ariaLabel: 'Mover para antes' }); lf.disabled = ni === 0; lf.onclick = () => to(-1);
  const rg = el('button', { type: 'button', className: 'btn', textContent: '▶', ariaLabel: 'Mover para depois' }); rg.disabled = ni === cat.nominees.length - 1; rg.onclick = () => to(1);
  const card = el('div', { className: 'nom' }, cover, name, el('div', { className: 'mv' }, lf, rg), el('div', { className: 'row wrapr' }, w, c, x));

  // arrastar pela capa para reordenar dentro da categoria
  cover.draggable = true; cover.title = 'Arraste para mudar a ordem';
  cover.ondragstart = e => { drag = { cat, from: ni }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(ni)); e.dataTransfer.setDragImage(card, 40, 40); setTimeout(() => card.classList.add('dragging'), 0); };
  cover.ondragend = () => { drag = null; document.querySelectorAll('.dragging,.over').forEach(n => n.classList.remove('dragging', 'over')); };
  card.ondragover = e => { if (drag && drag.cat === cat && drag.from !== ni) { e.preventDefault(); card.classList.add('over'); } };
  card.ondragleave = e => { if (!card.contains(e.relatedTarget)) card.classList.remove('over'); };
  card.ondrop = e => {
    e.preventDefault();
    if (!drag || drag.cat !== cat || drag.from === ni) return;
    const winner = cat.winner != null ? cat.nominees[cat.winner] : null;
    cat.nominees.splice(ni, 0, cat.nominees.splice(drag.from, 1)[0]);
    cat.winner = winner ? cat.nominees.indexOf(winner) : null;
    drag = null; rerender(); dirty();
  };
  return card;
}

$('#addcat').onclick = () => { data.categories.push({ name: 'Nova categoria', nominees: [], winner: null }); openCat = data.categories.length - 1; render(); dirty(); scrollTo(0, document.body.scrollHeight); };
render();
