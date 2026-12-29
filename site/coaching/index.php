<?php
// The form at /coaching/, open to everyone, with the visitor's own questions and answers below it.
//   /coaching/              the form
//   /coaching/#key=…        the student's private link: shows the same questions on every device
//   /coaching/?t=7&file=…   a file, for the desk and for whoever sent the question
declare(strict_types=1);
const LANGUAGE = 'de';
require __DIR__ . '/lib.php';
require __DIR__ . '/../admin/accounts.php';
require __DIR__ . '/../admin/visits.php';

function ask(array $config, string $owner): void
{
    // People never see this box, so only programs fill it in
    if ($owner !== 'main' && typed('extra') !== '') throw new Problem('Das hat nicht geklappt. Bitte lade die Seite neu und versuch es noch einmal.');
    $title = line('title', 120, 'Bitte gib ein Thema an.');
    $due = line('due', 10, 'Bis wann brauchst du es?');
    $date = DateTime::createFromFormat('!Y-m-d', $due);
    if (!$date || $date->format('Y-m-d') !== $due) throw new Problem('Bitte gib ein richtiges Datum an.');
    if (daysLeft($due) < 0) throw new Problem('Das Datum liegt schon in der Vergangenheit.');
    if (daysLeft($due) > 750) throw new Problem('Das Datum liegt zu weit in der Zukunft.');
    $mail = email('mail', 'Bitte gib deine E-Mail-Adresse an, damit ich dir antworten kann.');
    guard($owner);
    $entry = entry('student', 'Schreib bitte deine Frage dazu oder wähle eine Datei aus.');
    if ($owner === '') {
        $key = bin2hex(random_bytes(24));
        remember('abitur-me', $key);
        $owner = hash('sha256', $key);
    }
    try {
        $t = create(['owner' => $owner, 'title' => $title, 'mail' => $mail, 'due' => $due, 'status' => 'new', 'unread' => false, 'entries' => [$entry]]);
    } catch (Throwable $error) { discard($entry['files']); throw $error; }
    tell($config, $t);
    go('?sent');
}

function more(array $config, string $owner): void
{
    $id = number($_POST, 't');
    $t = ticket($id);
    if ($owner === '' || !$t || $t['owner'] !== $owner) throw new Problem('Diese Frage gibt es nicht mehr.');
    guard($owner);
    $t = append($id, entry('student', 'Schreib bitte deine Frage dazu oder wähle eine Datei aus.'), function ($t) { $t['status'] = 'new'; return $t; });
    tell($config, $t);
    go('?sent');
}

/** A short email with a link that opens the question on the desk. */
function tell(array $config, array $t): void
{
    if ($config['mail'] === '') return;
    $entry = end($t['entries']);
    $known = $t['owner'] === 'main';
    $due = day($t['due'], 'en');
    $body = "{$t['title']}\nDue $due\n\n" . ($entry['text'] === '' ? '' : "{$entry['text']}\n\n")
        . "See it and answer:\nhttps://{$config['host']}/coaching/desk/?t={$t['id']}\n\n"
        . ($known ? '' : "This was not sent through your private link, so it may be from someone else. Files are only on your desk.\n");
    send($config, $config['mail'], (count($t['entries']) === 1 ? 'New question: ' : 'More on: ') . "{$t['title']}, due $due", $body, $known ? $entry['files'] : []);
}

run(function () {
    moveIn('');
    $config = config();
    $owner = owner($config);
    $problem = null;
    $do = typed('do');

    if (isset($_GET['file'])) {
        $t = ticket(number($_GET, 't'));
        if ($t && is_string($_GET['file']) && (isCoach($config) || mayOpen('desk') || ($owner !== '' && $t['owner'] === $owner))) download($t, $_GET['file']);
        http_response_code(404);
        page('Nicht gefunden', function () { ?><section class="top"><h1>Diese Datei gibt es hier nicht</h1><p class="quiet"><a href="/coaching/">Zum Formular</a></p></section><?php });
        return;
    }

    // Aaron can close the form in the admin panel. Whoever has the private link or already asked something still gets in
    $known = $owner === 'main' || ($owner !== '' && in_array($owner, array_column(tickets(), 'owner'), true));
    $shut = !$known && !mayOpen('coaching');
    $toSignIn = function () { header('Location: /signin/?to=/coaching/', true, 303); };
    if ($shut && !in_array($do, ['', 'open'], true)) { $toSignIn(); return; }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        try {
            checkSize();
            if ($do === 'open') {
                if (openLink($config)) go('');
                throw new Problem('Dieser Link gilt nicht mehr. Lass dir bitte einen neuen schicken.');
            }
            if ($do === 'ask') ask($config, $owner);
            if ($do === 'more') more($config, $owner);
        } catch (Problem $p) { $problem = explain($p); }
    }
    if ($shut) {
        // Not straight to /signin/: a private link has its key after the #, and coaching.js on this page sends it here
        page('Frag Aaron', function () { ?><section class="top"><h1>Diese Seite ist nur für eingeladene Personen</h1><p class="quiet">Melde dich mit deinem Namen und deinem Passwort an.</p><div class="buttons"><a class="button" href="/signin/?to=/coaching/">Anmelden</a></div></section><?php });
        return;
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') visited('/coaching/');

    $mine = $owner === '' ? [] : array_reverse(array_filter(tickets(), fn($t) => $t['owner'] === $owner));
    usort($mine, fn($a, $b) => [$b['unread'], $b['id']] <=> [$a['unread'], $a['id']]);
    $sent = !$problem && isset($_GET['sent']);

    page('Frag Aaron', function () use ($config, $owner, $mine, $problem, $do, $sent) {
        $asking = $do === 'ask'; ?>
<section class="ask"><div><h1>Womit kann ich dir helfen?</h1>
<p class="quiet">Schreib mir, was ansteht und bis wann du es brauchst. Meine Antwort kommt per E-Mail und steht auch hier auf dieser Seite.</p>
<?php foreach ($mine as $t) if ($t['unread']) { ?><p class="answered"><a href="#q<?= $t['id'] ?>">Neue Antwort: <?= e($t['title']) ?></a></p><?php }
 ?><p class="coach" lang="en">Are you Aaron?<br><a class="button line" href="/coaching/desk/">Open your desk</a></p></div>
<form method="post" action="/coaching/" enctype="multipart/form-data" data-draft="ask" data-busy="Wird geschickt …">
<?php   if ($sent) notice('Ist angekommen. Meine Antwort bekommst du per E-Mail.', 'status');
        if ($do !== 'more') notice($problem);
        if (revoked($config)) notice('Dein privater Link gilt nicht mehr. Lass dir bitte einen neuen schicken.'); ?>
<div class="field"><label for="title">Thema</label><input id="title" name="title" value="<?= e(typed('title', $asking)) ?>" placeholder="Zum Beispiel: Kurvendiskussion" required maxlength="120" autocomplete="off"></div>
<div class="field"><label for="due">Bis wann?</label><input id="due" name="due" type="date" value="<?= e(typed('due', $asking)) ?>" required min="<?= date('Y-m-d') ?>" max="<?= date('Y-m-d', strtotime('+2 years')) ?>"></div>
<div class="field"><label for="mail">Deine E-Mail</label><input id="mail" name="mail" type="email" value="<?= e(typed('mail', $asking) ?: ($mine[0]['mail'] ?? '')) ?>" required maxlength="200" autocomplete="email"></div>
<div class="field"><label for="text">Deine Frage</label><textarea id="text" name="text" rows="5" maxlength="10000"><?= e(typed('text', $asking)) ?></textarea></div>
<?php filePicker('files') ?>
<div class="trap" aria-hidden="true"><label for="extra">Bitte leer lassen</label><input id="extra" name="extra" tabindex="-1" autocomplete="off"></div>
<button class="button" name="do" value="ask">Abschicken</button></form></section>
<?php   if ($mine) { ?>
<section class="list" id="fragen"><h2>Deine Fragen</h2><?php if ($do === 'more') notice($problem);
            foreach ($mine as $t) {
                $again = $do === 'more' && number($_POST, 't') === $t['id']; ?>
<details class="item" id="q<?= $t['id'] ?>"<?= $t['unread'] || $again ? ' open' : '' ?>><summary><span class="what"><b><?= e($t['title']) ?></b><small>bis <?= day($t['due']) ?></small></span><span class="when"><?= $t['status'] !== 'answered' ? 'Abgeschickt' : (in_array('coach', array_column($t['entries'], 'by'), true) ? '<b class="yes">Beantwortet</b>' : 'Erledigt') ?></span></summary>
<div class="inside"><?php talk($t) ?>
<form method="post" action="/coaching/" enctype="multipart/form-data" data-draft="more-<?= $t['id'] ?>" data-busy="Wird geschickt …"><?php seen($t) ?>
<div class="field"><label for="more-<?= $t['id'] ?>">Noch eine Frage dazu?</label><textarea id="more-<?= $t['id'] ?>" name="text" rows="3" maxlength="10000"><?= e(typed('text', $again)) ?></textarea></div>
<?php filePicker('files-' . $t['id']) ?><button class="button line" name="do" value="more">Abschicken</button></form></div></details>
<?php       } ?></section>
<?php   }
    });

    // An answer counts as read once its page was shown
    foreach ($mine as $t) if ($t['unread']) {
        $read = count($t['entries']);
        change($t['id'], function ($t) use ($read) { if (count($t['entries']) === $read) $t['unread'] = false; return $t; });
    }
});
