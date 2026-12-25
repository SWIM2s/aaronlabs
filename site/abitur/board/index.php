<?php
// The board at /abitur/board/: every question with its files and answers, and the place to answer them.
//   /abitur/board/#key=…       the private link that opens the board on a device
//   /abitur/board/?t=7         the board with question 7 open
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../lib.php';

function answer(): void
{
    $id = number($_POST, 't');
    if (!ticket($id)) throw new Problem('This question no longer exists.');
    // A question that arrived while this answer was written still needs its own answer
    append($id, entry('coach', 'Write an answer or choose a file.'), function ($t) { $t['status'] = outdated($t) ? 'new' : 'answered'; $t['unread'] = true; return $t; });
    go('board/?sent');
}

function lockedPage(?string $problem): void
{
    page('Board', function () use ($problem) { ?>
<section class="top"><h1>Your board is locked</h1>
<p class="quiet">Open it with your private link once, and this device stays signed in. The link is in every email about a new question.</p>
<?php notice($problem); notice(isset($_GET['mailed']) ? 'Your link is on its way to your email address.' : null, 'status') ?>
<form method="post" action="/abitur/board/" class="buttons"><button class="button" name="do" value="mail">Email me my link</button></form></section>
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
<form method="post" action="/abitur/board/" enctype="multipart/form-data" data-draft="answer-<?= $t['id'] ?>" data-busy="Sending …"><?php seen($t) ?>
<div class="field"><label for="text-<?= $t['id'] ?>"><?= $answered ? 'Add to your answer' : 'Your answer' ?></label><textarea id="text-<?= $t['id'] ?>" name="text" rows="<?= $answered ? 3 : 7 ?>" maxlength="10000"<?= $answered ? '' : ' placeholder="In short: …&#10;&#10;Step by step: …&#10;&#10;Try this next: …"' ?>><?= e(typed('text', $again)) ?></textarea></div>
<?php filePicker('files-' . $t['id']) ?><button class="button" name="do" value="answer">Send answer</button></form>
<form method="post" action="/abitur/board/" class="small"><?php seen($t); if (!$answered) { ?><button name="do" value="close">No answer needed</button><?php } ?>
<details><summary>Delete</summary><p class="quiet">This removes the question, the answers and all files for good.</p><button name="do" value="delete">Delete for good</button></details></form></div></details>
<?php }

function boardPage(array $config, ?string $problem): void
{
    $all = tickets();
    $waiting = array_values(array_filter($all, fn($t) => $t['status'] !== 'answered'));
    $answered = array_filter($all, fn($t) => $t['status'] === 'answered');
    usort($answered, fn($a, $b) => end($b['entries'])['at'] <=> end($a['entries'])['at']);
    $n = count($waiting);
    page('Board', function () use ($config, $problem, $waiting, $answered, $n) {
        $wanted = number($_GET, 't');
        $shown = in_array($wanted, array_column(array_merge($waiting, $answered), 'id'), true) ? $wanted : ($waiting[0]['id'] ?? 0); ?>
<section class="top"><h1><?= $n === 0 ? 'No open questions' : ($n === 1 ? 'One open question' : num($n) . ' open questions') ?></h1>
<?php   if (isset($_GET['sent']) && !$problem) notice('Your answer is on the page now.', 'status');
        if ($problem && !number($_POST, 't')) notice($problem);
        if (!$waiting) { ?><p class="quiet">New questions from <a href="/abitur/">the form</a> show up here.</p><?php }
        if ($waiting) { echo '<div class="items">'; foreach ($waiting as $t) item($t, $t['id'] === $shown, $problem); echo '</div>'; } ?></section>
<?php   if ($answered) { ?><section class="list"><h2>Answered</h2><?php foreach ($answered as $t) item($t, $t['id'] === $shown, $problem); ?></section><?php } ?>
<section class="list links"><h2>Private links</h2>
<div><h3>For the person you help</h3><p class="quiet">Send this once. It opens the form, and all questions and answers show up on every device.</p>
<button class="button" type="button" data-share="https://<?= e($config['host']) ?>/abitur/#key=<?= $config['student_key'] ?>">Share this link</button></div>
<div><h3>For you</h3><p class="quiet">Opens this board on your phone or another computer. Keep it to yourself.</p>
<button class="button line" type="button" data-share="https://<?= e($config['host']) ?>/abitur/board/#key=<?= $config['board_key'] ?>">Share this link</button></div>
<details<?= $config['mail'] === '' || typed('do') === 'save' ? ' open' : '' ?>><summary>Settings</summary>
<form method="post" action="/abitur/board/"><div class="field"><label for="mail">Email address for new questions</label><input id="mail" name="mail" type="email" value="<?= e($config['mail']) ?>" required maxlength="200" autocomplete="email"></div>
<button class="button line" name="do" value="save">Save</button></form>
<form method="post" action="/abitur/board/"><p class="quiet">If a link got into the wrong hands, make new ones. The old links stop working, and every device needs the new one.</p>
<button class="button line" name="do" value="renew">Make new links</button></form></details></section>
<?php }, function () { ?><form method="post" action="/abitur/board/" class="small"><button name="do" value="out">Sign out</button></form><?php });
}

run(function () {
    $config = config();
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $do = typed('do');
    $problem = null;
    try {
        if ($post) checkSize();
        if ($do === 'open') {
            if (openLink($config, 'board')) go('board/' . (($id = number($_GET, 't')) ? "?t=$id" : ''));
            throw new Problem('This link no longer works. You can have the current one emailed to you.');
        }
        if (!isCoach($config)) {
            if ($do === 'mail') {
                limited(['mail-link' => 3], 86400, 'The link was already sent today. Please look in your inbox and spam folder.');
                if ($config['mail'] === '' || !send($config, $config['mail'], 'The link to your board', "Open your board:\nhttps://{$config['host']}/abitur/board/#key={$config['board_key']}\n\nThe link works without a password, so please don't forward this email.\n")) throw new Problem('The email could not be sent.');
                go('board/?mailed');
            }
            lockedPage(null);
            return;
        }
        if ($do === 'answer') answer();
        if ($do === 'close') { change(number($_POST, 't'), function ($t) { checkSeen($t); $t['status'] = 'answered'; return $t; }); go('board/'); }
        if ($do === 'delete') { remove(number($_POST, 't')); go('board/'); }
        if ($do === 'out') { remember('abitur-board', ''); go('board/'); }
        if ($do === 'save') {
            $mail = email('mail', 'Please enter your email address.');
            locked(function () use ($mail) { save('/config', ['mail' => $mail] + load('/config')); });
            go('board/');
        }
        if ($do === 'renew') {
            $new = locked(function () { $old = load('/config'); $new = newKeys() + ['starter' => false, 'revoked' => array_merge($old['revoked'] ?? [], [hash('sha256', $old['student_key'])])] + $old; save('/config', $new); return $new; });
            remember('abitur-board', $new['board_key']);
            go('board/');
        }
    } catch (Problem $p) { $problem = explain($p); }
    if (isCoach($config)) boardPage($config, $problem); else lockedPage($problem);
});
