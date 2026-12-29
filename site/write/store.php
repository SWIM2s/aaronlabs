<?php
// The writing space: the private link and the storage of documents.
// Nothing private is in this repository. Documents and pictures are kept encrypted on the server only,
// in the same way as those of the coaching desk (see README.md).
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

// SHA-256 of the key in the private link. To replace a link that got into the wrong hands, make a new
// key of 48 hex characters and put its SHA-256 here. The old link and all signed-in devices then stop working.
const LINK_HASH = 'ef1f0aac28104e2937f0b572801de8dbec56f7231875b25caca60a4ca8ab1755';

const MAX_TEXT = 1000000;
const MAX_PICTURE = 8 * 1024 * 1024;

date_default_timezone_set('Europe/Berlin');

// ---------- Signing in: at /signin/, like all private pages, or with the private link ----------

function remember(string $key): void
{
    $local = preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '');
    setcookie('write', $key, ['expires' => $key === '' ? 1 : time() + 400 * 86400, 'path' => '/write/', 'secure' => !$local, 'httponly' => true, 'samesite' => 'Lax']);
}

function right($key): bool { return is_string($key) && hash_equals(LINK_HASH, hash('sha256', $key)); }

function signedIn(): bool { return right($_COOKIE['write'] ?? null) || signedInEverywhere() || invited(); }

/** The sign-in of all private pages. signIn() in ../coaching/lib.php keeps the fingerprint of its cookie in this file. */
function signedInEverywhere(): bool
{
    $key = $_COOKIE['lab'] ?? null;
    $print = @file_get_contents(dirname(__DIR__) . '/abitur/private/signin.php');
    return is_string($key) && is_string($print) && hash_equals($print, GUARD . hash('sha256', $key));
}

/** An account of someone else that Aaron opened Write to in the admin panel. tellWrite() in ../admin/accounts.php keeps the list. */
function invited(): bool
{
    $key = $_COOKIE['welt-konto'] ?? null;
    $list = json_decode(substr((string) @file_get_contents(dirname(__DIR__) . '/abitur/private/write.php'), strlen(GUARD)), true);
    return is_string($key) && is_array($list) && ($list[hash('sha256', $key)] ?? 0) > time();
}

/** Changes only count when they come from this website. */
function checkOrigin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($_SERVER['REQUEST_METHOD'] !== 'GET' && $origin !== null && preg_replace('~^https?://~', '', $origin) !== $_SERVER['HTTP_HOST']) {
        http_response_code(403);
        exit;
    }
}

function privateHeaders(): void
{
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
}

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
            if (glob("$base/*/documents/*.php")) throw new RuntimeException('key.php is missing, but there are documents. Restore it from the backup.');
            $name = bin2hex(random_bytes(12));
            foreach (['', '/documents', '/pictures'] as $sub) if (!mkdir("$base/$name$sub", 0700)) throw new RuntimeException('The private folder cannot be filled');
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

/** Runs one change at a time, so that two requests never overwrite each other. */
function locked(callable $change)
{
    $lock = fopen(store('/lock'), 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Could not lock the documents');
    try { return $change(); } finally { flock($lock, LOCK_UN); fclose($lock); }
}

/** A document: text, title, at (when it was saved), rev (counts the saves), by (which open page saved it), pictures (their names). */
function document(string $id): ?array
{
    $text = reveal("/documents/$id");
    return $text === null ? null : json_decode($text, true, 8, JSON_THROW_ON_ERROR);
}

function saveDocument(string $id, array $d): void
{
    keep("/documents/$id", json_encode($d, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
}

/** All documents without their text, the latest first. */
function documents(): array
{
    $all = [];
    foreach (glob(store('/documents/*')) ?: [] as $file) {
        $id = basename($file, '.php');
        if (!isId($id)) continue;
        // One damaged file must not hide all the others
        try { $d = document($id); } catch (Throwable $error) { error_log('write: ' . $error->getMessage()); continue; }
        $all[] = ['id' => $id, 'title' => $d['title'], 'at' => $d['at']];
    }
    usort($all, fn($a, $b) => $b['at'] <=> $a['at']);
    return $all;
}

function isId($id): bool { return is_string($id) && preg_match('/^[0-9a-f]{12}$/D', $id) === 1; }

function isPicture($name): bool { return is_string($name) && preg_match('/^[a-z0-9-]{1,60}\.(jpg|png)$/D', $name) === 1; }
