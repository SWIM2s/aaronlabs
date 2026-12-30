<?php
// The accounts of other people, and which pages they may open. Used by the world map (konto.php), the sign-in, the
// admin panel and every page that can be closed. Needs ../coaching/lib.php, except for PAGES, isClosed() and closing.
// Aaron has one of these accounts too, for the world map ("owner"). It has no password of its own: his sign-in at /signin/ opens it, and everything else.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const PEOPLE = '/welt';          // accounts and invitations. The progress of each is in /welt-<id>
const COOKIE = 'welt-konto';
const PUSH_COOKIE = 'lab-push';   // tells which notifications belong to this device

// Pages that are open to everyone until Aaron closes them. The name is the folder. Add a new one to .htaccess too
const PAGES = ['chess' => 'Chess', 'travels' => 'Travels', 'research' => 'Research', 'coaching' => 'Coaching form', 'hiestand' => 'Atelier Hiestand', 'brand' => 'Brand guideline'];
// Pages that are private until Aaron opens them to someone. Running is missing on purpose: it is open to every account
const PRIVATE_PAGES = ['desk' => 'Coaching desk', 'write' => 'Write'];

// ---------- Closed pages ----------
// A closed page has an empty file in closed/. The web server looks for it (.htaccess) and then hands every file of that page to page.php.

function isClosed(string $page): bool { return is_file(__DIR__ . "/closed/$page"); }

function closePage(string $page, bool $closed): void
{
    if (!isset(PAGES[$page]) || isClosed($page) === $closed) return;
    $dir = __DIR__ . '/closed';
    if (!is_dir($dir)) { mkdir($dir); chmod($dir, 0755); }
    $ok = $closed ? touch("$dir/$page") && chmod("$dir/$page", 0644) : unlink("$dir/$page");
    clearstatcache();
    if (!$ok) throw new RuntimeException("Could not open or close $page");
}

/** May this device open this page? */
function mayOpen(string $page): bool
{
    if (isset(PAGES[$page]) && !isClosed($page)) return true;
    if (isCoach(config())) return true;
    $all = people();
    $id = me($all);
    return $id !== '' && in_array($page, $all['accounts'][$id]['pages'] ?? [], true);
}

/** The address of a page. */
function pageAddress(string $page): string { return $page === 'desk' ? '/coaching/desk/' : "/$page/"; }

// ---------- Accounts ----------

function people(): array { return (load(PEOPLE) ?? []) + ['accounts' => [], 'invites' => []]; }

/** Changes the accounts, one request at a time. */
function changePeople(callable $edit)
{
    return locked(function () use ($edit) {
        $all = people();
        $result = $edit($all);
        save(PEOPLE, $all);
        tellWrite($all);
        return $result;
    });
}

/** Write has its own storage. It only gets the fingerprints of the devices whose account may open it. */
function tellWrite(array $all): void
{
    $devices = [];
    foreach ($all['accounts'] as $a) if (in_array('write', $a['pages'] ?? [], true)) $devices += $a['devices'];
    $file = dirname(vault()['dir']) . '/write.php';
    $text = GUARD . json_encode((object) $devices);
    if ($devices ? @file_get_contents($file) !== $text : is_file($file)) write($file, $text);
}

/** The id of Aaron's own account, or an empty text before it exists. */
function ownId(array $all): string
{
    foreach ($all['accounts'] as $id => $a) if (!empty($a['owner'])) return (string) $id;
    return '';
}

/** Gives Aaron's sign-in its account, once. The account he was invited to for the world map becomes it and keeps its progress.
 *  Its own password and devices end, because from then on his sign-in opens it. Only call it on a device where he is signed in. */
function ownAccount(): string
{
    if (($id = ownId(people())) !== '') return $id;
    return changePeople(function (array &$all) {
        if (($id = ownId($all)) !== '') return $id;
        $his = array_filter($all['accounts'], fn($a) => empty($a['self']) && preg_match('/^aaron\b/iu', $a['name']));
        // If there are several: the one this device uses, then the one with exactly his name
        $print = hash('sha256', cookie(COOKIE));
        uasort($his, fn($a, $b) => [isset($b['devices'][$print]), same($b['name'], 'Aaron')] <=> [isset($a['devices'][$print]), same($a['name'], 'Aaron')]);
        $id = $his ? (string) array_key_first($his) : newId();
        $all['accounts'][$id] = ['owner' => true, 'hash' => '', 'devices' => []] + ($all['accounts'][$id] ?? ['name' => 'Aaron', 'made' => time()]);
        dropLinks($all, $id);
        return $id;
    });
}

/** The id of the account this device is signed in to, or an empty text. Aaron's sign-in comes before any other. */
function me(array $all): string
{
    if (($id = ownId($all)) !== '' && isCoach(config())) return $id;
    $key = cookie(COOKIE);
    if ($key === '') return '';
    $print = hash('sha256', $key);
    foreach ($all['accounts'] as $id => $a) if (($a['devices'][$print] ?? 0) > time()) return (string) $id;
    return '';
}

/** Hands the cookie to the browser. It used to be valid only below /weltkarte/, so that older one goes away. */
function rememberMe(string $key): void
{
    remember(COOKIE, '', '/weltkarte/');
    remember(COOKIE, $key, '/');
}

/** Signs this device in. Goes into changePeople(). */
function welcome(array &$account): void
{
    $key = bin2hex(random_bytes(24));
    $old = hash('sha256', cookie(COOKIE));
    $account['devices'] = array_filter($account['devices'], fn($until, $print) => $until > time() && $print !== $old, ARRAY_FILTER_USE_BOTH);
    $account['devices'] = array_slice($account['devices'], -19, null, true) + [hash('sha256', $key) => time() + 400 * 86400];
    rememberMe($key);
}

function same(string $a, string $b): bool { return mb_strtolower($a) === mb_strtolower($b); }

/** Signs in with a name and a password. Returns the id and all accounts. */
function enterAccount(string $name, string $password): array
{
    limited(['welt-' . visitor() => 10, 'welt-all' => 200], 900, tr('Zu viele Versuche. Bitte warte 15 Minuten.', 'Too many tries. Please wait 15 minutes.'));
    $wrong = tr('Name oder Passwort stimmt nicht.', 'The name or the password is not right.');
    $found = '';
    $accounts = people()['accounts'];
    foreach ($accounts as $id => $a) if (same($a['name'], $name)) $found = (string) $id;
    // Without an account the check runs all the same and takes just as long, so nobody can find out which names exist
    $hash = ($accounts[$found] ?? reset($accounts) ?: ['hash' => ''])['hash'];
    if (!password_verify($password, $hash) || $found === '') throw new Problem($wrong);
    silence();
    return changePeople(function (array &$all) use ($found, $hash, $wrong) {
        // The password may have changed a moment ago
        if (($all['accounts'][$found]['hash'] ?? '') !== $hash) throw new Problem($wrong);
        welcome($all['accounts'][$found]);
        return [$found, $all];
    });
}

/** A password for an account. Returns what is saved of it. */
function newPassword(string $password, string $name = ''): string
{
    if (mb_strlen($password) < 8) throw new Problem(tr('Das Passwort braucht mindestens 8 Zeichen.', 'The password needs at least 8 characters.'));
    if (strlen($password) > 72) throw new Problem(tr('Das Passwort ist zu lang.', 'The password is too long.'));
    // The first ones that programs try
    if (preg_match('/^(.)\1*$|^(12345678\d*|87654321|passwor[dt]\d*|qwert[zy]ui?o?p?\d*|iloveyou|abcdefgh|hallo123|11223344)$/iD', $password) || ($name !== '' && same($password, $name))) throw new Problem(tr('Dieses Passwort ist zu leicht zu erraten.', 'This password is too easy to guess.'));
    return password_hash($password, PASSWORD_DEFAULT);
}

/** Eight characters, as stand.js expects. The letter keeps PHP from turning it into a number. */
function newId(): string { return 'a' . substr(bin2hex(random_bytes(4)), 1); }

const MOST_ACCOUNTS = 300;   // so that programs cannot fill the server

/** Makes an account for someone without an invitation and signs this device in. It opens no private page until Aaron ticks one. */
function signUp(string $name, string $password): array
{
    // Forms filled in by programs: people do not see this field
    if (typed('website') !== '') throw new Problem(tr('Das hat nicht geklappt.', 'That did not work.'));
    limited(['up-try-' . visitor() => 30], 900, tr('Zu viele Versuche. Bitte warte 15 Minuten.', 'Too many tries. Please wait 15 minutes.'));
    if (!preg_match('/^[A-Za-z0-9ÄÖÜäöüß][A-Za-z0-9ÄÖÜäöüß._-]{2,19}$/uD', $name)) throw new Problem(tr('Der Name braucht 3 bis 20 Zeichen: Buchstaben, Ziffern, Punkt, Binde- oder Unterstrich.', 'The username needs 3 to 20 characters: letters, digits, dots, hyphens or underscores.'));
    // Nobody should pass for Aaron or the website
    if (preg_match('/^(a+ron|admin|support|system|root|coach|visitor|you)/i', str_replace(['.', '-', '_', '4', '0'], ['', '', '', 'a', 'o'], $name))) throw new Problem(tr('Dieser Name ist nicht möglich. Nimm bitte einen anderen.', 'This username is not possible. Please choose another one.'));
    $hash = newPassword($password, $name);
    $free = function (array $all) use ($name) {
        foreach ($all['accounts'] as $a) if (same($a['name'], $name)) throw new Problem(tr('Diesen Namen gibt es schon. Nimm bitte einen anderen.', 'This username is taken. Please choose another one.'));
        if (count($all['accounts']) >= MOST_ACCOUNTS) throw new Problem(tr('Gerade sind keine neuen Konten möglich.', 'New accounts are not possible at the moment.'));
    };
    $free(people());
    limited(['up-' . visitor() => 5, 'up-all' => 40], 86400, tr('Heute sind schon viele neue Konten entstanden. Bitte versuch es morgen wieder.', 'Many new accounts were made today. Please try again tomorrow.'));
    silence();
    return changePeople(function (array &$all) use ($name, $hash, $free) {
        $free($all);
        $id = newId();
        // "self": signed up without an invitation
        $all['accounts'][$id] = ['name' => $name, 'made' => time(), 'hash' => $hash, 'devices' => [], 'self' => true];
        welcome($all['accounts'][$id]);
        return [$id, $all];
    });
}

/** Is this the password of the account? */
function checkOwn(string $id, string $password): void
{
    limited(['own-' . $id => 10], 900, tr('Zu viele Versuche. Bitte warte 15 Minuten.', 'Too many tries. Please wait 15 minutes.'));
    if (!password_verify($password, people()['accounts'][$id]['hash'] ?? '')) throw new Problem(tr('Das Passwort stimmt nicht.', 'This password is not right.'));
}

/** An invitation that still works: null for a new account, or the id of an account that gets a new password. */
function invitation(array $all): array
{
    $invite = $all['invites'][hash('sha256', key48())] ?? null;
    if (!$invite || $invite['until'] < time() || ($invite['for'] !== null && !isset($all['accounts'][$invite['for']]))) {
        throw new Problem(tr('Dieser Link gilt nicht mehr. Lass dir bitte einen neuen schicken.', 'This link no longer works. Please ask Aaron for a new one.'));
    }
    return $invite;
}

/** Makes a link that works once, for 14 days. $id: the account that gets a new password, or an empty text for a new account. */
function invite(string $id): string
{
    $key = bin2hex(random_bytes(24));
    changePeople(function (array &$all) use ($key, $id) {
        if ($id !== '' && !isset($all['accounts'][$id])) throw new Problem('This account no longer exists.');
        if ($id !== '' && $id === ownId($all)) throw new Problem('This is your own account. You change its password in your profile.');
        $all['invites'] = array_filter($all['invites'], fn($i) => $i['until'] > time());
        if ($id !== '') dropLinks($all, $id);
        if (count($all['invites']) >= 50) throw new Problem('There are already very many open invitations.');
        $all['invites'][hash('sha256', $key)] = ['until' => time() + 14 * 86400, 'for' => $id === '' ? null : $id];
    });
    return $key;
}

/** Uses an invitation: makes the account, or saves the new password. Signs this device in. */
function joinIn(string $name, string $password): string
{
    limited(['welt-neu-' . visitor() => 30], 900, tr('Zu viele Versuche. Bitte warte 15 Minuten.', 'Too many tries. Please wait 15 minutes.'));
    if (invitation(people())['for'] === null && !preg_match('/[\p{L}\p{N}\p{S}]/u', $name)) throw new Problem(tr('Bitte gib einen Namen ein.', 'Please enter a username.'));
    $hash = newPassword($password, $name);
    silence();
    return changePeople(function (array &$all) use ($name, $hash) {
        $id = invitation($all)['for'];
        if ($id === null) {
            foreach ($all['accounts'] as $a) if (same($a['name'], $name)) throw new Problem(tr('Diesen Namen gibt es schon. Nimm bitte einen anderen.', 'This username is taken. Please choose another one.'));
            $id = newId();
            $all['accounts'][$id] = ['name' => $name, 'made' => time()];
        }
        // A new password signs out all other devices and ends all older links for this account
        $all['accounts'][$id] = ['hash' => $hash, 'devices' => []] + $all['accounts'][$id];
        unset($all['invites'][hash('sha256', key48())]);
        dropLinks($all, (string) $id);
        welcome($all['accounts'][$id]);
        return (string) $id;
    });
}

/** Takes back the links for one account, or with null those for new accounts. */
function dropLinks(array &$all, ?string $id): void
{
    $all['invites'] = array_filter($all['invites'], fn($i) => $i['for'] !== $id);
}

function removeAccount(array &$all, string $id): void
{
    if ($id === ownId($all)) throw new Problem('This is your own account.');
    unset($all['accounts'][$id]);
    dropLinks($all, $id);
    @unlink(store("/welt-$id"));
}

/** Ends the notifications on this device, whoever turned them on (push.php). For signing out, and when someone else signs in here. */
function silence(): void
{
    if (cookie(PUSH_COOKIE) === '') return;
    $here = hash('sha256', cookie(PUSH_COOKIE));
    changePeople(function (array &$all) use ($here) {
        foreach ($all['accounts'] as &$a) if (isset($a['push'])) $a['push'] = array_filter($a['push'], fn($d) => $d['at'] !== $here);
    });
}

function leaveAccount(): void
{
    silence();
    if (me(people()) !== '') changePeople(function (array &$all) {
        foreach ($all['accounts'] as &$a) unset($a['devices'][hash('sha256', cookie(COOKIE))]);
    });
    remember(COOKIE, '', '/weltkarte/');
    remember(COOKIE, '', '/');
}

function progress(string $id): string { return (load("/welt-$id") ?? [])['stand'] ?? ''; }

/** How many countries someone knows: those on level 3 or higher, like "SITZT" in stand.js. After a mistake a level is a letter. */
function countriesKnown(string $id): int
{
    return preg_match_all('/([1-6a-f])[0-9a-z]{3}|-/', progress($id), $m) ? count(array_filter($m[1], fn($l) => $l !== '' && (ctype_digit($l) ? (int) $l : ord($l) - 96) >= 3)) : 0;
}
