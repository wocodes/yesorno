#!/usr/bin/env python3
"""Backfill explanations and sources for existing 3VIA questions.

Calls api-trivia.php?action=admin_explain in batches until every question has an
explanation and a source. The endpoint selects questions missing either field,
asks Gemini for a one-line why + source, and stores the result. Re-run safely if a
model hits a quota: already-complete questions are skipped.

Usage:
  python3 scripts/backfill_explanations.py --key ADMIN_KEY
  python3 scripts/backfill_explanations.py --key ADMIN_KEY \
      --model gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.5-flash
  python3 scripts/backfill_explanations.py --key ADMIN_KEY --category Science

Admin key location (ignored by git): public/data/trivia_config.json -> adminKey.
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


def get_json(url, timeout=150):
    with urllib.request.urlopen(url, timeout=timeout) as resp:
        return json.load(resp)


def is_permanent(error):
    text = (error or '').lower()
    return any(token in text for token in ('quota', 'no longer available', 'not found', 'not supported', 'retired'))


def explain_batch(base, key, models, offset, retries, sleep, blocked, limit, category, difficulty):
    last_error = None
    last_model = ''
    for attempt in range(1, retries + 1):
        available = [m for m in models if m not in blocked] or models
        model = available[(offset + attempt - 1) % len(available)] if available else ''
        last_model = model
        query = {'action': 'admin_explain', 'key': key, 'limit': limit}
        if category:
            query['category'] = category
        if difficulty:
            query['difficulty'] = difficulty
        if model:
            query['model'] = model
        url = f'{base}/api-trivia.php?' + urllib.parse.urlencode(query)
        try:
            result = get_json(url)
            updated = int(result.get('updated', 0))
            remaining = int(result.get('remaining', -1))
            if remaining == 0 or updated > 0:
                return result, None, model
            last_error = (f"no updates (received {result.get('received', 0)}, "
                          f"remaining {remaining})")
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
    parser.add_argument('--limit', type=int, default=20, help='Questions per batch (max 30)')
    parser.add_argument('--max-batches', type=int, default=500)
    parser.add_argument('--retries', type=int, default=5)
    parser.add_argument('--sleep', type=float, default=2)
    parser.add_argument('--category', default='', help='Only backfill one category')
    parser.add_argument('--difficulty', type=int, default=0, help='Only backfill one difficulty (1-5)')
    parser.add_argument('--model', default='gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.5-flash',
                        help='Optional Gemini model override or comma-separated fallback list')
    args = parser.parse_args()

    base = args.base.rstrip('/')
    models = [m.strip() for m in args.model.split(',') if m.strip()]
    limit = max(1, min(30, args.limit))
    if models:
        print(f'Models: {", ".join(models)} (rotated on retry)', flush=True)

    stats_url = f'{base}/api-trivia.php?' + urllib.parse.urlencode({'action': 'admin_stats', 'key': args.key})
    try:
        stats = get_json(stats_url)
        coverage = stats.get('coverage', {})
        print(f"Coverage before: {coverage.get('withExplanation', 0)}/{coverage.get('total', 0)} explanations, "
              f"{coverage.get('withSource', 0)}/{coverage.get('total', 0)} sources", flush=True)
    except Exception as exc:
        print(f'Could not read admin stats: {exc}', flush=True)

    blocked = set()
    total = 0
    remaining = -1
    batch = 0
    while batch < args.max_batches:
        result, error, model = explain_batch(
            base, args.key, models, batch, args.retries, args.sleep, blocked,
            limit, args.category, args.difficulty,
        )
        if not result:
            print(f'batch {batch + 1}: FAILED via {model or "default"} ({error})', flush=True)
            break
        batch += 1
        updated = int(result.get('updated', 0))
        received = int(result.get('received', 0))
        remaining = int(result.get('remaining', -1))
        total += updated
        print(f"batch {batch} via {result.get('model', model) or 'default'}: "
              f"+{updated} (received {received}, remaining {remaining}) total={total}", flush=True)
        if remaining == 0:
            break
        time.sleep(args.sleep)

    try:
        stats = get_json(stats_url)
        coverage = stats.get('coverage', {})
        print(f"Coverage after: {coverage.get('withExplanation', 0)}/{coverage.get('total', 0)} explanations, "
              f"{coverage.get('withSource', 0)}/{coverage.get('total', 0)} sources", flush=True)
    except Exception as exc:
        print(f'Could not read final admin stats: {exc}', flush=True)

    if blocked:
        print(f'Models marked unavailable this run: {", ".join(sorted(blocked))}', flush=True)
    print(f'Done. Added explanations for {total} questions.', flush=True)
    if remaining > 0:
        print(f'{remaining} question(s) still need explanations/sources. Re-run the script to continue.', flush=True)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
