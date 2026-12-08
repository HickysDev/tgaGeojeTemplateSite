<?php
require __DIR__ . '/lib.php';
$u = require_login();
$s = db()->prepare('SELECT id, title, data, token FROM shows WHERE id = ? AND user_id = ?');
$s->execute([(int)($_GET['id'] ?? 0), $u['id']]);
$show = $s->fetch();
if (!$show) { header('Location: /'); exit; }
$sd = json_decode($show['data'], true) ?: [];
$tipo = show_types()[clean_type($sd['type'] ?? null)];
$boot = ['id' => (int)$show['id'], 'title' => $show['title'], 'data' => $sd, 'csrf' => csrf(),
         'tipo' => ['label' => $tipo['label'], 'noun' => $tipo['noun'], 'plural' => $tipo['plural'], 'source' => $tipo['source']]];
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#3a0d14"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="icon" href="favicon.ico" sizes="any"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<title>Editar — <?= e($show['title']) ?></title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,500;0,700;1,400;1,700&display=swap" rel="stylesheet"><link rel="stylesheet" href="assets/style.css?v=<?= filemtime(__DIR__ . '/assets/style.css') ?>"></head>
<body class="space ed" data-tab="cats">
<header class="bar">
  <a class="btn" href="/">←<span class="hm"> Voltar</span></a>
  <input id="title" class="titlein" maxlength="80">
  <input id="year" class="yearin" maxlength="10" title="Ano">
  <span id="status" class="muted"></span>
  <button class="btn" id="save">Salvar</button>
  <a class="btn gold" id="present" href="present?t=<?= e($show['token']) ?>">▶<span class="hm"> Apresentar</span></a>
</header>
<div class="cab">
<main class="cmain"><div id="cats"></div><button class="btn" id="addcat">+ Nova categoria</button></main>
<aside class="cside">
  <div class="pvbox"><div class="pvwrap ld" id="pvwrap"><iframe id="pv" src="present?t=<?= e($show['token']) ?>&amp;pv=1" title="Prévia da apresentação" tabindex="-1"></iframe></div><small class="muted">Prévia ao vivo, com capas de exemplo. Muda a cada ajuste.</small></div>
  <section class="card panel" id="custom">
    <h3>Estilo da apresentação</h3>
    <div class="f"><span>Tema</span><div class="themes" id="themes">
      <button type="button" class="th" data-v="gala"><i style="background:#3a0d14"></i>Gala</button>
      <button type="button" class="th" data-v="retro"><i style="background:#e8503a"></i>Retrospectiva</button>
      <button type="button" class="th" data-v="constel"><i style="background:#0b1030"></i>Constelação</button>
      <button type="button" class="th" data-v="noir"><i style="background:radial-gradient(#3a3a3a,#050505)"></i>Noir</button>
      <button type="button" class="th" data-v="neon"><i style="background:linear-gradient(#1b0540,#ff2bd6)"></i>Neon</button>
      <button type="button" class="th" data-v="papel"><i style="background:#f3ead8;box-shadow:inset 0 0 0 3px #b3261e55"></i>Papel</button></div></div>
    <div class="f"><label for="s-font">Fonte</label><select id="s-font"><option value="">Do estilo escolhido</option><?php foreach (tga_fonts() as $k => $v) echo '<option value="', e($k), '">', e($v), '</option>'; ?></select></div>
    <div class="f2">
      <div class="f"><label for="s-align">Alinhamento</label><select id="s-align"><option value="">Do estilo</option><option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option></select></div>
      <div class="f"><label for="s-layout">Posição dos <?= e($tipo['plural']) ?></label><select id="s-layout"><option value="">Do estilo</option><option value="reta">Em linha reta</option><option value="escada">Escalonados</option></select></div>
    </div>
    <label class="sw"><span>Mostrar um <?= e($tipo['noun']) ?> por vez, com animação</span><input type="checkbox" id="s-one"></label>
    <label class="sw"><span>Vencedor no mesmo slide dos indicados</span><input type="checkbox" id="s-inl"></label>
    <div class="f bgbox">
      <span>Foto de fundo</span>
      <div class="row"><label class="btn" for="s-bgfile">Escolher foto</label><input type="file" id="s-bgfile" accept="image/jpeg,image/png,image/webp" hidden><button type="button" class="btn danger" id="s-bgdel" hidden>Remover</button></div>
      <label>Escurecer a foto <input type="range" id="s-dim" min="0" max="85" step="5"></label>
      <small class="muted" id="s-bgmsg">Se nenhuma foto for escolhida, vale o fundo do estilo.</small>
    </div>
  </section>
</aside>
</div>

<nav class="tabs" role="tablist"><button type="button" role="tab" data-tab="cats" aria-selected="true">Categorias</button><button type="button" role="tab" data-tab="style" aria-selected="false">Estilo</button><button type="button" role="tab" data-tab="prev" aria-selected="false">Prévia</button></nav>

<div id="modal" class="modal" hidden><div class="card">
  <div class="row between"><h3 id="mtitle">Escolher capa</h3><button class="btn" id="mclose">Fechar</button></div>
  <div id="mbody"></div>
</div></div>

<script>window.BOOT = <?= json_encode($boot, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;</script>
<script src="assets/editor.js?v=<?= filemtime(__DIR__ . '/assets/editor.js') ?>"></script>
</body></html>
