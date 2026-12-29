<?php
// Hands the learning progress back as a cookie. Safari deletes what a page itself has saved after seven days without a visit,
// but not a cookie that comes from the server. Nothing is stored here: the progress stays on the visitor's device.
header('Cache-Control: no-store');
$from = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin';
$text = $_SERVER['REQUEST_METHOD'] === 'POST' ? file_get_contents('php://input', false, null, 0, 4000) : '';
if ($from !== 'same-origin' || strlen($text) > 3900 || !preg_match('/^[0-9A-Za-z%~!_-]+$/D', $text)) {
  http_response_code(400);
  exit;
}
setrawcookie('welt', $text, [
  'expires' => time() + 400 * 86400,
  'path' => '/weltkarte/',
  'secure' => ($_SERVER['HTTPS'] ?? '') === 'on',
  'samesite' => 'Lax',
]);
http_response_code(204);
