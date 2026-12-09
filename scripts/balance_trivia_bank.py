#!/usr/bin/env python3
"""Bring every trivia category to an exact target using the live admin generator.

The API's `admin_generate` action accepts a `count` parameter (1-50) so this
script can fill the final small gaps without overshooting a category.

Examples:
  python3 scripts/balance_trivia_bank.py --dry-run
  python3 scripts/balance_trivia_bank.py --target 244 --extra "Naija Culture=100" --extra "History=100"
  python3 scripts/balance_trivia_bank.py --category Science --target 244

The admin key is read from public/data/trivia_config.json by default.
"""
import argparse
import heapq
import json
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

CATEGORIES = [
    'Science', 'Music', 'Movies', 'General Knowledge', 'Arts', 'Football',
    'Naija Culture', 'World Facts', 'History', 'Geography', 'Technology',
    'Literature', 'Nature & Animals', 'Other Sports', 'Food & Drinks',
    'Business & Money', 'Maths & Logic', 'Health & Medicine',
    'Politics & Civics', 'Proverbs & Idioms',
]
DIFFICULTIES = (1, 2, 3, 4, 5)
PRINT_LOCK = threading.Lock()
MODEL_LOCK = threading.Lock()
BLOCKED_MODELS = set()


def log(message):
    with PRINT_LOCK:
        print(message, flush=True)


def available_models(args):
    with MODEL_LOCK:
        return [model for model in args.models if model not in BLOCKED_MODELS]


def block_model(model, reason):
    if not model:
        return
    with MODEL_LOCK:
        if model in BLOCKED_MODELS:
            return
        BLOCKED_MODELS.add(model)
    log(f"Model {model} disabled for this run ({reason[:180]})")


def load_key(path):
    try:
        data = json.loads(Path(path).read_text())
        return str(data.get('adminKey') or '').strip()
    except Exception:
        return ''


def get_json(url, timeout=240):
    with urllib.request.urlopen(url, timeout=timeout) as response:
        return json.load(response)


def fetch_counts(args):
    url = f"{args.base}/api-trivia.php?" + urllib.parse.urlencode({
        'action': 'admin_stats',
        'key': args.key,
    })
    payload = get_json(url, timeout=60)
    counts = {category: {difficulty: 0 for difficulty in DIFFICULTIES} for category in CATEGORIES}
    for row in payload.get('questions', []):
        category = row.get('category')
        difficulty = int(row.get('difficulty', 0))
        if category not in counts or difficulty not in DIFFICULTIES:
            continue
        counts[category][difficulty] += int(row.get('n', 0))
    return counts, payload.get('coverage', {})


def allocate(counts, target):
    """Add `target - current` questions, always to the least-represented difficulty."""
    current = sum(counts.values())
    remaining = target - current
    if remaining <= 0:
        return {}, 0
    heap = [(counts[difficulty], difficulty) for difficulty in DIFFICULTIES]
    heapq.heapify(heap)
    additions = {difficulty: 0 for difficulty in DIFFICULTIES}
    for _ in range(remaining):
        count, difficulty = heapq.heappop(heap)
        additions[difficulty] += 1
        heapq.heappush(heap, (count + 1, difficulty))
    return additions, remaining


def generate(args, category, difficulty, count, model):
    query = {
        'action': 'admin_generate',
        'key': args.key,
        'category': category,
        'difficulty': difficulty,
        'count': count,
    }
    if model:
        query['model'] = model
    url = f"{args.base}/api-trivia.php?" + urllib.parse.urlencode(query)
    return get_json(url, timeout=args.timeout)


def fill_bucket(args, category, difficulty, needed):
    done = 0
    failures = 0
    while done < needed:
        request = min(args.batch, needed - done)
        model = ''
        if args.models:
            models = available_models(args)
            if not models:
                log(f"{category} D{difficulty}: no generation models left")
                break
            model = models[failures % len(models)]
        try:
            result = generate(args, category, difficulty, request, model)
            added = max(0, int(result.get('added', 0)))
            if added:
                done += added
                failures = 0
                log(f"{category} D{difficulty}: +{added} ({done}/{needed})" + (f" via {model}" if model else ""))
            else:
                failures += 1
                reason = (f"requested {request}, received {result.get('received', 0)}, "
                          f"similar {result.get('skippedSimilar', 0)}")
                log(f"{category} D{difficulty}: no additions ({reason}); retrying")
            if done >= needed:
                break
        except urllib.error.HTTPError as exc:
            body = exc.read().decode('utf-8', 'replace')[:500]
            failures += 1
            low = body.lower()
            exhausted = any(token in low for token in (
                'free_tier', 'exceeded your current quota', 'no longer available',
                'not found', 'not supported', 'invalid api key',
            ))
            log(f"{category} D{difficulty}: HTTP {exc.code} ({body[:300]}) via {model or 'default'}; retrying")
            if exc.code == 504:
                # A gateway timeout may still be running server-side and can
                # insert after we lose the response. Do not retry in this pass;
                # the next pass starts from a fresh bank count.
                log(f"{category} D{difficulty}: deferring after gateway timeout")
                break
            if exhausted:
                block_model(model, body)
                if available_models(args):
                    continue
                break
            if exc.code in (400, 401, 403, 404):
                break
        except Exception as exc:
            failures += 1
            log(f"{category} D{difficulty}: {type(exc).__name__}: {exc} via {model or 'default'}; deferring")
            break

        if failures >= args.max_retries:
            break
        wait = min(60, args.retry_wait * (2 ** max(0, failures - 1)))
        time.sleep(wait)
    return category, difficulty, done, needed


def parse_extra(values):
    extra = {}
    for value in values:
        if '=' not in value:
            raise ValueError(f"Invalid --extra value: {value!r}; expected Category=count")
        category, count = value.rsplit('=', 1)
        category = category.strip()
        if category not in CATEGORIES:
            raise ValueError(f"Unknown category in --extra: {category!r}")
        extra[category] = extra.get(category, 0) + int(count)
    return extra


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--base', default='https://yesorno.chillon.top')
    parser.add_argument('--key', default='')
    parser.add_argument('--config', default='public/data/trivia_config.json')
    parser.add_argument('--target', type=int, default=244,
                        help='Questions per category before extras (default: 244)')
    parser.add_argument('--extra', action='append', default=None,
                        help='Category=count extra, repeatable (default: Naija Culture=100, History=100)')
    parser.add_argument('--category', action='append', default=None,
                        help='Limit the run to one or more categories')
    parser.add_argument('--batch', type=int, default=30, help='Questions per API call (max 50)')
    parser.add_argument('--workers', type=int, default=3)
    parser.add_argument('--timeout', type=int, default=240)
    parser.add_argument('--max-retries', type=int, default=10)
    parser.add_argument('--retry-wait', type=int, default=20)
    parser.add_argument('--models', default='',
                        help='Optional comma-separated model fallback list')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()

    args.base = args.base.rstrip('/')
    args.batch = max(1, min(50, args.batch))
    args.workers = max(1, args.workers)
    args.models = [model.strip() for model in args.models.split(',') if model.strip()]
    if not args.key:
        args.key = load_key(args.config)
    if not args.key:
        parser.error('No admin key. Pass --key or set it in public/data/trivia_config.json.')

    extra_values = args.extra if args.extra is not None else ['Naija Culture=100', 'History=100']
    extra = parse_extra(extra_values)
    selected = set(args.category or CATEGORIES)
    unknown = selected - set(CATEGORIES)
    if unknown:
        parser.error(f'Unknown --category: {", ".join(sorted(unknown))}')

    counts, coverage = fetch_counts(args)
    log(f"Live bank: {coverage.get('total', sum(sum(c.values()) for c in counts.values()))} questions")
    log(f"Targets: base {args.target}; extras " +
        ', '.join(f'{category} +{count}' for category, count in sorted(extra.items())))

    buckets = []
    target_totals = {}
    for category in CATEGORIES:
        if category not in selected:
            continue
        target = args.target + extra.get(category, 0)
        current = sum(counts[category].values())
        target_totals[category] = target
        additions, remaining = allocate(counts[category], target)
        if remaining:
            log(f"{category}: {current} -> {target} (+{remaining})")
            for difficulty in DIFFICULTIES:
                if additions[difficulty]:
                    buckets.append((category, difficulty, additions[difficulty]))
        else:
            log(f"{category}: {current} already at/above {target}")

    if args.dry_run:
        log(f"Dry run: {sum(b[2] for b in buckets)} questions across {len(buckets)} buckets")
        return 0

    if not buckets:
        log('Nothing to do.')
        return 0

    failures = []
    started = time.time()
    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = [executor.submit(fill_bucket, args, *bucket) for bucket in buckets]
        for future in as_completed(futures):
            category, difficulty, done, needed = future.result()
            if done < needed:
                failures.append((category, difficulty, done, needed))

    elapsed = time.time() - started
    log(f"Generation finished in {elapsed / 60:.1f} minutes")
    if failures:
        log(f"{len(failures)} bucket(s) incomplete:")
        for category, difficulty, done, needed in failures:
            log(f"  - {category} D{difficulty}: {done}/{needed}")

    final_counts, final_coverage = fetch_counts(args)
    log(f"Final bank: {final_coverage.get('total', sum(sum(c.values()) for c in final_counts.values()))} questions")
    below = []
    for category in CATEGORIES:
        if category not in selected:
            continue
        current = sum(final_counts[category].values())
        target = target_totals[category]
        status = 'OK' if current >= target else 'SHORT'
        log(f"{status} {category}: {current}/{target} {final_counts[category]}")
        if current < target:
            below.append(category)
    return 1 if failures or below else 0


if __name__ == '__main__':
    sys.exit(main())
