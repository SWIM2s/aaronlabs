<?php
// The desk at /coaching/desk/, behind a password: every question with its files and answers, and the place to answer them.
//   /coaching/desk/?t=7           the desk with question 7 open
//   /coaching/desk/#key=…         a private link. It only leads to the page where a password is chosen
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../lib.php';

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

/** Does this key open the page where the password is chosen? After the first password, only a key from a recent email does. */
function mayChoose(array $config, string $key): bool
{
    if ($key === '') return false;
    if (!isset($config['password'])) return hash_equals($config['board_key'], $key) || ($config['starter'] && hash_equals(STARTER_HASH, hash('sha256', $key)));
    return ($config['resets'][hash('sha256', $key)] ?? 0) > time();
}

/** Saves the password and signs this device in. All other devices need the new password. */
function choose(string $key): void
{
    $password = $_POST['password'] ?? '';
    if (!is_string($password) || mb_strlen($password) < 10) throw new Problem('Please use at least 10 characters.');
    if (strlen($password) > 72) throw new Problem('This password is too long.');
    $mail = isset($_POST['mail']) ? email('mail', 'Please enter your email address.') : null;
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $new = locked(function () use ($key, $hash, $mail) {
        $old = load('/config');
        if (!isCoach($old) && !mayChoose($old, $key)) throw new Problem('This link no longer works. You can have a new one emailed to you.');
        $new = ['password' => $hash, 'board_key' => bin2hex(random_bytes(24)), 'starter' => false] + ($mail === null ? [] : ['mail' => $mail]) + $old;
        unset($new['resets']);
        save('/config', $new);
        return $new;
    });
    remember('abitur-board', $new['board_key']);
    go('desk/');
}

function choosePage(array $config, ?string $problem, string $key): void
{
    page('Coaching desk', function () use ($config, $problem, $key) { ?>
<section class="ask"><div><h1>Choose your password</h1>
<p class="quiet">It locks your desk, where you edit files and answer. This device stays signed in, so you only need the password on other devices.</p></div>
<form method="post" action="/coaching/desk/"><?php notice($problem) ?>
<input type="hidden" name="key" value="<?= e($key) ?>"><input class="trap" name="user" value="aaronlab" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
<div class="field"><label for="password">Password, at least 10 characters</label><input id="password" name="password" type="password" minlength="10" maxlength="72" required autocomplete="new-password"></div>
<?php if ($config['mail'] === '') { ?><div class="field"><label for="mail">Your email address, for new questions and if you forget the password</label><input id="mail" name="mail" type="email" value="<?= e(typed('mail')) ?>" required maxlength="200" autocomplete="email"></div><?php } ?>
<button class="button" name="do" value="choose">Save password</button></form></section>
<?php });
}

function lockedPage(array $config, ?string $problem): void
{
    $set = isset($config['password']);
    page('Coaching desk', function () use ($config, $problem, $set) { ?>
<section class="ask"><div><h1><?= $set ? 'Sign in to your desk' : 'Your desk is locked' ?></h1>
<p class="quiet"><?= $set ? 'This device then stays signed in.' : 'There is no password yet. Open your private link once to choose one.' ?></p></div>
<div><?php notice($problem); notice(isset($_GET['mailed']) ? 'The link is on its way to your email address. It works for one hour.' : null, 'status');
    if ($set) { ?><form method="post" action="/coaching/desk/<?= ($id = number($_GET, 't')) ? "?t=$id" : '' ?>">
<input class="trap" name="user" value="aaronlab" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
<div class="field"><label for="password">Password</label><input id="password" name="password" type="password" required autocomplete="current-password"></div>
<button class="button" name="do" value="enter">Sign in</button></form><?php }
    if ($config['mail'] !== '') { ?><form method="post" action="/coaching/desk/" class="small"><button name="do" value="mail"><?= $set ? 'I forgot my password' : 'Email me a link' ?></button></form><?php } ?></div></section>
<?php });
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
<form method="post" action="/coaching/desk/" class="small"><?php seen($t); if (!$answered) { ?><button name="do" value="close">No answer needed</button><?php } ?>
<details><summary>Delete</summary><p class="quiet">This removes the question, the answers and all files. Backups keep them for up to 14 more days.</p><button name="do" value="delete">Delete now</button></details></form></div></details>
<?php }

function boardPage(array $config, ?string $problem): void
{
    $all = tickets();
    $waiting = array_values(array_filter($all, fn($t) => $t['status'] !== 'answered'));
    $answered = array_filter($all, fn($t) => $t['status'] === 'answered');
    usort($answered, fn($a, $b) => end($b['entries'])['at'] <=> end($a['entries'])['at']);
    $n = count($waiting);
    define('OPEN', true);
    remember('lab-running', runningKey($config), '/running/');   // the running page has the same password
    page('Coaching desk', function () use ($config, $problem, $waiting, $answered, $n) {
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
<section class="list links"><h2>Settings</h2>
<div><h3>For the person you help</h3><p class="quiet">Send this once. It opens the form, and all questions and answers show up on every device.</p>
<button class="button" type="button" data-share="https://<?= e($config['host']) ?>/coaching/#key=<?= $config['student_key'] ?>">Share this link</button></div>
<div><h3>Backup</h3><p class="quiet"><?= ($saved = backups()) ? 'The last one is from ' . day(end($saved)) . '. The last 14 days are kept.' : 'The first one is made within the next hour.' ?></p></div>
<details<?= $config['mail'] === '' || in_array(typed('do'), ['save', 'choose'], true) ? ' open' : '' ?>><summary>Email, password and links</summary>
<form method="post" action="/coaching/desk/"><div class="field"><label for="mail">Email address for new questions</label><input id="mail" name="mail" type="email" value="<?= e($config['mail']) ?>" required maxlength="200" autocomplete="email"></div>
<button class="button line" name="do" value="save">Save</button></form>
<form method="post" action="/coaching/desk/"><input class="trap" name="user" value="aaronlab" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
<div class="field"><label for="password">New password, at least 10 characters</label><input id="password" name="password" type="password" minlength="10" maxlength="72" required autocomplete="new-password"></div>
<button class="button line" name="do" value="choose">Change password</button></form>
<form method="post" action="/coaching/desk/"><p class="quiet">If the link for the person you help got into the wrong hands, make a new one. The old one stops working.</p>
<button class="button line" name="do" value="renew">Make a new link</button></form></details></section>
<?php }, function () { ?><form method="post" action="/coaching/desk/" class="small"><button name="do" value="out" data-out>Sign out</button></form><?php });
}

run(function () {
    moveIn('board/');
    $config = config();
    $do = typed('do');
    $problem = null;
    $key = key48();
    try {
        if ($_SERVER['REQUEST_METHOD'] === 'POST') checkSize();
        if ($do === 'open' && mayChoose($config, $key)) { choosePage($config, null, $key); return; }
        if ($do === 'choose') choose($key);
        if (!isCoach($config)) {
            if ($do === 'open') throw new Problem(isset($config['password']) ? 'This link no longer opens the desk. Please sign in with your password.' : 'This link no longer works.');
            if ($do === 'enter' && isset($config['password'])) {
                limited(['enter-' . visitor() => 10], 900, 'Too many tries. Please wait 15 minutes.');
                if (!password_verify(is_string($_POST['password'] ?? null) ? $_POST['password'] : '', $config['password'])) throw new Problem('This password is not right.');
                remember('abitur-board', $config['board_key']);
                go('desk/' . (($id = number($_GET, 't')) ? "?t=$id" : ''));
            }
            if ($do === 'mail' && $config['mail'] !== '') {
                limited(['reset-' . visitor() => 3, 'reset-all' => 30], 86400, 'The link was already sent today. Please look in your inbox and spam folder.');
                $new = bin2hex(random_bytes(24));
                // Earlier links stay good, so nobody can spoil one by asking for another
                locked(function () use ($new) { $old = load('/config'); save('/config', ['resets' => [hash('sha256', $new) => time() + 3600] + array_filter($old['resets'] ?? [], fn($until) => $until > time())] + $old); });
                if (!send($config, $config['mail'], 'Choose a new password for your desk', "Choose a new password:\nhttps://{$config['host']}/coaching/desk/#key=" . (isset($config['password']) ? $new : $config['board_key']) . "\n\nThe link works for one hour. If you did not ask for it, you can ignore this email.\n")) throw new Problem('The email could not be sent.');
                go('desk/?mailed');
            }
            lockedPage($config, null);
            return;
        }
        // Devices from before there was a password choose one first
        if (!isset($config['password'])) { choosePage($config, null, ''); return; }
        if ($do === 'answer') answer($config);
        if ($do === 'close') { change(number($_POST, 't'), function ($t) { checkSeen($t); $t['status'] = 'answered'; return $t; }); go('desk/'); }
        if ($do === 'delete') { remove(number($_POST, 't')); go('desk/'); }
        if ($do === 'out') { remember('abitur-board', ''); remember('lab-running', '', '/running/'); go('desk/'); }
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
    if ($do === 'choose' && !isset($config['password']) || $do === 'choose' && mayChoose($config, $key)) choosePage($config, $problem, $key);
    elseif (isCoach($config)) boardPage($config, $problem);
    else lockedPage($config, $problem);
});
