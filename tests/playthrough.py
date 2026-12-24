#!/usr/bin/env python3
"""Plays Loomwild from New game to the ending in a headless browser and reports how it went.

This is for whoever changes the code, usually Claude. Jacob never needs to run it.

    python3 tests/playthrough.py                           an ordinary player
    python3 tests/playthrough.py --skill 0.05              a clumsy one
    python3 tests/playthrough.py --seed 4 --starter rillet
    python3 tests/playthrough.py --mode giants             Giants mode instead of the story
    python3 tests/playthrough.py --mode night --level 6    one Long Night, at this level
    python3 tests/playthrough.py --set BOSS.power=40       try a number before changing js/config.js
    python3 tests/playthrough.py --shots out               also save a picture every 30 game seconds

It needs Playwright and Chrome or Chromium. Opening the game with ?manual stops its clock, so the
test moves time by hand with loomwild.advance(seconds) and draws with loomwild.draw().
"""
import argparse, functools, http.server, os, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *a):
        pass


def launch(p):
    try:
        return p.chromium.launch(args=CHROME)
    except Exception:
        found = next((c for c in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(c)), None)
        if not found:
            raise
        return p.chromium.launch(executable_path=found, args=CHROME)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--mode', default='story', choices=['story', 'giants', 'night'])
    a.add_argument('--level', type=int, default=6, help='your level and your kin\'s, for a Long Night')
    a.add_argument('--seed', type=int, default=1)
    a.add_argument('--skill', type=float, default=0.4, help='0 never dodges, 1 always does')
    a.add_argument('--starter', default='brandle', choices=['brandle', 'rillet', 'mothrel', 'cobblet'])
    a.add_argument('--set', action='append', default=[], metavar='BOSS.power=40',
                   help='try a number from js/config.js without editing the file')
    a.add_argument('--all', action='store_true', help='Giants mode: go on until all six are free')
    a.add_argument('--shots', help='folder for screenshots')
    a = a.parse_args()

    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    problems, r = [], {'done': False}
    with sync_playwright() as p:
        browser = launch(p)
        page = browser.new_context(
            viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, service_workers='block'
        ).new_page()
        page.on('pageerror', lambda e: problems.append(str(e)))
        page.on('console', lambda m: problems.append(m.text) if m.type == 'error' else None)
        page.goto(f'http://127.0.0.1:{server.server_port}/?manual')
        page.wait_for_function('window.loomwild && !document.querySelector("#loading")', timeout=120000)
        for change in a.set:
            page.evaluate(
                """async ([path, value]) => {
                    const keys = path.split('.'), last = keys.pop();
                    const at = keys.reduce((o, k) => o[k], await import('/js/config.js'));
                    if (!(last in at)) throw new Error('no such number: ' + path);
                    at[last] = JSON.parse(value);
                }""",
                change.split('=', 1),
            )
        page.evaluate(
            """async o => {
                const robots = await import(o.mode === 'giants' ? '/tests/army-robot.js' : '/tests/robot.js');
                window.robot = (robots.makeRobot || robots.makeArmyRobot)(loomwild, o);
                await robot.start();
            }""",
            {'mode': a.mode, 'seed': a.seed, 'skill': a.skill, 'starter': a.starter, 'night': a.mode == 'night', 'level': a.level, 'all': a.all},
        )
        shot, idle = 0, time.time()
        while not r['done'] and r.get('clock', 0) < 2400 and time.time() - idle < 60:
            before = r.get('clock', 0)
            r = page.evaluate('robot.run(2)')
            if r['clock'] - before > 1:
                idle = time.time()
            for line in r['log']:
                print(line)
            if a.shots and r['clock'] >= shot * 30:
                os.makedirs(a.shots, exist_ok=True)
                page.evaluate('loomwild.draw()')
                page.screenshot(path=f'{a.shots}/{shot:02d}.png')
                shot += 1
            page.wait_for_timeout(20)  # lets scenes that run on real time move along
        browser.close()
    server.shutdown()
    print(f"\n{'Reached the ending' if r['done'] else 'DID NOT FINISH'} after {r.get('clock', 0) / 60:.1f} game minutes, "
          f"{r.get('falls', 0)} knockdowns, {r.get('hurt', 0)} damage taken, {len(problems)} errors")
    if r.get('extra'):
        print(r['extra'])
    for text in dict.fromkeys(problems):
        print('  error:', text[:300])
    sys.exit(0 if r['done'] and not problems else 1)


if __name__ == '__main__':
    main()
