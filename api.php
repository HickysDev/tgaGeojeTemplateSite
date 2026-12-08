<?php
require __DIR__ . '/lib.php';
header('Content-Type: application/json; charset=utf-8');

function out($d, int $code = 200) { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }

$u = user();
if (!$u) out(['error' => 'login'], 401);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'método'], 405);
check_csrf($_SERVER['HTTP_X_CSRF'] ?? null);
$in = json_decode(file_get_contents('php://input'), true) ?: [];

function src(): string { global $in; return ($in['source'] ?? '') === 'tmdb' ? 'tmdb' : 'sgdb'; }

switch ($_POST['action'] ?? ($in['action'] ?? '')) {
    case 'upload':
        $f = $_FILES['file'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) out(['error' => 'Falha no envio da imagem.'], 400);
        if ($f['size'] > 8 * 1024 * 1024) out(['error' => 'Imagem grande demais (máximo 8 MB).'], 400);
        $info = @getimagesize($f['tmp_name']);
        $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][$info[2] ?? 0] ?? null;
        if (!$ext) out(['error' => 'Use uma imagem JPG, PNG ou WebP.'], 400);
        $dir = __DIR__ . '/uploads';
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
            file_put_contents($dir . '/.htaccess', "Options -Indexes\n<FilesMatch \"\.(php|phtml|phar)$\">\nRequire all denied\n</FilesMatch>\n");
        }
        $name = bin2hex(random_bytes(12)) . '.' . $ext;
        if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) out(['error' => 'Não foi possível salvar a imagem.'], 500);
        out(['path' => "uploads/$name"]);

    case 'save':
        $sid = (int)($in['id'] ?? 0);
        $o = db()->prepare('SELECT data FROM shows WHERE id = ? AND user_id = ?'); $o->execute([$sid, $u['id']]);
        // arquivos enviados que o show usava (fundo e capas); os que sobrarem sem uso são apagados
        $oldJson = (string)$o->fetchColumn();
        preg_match_all('#uploads\\\\?/[a-f0-9]{24}\.(?:jpg|png|webp)#', $oldJson, $m);
        $olds = array_unique(array_map(fn($p) => str_replace('\\', '', $p), $m[0]));
        $s = db()->prepare('UPDATE shows SET title = ?, data = ?, updated = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?');
        $title = mb_substr(trim((string)($in['title'] ?? '')) ?: 'Premiação', 0, 80);
        $clean = clean_show($in['data'] ?? []);
        $clean['type'] = clean_type((json_decode($oldJson, true) ?: [])['type'] ?? null); // o tipo não muda depois de criado
        $s->execute([$title, json_encode($clean, JSON_UNESCAPED_UNICODE), (int)($in['id'] ?? 0), $u['id']]);
        foreach ($olds as $p) drop_bg($p);
        out(['ok' => $s->rowCount() === 1]);

    case 'search':
        $q = trim((string)($in['q'] ?? ''));
        if (mb_strlen($q) < 2) out(['games' => []]);
        if (src() === 'tmdb') {
            if (!defined('TMDB_KEY') || TMDB_KEY === '') out(['error' => 'Busca de filmes não configurada. Use "Enviar minha capa".'], 503);
            $r = tmdb('/search/multi?language=pt-BR&query=' . rawurlencode($q));
            if (!$r) out(['error' => 'Falha ao consultar o TMDB.'], 502);
            // a busca em inglês completa a em português (o nome pode estar em qualquer um dos dois)
            $en = tmdb('/search/multi?language=en-US&query=' . rawurlencode($q));
            $all = array_merge($r['results'] ?? [], $en['results'] ?? []);
            $seen = [];
            // filmes têm id positivo; pessoas (atores e atrizes) usam o id negativo
            $hits = array_values(array_filter($all, function ($g) use (&$seen) {
                $k = ($g['media_type'] ?? '') . ($g['id'] ?? '');
                if (!in_array($g['media_type'] ?? '', ['movie', 'person'], true) || isset($seen[$k])) return false;
                return $seen[$k] = true;
            }));
            $games = array_map(fn($g) => ($g['media_type'] === 'person')
                ? ['id' => -(int)$g['id'], 'name' => ($g['name'] ?? '') . ' (ator/atriz)']
                : ['id' => (int)$g['id'], 'name' => ($g['title'] ?? '') . (!empty($g['release_date']) ? ' (' . substr($g['release_date'], 0, 4) . ')' : '')], array_slice($hits, 0, 10));
            out(['games' => $games]);
        }
        $r = sgdb('/search/autocomplete/' . rawurlencode($q));
        if (!$r) out(['error' => 'Falha ao consultar o SteamGridDB.'], 502);
        $games = array_map(fn($g) => ['id' => $g['id'], 'name' => $g['name']], array_slice($r['data'] ?? [], 0, 8));
        out(['games' => $games]);

    case 'popular':
        if (src() !== 'tmdb' || !defined('TMDB_KEY') || TMDB_KEY === '') out(['games' => []]);
        $r = tmdb('/movie/popular?language=pt-BR&region=BR');
        if (!$r) out(['error' => 'Falha ao consultar o TMDB.'], 502);
        $games = [];
        foreach (array_slice($r['results'] ?? [], 0, 20) as $m) {
            if (empty($m['poster_path'])) continue;
            $games[] = ['id' => (int)$m['id'], 'name' => ($m['title'] ?? '') . (!empty($m['release_date']) ? ' (' . substr($m['release_date'], 0, 4) . ')' : ''), 'thumb' => 'https://image.tmdb.org/t/p/w185' . $m['poster_path']];
        }
        out(['games' => $games]);

    case 'popular_games':
        $ch = curl_init('https://store.steampowered.com/api/featuredcategories?cc=br&l=portuguese');
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
        $j = json_decode((string)curl_exec($ch), true); curl_close($ch);
        $games = [];
        foreach (array_merge($j['top_sellers']['items'] ?? [], $j['specials']['items'] ?? []) as $g) {
            $id = (int)($g['id'] ?? 0);
            if ($id && ($g['type'] ?? 0) === 0 && empty($games[$id]) && !empty($g['name'])) $games[$id] = ['id' => $id, 'name' => $g['name'], 'thumb' => "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/$id/library_600x900.jpg", 'alt' => "https://cdn.cloudflare.steamstatic.com/steam/apps/$id/header.jpg"];
        }
        if (!$games) out(['error' => 'Falha ao consultar a Steam.'], 502);
        out(['games' => array_slice(array_values($games), 0, 20)]);

    case 'grids':
        $id = (int)($in['gameId'] ?? 0);
        if ($id === 0 || ($id < 0 && src() !== 'tmdb')) out(['grids' => []]);
        $grids = [];
        if (src() === 'tmdb') {
            $r = $id < 0 ? tmdb('/person/' . -$id . '/images') : tmdb("/movie/$id/images?include_image_language=pt,en,null");
            if (!$r) out(['error' => 'Falha ao consultar o TMDB.'], 502);
            foreach (array_slice($r[$id < 0 ? 'profiles' : 'posters'] ?? [], 0, $id < 0 ? 12 : 30) as $g) {
                $u = 'https://image.tmdb.org/t/p/w500' . ($g['file_path'] ?? '');
                if (safe_img($u)) $grids[] = ['url' => $u, 'thumb' => 'https://image.tmdb.org/t/p/w185' . $g['file_path']] + ($id < 0 ? ['kind' => 'photo'] : []);
            }
            if ($id < 0) { // pessoa: depois das fotos, os pôsteres dos filmes mais conhecidos dela
                $cr = tmdb('/person/' . -$id . '/movie_credits?language=pt-BR');
                $films = array_filter($cr['cast'] ?? [], fn($m) => !empty($m['poster_path']));
                usort($films, fn($x, $y) => ($y['vote_count'] ?? 0) <=> ($x['vote_count'] ?? 0));
                foreach (array_slice($films, 0, 16) as $m) {
                    $u = 'https://image.tmdb.org/t/p/w500' . $m['poster_path'];
                    if (safe_img($u)) $grids[] = ['url' => $u, 'thumb' => 'https://image.tmdb.org/t/p/w185' . $m['poster_path'], 'kind' => 'poster', 'title' => (string)($m['title'] ?? '')];
                }
            }
            out(['grids' => $grids]);
        }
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
