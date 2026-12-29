<?php
// The vault at vault.aaronlab.de: private documents, encrypted before they leave the device.
//   /#setup=…    the set-up link. It works only while there is no vault
// This page holds no private data. vault.js does the work, api.php keeps what it encrypted.
declare(strict_types=1);
require __DIR__ . '/store.php';

privateHeaders();
header("Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob:; font-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
$categories = ['Personal', 'Education', 'Work', 'Money', 'Home', 'Health', 'Travel', 'Other'];
?>
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<title>Vault | Aaron's lab</title>
<meta name="description" content="Aaron's private documents.">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=11"></script>
<link rel="stylesheet" href="/assets/brand.css?v=10">
<link rel="stylesheet" href="vault.css?v=1">
<script type="module" src="vault.js?v=1"></script>
</head>
<body>
<header class="bar"><div class="wrap">
  <a class="brand" href="https://aaronlab.de/" aria-label="aaronlab, home"><svg class="mark" viewBox="4 6 92 90" aria-hidden="true"><path d="M13 88L31 34C38 9 62 9 69 34L87 88"/><path class="lane" d="M37 88L46.5 53C48 47 52 47 53.5 53L63 88"/></svg>aaronlab</a>
  <button class="open" type="button" id="lock" hidden>Lock</button>
  <div class="switch" role="group" aria-label="Look of the page"><button type="button" data-set="light" aria-label="Light"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2M12 19.200v2M2.800 12h2M19.200 12h2M5.500 5.500l1.400 1.400M17.100 17.100l1.400 1.400M18.500 5.500l-1.400 1.400M6.900 17.100l-1.400 1.400"/></svg><span>Light</span></button><button type="button" data-set="dark" aria-label="Dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.200A8.300 8.300 0 0 1 9.800 4 8.300 8.300 0 1 0 20 14.200z"/></svg><span>Dark</span></button></div>
</div></header>

<main class="wrap">
  <noscript><p class="notice">This page needs JavaScript, because your device does the encryption.</p></noscript>
  <p class="quiet" id="wait" role="status">Loading …</p>
  <button type="button" class="button line" id="wait-backup" data-backup hidden>Open a backup file</button>

  <section class="ask" data-page="none" hidden>
    <div><h1>There is no vault yet</h1><p class="quiet">Open your set-up link to create it.</p></div>
    <div><p class="notice" role="alert" hidden></p><button type="button" class="button line" data-backup>Open a backup file</button></div>
  </section>

  <section class="ask" data-page="password" hidden>
    <div><h1 id="password-title">Create your vault</h1><p class="quiet" id="password-text">Choose a password that you use nowhere else. Your device encrypts everything with it, so nobody can reset it for you.</p></div>
    <form id="password-form">
      <input class="trap" name="username" value="vault" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
      <div class="field"><label for="new-password">New password</label><input id="new-password" type="password" autocomplete="new-password" minlength="14" maxlength="200" required aria-describedby="password-hint"><small id="password-hint">At least 14 characters. Four or five random words work well.</small></div>
      <div class="field"><label for="repeat">The same password again</label><input id="repeat" type="password" autocomplete="new-password" required></div>
      <p class="notice" role="alert" hidden></p>
      <button class="button">Continue</button>
    </form>
  </section>

  <section class="ask" data-page="recovery" hidden>
    <div><h1>Keep your recovery key</h1><p class="quiet">It opens the vault if you forget your password. If you lose both, your documents are gone for good. Print it or save it in your password manager, not in the vault itself.</p></div>
    <form id="recovery-form">
      <div class="field"><p class="label">Your recovery key</p><p class="key" id="key"></p><div class="row"><button class="button line" type="button" id="copy-key">Copy</button><button class="button line" type="button" id="print-key">Print</button></div></div>
      <div class="field"><label for="last">To check that you saved it, type its last 4 characters</label><input id="last" class="short" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="4" required></div>
      <p class="notice" role="alert" hidden></p>
      <button class="button" id="recovery-done">Create vault</button>
    </form>
  </section>

  <section class="ask" data-page="locked" hidden>
    <div><h1 id="locked-title">Your vault is locked</h1><p class="quiet" id="locked-text">It locks itself after 10 minutes without use, and whenever you close or reload the page.</p></div>
    <div><form id="open-form">
      <input class="trap" name="username" value="vault" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
      <div class="field" id="by-password"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" maxlength="200" required></div>
      <div class="field" id="by-recovery" hidden><label for="recovery">Recovery key</label><input id="recovery" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60"></div>
      <p class="notice" role="alert" hidden></p>
      <button class="button">Open</button>
    </form>
    <div class="row small"><button type="button" class="plain" id="other-way">Use the recovery key</button><button type="button" class="plain" data-backup>Open a backup file</button></div></div>
  </section>
  <input type="file" id="backup-file" hidden>

  <section data-page="documents" hidden>
    <div class="top"><h1 id="documents-title">Your documents</h1><button class="button" type="button" id="add">Add documents</button><input type="file" id="files" multiple hidden></div>
    <p class="notice" id="message" role="status" hidden></p>
    <div class="field search" id="search-field"><label for="search">Search</label><input id="search" type="search" autocomplete="off" spellcheck="false"></div>
    <p class="quiet" id="empty" role="status" hidden></p>
    <div id="list"></div>
    <div class="more" id="more"><p class="quiet" id="used"></p><div class="row"><form method="post" action="api.php?backup" id="backup-form"><input type="hidden" name="token" id="token"><button class="plain">Download a backup</button></form><button type="button" class="plain" id="change-password">Change password</button><button type="button" class="plain" id="change-recovery">New recovery key</button></div></div>
  </section>
</main>
<footer><div class="wrap"><span>aaronlab.de</span></div></footer>

<dialog id="details" aria-labelledby="details-title"><form method="dialog" id="details-form">
  <h2 id="details-title"></h2>
  <ul class="chosen" id="chosen"></ul>
  <div class="field" data-one><label for="name">Name</label><input id="name" autocomplete="off" maxlength="200"></div>
  <div class="field"><label for="category">Category</label><select id="category"><?php foreach ($categories as $c) echo "<option>$c</option>" ?></select></div>
  <div class="field" data-one><label for="until">Valid until, if it expires</label><input id="until" type="date"></div>
  <div class="field" data-one><label for="note">Note</label><textarea id="note" rows="2" maxlength="2000"></textarea></div>
  <p class="notice" role="alert" hidden></p>
  <p class="quiet" id="progress" role="status" hidden></p>
  <div class="row"><button class="button" id="save">Save</button><button class="button soft" type="button" id="cancel">Cancel</button><button class="plain" type="button" id="delete">Delete</button></div>
  <div class="row" id="sure" hidden><p>This deletes the document for good.</p><button class="button line" type="button" id="really">Delete for good</button></div>
</form></dialog>

<dialog id="confirm" aria-labelledby="confirm-title"><form id="confirm-form">
  <h2 id="confirm-title">New recovery key</h2>
  <p class="quiet">The old one stops working, and other devices are locked.</p>
  <input class="trap" name="username" value="vault" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
  <div class="field"><label for="current">Your current password</label><input id="current" type="password" autocomplete="current-password" maxlength="200" required></div>
  <p class="notice" role="alert" hidden></p>
  <div class="row"><button class="button">Continue</button><button class="button soft" type="button" id="confirm-cancel">Cancel</button></div>
</form></dialog>

<dialog id="viewer" aria-labelledby="viewer-title">
  <div class="viewer-top"><h2 id="viewer-title"></h2><button class="button line" type="button" id="edit">Edit</button><button class="button line" type="button" id="download">Download</button><button class="button line" type="button" id="close">Close</button></div>
  <div class="viewer-body" id="viewer-body" tabindex="0"></div>
</dialog>
</body>
</html>
