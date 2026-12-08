<?php
require_once __DIR__ . '/lib.php';
if (user()) { require __DIR__ . '/dashboard.php'; exit; } // logado: a própria raiz é o painel

$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf($_POST['csrf'] ?? null);
    $name = trim($_POST['username'] ?? '');
    $pass = (string)($_POST['password'] ?? '');
    if (throttled()) $err = 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    elseif (($_POST['action'] ?? '') === 'register') {
        if (!hash_equals(is_file(__DIR__ . '/invite.php') ? (string)(require __DIR__ . '/invite.php') : INVITE_CODE, (string)($_POST['invite'] ?? ''))) { note_fail(); $err = 'Código de convite incorreto.'; }
        elseif (!preg_match('/^[\p{L}0-9_.-]{3,30}$/u', $name)) $err = 'Usuário: 3 a 30 letras, números, ponto, traço ou _.';
        elseif (strlen($pass) < 6) $err = 'A senha precisa de pelo menos 6 caracteres.';
        else {
            try {
                $s = db()->prepare('INSERT INTO users (username, pass) VALUES (?, ?)');
                $s->execute([$name, password_hash($pass, PASSWORD_DEFAULT)]);
                session_regenerate_id(true);
                $_SESSION['uid'] = (int)db()->lastInsertId();
                header('Location: /'); exit;
            } catch (PDOException $ex) { $err = 'Esse usuário já existe.'; }
        }
    } else {
        $s = db()->prepare('SELECT id, pass FROM users WHERE username = ?');
        $s->execute([$name]);
        $u = $s->fetch();
        if ($u && password_verify($pass, $u['pass'])) {
            session_regenerate_id(true);
            $_SESSION['uid'] = (int)$u['id'];
            header('Location: /'); exit;
        }
        note_fail();
        usleep(500000);
        $err = 'Usuário ou senha incorretos.';
    }
}
$covers = json_decode((string)@file_get_contents(__DIR__ . '/assets/login-covers.json'), true) ?: [];
shuffle($covers);
$mode = ($_POST['action'] ?? '') === 'register' ? 'register' : 'login';
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="PremiON: monte e apresente a premiação da galera (TGA, Oscar e mais)."><meta name="theme-color" content="#3a0d14"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="icon" href="favicon.ico" sizes="any"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<title>PremiON — Entrar</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,500;0,700;1,400;1,700&family=Unbounded:wght@600&display=swap" rel="stylesheet"><link rel="stylesheet" href="assets/style.css?v=<?= filemtime(__DIR__ . '/assets/style.css') ?>"></head>
<body class="space login-page">
<?php if ($covers): ?><div class="wall" aria-hidden="true"><?php for ($c = 0; $c < 8; $c++): ?><div><?php for ($r = 0; $r < 12; $r++): ?><img src="<?= e($covers[($c * 6 + $r % 6) % count($covers)]) ?>" alt="" decoding="async"><?php endfor; ?></div><?php endfor; ?></div><?php endif; ?>
<main class="login">
  <div class="em"><svg class="tr" width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3"/><path d="M12 13v4M8.5 20h7M10 17h4"/></svg><h1 aria-label="PremiON">Premi<svg class="pw" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v9M6.6 6.4a8.6 8.6 0 1 0 10.8 0"/></svg><span aria-hidden="true">N</span></h1></div>
  <div class="rule"><i>Os prêmios da galera</i></div>
  <?php if ($err): ?><p class="err"><?= e($err) ?></p><?php endif; ?>
  <form method="post" id="f">
    <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
    <input type="hidden" name="action" id="action" value="<?= $mode ?>">
    <label>Usuário<input name="username" required maxlength="30" autocomplete="username" value="<?= e($_POST['username'] ?? '') ?>"></label>
    <label>Senha<input type="password" name="password" required autocomplete="current-password"></label>
    <label id="inv" <?= $mode === 'login' ? 'hidden' : '' ?>>Código de convite<input name="invite" autocomplete="off"></label>
    <button class="btn gold" id="go"><?= $mode === 'login' ? 'Entrar' : 'Criar conta' ?></button>
  </form>
  <p class="foot"><span id="ask"><?= $mode === 'login' ? 'Primeira vez aqui?' : 'Já tem conta?' ?></span> <button type="button" class="link" id="swap" data-tab="<?= $mode === 'login' ? 'register' : 'login' ?>"><?= $mode === 'login' ? 'Criar conta' : 'Entrar' ?></button></p>
</main>
<script>
document.addEventListener('submit', e => { if (e.defaultPrevented) return; const b = e.target.querySelector('button:not([type=button])'); if (b) b.classList.add('busy'); });
addEventListener('pageshow', () => document.querySelectorAll('.busy').forEach(b => b.classList.remove('busy')));
document.getElementById('swap').onclick = function () {
  const reg = this.dataset.tab === 'register';
  document.getElementById('action').value = this.dataset.tab;
  document.getElementById('inv').hidden = !reg;
  document.getElementById('go').textContent = reg ? 'Criar conta' : 'Entrar';
  document.getElementById('ask').textContent = reg ? 'Já tem conta?' : 'Primeira vez aqui?';
  this.textContent = reg ? 'Entrar' : 'Criar conta';
  this.dataset.tab = reg ? 'login' : 'register';
};
</script>
</body></html>
