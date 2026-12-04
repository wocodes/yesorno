#!/usr/bin/env python3
"""Fill the 3VIA question bank by calling api-trivia.php?action=admin_generate.

Usage:
  python3 scripts/generate_trivia.py --key ADMIN_KEY [--rounds 1] [--target 20]
                                     [--retries 6] [--sleep 2]
                                     [--model gemini-2.5-flash,gemini-3.8-flash]
                                     [--base https://yesorno.chillon.top]

Each round visits every category x difficulty (14 x 5 = 70 calls, up to 20 questions each).
With --target, combinations that already have at least that many questions are skipped,
so the script can be re-run safely to fill gaps left by rate limits or transient errors.
Subtopic is chosen randomly server-side, so repeated rounds cover different ground.
"""
import argparse, json, time, urllib.error, urllib.parse, urllib.request

CATS = ['Science', 'Music', 'Movies', 'General Knowledge', 'Arts', 'Football', 'Naija Culture', 'World Facts',
        'History', 'Geography', 'Technology', 'Literature', 'Nature & Animals', 'Other Sports']


def get_json(url, timeout=120):
    with urllib.request.urlopen(url, timeout=timeout) as resp:
        return json.load(resp)


def is_permanent(error):
    text = (error or '').lower()
    return any(token in text for token in ('quota', 'no longer available', 'not found', 'not supported', 'retired'))


def generate(base, key, category, difficulty, models, offset, retries, sleep, blocked):
    last_error = None
    last_model = ''
    for attempt in range(1, retries + 1):
        available = [m for m in models if m not in blocked] or models
        model = available[(offset + attempt - 1) % len(available)] if available else ''
        last_model = model
        query = {
            'action': 'admin_generate',
            'key': key,
            'category': category,
            'difficulty': difficulty,
        }
        if model:
            query['model'] = model
        url = f'{base}/api-trivia.php?' + urllib.parse.urlencode(query)
        try:
            return get_json(url), None, model
        except urllib.error.HTTPError as exc:
            body = exc.read().decode('utf-8', 'replace')[:400]
            last_error = f'HTTP {exc.code}: {body}'
        except Exception as exc:  # network timeout, bad JSON, etc.
            last_error = str(exc)
        if is_permanent(last_error) and model not in blocked:
            blocked.add(model)
            print(f'  model {model} unavailable for this run', flush=True)
        if attempt < retries:
            wait = sleep * attempt
            print(f'  retry {attempt}/{retries - 1} in {wait}s with next model ({last_error})', flush=True)
            time.sleep(wait)
    return None, last_error, last_model


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--key', required=True)
    parser.add_argument('--base', default='https://yesorno.chillon.top')
    parser.add_argument('--rounds', type=int, default=1)
    parser.add_argument('--target', type=int, default=0,
                        help='Skip a category/difficulty once it has this many questions (0 = never skip)')
    parser.add_argument('--retries', type=int, default=4)
    parser.add_argument('--sleep', type=float, default=5)
    parser.add_argument('--model', default='',
                        help='Optional Gemini model override or comma-separated fallback list, '
                             'e.g. gemini-2.5-flash,gemini-3.8-flash')
    args = parser.parse_args()
    models = [m.strip() for m in args.model.split(',') if m.strip()]

    base = args.base.rstrip('/')
    if models:
        print(f'Models: {", ".join(models)} (rotated on retry)', flush=True)
    counts = {}
    if args.target > 0:
        stats_url = f'{base}/api-trivia.php?' + urllib.parse.urlencode({'action': 'admin_stats', 'key': args.key})
        stats = get_json(stats_url)
        for row in stats.get('questions', []):
            counts[(row['category'], int(row['difficulty']))] = int(row['n'])
        print(f'Existing bank: {sum(counts.values())} questions across {len(counts)} category/difficulty pairs', flush=True)

    total = 0
    failures = []
    blocked = set()
    combo_index = 0
    for r in range(args.rounds):
        for category in CATS:
            for difficulty in range(1, 6):
                have = counts.get((category, difficulty), 0)
                if args.target and have >= args.target:
                    print(f'r{r + 1} {category} d{difficulty}: skip ({have} already)', flush=True)
                    continue
                result, error, model = generate(base, args.key, category, difficulty, models, combo_index, args.retries, args.sleep, blocked)
                combo_index += 1
                if result:
                    added = int(result.get('added', 0))
                    total += added
                    counts[(category, difficulty)] = have + added
                    print(f"r{r + 1} {category} d{difficulty} [{result.get('subtopic')}] via {model or 'default'}: "
                          f"+{added} (similar skipped {result.get('skippedSimilar', 0)}) "
                          f"now={counts[(category, difficulty)]} total={total}", flush=True)
                else:
                    failures.append((category, difficulty, error))
                    print(f'r{r + 1} {category} d{difficulty}: FAILED via {model or "default"} ({error})', flush=True)
                time.sleep(args.sleep)

    print(f'Done. Added {total} questions.', flush=True)
    if blocked:
        print(f'Models marked unavailable this run: {", ".join(sorted(blocked))}', flush=True)
    if failures:
        print(f'{len(failures)} combination(s) still need filling:', flush=True)
        for category, difficulty, error in failures:
            print(f'  - {category} d{difficulty}: {error}', flush=True)


if __name__ == '__main__':
    main()
