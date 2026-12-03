<?php
require __DIR__ . '/lib.php';
header('Content-Type: application/json; charset=utf-8');

function out($d, int $code = 200) { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }

$u = user();
if (!$u) out(['error' => 'login'], 401);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'método'], 405);
check_csrf($_SERVER['HTTP_X_CSRF'] ?? null);
$in = json_decode(file_get_contents('php://input'), true) ?: [];

switch ($in['action'] ?? '') {
    case 'save':
        $s = db()->prepare('UPDATE shows SET title = ?, data = ?, updated = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?');
        $title = mb_substr(trim((string)($in['title'] ?? '')) ?: 'TGA', 0, 80);
        $s->execute([$title, json_encode(clean_show($in['data'] ?? []), JSON_UNESCAPED_UNICODE), (int)($in['id'] ?? 0), $u['id']]);
        out(['ok' => $s->rowCount() === 1]);

    case 'search':
        $q = trim((string)($in['q'] ?? ''));
        if (mb_strlen($q) < 2) out(['games' => []]);
        $r = sgdb('/search/autocomplete/' . rawurlencode($q));
        if (!$r) out(['error' => 'Falha ao consultar o SteamGridDB.'], 502);
        $games = array_map(fn($g) => ['id' => $g['id'], 'name' => $g['name']], array_slice($r['data'] ?? [], 0, 8));
        out(['games' => $games]);

    case 'grids':
        $id = (int)($in['gameId'] ?? 0);
        if ($id <= 0) out(['grids' => []]);
        $grids = [];
        // Primeiro só capas verticais; se não houver nenhuma, aceita qualquer arte estática.
        foreach (["?dimensions=600x900,342x482&", "?"] as $q) {
            $r = sgdb("/grids/game/$id{$q}types=static&nsfw=false&humor=false");
            if (!$r) out(['error' => 'Falha ao consultar o SteamGridDB.'], 502);
            foreach (array_slice($r['data'] ?? [], 0, 30) as $g) {
                if (safe_img($g['url'] ?? '')) $grids[] = ['url' => $g['url'], 'thumb' => safe_img($g['thumb'] ?? '') ?: $g['url']];
            }
            if ($grids) break;
        }
        out(['grids' => $grids]);
}
out(['error' => 'ação inválida'], 400);
