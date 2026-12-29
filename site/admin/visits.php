<?php
// Notes when a page is opened: when, which page, with what kind of device, and by whom if the device is signed in.
// Kept encrypted in the private folder on the server for 30 days, one file a day, and left out of the backup.
// No address of a connection is kept. A code tells the visitors of one day apart; the next day it is another one.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const VISIT_DAYS = 30;
const PAUSE_ENDS_VISIT = 1800;   // after half an hour without a new page, the next one is a new visit

// Well-known crawlers by the name in their signature, and what they are for
const CRAWLERS = [
    'Googlebot' => 'Google search', 'GoogleOther' => 'Google', 'Google-InspectionTool' => 'Google', 'bingbot' => 'Bing search', 'DuckDuckBot' => 'DuckDuckGo search',
    'YandexBot' => 'Yandex search', 'Applebot' => 'Apple, for Siri and search', 'Baiduspider' => 'Baidu search',
    'GPTBot' => 'OpenAI, for training', 'OAI-SearchBot' => 'ChatGPT search', 'ChatGPT-User' => 'ChatGPT, asked by a person',
    'ClaudeBot' => 'Anthropic, for training', 'Claude-User' => 'Claude, asked by a person', 'Claude-SearchBot' => 'Claude search', 'PerplexityBot' => 'Perplexity search',
    'CCBot' => 'Common Crawl, a public archive', 'Bytespider' => 'ByteDance', 'Amazonbot' => 'Amazon', 'meta-externalagent' => 'Meta, for training',
    'AhrefsBot' => 'Ahrefs, link statistics', 'SemrushBot' => 'Semrush, link statistics', 'MJ12bot' => 'Majestic, link statistics',
    'WhatsApp' => 'Preview of a shared link', 'facebookexternalhit' => 'Preview of a shared link', 'TelegramBot' => 'Preview of a shared link',
    'Slackbot' => 'Preview of a shared link', 'Discordbot' => 'Preview of a shared link', 'Twitterbot' => 'Preview of a shared link', 'LinkedInBot' => 'Preview of a shared link',
];
const UNKNOWN = 'Unknown program';

/** The name of a program, or an empty text for a person with a browser. $script: the page itself reports the visit. */
function crawler(string $agent, bool $script = false): string
{
    foreach (CRAWLERS as $name => $what) if (stripos($agent, $name) !== false) return $name;
    if (preg_match('/[a-z0-9._-]*(?:bot|crawl|spider|slurp|scan|monitor|preview|fetch|headless)[a-z0-9._-]*/i', $agent, $m)) return substr($m[0], 0, 40);
    if (strncmp($agent, 'Mozilla/', 8) !== 0) return preg_match('~^[A-Za-z][A-Za-z0-9._-]{1,39}~', $agent, $m) ? $m[0] : UNKNOWN;
    // Browsers say that someone is opening a page. Programs that only pretend to be a browser mostly forget this
    return $script || ($_SERVER['HTTP_SEC_FETCH_MODE'] ?? '') === 'navigate' ? '' : UNKNOWN;
}

function device(string $agent): string
{
    $first = function (array $names) use ($agent) { foreach ($names as $sign => $name) if (strpos($agent, $sign) !== false) return $name; return ''; };
    $browser = $first(['Edg' => 'Edge', 'OPR/' => 'Opera', 'SamsungBrowser' => 'Samsung Internet', 'Firefox' => 'Firefox', 'FxiOS' => 'Firefox', 'CriOS' => 'Chrome', 'Chrome' => 'Chrome', 'Safari' => 'Safari']);
    $on = $first(['iPhone' => 'iPhone', 'iPad' => 'iPad', 'Android' => 'Android', 'Macintosh' => 'Mac', 'Windows' => 'Windows', 'CrOS' => 'Chromebook', 'Linux' => 'Linux']);
    return implode(', ', array_filter([$browser, $on])) ?: 'Another browser';
}

/** Notes that a page was opened. A problem here never reaches the visitor. $who: the account someone signed in to just now. */
function visited(string $path, bool $script = false, string $who = ''): void
{
    try {
        // Browsers sometimes load a page ahead that nobody opened
        if (stripos($_SERVER['HTTP_SEC_PURPOSE'] ?? '', 'prefetch') !== false) return;
        $agent = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 400);
        $crawler = crawler($agent, $script);
        if ($crawler === '' && $who === '') $who = isCoach(config()) ? 'aaron' : me(people());
        $day = date('Y-m-d');
        $file = store("/visits/$day");
        if (!is_dir(dirname($file)) && !@mkdir(dirname($file), 0700) && !is_dir(dirname($file))) return;
        // A flood of requests must not fill the server or make the panel too heavy to open. Programs reach the limit first, so people still show up
        clearstatcache();
        if ((is_file($file) ? filesize($file) : 0) > ($crawler === '' ? 400 : 200) * 1024) return;
        $line = json_encode([
            'at' => time(), 'by' => substr(hash_hmac('sha256', visitor() . $agent . $day, vault()['key']), 0, 12),
            'path' => $path, 'who' => $who, 'crawler' => $crawler, 'device' => $crawler === '' ? device($agent) : '',
        ], JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
        $iv = random_bytes(12);
        $sealed = openssl_encrypt($line, 'aes-256-gcm', vault()['key'], OPENSSL_RAW_DATA, $iv, $tag, $day);
        $old = umask(0077);
        $to = fopen($file, 'a');
        umask($old);
        if (!$to || !flock($to, LOCK_EX)) return;
        if (fstat($to)['size'] === 0) fwrite($to, GUARD);
        fwrite($to, base64_encode($iv . $tag . $sealed) . "\n");
        fclose($to);
    } catch (Throwable $error) { error_log('visits: ' . $error); }
}

/** Deletes the days that are too old. */
function forgetVisits(): void
{
    $first = date('Y-m-d', strtotime('-' . (VISIT_DAYS - 1) . ' days'));
    foreach (glob(store('/visits/*')) ?: [] as $file) if (basename($file, '.php') < $first) unlink($file);
}

/** Everything of the last 30 days, put together into visits, the latest first. */
function visits(): array
{
    $done = $open = [];
    foreach (glob(store('/visits/*')) ?: [] as $file) {
        $day = basename($file, '.php');
        foreach (array_slice(file($file, FILE_IGNORE_NEW_LINES), 1) as $line) {
            $raw = (string) base64_decode($line, true);
            $v = strlen($raw) > 28 ? json_decode((string) openssl_decrypt(substr($raw, 28), 'aes-256-gcm', vault()['key'], OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16), $day), true) : null;
            if (!is_array($v)) continue;   // half a line, for example after the server was switched off
            $by = $v['by'];
            if (isset($open[$by]) && $v['at'] - $open[$by]['last'] > PAUSE_ENDS_VISIT) { $done[] = $open[$by]; unset($open[$by]); }
            $open[$by] ??= ['at' => $v['at'], 'who' => '', 'crawler' => $v['crawler'], 'device' => $v['device'], 'pages' => []];
            $open[$by]['last'] = $v['at'];
            // Someone who signs in during a visit was the same person before
            if ($v['who'] !== '') $open[$by]['who'] = $v['who'];
            $open[$by]['pages'][$v['path']] = true;
        }
    }
    $all = array_merge($done, array_values($open));
    usort($all, fn($a, $b) => $b['at'] <=> $a['at']);
    return $all;
}
