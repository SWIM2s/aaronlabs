<?php
// The hourly work: a reminder the evening before a deadline, the nightly backup, and deleting old notes of visits.
// The "Hourly timer" on GitHub opens this address. It needs no password, because it gives nothing away
// and does nothing twice, however often it is opened.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/lib.php';
require __DIR__ . '/../admin/visits.php';

const EVENING = 18;     // o'clock in Berlin
const KEEP_DAYS = 14;

/** Open questions that are due tomorrow, from the evening on. If the timer missed the evening, also on the day itself. */
function dueSoon(): array
{
    return array_filter(tickets(), function ($t) {
        $evening = (new DateTime($t['due']))->modify('-1 day')->setTime(EVENING, 0)->getTimestamp();
        // Whoever asks later than that evening already caused an email of their own
        return $t['status'] !== 'answered' && ($t['reminded'] ?? '') !== $t['due'] && daysLeft($t['due']) >= 0
            && time() >= $evening && end($t['entries'])['at'] < $evening;
    });
}

function remind(array $config): void
{
    $due = array_values(dueSoon());
    if (!$due || $config['mail'] === '') return;
    $list = implode("\n\n", array_map(fn($t) => "{$t['title']}, due " . left($t['due']) . " (" . day($t['due']) . ")\nhttps://{$config['host']}/coaching/desk/?t={$t['id']}", $due));
    $n = count($due);
    $subject = $n === 1 ? "Still open: {$due[0]['title']}, due " . left($due[0]['due']) : num($n) . ' questions are still open';
    // Marked before sending: if saving fails, no email goes out, instead of the same one every hour
    $mark = function (bool $done) use ($due) {
        // A question may have been deleted meanwhile
        foreach ($due as $t) try { change($t['id'], function ($now) use ($done, $t) { $now['reminded'] = $done ? $t['due'] : ''; return $now; }); } catch (Problem $gone) {}
    };
    $mark(true);
    if (send($config, $config['mail'], $subject, ($n === 1 ? 'This question has no answer yet:' : 'These questions have no answer yet:') . "\n\n$list\n")) return;
    $mark(false);
    throw new RuntimeException('The reminder could not be sent');
}

/**
 * Keeps today's state in private/backup/<day>/: everything, still encrypted, together with the key.
 * Uploaded files never change, so each is copied once and the following days only point to that copy. Live files
 * are always copied, never linked: whatever happens to them must not reach the backup.
 */
function backUp(): void
{
    $root = dirname(vault()['dir']);
    $all = "$root/backup";
    $today = "$all/" . date('Y-m-d');
    if (is_dir($today)) return;
    if (!is_dir($all) && !mkdir($all, 0700)) throw new RuntimeException('The backup folder cannot be created');
    foreach (glob("$all/*.new") ?: [] as $half) clear($half);
    $new = "$today.new";
    $before = backups();
    $before = $before ? "$all/" . end($before) : null;
    locked(function () use ($root, $new, $before) {
        foreach (['', '/tickets', '/files'] as $sub) {
            if (!mkdir($new . $sub, 0700)) throw new RuntimeException('The backup folder cannot be filled');
            foreach (glob(vault()['dir'] . "$sub/*.php") ?: [] as $file) {
                if (substr($file, -8) === '.new.php' || in_array(basename($file), ['lock.php', 'tick.php', 'welt-da.php'], true)) continue;
                $name = "$sub/" . basename($file);
                if ($sub === '/files' && $before && is_file($before . $name) && filesize($before . $name) === filesize($file) && @link($before . $name, $new . $name)) continue;
                duplicate($file, $new . $name);
            }
        }
        duplicate("$root/key.php", "$new/key.php");
    });
    if (!rename($new, $today)) throw new RuntimeException('The backup could not be finished');
    $days = backups();
    foreach (array_slice($days, 0, -KEEP_DAYS) as $old) clear("$all/$old");
}

function duplicate(string $from, string $to): void
{
    if (!@copy($from, $to) || filesize($from) !== filesize($to)) throw new RuntimeException('Could not back up ' . basename($from));
    chmod($to, 0600);
}

/** Removes one backup. It never touches anything outside the backup folder. */
function clear(string $dir): void
{
    if (!preg_match('~/private/backup/\d{4}-\d\d-\d\d(\.new)?$~', $dir)) return;
    foreach (["$dir/tickets", "$dir/files", $dir] as $d) {
        foreach (glob("$d/*.php") ?: [] as $file) unlink($file);
        if (is_dir($d)) rmdir($d);
    }
}

run(function () {
    header('Content-Type: text/plain; charset=utf-8');
    $config = config();
    $lock = fopen(store('/tick'), 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) { echo "busy\n"; return; }
    // One of them failing must not stop the others
    $failed = null;
    foreach (['backUp', 'forgetVisits', fn() => remind($config)] as $job) try { $job(); } catch (Throwable $error) { error_log('abitur: ' . $error); $failed = $error; }
    if ($failed) throw $failed;
    echo "done\n";
});
