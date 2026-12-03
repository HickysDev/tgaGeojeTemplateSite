<?php
require __DIR__ . '/config.php';

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
session_start();

function db(): PDO {
    static $pdo;
    if (!$pdo) {
        $pdo = new PDO('sqlite:' . DB_FILE);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('PRAGMA foreign_keys = ON');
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
    if (!$u) { header('Location: index.php'); exit; }
    return $u;
}

function default_show(string $year): array {
    $cats = ['Melhor Narrativa', 'Direção de Arte', 'Melhor Indie', 'Melhor Gameplay', 'Melhor Trilha Sonora',
             'Decepção do Ano', 'Surpresa do Ano', 'Jogo do Ano'];
    return ['year' => $year, 'categories' => array_map(fn($n) => ['name' => $n, 'nominees' => [], 'winner' => null], $cats)];
}

// Aceita só imagens servidas pelo SteamGridDB.
function safe_img($u): string {
    $h = is_string($u) ? parse_url($u, PHP_URL_HOST) : null;
    $ok = $h && preg_match('/(^|\.)steamgriddb\.com$/i', $h) && str_starts_with($u, 'https://');
    return $ok ? $u : '';
}

function clean_show(array $in): array {
    $out = ['year' => mb_substr((string)($in['year'] ?? date('Y')), 0, 10), 'categories' => []];
    foreach (array_slice($in['categories'] ?? [], 0, 40) as $c) {
        $nom = [];
        foreach (array_slice($c['nominees'] ?? [], 0, 12) as $n) {
            $nom[] = ['name' => mb_substr((string)($n['name'] ?? ''), 0, 120),
                      'gameId' => (int)($n['gameId'] ?? 0),
                      'img' => safe_img($n['img'] ?? '')];
        }
        $w = $c['winner'] ?? null;
        $out['categories'][] = ['name' => mb_substr((string)($c['name'] ?? ''), 0, 120), 'nominees' => $nom,
                                'winner' => (is_int($w) && isset($nom[$w])) ? $w : null];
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
