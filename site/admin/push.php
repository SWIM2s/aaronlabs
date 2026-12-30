<?php
// Notifications on phones and computers, also while the website is closed (Web Push). Used by the world map (konto.php, live.php).
// The browser gives each device an address at the push service of its maker: Apple, Google, Mozilla or Microsoft. This file
// encrypts a message so that only that device can read it (RFC 8291), signs it with this website's key (RFC 8292) and sends it there.
// The key is made on the server the first time and stays there, encrypted, as /push. The devices are in the accounts, as "push".
// Needs ../coaching/lib.php and accounts.php.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const PUSH = '/push';
const PUSH_DEVICES = 10;   // for each account
// Only these addresses are ever contacted, so nobody can make the server open others
const PUSH_SERVICES = '~^https://(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|([a-z0-9-]+\.)?push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/[\x21-\x7e]{1,1000}$~D';
const POINT = '3059301306072a8648ce3d020106082a8648ce3d030107034200';   // what comes before a public P-256 key in a key file

function b64url(string $raw): string { return rtrim(strtr(base64_encode($raw), '+/', '-_'), '='); }
function unb64url(string $text): string { return (string) base64_decode(strtr($text, '-_', '+/')); }

/** A new P-256 key: [private key, public key as 65 bytes]. */
function curveKey(): array
{
    $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
    if (!$key) throw new RuntimeException('Could not make a push key: ' . openssl_error_string());
    $ec = openssl_pkey_get_details($key)['ec'];
    return [$key, "\x04" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT)];
}

/** A public key from a browser, or null if it is none. */
function curvePoint(string $raw): ?OpenSSLAsymmetricKey
{
    if (strlen($raw) !== 65 || $raw[0] !== "\x04") return null;
    return openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin(POINT) . $raw), 64, "\n") . "-----END PUBLIC KEY-----\n") ?: null;
}

/** The key of this website. A new one would silence every device, so it is made only once. */
function pushKey(): array
{
    return load(PUSH) ?? locked(function () {
        if ($made = load(PUSH)) return $made;
        [$key, $public] = curveKey();
        if (!openssl_pkey_export($key, $pem)) throw new RuntimeException('Could not save the push key: ' . openssl_error_string());
        $made = ['key' => $pem, 'public' => b64url($public), 'passes' => []];
        save(PUSH, $made);
        return $made;
    });
}

/** The signed pass for one push service. It is valid for 12 hours and used again, because Apple does not want a new one each time. */
function pushPass(string $service): string
{
    $made = pushKey();
    $pass = $made['passes'][$service] ?? null;
    if (!$pass || $pass['until'] < time() + 3600) {
        $until = time() + 43200;
        $text = b64url('{"typ":"JWT","alg":"ES256"}') . '.' . b64url(json_encode(['aud' => $service, 'exp' => $until, 'sub' => 'https://aaronlab.de/'], JSON_UNESCAPED_SLASHES));
        if (!openssl_sign($text, $der, $made['key'], OPENSSL_ALGO_SHA256)) throw new RuntimeException('Could not sign: ' . openssl_error_string());
        // OpenSSL wraps the two numbers of the signature, the pass needs them bare, 32 bytes each
        $r = substr($der, 4, ord($der[3]));
        $s = substr($der, 6 + strlen($r));
        $bare = fn(string $n) => str_pad(ltrim($n, "\0"), 32, "\0", STR_PAD_LEFT);
        $pass = ['text' => $text . '.' . b64url($bare($r) . $bare($s)), 'until' => $until];
        locked(function () use ($service, $pass) {
            $now = load(PUSH);
            $now['passes'] = [$service => $pass] + array_filter($now['passes'], fn($p) => $p['until'] > time());
            save(PUSH, $now);
        });
    }
    return "vapid t={$pass['text']}, k={$made['public']}";
}

/** Encrypts a message for one device. */
function sealPush(string $text, array $device): string
{
    [$key, $public] = curveKey();
    $theirs = unb64url($device['p256dh']);
    $shared = openssl_pkey_derive(curvePoint($theirs), $key, 32);
    if ($shared === false) throw new RuntimeException('Could not encrypt a message: ' . openssl_error_string());
    $secret = hash_hkdf('sha256', $shared, 32, "WebPush: info\0" . $theirs . $public, unb64url($device['auth']));
    $salt = random_bytes(16);
    $sealed = openssl_encrypt($text . "\x02", 'aes-128-gcm', hash_hkdf('sha256', $secret, 16, "Content-Encoding: aes128gcm\0", $salt), OPENSSL_RAW_DATA, hash_hkdf('sha256', $secret, 12, "Content-Encoding: nonce\0", $salt), $tag);
    return $salt . pack('N', 4096) . chr(65) . $public . $sealed . $tag;
}

/** The devices of an account that get notifications. Signing out or a new password ends them, because each belongs to a sign-in. */
function pushDevices(array $account): array
{
    if (empty($account['push'])) return [];
    $own = empty($account['owner']) ? '' : hash('sha256', config()['board_key']);
    return array_filter($account['push'], fn($d) => $own !== '' ? $d['by'] === $own : ($account['devices'][$d['by']] ?? 0) > time());
}

/**
 * Sends a message to all devices of an account and returns whether at least one push service took it. Never call it inside locked().
 * $message: title, body, url (where a tap leads) and tag (a new message with the same one replaces the old). $seconds: how long it is worth delivering. $only: one device instead of all.
 */
function push(string $id, array $message, int $seconds, string $only = ''): bool
{
    try { return pushNow($id, $message, $seconds, $only); } catch (Throwable $error) { error_log('push: ' . $error); return false; }
}

function pushNow(string $id, array $message, int $seconds, string $only): bool
{
    $devices = pushDevices(people()['accounts'][$id] ?? []);
    if ($only !== '') $devices = array_intersect_key($devices, [$only => 1]);
    if (!$devices) return false;
    $text = json_encode($message, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $all = curl_multi_init();
    $calls = [];
    foreach ($devices as $name => $d) {
        $call = curl_init($d['to']);
        curl_setopt_array($call, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => sealPush($text, $d), CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8,
            CURLOPT_HTTPHEADER => ['Authorization: ' . pushPass('https://' . parse_url($d['to'], PHP_URL_HOST)), 'Content-Type: application/octet-stream', 'Content-Encoding: aes128gcm',
                "TTL: $seconds", 'Urgency: high', 'Topic: ' . substr(hash('sha256', $message['tag']), 0, 32), 'Expect:']]);
        curl_multi_add_handle($all, $call);
        $calls[$name] = $call;
    }
    do { $state = curl_multi_exec($all, $running); if ($running) curl_multi_select($all, 1); } while ($running && $state === CURLM_OK);
    $sent = false;
    $gone = [];
    foreach ($calls as $name => $call) {
        $status = curl_getinfo($call, CURLINFO_RESPONSE_CODE);
        if ($status >= 200 && $status < 300) $sent = true;
        elseif ($status === 404 || $status === 410) $gone[$name] = true;   // turned off in the browser, or the app was deleted
        else error_log('push: ' . parse_url($devices[$name]['to'], PHP_URL_HOST) . " $status " . curl_error($call) . ' ' . substr((string) curl_multi_getcontent($call), 0, 200));
        curl_multi_remove_handle($all, $call);
    }
    curl_multi_close($all);
    if ($gone) changePeople(function (array &$all) use ($id, $gone) {
        if (isset($all['accounts'][$id]['push'])) $all['accounts'][$id]['push'] = array_diff_key($all['accounts'][$id]['push'], $gone);
    });
    return $sent;
}

/** Turns notifications on for this device. $new: someone just pressed the button, so the first one arrives right away. Otherwise the page only reports that it is still on. */
function pushOn(string $id, array $all, array $hello, bool $new): void
{
    $to = typed('to');
    $mark = cookie(PUSH_COOKIE) ?: bin2hex(random_bytes(24));
    $device = ['to' => $to, 'p256dh' => typed('p256dh'), 'auth' => typed('auth'), 'by' => hash('sha256', !empty($all['accounts'][$id]['owner']) ? config()['board_key'] : cookie(COOKIE)), 'at' => hash('sha256', $mark)];
    $wrong = tr('Dieser Browser kann leider keine Mitteilungen empfangen.', 'This browser cannot receive notifications.');
    if (!preg_match(PUSH_SERVICES, $to) || !curvePoint(unb64url($device['p256dh'])) || strlen(unb64url($device['auth'])) !== 16) throw new Problem($wrong);
    $name = substr(hash('sha256', $to), 0, 24) . 'd';   // the letter keeps PHP from turning it into a number
    if (!$new && ($all['accounts'][$id]['push'][$name] ?? null) === $device) return;
    remember(PUSH_COOKIE, $mark, '/');
    limited(["push-$id" => 20], 3600, tr('Zu viele Versuche. Bitte warte eine Stunde.', 'Too many tries. Please wait an hour.'));
    changePeople(function (array &$all) use ($id, $name, $device) {
        if (!isset($all['accounts'][$id])) return;
        // Whoever used this device before no longer gets anything here
        foreach ($all['accounts'] as &$a) unset($a['push'][$name]);
        unset($a);
        $all['accounts'][$id]['push'] = array_slice(pushDevices($all['accounts'][$id]), 1 - PUSH_DEVICES, null, true) + [$name => $device];
    });
    if (!$new) return;
    if (!push($id, $hello, 600, $name)) {
        pushOff($id, $to);
        throw new Problem(tr('Das hat gerade nicht geklappt. Versuch es bitte später noch einmal.', 'That did not work. Please try again later.'));
    }
}

function pushOff(string $id, string $to): void
{
    changePeople(function (array &$all) use ($id, $to) { unset($all['accounts'][$id]['push'][substr(hash('sha256', $to), 0, 24) . 'd']); });
}
