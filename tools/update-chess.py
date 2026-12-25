"""Fetches new games from chess.com, checks them with Stockfish and updates site/chess/data.json.

Run by .github/workflows/update-chess.yml. Needs Stockfish and the Python package "chess".
chess.com's public data needs no key: https://www.chess.com/news/view/published-data-api

This repository and its logs are public: opponents' names, links to games and exact times are never saved.
Each game keeps only its date. Times of day are saved as totals.
For a test without chess.com, pass a file of saved monthly answers: update-chess.py answers.json
"""
import datetime as dt
import json
import math
import os
import re
import shutil
import sys
import time
import urllib.request
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from zoneinfo import ZoneInfo

import chess
import chess.engine

PLAYER = 'ichbindereismann'
API = f'https://api.chess.com/pub/player/{PLAYER}'
DATA = Path(__file__).resolve().parent.parent / 'site/chess/data.json'
ENGINE = shutil.which('stockfish') or '/usr/games/stockfish'

CLASSES = ['rapid', 'blitz', 'bullet', 'daily']
ENDINGS = ['checkmated', 'resigned', 'timeout', 'abandoned', 'draw']
BERLIN = ZoneInfo('Europe/Berlin')
PERIODS = [3, 12, 0]       # months, as on the page. 0 is all time
SLOTS = [5, 12, 18, 22]    # morning, afternoon, evening, night
CHECK_FROM = '2025-01-01'  # older games keep their result, but are not checked by the engine
NODES = 25_000             # per position. Changing this makes old and new games hard to compare
PUZZLE_NODES = 60_000      # per possible move
PUZZLES = 12
BLUNDER = 15               # a move that costs this many points of winning chance (0 to 100)
WORKERS = os.cpu_count() or 2


# --- chess.com ---------------------------------------------------------------

def get(url):
    """One request at a time, as chess.com asks. Tries again if it is busy."""
    for wait in (5, 20, 60, None):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'aaronlab-chess/1.0'})
            with urllib.request.urlopen(request, timeout=60) as answer:
                return json.load(answer)
        except OSError as error:
            if wait is None:
                sys.exit(f'::error::chess.com could not be reached: {error}')
            time.sleep(wait)


def seconds(clock):
    h, m, s = clock.split(':')
    return int(h) * 3600 + int(m) * 60 + float(s)


def opening(url):
    """'…/openings/Scandinavian-Defense-Mieses-Kotrc-Variation-3.Nc3-Qa5' becomes 'Scandinavian Defense'."""
    name = re.split(r'-(?=\d)|\.\.\.|-with-', (url or '').split('/openings/')[-1])[0].replace('-', ' ')
    if name in ('', 'Undefined'):
        return 'Unknown'
    if 'London System' in name:
        return 'London System'
    for plain, right in (('Queens', "Queen's"), ('Kings', "King's"), ('Bishops', "Bishop's"), ('Petrovs', "Petrov's"),
                         ('Birds', "Bird's"), ('Van t', "Van 't"), ('Caro Kann', 'Caro-Kann'),
                         ('Alekhines', "Alekhine's"), ('Owens', "Owen's"), ('Reti', 'Réti'),
                         ('Nimzowitsch Larsen', 'Nimzowitsch-Larsen')):
        name = name.replace(plain, right)
    family = re.match(r'.*?\b(?:Defense|Opening|Gambit(?: Declined| Accepted)?|Game|System|Attack)\b', name)
    if not family:
        return name.strip()
    # Too many games start as a Queen's Pawn Opening to leave them in one group
    line = re.match(r"Queen's Pawn Opening (\w+) (Variation|Defense)", name)
    return f"Queen's Pawn, {line.group(1)}" if line else family.group(0)


def read(game):
    """The parts of a chess.com game that are used, or None if it doesn't count."""
    if game.get('rules') != 'chess' or not game.get('rated') or 'pgn' not in game:
        return None
    if game['time_class'] not in CLASSES:
        return None
    white = game['white']['username'].lower() == PLAYER
    me, them = (game['white'], game['black']) if white else (game['black'], game['white'])
    if 'aborted' in (me['result'], them['result']):
        return None
    score = 1 if me['result'] == 'win' else 0 if them['result'] == 'win' else .5
    how = {1: them['result'], 0: me['result']}.get(score, 'draw')
    link = re.search(r'\[ECOUrl "(.*?)"\]', game['pgn'])
    moves = re.findall(r'\d+\.+ (\S+)(?: \{\[%clk ([\d:.]+)\]\})?', game['pgn'].split('\n\n')[-1])
    control = game['time_control'].split('+')
    return {
        'end': game['end_time'], 'cls': CLASSES.index(game['time_class']), 'white': int(white), 'score': score,
        'how': ENDINGS.index(how) if how in ENDINGS else 4, 'rating': me['rating'], 'opp': them['rating'],
        'opening': opening(link and link.group(1)), 'san': [m[0] for m in moves],
        'clock': [seconds(m[1]) if m[1] else None for m in moves],
        'base': int(control[0]) if control[0].isdigit() else 0,
        'inc': int(control[1]) if len(control) > 1 else 0,
    }


# --- Stockfish ---------------------------------------------------------------

def chance(score, color):
    """Winning chance from 0 to 100, with the formula lichess publishes."""
    pov = score.pov(color)
    if pov.is_mate():
        return 100. if pov.mate() > 0 else 0.
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * pov.score())) - 1)


def accuracy(drop):
    return max(0, min(100, 103.1668 * math.exp(-0.04354 * drop) - 3.1669))


def phase(board, ply):
    if ply < 20:
        return 0
    pieces = chess.popcount(board.occupied & ~board.pawns & ~board.kings)
    return 2 if pieces <= 6 else 1


def bucket(value, limits):
    return sum(value >= limit for limit in limits)


def check(game):
    """Plays through a game with the engine. Returns its numbers and puzzle candidates."""
    me = chess.WHITE if game['white'] else chess.BLACK
    board = chess.Board()
    engine = chess.engine.SimpleEngine.popen_uci(ENGINE)
    engine.configure({'Threads': 1, 'Hash': 16})
    chances, best, boards = [], [], []

    def look():
        outcome = board.outcome()
        if outcome:
            chances.append(50. if outcome.winner is None else 100. * (outcome.winner == me))
            best.append(None)
        else:
            info = engine.analyse(board, chess.engine.Limit(nodes=NODES))
            chances.append(chance(info['score'], me))
            best.append(info.get('pv', [None])[0])
        boards.append(board.copy(stack=False))

    try:
        engine.protocol.send_line('ucinewgame')
        look()
        for san in game['san']:
            board.push_san(san)
            look()
    finally:
        engine.close()

    # For each phase: moves, sum of move accuracy, blunders. First mine, then the opponent's.
    mine, theirs = [[0, 0, 0] for _ in range(3)], [[0, 0, 0] for _ in range(3)]
    kinds = [0, 0, 0, 0]                          # my blunders: missed chance, lost material, allowed mate, other
    speed, left = [[0, 0] for _ in range(4)], [[0, 0] for _ in range(4)]  # moves and blunders, by time
    gifts = taken = 0                             # opponent's blunders, and those I answered well
    puzzles, gift = [], False
    board = chess.Board()
    for ply, san in enumerate(game['san']):
        mover_is_me = board.turn == me
        change = chances[ply + 1] - chances[ply]
        drop = max(0., -change if mover_is_me else change)
        row = (mine if mover_is_me else theirs)[phase(board, ply)]
        blunder = drop >= BLUNDER
        row[0] += 1
        row[1] += accuracy(drop)
        row[2] += blunder
        move = board.parse_san(san)
        if mover_is_me:
            if gift:
                gifts += 1
                taken += drop < BLUNDER
            reply = best[ply + 1]
            if blunder:
                after = boards[ply + 1]
                kind = 0 if gift else 2 if chances[ply + 1] == 0 else 1 if reply and after.is_capture(reply) else 3
                kinds[kind] += 1
            now, before = game['clock'][ply], game['clock'][ply - 2] if ply > 1 else game['base']
            if game['base'] and now is not None and before is not None and ply >= 16:
                b = bucket(before - now + game['inc'], (3, 10, 30))
                speed[b][0] += 1
                speed[b][1] += blunder
                b = bucket(before / game['base'], (.1, .25, .5))
                left[b][0] += 1
                left[b][1] += blunder
                if drop >= 30 and chances[ply] >= 40 and before > 30 and best[ply]:
                    puzzles.append([game['end'], ply, board.fen(), move.uci(), round(chances[ply]), round(chances[ply + 1])])
            gift = False
        else:
            gift = blunder
        board.push(move)

    flat = [round(v) for side in (mine, theirs) for part in side for v in part]
    my_turns = [c for i, c in enumerate(chances) if i]
    numbers = flat + [round(chances[-1]), round(max(my_turns, default=50)), round(chances[min(20, len(chances) - 1)]),
                      gifts, taken] + kinds + [v for b in speed for v in b] + [v for b in left for v in b]
    return numbers, puzzles


def puzzle(candidate):
    """Rates every move in a position where I went wrong, and keeps it if there is a clear better move."""
    end, ply, fen, played, _, _ = candidate
    board = chess.Board(fen)
    count = board.legal_moves.count()
    with chess.engine.SimpleEngine.popen_uci(ENGINE) as engine:
        lines = engine.analyse(board, chess.engine.Limit(nodes=PUZZLE_NODES * count), multipv=count)
    lines = {line['pv'][0].uci(): (chance(line['score'], board.turn), line['pv']) for line in lines}
    top = max(value for value, _ in lines.values())
    good = [uci for uci, (value, _) in lines.items() if top - value <= 5]
    now, line = lines[played]
    if len(good) > 2 or top - now < 25:
        return None

    def named(uci):
        return [uci, board.san(chess.Move.from_uci(uci))]
    after = board.copy()
    after.push(line[0])
    return {'day': day(end), 'fen': fen, 'move': ply // 2 + 1, 'played': named(played), 'good': [named(m) for m in good],
            'reply': after.san(line[1]) if len(line) > 1 else '', 'before': round(top), 'after': round(now),
            'moves': {uci: round(value) for uci, (value, _) in lines.items()}}


def local(stamp):
    return dt.datetime.fromtimestamp(stamp, BERLIN)


def day(stamp):
    return local(stamp).strftime('%Y-%m-%d')


def same(row):
    """What identifies a saved game, since its exact time isn't saved: all but the engine's numbers."""
    return json.dumps(row[:-1])


def times_of_day(games, today):
    """Games and points per time of day, for each game type and period."""
    totals = {}
    for cls in (0, 1):
        for months in PERIODS:
            slots = [[0, 0] for _ in SLOTS]
            for g in games:
                noon = dt.date.fromisoformat(day(g['end'])) - today
                if g['cls'] == cls and (not months or noon.days + .5 >= 1 - months * 30.44):
                    slot = slots[bucket(local(g['end']).hour, SLOTS) - 1]  # before 5 is night, the last one
                    slot[0] += 1
                    slot[1] += g['score']
            totals[f'{cls}/{months}'] = slots
    return totals


# --- Putting it together -----------------------------------------------------

def main():
    old = json.loads(DATA.read_text('utf-8')) if DATA.exists() else {'openings': [], 'games': [], 'puzzles': []}
    names, today = old['openings'], dt.datetime.now(BERLIN).date()

    if len(sys.argv) > 1:
        saved = json.loads(Path(sys.argv[1]).read_text())
        stats, months = saved['stats'], saved['months']
    else:
        stats = get(API + '/stats')
        archives = get(API + '/games/archives')['archives']
        # The two newest months are enough to see whether there is anything new. One day is left out at their
        # start, because chess.com and Berlin don't change months at the same moment
        newest = [get(url) for url in archives[-2:]]
        since = archives[-2:][0][-7:].replace('/', '-') + '-02'
        there = Counter((day(g['end']), g['cls'], g['white'], g['score'], g['rating'])
                        for g in map(read, (g for month in newest for g in month['games'])) if g)
        here = Counter((*row[:4], row[6]) for row in old['games'])
        if old['games'] and not any(key[0] >= since for key in there - here):
            print('No new games, so nothing was changed.')
            return
        months = [get(url) for url in archives[:-2]] + newest

    games = sorted(filter(None, (read(g) for month in months for g in month['games'])), key=lambda g: g['end'])

    # chess.com only gives ratings after the game. Mine before it is the one from my previous game of that
    # kind, and the opponent's moved by about as much in the other direction.
    rows, last = [], {}
    for g in games:
        before, end, run, score = last.get(g['cls'], (g['rating'], 0, 0, None))
        soon = g['end'] - end < 3600  # played right after the previous game
        last[g['cls']] = g['rating'], g['end'], run + 1 if soon else 1, g['score']
        change = g['rating'] - before
        if g['opening'] not in names:
            names.append(g['opening'])
        rest = [c for c in (g['clock'][0::2] if g['white'] else g['clock'][1::2]) if c is not None]
        rows.append([day(g['end']), g['cls'], g['white'], g['score'], g['how'], before, g['rating'],
                     g['opp'] + (change if abs(change) <= 25 else 0), names.index(g['opening']),
                     len(g['san']), round(rest[-1]) if rest else None, g['base'],
                     last[g['cls']][2], score if soon else None, None])

    if len(rows) < len(old['games']):
        sys.exit(f"::error::chess.com sent only {len(rows)} of the {len(old['games'])} saved games, so nothing was changed.")

    # Games checked earlier keep the engine's numbers
    known = {}
    for row in old['games']:
        known.setdefault(same(row), []).append(row[-1])
    fresh = []
    for g, row in zip(games, rows):
        if known.get(same(row)):
            row[-1] = known[same(row)].pop(0)
        else:
            fresh.append((g, row))
    if not fresh and len(rows) == len(old['games']):
        print('No new games, so nothing was changed.')
        return

    todo = [(g, row) for g, row in fresh if g['cls'] < 2 and row[0] >= CHECK_FROM and len(g['san']) > 1]
    candidates = []
    with ProcessPoolExecutor(WORKERS) as pool:
        for n, ((_, row), (numbers, found)) in enumerate(zip(todo, pool.map(check, [g for g, _ in todo])), 1):
            row[-1] = numbers
            candidates += found
            if n % 100 == 0:
                print(f'{n} of {len(todo)} games checked', flush=True)
        # The newest positions, one per game
        newest = list({c[0]: c for c in sorted(candidates, key=lambda c: (c[0], c[4] - c[5]))}.values())[-40:]
        puzzles = [p for p in old['puzzles'] if 'moves' in p]
        saved_fens = {p['fen'] for p in puzzles}
        puzzles += [p for p in pool.map(puzzle, newest) if p and p['fen'] not in saved_fens]

    keep = {}
    for name in ('rapid', 'blitz', 'bullet', 'daily'):
        s = stats.get('chess_' + name)
        if s:
            keep[name] = {'now': s['last']['rating'], 'best': s.get('best', {}).get('rating'),
                          'bestDay': day(s['best']['date']) if 'best' in s else None}
    tactics = stats.get('tactics', {}).get('highest')
    if tactics:
        keep['puzzles'] = {'best': tactics['rating'], 'bestDay': day(tactics['date'])}

    body = ',\n'.join(json.dumps(row, separators=(',', ':')) for row in rows)
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text('{\n"updated": ' + json.dumps(str(today)) + ',\n"ratings": ' + json.dumps(keep) + ',\n"hours": '
                    + json.dumps(times_of_day(games, today)) + ',\n"openings": '
                    + json.dumps(names, ensure_ascii=False) + ',\n"puzzles": ' + json.dumps(puzzles[-PUZZLES:]) + ',\n"games": [\n' + body + '\n]\n}\n', 'utf-8')
    print(f'Done: {len(rows)} games, {len(fresh)} new, {len(todo)} checked by the engine.')


if __name__ == '__main__':
    main()
