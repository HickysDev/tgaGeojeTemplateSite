<?php
require __DIR__ . '/config.php';

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
session_start();

// limite de tentativas erradas de login/convite: 8 a cada 10 min por IP
function throttled(): bool {
    $s = db()->prepare('SELECT COUNT(*) FROM login_fail WHERE ip = ? AND at > ?');
    $s->execute([$_SERVER['REMOTE_ADDR'] ?? '', time() - 600]);
    return (int)$s->fetchColumn() >= 8;
}
function note_fail(): void {
    db()->prepare('DELETE FROM login_fail WHERE at < ?')->execute([time() - 3600]);
    db()->prepare('INSERT INTO login_fail (ip, at) VALUES (?, ?)')->execute([$_SERVER['REMOTE_ADDR'] ?? '', time()]);
}

function db(): PDO {
    static $pdo;
    if (!$pdo) {
        $pdo = new PDO('sqlite:' . DB_FILE);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('PRAGMA busy_timeout = 5000');
        $pdo->exec('PRAGMA foreign_keys = ON');
        $pdo->exec('CREATE TABLE IF NOT EXISTS login_fail (ip TEXT NOT NULL, at INTEGER NOT NULL)');
        $pdo->exec('CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE COLLATE NOCASE,
            pass TEXT NOT NULL,
            created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
        $pdo->exec('CREATE TABLE IF NOT EXISTS shows (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            data TEXT NOT NULL,
            token TEXT NOT NULL UNIQUE,
            updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    }
    return $pdo;
}

function e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

function csrf(): string {
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}
function check_csrf(?string $t) {
    if (!$t || !hash_equals($_SESSION['csrf'] ?? '', $t)) { http_response_code(403); exit('Sessão inválida. Recarregue a página.'); }
}

function user(): ?array {
    if (empty($_SESSION['uid'])) return null;
    $s = db()->prepare('SELECT id, username FROM users WHERE id = ?');
    $s->execute([$_SESSION['uid']]);
    return $s->fetch() ?: null;
}
function require_login(): array {
    $u = user();
    if (!$u) { header('Location: /'); exit; }
    return $u;
}

// Tipos de premiação (fixos). noun/plural: como chamar cada indicado; source: de onde vêm as capas.
function show_types(): array {
    return [
        'tga' => ['label' => 'TGA', 'noun' => 'jogo', 'plural' => 'jogos', 'source' => 'sgdb', 'sample' => 'Melhor Jogo',
            'cats' => ['Melhor Narrativa', 'Direção de Arte', 'Melhor Indie', 'Melhor Gameplay', 'Melhor Trilha Sonora', 'Decepção do Ano', 'Surpresa do Ano', 'Jogo do Ano']],
        'oscar' => ['label' => 'Oscar', 'noun' => 'filme', 'plural' => 'filmes', 'source' => 'tmdb', 'sample' => 'Melhor Filme',
            'cats' => ['Pior Filme', 'Maior Decepção', 'Melhor Surpresa', 'Melhor Terror', 'Melhor Comédia', 'Melhor Drama', 'Melhor Suspense', 'Melhor Atriz Coadjuvante', 'Melhor Ator Coadjuvante', 'Melhor Atriz', 'Melhor Ator', 'Melhor Filme do Ano']],
    ];
}
function clean_type($t): string { return is_string($t) && isset(show_types()[$t]) ? $t : 'tga'; }

function default_show(string $year, string $type = 'tga'): array {
    $type = clean_type($type);
    return ['year' => $year, 'type' => $type,
            'categories' => array_map(fn($n) => ['name' => $n, 'nominees' => [], 'winner' => null], show_types()[$type]['cats'])];
}

// Aceita só imagens enviadas pela pessoa, do SteamGridDB ou do TMDB.
function safe_img($u): string {
    if (is_string($u) && preg_match('#^uploads/[a-f0-9]{24}\.(jpg|png|webp)$#', $u)) return $u; // capa enviada pela pessoa
    if (is_string($u) && preg_match('#^https://image\.tmdb\.org/t/p/(w\d+|original)/[A-Za-z0-9]+\.(jpg|png)$#', $u)) return $u;
    $h = is_string($u) ? parse_url($u, PHP_URL_HOST) : null;
    $ok = $h && preg_match('/(^|\.)steamgriddb\.com$/i', $h) && str_starts_with($u, 'https://');
    return $ok ? $u : '';
}

// Fontes disponíveis na personalização (nome do Google Fonts => rótulo).
function tga_fonts(): array {
    return ['Bodoni Moda' => 'Bodoni Moda (clássica)', 'Playfair Display' => 'Playfair Display (elegante)', 'Cinzel' => 'Cinzel (cinematográfica)',
            'Montserrat' => 'Montserrat (moderna)', 'Poppins' => 'Poppins (redonda)', 'Oswald' => 'Oswald (condensada)',
            'Bebas Neue' => 'Bebas Neue (impacto)', 'Anton' => 'Anton (pesada)', 'Orbitron' => 'Orbitron (futurista)',
            'Press Start 2P' => 'Press Start 2P (pixel)', 'Pacifico' => 'Pacifico (manuscrita)', 'Caveat' => 'Caveat (à mão)'];
}

function clean_style($in): array {
    $in = is_array($in) ? $in : [];
    $font = (string)($in['font'] ?? '');
    $bg = (string)($in['bg'] ?? '');
    return [
        'font' => isset(tga_fonts()[$font]) ? $font : '',
        'align' => in_array($in['align'] ?? '', ['left', 'center', 'right'], true) ? $in['align'] : '',
        'layout' => in_array($in['layout'] ?? '', ['reta', 'escada'], true) ? $in['layout'] : '',
        'bg' => preg_match('#^uploads/[a-f0-9]{24}\.(jpg|png|webp)$#', $bg) ? $bg : '',
        'dim' => max(0, min(85, (int)($in['dim'] ?? 45))),
        'oneByOne' => !empty($in['oneByOne']),
        'winnerInline' => !empty($in['winnerInline']),
    ];
}

// Foto de fundo do show (ou '' se não houver).
function show_bg(?string $json): string {
    $d = $json ? json_decode($json, true) : null;
    return is_array($d) ? clean_style($d['style'] ?? null)['bg'] : '';
}

// Apaga a foto enviada se nenhum show a usa mais.
function drop_bg(string $path): void {
    if (!preg_match('#^uploads/[a-f0-9]{24}\.(jpg|png|webp)$#', $path)) return;
    // o JSON guarda a barra escapada (uploads\/x); procura as duas formas
    $s = db()->prepare('SELECT COUNT(*) FROM shows WHERE data LIKE ? OR data LIKE ?');
    $s->execute(['%' . $path . '%', '%' . str_replace('/', '\\/', $path) . '%']);
    if ((int)$s->fetchColumn() === 0) @unlink(__DIR__ . '/' . $path);
}

function clean_show(array $in): array {
    $theme = in_array($in['theme'] ?? '', ['gala', 'retro', 'constel', 'noir', 'neon', 'papel'], true) ? $in['theme'] : 'gala';
    $out = ['year' => mb_substr((string)($in['year'] ?? date('Y')), 0, 10), 'type' => clean_type($in['type'] ?? null), 'theme' => $theme, 'style' => clean_style($in['style'] ?? null), 'categories' => []];
    foreach (array_slice($in['categories'] ?? [], 0, 40) as $c) {
        $nom = [];
        foreach (array_slice($c['nominees'] ?? [], 0, 12) as $n) {
            $p = $n['pos'] ?? null;
            $pos = (is_array($p) && is_numeric($p['x'] ?? null) && is_numeric($p['y'] ?? null))
                ? ['x' => round(max(0, min(100, (float)$p['x'])), 2), 'y' => round(max(0, min(100, (float)$p['y'])), 2)] : null;
            $nom[] = ['name' => mb_substr((string)($n['name'] ?? ''), 0, 120),
                      'gameId' => (int)($n['gameId'] ?? 0),
                      'img' => safe_img($n['img'] ?? ''), 'film' => mb_substr((string)($n['film'] ?? ''), 0, 120), 'pos' => $pos];
        }
        $w = $c['winner'] ?? null;
        $out['categories'][] = ['name' => mb_substr((string)($c['name'] ?? ''), 0, 120), 'nominees' => $nom,
                                'winner' => (is_int($w) && isset($nom[$w])) ? $w : null,
                                'free' => !empty($c['free']), 'cw' => max(60, min(420, (int)($c['cw'] ?? 220)))];
    }
    return $out;
}

function sgdb(string $path): ?array {
    $ch = curl_init('https://www.steamgriddb.com/api/v2' . $path);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . STEAMGRIDDB_KEY]]);
    $body = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $j = $body ? json_decode($body, true) : null;
    return ($code === 200 && is_array($j)) ? $j : null;
}

function tmdb(string $path): ?array {
    if (!defined('TMDB_KEY') || TMDB_KEY === '') return null;
    $ch = curl_init('https://api.themoviedb.org/3' . $path . (str_contains($path, '?') ? '&' : '?') . 'api_key=' . rawurlencode(TMDB_KEY));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15]);
    $body = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $j = $body ? json_decode($body, true) : null;
    return ($code === 200 && is_array($j)) ? $j : null;
}