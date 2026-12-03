<?php
require __DIR__ . '/lib.php';
$u = require_login();
$s = db()->prepare('SELECT id, title, data, token FROM shows WHERE id = ? AND user_id = ?');
$s->execute([(int)($_GET['id'] ?? 0), $u['id']]);
$show = $s->fetch();
if (!$show) { header('Location: dashboard.php'); exit; }
$boot = ['id' => (int)$show['id'], 'title' => $show['title'], 'data' => json_decode($show['data'], true), 'csrf' => csrf()];
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Editar — <?= e($show['title']) ?></title><link rel="stylesheet" href="assets/style.css"></head>
<body class="space">
<header class="bar">
  <a class="btn" href="dashboard.php">← Voltar</a>
  <input id="title" class="titlein" maxlength="80">
  <input id="year" class="yearin" maxlength="10" title="Ano">
  <span id="status" class="muted"></span>
  <button class="btn" id="save">Salvar</button>
  <a class="btn gold" id="present" href="present.php?t=<?= e($show['token']) ?>">▶ Apresentar</a>
</header>
<main class="wrap" id="cats"></main>
<div class="wrap"><button class="btn" id="addcat">+ Nova categoria</button></div>

<div id="modal" class="modal" hidden><div class="card">
  <div class="row between"><h3 id="mtitle">Escolher capa</h3><button class="btn" id="mclose">Fechar</button></div>
  <div id="mbody" class="grids"></div>
</div></div>

<script>window.BOOT = <?= json_encode($boot, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;</script>
<script src="assets/editor.js"></script>
</body></html>
