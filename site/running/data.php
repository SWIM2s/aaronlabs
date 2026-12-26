<?php
// The running data, only for Aaron. It uses the password of the coaching desk and its private folder on the server.
//   GET              the data, on a device that is signed in; otherwise 401
//   POST password    signs this device in and answers with the data
//   POST out         signs this device out
//   GET ?key         the public key that .github/workflows/update-running.yml locks the data with
// data.enc is public, but only this server has the key that opens it.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../coaching/lib.php';

const KEY = '/running-key';

/** The key pair that locks the data. The private half never leaves the server's private folder. */
function runningPair()
{
    $pem = reveal(KEY) ?? locked(function () {
        if ($made = reveal(KEY)) return $made;
        $pair = openssl_pkey_new(['private_key_bits' => 3072, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        if (!$pair || !openssl_pkey_export($pair, $pem)) throw new RuntimeException('Could not make the running key: ' . openssl_error_string());
        keep(KEY, $pem);
        return $pem;
    });
    $pair = openssl_pkey_get_private($pem);
    if (!$pair) throw new RuntimeException('The running key is damaged');
    return $pair;
}

/** Opens data.enc. Null means that nothing was locked for this server yet. */
function runningData(): ?string
{
    $box = is_file(__DIR__ . '/data.enc') ? json_decode((string) file_get_contents(__DIR__ . '/data.enc'), true) : null;
    if (!is_array($box)) return null;
    $part = fn(string $name) => (string) base64_decode($box[$name] ?? '', true);
    // The key was replaced: the next update locks the data again
    if (!openssl_private_decrypt($part('key'), $key, runningPair(), OPENSSL_PKCS1_OAEP_PADDING)) return null;
    $data = openssl_decrypt($part('data'), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $part('iv'), $part('tag'));
    if ($data === false) throw new RuntimeException('data.enc is damaged');
    return $data;
}

function answer(int $status, string $json): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo $json;
}

function refuse(string $problem = ''): void { answer(401, json_encode(['problem' => $problem], JSON_THROW_ON_ERROR)); }

run(function () {
    if (isset($_GET['key'])) {
        header('Content-Type: text/plain; charset=utf-8');
        echo openssl_pkey_get_details(runningPair())['key'];
        return;
    }
    $config = config();
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (typed('do') === 'out') { remember('lab-running', '', '/running/'); refuse(); return; }
        if (!isset($config['password'])) { refuse('There is no password yet. Please choose one on your coaching desk first.'); return; }
        try { limited(['enter-' . visitor() => 10], 900, 'Too many tries. Please wait 15 minutes.'); } catch (Problem $p) { refuse($p->getMessage()); return; }
        if (!password_verify(typed('password'), $config['password'])) { refuse('This password is not right.'); return; }
    } elseif (!isset($config['password']) || !hash_equals(runningKey($config), cookie('lab-running'))) { refuse(); return; }
    $data = runningData();
    remember('lab-running', runningKey($config), '/running/');   // another 400 days
    answer($data === null ? 503 : 200, $data ?? '{}');
});
