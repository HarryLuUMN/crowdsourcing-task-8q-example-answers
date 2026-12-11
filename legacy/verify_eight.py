"""Verify the eight answer files with an installed CrowdCode checkout."""
import argparse
from datetime import datetime, timezone
import hashlib
from importlib import import_module
import json
from pathlib import Path
import subprocess
import sys

IDYLL_EASY = r'''
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const {createScalarModel} = require(path.join(input.platform, 'programming-checkers/shared/idyll_scalar_model.cjs'));
const model = createScalarModel(input.ast);
assert.equal(model.controls.length, 2);
for (const [name,min,max,initial] of [['quantity',0,10,0],['unitPrice',1,20,5]]) {
  const control = model.controls.find(control => control.properties.value?.type === 'variable' && control.properties.value.value === name);
  assert.ok(control && model.mutable.has(name));
  for (const [property,expected] of [['min',min],['max',max],['step',1]]) assert.equal(model.evaluate(control.properties[property],{}),expected);
  assert.ok(!model.evaluate(control.properties.disabled,{}));
  assert.equal(model.evaluate({type:'variable',value:name},{}),initial);
}
assert.deepEqual(model.render({}).numbers.map(item=>item.value),[0,5,0]);
let states = 0;
for (let quantity=0;quantity<=10;quantity++) for (let unitPrice=1;unitPrice<=20;unitPrice++) {
  const shown = model.render({quantity,unitPrice});
  assert.equal(shown.visibleControls.size,2);
  assert.deepEqual(shown.numbers.map(item=>item.value),[quantity,unitPrice,quantity*unitPrice]);
  assert.ok(shown.numbers.every(item=>item.reactive));
  states++;
}
process.stdout.write(JSON.stringify({passed:true,state_combinations:states,checks:['two enabled bound sliders','initial values and bounds','quantity and unit price displays','quantity times unit price','reactive outputs across all integer combinations']}));
'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--platform', type=Path, default=Path(__file__).resolve().parents[2] / 'crowdsource-code-platform')
    parser.add_argument('--report', type=Path, default=Path(__file__).resolve().parents[1] / 'validation-report.json')
    args = parser.parse_args()
    platform = args.platform.resolve()
    repo = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(platform))
    from server import evaluate_source
    from dsl_runtime import evaluate_runtime
    geometry = import_module('programming-checkers.shared.geometry')

    def run_node(command, payload=None):
        child = subprocess.run(['node', *command], input=json.dumps(payload) if payload is not None else None,
                               cwd=platform, text=True, capture_output=True, timeout=60, check=False)
        if child.returncode:
            raise RuntimeError(child.stderr or child.stdout)
        return json.loads(child.stdout)

    tasks = json.loads((repo / 'tasks.json').read_text())['tasks']
    assert len(tasks) == 8 and len({(task['dsl'],task['difficulty']) for task in tasks}) == 8
    results = []
    for task in tasks:
        path = repo / task['file']
        source = path.read_text()
        if task.get('current_checker_task_id'):
            status, result = evaluate_source(source, task['current_checker_task_id'])
            validation = {'method':'existing platform checker','check':result.get('check',{})}
            passed = status == 200 and result.get('ok') is True and validation['check'].get('passed') is True
        elif task['dsl'] == 'idyll':
            status, result = evaluate_runtime(source,'idyll-playground-v1')
            validation = run_node(['-e',IDYLL_EASY],{'platform':str(platform),'ast':result.get('ast')}) if result.get('ok') else {}
            passed = status == 200 and result.get('ok') is True and validation.get('passed') is True
            validation['method'] = 'compiled AST interaction simulation for the revised task'
        elif task['dsl'] == 'penrose':
            required = {'A':'Set','B':'Set','C':'Set','D':'Set','p':'Point','q':'Point','r':'Point','s':'Point'}
            relations = [('Subset','A','B'),('Subset','D','C'),('Intersecting','B','C'),('Disjoint','A','C'),('Disjoint','D','B')]
            inside = {'p':{'A','B'},'q':{'B','C'},'r':{'C','D'},'s':{'B'}}
            relations.extend(('In' if group in groups else 'NotIn',point,group) for point,groups in inside.items() for group in ['A','B','C','D'])
            runs = []
            for _ in range(2):
                status, result = evaluate_runtime(source,'penrose-playground-v1')
                check = geometry.diagram_checks(result,'penrose-hard-reference',required,relations)
                runs.append({'compiled':result.get('ok') is True,'passed':status == 200 and check['passed'],'check':check,'evidence':result.get('evidence')})
            passed = all(run['passed'] for run in runs) and runs[0]['evidence'] == runs[1]['evidence']
            validation = {'method':'real compiled geometry against all revised relationships','runs':runs,'repeatable':runs[0]['evidence']==runs[1]['evidence']}
        else:
            from vega_task import evaluate_vega_runtime
            result = evaluate_vega_runtime(source)
            validation = run_node([str(repo/'scripts/verify_vega.cjs'),str(platform)])
            validation['method'] = 'pinned Vega runtime and selection-state evaluation for the revised task'
            passed = result.get('ok') is True and validation.get('passed') is True
        item = {**task,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'compiled':result.get('ok') is True,'passed':bool(passed),'validation':validation}
        if result.get('error'):
            item['error'] = result['error']
        results.append(item)
        print(f"{'PASS' if passed else 'FAIL'} {task['file']}",flush=True)
    report = {'verified_at_utc':datetime.now(timezone.utc).isoformat(),'platform_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=platform,text=True).strip(),'passed':all(item['passed'] for item in results),'answer_count':len(results),'passed_answers':sum(item['passed'] for item in results),'note':'Revised requirements are validated by these reference-answer checks; this does not install new production task checkers.','results':results}
    args.report.write_text(json.dumps(report,indent=2)+'\n')
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
