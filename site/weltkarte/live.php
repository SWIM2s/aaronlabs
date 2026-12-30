<?php
// The live duel of the world map page: up to four people with an account look for the same twelve countries at the same time.
// Used by konto.php, which knows who is signed in. The page asks once a second how things stand; nothing runs in between.
// A room keeps when the game started, and each round follows from that time, so all devices are always in the same round.
// Times are in milliseconds. The distance comes from the page: friends play here, and nothing depends on the result.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const ROOMS = '/welt-live';
const HERE = '/welt-da';
const ONLINE = 25000;    // the page says every five seconds that it is open
const CALL = 90000;      // how long an invitation to a duel shows
const CALL_AWAY = 600000;   // the same for someone who gets it as a notification and has to open the page first
const AWAY = 15000;      // whoever was not here for this long gets a notification too
const NUMBER = 12;      // countries in a duel, the same as AUFGABEN in lernen.js
const TIME = 60000;     // for one country
const HURRY = 30000;    // what is left for the others once the first point is set
const LATE = 1500;      // a point that was set in time may still be on its way
const SHOW = 7000;      // the answer
const COUNTDOWN = 4000;

function now(): int { return (int) (microtime(true) * 1000); }

function changeRooms(callable $edit)
{
    return locked(function () use ($edit) {
        $rooms = array_filter(load(ROOMS) ?? [], fn($r) => $r['used'] > now() - 3600000);
        $result = $edit($rooms);
        save(ROOMS, $rooms);
        return $result;
    });
}

/** Where a game stands: [phase, round, end of the phase]. The phases are lobby, countdown, frage, antwort and ende. */
function stage(array $room): array
{
    $t = $room['start'];
    if ($t === null) return ['lobby', 0, 0];
    if (now() < $t) return ['countdown', 0, $t];
    $rounds = count($room['countries']);
    for ($i = 0; $i < $rounds; $i++) {
        $last = $room['last'][$i] ?? $t + TIME;
        $end = $room['ends'][$i] ?? $last + LATE;
        if (now() < $end) return ['frage', $i, $last];
        $t = $end + SHOW;
        if (now() < $t) return ['antwort', $i, $t];
    }
    return ['ende', $rounds - 1, 0];
}

function here(array $player): bool { return !$player['left'] && $player['seen'] > now() - 12000; }

/** Is someone in a duel? Whoever just closes the page never says goodbye, so after three minutes they can be invited again. */
function inside(?array $player): bool { return $player && !$player['left'] && $player['seen'] > now() - 180000; }

function points(int $km): int { return (int) round(1000 * exp(-$km / 1500)); }

function total(array $room, string $id): int
{
    return array_sum(array_map(fn($tips) => $tips[$id]['punkte'] ?? 0, $room['tips']));
}

/** What the page gets to see. The points of the others stay hidden until the round is over. */
function view(string $key, array $room, string $me): array
{
    [$phase, $round, $until] = stage($room);
    $tips = [];
    foreach ($room['tips'] as $i => $all) $tips[$i] = $phase === 'frage' && $i === $round ? array_intersect_key($all, [$me => 1]) : $all;
    $players = [];
    foreach ($room['players'] as $id => $p) {
        $players[] = ['id' => (string) $id, 'name' => $p['name'], 'da' => here($p), 'bereit' => $p['ready'], 'siege' => $p['wins'], 'bild' => $p['bild'] ?? 0,
            'gesetzt' => isset($room['tips'][$round][$id]), 'punkte' => array_sum(array_map(fn($all) => $all[$id]['punkte'] ?? 0, $tips))];
    }
    return ['id' => $key, 'gebiet' => $room['area'], 'phase' => $phase, 'runde' => $round, 'bis' => $until, 'jetzt' => now(),
        'laender' => $room['countries'], 'wer' => $players, 'tipps' => array_map(fn($all) => (object) $all, $tips)];
}

/** The countries, chosen by the page of the last one to be ready. */
function countries(): array
{
    $ids = explode(',', typed('laender'));
    // A page that was opened before 30 December 2026 still sends ten
    if (!in_array(count($ids), [10, NUMBER], true) || count(array_unique($ids)) !== count($ids) || preg_grep('/^(?!PSE)[A-Z]{3}$/D', $ids, PREG_GREP_INVERT)) throw new Problem('Das Duell konnte nicht starten. Lade die Seite bitte neu.');
    return $ids;
}

/** Notes that someone has the page open. Only the last moment is kept, and only for half a minute. */
function present(string $me, bool $self): array
{
    $here = load(HERE) ?? [];
    if (($here[$me]['seen'] ?? 0) < now() - 9000 || !empty($here[$me]['self']) !== $self) $here = locked(function () use ($me, $self) {
        $here = array_filter(load(HERE) ?? [], fn($p) => $p['seen'] > now() - ONLINE);
        $here[$me] = ['seen' => now()] + ($self ? ['self' => true] : []);
        save(HERE, $here);
        return $here;
    });
    return array_filter($here, fn($p) => $p['seen'] > now() - ONLINE);
}

/** What waits for someone: calls to them, duels to join, their own that is still running, and who else is online. */
function news(string $me, array $accounts, bool $self): array
{
    // Strangers never see each other: whoever signed up without an invitation neither sees this list nor is in it
    $hidden = fn(array $players) => $self || array_filter($players, fn($p) => !empty($p['self']));
    $online = array_map(fn() => 'frei', array_filter(present($me, $self), fn($p) => empty($p['self'])));
    $open = $calls = $mine = [];
    foreach (load(ROOMS) ?? [] as $key => $room) {
        $phase = stage($room)[0];
        $between = $phase === 'lobby' || $phase === 'ende';
        $in = inside($room['players'][$me] ?? null);
        $there = array_filter($room['players'], fn($p) => !$p['left']);
        $others = array_filter($there, fn($p, $id) => (string) $id !== $me && $p['seen'] > now() - 180000, ARRAY_FILTER_USE_BOTH);
        $names = array_column(array_values($others), 'name');
        foreach ($there as $id => $p) if (!$between && here($p) && empty($p['self'])) $online[$id] = 'spielt';
        if ($in && $between) $mine = ['drin' => array_filter($there, 'inside'), 'rufe' => $room['calls'] ?? []];
        $call = $room['calls'][$me] ?? null;
        if ($call && !$call['no'] && $call['until'] > now() && $between && !$in && count($there) < 4 && isset($others[$call['from']])) {
            $calls[] = ['id' => (string) $key, 'name' => $others[$call['from']]['name'], 'gebiet' => $room['area'], 'bis' => $call['until']];
        } elseif ($phase === 'lobby' && !$in && !$hidden($room['players']) && $others && count($there) < 4) $open[] = ['id' => (string) $key, 'laeuft' => false, 'namen' => $names];
        elseif (isset($room['players'][$me]) && $others && !$between) $open[] = ['id' => (string) $key, 'laeuft' => true, 'namen' => $names];
    }
    $list = [];
    // People who are not here but get notifications can be invited too
    if (!$self) foreach ($accounts as $id => $a) if (!isset($online[$id]) && empty($a['self']) && pushDevices($a)) $online[$id] = 'weg';
    foreach ($self ? [] : $online as $id => $state) {
        if ((string) $id === $me || !isset($accounts[$id]) || isset($mine['drin'][$id])) continue;
        $call = $mine['rufe'][$id] ?? null;
        $away = $state === 'weg';
        if ($call && $call['until'] > now() && $state !== 'spielt') $state = $call['no'] ? 'nein' : 'gerufen';
        $list[] = ['id' => (string) $id, 'name' => $accounts[$id]['name'], 'wie' => $state, 'da' => !$away];
    }
    usort($list, fn($a, $b) => strcasecmp($a['name'], $b['name']));
    return ['offen' => array_reverse($open), 'rufe' => array_reverse($calls), 'da' => $self ? null : $list];   // the newest first
}

/** $self: the account was made without an invitation. Only those Aaron invited see each other online; everyone else plays with a link. */
function live(string $do, string $me, array $accounts, bool $self): array
{
    $name = $accounts[$me]['name'];
    $picture = picture($accounts[$me]);   // when this person wins, everyone in the duel sees it
    if ($do === 'live-offen') return news($me, $accounts, $self);
    if ($do === 'live-nein') return changeRooms(function (array &$rooms) use ($me) {
        // After a no, the same duel cannot call again for a few minutes
        foreach ($rooms as $key => $room) if ($key === typed('raum') && isset($room['calls'][$me])) $rooms[$key]['calls'][$me] = ['no' => true, 'until' => now() + 300000] + $room['calls'][$me];
        return [];
    });
    $player = ['name' => $name, 'seen' => now(), 'left' => false, 'ready' => false, 'wins' => 0] + ($self ? ['self' => true] : []);
    if ($do === 'live-neu') {
        $area = typed('gebiet');
        if (!preg_match('/^[a-z]{1,20}$/D', $area)) throw new Problem('Dieses Gebiet gibt es nicht.');
        return changeRooms(function (array &$rooms) use ($me, $player, $area) {
            // A link that was already sent keeps working
            foreach ($rooms as $key => $r) if (array_map('strval', array_keys($r['players'])) === [$me] && $r['area'] === $area && $r['start'] === null) {
                $rooms[$key] = ['used' => now(), 'players' => [$me => $player]] + $r;
                return view($key, $rooms[$key], $me);
            }
            // Nobody needs two rooms: others where this person waits alone go away
            $rooms = array_filter($rooms, fn($r) => array_map('strval', array_keys($r['players'])) !== [$me]);
            if (count($rooms) >= 50) throw new Problem('Gerade laufen zu viele Duelle. Versuch es später noch einmal.');
            $key = bin2hex(random_bytes(4)) . 'r';   // the letter keeps PHP from turning it into a number
            $rooms[$key] = ['area' => $area, 'used' => now(), 'start' => null, 'countries' => [], 'last' => [], 'ends' => [], 'tips' => [], 'players' => [$me => $player]];
            return view($key, $rooms[$key], $me);
        });
    }

    $key = typed('raum');
    $gone = 'Dieses Duell gibt es nicht mehr. Starte einfach ein neues.';
    if ($do === 'live') {
        // Most questions change nothing. Only now and then a note stays that this person is still there
        $room = (load(ROOMS) ?? [])[$key] ?? null;
        if (!$room || !isset($room['players'][$me])) throw new Problem($gone);
        if (!$room['players'][$me]['left'] && $room['players'][$me]['seen'] > now() - 4000) return view($key, $room, $me);
    }
    if ($do === 'live-rufen') limited(["rufen-$me" => 60], 3600, 'Das waren sehr viele Einladungen. Warte bitte etwas.');
    $ring = '';   // who gets a notification
    $view = changeRooms(function (array &$rooms) use ($do, $key, $me, $player, $gone, $self, $picture, $accounts, &$ring) {
        if (!isset($rooms[$key])) throw new Problem($gone);
        $room = &$rooms[$key];
        [$phase, $round, $until] = stage($room);
        $in = isset($room['players'][$me]);
        if ($do === 'live-rein' && !$in) {
            if ($phase !== 'lobby' && $phase !== 'ende') throw new Problem('Dieses Duell läuft schon. Warte kurz, bis es vorbei ist.');
            $room['players'] = array_filter($room['players'], fn($p) => !$p['left']);
            if (count($room['players']) >= 4) throw new Problem('In diesem Duell sind schon vier Leute.');
            $room['players'][$me] = $player;
        } elseif (!$in) throw new Problem($gone);
        if ($do === 'live-rein') unset($room['calls'][$me]);
        $room['used'] = now();
        $my = &$room['players'][$me];
        $my['seen'] = now();
        $my['bild'] = $picture;
        // Leaving does not count for a page that asked at the same moment
        if ($do !== 'live-raus' && $do !== 'live') $my['left'] = false;

        if ($do === 'live-raus') {
            $my['left'] = true;
            $my['ready'] = false;
            if (!array_filter($room['players'], fn($p) => !$p['left'])) { unset($rooms[$key]); return ['raus' => true]; }
        } elseif ($do === 'live-bereit' && ($phase === 'lobby' || $phase === 'ende')) {
            $my['ready'] = true;
            $new = countries();
        } elseif ($do === 'live-rufen' && ($phase === 'lobby' || $phase === 'ende')) {
            $who = typed('wen');
            $there = (load(HERE) ?? [])[$who] ?? null;
            $push = isset($accounts[$who]) && empty($accounts[$who]['self']) && pushDevices($accounts[$who]) && ($there['seen'] ?? 0) < now() - AWAY;
            if ($self || (!$push && (!$there || !empty($there['self']) || $there['seen'] < now() - ONLINE))) throw new Problem('Diese Person ist gerade nicht mehr online.');
            if (count(array_filter($room['players'], fn($p) => !$p['left'])) >= 4) throw new Problem('In diesem Duell sind schon vier Leute.');
            $old = $room['calls'][$who] ?? null;
            if (!inside($room['players'][$who] ?? null)) if (!$old || $old['until'] < now() || (!$old['no'] && ($room['players'][$old['from']]['left'] ?? true))) {
                $room['calls'][$who] = ['from' => $me, 'until' => now() + ($push ? CALL_AWAY : CALL), 'no' => false];
                if ($push) $ring = $who;
            }
        } elseif ($do === 'live-tipp' && $phase === 'frage' && typed('runde') === (string) $round && !isset($room['tips'][$round][$me])) {
            foreach (['x', 'y', 'km'] as $n) if (!preg_match('/^-?\d{1,5}$/D', typed($n))) throw new Problem('Dieser Punkt ist nicht lesbar.');
            $km = max(0, min(20100, (int) typed('km')));
            $room['tips'] += [$round => []];
            $room['tips'][$round][$me] = ['x' => (int) typed('x'), 'y' => (int) typed('y'), 'km' => $km, 'punkte' => points($km)];
            $room['last'][$round] = min($until, now() + HURRY);
        }
        unset($my);

        // Nobody has to wait for someone who left, or for a phone that went to sleep
        $there = array_filter($room['players'], fn($p) => here($p));
        if ($phase === 'frage' && !empty($room['tips'][$round]) && !array_diff_key($there, $room['tips'][$round])) $room['ends'][$round] ??= now();
        if (($phase === 'lobby' || $phase === 'ende') && count($there) > 1 && !array_filter($there, fn($p) => !$p['ready'])) {
            // The countries come from the page of the last one to be ready
            if (!isset($new)) $new = $room['next'];
            if ($phase === 'ende') {
                $scores = [];
                foreach ($room['players'] as $id => $p) $scores[$id] = total($room, (string) $id);
                $best = array_keys($scores, max($scores), true);
                if (count($best) === 1) $room['players'][$best[0]]['wins']++;
            }
            $room['players'] = array_map(fn($p) => ['ready' => false] + $p, array_intersect_key($room['players'], $there));
            $room = ['start' => now() + COUNTDOWN, 'countries' => $new, 'last' => [], 'ends' => [], 'tips' => []] + $room;
        } elseif (isset($new)) $room['next'] = $new;
        return $do === 'live-raus' ? ['raus' => true] : view($key, $room, $me);
    });
    // Outside the lock, so that a slow push service holds up nobody else
    if ($ring !== '' && !push($ring, ['title' => "$name lädt dich zum Live-Duell ein", 'body' => 'Tippe hier, um mitzuspielen.', 'url' => "/weltkarte/#live=$key", 'tag' => "live-$key"], intdiv(CALL_AWAY, 1000))) {
        changeRooms(function (array &$rooms) use ($key, $ring) { unset($rooms[$key]['calls'][$ring]); });
        throw new Problem($accounts[$ring]['name'] . ' ist gerade nicht erreichbar. Schick stattdessen den Link.');
    }
    return $view;
}
