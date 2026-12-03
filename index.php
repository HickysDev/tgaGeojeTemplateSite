<?php
require __DIR__ . '/lib.php';
if (user()) { header('Location: dashboard.php'); exit; }

$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf($_POST['csrf'] ?? null);
    $name = trim($_POST['username'] ?? '');
    $pass = (string)($_POST['password'] ?? '');
    if (($_POST['action'] ?? '') === 'register') {
        if (!hash_equals(INVITE_CODE, (string)($_POST['invite'] ?? ''))) $err = 'Código de convite incorreto.';
        elseif (!preg_match('/^[\p{L}0-9_.-]{3,30}$/u', $name)) $err = 'Usuário: 3 a 30 letras, números, ponto, traço ou _.';
        elseif (strlen($pass) < 6) $err = 'A senha precisa de pelo menos 6 caracteres.';
        else {
            try {
                $s = db()->prepare('INSERT INTO users (username, pass) VALUES (?, ?)');
                $s->execute([$name, password_hash($pass, PASSWORD_DEFAULT)]);
                session_regenerate_id(true);
                $_SESSION['uid'] = (int)db()->lastInsertId();
                header('Location: dashboard.php'); exit;
            } catch (PDOException $ex) { $err = 'Esse usuário já existe.'; }
        }
    } else {
        $s = db()->prepare('SELECT id, pass FROM users WHERE username = ?');
        $s->execute([$name]);
        $u = $s->fetch();
        if ($u && password_verify($pass, $u['pass'])) {
            session_regenerate_id(true);
            $_SESSION['uid'] = (int)$u['id'];
            header('Location: dashboard.php'); exit;
        }
        usleep(500000);
        $err = 'Usuário ou senha incorretos.';
    }
}
$mode = ($_POST['action'] ?? '') === 'register' ? 'register' : 'login';
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TGA — Entrar</title><link rel="stylesheet" href="assets/style.css"></head>
<body class="space">
<main class="login">
  <h1>TGA</h1><p class="sub">The Game Awards da galera</p>
  <div class="tabs">
    <button type="button" data-tab="login" class="<?= $mode === 'login' ? 'on' : '' ?>">Entrar</button>
    <button type="button" data-tab="register" class="<?= $mode === 'register' ? 'on' : '' ?>">Criar conta</button>
  </div>
  <?php if ($err): ?><p class="err"><?= e($err) ?></p><?php endif; ?>
  <form method="post" id="f">
    <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
    <input type="hidden" name="action" id="action" value="<?= $mode ?>">
    <label>Usuário<input name="username" required maxlength="30" autocomplete="username" value="<?= e($_POST['username'] ?? '') ?>"></label>
    <label>Senha<input type="password" name="password" required autocomplete="current-password"></label>
    <label id="inv" <?= $mode === 'login' ? 'hidden' : '' ?>>Código de convite<input name="invite" autocomplete="off"></label>
    <button class="btn gold" id="go"><?= $mode === 'login' ? 'Entrar' : 'Criar conta' ?></button>
  </form>
</main>
<script>
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  const reg = b.dataset.tab === 'register';
  document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  document.getElementById('action').value = b.dataset.tab;
  document.getElementById('inv').hidden = !reg;
  document.getElementById('go').textContent = reg ? 'Criar conta' : 'Entrar';
});
</script>
</body></html>
