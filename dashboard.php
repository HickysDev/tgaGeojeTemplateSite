<?php
require __DIR__ . '/lib.php';
$u = require_login();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf($_POST['csrf'] ?? null);
    $act = $_POST['action'] ?? '';
    if ($act === 'logout') { $_SESSION = []; session_destroy(); header('Location: index.php'); exit; }
    if ($act === 'create') {
        $title = mb_substr(trim($_POST['title'] ?? '') ?: 'TGA ' . date('Y'), 0, 80);
        $s = db()->prepare('INSERT INTO shows (user_id, title, data, token) VALUES (?, ?, ?, ?)');
        $s->execute([$u['id'], $title, json_encode(default_show(date('Y')), JSON_UNESCAPED_UNICODE), bin2hex(random_bytes(10))]);
        header('Location: edit.php?id=' . db()->lastInsertId()); exit;
    }
    if ($act === 'delete') {
        $s = db()->prepare('DELETE FROM shows WHERE id = ? AND user_id = ?');
        $s->execute([(int)($_POST['id'] ?? 0), $u['id']]);
        header('Location: dashboard.php'); exit;
    }
}
$s = db()->prepare('SELECT id, title, token, updated FROM shows WHERE user_id = ? ORDER BY id DESC');
$s->execute([$u['id']]);
$shows = $s->fetchAll();
$base = (!empty($_SERVER['HTTPS']) ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . rtrim(dirname($_SERVER['SCRIPT_NAME']), '/\\');
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TGA — Meus prêmios</title><link rel="stylesheet" href="assets/style.css"></head>
<body class="space">
<header class="bar"><strong class="logo">TGA</strong><span>Olá, <?= e($u['username']) ?></span>
  <form method="post"><input type="hidden" name="csrf" value="<?= e(csrf()) ?>"><input type="hidden" name="action" value="logout"><button class="btn">Sair</button></form>
</header>
<main class="wrap">
  <h2>Meus prêmios</h2>
  <form method="post" class="row newshow">
    <input type="hidden" name="csrf" value="<?= e(csrf()) ?>"><input type="hidden" name="action" value="create">
    <input name="title" maxlength="80" placeholder="Nome (ex: TGA Henrique 2025)">
    <button class="btn gold">+ Novo TGA</button>
  </form>
  <?php if (!$shows): ?><p class="muted">Você ainda não criou nenhum. Clique em “Novo TGA” — já vem com as categorias do exemplo.</p><?php endif; ?>
  <?php foreach ($shows as $sh): $link = $base . '/present.php?t=' . $sh['token']; ?>
    <section class="card show">
      <div><h3><?= e($sh['title']) ?></h3><small class="muted">editado em <?= e($sh['updated']) ?></small></div>
      <div class="row">
        <a class="btn" href="edit.php?id=<?= $sh['id'] ?>">Editar</a>
        <a class="btn gold" href="present.php?t=<?= e($sh['token']) ?>">▶ Apresentar</a>
        <button class="btn" type="button" data-copy="<?= e($link) ?>">Copiar link</button>
        <form method="post" onsubmit="return confirm('Apagar este TGA?')">
          <input type="hidden" name="csrf" value="<?= e(csrf()) ?>"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $sh['id'] ?>">
          <button class="btn danger">Apagar</button>
        </form>
      </div>
    </section>
  <?php endforeach; ?>
</main>
<script>
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
  await navigator.clipboard.writeText(b.dataset.copy); const t = b.textContent; b.textContent = 'Copiado!'; setTimeout(() => b.textContent = t, 1500);
});
</script>
</body></html>
