<?php
// The one place to sign in, for all of Aaron's private pages: the coaching desk, Write and the admin panel.
// Everyone else signs in and signs up here too, and everyone has the same kind of profile (../admin/accounts.php). An account opens a private page only after Aaron ticked it.
// Face ID and Touch ID are in passkeys.php, the password and the emailed link are the way in without them.
//   /signin/?to=/running/   goes on to that page afterwards
//   /signin/#key=…          a link from an email. It leads to the page where Aaron chooses his password
//   /signin/#invite=…       an invitation from the admin panel, for a new account or a new password
// The vault is a website of its own and keeps its own password.
declare(strict_types=1);
// German for people who come from the world map, which is in German. Aaron's own part is always in English
define('LANGUAGE', (isset($_GET['de']) || ($_GET['to'] ?? '') === '/weltkarte/') && !isset($_COOKIE['lab']) ? 'de' : 'en');
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/passkeys.php';
require __DIR__ . '/../admin/accounts.php';
require __DIR__ . '/../admin/visits.php';
require __DIR__ . '/../impressum/legal.php';

/** The page someone came from. Only pages of this website count, so a link can never lead to another website. */
function wanted(): string
{
    $to = $_GET['to'] ?? '';
    return is_string($to) && preg_match('~^/(coaching/desk/(\?t=\d{1,9})?|(running|admin|write|subscriptions|weltkarte|' . implode('|', array_keys(PAGES)) . ')/)$~D', $to) ? $to : '';
}

/** The address of this page, still knowing where to go afterwards. */
function here(string $more = ''): string
{
    $query = implode('&', array_filter([$more, LANGUAGE === 'de' && wanted() !== '/weltkarte/' ? 'de' : '', wanted() === '' ? '' : 'to=' . rawurlencode(wanted())]));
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

/** The username and password of an account. $new: for a new one. */
function nameField(bool $new, string $fixed = ''): void
{ ?>
<div class="field"><label for="name"><?= tr('Benutzername', 'Username') ?></label><input id="name" name="name" value="<?= e($fixed ?: typed('name')) ?>"<?= $fixed === '' ? '' : ' readonly' ?> required<?= $new ? ' maxlength="20"' : ' maxlength="100"' ?> autocomplete="username" autocapitalize="none" spellcheck="false"></div>
<?php }

function ownField(string $id, string $label, bool $new, string $name = 'password'): void
{ ?>
<div class="field"><label for="<?= $id ?>"><?= $label . ($new ? tr(', mindestens 8 Zeichen', ', at least 8 characters') : '') ?></label><input id="<?= $id ?>" name="<?= $name ?>" type="password"<?= $new ? ' minlength="8" maxlength="72"' : '' ?> required autocomplete="<?= $new ? 'new' : 'current' ?>-password"></div>
<?php }

/** Signing in and signing up, one next to the other. */
function guestForms(bool $up): void
{ ?>
<nav class="tabs" aria-label="<?= tr('Konto', 'Account') ?>"><a href="<?= e(here()) ?>"<?= $up ? '' : ' aria-current="page"' ?>><?= tr('Anmelden', 'Sign in') ?></a><a href="<?= e(here('up')) ?>"<?= $up ? ' aria-current="page"' : '' ?>><?= tr('Konto anlegen', 'Create account') ?></a></nav>
<form method="post" action="<?= e(here($up ? 'up' : '')) ?>"><?php nameField($up); ownField('own', tr('Passwort', 'Password'), $up);
    if ($up) { ?><input class="trap" name="website" autocomplete="off" tabindex="-1" aria-hidden="true"><?php } ?>
<button class="button" name="do" value="<?= $up ? 'up' : 'account' ?>"><?= $up ? tr('Konto anlegen', 'Create account') : tr('Anmelden', 'Sign in') ?></button></form>
<p class="quiet"><?= $up ? tr('Merk dir dein Passwort gut. Es gibt keine E-Mail-Adresse, um es zurückzusetzen.', 'Remember your password well. There is no email address to reset it with.') . (in_array('datenschutz', legalPages(), true) ? ' <a href="/datenschutz/">Datenschutz</a>' : '')
        : tr('Passwort vergessen? Aaron kann dir einen neuen Link schicken.', 'Forgot your password? Ask Aaron for a new link.') ?></p>
<?php }

/** Everyone's profile looks the same: who it is on the left, then the world map, the pages and the settings. $settings prints the rows of the last part. */
function profilePage(array $all, string $id, ?string $problem, ?string $done, array $pages, callable $settings, string $goOn = ''): void
{
    page(tr('Profil', 'Profile'), function () use ($all, $id, $problem, $done, $pages, $settings, $goOn) {
        $a = $all['accounts'][$id];
        $known = countriesKnown($id); ?>
<section class="ask" data-me="<?= e($a['name']) ?>"><div><h1><?= tr('Profil', 'Profile') ?></h1>
<div class="person"><span class="face-of fig" aria-hidden="true"><?= e(mb_strtoupper(mb_substr($a['name'], 0, 1))) ?></span><p><b class="fig"><?= e($a['name']) ?></b><small><?= tr('Dabei seit', 'Here since') ?> <?= date('d.m.Y', $a['made']) ?></small></p></div></div>
<div class="ways"><?php notice($problem); notice($done, 'status');
        if ($goOn !== '') { ?><p><a class="button" href="<?= e($goOn) ?>">Continue</a></p><?php } ?>
<div class="known"><h2><?= tr('Weltkarte', 'World map') ?></h2><p><b class="fig"><?= num($known) ?></b> <span class="quiet"><?= tr('von 196 Ländern sitzen', 'of 196 countries learned') ?></span></p><progress max="196" value="<?= $known ?>" aria-hidden="true"></progress>
<a class="button soft" href="/weltkarte/"><?= $known ? tr('Weiterlernen', 'Keep learning') : tr('Loslegen', 'Start learning') ?></a></div>
<div><h2><?= tr('Deine Seiten', 'Your pages') ?></h2><ul class="lines"><?php foreach ($pages as $to => $name) { ?><li><a href="<?= $to ?>"><?= e($name) ?></a></li><?php } ?></ul></div>
<div><h2><?= tr('Einstellungen', 'Settings') ?></h2><div class="lines"><?php $settings($a) ?>
<form method="post" action="<?= e(here()) ?>"><button name="do" value="out"><?= tr('Abmelden', 'Sign out') ?></button></form></div></div></div></section>
<?php }, null, '/signin/signin');
}

/** The settings of an account: its password, and deleting it. */
function ownSettings(array $a): void
{ ?>
<details<?= typed('do') === 'own-new' ? ' open' : '' ?>><summary><?= tr('Passwort', 'Password') ?><span><?= tr('Ändern', 'Change') ?></span></summary><form method="post" action="<?= e(here()) ?>"><input class="trap" name="user" value="<?= e($a['name']) ?>" autocomplete="username" tabindex="-1" aria-hidden="true" readonly>
<?php ownField('old', tr('Dein jetziges Passwort', 'Your password now'), false, 'old'); ownField('new', tr('Neues Passwort', 'New password'), true) ?>
<p class="quiet"><?= tr('Deine anderen Geräte sind danach abgemeldet.', 'Your other devices are then signed out.') ?></p><button class="button" name="do" value="own-new"><?= tr('Passwort ändern', 'Change password') ?></button></form></details>
<details<?= typed('do') === 'own-gone' ? ' open' : '' ?>><summary><?= tr('Konto löschen', 'Delete account') ?></summary><form method="post" action="<?= e(here()) ?>"><p class="quiet"><?= tr('Das löscht dein Konto und deinen Fortschritt auf der Weltkarte. Es lässt sich nicht rückgängig machen.', 'This deletes your account and your progress on the world map. It cannot be undone.') ?></p>
<?php ownField('gone', tr('Dein Passwort', 'Your password'), false, 'old') ?>
<button class="button line" name="do" value="own-gone"><?= tr('Konto löschen', 'Delete account') ?></button></form></details>
<?php }

/** What an invitation opens: a new account, or a new password for one that exists. */
function invitePage(?string $problem): void
{
    $all = people();
    $for = invitation($all)['for'];
    $name = $for === null ? '' : $all['accounts'][$for]['name'];
    page(tr('Dein Konto', 'Your account'), function () use ($problem, $name) { ?>
<section class="ask"><div><h1><?= $name === '' ? tr('Leg dein Konto an', 'Create your account') : tr('Neues Passwort für ', 'New password for ') . e($name) ?></h1>
<p class="quiet"><?= $name === '' ? tr('Dein Fortschritt ist dann auf jedem Gerät da, auf dem du dich anmeldest.', 'Your progress is then on every device where you sign in.') : tr('Deine anderen Geräte sind danach abgemeldet.', 'Your other devices are then signed out.') ?></p></div>
<div class="ways"><?php notice($problem) ?><form method="post" action="<?= e(here()) ?>"><input type="hidden" name="key" value="<?= e(key48()) ?>"><?php nameField(true, $name); ownField('own', tr('Passwort', 'Password'), true) ?>
<button class="button" name="do" value="join"><?= $name === '' ? tr('Konto anlegen', 'Create account') : tr('Passwort speichern', 'Save password') ?></button></form></div></section>
<?php }, null, '/signin/signin');
}

/** Changes the password of an account, or deletes the account. */
function changeOwn(string $do): void
{
    $id = me(people());
    if ($id === '') throw new Problem(tr('Du bist nicht mehr angemeldet.', 'You are no longer signed in.'));
    checkOwn($id, is_string($_POST['old'] ?? null) ? $_POST['old'] : '');
    if ($do === 'own-gone') {
        changePeople(function (array &$all) use ($id) { removeAccount($all, $id); });
        leaveAccount();
        leave(here('gone'));
    }
    $hash = newPassword(is_string($_POST['password'] ?? null) ? $_POST['password'] : '', people()['accounts'][$id]['name']);
    changePeople(function (array &$all) use ($id, $hash) {
        if (!isset($all['accounts'][$id])) throw new Problem(tr('Dieses Konto gibt es nicht mehr.', 'This account no longer exists.'));
        $all['accounts'][$id] = ['hash' => $hash, 'devices' => []] + $all['accounts'][$id];
        dropLinks($all, $id);
        welcome($all['accounts'][$id]);
    });
    leave(here('changed'));
}

/** Does someone want a page that belongs to Aaron alone? Then his own ways in come first. */
function wantsAarons(): bool { return preg_match('~^/(admin|write|subscriptions|coaching/desk)/~', wanted()) === 1; }

function lockedPage(array $config, ?string $problem): void
{
    $all = people();
    $id = me($all);
    $page = wantedPage();
    if ($id !== '') {
        $why = $page !== '' ? (PAGES + PRIVATE_PAGES)[$page] . ' is not open to your account. Ask Aaron if you need it.' : (in_array(wanted(), ['/admin/', '/subscriptions/'], true) ? 'That page is only for Aaron.' : null);
        $pages = ['/running/' => tr('Laufen', 'Running')];
        foreach (PAGES + PRIVATE_PAGES as $p => $name) if (in_array($p, $all['accounts'][$id]['pages'] ?? [], true)) $pages[pageAddress($p)] = $name;
        profilePage($all, $id, $problem ?? $why, isset($_GET['changed']) ? tr('Dein Passwort ist geändert.', 'Your password is changed.') : null, $pages, 'ownSettings');
        return;
    }
    if (!wantsAarons() || in_array(typed('do'), ['account', 'up'], true) || isset($_GET['up'])) {
        $up = isset($_GET['up']);
        page($up ? tr('Konto anlegen', 'Create account') : tr('Anmelden', 'Sign in'), function () use ($config, $problem, $page, $up) { ?>
<section class="ask"><div><h1><?= $up ? tr('Leg dein Konto an', 'Create your account') : tr('Anmelden', 'Sign in') ?></h1>
<p class="quiet"><?= $page !== '' ? 'Aaron opens this page only to some people.' : (wanted() === '/running/' ? 'My runs are open to everyone with an account.' : ($up ? tr('Du brauchst nur einen Benutzernamen und ein Passwort. Dein Fortschritt auf der Weltkarte ist dann auf allen deinen Geräten.', 'All you need is a username and a password. Your progress on the world map is then on all your devices.') : tr('Mit deinem Konto auf aaronlab.de.', 'With your account on aaronlab.de.'))) ?></p></div>
<div class="ways"><?php notice($problem); notice(isset($_GET['gone']) ? tr('Dein Konto ist gelöscht.', 'Your account is deleted.') : null, 'status'); mailedNotice(); guestForms($up) ?>
<details class="aaron"<?= $problem && !in_array(typed('do'), ['account', 'up'], true) ? ' open' : '' ?>><summary><?= tr('Bist du Aaron?', 'Are you Aaron?') ?></summary><?php aaronPart($config, false) ?></details></div></section>
<?php   }, null, '/signin/signin');
        return;
    }
    $set = isset($config['password']);
    page('Sign in', function () use ($config, $problem, $set) {
        $why = !$set ? 'There is no password yet. Open your private link once to choose one.'
            : 'These pages are private. This device then stays signed in.'; ?>
<section class="ask"><div><h1><?= $set ? 'Sign in' : 'Your pages are locked' ?></h1><p class="quiet"><?= $why ?></p></div>
<div class="ways"><?php notice($problem); mailedNotice();
    aaronPart($config, true) ?>
<details><summary>I have an account</summary><?php guestForms(false) ?></details></div></section>
<?php }, null, '/signin/signin');
}

function mailedNotice(): void { notice(isset($_GET['mailed']) ? 'The link is on its way to your email address. It works for one hour.' : null, 'status'); }

/** Aaron's own ways in. $first: for a page that only he can open. Otherwise the form for everyone is above, and takes his password too. */
function aaronPart(array $config, bool $first): void
{
    $set = isset($config['password']);
    if (!$first) { ?><p class="quiet">Sign in above with your username and password<?= empty($config['passkeys']) ? '' : ', or use a shorter way' ?>.</p><?php }
    if ($set && !empty($config['passkeys'])) faceForm('face', $config);
    if ($set && $first) { ?>
<form method="post" action="<?= e(here()) ?>"><?php passwordField('Password', false) ?>
<button class="button<?= empty($config['passkeys']) ? '' : ' soft' ?>" name="do" value="enter">Sign in<?= empty($config['passkeys']) ? '' : ' with password' ?></button></form><?php }
    if ($config['mail'] !== '') { ?><form method="post" action="<?= e(here()) ?>" class="small"><button name="do" value="mail"><?= $set ? 'I forgot my password' : 'Email me a link' ?></button></form><?php }
}

/** Aaron's profile: the same as everyone's, with his private pages and Face ID. */
function accountPage(array $config, ?string $problem): void
{
    $id = ownAccount();
    define('OPEN', true);
    profilePage(people(), $id, $problem, isset($_GET['added']) ? 'That worked. Next time you can sign in without your password.' : null,
        ['/coaching/desk/' => 'Coaching desk', '/running/' => 'Running', '/write/' => 'Write', '/subscriptions/' => 'Subscriptions', '/admin/' => 'Admin'],
        function () use ($config) { $keys = $config['passkeys'] ?? []; ?>
<details class="face"<?= typed('do') === 'remove' || typed('do') === 'add' ? ' open' : '' ?>><summary><span data-way>Face ID</span><span data-state></span></summary><div>
<p class="quiet" data-none>This browser cannot sign you in without your password.</p>
<p class="quiet" data-can hidden>Sign in with <span data-way>Face ID</span> instead of your password. Apple’s Passwords app shares it with your other Apple devices if iCloud Keychain is on.</p>
<p class="quiet" data-on hidden><span data-way>Face ID</span> is on for this device.</p>
<?php faceForm('add', $config);
        if ($keys) { ?><ul class="devices"><?php foreach ($keys as $key => $k) { ?><li><span><?= e($k['name']) ?> <small>since <?= date('d.m.Y', $k['made']) ?></small></span>
<form method="post" action="<?= e(here()) ?>" class="small"><input type="hidden" name="id" value="<?= e((string) $key) ?>"><button name="do" value="remove" aria-label="Remove <?= e($k['name']) ?>">Remove</button></form></li><?php } ?></ul><?php } ?></div></details>
<details><summary>Password<span>Change</span></summary><form method="post" action="<?= e(here()) ?>"><p class="quiet">All other devices are then signed out, and you turn on Face ID or Touch ID again. Only the old private link of Write keeps working.</p>
<?php passwordField('New password, at least 10 characters', true) ?><button class="button" name="do" value="choose">Change password</button></form></details>
<?php   }, wanted());
}

/** Signs Aaron in with his password. */
function enterOwner(array $config): void
{
    limited(['enter-' . visitor() => 10], 900, tr('Zu viele Versuche. Bitte warte 15 Minuten.', 'Too many tries. Please wait 15 minutes.'));
    if (!isset($config['password']) || !password_verify(is_string($_POST['password'] ?? null) ? $_POST['password'] : '', $config['password'])) throw new Problem(typed('do') === 'account' ? tr('Name oder Passwort stimmt nicht.', 'The name or the password is not right.') : 'This password is not right.');
    silence();
    signIn($config);
    leave(here('new'));
}

/** Is this Aaron's username? Password managers know his password under "aaronlab". */
function isOwnerName(string $name): bool
{
    $all = people();
    $id = ownId($all);
    return same($name, 'aaronlab') || ($id !== '' && same($name, $all['accounts'][$id]['name']));
}

run(function () {
    if (isset($_GET['question'])) { header('Content-Type: text/plain; charset=utf-8'); echo question(); return; }
    $config = config();
    $do = typed('do');
    $key = key48();
    $problem = null;
    try {
        if ($do === 'account' && isOwnerName(line('name', 100))) enterOwner($config);
        if ($do === 'account') {
            enterAccount(line('name', 100), is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
            leave(here());
        }
        if ($do === 'up') {
            [$id] = signUp(line('name', 100), is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
            visited('/signin/', true, $id);
            leave(here());
        }
        if ($do === 'invite') { invitePage(null); return; }
        if ($do === 'join') {
            $id = joinIn(line('name', 20), is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
            visited('/signin/', true, $id);
            leave(wanted() ?: '/weltkarte/');
        }
        if ($do === 'own-new' || $do === 'own-gone') changeOwn($do);
        if ($do === 'out') { signOut(); leaveAccount(); leave(here('out')); }   // of everything on this device, also an account
        if ($do === 'open') {
            if (mayChoose($config, $key)) { choosePage($config, null, $key); return; }
            throw new Problem('This link no longer works.' . (isset($config['password']) ? ' Please sign in with your password.' : ''));
        }
        if ($do === 'choose') choose($key);
        if ($do === 'face' && isset($config['password'])) { $new = usePasskey(); silence(); signIn($new); leave(wanted() ?: '/signin/'); }
        if ($do === 'enter' && isset($config['password'])) enterOwner($config);
        if ($do === 'mail' && $config['mail'] !== '') mailLink($config);
        if (isCoach($config) && isset($config['password'])) {
            if ($do === 'add') { addPasskey(); leave(here('added')); }
            if ($do === 'remove') { removePasskey(typed('id')); leave(here('new')); }
        }
    } catch (Problem $p) { $problem = $p->getMessage(); }
    // The link still works, so the form comes back
    if ($do === 'join') try { invitePage($problem); return; } catch (Problem $p) { $problem = $p->getMessage(); }
    if ($do === 'choose' && (isCoach($config) || mayChoose($config, $key))) { choosePage($config, $problem, $key); return; }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') visited('/signin/');
    if (!isCoach($config)) {
        // Signed in with an account, and the page is open to it
        if (!$problem && ($page = wantedPage()) !== '' && me(people()) !== '' && mayOpen($page)) {
            if ($page === 'write') tellWrite(people());   // it keeps its own list, which may be older after going back to a backup
            leave(wanted());
        }
        // These two are open to every account
        if (!$problem && in_array(wanted(), ['/weltkarte/', '/running/'], true) && me(people()) !== '') leave(wanted());
        lockedPage($config, $problem);
        return;
    }
    // Devices from before there was a password choose one first
    if (!isset($config['password'])) { choosePage($config, $problem, ''); return; }
    signIn($config);   // another 400 days
    // After the password, the profile first offers Face ID. The two pages for everyone open right away
    if (wanted() !== '' && !$problem && (in_array(wanted(), ['/weltkarte/', '/running/'], true) || (!isset($_GET['new']) && !isset($_GET['added'])))) leave(wanted());
    accountPage($config, $problem);
});
