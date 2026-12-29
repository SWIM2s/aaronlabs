<?php
// The admin panel at /admin/, only for Aaron after signing in at /signin/: who opened the website, the accounts, and who may open which page.
// accounts.php keeps the accounts and what they may open, visits.php the visits.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/accounts.php';
require __DIR__ . '/visits.php';
require __DIR__ . '/../impressum/legal.php';

const SHOWN = 8;  // visits before "Show more"

/** Saves the ticks. Accounts that were not on the page yet keep what they have. */
function saveAccess(): void
{
    $list = fn($value) => is_array($value) ? array_filter($value, 'is_string') : [];
    $open = $list($_POST['open'] ?? null);
    $may = is_array($_POST['may'] ?? null) ? $_POST['may'] : [];
    $shown = $list($_POST['shown'] ?? null);
    if (!isset($_POST['complete'])) throw new Problem('The page did not arrive completely. Please try again.');
    changePeople(function (array &$all) use ($list, $may, $shown) {
        foreach ($all['accounts'] as $id => &$a) {
            if (!in_array((string) $id, $shown, true)) continue;
            $a['pages'] = array_values(array_intersect(array_keys(PAGES + PRIVATE_PAGES), $list($may[$id] ?? null)));
        }
    });
    foreach (PAGES as $page => $name) closePage($page, !in_array($page, $open, true));
}

function plural(int $n, string $one, string $many): string { return num($n) . ' ' . ($n === 1 ? $one : $many); }

function moment(int $at): string
{
    $day = date('Y-m-d', $at);
    return ($day === date('Y-m-d') ? 'Today' : ($day === date('Y-m-d', strtotime('-1 day')) ? 'Yesterday' : date('d.m.Y', $at))) . ', ' . date('H:i', $at);
}

/** Addresses of pages as people know them. */
function pageNames(array $paths): string
{
    $names = ['/' => 'Home', '/weltkarte/' => 'World map', '/running/' => 'Running', '/running/connect/' => 'Running, connecting', '/signin/' => 'Sign in', '/coaching/' => 'Coaching form', '/coaching/desk/' => 'Coaching desk', '/subscriptions/' => 'Subscriptions'];
    foreach (PAGES + PRIVATE_PAGES as $page => $name) $names[pageAddress($page)] ??= $name;
    return implode(', ', array_map(fn($p) => $names[$p] ?? $p, $paths));
}

function chart(array $days): void
{
    $most = max(1, ...array_values($days));
    $n = count($days);
    $total = array_sum($days);
    $i = 0; ?>
<figure><svg class="chart" viewBox="0 0 <?= $n * 20 ?> 150" tabindex="0" role="img" aria-label="<?= e('Visits by people on each of the last ' . $n . ' days: ' . num($total) . ' in total, ' . num($most) . ' on the busiest day. Use the arrow keys for single days.') ?>">
<path d="M0 149.500H<?= $n * 20 ?>"/>
<?php foreach ($days as $day => $count) {
        $h = $count ? max(5, $count / $most * 140) : 0;
        $x = $i++ * 20; ?>
<g data-tip="<?= plural($count, 'visit', 'visits') ?>" data-day="<?= day($day) ?>"><rect class="field" x="<?= $x ?>" y="0" width="20" height="150"/><?php if ($count) { ?><path class="count" d="M<?= $x + 3 ?> 149V<?= round(149 - $h + 4, 1) ?>q0-4 4-4h6q4 0 4 4V149z"/><?php } ?></g>
<?php } ?></svg>
<figcaption class="quiet"><span><?= date('d.m.', strtotime((string) array_key_first($days))) ?></span><span>Visits each day</span><span>Today</span></figcaption></figure>
<?php }

function visitRow(array $v, array $accounts): void
{
    $who = $v['who'] === '' ? 'Visitor' : ($v['who'] === 'aaron' ? 'You' : ($accounts[$v['who']]['name'] ?? 'Deleted account')); ?>
<li><span class="at"><?= moment($v['at']) ?></span><span><b<?= $v['who'] === '' ? ' class="quiet"' : '' ?>><?= e($who) ?></b><small><?= e($v['device']) ?></small></span><span class="quiet"><?= e(pageNames(array_keys($v['pages']))) ?></span></li>
<?php }

function accessForm(array $accounts): void
{
    // The server takes only so many fields in one form: people with an own page first, then the invited ones, then the latest
    $accounts = array_filter($accounts, fn($a) => empty($a['owner']));   // Aaron may open everything anyway
    uasort($accounts, fn($a, $b) => [!empty($b['pages']), empty($b['self']), $b['made']] <=> [!empty($a['pages']), empty($a['self']), $a['made']]);
    $more = count($accounts) - 60;
    $accounts = array_slice($accounts, 0, 60, true); ?>
<form method="post" action="/admin/#access" class="access"><input type="hidden" name="do" value="access">
<?php foreach ($accounts as $id => $a) { ?><input type="hidden" name="shown[]" value="<?= e($id) ?>"><?php } ?>
<?php
    $tick = fn(string $name, string $value, bool $on, string $label, string $class) => '<label class="' . $class . '"><input type="checkbox" name="' . e($name) . '" value="' . e($value) . '"' . ($on ? ' checked' : '') . '><span>' . e($label) . '</span></label>';
    foreach (PAGES + PRIVATE_PAGES as $page => $name) { ?>
<fieldset><legend><?= e($name) ?><small>aaronlab.de<?= rtrim(pageAddress($page), '/') ?></small></legend><div class="ticks">
<?php   if (isset(PAGES[$page])) echo $tick('open[]', $page, !isClosed($page), 'Everyone', 'all');
        foreach ($accounts as $id => $a) echo $tick("may[$id][]", $page, in_array($page, $a['pages'] ?? [], true), $a['name'], 'person'); ?>
<?php   if ($page === 'desk') { ?><small>They read and answer all questions, but cannot delete them or change your settings.</small><?php }
        if ($page === 'write') { ?><small>They read, change and delete the same documents as you.</small><?php } ?></div></fieldset>
<?php } ?>
<div class="fixed"><b>World map<small>aaronlab.de/weltkarte</small></b><p class="quiet">Always open to everyone.</p></div>
<div class="fixed"><b>Running<small>aaronlab.de/running</small></b><p class="quiet">Open to everyone with an account.</p></div>
<div class="fixed"><b>Vault<small>vault.aaronlab.de</small></b><p class="quiet">Only with its own password. Accounts from here do not work there.</p></div>
<?php if ($more > 0) { ?><p class="quiet"><?= plural($more, 'older account is', 'older accounts are') ?> not shown here. They open only what is open to everyone.</p><?php } ?>
<input type="hidden" name="complete" value="1"><button class="button">Save access</button></form>
<?php }

function legalForm(?string $problem): void
{
    $d = $problem ? array_map('typed', ['name' => 'name', 'mail' => 'mail', 'street' => 'street', 'city' => 'city']) : legal();
    $field = fn(string $name, string $label, string $fill, string $type = 'text') => '<div class="field"><label for="' . $name . '">' . $label . '</label><input type="' . $type . '" id="' . $name . '" name="' . $name . '" maxlength="120" autocomplete="' . $fill . '" value="' . e($d[$name]) . '"></div>'; ?>
<form method="post" action="/admin/#legal"><input type="hidden" name="do" value="legal">
<?= $field('name', 'Full name', 'name'), $field('mail', 'Email address', 'email', 'email'), $field('street', 'Street and number', 'street-address'), $field('city', 'Postcode and town', 'off') ?>
<button class="button">Save and publish</button></form>
<?php }

/** $link: what a new link is for, and the link. */
function panel(?string $problem, string $at = 'access', array $link = []): void
{
    forgetVisits();
    $accounts = people()['accounts'];
    uasort($accounts, fn($a, $b) => $b['made'] <=> $a['made']);
    $all = visits();
    // Aaron's own visits are in the list, but the figures are about the others
    $people = array_values(array_filter($all, fn($v) => $v['crawler'] === ''));
    $others = array_filter($people, fn($v) => $v['who'] !== 'aaron');
    $since = fn(array $visits, int $days) => count(array_filter($visits, fn($v) => $v['at'] >= strtotime('today -' . ($days - 1) . ' days')));
    $days = [];
    for ($i = VISIT_DAYS - 1; $i >= 0; $i--) $days[date('Y-m-d', strtotime("today -$i days"))] = 0;
    foreach ($others as $v) if (isset($days[date('Y-m-d', $v['at'])])) $days[date('Y-m-d', $v['at'])]++;
    $programs = [];
    foreach ($all as $v) if ($v['crawler'] !== '') {
        $programs[$v['crawler']] ??= ['last' => $v['last'], 'count' => 0, 'pages' => []];
        $programs[$v['crawler']]['count']++;
        $programs[$v['crawler']]['pages'] += $v['pages'];
    }
    $last = [];
    foreach ($people as $v) $last[$v['who']] ??= $v['last'];
    $week = $since($others, 7);
    define('OPEN', true);
    $open = count(array_filter(people()['invites'], fn($i) => $i['for'] === null && $i['until'] > time()));
    $wrong = fn(string $part) => $part === $at ? $problem : null;

    page('Admin', function () use ($wrong, $link, $open, $accounts, $people, $others, $days, $programs, $last, $since, $week) { ?>
<section class="top"><h1><?= $week === 0 ? 'No visits this week yet' : plural($week, 'visit', 'visits') . ' this week' ?></h1>
<p class="quiet">Your own visits are not counted.</p>
<dl class="facts">
<div><dt>Visits today</dt><dd class="fig"><?= num($since($others, 1)) ?></dd></div>
<div><dt>Visits in <?= VISIT_DAYS ?> days</dt><dd class="fig"><?= num(count($others)) ?></dd></div>
<div><dt>Accounts</dt><dd class="fig"><?= num(count($accounts)) ?></dd></div>
<div><dt>Crawlers in <?= VISIT_DAYS ?> days</dt><dd class="fig"><?= num(count($programs)) ?></dd></div>
</dl>
<?php chart($days) ?></section>

<section class="list part" id="accounts"><div><h2>Accounts</h2><p class="quiet">Everyone can create an account. It opens no private page until you tick one below. An invitation is a link that works once, for 14 days. Only people you invited see each other waiting for a live duel.</p></div>
<div><?php notice($wrong('accounts')); notice(isset($_GET['gone']) ? 'The account is deleted.' : (isset($_GET['back']) ? 'The open invitations no longer work.' : null), 'status');
        if ($link) { ?><div class="notice" role="status"><p><?= e($link[0]) ?></p><p class="link"><?= e($link[1]) ?></p><button class="button line" type="button" data-share="<?= e($link[1]) ?>">Share link</button></div><?php }
        if (!$accounts) { ?><p class="quiet">Nobody has an account yet.</p><?php } else { ?><ul class="rows accounts"><?php foreach ($accounts as $id => $a) {
            $mine = !empty($a['owner']);
            $may = array_map(fn($p) => PAGES[$p] ?? PRIVATE_PAGES[$p] ?? $p, array_filter($a['pages'] ?? [], fn($p) => isset(PRIVATE_PAGES[$p]) || isClosed($p))); ?>
<li><span><b class="fig"><?= e($a['name']) ?></b><small><?= $mine ? 'You, since' : (empty($a['self']) ? 'Invited' : 'Signed up') ?> <?= date('d.m.Y', $a['made']) ?></small></span>
<span><?php $id = (string) $id; $seen = $mine ? 'aaron' : $id ?><?= isset($last[$seen]) ? 'Last visit: ' . moment($last[$seen]) : 'No visit noted yet' ?><small><?= plural(countriesKnown((string) $id), 'country', 'countries') ?> known<?= $may ? '. May also open ' . e(implode(', ', $may)) : '' ?></small></span>
<?php if ($mine) { ?><p class="small"><a href="/signin/">Open your profile</a></p><?php } else { ?><form method="post" action="/admin/#accounts" class="small"><input type="hidden" name="id" value="<?= e($id) ?>"><button name="do" value="link">New password</button><details><summary>Delete</summary><button name="do" value="remove">Yes, delete the account and its progress</button></details></form><?php } ?></li>
<?php   } ?></ul><?php } ?>
<form method="post" action="/admin/#accounts" class="invite"><button class="button line" name="do" value="invite">Invite someone</button><?php if ($open) { ?><span class="small"><?= plural($open, 'invitation is', 'invitations are') ?> still open. <button name="do" value="back">Take back</button></span><?php } ?></form></div></section>

<section class="list part" id="access"><div><h2>Who may open what</h2><p class="quiet">Untick “Everyone” to close a page. Then only the people you tick can open it, after signing in. You always can.</p></div>
<div><?php notice($wrong('access')); notice(!$wrong('access') && isset($_GET['saved']) ? 'Saved. It applies from now on.' : null, 'status'); accessForm($accounts) ?></div></section>

<section class="list part" id="legal"><div><h2>Impressum and Datenschutz</h2><p class="quiet">With a name and an email address, the footer of every page links to Datenschutz. With a postal address, it also links to Impressum. Everyone can read what you enter. Empty fields take the pages away again.</p></div>
<div><?php notice($wrong('legal')); notice(isset($_GET['published']) ? (legalPages() ? 'Saved. The footer links to: ' . implode(', ', array_map('ucfirst', legalPages())) . '.' : 'Saved. The pages are not shown.') : null, 'status'); legalForm($wrong('legal')) ?></div></section>

<section class="list part"><div><h2>Latest visits</h2><p class="quiet">A visit ends after half an hour without a new page. Names only show for people who are signed in. Atelier Hiestand is not noted, because its privacy page does not mention it.</p></div>
<div><?php if (!$people) { ?><p class="quiet">Nothing yet. Visits are noted from now on.</p><?php } else { ?>
<ul class="rows visits"><?php foreach (array_slice($people, 0, SHOWN) as $v) visitRow($v, $accounts) ?></ul>
<?php   if (count($people) > SHOWN) { ?><details class="more"><summary>Show more</summary><ul class="rows visits"><?php foreach (array_slice($people, SHOWN, 300) as $v) visitRow($v, $accounts) ?></ul></details><?php } } ?></div></section>

<section class="list part"><div><h2>Crawlers</h2><p class="quiet">Programs that opened a page, under the name they give themselves. “<?= UNKNOWN ?>” gave none or only pretended to be a browser.</p></div>
<?php   if (!$programs) { ?><p class="quiet">None so far.</p><?php } else { ?><ul class="rows visits"><?php foreach (array_slice($programs, 0, 30, true) as $name => $p) { ?>
<li><span class="at"><?= moment($p['last']) ?></span><span><b><?= e($name) ?></b><small><?= e(CRAWLERS[$name] ?? '') ?></small></span><span class="quiet"><?= plural($p['count'], 'visit', 'visits') ?>: <?= e(pageNames(array_slice(array_keys($p['pages']), 0, 12))) ?></span></li>
<?php   } ?></ul><?php } if (count($programs) > 30) { ?><p class="quiet">And <?= num(count($programs) - 30) ?> more that came earlier.</p><?php } ?></section>

<section class="list"><details class="more"><summary>What is saved about visitors</summary><p class="quiet">The time, the page, the kind of browser and device, and the account if someone is signed in. It is encrypted on your server and deleted after <?= VISIT_DAYS ?> days. No internet address is saved and no cookie is set for it. A code tells the visitors of one day apart and changes every day, so someone without an account is a new visitor tomorrow.</p></details></section>
<?php }, function () { ?><a href="/signin/">Your profile</a><?php }, '/admin/admin');
}

run(function () {
    $config = config();
    if (!isCoach($config) || !isset($config['password'])) { header('Location: /signin/?to=/admin/', true, 303); return; }
    signIn($config);   // another 400 days
    ownAccount();
    $problem = null;
    if (typed('do') === 'access') {
        try { saveAccess(); header('Location: /admin/?saved#access', true, 303); return; } catch (Problem $p) { $problem = $p->getMessage(); }
    }
    if (in_array($do = typed('do'), ['invite', 'link', 'remove', 'back'], true)) {
        $id = typed('id');
        try {
            if ($do === 'remove') { changePeople(function (array &$all) use ($id) { if (isset($all['accounts'][$id])) removeAccount($all, $id); }); header('Location: /admin/?gone#accounts', true, 303); return; }
            if ($do === 'back') { changePeople(function (array &$all) { dropLinks($all, null); }); header('Location: /admin/?back#accounts', true, 303); return; }
            if ($do === 'link' && $id === '') throw new Problem('This account no longer exists.');
            $key = invite($do === 'link' ? $id : '');
            // The world map is in German, and so is the page behind this link
            panel(null, 'accounts', [$do === 'link' ? 'Send this link to ' . people()['accounts'][$id]['name'] . '. It lets them choose a new password.' : 'Send this link. It lets the person choose a username and a password.', "https://{$config['host']}/signin/?de#invite=$key"]);
        } catch (Problem $p) { panel($p->getMessage(), 'accounts'); }
        return;
    }
    if (typed('do') === 'legal') {
        try { saveLegal(); header('Location: /admin/?published#legal', true, 303); return; } catch (Problem $p) { panel($p->getMessage(), 'legal'); return; }
    }
    panel($problem);
});
