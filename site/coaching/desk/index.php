<?php
// The desk at /coaching/desk/, for Aaron after signing in at /signin/: every question with its files and answers, and the place to answer them.
//   /coaching/desk/?t=7           the desk with question 7 open
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../lib.php';
require __DIR__ . '/../../admin/accounts.php';
require __DIR__ . '/../../admin/visits.php';

/** Puts the answer on the student's page and emails it, with its files, to the address of the question. */
function answer(array $config): void
{
    $id = number($_POST, 't');
    $t = ticket($id);
    if (!$t) throw new Problem('This question no longer exists.');
    $mail = isset($_POST['mail']) ? email('mail') : $t['mail'];
    // A question that arrived while this answer was written still needs its own answer
    $t = append($id, entry('coach', 'Write an answer or choose a file.'), function ($t) use ($mail) { $t['status'] = outdated($t) ? 'new' : 'answered'; $t['unread'] = true; $t['mail'] = $mail; return $t; });
    go("desk/?t=$id&sent=" . ($mail === '' ? 'page' : (mailAnswer($config, $t) ? 'mail' : 'failed')));
}

/** The email is in German, because the student reads it. */
function mailAnswer(array $config, array $t): bool
{
    $entry = end($t['entries']);
    $files = $entry['files'];
    $attached = $files && array_sum(array_column($files, 'size')) <= MAIL_ATTACH;
    $body = "Hallo,\n\nhier ist meine Antwort zu „{$t['title']}“.\n\n" . ($entry['text'] === '' ? '' : "{$entry['text']}\n\n")
        . ($attached ? (count($files) === 1 ? "Die Datei hängt an dieser E-Mail.\n\n" : "Die Dateien hängen an dieser E-Mail.\n\n") : ($files ? "Die Dateien sind zu groß für eine E-Mail. Du findest sie auf der Seite.\n\n" : ''))
        . "Alle Fragen und Antworten, auch für Rückfragen:\nhttps://{$config['host']}/coaching/\n\nViele Grüße\nAaron\n\nBitte antworte nicht auf diese E-Mail, sondern schreib mir über die Seite.\n";
    return send($config, $t['mail'], "Antwort: {$t['title']}", $body, $files);
}

function item(array $t, bool $open, ?string $problem): void
{
    $answered = $t['status'] === 'answered';
    $again = $problem !== null && number($_POST, 't') === $t['id']; ?>
<details class="item" id="q<?= $t['id'] ?>"<?= $open || $again ? ' open' : '' ?>><summary><span class="what"><b><?= e($t['title']) ?></b><small>due <?= day($t['due']) ?></small></span><span class="when"><?= $answered ? '<b class="yes">Answered</b>' : '<b>' . left($t['due']) . '</b>' ?></span></summary>
<div class="inside"><?php if ($t['owner'] !== 'main') echo '<p class="quiet">Sent without your private link, so it may be from someone else.</p>';
    talk($t);
    if ($again) notice($problem) ?>
<form method="post" action="/coaching/desk/" enctype="multipart/form-data" data-draft="answer-<?= $t['id'] ?>" data-busy="Sending …"><?php seen($t) ?>
<div class="field"><label for="text-<?= $t['id'] ?>"><?= $answered ? 'Add to your answer' : 'Your answer' ?></label><textarea id="text-<?= $t['id'] ?>" name="text" rows="<?= $answered ? 3 : 7 ?>" maxlength="10000"<?= $answered ? '' : ' placeholder="In short: …&#10;&#10;Step by step: …&#10;&#10;Try this next: …"' ?>><?= e(typed('text', $again)) ?></textarea></div>
<?php filePicker('files-' . $t['id']) ?>
<div class="field"><label for="mail-<?= $t['id'] ?>">Email the answer to</label><input id="mail-<?= $t['id'] ?>" name="mail" type="email" value="<?= e($again ? typed('mail') : $t['mail']) ?>" maxlength="200" autocomplete="off"></div>
<button class="button" name="do" value="answer">Send answer</button></form>
<form method="post" action="/coaching/desk/" class="small"><?php seen($t); if (!$answered) { ?><button name="do" value="close">No answer needed</button><?php } if (isCoach(config())) { ?>
<details><summary>Delete</summary><p class="quiet">This removes the question, the answers and all files. Backups keep them for up to 14 more days.</p><button name="do" value="delete">Delete now</button></details><?php } ?></form></div></details>
<?php }

function boardPage(array $config, ?string $problem): void
{
    $all = tickets();
    $waiting = array_values(array_filter($all, fn($t) => $t['status'] !== 'answered'));
    $answered = array_filter($all, fn($t) => $t['status'] === 'answered');
    usort($answered, fn($a, $b) => end($b['entries'])['at'] <=> end($a['entries'])['at']);
    $n = count($waiting);
    // Someone else that Aaron lets in reads and answers questions. The settings stay his: whoever changes the email address could get his password
    $aaron = isCoach($config);
    if ($aaron) { define('OPEN', true); signIn($config); }   // another 400 days
    page('Coaching desk', function () use ($aaron, $config, $problem, $waiting, $answered, $n) {
        $wanted = number($_GET, 't');
        $shown = in_array($wanted, array_column(array_merge($waiting, $answered), 'id'), true) ? $wanted : ($waiting[0]['id'] ?? 0); ?>
<section class="top"><h1><?= $n === 0 ? 'No open questions' : ($n === 1 ? 'One open question' : num($n) . ' open questions') ?></h1>
<?php   $sent = $_GET['sent'] ?? '';
        if (!$problem && $sent === 'mail') notice('Sent. The email with your answer is on its way, and it is on the page too.', 'status');
        if (!$problem && $sent === 'page') notice('Your answer is on the page. There was no email address, so no email went out.', 'status');
        if (!$problem && $sent === 'failed') notice('Your answer is on the page, but the email could not be sent.');
        if ($problem && !number($_POST, 't')) notice($problem);
        $saved = backups();
        if ($saved && daysLeft(end($saved)) < -2) notice('The hourly timer seems to have stopped: the last backup is from ' . day(end($saved)) . '. Reminders are not sent either.');
        if (!$waiting) { ?><p class="quiet">New questions from <a href="/coaching/">the form</a> show up here.</p><?php }
        if ($waiting) { echo '<div class="items">'; foreach ($waiting as $t) item($t, $t['id'] === $shown, $problem); echo '</div>'; } ?></section>
<?php   if ($answered) { ?><section class="list"><h2>Answered</h2><?php foreach ($answered as $t) item($t, $t['id'] === $shown, $problem); ?></section><?php } ?>
<?php   if ($aaron) { ?><section class="list links"><h2>Settings</h2>
<div><h3>For the person you help</h3><p class="quiet">Send this once. It opens the form, and all questions and answers show up on every device.</p>
<button class="button" type="button" data-share="https://<?= e($config['host']) ?>/coaching/#key=<?= $config['student_key'] ?>">Share this link</button></div>
<div><h3>Backup</h3><p class="quiet"><?= ($saved = backups()) ? 'The last one is from ' . day(end($saved)) . '. The last 14 days are kept.' : 'The first one is made within the next hour.' ?></p></div>
<div><h3>Password and Face ID</h3><p class="quiet">They open all your private pages.</p><a class="button line" href="/signin/">Change how you sign in</a></div>
<details<?= $config['mail'] === '' || typed('do') === 'save' ? ' open' : '' ?>><summary>Email and links</summary>
<form method="post" action="/coaching/desk/"><div class="field"><label for="mail">Email address for new questions</label><input id="mail" name="mail" type="email" value="<?= e($config['mail']) ?>" required maxlength="200" autocomplete="email"></div>
<button class="button line" name="do" value="save">Save</button></form>
<form method="post" action="/coaching/desk/"><p class="quiet">If the link for the person you help got into the wrong hands, make a new one. The old one stops working.</p>
<button class="button line" name="do" value="renew">Make a new link</button></form></details></section><?php } ?>
<?php }, !$aaron ? null : function () { ?><form method="post" action="/signin/" class="small"><button name="do" value="out">Sign out</button></form><?php });
}

run(function () {
    moveIn('board/');
    $config = config();
    $do = typed('do');
    $problem = null;
    // Pages from before the move, and links from older emails, still send these here
    if (in_array($do, ['open', 'choose', 'enter', 'mail', 'out'], true)) { header('Location: /signin/', true, 307); return; }
    if (isCoach($config) ? !isset($config['password']) : !mayOpen('desk')) {
        // A device from before the move is only known here, so it gets the cookie that /signin/ can see
        if (isCoach($config)) signIn($config);
        // The browser takes the part after # of a private link along
        header('Location: /signin/?to=' . rawurlencode('/coaching/desk/' . (($id = number($_GET, 't')) ? "?t=$id" : '')), true, 303);
        return;
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') visited('/coaching/desk/');
    try {
        if (in_array($do, ['save', 'renew', 'delete'], true) && !isCoach($config)) throw new Problem('Only Aaron can do this.');
        if ($_SERVER['REQUEST_METHOD'] === 'POST') checkSize();
        if ($do === 'answer') answer($config);
        if ($do === 'close') { change(number($_POST, 't'), function ($t) { checkSeen($t); $t['status'] = 'answered'; return $t; }); go('desk/'); }
        if ($do === 'delete') { remove(number($_POST, 't')); go('desk/'); }
        if ($do === 'save') {
            $mail = email('mail', 'Please enter your email address.');
            locked(function () use ($mail) { save('/config', ['mail' => $mail] + load('/config')); });
            go('desk/');
        }
        if ($do === 'renew') {
            locked(function () { $old = load('/config'); save('/config', ['student_key' => bin2hex(random_bytes(24)), 'revoked' => array_merge($old['revoked'] ?? [], [hash('sha256', $old['student_key'])])] + $old); });
            go('desk/');
        }
    } catch (Problem $p) { $problem = explain($p); }
    boardPage($config, $problem);
});
