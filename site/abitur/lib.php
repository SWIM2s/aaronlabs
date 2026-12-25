<?php
// The coaching desk: storage, sign-in, uploads and email. The pages are in index.php.
// Nothing private is in this repository. Everything that people enter is kept encrypted on the
// server only (see Storage below and README.md).
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

// SHA-256 of the one-time key that allows the first set-up. It stops working once the desk is set up.
const SETUP_HASH = '8927b71c463711294426eb6fc78bcdc1331835cabffd4629e32f40e1b8000409';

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
const INLINE = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

date_default_timezone_set('Europe/Berlin');

/** A mistake the person can fix. Its message is shown on the page. */
class Problem extends Exception {}

// ---------- Storage ----------
// The hosting lets PHP write only inside the website's folder, so the data is in private/ next to this
// file. Three things keep it private: only the owner's account may read the files, not the web server
// itself; each one is a PHP file that stops at once when its address is opened; and the content is encrypted.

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
    $base = __DIR__ . '/private';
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

function config(): ?array { return load('/config'); }

function ticket(int $id): ?array { return $id > 0 ? load("/tickets/$id") : null; }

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
        if ($t) $all[] = $t;
    }
    usort($all, fn($a, $b) => [$a['due'], $a['id']] <=> [$b['due'], $b['id']]);
    return $all;
}

function create(array $t): array
{
    return locked(function () use ($t) {
        // The number is never used twice, even after a ticket is deleted
        $last = (load('/counter') ?? ['last' => 0])['last'] + 1;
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

function discard(array $files): void
{
    foreach ($files as $f) @unlink(store('/files/' . $f['key']));
}

// ---------- Sign-in: one code each for the student and the coach ----------

function secureCookie(): bool { return !preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? ''); }

/** Changing a code also changes its signature, which signs out every device that used the old one. */
function signature(array $config, string $role, int $until): string
{
    return hash_hmac('sha256', "$role|$until|" . $config[$role . '_code'], $config['secret']);
}

function signIn(array $config, string $role): void
{
    $until = time() + 300 * 86400;
    setcookie('abitur', "$role.$until." . signature($config, $role, $until), [
        'expires' => $until, 'path' => '/abitur/', 'secure' => secureCookie(), 'httponly' => true, 'samesite' => 'Lax',
    ]);
}

function signOut(): void
{
    setcookie('abitur', '', ['expires' => 1, 'path' => '/abitur/', 'secure' => secureCookie(), 'httponly' => true, 'samesite' => 'Lax']);
}

function role(?array $config): ?string
{
    $parts = explode('.', (string) ($_COOKIE['abitur'] ?? ''));
    if (!$config || count($parts) !== 3) return null;
    [$role, $until, $sign] = $parts;
    if (!in_array($role, ['student', 'coach'], true) || (int) $until < time()) return null;
    return hash_equals(signature($config, $role, (int) $until), $sign) ? $role : null;
}

/** The visitor's address, scrambled. A whole IPv6 connection counts as one, because it has countless addresses. */
function visitor(array $config): string
{
    $raw = @inet_pton($_SERVER['REMOTE_ADDR'] ?? '') ?: '';
    return substr(hash_hmac('sha256', strlen($raw) === 16 ? substr($raw, 0, 8) : $raw, $config['secret']), 0, 24);
}

/** Checks a code. After 8 wrong ones, an address has to wait 15 minutes. */
function checkCode(array $config, string $code): string
{
    $who = visitor($config);
    // Counted before the check, so that many guesses at the same moment do not slip through
    locked(function () use ($who) {
        $tries = array_filter(load('/tries') ?? [], fn($t) => $t['since'] > time() - 900);
        $mine = $tries[$who] ?? ['since' => time(), 'count' => 0];
        if ($mine['count'] >= 8) throw new Problem('Zu viele Versuche. Bitte warte 15 Minuten. / Too many tries. Please wait 15 minutes.');
        $mine['count']++;
        save('/tries', [$who => $mine] + $tries);
    });
    foreach (['student', 'coach'] as $role) {
        if (password_verify($code, $config[$role . '_code'])) {
            // A right code does not count as a try. Earlier wrong ones stay, so that one code cannot be used to guess the other
            locked(function () use ($who) {
                $tries = load('/tries') ?? [];
                if (isset($tries[$who])) $tries[$who]['count']--;
                save('/tries', $tries);
            });
            return $role;
        }
    }
    throw new Problem('Dieser Code stimmt nicht. / This code is not right.');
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
        if (!isset(TYPES[$ext]) || !looksLike($ext, $sent['tmp_name'][$i])) {
            throw new Problem(tr("$shown kann ich nicht annehmen. Es gehen PDF, Fotos, Word, Excel, PowerPoint und Text.", "$shown is not accepted. PDF, photos, Word, Excel, PowerPoint and text files work."));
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
        header('Content-Disposition: ' . (in_array($f['ext'], INLINE, true) ? 'inline' : 'attachment') . fileName($f['name']));
        while (ob_get_level()) ob_end_clean();
        echo $content;
        exit;
    }
}

function fileName(string $name): string
{
    return '; filename="' . preg_replace('/[^A-Za-z0-9._ -]/', '_', $name) . "\"; filename*=UTF-8''" . rawurlencode($name);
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
        $message .= "--$part\r\nContent-Type: " . TYPES[$f['ext']] . "\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\""
            . str_replace("\r\n ", '', mb_encode_mimeheader(str_replace('"', "'", $f['name']), 'UTF-8', 'B', "\r\n")) . "\"\r\n\r\n" . chunk_split(base64_encode((string) reveal('/files/' . $f['key'])));
    }
    $headers = "From: Lernhilfe <$from>\r\nMIME-Version: 1.0\r\nAuto-Submitted: auto-generated\r\nContent-Type: multipart/mixed; boundary=\"$part\"";
    $subject = mb_encode_mimeheader(preg_replace('/\s+/u', ' ', $subject), 'UTF-8', 'B', "\r\n", 9);
    $ok = @mail($to, $subject, "$message--$part--\r\n", $headers, "-f$from");
    if (!$ok) error_log('abitur: the mail server did not accept an email');
    return $ok;
}

// ---------- Words and dates ----------

/** The student reads German, the coach English. */
function tr(string $de, string $en): string { return ($GLOBALS['role'] ?? null) === 'coach' ? $en : $de; }

function num(int $n): string { return number_format($n, 0, ',', '.'); }

function size(int $bytes): string
{
    return $bytes < 1024 ** 2 ? num(max(1, (int) round($bytes / 1024))) . ' KB' : number_format($bytes / 1024 ** 2, 1, ',', '.') . ' MB';
}

function day(string $date, ?bool $german = null): string
{
    $d = new DateTime($date);
    $names = $german ?? tr('de', 'en') === 'de' ? ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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
