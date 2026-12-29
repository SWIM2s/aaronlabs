<?php
// Hands out the pages that are plain files, so that opening one can be noted (visits.php) and a page can be closed (accounts.php).
// .htaccess sends two kinds of requests here, with the address in "p": the pages themselves, and every file of a closed page.
// Without this script or .htaccess, the web server hands out the files itself, as before.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/accounts.php';

(function () {
    $types = ['html' => 'text/html; charset=utf-8', 'css' => 'text/css; charset=utf-8', 'js' => 'text/javascript; charset=utf-8', 'json' => 'application/json', 'txt' => 'text/plain; charset=utf-8',
        'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'webp' => 'image/webp', 'woff2' => 'font/woff2'];
    $missing = function () { http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo "This page does not exist.\n"; };

    $asked = is_string($_GET['p'] ?? null) ? $_GET['p'] : '-';
    $page = explode('/', $asked)[0];
    $name = $asked === '' || substr($asked, -1) === '/' ? $asked . 'index.html' : $asked;
    $type = $types[pathinfo($name, PATHINFO_EXTENSION)] ?? null;
    $file = dirname(__DIR__) . "/$name";
    // Only real files of the website: no hidden ones, no way up, and outside the pages that can be closed only the pages themselves
    if (!$type || !preg_match('~^(?:[A-Za-z0-9_-][A-Za-z0-9._-]*/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$~D', $name) || !is_file($file)
        || (!isset(PAGES[$page]) && basename($name) !== 'index.html')) { $missing(); return; }

    $library = function () { require_once __DIR__ . '/../coaching/lib.php'; require_once __DIR__ . '/visits.php'; };
    $closed = isset(PAGES[$page]) && isClosed($page);
    if ($closed) {
        header('X-Robots-Tag: noindex, nofollow');
        try { $library(); $may = mayOpen($page); } catch (Throwable $error) { error_log('page: ' . $error); $may = false; }
        if (!$may) {
            header('Cache-Control: private, no-store');
            if ($type === $types['html']) header('Location: /signin/?to=' . rawurlencode("/$page/"), true, 302);
            else http_response_code(403);
            return;
        }
    }

    $mark = '"' . dechex(filemtime($file)) . '-' . dechex(filesize($file)) . '"';
    header('Cache-Control: ' . ($closed ? 'private, ' : '') . 'no-cache');
    header("ETag: $mark");
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', filemtime($file)) . ' GMT');
    // Behind compression the mark can come back as W/"…-gzip"
    if (strpos(str_replace('-gzip"', '"', $_SERVER['HTTP_IF_NONE_MATCH'] ?? ''), $mark) !== false) http_response_code(304);
    else {
        header("Content-Type: $type");
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'HEAD') readfile($file);
    }
    // Atelier Hiestand has a privacy page of its own, which says what is saved there. Visits are not part of it
    if ($type !== $types['html'] || $page === 'hiestand') return;
    // The visitor has the page already. Whatever happens from here on does not matter to them
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    try { $library(); visited('/' . preg_replace('/index\.html$/', '', $name)); } catch (Throwable $error) { error_log('page: ' . $error); }
})();
