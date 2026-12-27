<?php
// Face ID and Touch ID. Browsers call this a passkey: the device keeps a private key behind Face ID and signs a
// question from this server with it. The server only knows the public half, which is of no use to anyone else.
// The browser's part is in signin.js. The standard is https://www.w3.org/TR/webauthn-3/
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const QUESTION_SECONDS = 600;
const MAX_PASSKEYS = 20;

function b64(string $bytes): string { return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '='); }

function unb64($text): string { return is_string($text) ? (string) base64_decode(strtr($text, '-_', '+/'), true) : ''; }

/** The website a passkey belongs to. */
function site(): string { return secureCookie() ? 'aaronlab.de' : 'localhost'; }

/** Always the same for Aaron, so a device replaces its old passkey instead of collecting several. */
function person(): string { return substr(hash_hmac('sha256', 'signin person', vault()['key'], true), 0, 16); }

/** A random question for the device to sign. The seal shows that it came from here, so visitors leave nothing on the server. */
function question(): string
{
    $body = pack('N', time()) . random_bytes(16);
    return b64($body . hash_hmac('sha256', 'signin question' . $body, vault()['key'], true));
}

function isQuestion(string $question): bool
{
    $raw = unb64($question);
    if (strlen($raw) !== 52) return false;
    $body = substr($raw, 0, 20);
    $age = time() - unpack('N', $body)[1];
    return hash_equals(hash_hmac('sha256', 'signin question' . $body, vault()['key'], true), substr($raw, 20)) && $age >= 0 && $age <= QUESTION_SECONDS;
}

/** What the browser and the device say about this moment. Everything has to fit before the signature matters. */
function checked(string $type): array
{
    $client = unb64($_POST['client'] ?? '');
    $device = unb64($_POST['device'] ?? '');
    $said = json_decode($client, true);
    $question = is_array($said) && is_string($said['challenge'] ?? null) ? $said['challenge'] : '';
    if (!isQuestion($question)) throw new Problem('That took too long. Please try again.');
    $origin = (secureCookie() ? 'https://' : 'http://') . hostName();
    if (($said['type'] ?? '') !== $type || ($said['origin'] ?? '') !== $origin || ($said['crossOrigin'] ?? false) !== false
        || strlen($device) < 37 || !hash_equals(hash('sha256', site(), true), substr($device, 0, 32))
        || (ord($device[32]) & 5) !== 5) {   // 1: someone was there, 4: Face ID, Touch ID or the device's code was right
        throw new Problem('That did not work. Please try again.');
    }
    return ['client' => $client, 'device' => $device, 'question' => $question, 'count' => unpack('N', substr($device, 33, 4))[1]];
}

/** Each question counts once. Call this inside locked(). */
function spend(string $question): void
{
    $spent = array_filter(load('/spent') ?? [], fn($until) => $until > time());
    $name = hash('sha256', unb64($question));
    if (isset($spent[$name])) throw new Problem('That did not work. Please try again.');
    save('/spent', [$name => time() + QUESTION_SECONDS + 60] + $spent);
}

/** Keeps the public key of this device. Only call it when the device is signed in. */
function addPasskey(): void
{
    $said = checked('webauthn.create');
    $id = unb64($_POST['id'] ?? '');
    $pem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(unb64($_POST['public'] ?? '')), 64, "\n") . "-----END PUBLIC KEY-----\n";
    $key = openssl_pkey_get_public($pem);
    $kind = $key ? openssl_pkey_get_details($key) : [];
    $good = ($kind['ec']['curve_name'] ?? '') === 'prime256v1' || (isset($kind['rsa']) && $kind['bits'] >= 2048);
    // After the counter come 16 bytes for the kind of device, the length of the id and the id itself
    $inside = strlen($said['device']) >= 55 && (ord($said['device'][32]) & 64) ? substr($said['device'], 55, unpack('n', substr($said['device'], 53, 2))[1]) : '';
    if (!$good || $id === '' || strlen($id) > 1023 || !hash_equals($inside, $id)) throw new Problem('This device could not be added. Your password still works.');
    $name = line('name', 40) ?: 'Device';
    locked(function () use ($said, $id, $pem, $name) {
        $config = load('/config');
        if (!isCoach($config)) throw new Problem('Please sign in again first.');
        spend($said['question']);
        $all = $config['passkeys'] ?? [];
        if (count($all) >= MAX_PASSKEYS) throw new Problem('There are too many devices. Please remove one first.');
        $all[b64($id)] = ['key' => $pem, 'name' => $name, 'made' => time(), 'count' => $said['count']];
        save('/config', ['passkeys' => $all] + $config);
    });
}

/** Checks the signature of a device. Returns the settings if it is right, and stops with a Problem if not. */
function usePasskey(): array
{
    $said = checked('webauthn.get');
    $id = b64(unb64($_POST['id'] ?? ''));
    return locked(function () use ($said, $id) {
        $config = load('/config');
        $known = $config['passkeys'][$id] ?? null;
        if (!$known) throw new Problem('This device is not known here any more. Sign in with your password and turn it on again.');
        if (openssl_verify($said['device'] . hash('sha256', $said['client'], true), unb64($_POST['signature'] ?? ''), $known['key'], OPENSSL_ALGO_SHA256) !== 1) throw new Problem('That did not work. Please try again.');
        // Some devices count their signatures; a copy of one would fall behind. Apple's always say 0
        if (($said['count'] || $known['count']) && $said['count'] <= $known['count']) throw new Problem('That did not work. Please use your password.');
        spend($said['question']);
        $config['passkeys'][$id]['count'] = $said['count'];
        save('/config', $config);
        return $config;
    });
}

function removePasskey(string $id): void
{
    locked(function () use ($id) {
        $config = load('/config');
        unset($config['passkeys'][$id]);
        save('/config', $config);
    });
}
