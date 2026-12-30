<?php
// The learning progress of people with an account, and their live duels.
// Signing in, signing up and the profile are at /signin/, inviting and removing people in the admin panel. The accounts are in ../admin/accounts.php.
// Everything is kept in the private folder of the coaching section on the server, encrypted and in its daily backup.
//   GET                who is signed in here, with the progress
//   POST do=…          see below. Answers are JSON; {"problem": "…"} is shown to the person
declare(strict_types=1);
const LANGUAGE = 'de';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/../admin/accounts.php';
require __DIR__ . '/../admin/push.php';
require __DIR__ . '/live.php';

const PAUSES = [0, 1, 3, 7, 16, 35, 90];   // the same as PAUSE in stand.js
const LEVEL = '[1-6a-f][0-9a-z]{3}';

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

function state(array $all, string $id): array
{
    return ['id' => $id, 'name' => $all['accounts'][$id]['name'], 'stand' => progress($id)];
}

// The second winner's picture belongs to one account. This repository is public, so its name is not here: this number fits every thousandth name.
const SECOND = 912;

/** The picture that jumps up when this person wins: 1 for Aaron, 2 for the account above, 0 for everyone else. */
function picture(array $account): int { return !empty($account['owner']) ? 1 : (int) ($account['bild'] ?? 0); }

/** Notes the second picture in its account the first time that person comes by. From then on the name does not matter. */
function claimPicture(array &$all, string $id): void
{
    if ($id === '' || !empty($all['accounts'][$id]['owner']) || array_filter(array_column($all['accounts'], 'bild'))) return;
    if (hexdec(substr(hash('sha256', mb_strtolower($all['accounts'][$id]['name'])), 0, 8)) % 1000 !== SECOND) return;
    $all['accounts'][$id]['bild'] = 2;
    changePeople(function (array &$now) use ($id) { if (isset($now['accounts'][$id])) $now['accounts'][$id]['bild'] = 2; });
}

function answer(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
}

/** Did this person sign up without an invitation? */
function stranger(array $all, string $id): bool { return isset($all['accounts'][$id]['self']) && !isCoach(config()); }

/** What a browser needs to turn on notifications. If that fails, everything else on the page still works. */
function publicKey(): string
{
    if (!function_exists('curl_multi_exec')) return '';
    try { return pushKey()['public']; } catch (RuntimeException $error) { error_log('push: ' . $error->getMessage()); return ''; }
}

function handle(): array
{
    $do = $_SERVER['REQUEST_METHOD'] === 'POST' ? typed('do') : '';
    if (isCoach(config())) ownAccount();
    $all = people();
    $id = me($all);
    if ($do === '') {
        // Another 400 days, at most once a month
        $print = hash('sha256', cookie(COOKIE));
        $until = $all['accounts'][$id]['devices'][$print] ?? 0;   // 0: signed in as Aaron, without a cookie for the account
        if ($until && $until < time() + 370 * 86400) {
            changePeople(function (array &$all) use ($id, $print) { if (isset($all['accounts'][$id]['devices'][$print])) $all['accounts'][$id]['devices'][$print] = time() + 400 * 86400; });
        }
        if ($until) rememberMe(cookie(COOKIE));
        claimPicture($all, $id);
        // Notifications are only for people Aaron invited, because only they can be invited to a duel from the list
        return ['ich' => $id === '' ? null : state($all, $id), 'bild' => $id === '' ? 0 : picture($all['accounts'][$id]), 'push' => $id === '' || stranger($all, $id) ? '' : publicKey()];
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
    if ($do === 'push-an' && !stranger($all, $id)) {
        pushOn($id, $all, ['title' => 'Mitteilungen sind an', 'body' => 'Hier erfährst du, wenn dich jemand zum Live-Duell einlädt.', 'url' => '/weltkarte/', 'tag' => 'an'], typed('neu') === '1');
        return [];
    }
    if ($do === 'push-aus') { pushOff($id, typed('to')); return []; }
    if (strncmp($do, 'live', 4) === 0) return live($do, $id, $all['accounts'], stranger($all, $id));
    throw new Problem('Das kennt diese Seite nicht.');
}

run(function () {
    try { answer(handle()); } catch (Problem $p) { answer(['problem' => $p->getMessage()], http_response_code() >= 400 ? http_response_code() : 400); }
});
