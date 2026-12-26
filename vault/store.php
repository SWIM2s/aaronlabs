<?php
// The vault: storage on the server. Everything that matters arrives here already encrypted by the
// browser (see crypto.js). The server never sees the password, a file, a file name or a category.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

// SHA-256 of the key in the set-up link. The link can only create a vault, and only while there is none.
const SETUP_HASH = '5b9aba1f629d82d9a71ee407505196016d8e21c8db0ff43d20f66b13a540df74';

const PART = 2 * 1024 * 1024;            // files travel in parts of this size, before encryption
const MAX_PARTS = 150;                   // 300 MB for one file
const MAX_INDEX = 3 * 1024 * 1024;
const SESSION = 12 * 3600;

// The hosting lets PHP write only inside the website's folder. Each stored file is therefore a PHP file
// that stops at once when its address is opened, and only the owner's account may read it.
const GUARD = "<?php http_response_code(404); __halt_compiler();\n";

/** Something the page can explain to the person. */
class Refused extends Exception {}

function store(string $name): string { return __DIR__ . "/private/$name.php"; }

/** Creates the private folder the first time. */
function prepare(): void
{
    $base = __DIR__ . '/private';
    foreach ([$base, "$base/files"] as $dir) if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException('The private folder cannot be created');
    if (!is_file("$base/.htaccess")) file_put_contents("$base/.htaccess", "Require all denied\n");
    // A little room to give up when the server is full, so that signing in and deleting still work
    if (!is_file(store('spare')) && @file_put_contents(store('spare'), GUARD . str_repeat('-', 400000)) === false) @unlink(store('spare'));
}

/** Writes a file in one step, so that nobody ever reads half of it. */
function keep(string $name, string $content, bool $again = false): void
{
    $file = store($name);
    $new = $file . '.' . bin2hex(random_bytes(4)) . '.new.php';
    $old = umask(0077);
    $ok = @file_put_contents($new, GUARD . $content) === strlen(GUARD) + strlen($content) && @rename($new, $file);
    umask($old);
    if ($ok) return;
    @unlink($new);
    if ($again || strncmp($name, 'files/', 6) === 0 || !@unlink(store('spare'))) throw new Refused('full', 507);
    keep($name, $content, true);
}

function reveal(string $name): ?string
{
    if (!is_file(store($name))) return null;
    $content = file_get_contents(store($name), false, null, strlen(GUARD));
    if ($content === false) throw new RuntimeException('Unreadable file: ' . $name);
    return $content;
}

function load(string $name): ?array
{
    $text = reveal($name);
    return $text === null ? null : json_decode($text, true, 8, JSON_THROW_ON_ERROR);
}

function save(string $name, array $data): void { keep($name, json_encode($data, JSON_THROW_ON_ERROR)); }

/** Runs one change at a time, so that two requests never overwrite each other. */
function locked(callable $change)
{
    prepare();
    $lock = fopen(store('lock'), 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Could not lock the vault');
    try { return $change(); } finally { flock($lock, LOCK_UN); fclose($lock); }
}

function isId($id): bool { return is_string($id) && preg_match('/^[0-9a-f]{24}$/D', $id) === 1; }

/** The stored parts of a file, or of all files, in order: [id, number, size]. */
function parts(string $id = '*'): array
{
    $all = [];
    foreach (glob(store("files/$id-*")) ?: [] as $file) {
        if (preg_match('/^([0-9a-f]{24})-(\d+)\.php$/D', basename($file), $m)) $all[] = [$m[1], (int) $m[2], filesize($file) - strlen(GUARD)];
    }
    sort($all);
    return $all;
}

/** Files whose upload began more than a day ago. The page removes those that its list does not name. */
function oldFiles(): array
{
    $old = [];
    foreach (parts() as [$id, $n]) $old[$id] = ($old[$id] ?? true) && filemtime(store("files/$id-$n")) < time() - 86400;
    return array_keys(array_filter($old));
}

// ---------- Signing in ----------

/** Counts wrong tries. After 10, this connection has to wait 15 minutes. A whole IPv6 connection counts as one. */
function tried(string $salt, bool $wrong): void
{
    $raw = @inet_pton($_SERVER['REMOTE_ADDR'] ?? '') ?: '';
    $who = substr(hash_hmac('sha256', strlen($raw) === 16 ? substr($raw, 0, 8) : $raw, $salt), 0, 24);
    $tries = array_filter(load('tries') ?? [], fn($t) => $t['until'] > time());
    if (($tries[$who]['count'] ?? 0) >= 10) throw new Refused('wait', 429);
    if (!$wrong) return;
    $tries[$who] ??= ['until' => time() + 900, 'count' => 0];
    $tries[$who]['count']++;
    save('tries', $tries);
}

/** Is this the proof that only someone with the password or the recovery key can work out? Call it inside locked(). */
function check($proof): array
{
    $account = load('account');
    if (!$account) throw new Refused('none', 404);
    tried($account['salt'], false);
    $hash = hash('sha256', is_string($proof) ? $proof : '');
    if (!hash_equals($account['proof'], $hash) && !hash_equals($account['recoveryProof'], $hash)) {
        tried($account['salt'], true);
        throw new Refused('wrong', 403);
    }
    return $account;
}

function startSession(bool $alone = false): string
{
    $token = bin2hex(random_bytes(32));
    $open = $alone ? [] : array_filter(load('sessions') ?? [], fn($until) => $until > time());
    save('sessions', $open + [hash('sha256', $token) => time() + SESSION]);
    return $token;
}

function signedIn($token): bool
{
    return is_string($token) && $token !== '' && ((load('sessions') ?? [])[hash('sha256', $token)] ?? 0) > time();
}

function privateHeaders(): void
{
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header('Cross-Origin-Opener-Policy: same-origin');
    header('Cross-Origin-Resource-Policy: same-origin');
    if (!empty($_SERVER['HTTPS'])) header('Strict-Transport-Security: max-age=31536000');
}
