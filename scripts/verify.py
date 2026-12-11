"""Run all six reference answers through their corresponding published checker units."""

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import sys


def main():
    repo = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--platform', type=Path, default=repo.parent / 'crowdsource-code-platform')
    parser.add_argument('--checkers', type=Path, default=repo.parent / 'crowdsourcing-task-checker-units')
    parser.add_argument('--report', type=Path, default=repo / 'validation-report.json')
    args = parser.parse_args()
    platform, checkers = args.platform.resolve(), args.checkers.resolve()
    manifest = json.loads((repo / 'tasks.json').read_text())
    tasks = manifest['tasks']
    if len(tasks) != 6 or {(task['dsl'], task['difficulty']) for task in tasks} != {
        (dsl, difficulty) for dsl in ['idyll', 'penrose', 'vegalite'] for difficulty in ['easy', 'hard']
    }:
        raise ValueError('The active manifest must contain one easy and one hard task for each current DSL.')
    checker_registry = json.loads((checkers / 'registry.json').read_text())
    results = []
    for task in tasks:
        if checker_registry.get(task['checker_task_id']) != task['checker_file']:
            raise ValueError('Answer and checker manifests disagree: ' + task['id'])
        answer = repo / task['file']
        child = subprocess.run(
            [sys.executable, str(checkers / 'run_checker.py'), '--task-id', task['checker_task_id'],
             '--source', str(answer), '--platform', str(platform)],
            text=True, capture_output=True, cwd=checkers, timeout=100, check=False,
        )
        try:
            checked = json.loads(child.stdout)
        except json.JSONDecodeError:
            raise RuntimeError(child.stderr or child.stdout or 'No checker result: ' + task['id']) from None
        passed = child.returncode == 0 and checked.get('compiled') is True and checked.get('passed') is True
        results.append({**task, 'sha256': hashlib.sha256(answer.read_bytes()).hexdigest(),
                        'passed': passed, 'check': checked})
        print(('PASS ' if passed else 'FAIL ') + task['file'], flush=True)
        if not passed:
            print(json.dumps(checked, indent=2), flush=True)

    # Hash the actual source files, including shared helpers, so reports identify the
    # tested checker contents even while preparing a commit in the checker checkout.
    checker_hashes = {
        str(path.relative_to(checkers)): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted(checkers.rglob('*'))
        if path.is_file() and '.git' not in path.parts and '__pycache__' not in path.parts
        and path.suffix in {'.py', '.cjs', '.mjs', '.json'}
    }
    report = {
        'verified_at_utc': datetime.now(timezone.utc).isoformat(),
        'task_book': manifest['task_book'],
        'platform_commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=platform, text=True).strip(),
        'answer_count': len(results), 'passed_answers': sum(item['passed'] for item in results),
        'passed': all(item['passed'] for item in results),
        'checker_source_sha256': checker_hashes,
        'note': 'Compiles and checks the current six independent tasks; does not install or deploy anything to the platform.',
        'results': results,
    }
    args.report.write_text(json.dumps(report, indent=2) + '\n')
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
