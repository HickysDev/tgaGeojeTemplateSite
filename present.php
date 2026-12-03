<?php
require __DIR__ . '/lib.php';
$s = db()->prepare('SELECT title, data FROM shows WHERE token = ?');
$s->execute([(string)($_GET['t'] ?? '')]);
$show = $s->fetch();
if (!$show) { http_response_code(404); exit('Apresentação não encontrada.'); }
$boot = ['title' => $show['title'], 'data' => json_decode($show['data'], true)];
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= e($show['title']) ?></title><link rel="stylesheet" href="assets/style.css"></head>
<body class="present">
<div id="viewport"><div id="stage"></div></div>
<div id="progress"></div>
<div id="ctrl">
  <button id="prev" title="Anterior (←)">‹</button><span id="count"></span><button id="next" title="Próximo (→)">›</button>
  <button id="fs" title="Tela cheia (F)">⛶</button>
</div>
<div id="hint">← → ou clique para avançar · F tela cheia</div>
<script>window.BOOT = <?= json_encode($boot, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;</script>
<script src="assets/present.js"></script>
</body></html>
