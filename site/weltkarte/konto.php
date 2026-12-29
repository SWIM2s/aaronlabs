<?php
// Accounts for the world map page: a name, a password and the learning progress of each person.
// They have nothing to do with the sign-in of Aaron's private pages: another cookie, valid only below /weltkarte/.
// Only an invitation makes an account. Aaron creates invitations on a device that is signed in at /signin/.
// Everything is kept in the private folder of the coaching section on the server, encrypted and in its daily backup.
//   GET                who is signed in here, with the progress
//   POST do=…          see below. Answers are JSON; {"problem": "…"} is shown to the person
declare(strict_types=1);
const LANGUAGE = 'de';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/live.php';

const PEOPLE = '/welt';          // accounts and invitations. The progress of each is in /welt-<id>
const COOKIE = 'welt-konto';
const PAUSES = [0, 1, 3, 7, 16, 35, 90];   // the same as PAUSE in stand.js
const LEVEL = '[1-6a-f][0-9a-z]{3}';

function people(): array { return (load(PEOPLE) ?? []) + ['accounts' => [], 'invites' => []]; }

/** Changes the accounts, one request at a time. */
function changePeople(callable $edit)
{
    return locked(function () use ($edit) {
        $all = people();
        $result = $edit($all);
        save(PEOPLE, $all);
        return $result;
    });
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

/** Signs this device in. Goes into changePeople(). */
function welcome(array &$account): void
{
    $key = bin2hex(random_bytes(24));
    $old = hash('sha256', cookie(COOKIE));
    $account['devices'] = array_filter($account['devices'], fn($until, $print) => $until > time() && $print !== $old, ARRAY_FILTER_USE_BOTH);
    $account['devices'] = array_slice($account['devices'], -19, null, true) + [hash('sha256', $key) => time() + 400 * 86400];
    remember(COOKIE, $key, '/weltkarte/');
}

function progress(string $id): string { return (load("/welt-$id") ?? [])['stand'] ?? ''; }

function sent(string $name): string
{
    $text = is_string($_POST[$name] ?? null) ? $_POST[$name] : '';
    if (!preg_match('/^(-|' . LEVEL . ')*$/D', $text) || strlen($text) > 3000) throw new Problem('Dieser Lernstand ist nicht lesbar.');
    return $text;
}

/** Two states of one person: for each country, the one practised last counts. On the same day a mistake counts more. The same as "mische" in stand.js. */
function merge(string $a, string $b): string
{
    $parts = fn(string $s) => preg_match_all('/-|' . LEVEL . '/', $s, $m) ? $m[0] : [];
    $rank = function (string $p): int {
        if ($p === '-') return PHP_INT_MIN;
        $day = intval(substr($p, 1), 36);
        return ctype_digit($p[0]) ? ($day - PAUSES[(int) $p[0]]) * 100 + (int) $p[0] : ($day - 1) * 100 + 50 - (ord($p[0]) - 96);
    };
    [$a, $b] = [$parts($a), $parts($b)];
    $out = [];
    for ($i = 0; $i < max(count($a), count($b)); $i++) {
        [$x, $y] = [$a[$i] ?? '-', $b[$i] ?? '-'];
        $out[] = $rank($x) >= $rank($y) ? $x : $y;
    }
    return implode('', $out);
}

function password(): string
{
    $password = $_POST['passwort'] ?? '';
    if (!is_string($password) || mb_strlen($password) < 8) throw new Problem('Das Passwort braucht mindestens 8 Zeichen.');
    if (strlen($password) > 72) throw new Problem('Das Passwort ist zu lang.');
    return password_hash($password, PASSWORD_DEFAULT);
}

/** An invitation that still works: null for a new account, or the id of an account that gets a new password. */
function invitation(array $all): array
{
    $invite = $all['invites'][hash('sha256', key48())] ?? null;
    if (!$invite || $invite['until'] < time() || ($invite['for'] !== null && !isset($all['accounts'][$invite['for']]))) {
        throw new Problem('Dieser Link gilt nicht mehr. Lass dir bitte einen neuen schicken.');
    }
    return $invite;
}

function same(string $a, string $b): bool { return mb_strtolower($a) === mb_strtolower($b); }

/** Takes back the links for one account, or with null those for new accounts. */
function dropLinks(array &$all, ?string $id): void
{
    $all['invites'] = array_filter($all['invites'], fn($i) => $i['for'] !== $id);
}

function removeAccount(array &$all, string $id): void
{
    unset($all['accounts'][$id]);
    dropLinks($all, $id);
    @unlink(store("/welt-$id"));
}

function state(array $all, string $id): array
{
    return ['id' => $id, 'name' => $all['accounts'][$id]['name'], 'stand' => progress($id)];
}

function answer(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
}

function handle(): array
{
    $do = $_SERVER['REQUEST_METHOD'] === 'POST' ? typed('do') : '';
    $boss = isCoach(config());

    if ($do === 'einladung') {   // what a link is for
        $for = invitation(people())['for'];
        return ['name' => $for === null ? null : people()['accounts'][$for]['name']];
    }
    if ($do === 'anlegen') {
        limited(['welt-neu-' . visitor() => 30], 900, 'Zu viele Versuche. Bitte warte 15 Minuten.');
        $new = invitation(people())['for'] === null;
        $name = line('name', 20);
        if ($new && !preg_match('/[\p{L}\p{N}\p{S}]/u', $name)) throw new Problem('Bitte gib einen Namen ein.');
        $hash = password();
        return changePeople(function (array &$all) use ($name, $hash) {
            $id = invitation($all)['for'];
            if ($id === null) {
                foreach ($all['accounts'] as $a) if (same($a['name'], $name)) throw new Problem('Diesen Namen gibt es schon. Nimm bitte einen anderen.');
                $id = bin2hex(random_bytes(4));
                $all['accounts'][$id] = ['name' => $name, 'made' => time()];
            }
            // A new password signs out all other devices and ends all older links for this account
            $all['accounts'][$id] = ['hash' => $hash, 'devices' => []] + $all['accounts'][$id];
            unset($all['invites'][hash('sha256', key48())]);
            dropLinks($all, (string) $id);
            welcome($all['accounts'][$id]);
            return ['ich' => state($all, (string) $id)];
        });
    }
    if ($do === 'anmelden') {
        limited(['welt-' . visitor() => 10, 'welt-all' => 200], 900, 'Zu viele Versuche. Bitte warte 15 Minuten.');
        $name = line('name', 100);
        $password = is_string($_POST['passwort'] ?? null) ? $_POST['passwort'] : '';
        $found = '';
        $accounts = people()['accounts'];
        foreach ($accounts as $id => $a) if (same($a['name'], $name)) $found = (string) $id;
        // Without an account the check runs all the same and takes just as long, so nobody can find out which names exist
        $hash = ($accounts[$found] ?? reset($accounts) ?: ['hash' => ''])['hash'];
        if (!password_verify($password, $hash) || $found === '') throw new Problem('Name oder Passwort stimmt nicht.');
        return changePeople(function (array &$all) use ($found, $hash) {
            // The password may have changed a moment ago
            if (($all['accounts'][$found]['hash'] ?? '') !== $hash) throw new Problem('Name oder Passwort stimmt nicht.');
            welcome($all['accounts'][$found]);
            return ['ich' => state($all, $found)];
        });
    }
    if ($do === 'abmelden') {
        if (me(people()) !== '') changePeople(function (array &$all) {
            foreach ($all['accounts'] as &$a) unset($a['devices'][hash('sha256', cookie(COOKIE))]);
        });
        remember(COOKIE, '', '/weltkarte/');
        return ['ich' => null];
    }

    // Aaron's own part
    if (in_array($do, ['liste', 'einladen', 'zurueckziehen', 'entfernen'], true)) {
        if (!$boss) { http_response_code(403); throw new Problem('Das geht nur, wenn Aaron angemeldet ist.'); }
        $id = typed('id');
        if ($do === 'einladen') {
            $key = bin2hex(random_bytes(24));
            changePeople(function (array &$all) use ($key, $id) {
                if ($id !== '' && !isset($all['accounts'][$id])) throw new Problem('Dieses Konto gibt es nicht mehr.');
                $all['invites'] = array_filter($all['invites'], fn($i) => $i['until'] > time());
                if ($id !== '') dropLinks($all, $id);
                if (count($all['invites']) >= 50) throw new Problem('Es sind schon sehr viele Einladungen offen.');
                $all['invites'][hash('sha256', $key)] = ['until' => time() + 14 * 86400, 'for' => $id === '' ? null : $id];
            });
            return ['key' => $key];
        }
        if ($do === 'entfernen') changePeople(function (array &$all) use ($id) { if (isset($all['accounts'][$id])) removeAccount($all, $id); });
        if ($do === 'zurueckziehen') changePeople(function (array &$all) { dropLinks($all, null); });
        $list = [];
        foreach (people()['accounts'] as $key => $a) $list[] = ['id' => (string) $key, 'name' => $a['name']];
        $open = array_filter(people()['invites'], fn($i) => $i['for'] === null && $i['until'] > time());
        return ['konten' => $list, 'offen' => count($open)];
    }

    $all = people();
    $id = me($all);
    if ($do === '') {
        // Another 400 days, at most once a month
        $print = hash('sha256', cookie(COOKIE));
        if ($id !== '' && $all['accounts'][$id]['devices'][$print] < time() + 370 * 86400) {
            changePeople(function (array &$all) use ($id, $print) { if (isset($all['accounts'][$id]['devices'][$print])) $all['accounts'][$id]['devices'][$print] = time() + 400 * 86400; });
            remember(COOKIE, cookie(COOKIE), '/weltkarte/');
        }
        return ['ich' => $id === '' ? null : state($all, $id), 'chef' => $boss];
    }
    // The page says whose progress it sends, in case someone else signed in here in another tab
    if ($id === '' || typed('id') !== $id) { http_response_code(401); throw new Problem('Du bist nicht mehr angemeldet.'); }
    if ($do === 'sichern') {
        $new = sent('stand');
        return locked(function () use ($id, $new) {
            if (!isset(people()['accounts'][$id])) { http_response_code(401); throw new Problem('Dieses Konto gibt es nicht mehr.'); }
            $stand = merge(progress($id), $new);
            save("/welt-$id", ['stand' => $stand]);
            return ['stand' => $stand];
        });
    }
    if (strncmp($do, 'live', 4) === 0) return live($do, $id, $all['accounts'][$id]['name']);
    if ($do === 'loeschen') {
        changePeople(function (array &$all) use ($id) { removeAccount($all, $id); });
        remember(COOKIE, '', '/weltkarte/');
        return ['ich' => null];
    }
    throw new Problem('Das kennt diese Seite nicht.');
}

run(function () {
    try { answer(handle()); } catch (Problem $p) { answer(['problem' => $p->getMessage()], http_response_code() >= 400 ? http_response_code() : 400); }
});
