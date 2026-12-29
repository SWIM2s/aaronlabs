<?php
// The private writing space: a list of documents, and an editor with the finished pages next to it.
//   /write/#key=…     the private link that opens it on a device
//   /write/#ID        one document
// write.js does the work, pages.js lays out the pages, api.php loads and saves.
declare(strict_types=1);
require __DIR__ . '/store.php';

privateHeaders();
$in = signedIn();
// The menu shows this page only on devices that are signed in here
$header = "lab.signedIn('write'," . ($in ? 'true' : 'false') . ');lab.header()' . ($in ? ";fetch('/admin/visit.php',{method:'POST'}).catch(()=>{})" : '');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'sha256-" . base64_encode(hash('sha256', $header, true)) . "'; "
    . "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
$link = right($_COOKIE['write'] ?? null);
if ($link) remember($_COOKIE['write']);   // another 400 days
$size = array_sum(array_map('filesize', glob(__DIR__ . '/engine/*.bin')));
?>
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<title>Write | Aaron's lab</title>
<meta name="description" content="Aaron's private writing space.">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=12"></script>
<link rel="stylesheet" href="/assets/brand.css?v=10">
<link rel="stylesheet" href="write.css?v=1">
<script type="module" src="<?= $in ? 'write' : 'locked' ?>.js?v=2"></script>
</head>
<body>
<div id="home"<?= $in ? ' hidden' : '' ?>>
<header class="bar"></header><script><?= $header ?></script>
<?php if (!$in) { ?>
<main class="wrap start">
  <h1>This page is private</h1>
  <p class="quiet" id="say" role="status">Loading …</p>
  <noscript><p><a href="/signin/?to=/write/">Sign in</a></p></noscript>
</main>
<?php } else { ?>
<main class="wrap start">
  <h1>Your documents</h1>
  <div class="buttons"><button class="button" type="button" id="new">New document</button><button class="button soft" type="button" id="example">See an example</button></div>
  <p class="quiet" id="empty" role="status">Loading …</p>
  <ul class="documents" id="documents"></ul>
</main>
<footer><div class="wrap"><?php if ($link) { ?><button type="button" class="plain" id="share" data-link="https://<?= htmlspecialchars(preg_replace('/[^A-Za-z0-9.:-]/', '', $_SERVER['HTTP_HOST'])) ?>/write/#key=<?= htmlspecialchars($_COOKIE['write']) ?>">Open on another device</button><?php } ?><button type="button" class="plain" id="out">Sign out</button></div></footer>
<?php } ?>
</div>
<?php if ($in) { ?>
<main class="desk" id="desk" data-size="<?= $size ?>" hidden>
  <div class="top">
    <a class="tool" id="back" href="/write/" aria-label="All documents"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5l-7 7 7 7"/></svg></a>
    <div class="name"><h1 id="title"></h1><span class="quiet" id="state" role="status"></span></div>
    <div class="tabs" role="tablist" aria-label="Show"><button type="button" role="tab" id="tab-text" aria-controls="text" aria-selected="true">Write</button><button type="button" role="tab" id="tab-pages" aria-controls="pages" aria-selected="false" tabindex="-1">Pages</button></div>
    <button class="button" type="button" id="pdf">PDF</button>
    <div class="more"><button class="tool" type="button" id="more" aria-label="More" aria-expanded="false" aria-controls="menu-more"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg></button>
      <div class="sheet" id="menu-more" hidden><button type="button" id="copy">Make a copy</button><button type="button" id="delete">Delete</button></div></div>
  </div>
  <div class="tools" role="toolbar" aria-label="Insert">
    <button class="tool" type="button" data-add="heading" aria-label="Heading" title="Heading"><b class="letter">H</b></button>
    <button class="tool" type="button" data-add="bold" aria-label="Bold" title="Bold"><b class="letter">B</b></button>
    <button class="tool" type="button" data-add="italic" aria-label="Italic" title="Italic"><i class="letter">I</i></button>
    <button class="tool" type="button" data-add="list" aria-label="List" title="List"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 6.500H20M9.500 12H20M9.500 17.500H20"/><path d="M4.800 6.500h.01M4.800 12h.01M4.800 17.500h.01" stroke-width="3"/></svg></button>
    <button class="tool" type="button" data-add="numbers" aria-label="Numbered list" title="Numbered list"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 6.500H20M10.500 17.500H20M4 5.300l1.500-1v5M3.900 15.700c.3-1.500 2.900-1.500 2.800.2 0 1-1.600 2-2.800 3.300h3"/></svg></button>
    <button class="tool" type="button" data-add="formula" aria-label="Formula" title="Formula"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13.500l2.200-1 3 6L12 5h9M14 11l5.500 7M19.500 11L14 18"/></svg></button>
    <button class="tool" type="button" data-add="table" aria-label="Table" title="Table"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.500h16v13H4zM4 10h16M4 14.300h16M11 10v8.500"/></svg></button>
    <button class="tool" type="button" data-add="picture" aria-label="Picture" title="Picture"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4.500 16.500L9.500 11l4 4.300 2.300-2.300 4 4"/><circle cx="15.500" cy="9" r="1.300"/></svg></button>
    <input type="file" id="file" accept="image/*" hidden>
  </div>
  <section class="text" id="text" aria-label="Text"></section>
  <section class="pages" id="pages" aria-label="Finished pages" tabindex="0"><p class="quiet" id="progress" role="status"></p></section>
  <div class="note" id="note" role="alert" hidden></div>
</main>
<?php } ?>
</body>
</html>
