<?php
// Impressum and Datenschutz. This repository is public, so Aaron's address is not in it: he types it into the admin panel,
// and it is kept encrypted in the private folder of the coaching section, as "legal". Until then the pages do not exist.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

function legal(): array { return (load('/legal') ?? []) + ['name' => '', 'mail' => '', 'street' => '', 'city' => '']; }

/** The pages that can be shown: Datenschutz needs a name and an email address, Impressum also a postal address. */
function legalPages(): array
{
    $d = legal();
    if ($d['name'] === '' || $d['mail'] === '') return [];
    return $d['street'] === '' || $d['city'] === '' ? ['datenschutz'] : ['impressum', 'datenschutz'];
}

/** Saves what Aaron typed. An empty form takes both pages away again. */
function saveLegal(): void
{
    $d = [];
    foreach (['name', 'mail', 'street', 'city'] as $field) $d[$field] = mb_substr(trim(preg_replace('/\s+/u', ' ', typed($field)) ?? ''), 0, 120);
    if (implode('', $d) !== '') {
        if ($d['name'] === '') throw new Problem('Please enter your full name.');
        if (!filter_var($d['mail'], FILTER_VALIDATE_EMAIL)) throw new Problem('Please enter an email address that you read.');
        if (($d['street'] === '') !== ($d['city'] === '')) throw new Problem('The address needs both lines, or none.');
    }
    locked(fn() => save('/legal', $d));
}

/** Name and address, as both pages show them. */
function sender(array $d): void
{
    echo '<address>', implode('<br>', array_map('e', array_filter([$d['name'], $d['street'], $d['city']], 'strlen'))), '</address>',
        '<p><a href="mailto:', e($d['mail']), '">', e($d['mail']), '</a></p>';
}

function legalPage(string $page, string $title, callable $body): void
{
    run(function () use ($page, $title, $body) {
        if (!in_array($page, legalPages(), true)) { http_response_code(404); header_remove('Content-Security-Policy'); readfile(dirname(__DIR__) . '/404.html'); return; }
        $d = legal(); ?>
<!DOCTYPE html>
<html lang="de" data-theme="dark">
<head>
<meta charset="utf-8">
<title><?= $title ?> | aaronlab</title>
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=16"></script>
<link rel="stylesheet" href="/assets/brand.css?v=14">
<link rel="stylesheet" href="/impressum/legal.css?v=1">
</head>
<body>
<header class="bar"></header><script src="/impressum/legal.js?v=1"></script>
<main class="wrap"><h1><?= $title ?></h1>
<?php $body($d) ?></main>
<footer><div class="wrap"><span>aaronlab.de</span></div></footer>
</body>
</html>
<?php
    });
}
