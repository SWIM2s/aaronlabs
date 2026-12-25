<?php
// This page moved to /coaching/ and the board to /coaching/desk/. Old links and bookmarks lead there.
// The private/ folder in here still holds all questions and files (see README.md). Never delete it.
declare(strict_types=1);

$to = '/coaching/' . (defined('BOARD') ? 'desk/' : '');
$query = preg_replace('/[^A-Za-z0-9=&_.-]/', '', (string) ($_SERVER['QUERY_STRING'] ?? ''));
$secure = !preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '');
$cookie = fn(string $name, string $value, string $path) => setcookie($name, $value, ['expires' => $value === '' ? 1 : time() + 400 * 86400, 'path' => $path, 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
// Whoever was signed in here stays signed in there
foreach (['abitur-board', 'abitur-me'] as $name) {
    $value = $_COOKIE[$name] ?? '';
    if (is_string($value) && preg_match('/^[0-9a-f]{48}$/', $value)) { $cookie($name, $value, '/coaching/'); $cookie($name, '', '/abitur/'); }
}
$cookie('abitur-moved', '1', '/coaching/');
header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex, nofollow');
// 308 also takes along a form that was still open. The part after # in a private link stays by itself
header('Location: ' . $to . ($query === '' ? '' : "?$query"), true, $_SERVER['REQUEST_METHOD'] === 'POST' ? 308 : 302);
