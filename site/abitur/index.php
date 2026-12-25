<?php
// The coaching desk at /abitur/. A student asks with a topic, a deadline and files; the coach gets an
// email and answers in four fixed parts. What each address does is listed at the bottom of this file.
declare(strict_types=1);
require __DIR__ . '/lib.php';

const SUBJECTS = ['wirtschaft' => ['Wirtschaft', 'Business'], 'mathe' => ['Mathe', 'Maths'], 'englisch' => ['Englisch', 'English'], 'deutsch' => ['Deutsch', 'German'], 'anderes' => ['Anderes Fach', 'Other subject']];
const KINDS = ['explain' => ['Erklär mir ein Thema', 'Explain a topic'], 'stuck' => ['Ich hänge bei einer Aufgabe', 'Stuck on a task'], 'check' => ['Schau über meine Lösung', 'Check my work'], 'exam' => ['Hilf mir beim Lernen für eine Klausur', 'Prepare for an exam']];
// The four parts of an answer: German heading, English heading, hint for the coach
const PARTS = [
    'short' => ['Kurz gesagt', 'In short', 'The answer in one or two sentences, or your question back.'],
    'steps' => ['Schritt für Schritt', 'Step by step', 'How to get there.'],
    'exam' => ['Darauf kommt es in der Klausur an', 'What counts in the exam', 'What earns points, and the usual mistakes.'],
    'next' => ['Dein nächster Schritt', 'The next step', 'One small task to try alone.'],
];

function e($s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function pick(array $pair): string { return tr($pair[0], $pair[1]); }
function subject(array $t): string { return $t['subject'] === 'anderes' ? ($t['other'] ?: pick(SUBJECTS['anderes'])) : pick(SUBJECTS[$t['subject']]); }
function go(string $to): void { header('Location: /abitur/' . $to, true, 303); exit; }
function address(array $config, int $id): string { return ($config['host'] === '' ? '' : 'https://' . $config['host']) . "/abitur/?t=$id"; }

/** Text from people, with web addresses turned into links. */
function prose(string $s): string
{
    return '<p class="prose">' . (preg_replace('~https?://[^\s<]+?(?=(?:[.,;:!?)]|&quot;|&\#039;|&gt;)*(?:\s|$))~u', '<a href="$0" target="_blank" rel="noopener noreferrer">$0</a>', e($s)) ?? e($s)) . '</p>';
}

function status(array $t): string
{
    return ['new' => tr('Abgeschickt', 'New'), 'seen' => tr('Aaron ist dran', 'Open'), 'answered' => tr('Beantwortet', 'Answered'), 'done' => tr('Erledigt', 'Done')][$t['status']];
}

// ---------- Page parts ----------

function page(string $title, callable $body, bool $menu = true): void
{
    $lang = tr('de', 'en');
    ?>
<!DOCTYPE html>
<html lang="<?= $lang ?>" data-theme="dark">
<head>
<meta charset="utf-8">
<title><?= e($title) ?> | aaronlab</title>
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=4"></script>
<link rel="stylesheet" href="/assets/brand.css?v=6">
<link rel="stylesheet" href="abitur.css?v=1">
</head>
<body>
<header class="bar"></header>
<script src="abitur.js?v=1"></script>
<main class="wrap"><?php $body() ?></main>
<footer><div class="wrap"><span>aaronlab.de</span><?php if ($GLOBALS['role'] && $GLOBALS['config']) { ?>
<form method="post" class="plain"><?php if ($GLOBALS['role'] === 'coach') { ?><a href="?settings">Settings</a><?php } ?><button name="do" value="out"><?= tr('Abmelden', 'Sign out') ?></button></form><?php } ?></div></footer>
</body>
</html>
<?php
}

function notice(?string $problem): void
{
    if ($problem) echo '<p class="notice" role="alert">', e($problem), '</p>';
}

function area(string $name, string $label, string $hint = '', bool $required = false, int $rows = 4): void
{ ?>
<div class="field"><label for="<?= $name ?>"><?= e($label) ?></label><?php if ($hint) { ?><small id="<?= $name ?>-hint"><?= e($hint) ?></small><?php } ?>
<textarea id="<?= $name ?>" name="<?= $name ?>" rows="<?= $rows ?>" maxlength="10000"<?= $hint ? " aria-describedby=\"$name-hint\"" : '' ?><?= $required ? ' required' : '' ?>><?= e(is_string($_POST[$name] ?? null) ? $_POST[$name] : '') ?></textarea></div>
<?php }

function field(string $name, string $label, string $more = '', string $hint = '', string $value = ''): void
{ ?>
<div class="field"><label for="<?= $name ?>"><?= e($label) ?></label><?php if ($hint) { ?><small id="<?= $name ?>-hint"><?= e($hint) ?></small><?php } ?>
<input id="<?= $name ?>" name="<?= $name ?>" value="<?= e(is_string($_POST[$name] ?? null) ? $_POST[$name] : $value) ?>"<?= $hint ? " aria-describedby=\"$name-hint\"" : '' ?> <?= $more ?>></div>
<?php }

function choice(string $name, string $label, array $options): void
{ ?>
<fieldset class="field"><legend><?= e($label) ?></legend><div class="chips"><?php foreach ($options as $key => $pair) { ?>
<label><input type="radio" name="<?= $name ?>" value="<?= $key ?>" required<?= ($_POST[$name] ?? '') === $key ? ' checked' : '' ?>><span><?= e(pick($pair)) ?></span></label><?php } ?></div></fieldset>
<?php }

function seen(array $t): void { echo '<input type="hidden" name="seen" value="', count($t['entries']), '">'; }

function filePicker(): void
{
    $one = min(limit('upload_max_filesize'), limit('post_max_size')); ?>
<div class="field"><label for="files"><?= tr('Dateien', 'Files') ?></label>
<small id="files-hint"><?= tr('Fotos, PDF, Word, Excel oder PowerPoint. Bis zu ' . MAX_FILES . ' Dateien.', 'Photos, PDF, Word, Excel or PowerPoint. Up to ' . MAX_FILES . ' files.') ?></small>
<div class="drop"><input type="file" id="files" name="files[]" multiple aria-describedby="files-hint" accept=".<?= implode(',.', array_keys(TYPES)) ?>"
 data-max="<?= MAX_FILES ?>" data-one="<?= $one ?>" data-all="<?= limit('post_max_size') - 200000 ?>"><span aria-hidden="true"><?= tr('Datei auswählen oder hierher ziehen', 'Choose a file or drop it here') ?></span></div>
<ul class="picked" aria-live="polite"></ul></div>
<?php }

function rows(array $list, callable $note): void
{ ?>
<ul class="rows"><?php foreach ($list as $t) { ?>
<li><a href="?t=<?= $t['id'] ?>"><span class="what"><b><?= e($t['title']) ?></b><small><?= e(subject($t)) ?></small></span><span class="when"><?= $note($t) ?></span></a></li><?php } ?></ul>
<?php }

function due(array $t): string
{
    return '<b>' . left($t['due']) . '</b><small>' . day($t['due']) . '</small>';
}

// ---------- Pages ----------

function signInPage(?string $problem): void
{
    page('Lernhilfe', function () use ($problem) { ?>
<section class="ask"><div><h1>Lernhilfe</h1><p class="quiet">Hier kommst du mit deinem Code rein.</p></div>
<form method="post"><?php notice($problem) ?>
<div class="field"><label for="code">Dein Code</label><input id="code" name="code" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required></div>
<button class="button" name="do" value="in">Öffnen</button></form></section>
<?php });
}

function studentPage(array $config, ?string $problem): void
{
    $all = tickets();
    page('Lernhilfe', function () use ($config, $problem, $all) {
        $unread = array_filter($all, fn($t) => $t['unread']); ?>
<section class="ask"><div><h1>Womit kann ich dir helfen?</h1>
<p class="quiet">Schreib mir, was ansteht und bis wann du es brauchst. Meine Antwort findest du dann hier.</p>
<?php foreach ($unread as $t) { ?><p class="answered"><a href="?t=<?= $t['id'] ?>">Neue Antwort: <?= e($t['title']) ?></a></p><?php } ?>
<p class="quiet small">Nur du und ich können das hier lesen.</p></div>
<form method="post" enctype="multipart/form-data" data-draft="ask" data-busy="Wird geschickt …">
<?php notice($problem);
        choice('subject', 'Fach', SUBJECTS);
        echo '<div class="other">'; field('other', 'Welches Fach?', 'maxlength="60"'); echo '</div>';
        field('title', 'Thema', 'required maxlength="120" autocomplete="off"', 'Zum Beispiel: Deckungsbeitrag berechnen');
        choice('kind', 'Was brauchst du?', KINDS);
        field('due', 'Bis wann?', 'type="date" required min="' . date('Y-m-d') . '" max="' . date('Y-m-d', strtotime('+2 years')) . '"');
        area('question', 'Deine Frage', 'Was genau ist unklar oder was sollst du machen?', true, 5);
        area('tried', 'Was hast du schon versucht?', 'Freiwillig. So sehe ich, wo es hakt.', false, 3);
        filePicker();
        field('mail', 'Deine E-Mail-Adresse', 'type="email" maxlength="200" autocomplete="email"', 'Freiwillig. Dann schicke ich dir meine Antwort auch per E-Mail.', $config['student_mail'] ?? ''); ?>
<button class="button" name="do" value="ask">Abschicken</button></form></section>
<?php if ($all) {
            $rank = ['answered' => 0, 'new' => 1, 'seen' => 1, 'done' => 2];
            usort($all, fn($a, $b) => [$rank[$a['status']], $a['status'] === 'done' ? -$a['id'] : 0, $a['due']] <=> [$rank[$b['status']], $b['status'] === 'done' ? -$b['id'] : 0, $b['due']]); ?>
<section class="list"><h2>Deine Fragen</h2><?php rows($all, fn($t) => '<b>' . status($t) . '</b><small>bis ' . day($t['due']) . '</small>') ?></section>
<?php }
    });
}

function coachPage(): void
{
    $all = tickets();
    $mine = array_filter($all, fn($t) => in_array($t['status'], ['new', 'seen'], true));
    $theirs = array_filter($all, fn($t) => $t['status'] === 'answered');
    $done = array_reverse(array_filter($all, fn($t) => $t['status'] === 'done'));
    $n = count($mine);
    page('Coaching desk', function () use ($mine, $theirs, $done, $n) { ?>
<section class="desk"><h1><?= $n === 0 ? 'Nothing to answer' : ($n === 1 ? 'One question to answer' : num($n) . ' questions to answer') ?></h1>
<?php if ($mine) rows($mine, 'due'); else echo '<p class="quiet">New questions show up here and in your email.</p>'; ?></section>
<?php if ($theirs) { ?><section class="list"><h2>Answered</h2><?php rows($theirs, fn($t) => $t['unread'] ? '<b>Not read yet</b>' : '<b>Read</b>') ?></section><?php }
        if ($done) { ?><section class="list"><details><summary><h2>Done</h2><span class="quiet"><?= num(count($done)) ?></span></summary><?php rows($done, fn($t) => '<small>' . day($t['due']) . '</small>') ?></details></section><?php }
    });
}

function ticketPage(array $t, ?string $problem): void
{
    page($t['title'], function () use ($t, $problem) {
        $coach = $GLOBALS['role'] === 'coach'; ?>
<section class="ticket"><a class="back" href="/abitur/"><?= tr('Alle Fragen', 'All questions') ?></a>
<h1><?= e($t['title']) ?></h1>
<p class="quiet"><?= e(subject($t)) ?>, <?= tr('bis', 'due') ?> <?= day($t['due']) ?><?= $t['status'] === 'done' ? '' : ' (' . left($t['due']) . ')' ?>. <?= status($t) ?>.</p>
<?php if (!$problem && isset($_GET['sent'])) { ?><p class="notice" role="status"><?= tr('Ist bei mir angekommen. Sobald ich geantwortet habe, steht es hier.', 'Your answer is on the page.') ?></p><?php } ?>
<div class="talk"><?php foreach ($t['entries'] as $i => $entry) {
            $byCoach = $entry['by'] === 'coach'; ?>
<article class="<?= $byCoach ? 'answer' : 'question' ?>"><p class="who"><b><?= $byCoach ? tr('Aaron', 'You') : tr('Du', 'Question') ?></b> <?= date('d.m.Y, H:i', $entry['at']) ?><?= tr(' Uhr', '') ?></p>
<?php if ($byCoach) {
                foreach (PARTS as $key => $part) if (($entry[$key] ?? '') !== '') echo '<h3>', e(pick($part)), '</h3>', prose($entry[$key]);
            } else {
                if ($i === 0) echo '<h3>', e(pick(KINDS[$t['kind']])), '</h3>';
                echo prose($entry['question']);
                if (($entry['tried'] ?? '') !== '') echo '<h3>', tr('Schon versucht', 'Already tried'), '</h3>', prose($entry['tried']);
            }
            if ($entry['files']) { ?><ul class="files"><?php foreach ($entry['files'] as $f) { ?>
<li><a href="?t=<?= $t['id'] ?>&amp;file=<?= $f['key'] ?>" target="_blank"><?= e($f['name']) ?></a> <small><?= size($f['size']) ?></small></li><?php } ?></ul><?php }
            if ($coach && !$entry['mailed']) echo '<p class="notice">', $byCoach ? 'This answer could not be emailed, but it can be read here.' : 'The email about this could not be sent.', '</p>'; ?>
</article><?php } ?></div></section>
<?php notice($problem);
        if ($coach) { ?>
<section class="reply"><h2><?= $t['status'] === 'answered' || $t['status'] === 'done' ? 'Add to your answer' : 'Your answer' ?></h2>
<form method="post" enctype="multipart/form-data" data-draft="answer-<?= $t['id'] ?>" data-busy="Sending …"><?php seen($t) ?><p class="quiet">Only the first part is needed. Parts you leave empty are not shown.</p>
<?php foreach (PARTS as $key => $part) area($key, $part[1], $part[2], $key === 'short', $key === 'steps' ? 8 : 3);
            filePicker(); ?>
<button class="button" name="do" value="answer">Send answer</button></form>
<form method="post" class="buttons"><?php seen($t); if ($t['status'] !== 'done') { ?><button class="button line" name="do" value="done"><?= $t['status'] === 'answered' ? 'Mark as done' : 'Close without an answer' ?></button><?php } ?>
<details class="delete"><summary class="button line">Delete</summary><p class="quiet">This removes the question, the answers and all files for good.</p><button class="button line" name="do" value="delete">Delete for good</button></details></form></section>
<?php } else { ?>
<section class="reply"><?php if ($t['status'] === 'answered') { ?><form method="post" class="buttons"><?php seen($t) ?><button class="button" name="do" value="done">Verstanden, erledigt</button></form><?php } ?>
<details<?= $problem ? ' open' : '' ?>><summary class="button <?= $t['status'] === 'answered' ? 'soft' : 'line' ?>"><?= $t['status'] === 'answered' || $t['status'] === 'done' ? 'Noch eine Frage dazu' : 'Etwas ergänzen' ?></summary>
<form method="post" enctype="multipart/form-data" data-draft="more-<?= $t['id'] ?>" data-busy="Wird geschickt …"><?php seen($t) ?>
<?php area('question', 'Was möchtest du noch wissen?', '', true); filePicker(); ?>
<button class="button" name="do" value="more">Abschicken</button></form></details></section>
<?php }
    });
}

function settingsPage(?array $config, ?string $problem): void
{
    page($config ? 'Settings' : 'Set up', function () use ($config, $problem) { ?>
<section class="ask"><div><h1><?= $config ? 'Settings' : 'Set up your desk' ?></h1>
<p class="quiet"><?= $config ? 'A changed code signs out every device that used the old one.' : 'This takes a minute and happens once. Everything you enter stays on your own server.' ?></p></div>
<div><?php if ($config && isset($_GET['test'])) { ?><p class="notice" role="status"><?= $_GET['test'] === 'ok' ? 'A test email is on its way to ' . e($config['coach_mail']) . '. If it isn’t there in a few minutes, look in the spam folder.' : 'Saved, but the server could not send the test email.' ?></p><?php } ?>
<form method="post" autocomplete="off"><?php notice($problem);
        if (!$config) echo '<input type="hidden" name="key" value="' . e(is_string($_POST['key'] ?? null) ? $_POST['key'] : '') . '">';
        field('coach_mail', 'Your email address', 'type="email" required maxlength="200" autocomplete="email"', 'New questions and their files go here.', $config['coach_mail'] ?? '');
        $keep = $config ? 'Leave this empty to keep the current one.' : ''; ?>
<div class="field"><label for="coach_code">Your password</label><small id="coach_code-hint"><?= $keep ?: 'At least 10 characters. A new one that you use nowhere else.' ?></small><input id="coach_code" name="coach_code" type="password" autocomplete="new-password" aria-describedby="coach_code-hint"<?= $config ? '' : ' required' ?>></div>
<?php field('student_code', 'Code for the student', ($config ? '' : 'required ') . 'maxlength="100" autocapitalize="off" spellcheck="false" autocomplete="off"', $keep ?: 'Copy it now and pass it on with the address aaronlab.de/abitur. It cannot be shown again.', $config ? '' : suggestedCode()); ?>
<button class="button" name="do" value="<?= $config ? 'settings' : 'setup' ?>"><?= $config ? 'Save and send a test email' : 'Set up and send a test email' ?></button></form></div></section>
<?php });
}

function suggestedCode(): string
{
    $letters = 'abcdefghjkmnpqrstuvwxyz23456789';
    $code = '';
    for ($i = 0; $i < 12; $i++) $code .= ($i && $i % 4 === 0 ? '-' : '') . $letters[random_int(0, strlen($letters) - 1)];
    return $code;
}

// ---------- What the buttons do ----------

function saveSettings(?array $config): void
{
    $new = $config ?? ['secret' => bin2hex(random_bytes(32)), 'student_mail' => '', 'host' => preg_replace('/[^A-Za-z0-9.:-]/', '', $_SERVER['HTTP_HOST'])];
    $new['coach_mail'] = email('coach_mail', 'Please enter your email address.');
    $codes = [];
    foreach (['coach' => [10, 'Your password needs at least 10 characters.'], 'student' => [12, 'The student’s code needs at least 12 characters.']] as $who => [$min, $short]) {
        $code = $_POST[$who . '_code'] ?? '';
        $code = is_string($code) ? trim($code) : '';
        if ($code === '' && $config) continue;
        if (mb_strlen($code) < $min) throw new Problem($short);
        if (strlen($code) > 72) throw new Problem('A code can have at most 72 characters.');
        $codes[$who] = $code;
    }
    // Both use the same box to sign in, so the codes have to differ
    foreach ($codes as $who => $code) {
        $other = $who === 'coach' ? 'student' : 'coach';
        if (isset($codes[$other]) ? $codes[$other] === $code : password_verify($code, $new[$other . '_code'])) throw new Problem('Your password and the student’s code have to be different.');
    }
    foreach ($codes as $who => $code) $new[$who . '_code'] = password_hash($code, PASSWORD_BCRYPT);
    locked(function () use ($config, $new) {
        if (!$config && config()) throw new Problem('This desk is already set up.');
        save('/config.json', $new);
    });
    signIn($new, 'coach');
    $ok = send($new, $new['coach_mail'], 'Your coaching desk works', "This is the test email from your coaching desk.\n\nNew questions will arrive like this one, with the files attached.\n\nYour desk: https://{$new['host']}/abitur/\n");
    go('?settings&test=' . ($ok ? 'ok' : 'failed'));
}

/** Emails the coach about the latest entry. Dates and headings are in English. */
function tellCoach(array $config, array $t): void
{
    $entry = end($t['entries']);
    $first = count($t['entries']) === 1;
    $subject = $t['subject'] === 'anderes' ? ($t['other'] ?: 'Other subject') : SUBJECTS[$t['subject']][1];
    $size = array_sum(array_column($entry['files'], 'size'));
    $body = ($first ? "New question" : "Follow-up question") . "\n\n{$t['title']}\n$subject, due " . day($t['due'], false) . "\n" . KINDS[$t['kind']][1]
        . "\n\nQUESTION\n{$entry['question']}\n" . (($entry['tried'] ?? '') !== '' ? "\nALREADY TRIED\n{$entry['tried']}\n" : '')
        . ($entry['files'] ? "\nFILES\n" . implode("\n", array_column($entry['files'], 'name')) . ($size > MAIL_ATTACH ? "\n(Too large to attach. They are on your desk.)" : '') . "\n" : '')
        . "\nAnswer here: " . address($config, $t['id']) . "\n";
    $ok = send($config, $config['coach_mail'], "[Lernhilfe {$t['id']}] $subject: {$t['title']}, due " . day($t['due'], false), $body, $entry['files']);
    markMailed($t, $ok);
}

function tellStudent(array $config, array $t): void
{
    $to = $config['student_mail'] ?? '';
    if ($to === '') return;
    $entry = end($t['entries']);
    $body = "Hallo,\n\nhier ist meine Antwort zu „{$t['title']}“.\n";
    foreach (PARTS as $key => $part) if ($entry[$key] !== '') $body .= "\n" . mb_strtoupper($part[0]) . "\n{$entry[$key]}\n";
    if ($entry['files']) $body .= "\nDATEIEN\n" . implode("\n", array_column($entry['files'], 'name')) . "\n";
    $body .= "\nNoch eine Frage dazu? Hier geht es weiter: " . address($config, $t['id']) . "\n\nAaron\n";
    markMailed($t, send($config, $to, "Antwort: {$t['title']}", $body, $entry['files']));
}

function markMailed(array $t, bool $ok): void
{
    if ($ok) return;
    $last = count($t['entries']) - 1;
    change($t['id'], function ($t) use ($last) { $t['entries'][$last]['mailed'] = false; return $t; });
}

function ask(array $config): void
{
    $subject = $_POST['subject'] ?? '';
    $kind = $_POST['kind'] ?? '';
    if (!is_string($subject) || !isset(SUBJECTS[$subject])) throw new Problem('Bitte wähle ein Fach.');
    if (!is_string($kind) || !isset(KINDS[$kind])) throw new Problem('Bitte wähle, was du brauchst.');
    $due = line('due', 10, 'Bis wann brauchst du es?');
    $date = DateTime::createFromFormat('!Y-m-d', $due);
    if (!$date || $date->format('Y-m-d') !== $due) throw new Problem('Bitte gib ein richtiges Datum an.');
    if (daysLeft($due) < 0) throw new Problem('Das Datum liegt schon in der Vergangenheit.');
    if (daysLeft($due) > 750) throw new Problem('Das Datum liegt zu weit in der Zukunft.');
    $t = ['subject' => $subject, 'other' => $subject === 'anderes' ? line('other', 60, 'Bitte schreib dazu, welches Fach es ist.') : '',
        'title' => line('title', 120, 'Bitte gib ein Thema an.'), 'kind' => $kind, 'due' => $due, 'status' => 'new', 'unread' => false];
    $entry = ['by' => 'student', 'at' => time(), 'question' => text('question', 10000, 'Bitte schreib deine Frage dazu.'), 'tried' => text('tried', 10000), 'mailed' => true];
    $mail = email('mail');
    $entry['files'] = uploads();
    $t['entries'] = [$entry];
    try { $t = create($t); } catch (Throwable $error) { discard($entry['files']); throw $error; }
    if ($mail !== ($config['student_mail'] ?? '')) {
        $config = locked(function () use ($mail) { $c = config(); $c['student_mail'] = $mail; save('/config.json', $c); return $c; });
    }
    tellCoach($config, $t);
    go("?t={$t['id']}&sent");
}

/** Adds an entry to a ticket. Its files do not stay behind if the ticket is gone. */
function append(int $id, array $entry, callable $edit): array
{
    try {
        return change($id, function ($t) use ($entry, $edit) { $t = $edit($t); $t['entries'][] = $entry; return $t; });
    } catch (Throwable $error) { discard($entry['files']); throw $error; }
}

function more(array $config, int $id): void
{
    $entry = ['by' => 'student', 'at' => time(), 'question' => text('question', 10000, 'Bitte schreib deine Frage dazu.'), 'mailed' => true, 'files' => uploads()];
    $t = append($id, $entry, function ($t) { $t['status'] = 'new'; $t['unread'] = $t['unread'] && outdated($t); return $t; });
    tellCoach($config, $t);
    go("?t=$id&sent");
}

function answer(array $config, int $id): void
{
    $entry = ['by' => 'coach', 'at' => time(), 'mailed' => true];
    foreach (PARTS as $key => $_) $entry[$key] = text($key, 10000, $key === 'short' ? 'Please fill in the first part.' : null);
    $entry['files'] = uploads();
    // A question that arrived while this answer was written still needs its own answer
    $t = append($id, $entry, function ($t) { $t['status'] = outdated($t) ? 'new' : 'answered'; $t['unread'] = true; return $t; });
    tellStudent($config, $t);
    go("?t=$id&sent");
}

// ---------- Requests ----------
//   /abitur/                sign in, then the form (student) or the list (coach)
//   /abitur/?t=7            one question with its answers
//   /abitur/?t=7&file=…     a file from that question
//   /abitur/?settings       address and codes (coach)
//   /abitur/#setup=…        first set-up, with the one-time key

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");

$role = null;
try {
    $config = config();
    $role = role($config);
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $do = is_string($_POST['do'] ?? null) ? $_POST['do'] : '';
    $id = is_string($_GET['t'] ?? null) && ctype_digit($_GET['t']) ? (int) $_GET['t'] : 0;
    $problem = null;

    // Forms only count when they come from this website
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($post && $origin !== null && preg_replace('~^https?://~', '', $origin) !== $_SERVER['HTTP_HOST']) {
        http_response_code(403);
        exit;
    }

    if (!$config) {
        if ($do === 'setup') {
            try {
                if (!hash_equals(SETUP_HASH, hash('sha256', is_string($_POST['key'] ?? null) ? $_POST['key'] : ''))) throw new Problem('This page needs the set-up link that Claude gave you.');
                $role = 'coach';
                saveSettings(null);
            } catch (Problem $p) { $problem = $p->getMessage(); }
        }
        $role = 'coach';
        settingsPage(null, $problem);
        exit;
    }

    if (!$role) {
        if ($do === 'in') {
            try {
                signIn($config, checkCode($config, trim(is_string($_POST['code'] ?? null) ? $_POST['code'] : '')));
                go($id ? "?t=$id" : '');
            } catch (Problem $p) { $problem = $p->getMessage(); }
        }
        signInPage($problem);
        exit;
    }

    if ($post) {
        $coach = $role === 'coach';
        try {
            // PHP drops the whole form when a request is larger than the server allows
            if (!$_POST && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) throw new Problem(tr('Die Dateien sind zusammen zu groß. Schick sie bitte in zwei Teilen.', 'The files are too large together. Please send them in two parts.'));
            if ($do === 'out') { signOut(); go(''); }
            if ($do === 'done' && $id) { change($id, function ($t) { checkSeen($t); $t['status'] = 'done'; $t['unread'] = false; return $t; }); go(''); }
            if (!$coach && $do === 'ask') ask($config);
            if (!$coach && $do === 'more') more($config, $id);
            if ($coach && $do === 'answer') answer($config, $id);
            if ($coach && $do === 'delete') { remove($id); go(''); }
            if ($coach && $do === 'settings') saveSettings($config);
        } catch (Problem $p) {
            $problem = $p->getMessage();
            // Browsers never fill in files again by themselves
            if (array_filter((array) ($_FILES['files']['name'] ?? []))) $problem .= ' ' . tr('Wähle deine Dateien danach bitte noch einmal aus.', 'Please choose your files again as well.');
        }
    }

    if ($role === 'coach' && isset($_GET['settings'])) { settingsPage($config, $problem); exit; }

    if ($id) {
        $t = ticket($id);
        if ($t && is_string($_GET['file'] ?? null)) { download($t, $_GET['file']); $t = null; }
        if (!$t) {
            http_response_code(404);
            page(tr('Nicht gefunden', 'Not found'), function () { ?>
<section class="ticket"><a class="back" href="/abitur/"><?= tr('Alle Fragen', 'All questions') ?></a><h1><?= tr('Das gibt es nicht mehr', 'This no longer exists') ?></h1></section>
<?php });
            exit;
        }
        // Opening it tells the other side that it was seen
        if ($role === 'coach' && $t['status'] === 'new') $t = change($id, function ($t) { if ($t['status'] === 'new') $t['status'] = 'seen'; return $t; });
        if ($role === 'student' && $t['unread']) $t = change($id, function ($t) { $t['unread'] = false; return $t; });
        ticketPage($t, $problem);
        exit;
    }

    if ($role === 'coach') coachPage(); else studentPage($config, $problem);
} catch (Throwable $error) {
    error_log('abitur: ' . $error);
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Das hat gerade nicht geklappt. Bitte versuch es später noch einmal.\nSomething went wrong. Please try again later.\n";
    if ($error instanceof StoreProblem) echo $error->getMessage(), "\n";
}
