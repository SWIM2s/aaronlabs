<?php
// The one place to sign in, for all of Aaron's private pages: the coaching desk, Running, Write and the admin panel.
// People with an account (../admin/accounts.php) sign in here too, for pages that Aaron opened only to some of them.
// Face ID and Touch ID are in passkeys.php, the password and the emailed link are the way in without them.
//   /signin/?to=/running/   goes on to that page afterwards
//   /signin/#key=…          a link from an email. It leads to the page where a password is chosen
// The vault is a website of its own and keeps its own password.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/passkeys.php';
require __DIR__ . '/../admin/accounts.php';
require __DIR__ . '/../admin/visits.php';

/** The page someone came from. Only pages of this website count, so a link can never lead to another website. */
function wanted(): string
{
    $to = $_GET['to'] ?? '';
    return is_string($to) && preg_match('~^/(coaching/desk/(\?t=\d{1,9})?|(running|admin|write|' . implode('|', array_keys(PAGES)) . ')/)$~D', $to) ? $to : '';
}

/** The address of this page, still knowing where to go afterwards. */
function here(string $more = ''): string
{
    $query = implode('&', array_filter([$more, wanted() === '' ? '' : 'to=' . rawurlencode(wanted())]));
    return '/signin/' . ($query === '' ? '' : "?$query");
}

function leave(string $to): void { header("Location: $to", true, 303); exit; }

/** Does this key open the page where the password is chosen? After the first password, only a key from a recent email does. */
function mayChoose(array $config, string $key): bool
{
    if ($key === '') return false;
    if (!isset($config['password'])) return hash_equals($config['board_key'], $key) || ($config['starter'] && hash_equals(STARTER_HASH, hash('sha256', $key)));
    return ($config['resets'][hash('sha256', $key)] ?? 0) > time();
}

/** Saves the password and signs this device in. All other devices need the new password, and Face ID is turned on again. */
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
        unset($new['resets'], $new['passkeys']);
        save('/config', $new);
        return $new;
    });
    signIn($new);
    leave(here('new'));
}

/** Emails a link that opens the page where a password is chosen. */
function mailLink(array $config): void
{
    limited(['reset-' . visitor() => 3, 'reset-all' => 30], 86400, 'The link was already sent today. Please look in your inbox and spam folder.');
    $new = bin2hex(random_bytes(24));
    // Earlier links stay good, so nobody can spoil one by asking for another
    locked(function () use ($new) { $old = load('/config'); save('/config', ['resets' => [hash('sha256', $new) => time() + 3600] + array_filter($old['resets'] ?? [], fn($until) => $until > time())] + $old); });
    if (!send($config, $config['mail'], 'Choose a new password for aaronlab.de', "Choose a new password:\nhttps://{$config['host']}/signin/#key=" . (isset($config['password']) ? $new : $config['board_key']) . "\n\nThe link works for one hour. If you did not ask for it, you can ignore this email.\n")) throw new Problem('The email could not be sent.');
    leave(here('mailed'));
}

function passwordField(string $label, bool $new): void
{ ?>
<input class="trap" name="user" value="aaronlab" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
<div class="field"><label for="password"><?= $label ?></label><input id="password" name="password" type="password"<?= $new ? ' minlength="10" maxlength="72"' : '' ?> required autocomplete="<?= $new ? 'new' : 'current' ?>-password"></div>
<?php }

/** The button for Face ID. signin.js names it after the device, shows it and fills in the answer. */
function faceForm(string $do, array $config): void
{
    $setup = $do === 'add' ? ['person' => b64(person()), 'known' => array_map('strval', array_keys($config['passkeys'] ?? []))] : []; ?>
<form method="post" action="<?= e(here()) ?>" data-face="<?= $do ?>" data-site="<?= site() ?>" data-question="<?= question() ?>"<?= $setup ? ' data-setup="' . e(json_encode($setup)) . '"' : '' ?> hidden>
<input type="hidden" name="do" value="<?= $do ?>">
<button class="button"><span><?= $do === 'add' ? 'Turn on' : 'Sign in with' ?> <span data-way>Face ID</span></span></button>
<p class="notice" role="alert" hidden></p></form>
<?php }

function choosePage(array $config, ?string $problem, string $key): void
{
    page('Choose your password', function () use ($config, $problem, $key) { ?>
<section class="ask"><div><h1>Choose your password</h1>
<p class="quiet">It opens all your private pages, also when Face ID does not work.</p></div>
<form method="post" action="<?= e(here()) ?>"><?php notice($problem) ?>
<input type="hidden" name="key" value="<?= e($key) ?>"><?php passwordField('Password, at least 10 characters', true) ?>
<?php if ($config['mail'] === '') { ?><div class="field"><label for="mail">Your email address, for new questions and if you forget the password</label><input id="mail" name="mail" type="email" value="<?= e(typed('mail')) ?>" required maxlength="200" autocomplete="email"></div><?php } ?>
<button class="button" name="do" value="choose">Save password</button></form></section>
<?php }, null, '/signin/signin');
}

/** Which page of PAGES or PRIVATE_PAGES someone came from. */
function wantedPage(): string
{
    foreach (PAGES + PRIVATE_PAGES as $page => $name) if (strtok(wanted(), '?') === pageAddress($page)) return $page;
    return '';
}

/** For people with an account: signing in, or what they may open. */
function accountPart(string $id, array $all, bool $first): void
{
    if ($id === '') { ?>
<form method="post" action="<?= e(here()) ?>"><div class="field"><label for="name">Your name</label><input id="name" name="name" value="<?= e(typed('name')) ?>" required maxlength="100" autocomplete="username"></div>
<div class="field"><label for="own">Your password</label><input id="own" name="password" type="password" required autocomplete="current-password"></div>
<button class="button<?= $first ? '' : ' soft' ?>" name="do" value="account">Sign in</button></form>
<p class="quiet">It is the name and password from the world map. Forgotten? Ask Aaron for a new link.</p><?php return; }
    $pages = array_filter(PAGES + PRIVATE_PAGES, fn($page) => in_array($page, $all['accounts'][$id]['pages'] ?? [], true), ARRAY_FILTER_USE_KEY); ?>
<div><h2>Your pages</h2><ul class="devices"><li><a href="/weltkarte/">World map</a></li><?php foreach ($pages as $page => $name) { ?><li><a href="<?= pageAddress($page) ?>"><?= e($name) ?></a></li><?php } ?></ul></div>
<form method="post" action="/signin/" class="small"><button name="do" value="out">Sign out</button></form>
<?php }

function lockedPage(array $config, ?string $problem): void
{
    $all = people();
    $id = me($all);
    // Whoever comes from a page that can be opened to others is probably one of them
    if ($id !== '' || typed('do') === 'account' || isset(PAGES[wantedPage()])) {
        page($id === '' ? 'Sign in' : 'Your account', function () use ($config, $problem, $all, $id) {
            $page = wantedPage(); ?>
<section class="ask"><div><h1><?= $id === '' ? 'Sign in' : 'Hello ' . e($all['accounts'][$id]['name']) ?></h1>
<p class="quiet"><?= $id === '' ? ($page === '' ? 'With your account on aaronlab.de.' : 'Aaron opens this page only to some people.') : ($page === '' ? (in_array(wanted(), ['/running/', '/admin/'], true) ? 'That page is only for Aaron.' : 'You’re signed in on this device.') : e((PAGES + PRIVATE_PAGES)[$page]) . ' is not open to your account. Ask Aaron if you need it.') ?></p></div>
<div class="ways"><?php notice($problem); mailedNotice(); accountPart($id, $all, true) ?>
<details<?= $problem && typed('do') !== 'account' ? ' open' : '' ?>><summary>Are you Aaron?</summary><?php aaronPart($config, false) ?></details></div></section>
<?php   }, null, '/signin/signin');
        return;
    }
    $set = isset($config['password']);
    page('Sign in', function () use ($config, $problem, $set, $all) {
        $why = !$set ? 'There is no password yet. Open your private link once to choose one.'
            : (wanted() === '/running/' ? 'My running is private, because Strava only allows me to show my runs to myself.' : 'These pages are private. This device then stays signed in.'); ?>
<section class="ask"><div><h1><?= $set ? 'Sign in' : 'Your pages are locked' ?></h1><p class="quiet"><?= $why ?></p></div>
<div class="ways"><?php notice($problem); mailedNotice();
    aaronPart($config, true) ?>
<details><summary>I have an account from Aaron</summary><?php accountPart('', $all, false) ?></details></div></section>
<?php }, null, '/signin/signin');
}

function mailedNotice(): void { notice(isset($_GET['mailed']) ? 'The link is on its way to your email address. It works for one hour.' : null, 'status'); }

/** Aaron's own ways in. */
function aaronPart(array $config, bool $first): void
{
    $set = isset($config['password']);
    if ($set) {
        if (!empty($config['passkeys'])) faceForm('face', $config); ?>
<form method="post" action="<?= e(here()) ?>"><?php passwordField('Password', false) ?>
<button class="button<?= $first && empty($config['passkeys']) ? '' : ' soft' ?>" name="do" value="enter">Sign in<?= empty($config['passkeys']) ? '' : ' with password' ?></button></form><?php }
    if ($config['mail'] !== '') { ?><form method="post" action="<?= e(here()) ?>" class="small"><button name="do" value="mail"><?= $set ? 'I forgot my password' : 'Email me a link' ?></button></form><?php }
}

/** What a device sees that is signed in: Face ID, its private pages, the password and signing out. */
function accountPage(array $config, ?string $problem): void
{
    $keys = $config['passkeys'] ?? [];
    define('OPEN', true);
    page('Signed in', function () use ($config, $keys, $problem) { ?>
<section class="ask"><div><h1>You’re signed in</h1><p class="quiet">This device stays signed in.</p></div>
<div class="ways"><?php notice($problem);
    notice(isset($_GET['added']) ? 'That worked. Next time you can sign in without your password.' : null, 'status') ?>
<div class="face"><h2 data-way>Face ID</h2>
<p class="quiet" data-none>This browser cannot sign you in without your password.</p>
<p class="quiet" data-can hidden>Sign in with <span data-way>Face ID</span> instead of your password. Apple’s Passwords app shares it with your other Apple devices if iCloud Keychain is on.</p>
<p data-on hidden><span data-way>Face ID</span> is on for this device.</p>
<?php faceForm('add', $config);
    if ($keys) { ?><ul class="devices"><?php foreach ($keys as $id => $k) { ?><li><span><?= e($k['name']) ?> <small>since <?= date('d.m.Y', $k['made']) ?></small></span>
<form method="post" action="<?= e(here()) ?>" class="small"><input type="hidden" name="id" value="<?= e($id) ?>"><button name="do" value="remove" aria-label="Remove <?= e($k['name']) ?>">Remove</button></form></li><?php } ?></ul><?php } ?></div>
<?php if (wanted() !== '') { ?><p><a class="button soft" href="<?= e(wanted()) ?>">Continue</a></p><?php } else { ?>
<div><h2>Your private pages</h2><ul class="devices"><li><a href="/coaching/desk/">Coaching desk</a></li><li><a href="/running/">Running</a></li><li><a href="/write/">Write</a></li><li><a href="/admin/">Admin: visits, accounts and access</a></li></ul></div><?php } ?>
<details><summary>Change your password</summary><form method="post" action="<?= e(here()) ?>"><p class="quiet">All other devices are then signed out, and you turn on Face ID or Touch ID again. Only the old private link of Write keeps working.</p>
<?php passwordField('New password, at least 10 characters', true) ?><button class="button line" name="do" value="choose">Change password</button></form></details></div></section>
<?php }, function () { ?><form method="post" action="/signin/" class="small"><button name="do" value="out">Sign out</button></form><?php }, '/signin/signin');
}

run(function () {
    if (isset($_GET['question'])) { header('Content-Type: text/plain; charset=utf-8'); echo question(); return; }
    $config = config();
    $do = typed('do');
    $key = key48();
    $problem = null;
    try {
        if ($do === 'account') {
            enterAccount(line('name', 100), is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
            leave(here());
        }
        if ($do === 'out') { signOut(); leaveAccount(); leave('/signin/?out'); }   // of everything on this device, also an account
        if ($do === 'open') {
            if (mayChoose($config, $key)) { choosePage($config, null, $key); return; }
            throw new Problem('This link no longer works.' . (isset($config['password']) ? ' Please sign in with your password.' : ''));
        }
        if ($do === 'choose') choose($key);
        if ($do === 'face' && isset($config['password'])) { signIn(usePasskey()); leave(wanted() ?: '/signin/'); }
        if ($do === 'enter' && isset($config['password'])) {
            limited(['enter-' . visitor() => 10], 900, 'Too many tries. Please wait 15 minutes.');
            if (!password_verify(is_string($_POST['password'] ?? null) ? $_POST['password'] : '', $config['password'])) throw new Problem('This password is not right.');
            signIn($config);
            leave(here('new'));
        }
        if ($do === 'mail' && $config['mail'] !== '') mailLink($config);
        if (isCoach($config) && isset($config['password'])) {
            if ($do === 'add') { addPasskey(); leave(here('added')); }
            if ($do === 'remove') { removePasskey(typed('id')); leave(here('new')); }
        }
    } catch (Problem $p) { $problem = $p->getMessage(); }
    if ($do === 'choose' && (isCoach($config) || mayChoose($config, $key))) { choosePage($config, $problem, $key); return; }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') visited('/signin/');
    if (!isCoach($config)) {
        // Signed in with an account, and the page is open to it
        if (!$problem && ($page = wantedPage()) !== '' && me(people()) !== '' && mayOpen($page)) {
            if ($page === 'write') tellWrite(people());   // it keeps its own list, which may be older after going back to a backup
            leave(wanted());
        }
        lockedPage($config, $problem);
        return;
    }
    // Devices from before there was a password choose one first
    if (!isset($config['password'])) { choosePage($config, $problem, ''); return; }
    signIn($config);   // another 400 days
    if (wanted() !== '' && !$problem && !isset($_GET['new']) && !isset($_GET['added'])) leave(wanted());
    accountPage($config, $problem);
});
