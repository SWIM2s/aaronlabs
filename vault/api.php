<?php
// Keeps and returns encrypted data for vault.js. There are no cookies: signing in returns a token that the
// open page keeps in its memory and sends with every request, in the header X-Vault.
//   POST with JSON {do: …}           see the list at the end
//   POST ?file=ID&part=N             keeps one part of a file; the body is the part
//   GET  ?file=ID&part=N             returns it
//   POST ?backup with token=…        everything in one file, still encrypted. Its format is in backup.js
declare(strict_types=1);
require __DIR__ . '/store.php';

function reply(array $data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit;
}

/** Text of Base64 characters or hex, as crypto.js makes it. */
function code(array $in, string $name, int $max = 200): string
{
    $value = $in[$name] ?? null;
    if (!is_string($value) || strlen($value) > $max || !preg_match('~^[A-Za-z0-9+/]+={0,2}$~D', $value)) throw new Refused('incomplete', 400);
    return $value;
}

/** What the browser needs to unlock: worthless without the password or the recovery key. */
function opened(array $account, string $token): array
{
    return ['token' => $token, 'account' => array_intersect_key($account, array_flip(['salt', 'rounds', 'key', 'recoveryKey']))] + load('index');
}

function password(array $in): array
{
    $rounds = $in['rounds'] ?? null;
    if (!is_int($rounds) || $rounds < 600000 || $rounds > 10000000) throw new Refused('incomplete', 400);
    return ['salt' => code($in, 'salt'), 'rounds' => $rounds, 'proof' => hash('sha256', code($in, 'proof')), 'key' => code($in, 'key')];
}

function recovery(array $in): array
{
    return ['recoveryProof' => hash('sha256', code($in, 'recoveryProof')), 'recoveryKey' => code($in, 'recoveryKey')];
}

function maySetUp(array $in): void
{
    if (load('account')) throw new Refused('exists', 409);
    if (parts()) throw new RuntimeException('account.php is missing, but there are files. Restore the folder private/ from the backup of the hosting.');
    if (!is_string($in['setup'] ?? null) || !hash_equals(SETUP_HASH, hash('sha256', $in['setup']))) throw new Refused('link', 403);
}

function backup(): void
{
    $made = locked(function () {
        $account = load('account');
        return ['account' => array_intersect_key($account, array_flip(['salt', 'rounds', 'key', 'recoveryKey'])), 'index' => load('index')['index'], 'parts' => parts()];
    });
    $head = json_encode($made, JSON_THROW_ON_ERROR);
    $start = "AARONVAULT1\n" . pack('N', strlen($head)) . $head;
    set_time_limit(0);
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="vault-' . (new DateTime('now', new DateTimeZone('Europe/Berlin')))->format('Y-m-d') . '.backup"');
    // If anything goes missing on the way, the browser notices that the size is wrong
    header('Content-Length: ' . (strlen($start) + array_sum(array_column($made['parts'], 2))));
    while (ob_get_level()) ob_end_clean();
    echo $start;
    foreach ($made['parts'] as [$id, $n]) {
        $file = @fopen(store("files/$id-$n"), 'rb');
        if (!$file) exit;
        fseek($file, strlen(GUARD));
        fpassthru($file);
        fclose($file);
        flush();
    }
    exit;
}

privateHeaders();
try {
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $token = $_SERVER['HTTP_X_VAULT'] ?? null;
    if ($post && isset($_GET['backup'])) {
        if (!signedIn($_POST['token'] ?? null)) throw new Refused('signed out', 401);
        backup();
    }
    if (isset($_GET['file'])) {
        if (!signedIn($token)) throw new Refused('signed out', 401);
        $id = $_GET['file'];
        $part = $_GET['part'] ?? null;
        if (!isId($id) || !is_string($part) || !preg_match('/^\d{1,3}$/D', $part) || (int) $part >= MAX_PARTS) throw new Refused('incomplete', 400);
        $name = "files/$id-" . (int) $part;
        if ($post) {
            $content = (string) file_get_contents('php://input', false, null, 0, PART + 1000);
            if (strlen($content) < 28 || strlen($content) > PART + 28 || strlen($content) !== (int) ($_SERVER['CONTENT_LENGTH'] ?? 0)) throw new Refused('incomplete', 400);
            keep($name, $content);
            reply(['ok' => true]);
        }
        $content = reveal($name);
        if ($content === null) throw new Refused('gone', 404);
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . strlen($content));
        echo $content;
        exit;
    }

    $in = $post ? json_decode((string) file_get_contents('php://input', false, null, 0, MAX_INDEX + 10000), true, 8) : null;
    if (!is_array($in)) throw new Refused('incomplete', 400);
    switch ($in['do'] ?? '') {
        // Without signing in
        case 'start':
            $account = load('account');
            reply($account ? ['made' => true, 'salt' => $account['salt'], 'rounds' => $account['rounds']] : ['made' => false]);
        case 'may set up':
            maySetUp($in);
            reply(['ok' => true]);
        case 'set up':
            reply(locked(function () use ($in) {
                maySetUp($in);
                $account = password($in) + recovery($in);
                save('index', ['rev' => 1, 'index' => code($in, 'index', MAX_INDEX)]);
                save('account', $account);
                return opened($account, startSession(true));
            }));
        case 'open':
            reply(locked(fn() => opened(check($in['proof'] ?? null), startSession())));
        case 'new password':
        case 'new recovery key':
            // Needs the password or the recovery key again, not only an open page. All other devices are signed out
            reply(locked(function () use ($in) {
                $account = array_replace(check($in['with'] ?? null), $in['do'] === 'new password' ? password($in) : recovery($in));
                save('account', $account);
                return opened($account, startSession(true));
            }));
    }

    if (!signedIn($token)) throw new Refused('signed out', 401);
    switch ($in['do'] ?? '') {
        case 'index': reply(load('index'));
        case 'old files': reply(['ids' => oldFiles()]);
        case 'save':
            $index = code($in, 'index', MAX_INDEX);
            reply(locked(function () use ($in, $index) {
                $rev = load('index')['rev'];
                // Changed on another device since this one loaded it. Nothing is overwritten
                if (($in['rev'] ?? null) !== $rev) throw new Refused('changed elsewhere', 409);
                save('index', ['rev' => $rev + 1, 'index' => $index]);
                return ['rev' => $rev + 1];
            }));
        case 'delete':
            if (!isId($in['id'] ?? null)) throw new Refused('incomplete', 400);
            foreach (parts($in['id']) as [$id, $n]) @unlink(store("files/$id-$n"));
            reply(['ok' => true]);
        case 'lock':
            locked(fn() => save('sessions', array_diff_key(load('sessions') ?? [], [hash('sha256', $token) => 1])));
            reply(['ok' => true]);
    }
    throw new Refused('unknown', 400);
} catch (Refused $refused) {
    reply(['error' => $refused->getMessage()], $refused->getCode());
} catch (Throwable $error) {
    error_log('vault: ' . $error);
    reply(['error' => 'server'], 500);
}
