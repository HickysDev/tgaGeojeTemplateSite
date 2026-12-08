<?php
require __DIR__ . '/lib.php';
$u = require_login();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf($_POST['csrf'] ?? null);
    $act = $_POST['action'] ?? '';
    if ($act === 'logout') { $_SESSION = []; session_destroy(); header('Location: index.php'); exit; }
    if ($act === 'create') {
        $ty = clean_type($_POST['type'] ?? null);
        $title = mb_substr(trim($_POST['title'] ?? '') ?: show_types()[$ty]['label'] . ' ' . date('Y'), 0, 80);
        $s = db()->prepare('INSERT INTO shows (user_id, title, data, token) VALUES (?, ?, ?, ?)');
        $s->execute([$u['id'], $title, json_encode(default_show(date('Y'), $ty), JSON_UNESCAPED_UNICODE), bin2hex(random_bytes(10))]);
        header('Location: edit.php?id=' . db()->lastInsertId()); exit;
    }
    if ($act === 'delete') {
        $o = db()->prepare('SELECT data FROM shows WHERE id = ? AND user_id = ?');
        $o->execute([(int)($_POST['id'] ?? 0), $u['id']]);
        $oldBg = show_bg($o->fetchColumn() ?: null);
        $s = db()->prepare('DELETE FROM shows WHERE id = ? AND user_id = ?');
        $s->execute([(int)($_POST['id'] ?? 0), $u['id']]);
        if ($oldBg) drop_bg($oldBg);
        header('Location: dashboard.php'); exit;
    }
}
$s = db()->prepare('SELECT id, title, token, updated, data FROM shows WHERE user_id = ? ORDER BY id DESC');
$s->execute([$u['id']]);
$shows = $s->fetchAll();
foreach ($shows as &$sh) {
    $d = json_decode($sh['data'], true) ?: [];
    $cats = $d['categories'] ?? []; $imgs = []; $games = 0;
    foreach ($cats as $c) foreach ($c['nominees'] ?? [] as $n) { $games++; if (!empty($n['img'])) $imgs[$n['img']] = 1; }
    $sh['type'] = clean_type($d['type'] ?? null);
    $sh['ncats'] = count($cats); $sh['ngames'] = $games; $sh['covers'] = array_slice(array_keys($imgs), 0, 4);
    $sh['edited'] = date('d/m/Y H:i', strtotime($sh['updated'] . ' UTC'));
    unset($sh['data']);
}
unset($sh);
function show_stats(array $sh): string {
    return $sh['ncats'] . ($sh['ncats'] === 1 ? ' categoria' : ' categorias') . ' · ' . $sh['ngames'] . ($sh['ngames'] === 1 ? ' ' . show_types()[$sh['type']]['noun'] : ' ' . show_types()[$sh['type']]['plural']);
}
function show_menu(array $sh, string $link, bool $copy, string $csrf): void { ?>
<details class="more"><summary class="btn sm ghost" aria-label="Mais opções" title="Mais opções">⋯</summary>
  <div class="menu">
    <?php if ($copy): ?><button class="btn sm ghost" type="button" data-copy="<?= e($link) ?>">Copiar link</button><?php endif; ?>
    <form method="post" onsubmit="return confirm('Apagar esta premiação?')">
      <input type="hidden" name="csrf" value="<?= e($csrf) ?>"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $sh['id'] ?>">
      <button class="btn sm ghost danger">Apagar</button>
    </form>
  </div>
</details>
<?php }
$base = (!empty($_SERVER['HTTPS']) ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . rtrim(dirname($_SERVER['SCRIPT_NAME']), '/\\');
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#3a0d14"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="icon" href="favicon.ico" sizes="any"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<title>PremiON — Meus prêmios</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,500;0,700;1,400;1,700&family=Unbounded:wght@600&display=swap" rel="stylesheet"><link rel="stylesheet" href="assets/style.css?v=<?= filemtime(__DIR__ . '/assets/style.css') ?>"></head>
<body class="space dash">
<header class="bar"><strong class="logo" aria-label="PremiON">Premi<svg class="pw" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v9M6.6 6.4a8.6 8.6 0 1 0 10.8 0"/></svg><span aria-hidden="true">N</span></strong><span>Olá, <?= e($u['username']) ?></span>
  <form method="post"><input type="hidden" name="csrf" value="<?= e(csrf()) ?>"><input type="hidden" name="action" value="logout"><button class="btn">Sair</button></form>
</header>
<main class="wrap">
  <div class="dhead">
    <h2>Meus prêmios</h2>
    <form method="post" class="row newshow">
      <input type="hidden" name="csrf" value="<?= e(csrf()) ?>"><input type="hidden" name="action" value="create">
      <input name="title" maxlength="80" placeholder="Nome da nova premiação (ex: Oscar do Henrique 2026)" aria-label="Nome da nova premiação">
      <select name="type" aria-label="Tipo de premiação"><?php foreach (show_types() as $k => $t) echo '<option value="', e($k), '">', e($t['label']), '</option>'; ?></select>
      <button class="btn gold">+ Nova premiação</button>
    </form>
  </div>
  <?php if (!$shows): ?><p class="muted">Você ainda não criou nenhum. Escolha o tipo (TGA, Oscar…) e clique em “Nova premiação” — já vem com as categorias do tipo.</p><?php endif; ?>
  <?php foreach ($shows as $i => $sh): $link = $base . '/present.php?t=' . $sh['token']; ?>
    <?php if ($i === 0): ?>
    <section class="hero">
      <div class="tx"><small>Continue de onde parou · <?= e(show_types()[$sh['type']]['label']) ?></small><h3><?= e($sh['title']) ?></h3>
        <div class="stat"><span><?= e(show_stats($sh)) ?></span><span>editado em <?= e($sh['edited']) ?></span></div>
        <div class="acts">
          <a class="btn gold" href="present.php?t=<?= e($sh['token']) ?>">▶ Apresentar</a>
          <a class="btn" href="edit.php?id=<?= $sh['id'] ?>">Editar</a>
          <button class="btn" type="button" data-copy="<?= e($link) ?>">Copiar link</button>
          <?php show_menu($sh, $link, false, csrf()); ?>
        </div></div>
      <?php if ($sh['covers']): ?><div class="cv" aria-hidden="true"><?php foreach ($sh['covers'] as $c): ?><img src="<?= e($c) ?>" alt=""><?php endforeach; ?></div><?php endif; ?>
    </section>
    <?php if (count($shows) > 1): ?><h4 class="others">Outros prêmios</h4><?php endif; ?>
    <?php else: ?>
    <div class="mrow">
      <div class="tt"><strong><?= e($sh['title']) ?></strong><small><?= e(show_types()[$sh['type']]['label']) ?> · <?= e(show_stats($sh)) ?> · editado em <?= e($sh['edited']) ?></small></div>
      <a class="btn sm" href="edit.php?id=<?= $sh['id'] ?>">Editar</a>
      <a class="btn sm" href="present.php?t=<?= e($sh['token']) ?>">▶ Apresentar</a>
      <?php show_menu($sh, $link, true, csrf()); ?>
    </div>
    <?php endif; ?>
  <?php endforeach; ?>
</main>
<script>
document.addEventListener('submit', e => { if (e.defaultPrevented) return; const b = e.target.querySelector('button:not([type=button])'); if (b) b.classList.add('busy'); });
document.addEventListener('click', e => document.querySelectorAll('details.more[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
addEventListener('pageshow', () => document.querySelectorAll('.busy').forEach(b => b.classList.remove('busy')));
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
  await navigator.clipboard.writeText(b.dataset.copy); const t = b.textContent; b.textContent = 'Copiado!'; setTimeout(() => b.textContent = t, 1500);
});
</script>
</body></html>
