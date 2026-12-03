const { id, csrf } = BOOT;
const data = BOOT.data;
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
function dirty() { statusEl.textContent = 'alterações não salvas…'; clearTimeout(timer); timer = setTimeout(save, 1500); }
async function save() {
  clearTimeout(timer);
  if (saving) return dirty();
  saving = true; statusEl.textContent = 'salvando…';
  data.year = yearEl.value;
  try { await api({ action: 'save', id, title: titleEl.value, data }); statusEl.textContent = 'salvo ✓'; }
  catch (e) { statusEl.textContent = 'erro ao salvar: ' + e.message; }
  saving = false;
}
$('#save').onclick = save;
titleEl.oninput = yearEl.oninput = dirty;
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } });

// ---- modal de capas ----
const modal = $('#modal'), mbody = $('#mbody');
$('#mclose').onclick = () => modal.hidden = true;
modal.onclick = e => { if (e.target === modal) modal.hidden = true; };

// Modal: busca o jogo no SteamGridDB, lista os resultados e mostra as capas do jogo escolhido.
function pickCover(nominee, after) {
  modal.hidden = false;
  const input = el('input', { value: nominee.name, placeholder: 'Nome do jogo no SteamGridDB', className: 'search' });
  const games = el('div', { className: 'gamelist' });
  const grid = el('div', { className: 'grids' });
  mbody.replaceChildren(input, games, grid);
  const msg = (text, cls = 'muted') => grid.replaceChildren(el('p', { className: cls, textContent: text }));

  async function showGrids(game) {
    nominee.gameId = game.id;
    games.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id == game.id));
    msg('Carregando capas…');
    try {
      const { grids } = await api({ action: 'grids', gameId: game.id });
      if (!grids.length) { msg('Nenhuma capa para esse jogo. Escolha outro resultado acima.', 'err'); return false; }
      grid.replaceChildren(...grids.map(g => {
        const img = el('img', { src: g.thumb, loading: 'lazy', alt: '' });
        img.onclick = () => { nominee.img = g.url; modal.hidden = true; after(); dirty(); };
        return img;
      }));
      return true;
    } catch (e) { msg(e.message, 'err'); return false; }
  }
  async function search() {
    if (input.value.trim().length < 2) return;
    msg('Buscando…');
    try {
      const r = await api({ action: 'search', q: input.value });
      if (!r.games.length) { games.replaceChildren(); return msg('Nenhum jogo encontrado.', 'err'); }
      games.replaceChildren(...r.games.map(g => {
        const b = el('button', { type: 'button', className: 'btn', textContent: g.name });
        b.dataset.id = g.id; b.onclick = () => showGrids(g);
        return b;
      }));
      msg('Escolha o jogo acima.');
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

// ---- busca de jogo ----
function searchBox(cat, rerender) {
  const input = el('input', { placeholder: '+ Adicionar jogo (digite o nome)', className: 'search' });
  const list = el('div', { className: 'results' });
  let t;
  const add = async (name, gameId) => {
    const n = { name, gameId: gameId || 0, img: '' };
    cat.nominees.push(n); input.value = ''; list.replaceChildren(); rerender(); dirty();
    if (gameId) try { const { grids } = await api({ action: 'grids', gameId }); if (grids[0]) { n.img = grids[0].url; rerender(); dirty(); } } catch (e) {}
  };
  input.oninput = () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      if (input.value.trim().length < 2) return list.replaceChildren();
      try {
        const { games } = await api({ action: 'search', q: input.value });
        list.replaceChildren(...games.map(g => { const b = el('button', { type: 'button', textContent: g.name }); b.onclick = () => add(g.name, g.id); return b; }));
      } catch (e) { list.replaceChildren(el('span', { className: 'err', textContent: e.message })); }
    }, 350);
  };
  input.onkeydown = e => { if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); add(input.value.trim(), 0); } };
  return el('div', { className: 'searchwrap' }, input, list);
}

// ---- render ----
function render() {
  const box = $('#cats'); box.replaceChildren();
  data.categories.forEach((cat, ci) => {
    const nameIn = el('input', { value: cat.name, className: 'catname', maxLength: 120 });
    nameIn.oninput = () => { cat.name = nameIn.value; dirty(); };
    const mv = (d) => { const j = ci + d; if (j < 0 || j >= data.categories.length) return; [data.categories[ci], data.categories[j]] = [data.categories[j], data.categories[ci]]; render(); dirty(); };
    const del = el('button', { className: 'btn danger', textContent: 'Excluir', type: 'button' });
    del.onclick = () => { if (confirm('Excluir a categoria “' + cat.name + '”?')) { data.categories.splice(ci, 1); render(); dirty(); } };
    const up = el('button', { className: 'btn', textContent: '↑', type: 'button' }); up.onclick = () => mv(-1);
    const dn = el('button', { className: 'btn', textContent: '↓', type: 'button' }); dn.onclick = () => mv(1);

    const grid = el('div', { className: 'noms' });
    const rerender = () => { grid.replaceChildren(...cat.nominees.map((n, ni) => nominee(cat, n, ni, rerender)), searchBox(cat, rerender)); };
    rerender();
    box.append(el('section', { className: 'card cat' }, el('div', { className: 'row between' }, nameIn, el('div', { className: 'row' }, up, dn, del)), grid));
  });
}

function nominee(cat, n, ni, rerender) {
  const win = cat.winner === ni;
  const cover = el('div', { className: 'cover' + (win ? ' winner' : '') });
  if (n.img) cover.append(el('img', { src: n.img, alt: '' })); else cover.append(el('span', { textContent: 'sem capa' }));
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
  return el('div', { className: 'nom' }, cover, name, el('div', { className: 'row wrapr' }, w, c, x));
}

$('#addcat').onclick = () => { data.categories.push({ name: 'Nova categoria', nominees: [], winner: null }); render(); dirty(); scrollTo(0, document.body.scrollHeight); };
render();
