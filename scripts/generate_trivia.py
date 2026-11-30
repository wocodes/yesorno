#!/usr/bin/env python3
"""Fill the 3Via question bank by calling api-trivia.php?action=admin_generate repeatedly.

Usage: python3 scripts/generate_trivia.py --key ADMIN_KEY [--rounds 5] [--base https://yesorno.chillon.top]
Each round hits every category x difficulty (14 x 5 = 70 calls, up to 20 questions each).
Subtopic is chosen randomly server-side, so repeated rounds cover different ground.
"""
import argparse, json, time, urllib.parse, urllib.request

CATS = ['Science','Music','Movies','General Knowledge','Arts','Football','Naija Culture','World Facts',
        'History','Geography','Technology','Literature','Nature & Animals','Other Sports']

ap = argparse.ArgumentParser()
ap.add_argument('--key', required=True)
ap.add_argument('--base', default='https://yesorno.chillon.top')
ap.add_argument('--rounds', type=int, default=1)
a = ap.parse_args()

total = 0
for r in range(a.rounds):
    for c in CATS:
        for d in range(1, 6):
            q = urllib.parse.urlencode({'action': 'admin_generate', 'key': a.key, 'category': c, 'difficulty': d})
            try:
                with urllib.request.urlopen(f'{a.base}/api-trivia.php?{q}', timeout=120) as resp:
                    j = json.load(resp)
                total += j.get('added', 0)
                print(f"r{r+1} {c} d{d} [{j.get('subtopic')}]: +{j.get('added')} (similar skipped {j.get('skippedSimilar')}) total={total}", flush=True)
            except Exception as e:
                print(f"r{r+1} {c} d{d}: ERROR {e}", flush=True)
            time.sleep(2)
print('Done. Added', total)
