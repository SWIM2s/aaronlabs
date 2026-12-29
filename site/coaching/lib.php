<?php
// The coaching section: storage, signing in, uploads, email and shared page parts.
// The form is in index.php, the desk in desk/index.php, the editor for files in desk/edit.php.
// Nothing private is in this repository. Everything that people enter is kept encrypted on the
// server only (see Storage below and README.md).
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

// SHA-256 of the key in the first private link. It works only until a password is chosen.
const STARTER_HASH = '17c1209321d43047c6de19bfffa6e15b01bd4040d09d02721ac4619031aa2c8d';

const MAX_FILES = 5;
const MAIL_ATTACH = 15 * 1024 * 1024;   // larger uploads stay on the desk, and the email links to them
const TYPES = [
    'pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
    'webp' => 'image/webp', 'heic' => 'image/heic', 'txt' => 'text/plain', 'csv' => 'text/csv',
    'doc' => 'application/msword', 'xls' => 'application/vnd.ms-excel', 'ppt' => 'application/vnd.ms-powerpoint',
    'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'odt' => 'application/vnd.oasis.opendocument.text', 'ods' => 'application/vnd.oasis.opendocument.spreadsheet',
    'odp' => 'application/vnd.oasis.opendocument.presentation',
];
// What the form takes, and what can be opened and edited on the desk
const ACCEPTED = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

date_default_timezone_set('Europe/Berlin');

/** A mistake the person can fix. Its message is shown on the page. */
class Problem extends Exception {}

// ---------- Storage ----------
// The hosting lets PHP write only inside the website's folder, so the data is in
// ../abitur/private/, where it was before this section moved. Three things keep it private: only the
// owner's account may read the files, not the web server itself; each one is a PHP file that stops at once when its address is opened; and the content is encrypted.

const GUARD = "<?php http_response_code(404); __halt_compiler();\n";

/** The path of a stored file. The first call creates the folders and the encryption key. */
function store(string $path): string
{
    return vault()['dir'] . $path . '.php';
}

function vault(): array
{
    static $vault = null;
    if ($vault) return $vault;
    $base = dirname(__DIR__) . '/abitur/private';
    if (!is_file("$base/key.php")) {
        if (!is_dir($base) && !@mkdir($base, 0700) && !is_dir($base)) throw new RuntimeException('The private folder cannot be created');
        $lock = fopen("$base/lock.php", 'c');
        if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Could not lock the private folder');
        clearstatcache();
        if (!is_file("$base/key.php")) {
            // A new key would make everything that is already here unreadable
            if (glob("$base/*/config.php") || glob("$base/*/tickets/*.php")) throw new RuntimeException('key.php is missing, but there is data. Restore it from the backup.');
            $name = bin2hex(random_bytes(12));
            foreach (['', '/tickets', '/files'] as $sub) if (!mkdir("$base/$name$sub", 0700)) throw new RuntimeException('The private folder cannot be filled');
            file_put_contents("$base/.htaccess", "Require all denied\n");
            write("$base/key.php", "<?php return ['name' => '$name', 'key' => '" . bin2hex(random_bytes(32)) . "'];\n");
        }
        fclose($lock);
    }
    $made = require "$base/key.php";
    return $vault = ['dir' => "$base/{$made['name']}", 'key' => hex2bin($made['key'])];
}

/** Writes a file in one step, so that nobody ever reads half of it. */
function write(string $file, string $content): void
{
    $new = $file . '.' . bin2hex(random_bytes(4)) . '.new.php';
    $old = umask(0077);
    $ok = file_put_contents($new, $content) === strlen($content) && rename($new, $file);
    umask($old);
    if (!$ok) { @unlink($new); throw new RuntimeException('Could not save ' . basename($file)); }
}

/** Encrypts and keeps something. Its place is part of the seal, so files cannot be swapped. */
function keep(string $path, string $content): void
{
    $iv = random_bytes(12);
    $sealed = openssl_encrypt($content, 'aes-256-gcm', vault()['key'], OPENSSL_RAW_DATA, $iv, $tag, $path);
    if ($sealed === false) throw new RuntimeException('Could not encrypt ' . $path);
    write(store($path), GUARD . $iv . $tag . $sealed);
}

function reveal(string $path): ?string
{
    if (!is_file(store($path))) return null;
    $raw = (string) file_get_contents(store($path));
    $at = strlen(GUARD);
    $content = openssl_decrypt(substr($raw, $at + 28), 'aes-256-gcm', vault()['key'], OPENSSL_RAW_DATA, substr($raw, $at, 12), substr($raw, $at + 12, 16), $path);
    if ($content === false) throw new RuntimeException('Unreadable file: ' . $path);
    return $content;
}

function load(string $path): ?array
{
    $text = reveal($path);
    if ($text === null) return null;
    $data = json_decode($text, true);
    if (!is_array($data)) throw new RuntimeException('Unreadable file: ' . $path);
    return $data;
}

function save(string $path, array $data): void
{
    keep($path, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR));
}

/** A form tells how many entries its page showed. More than that means something new arrived meanwhile. */
function outdated(array $t): bool
{
    return count($t['entries']) > (int) (is_string($_POST['seen'] ?? null) ? $_POST['seen'] : 0);
}

function checkSeen(array $t): void
{
    if (outdated($t)) throw new Problem(tr('Hier ist gerade etwas Neues dazugekommen. Lies es bitte zuerst.', 'Something new just arrived here. Please read it first.'));
}

/** Runs one change at a time, so that two requests never overwrite each other. */
function locked(callable $change)
{
    $lock = fopen(store('/lock'), 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Could not lock the desk');
    try { return $change(); } finally { flock($lock, LOCK_UN); fclose($lock); }
}

/** The settings. The first call makes two private keys: one keeps the desk signed in, the other opens the student's questions. */
function config(): array
{
    $config = load('/config');
    if (isset($config['board_key'], $config['student_key'])) return $config;
    return locked(function () {
        $old = load('/config') ?? [];
        if (isset($old['board_key'], $old['student_key'])) return $old;
        $new = ['mail' => $old['mail'] ?? $old['coach_mail'] ?? '', 'host' => $old['host'] ?? hostName(), 'starter' => $old['starter'] ?? true] + newKeys();
        save('/config', $new);
        return $new;
    });
}

function newKeys(): array { return ['board_key' => bin2hex(random_bytes(24)), 'student_key' => bin2hex(random_bytes(24))]; }

function hostName(): string { return preg_replace('/[^A-Za-z0-9.:-]/', '', $_SERVER['HTTP_HOST']); }

function ticket(int $id): ?array
{
    $t = $id > 0 ? load("/tickets/$id") : null;
    return $t ? currentShape($t) : null;
}

/** Tickets from the first version had more fields and one more status. */
function currentShape(array $t): array
{
    $t += ['owner' => 'main', 'unread' => false, 'mail' => ''];
    if ($t['status'] === 'done') $t['status'] = 'answered';
    foreach ($t['entries'] as &$entry) {
        $entry['text'] ??= implode("\n\n", array_filter(array_map(fn($part) => $entry[$part] ?? '', ['question', 'tried', 'short', 'steps', 'exam', 'next'])));
    }
    return $t;
}

/** Changes a saved ticket and returns it. */
function change(int $id, callable $edit): array
{
    return locked(function () use ($id, $edit) {
        $t = ticket($id);
        if (!$t) throw new Problem(tr('Diese Frage gibt es nicht mehr.', 'This question no longer exists.'));
        $t = $edit($t);
        save("/tickets/$id", $t);
        return $t;
    });
}

/** All tickets, the nearest deadline first. */
function tickets(): array
{
    $all = [];
    foreach (glob(store('/tickets/*')) ?: [] as $file) {
        // One damaged file must not hide all the others
        try { $t = load('/tickets/' . basename($file, '.php')); } catch (RuntimeException $error) { error_log('abitur: ' . $error->getMessage()); $t = null; }
        if ($t) $all[] = currentShape($t);
    }
    usort($all, fn($a, $b) => [$a['due'], $a['id']] <=> [$b['due'], $b['id']]);
    return $all;
}

function create(array $t): array
{
    return locked(function () use ($t) {
        // The number is never used twice, even after a ticket is deleted
        // The counter can be behind the questions, for example after going back to a backup
        $used = array_map(fn($file) => (int) basename($file), glob(store('/tickets/*')) ?: []);
        $last = max([(load('/counter') ?? ['last' => 0])['last'], ...$used]) + 1;
        save('/counter', ['last' => $last]);
        $t = ['id' => $last] + $t;
        save("/tickets/$last", $t);
        return $t;
    });
}

function remove(int $id): void
{
    locked(function () use ($id) {
        $t = ticket($id);
        if (!$t) return;
        checkSeen($t);
        foreach ($t['entries'] as $entry) discard($entry['files']);
        unlink(store("/tickets/$id"));
    });
}

/** The days that have a backup, the oldest first. They are made in tick.php. */
function backups(): array
{
    $days = array_map('basename', glob(dirname(vault()['dir']) . '/backup/*', GLOB_ONLYDIR) ?: []);
    return array_values(array_filter($days, fn($d) => preg_match('/^\d{4}-\d\d-\d\d$/', $d)));
}

function discard(array $files): void
{
    foreach ($files as $f) @unlink(store('/files/' . $f['key']));
}

// ---------- Private links: whoever opens one stays signed in on that device ----------

function secureCookie(): bool { return !preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? ''); }

function remember(string $name, string $value, string $path = '/coaching/'): void
{
    setcookie($name, $value, ['expires' => $value === '' ? 1 : time() + 400 * 86400, 'path' => $path, 'secure' => secureCookie(), 'httponly' => true, 'samesite' => 'Lax']);
}

/** Signs this device in to all of Aaron's private pages, or keeps it signed in for longer. The page for it is /signin/. */
function signIn(array $config): void
{
    remember('lab', $config['board_key'], '/');
    // Write has its own storage. It only gets the fingerprint, to recognise the same cookie
    $file = dirname(vault()['dir']) . '/signin.php';
    $print = fn(array $config) => GUARD . hash('sha256', $config['board_key']);
    // The settings are read again, because the password may have changed a moment ago
    if (@file_get_contents($file) !== $print($config)) locked(fn() => write($file, $print(load('/config'))));
}

function signOut(): void
{
    // The names after the first are from before there was one sign-in for everything, or from the private link of Write
    foreach (['lab' => '/', 'abitur-board' => '/coaching/', 'lab-running' => '/running/', 'write' => '/write/'] as $name => $path) remember($name, '', $path);
}

/** What signed a device in at /running/ alone, before there was one sign-in for everything. */
function runningKey(array $config): string { return substr(hash_hmac('sha256', 'running', $config['board_key']), 0, 48); }

function cookie(string $name): string
{
    $value = $_COOKIE[$name] ?? '';
    return is_string($value) && preg_match('/^[0-9a-f]{48}$/', $value) ? $value : '';
}

function isCoach(array $config): bool { return hash_equals($config['board_key'], cookie('lab')) || hash_equals($config['board_key'], cookie('abitur-board')); }

/** Whose questions this device shows: "main" with the private link, otherwise only those sent from here. */
function owner(array $config): string
{
    $key = cookie('abitur-me');
    if ($key === '' || revoked($config)) return '';
    return hash_equals($config['student_key'], $key) ? 'main' : hash('sha256', $key);
}

/** Does this device still use a student link that was replaced? It then counts as nobody, like everyone else who has it. */
function revoked(array $config): bool
{
    return in_array(hash('sha256', cookie('abitur-me')), $config['revoked'] ?? [], true);
}

/** Opens the student's private link. Returns whether the key was right. */
function openLink(array $config): bool
{
    if (!hash_equals($config['student_key'], key48())) return false;
    // Questions that were sent from this device before move along
    $before = owner($config);
    if ($before !== '' && $before !== 'main') {
        foreach (tickets() as $t) if ($t['owner'] === $before) change($t['id'], function ($t) { $t['owner'] = 'main'; return $t; });
    }
    remember('abitur-me', $config['student_key']);
    return true;
}

/** The key of a private link, as the page sent it. */
function key48(): string
{
    $key = $_POST['key'] ?? '';
    return is_string($key) && preg_match('/^[0-9a-f]{48}$/', $key) ? $key : '';
}

/** Devices that were signed in at the old address, /abitur/, pass by there once and come back signed in. */
function moveIn(string $old): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'GET' || isset($_COOKIE['abitur-moved']) || isset($_GET['hop']) || isset($_GET['file'])) return;
    $query = http_build_query(['t' => number($_GET, 't') ?: null, 'hop' => 1]);
    header("Location: /abitur/$old?$query", true, 302);
    exit;
}

/** Names the connection someone comes from, without keeping the address. A whole IPv6 connection counts as one. */
function visitor(): string
{
    $raw = @inet_pton($_SERVER['REMOTE_ADDR'] ?? '') ?: '';
    return substr(hash_hmac('sha256', strlen($raw) === 16 ? substr($raw, 0, 8) : $raw, vault()['key']), 0, 24);
}

/** Counts something per name and stops it above a limit. The counts start again after some time. */
function limited(array $limits, int $seconds, string $message): void
{
    locked(function () use ($limits, $seconds, $message) {
        $counts = array_filter(load('/counts') ?? [], fn($c) => $c['until'] > time());
        foreach ($limits as $name => $max) {
            $counts[$name] ??= ['until' => time() + $seconds, 'count' => 0];
            if (++$counts[$name]['count'] > $max) throw new Problem($message);
        }
        save('/counts', $counts);
    });
}

/** The form is open to everyone. Without the private link, only a few messages a day get through. */
function guard(string $owner): void
{
    if ($owner === 'main') return;
    $size = array_sum((array) ($_FILES['files']['size'] ?? []));
    if ($size > 10 * 1024 ** 2) throw new Problem('Ohne deinen privaten Link gehen zusammen höchstens 10 MB.');
    if ($size > 0) {
        $stored = 0;
        foreach (tickets() as $t) if ($t['owner'] !== 'main') foreach ($t['entries'] as $entry) $stored += array_sum(array_column($entry['files'], 'size'));
        if ($stored + $size > 200 * 1024 ** 2) throw new Problem('Dateien gehen gerade nur mit deinem privaten Link.');
    }
    limited(['from-' . visitor() => 8, 'from-all' => 15], 86400, 'Heute sind schon viele Nachrichten angekommen. Bitte versuch es morgen wieder.');
}

/** Forms only count when they come from this website. */
function checkOrigin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && $origin !== null && preg_replace('~^https?://~', '', $origin) !== $_SERVER['HTTP_HOST']) {
        http_response_code(403);
        exit;
    }
}

// ---------- What people send ----------

function text(string $field, int $max, ?string $missing = null): string
{
    $value = $_POST[$field] ?? '';
    $value = is_string($value) && mb_check_encoding($value, 'UTF-8') ? $value : '';
    $value = trim(str_replace(["\r\n", "\r"], "\n", $value));
    $value = preg_replace('/[\x00-\x08\x0B-\x1F\x7F]/', '', $value);
    if ($value === '' && $missing) throw new Problem($missing);
    if (mb_strlen($value) > $max) throw new Problem(tr("Ein Text ist zu lang. Höchstens " . num($max) . " Zeichen.", 'A text is too long. The limit is ' . num($max) . ' characters.'));
    return $value;
}

function line(string $field, int $max, ?string $missing = null): string
{
    return preg_replace('/\s+/u', ' ', text($field, $max, $missing));
}

function email(string $field, ?string $missing = null): string
{
    $value = line($field, 200, $missing);
    if ($value !== '' && !filter_var($value, FILTER_VALIDATE_EMAIL)) throw new Problem(tr('Diese E-Mail-Adresse stimmt nicht ganz.', 'This email address is not complete.'));
    return $value;
}

/** Bytes that one file, or one whole request, may have on this server. */
function limit(string $setting): int
{
    $value = trim((string) ini_get($setting));
    $size = (int) $value * (['k' => 1024, 'm' => 1024 ** 2, 'g' => 1024 ** 3][strtolower(substr($value, -1))] ?? 1);
    return $size > 0 ? $size : 1024 ** 3;
}

/** Does the start of the file fit its name? Office files are zip or OLE containers. */
function looksLike(string $ext, string $path): bool
{
    $head = (string) file_get_contents($path, false, null, 0, 1024);
    $starts = fn(string $s) => strncmp($head, $s, strlen($s)) === 0;
    switch ($ext) {
        case 'pdf': return strpos($head, '%PDF-') !== false;
        case 'jpg': case 'jpeg': return $starts("\xFF\xD8\xFF");
        case 'png': return $starts("\x89PNG");
        case 'webp': return $starts('RIFF') && substr($head, 8, 4) === 'WEBP';
        case 'heic': return substr($head, 4, 4) === 'ftyp';
        case 'txt': case 'csv': return strpos($head, "\0") === false;
        case 'doc': case 'xls': case 'ppt': return $starts("\xD0\xCF\x11\xE0");
        default: return $starts("PK");
    }
}

/** Checks every upload first and then keeps them all, so a wrong file never leaves half a set behind. */
function uploads(): array
{
    $sent = $_FILES['files'] ?? null;
    if (!$sent || !is_array($sent['name'])) return [];
    $found = [];
    foreach ($sent['name'] as $i => $name) {
        if ($sent['error'][$i] === UPLOAD_ERR_NO_FILE) continue;
        $name = trim(preg_replace('/[\x00-\x1F\x7F\/\\\\]+/', ' ', mb_scrub((string) $name, 'UTF-8')));
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        $shown = '„' . mb_substr($name, 0, 60) . '“';
        if (in_array($sent['error'][$i], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
            throw new Problem(tr("$shown ist zu groß.", "$shown is too large."));
        }
        if ($sent['error'][$i] !== UPLOAD_ERR_OK || !is_uploaded_file($sent['tmp_name'][$i])) {
            throw new Problem(tr("$shown kam nicht an. Bitte versuch es noch einmal.", "$shown did not arrive. Please try again."));
        }
        if (!in_array($ext, ACCEPTED, true) || !looksLike($ext, $sent['tmp_name'][$i])) {
            throw new Problem(tr("$shown kann ich nicht annehmen. Es gehen PDFs und Fotos.", "$shown is not accepted. PDFs and photos work."));
        }
        $found[] = ['tmp' => $sent['tmp_name'][$i], 'name' => mb_strlen($name) > 120 ? mb_substr($name, 0, 100) . ".$ext" : $name, 'ext' => $ext, 'size' => (int) $sent['size'][$i]];
    }
    if (count($found) > MAX_FILES) throw new Problem(tr('Höchstens ' . MAX_FILES . ' Dateien auf einmal.', 'At most ' . MAX_FILES . ' files at once.'));
    $kept = [];
    foreach ($found as $f) {
        $key = bin2hex(random_bytes(12));
        try { keep("/files/$key", (string) file_get_contents($f['tmp'])); } catch (Throwable $error) { discard($kept); throw $error; }
        $kept[] = ['key' => $key, 'name' => $f['name'], 'ext' => $f['ext'], 'size' => $f['size']];
    }
    return $kept;
}

/** Sends a stored file to someone who is signed in. */
function download(array $ticket, string $key): void
{
    foreach ($ticket['entries'] as $entry) foreach ($entry['files'] as $f) {
        if ($f['key'] !== $key || ($content = reveal("/files/$key")) === null) continue;
        header_remove('Content-Security-Policy');   // it would stop the browser's own PDF viewer
        header('Content-Type: ' . TYPES[$f['ext']]);
        header('Content-Length: ' . strlen($content));
        header('Content-Disposition: ' . (in_array($f['ext'], ACCEPTED, true) ? 'inline' : 'attachment') . fileName($f['name']));
        while (ob_get_level()) ob_end_clean();
        echo $content;
        exit;
    }
}

function fileName(string $name): string
{
    return '; filename="' . preg_replace('/[^A-Za-z0-9._ ()-]/', '_', $name) . "\"; filename*=UTF-8''" . rawurlencode($name);
}

// ---------- Email ----------

/** Sends a plain email with the files attached. Returns whether the server accepted it. */
function send(array $config, string $to, string $subject, string $body, array $files = []): bool
{
    if (array_sum(array_column($files, 'size')) > MAIL_ATTACH) $files = [];
    $from = 'lernhilfe@' . preg_replace('/^www\.|:\d+$/', '', $config['host']);
    $part = 'part-' . bin2hex(random_bytes(12));
    $message = "--$part\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode(str_replace("\n", "\r\n", $body)));
    foreach ($files as $f) {
        $message .= "--$part\r\nContent-Type: " . TYPES[$f['ext']] . "\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; "
            . substr(fileName($f['name']), 2) . "\r\n\r\n" . chunk_split(base64_encode((string) reveal('/files/' . $f['key'])));
    }
    $headers = "From: Aaron <$from>\r\nMIME-Version: 1.0\r\nAuto-Submitted: auto-generated\r\nContent-Type: multipart/mixed; boundary=\"$part\"";
    $subject = mb_encode_mimeheader(preg_replace('/\s+/u', ' ', $subject), 'UTF-8', 'B', "\r\n", 9);
    $ok = @mail($to, $subject, "$message--$part--\r\n", $headers, "-f$from");
    if (!$ok) error_log('abitur: the mail server did not accept an email');
    return $ok;
}

// ---------- Words and dates ----------

/** The form is in German, the board in English. */
function tr(string $de, string $en): string { return LANGUAGE === 'en' ? $en : $de; }

function num(int $n): string { return number_format($n, 0, ',', '.'); }

function size(int $bytes): string
{
    return $bytes < 1024 ** 2 ? num(max(1, (int) round($bytes / 1024))) . ' KB' : number_format($bytes / 1024 ** 2, 1, ',', '.') . ' MB';
}

function day(string $date, string $language = LANGUAGE): string
{
    $d = new DateTime($date);
    $names = $language === 'de' ? ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return $names[(int) $d->format('w')] . ', ' . $d->format('d.m.Y');
}

function daysLeft(string $date): int
{
    return (int) (new DateTime('today'))->diff(new DateTime($date))->format('%r%a');
}

function left(string $date): string
{
    $n = daysLeft($date);
    if ($n < -1) return tr('seit ' . num(-$n) . ' Tagen vorbei', num(-$n) . ' days ago');
    if ($n > 1) return tr('in ' . num($n) . ' Tagen', 'in ' . num($n) . ' days');
    return [-1 => tr('gestern', 'yesterday'), 0 => tr('heute', 'today'), 1 => tr('morgen', 'tomorrow')][$n];
}

// ---------- Page parts ----------

function e($s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

function go(string $to): void { header('Location: /coaching/' . $to, true, 303); exit; }

function headers(): void
{
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
}

/** Runs a page. If something breaks, the details go to the server's log and not to the visitor. */
function run(callable $page): void
{
    headers();
    checkOrigin();
    try { $page(); } catch (Throwable $error) {
        while (ob_get_level()) ob_end_clean();
        error_log('abitur: ' . $error);
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
        echo tr("Das hat gerade nicht geklappt. Bitte versuch es später noch einmal.\n", "Something went wrong. Please try again later.\n");
    }
}

/** PHP drops the whole form when a request is larger than the server allows. */
function checkSize(): void
{
    if (!$_POST && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) throw new Problem(tr('Die Dateien sind zusammen zu groß. Schick sie bitte in zwei Teilen.', 'The files are too large together. Please send them in two parts.'));
}

/** Browsers never fill in files again by themselves. */
function explain(Problem $p): string
{
    $sent = array_filter((array) ($_FILES['files']['name'] ?? []));
    return $p->getMessage() . ($sent ? ' ' . tr('Wähle deine Dateien danach bitte noch einmal aus.', 'Please choose your files again as well.') : '');
}

/** "own" is the address of a page's own style and script, without the ending. */
function page(string $title, callable $body, ?callable $footer = null, string $own = ''): void
{
    ob_start();   // if something fails halfway, run() throws the unfinished page away ?>
<!DOCTYPE html>
<html lang="<?= LANGUAGE ?>" data-theme="dark">
<head>
<meta charset="utf-8">
<title><?= e($title) ?> | aaronlab</title>
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=17"></script>
<link rel="stylesheet" href="/assets/brand.css?v=14">
<link rel="stylesheet" href="/coaching/coaching.css?v=3">
<?php if ($own) { ?><link rel="stylesheet" href="<?= $own ?>.css?v=3">
<script src="<?= $own ?>.js?v=2" defer></script>
<?php } ?>
</head>
<body>
<header class="bar"></header>
<script src="/coaching/coaching.js?v=4"<?= LANGUAGE === 'en' ? ' data-desk="' . (defined('OPEN') ? 'open' : 'locked') . '"' : '' ?>></script>
<main class="wrap"><?php $body() ?></main>
<footer><div class="wrap"><span>aaronlab.de</span><?php if ($footer) $footer() ?></div></footer>
</body>
</html>
<?php
    ob_end_flush();
}

function notice(?string $text, string $role = 'alert'): void
{
    if ($text) echo '<p class="notice" role="', $role, '">', e($text), '</p>';
}

/** What was typed into this very form before something went wrong. */
function typed(string $name, bool $mine = true): string
{
    return $mine && is_string($_POST[$name] ?? null) ? $_POST[$name] : '';
}

/** Text from people, with web addresses turned into links. */
function prose(string $s): string
{
    return '<p class="prose">' . (preg_replace('~https?://[^\s<]+?(?=(?:[.,;:!?)]|&quot;|&\#039;|&gt;)*(?:\s|$))~u', '<a href="$0" target="_blank" rel="noopener noreferrer">$0</a>', e($s)) ?? e($s)) . '</p>';
}

function filePicker(string $id): void
{
    $one = min(limit('upload_max_filesize'), limit('post_max_size')); ?>
<div class="field"><label for="<?= $id ?>"><?= tr('PDF oder Fotos', 'PDF or photos') ?></label>
<div class="drop"><input type="file" id="<?= $id ?>" name="files[]" multiple accept=".pdf,application/pdf,image/jpeg,image/png,image/webp" data-ends=".<?= implode(',.', ACCEPTED) ?>"
 data-max="<?= MAX_FILES ?>" data-one="<?= $one ?>" data-all="<?= limit('post_max_size') - 200000 ?>"><span aria-hidden="true"><?= tr('PDF oder Foto auswählen', 'Choose a PDF or photo') ?></span></div>
<ul class="picked" aria-live="polite"></ul></div>
<?php }

/** A question with everything that was said about it. */
function talk(array $t): void
{
    foreach ($t['entries'] as $entry) {
        $coach = $entry['by'] === 'coach'; ?>
<article class="<?= $coach ? 'answer' : 'question' ?>"><p class="who"><b><?= $coach ? tr('Aaron', 'You') : tr('Du', 'Question') ?></b> <?= date('d.m.Y, H:i', $entry['at']) ?></p>
<?php   if ($entry['text'] !== '') echo prose($entry['text']);
        if ($entry['files']) { ?><ul class="files"><?php foreach ($entry['files'] as $f) {
            $file = "/coaching/?t={$t['id']}&amp;file={$f['key']}";
            // On the desk, a file opens in the editor
            $edit = LANGUAGE === 'en' && in_array($f['ext'], ACCEPTED, true); ?>
<li><a href="<?= $edit ? "/coaching/desk/edit.php?t={$t['id']}&amp;file={$f['key']}" : $file . '" target="_blank' ?>"><?php if (in_array($f['ext'], ['jpg', 'jpeg', 'png', 'webp'], true)) { ?><img src="<?= $file ?>" alt="" loading="lazy"><?php } ?><span><?= e($f['name']) ?></span><?php if ($edit) { ?><b class="button line">Open and edit</b><?php } ?></a></li><?php } ?></ul><?php } ?>
</article>
<?php }
}

function seen(array $t): void { echo '<input type="hidden" name="t" value="', $t['id'], '"><input type="hidden" name="seen" value="', count($t['entries']), '">'; }

/** Adds an entry to a ticket. Its files do not stay behind if the ticket is gone. */
function append(int $id, array $entry, callable $edit): array
{
    try {
        return change($id, function ($t) use ($entry, $edit) { $t = $edit($t); $t['entries'][] = $entry; return $t; });
    } catch (Throwable $error) { discard($entry['files']); throw $error; }
}

function number(array $from, string $name): int
{
    return is_string($from[$name] ?? null) && ctype_digit($from[$name]) && strlen($from[$name]) < 10 ? (int) $from[$name] : 0;
}

/** The ways to say something: words, files or both. */
function entry(string $by, string $missing): array
{
    $text = text('text', 10000);
    $files = uploads();
    if ($text === '' && !$files) throw new Problem($missing);
    return ['by' => $by, 'at' => time(), 'text' => $text, 'files' => $files];
}
