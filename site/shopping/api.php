<?php
// Keeps the shopping list: one list, shared by Aaron and the accounts he ticks for it in the admin panel.
// It is encrypted in the private folder of the coaching section on the server, as "shopping", and in its daily backup.
//   GET                 the whole list
//   POST changes=…      {"tick:onio": {"v": …, "t": 1798202892555}, …}: entries that changed on this device. Answers with the whole list
// Each entry carries the time of its last change, and the later one counts. So two people can tick at once, and a phone
// without reception can send its changes later. "v" is null for something that was removed.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/../admin/accounts.php';

const LIST_FILE = '/shopping';
const ENTRY = '/^(?:(?:meal|item|tick|home|dish):[a-z0-9 ]{1,60}|set:people)$/D';
const MOST = 1500;              // entries
const LARGEST = 6000;           // characters in one entry
const FORGET = 60 * 86400;      // seconds until the note that something was removed goes away

function answer(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
}

function changes(): array
{
    $sent = json_decode(is_string($_POST['changes'] ?? null) ? $_POST['changes'] : '', true, 12);
    if (!is_array($sent) || count($sent) > MOST) throw new Problem('These changes are not readable.');
    $now = (int) (microtime(true) * 1000);
    $good = [];
    foreach ($sent as $key => $entry) {
        if (!is_array($entry) || !is_int($entry['t'] ?? null) || !preg_match(ENTRY, (string) $key)) throw new Problem('These changes are not readable.');
        $v = $entry['v'] ?? null;
        if (strlen((string) json_encode($v, JSON_UNESCAPED_UNICODE)) > LARGEST) throw new Problem('This is too long to save.');
        // A clock that runs ahead must not win for ever
        $good[$key] = ['v' => $v, 't' => max(0, min($entry['t'], $now))];
    }
    return $good;
}

run(function () {
    $config = config();
    if (!isset($config['password']) || !mayOpen('shopping')) { answer(['problem' => 'signed out'], 401); return; }
    if (isCoach($config)) signIn($config);   // another 400 days
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') { answer(['list' => (object) (load(LIST_FILE) ?? [])]); return; }
    try {
        $new = changes();
        $list = locked(function () use ($new) {
            $list = load(LIST_FILE) ?? [];
            foreach ($new as $key => $entry) if ($entry['t'] >= ($list[$key]['t'] ?? 0)) $list[$key] = $entry;
            $old = (time() - FORGET) * 1000;
            $list = array_filter($list, fn($entry) => $entry['v'] !== null || $entry['t'] > $old);
            if (count($list) > MOST) throw new Problem('The list is full.');
            save(LIST_FILE, $list);
            return $list;
        });
        answer(['list' => (object) $list]);
    } catch (Problem $p) { answer(['problem' => $p->getMessage()], 400); }
});
