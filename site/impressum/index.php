<?php
// The Impressum. brand.js asks with ?ready which of the two pages it may link to in the footer.
declare(strict_types=1);
const LANGUAGE = 'de';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/legal.php';

if (isset($_GET['ready'])) run(function () { header('Content-Type: text/plain; charset=utf-8'); echo implode(' ', legalPages()); });
else legalPage('impressum', 'Impressum', function (array $d) { ?>
<section><h2>Angaben gemäß § 5 DDG</h2><div><?php sender($d) ?></div></section>
<section><h2>Verantwortlich für den Inhalt</h2><div><p><?= e($d['name']) ?>, Anschrift wie oben</p></div></section>
<section><h2>Atelier Hiestand</h2><div><p>Die Seiten unter aaronlab.de/hiestand haben ein <a href="/hiestand/impressum.html">eigenes Impressum</a>.</p></div></section>
<?php });
