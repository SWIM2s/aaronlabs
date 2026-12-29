<?php
// Aaron's subscriptions and other recurring costs, only for him after signing in at /signin/.
// They are encrypted in the private folder of the coaching section on the server, as "subscriptions", and in its daily backup.
//   GET                  {"list": {"<id>": {…}}}
//   POST save={"<id>": {…}, …}    adds or replaces entries; null removes one. Answers with the whole list
// An entry: name, cents, every (months between payments), from (a month with a payment, 2027-01), until (last month, or empty),
// cancel (the last day to cancel, or empty) and kind (see KINDS).
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../coaching/lib.php';

const LIST_FILE = '/subscriptions';
const KINDS = ['home', 'fun', 'apps', 'other'];   // the same as in subscriptions.js

function answer(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
}

function checked($e): array
{
    $text = fn(string $name) => is_array($e) && is_string($e[$name] ?? null) ? trim($e[$name]) : '';
    $name = preg_replace('/\s+/u', ' ', $text('name'));
    if ($name === '' || mb_strlen($name) > 60) throw new Problem('Please enter a name of up to 60 characters.');
    if (!is_int($e['cents'] ?? null) || $e['cents'] < 1 || $e['cents'] > 10000000) throw new Problem("Please enter a price for $name.");
    if (!in_array($e['every'] ?? null, [1, 3, 6, 12, 24], true)) throw new Problem("Please choose how often $name is paid.");
    $month = '/^20\d\d-(0[1-9]|1[0-2])$/D';
    if (!preg_match($month, $text('from'))) throw new Problem("Please choose a month in which $name is paid.");
    if ($text('until') !== '' && (!preg_match($month, $text('until')) || $text('until') < $text('from'))) throw new Problem("The last month of $name is before the first one.");
    if ($text('cancel') !== '' && (!preg_match('/^(20\d\d)-(\d\d)-(\d\d)$/D', $text('cancel'), $d) || !checkdate((int) $d[2], (int) $d[3], (int) $d[1]))) throw new Problem("The day to cancel $name does not exist.");
    return ['name' => $name, 'cents' => $e['cents'], 'every' => $e['every'], 'from' => $text('from'), 'until' => $text('until'), 'cancel' => $text('cancel'), 'kind' => in_array($text('kind'), KINDS, true) ? $text('kind') : 'other'];
}

run(function () {
    $config = config();
    if (!isset($config['password']) || !isCoach($config)) { answer(['problem' => 'signed out'], 401); return; }
    signIn($config);   // another 400 days
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') { answer(['list' => (object) (load(LIST_FILE) ?? [])]); return; }
    try {
        $sent = json_decode(is_string($_POST['save'] ?? null) ? $_POST['save'] : '', true, 8);
        if (!is_array($sent) || !$sent) throw new Problem('This could not be read.');
        $new = [];
        foreach ($sent as $id => $entry) {
            if (!preg_match('/^s[a-z0-9]{1,40}$/D', (string) $id)) throw new Problem('This could not be read.');
            $new[$id] = $entry === null ? null : checked($entry);
        }
        $list = locked(function () use ($new) {
            $list = array_filter(array_merge(load(LIST_FILE) ?? [], $new));
            if (count($list) > 200) throw new Problem('There is no room for more than 200 entries.');
            save(LIST_FILE, $list);
            return $list;
        });
        answer(['list' => (object) $list]);
    } catch (Problem $p) { answer(['problem' => $p->getMessage()], 400); }
});
