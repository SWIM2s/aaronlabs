<?php
// The accounts of other people, and which pages they may open. Used by the world map (konto.php), the sign-in, the
// admin panel and every page that can be closed. Needs ../coaching/lib.php, except for PAGES, isClosed() and closing.
// Aaron himself is not an account: he signs in at /signin/ and may always open everything.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const PEOPLE = '/welt';          // accounts and invitations. The progress of each is in /welt-<id>
const COOKIE = 'welt-konto';

// Pages that are open to everyone until Aaron closes them. The name is the folder. Add a new one to .htaccess too
const PAGES = ['chess' => 'Chess', 'travels' => 'Travels', 'research' => 'Research', 'coaching' => 'Coaching form', 'hiestand' => 'Atelier Hiestand', 'brand' => 'Brand guideline'];
// Pages that are private until Aaron opens them to someone. Running is missing on purpose: Strava only allows it to be shown to Aaron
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

/** The id of the account this device is signed in to, or an empty text. */
function me(array $all): string
{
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
    return changePeople(function (array &$all) use ($found, $hash, $wrong) {
        // The password may have changed a moment ago
        if (($all['accounts'][$found]['hash'] ?? '') !== $hash) throw new Problem($wrong);
        welcome($all['accounts'][$found]);
        return [$found, $all];
    });
}

function leaveAccount(): void
{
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
