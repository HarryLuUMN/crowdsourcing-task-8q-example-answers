const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const chrome = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const base = process.env.STUDIO_URL || "http://127.0.0.1:8000";
const answers = path.join(__dirname, "..");
const root = path.resolve(process.argv[2] || path.join(answers, "../crowdsource-code-platform"));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "idyll-advanced-browser-"));
  const browser = spawn(chrome, ["--headless=new", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${directory}`, "--remote-debugging-port=0", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let socket;
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let log = "";
      const timeout = setTimeout(() => reject(new Error("Chrome did not start")), 15000);
      browser.stderr.on("data", data => {
        log += data;
        const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) { clearTimeout(timeout); resolve(match[1]); }
      });
      browser.on("error", reject);
    });
    socket = new WebSocket(endpoint);
    await new Promise(resolve => socket.addEventListener("open", resolve, { once: true }));
    let nextId = 0;
    const pending = new Map();
    const contexts = [];
    const logs = [];
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const id = ++nextId;
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
      pending.set(id, { resolve, reject, timeout });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
    socket.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const request = pending.get(message.id);
        if (!request) return;
        pending.delete(message.id);
        clearTimeout(request.timeout);
        message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result);
      } else if (message.method === "Runtime.consoleAPICalled") {
        logs.push(message.params.args.map(arg=>arg.description || arg.value).join(" "));
      } else if (message.method === "Runtime.executionContextCreated") {
        contexts.push({ ...message.params.context, session: message.sessionId });
      } else if (message.method === "Target.attachedToTarget") {
        send("Runtime.enable", {}, message.params.sessionId).catch(() => {});
      }
    });
    const { targetId } = await send("Target.createTarget", { url: `${base}/?preview=1&task=idyll-playground-v1` });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Runtime.enable", {}, sessionId);
    await send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sessionId);
    const evaluate = async (expression, context) => {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, ...(context ? { contextId: context.id } : {}) }, context?.session || sessionId);
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ": " + result.exceptionDetails.exception?.description);
      return result.result.value;
    };
    const waitFor = async (expression, message, context) => {
      const end = Date.now() + 20000;
      while (Date.now() < end) {
        try { if (await evaluate(expression, context)) return; } catch (_) {}
        await delay(75);
      }
      throw new Error(message);
    };
    await waitFor("!!document.querySelector('#sourceEditor')", "Host page must load");
    await send('Emulation.setDeviceMetricsOverride', {width:1600,height:1000,deviceScaleFactor:1,mobile:false}, sessionId);
    await evaluate("window.previewMessages=[]; window.addEventListener('message', e=>window.previewMessages.push(e.data)); const frame=document.createElement('iframe'); frame.id='advanced-frame'; frame.style='width:1000px;height:850px'; frame.sandbox='allow-scripts'; frame.src='/idyll-preview.html'; document.body.append(frame)");
    let preview;
    for (let attempt=0;attempt<100 && !preview;attempt++) {
      for(const context of contexts.filter(context=>context.auxData?.isDefault)) {
        try {if(await evaluate("location.pathname === '/idyll-preview.html'",context)) preview=context;}catch(_){}
      }
      if(!preview) await delay(75);
    }
    assert.ok(preview,'Sandboxed preview context must exist');
    const data = await (await fetch(`${base}/sales-data.json`)).json();
    const answer = level => fs.readFileSync(path.join(answers, 'idyll', `${level === 1 ? 'easy' : 'hard'}.idyll`), 'utf8');
    const render = async source => {
      const compiled = spawnSync('node', [path.join(root, 'scripts/idyll_compile.cjs')], {input:JSON.stringify({source}), encoding:'utf8', timeout:25000});
      assert.equal(compiled.status, 0, compiled.stderr);
      const result = JSON.parse(compiled.stdout);
      assert.equal(result.ok, true, JSON.stringify(result.error));
      await evaluate(`document.querySelector('#advanced-frame').contentWindow.postMessage({type:'idyll.render',ast:${JSON.stringify(result.ast)},datasets:{sales:${JSON.stringify(data)}}},'*')`);
      await delay(350);
      assert.equal(await evaluate("document.querySelector('#preview-error').hidden", preview), true, await evaluate("document.querySelector('#preview-error').textContent", preview));
    };
    const setControl = async (selector, value) => {
      await evaluate(`(()=>{const control=document.querySelector(${JSON.stringify(selector)});const prototype=control.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value').set.call(control,${JSON.stringify(String(value))});control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));})()`, preview);
      await delay(100);
      assert.equal(await evaluate("document.querySelector('#preview-error').hidden", preview), true);
    };
    const chartRows = attribute => evaluate(`JSON.parse(document.querySelector('[${attribute}]').getAttribute('${attribute}'))`, preview);
    await render(answer(1));
    let calculatorCombinations = 0;
    for (const quantity of [0,4,10]) for (const unitPrice of [1,5,20]) {
      await setControl('input[type=range][max="10"]',quantity);
      await setControl('input[type=range][max="20"]',unitPrice);
      const shown = await evaluate("[...document.querySelectorAll('#article .idyll-display')].map(node=>Number(node.textContent.replace(/[$,]/g,'')))",preview);
      assert.deepEqual(shown,[quantity,unitPrice,quantity*unitPrice]);
      calculatorCombinations++;
    }
    console.log('PASS idyll/easy.idyll: both live sliders, quantity, unit price and total');

    await render(answer(2));
    let combinations = 0;
    for (const category of ['All', 'Books', 'Games', 'Music']) {
      await setControl('select', category);
      for (const threshold of [0, 120, 200, 500]) {
        await setControl('input[type=range]', threshold);
        const expected = data.filter(row => (category === 'All' || row.category === category) && row.sales >= threshold);
        assert.deepEqual(await chartRows('data-chart-data'), expected);
        assert.deepEqual(await evaluate("[...document.querySelectorAll('tbody tr')].map(row=>JSON.parse(row.dataset.record))", preview), expected);
        const total = expected.reduce((sum, row) => sum + row.sales, 0);
        assert.equal(Number(await evaluate("document.querySelectorAll('#article .idyll-display')[0].textContent", preview)), expected.length);
        assert.equal(Number(await evaluate("document.querySelectorAll('#article .idyll-display')[1].textContent", preview)), total);
        const average = await evaluate("document.querySelectorAll('#article .idyll-display')[2].textContent", preview);
        if (expected.length) assert.ok(Math.abs(Number(average) - total / expected.length) < 0.011);
        else assert.equal(average, '—');
        assert.equal(await evaluate("document.querySelector('#article').innerText.includes('No matching records.')", preview), !expected.length);
        combinations++;
      }
    }
    console.log(`PASS idyll/hard.idyll: ${combinations} linked-view, summary and empty-result combinations`);

    assert.equal(await evaluate("fetch('/api/health').then(()=>false).catch(()=>true)",preview),true);
    const commit = spawnSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim();
    fs.writeFileSync(path.join(answers,'browser-validation.json'),JSON.stringify({verified_at_utc:new Date().toISOString(),platform_commit:commit,passed:true,calculator_control_combinations:calculatorCombinations,explorer_control_combinations:combinations,files:['easy','hard'].map(difficulty=>{const file=`idyll/${difficulty}.idyll`;return {file,sha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(answers,file))).digest('hex')};}),checks:['quantity and price bindings','reactive total','linked table and chart','summary values','empty results','sandbox network isolation']},null,2)+'\n');
  } finally {
    socket?.close();
    browser.kill();
    await delay(300);
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
