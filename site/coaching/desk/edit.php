<?php
// Writes and draws on an attached PDF or photo.
//   /coaching/desk/edit.php?t=7&file=…
// The file itself is never changed. "Send back" adds the edited version
// to the question as an answer and emails it. Photos come back as a PDF.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../lib.php';
require __DIR__ . '/../../admin/accounts.php';

run(function () {
    $config = config();
    $id = number($_GET, 't');
    if (isCoach($config) ? !isset($config['password']) : !mayOpen('desk')) go('desk/' . ($id ? "?t=$id" : ''));
    $t = ticket($id);
    $file = null;
    foreach ($t['entries'] ?? [] as $entry) foreach ($entry['files'] as $f) if ($f['key'] === ($_GET['file'] ?? null)) $file = $f;
    if (!$file || !in_array($file['ext'], ACCEPTED, true)) go('desk/' . ($t ? "?t=$id" : ''));
    header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    $tool = fn(string $do, string $name, string $icon) => '<button class="tool" type="button" data-do="' . $do . '" aria-label="' . $name . '" title="' . $name . '">' . $icon . '</button>';
    $svg = fn(string $path) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' . $path . '"/></svg>';
    $undo = $tool('undo', 'Undo', $svg('M8.500 5L4.500 9l4 4M5 9h9a5 5 0 0 1 0 10h-3')) . $tool('redo', 'Redo', $svg('M15.500 5l4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3'));
    ?>
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<title><?= e($file['name']) ?> | aaronlab</title>
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=12"></script>
<link rel="stylesheet" href="/assets/brand.css?v=10">
<link rel="stylesheet" href="/coaching/edit.css?v=1">
<script type="module" src="/coaching/edit.js?v=1"></script>
</head>
<body>
<main class="desk" id="desk" data-mail="<?= e($t['mail']) ?>" data-t="<?= $id ?>" data-seen="<?= count($t['entries']) ?>" data-key="<?= $file['key'] ?>" data-name="<?= e($file['name']) ?>" data-max="<?= min(limit('upload_max_filesize'), limit('post_max_size') - 200000) ?>">
<div class="top">
  <a class="tool" href="/coaching/desk/?t=<?= $id ?>" aria-label="Back to the desk"><?= $svg('M14.500 5l-7 7 7 7') ?></a>
  <h1><?= e($file['name']) ?></h1>
  <button class="button" type="button" id="send" disabled>Send back</button>
</div>
<div class="tools" role="toolbar" aria-label="Tools">
<?php
        echo $tool('move', 'Move the page', $svg('M12 3v18M3 12h18M9.500 5.500L12 3l2.500 2.500M9.500 18.500L12 21l2.500-2.500M5.500 9.500L3 12l2.500 2.500M18.500 9.500L21 12l-2.500 2.500')),
            $tool('pen', 'Pen', $svg('M4 20l1.200-4.500L16.500 4.200l3.300 3.300L8.500 18.800zM14 6.700l3.300 3.300')),
            $tool('marker', 'Marker', $svg('M4 20h7M8 15.500L16.500 5l3.500 3-8.500 10.500L7 19z')),
            $tool('text', 'Text', $svg('M5 7.500V5h14v2.500M12 5v14M9 19h6')),
            $tool('eraser', 'Eraser', $svg('M9 19h11M5 14.500L14 5.500l5.500 5.500-8 8H8.500zM9.500 10l5.500 5.500')),
            $tool('colour', 'Colour', '<span class="dot"></span>'), $undo,
            $tool('smaller', 'Zoom out', $svg('M5 12h14')), $tool('larger', 'Zoom in', $svg('M5 12h14M12 5v14')) ?>
</div>
<section class="stage-area window" id="area" aria-label="<?= e($file['name']) ?>"></section>
<div class="note" id="note"><p role="status">Opening the file …</p>
<form class="to" id="to" hidden><label for="mail">Email the file to</label><input id="mail" type="email" required maxlength="200" autocomplete="off"><button class="button">Send</button></form></div>
</main>
</body>
</html>
<?php });
