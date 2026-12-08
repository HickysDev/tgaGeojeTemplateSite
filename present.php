<?php
require __DIR__ . '/lib.php';
$s = db()->prepare('SELECT title, data FROM shows WHERE token = ?');
$s->execute([(string)($_GET['t'] ?? '')]);
$show = $s->fetch();
if (!$show) { http_response_code(404); exit('Apresentação não encontrada.'); }
$sd = json_decode($show['data'], true) ?: [];
$boot = ['title' => $show['title'], 'data' => $sd, 'sample' => show_types()[clean_type($sd['type'] ?? null)]['sample'], 'type' => clean_type($sd['type'] ?? null)];
?><!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#3a0d14"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="icon" href="favicon.ico" sizes="any"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<title><?= e($show['title']) ?></title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,500;0,700;1,400;1,700<?= implode('', array_map(fn($f) => '&family=' . str_replace(' ', '+', $f), array_diff(array_keys(tga_fonts()), ['Montserrat']))) ?>&display=swap" rel="stylesheet"><link rel="stylesheet" href="assets/style.css?v=<?= filemtime(__DIR__ . '/assets/style.css') ?>"></head>
<body class="present">
<div id="viewport"><div id="stage"></div></div>
<div id="boot"><i></i></div>
<div id="progress"></div>
<button id="close" title="Sair (Esc)" aria-label="Sair da apresentação">✕</button>
<div id="ctrl">
  <button id="prev" title="Anterior (←)">‹</button><span id="count"></span><button id="next" title="Próximo (→)">›</button>
  <button id="fs" title="Tela cheia (F)">⛶</button>
</div>
<div id="hint">← → ou clique para avançar · F tela cheia</div>
<div class="rot" id="rot"><svg viewBox="0 0 48 48"><rect x="14" y="4" width="20" height="40" rx="4"/><path d="M22 39h4"/></svg><p>Gire o celular para a horizontal<br>para assistir à apresentação.</p><button type="button" id="rotfs">Tela cheia</button></div>
<script>window.BOOT = <?= json_encode($boot, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;</script>
<script src="assets/present.js?v=<?= filemtime(__DIR__ . '/assets/present.js') ?>"></script>
</body></html>
