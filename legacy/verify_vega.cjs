const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

async function verifyVega(platform, repo = path.resolve(__dirname, '..')) {
  const child = spawnSync(path.join(platform, '.venv/bin/python'), ['-c', 'import json; from vega_task import SALES_DATA; print(json.dumps(SALES_DATA))'], {cwd:platform, encoding:'utf8'});
  assert.equal(child.status, 0, child.stderr);
  const data = JSON.parse(child.stdout);
  const sandbox = {console:{warn(){}, error(){}, log(){}}, setTimeout, clearTimeout, structuredClone};
  vm.createContext(sandbox);
  for (const file of ['vega-5.30.0.min.js', 'vega-lite-5.21.0.min.js']) {
    vm.runInContext(fs.readFileSync(path.join(platform, 'static/vendor', file), 'utf8'), sandbox);
  }
  const {vega, vegaLite} = sandbox;
  const plain = value => JSON.parse(JSON.stringify(value));
  const items = view => {
    const output = [];
    const visit = item => { output.push(item); for (const child of item.items || []) visit(child); };
    visit(view.scenegraph().root);
    return output;
  };
  const totals = rows => Object.fromEntries([...new Set(rows.map(row => row.category))].sort().map(category => [category, rows.filter(row => row.category === category).reduce((sum,row) => sum + row.sales, 0)]));
  const makeView = async file => {
    const spec = JSON.parse(fs.readFileSync(path.join(repo, 'vegalite', file), 'utf8'));
    assert.deepEqual(spec.data, {url:'/sales-data.json'});
    spec.data = {values:data};
    const compiled = vegaLite.compile(spec).spec;
    const view = new vega.View(vega.parse(compiled), {renderer:'none', loader:{load:() => Promise.reject(Error('External data disabled'))}});
    await view.runAsync();
    return {spec, compiled, view};
  };
  const easy = await makeView('easy.json');
  try {
    const bars = items(easy.view).filter(item => item.mark?.role === 'mark' && item.mark.marktype === 'rect');
    assert.equal(bars.length, 3);
    assert.deepEqual(Object.fromEntries(bars.map(item => [item.datum.category, item.datum.sum_sales]).sort()), totals(data));
    assert.ok(bars.every(item => item.width > 0 && item.height > 0));
    const titles = items(easy.view).filter(item => ['axis-title','title-text'].includes(item.mark?.role) && item.text);
    assert.ok(titles.length >= 3);
  } finally { easy.view.finalize(); }

  const hard = await makeView('hard.json');
  let cases = 0;
  try {
    const parameter = hard.spec.params.find(parameter => parameter.name === 'threshold');
    assert.equal(parameter.value, 120);
    assert.deepEqual(parameter.bind, {input:'range', min:0, max:250, step:10, name:'Minimum sales: '});
    assert.deepEqual(hard.spec.vconcat[0].params[0].select, {type:'interval', encodings:['x'], clear:'dblclick'});
    const assertState = (threshold, brush) => {
      const thresholdRows = data.filter(row => row.sales >= threshold);
      const selected = thresholdRows.filter(row => !brush || Number(row.month.slice(5,7)) >= brush[0] && Number(row.month.slice(5,7)) <= brush[1]);
      const scene = items(hard.view);
      const points = scene.filter(item => item.mark?.name === 'sales_scatter_marks');
      const bars = scene.filter(item => item.mark?.name === 'category_totals_marks');
      const rowKey = row => `${row.category}/${Number(row.month.slice(5,7))}/${row.sales}`;
      assert.deepEqual(points.map(item => rowKey(item.datum)).sort(), thresholdRows.map(rowKey).sort());
      assert.ok(points.every(item => item.datum.month_number === Number(item.datum.month.slice(5,7))));
      assert.deepEqual(Object.fromEntries(bars.map(item => [item.datum.category,item.datum.sum_sales]).sort()), totals(selected));
      assert.ok(bars.every(item => item.width > 0 && item.height > 0));
      for (const item of points) {
        const inBrush = !brush || item.datum.month_number >= brush[0] && item.datum.month_number <= brush[1];
        assert.ok(Math.abs(item.opacity - (inBrush ? 0.95 : 0.2)) < 1e-9);
      }
      const store = plain(hard.view.data('months_store'));
      assert.deepEqual(store.map(item => item.values[0]), brush ? [brush] : []);
      cases++;
    };
    assertState(120, null);
    for (const brush of [null,[2,4],[1,6],[3.2,3.8]]) {
      const records = brush ? [{unit:'sales_scatter',fields:[{field:'month_number',channel:'x',type:'R'}],values:[brush]}] : [];
      hard.view.change('months_store', vega.changeset().remove(() => true).insert(records));
      await hard.view.runAsync();
      for (let threshold=0; threshold<=250; threshold+=10) {
        hard.view.signal('threshold', threshold);
        await hard.view.runAsync();
        assertState(threshold, brush);
      }
    }
    hard.view.change('months_store', vega.changeset().remove(() => true));
    hard.view.signal('threshold', 130);
    await hard.view.runAsync();
    assertState(130, null);
    const titles = items(hard.view).filter(item => ['axis-title','title-text'].includes(item.mark?.role) && item.text);
    assert.ok(titles.length >= 7);
  } finally { hard.view.finalize(); }
  return {passed:true, files:['vegalite/easy.json','vegalite/hard.json'], hard_state_cases:cases, checks:['category totals','chart and axis titles','all threshold slider steps','month brush filtering','selected-point emphasis','brush persistence through empty results','clear-selection restoration']};
}

module.exports = {verifyVega};
if (require.main === module) {
  const platform = path.resolve(process.argv[2] || path.join(__dirname, '../../crowdsource-code-platform'));
  verifyVega(platform).then(result => console.log(JSON.stringify(result))).catch(error => {console.error(error); process.exitCode=1;});
}
