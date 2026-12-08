const assert = require('node:assert/strict');
const {spawn, spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function main() {
  const root = path.resolve(process.argv[2] || path.join(__dirname, '../../crowdsource-code-platform'));
  const repo = path.resolve(__dirname, '..');
  const base = process.env.STUDIO_URL || 'http://127.0.0.1:8000';
  const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'eight-vega-browser-'));
  const browser = spawn(chrome, ['--headless=new','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'], {stdio:['ignore','ignore','pipe']});
  let socket;
  try {
    const endpoint = await new Promise((resolve,reject) => {
      let log = '';
      const timer = setTimeout(() => reject(Error('Chrome did not start')),15000);
      browser.stderr.on('data', chunk => {log += chunk; const match=log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if(match){clearTimeout(timer);resolve(match[1]);}});
      browser.on('error',reject);
    });
    socket = new WebSocket(endpoint);
    await new Promise(resolve => socket.addEventListener('open',resolve,{once:true}));
    let id=0;
    const pending = new Map();
    const send=(method,params={},sessionId) => new Promise((resolve,reject) => {
      const requestId=++id;
      const timer=setTimeout(() => {pending.delete(requestId);reject(Error(`CDP timeout: ${method}`));},15000);
      pending.set(requestId,{resolve,reject,timer});
      socket.send(JSON.stringify({id:requestId,method,params,...(sessionId?{sessionId}:{})}));
    });
    socket.addEventListener('message',event => {
      const message=JSON.parse(event.data), request=pending.get(message.id);
      if(!request)return;
      pending.delete(message.id);clearTimeout(request.timer);
      message.error?request.reject(Error(message.error.message)):request.resolve(message.result);
    });
    const {targetId}=await send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
    await send('Page.enable',{},sessionId);
    await send('Emulation.setDeviceMetricsOverride',{width:1200,height:1000,deviceScaleFactor:1,mobile:false},sessionId);
    const evaluate=async expression => {
      const output=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);
      if(output.exceptionDetails)throw Error(output.exceptionDetails.exception?.description || output.exceptionDetails.text);
      return output.result.value;
    };
    await send('Page.setDocumentContent',{frameId:(await send('Page.getFrameTree',{},sessionId)).frameTree.frame.id,html:'<!doctype html><html><body><div id="chart"></div></body></html>'},sessionId);
    for(const file of ['vega-5.30.0.min.js','vega-lite-5.21.0.min.js']) {
      const response=await fetch(`${base}/vendor/${file}`);
      assert.equal(response.status,200);
      await evaluate(await response.text());
    }
    const child=spawnSync(path.join(root,'.venv/bin/python'),['-c','import json; from vega_task import SALES_DATA; print(json.dumps(SALES_DATA))'],{cwd:root,encoding:'utf8'});
    assert.equal(child.status,0,child.stderr);
    const data=JSON.parse(child.stdout);
    const spec=JSON.parse(fs.readFileSync(path.join(repo,'vegalite/hard.json'),'utf8'));
    spec.data={values:data};
    await evaluate(`window.vegaView = new vega.View(vega.parse(vegaLite.compile(${JSON.stringify(spec)}).spec), {renderer:'svg'}).initialize('#chart').hover(); vegaView.runAsync().then(() => true)`);
    assert.equal(await evaluate("document.querySelector('input[type=range]').value"),'120');
    let cases=0;
    const totals=rows => Object.fromEntries([...new Set(rows.map(row=>row.category))].sort().map(category=>[category,rows.filter(row=>row.category===category).reduce((sum,row)=>sum+row.sales,0)]));
    const snapshot=() => evaluate(`(() => {const items=[];const visit=item=>{items.push(item);for(const child of item.items||[])visit(child);};visit(vegaView.scenegraph().root);return {points:items.filter(item=>item.mark?.name==='sales_scatter_marks').map(item=>({row:item.datum,opacity:item.opacity})),bars:items.filter(item=>item.mark?.name==='category_totals_marks').map(item=>({category:item.datum.category,total:item.datum.sum_sales})),brush:vegaView.data('months_store').map(item=>item.values[0]),threshold:vegaView.signal('threshold')};})()`);
    const assertState=async (threshold, brushed) => {
      await evaluate('vegaView.runAsync().then(() => true)');
      const state=await snapshot();
      assert.equal(state.threshold,threshold);
      const thresholdRows=data.filter(row=>row.sales>=threshold);
      const selected=thresholdRows.filter(row=>!brushed || Number(row.month.slice(5,7))>=2 && Number(row.month.slice(5,7))<=4);
      const key=row=>`${row.category}/${row.month}/${row.sales}`;
      assert.deepEqual(state.points.map(item=>key(item.row)).sort(),thresholdRows.map(key).sort());
      assert.deepEqual(Object.fromEntries(state.bars.map(item=>[item.category,item.total]).sort()),totals(selected));
      assert.equal(state.brush.length,brushed?1:0);
      for(const point of state.points){const inside=!brushed || Number(point.row.month.slice(5,7))>=2 && Number(point.row.month.slice(5,7))<=4;assert.ok(Math.abs(point.opacity-(inside?0.95:0.2))<1e-9);}
      cases++;
      return state;
    };
    await assertState(120,false);
    const coordinates=await evaluate(`(() => {const group=document.querySelector('g.sales_scatter_group > g');const matrix=group.getScreenCTM();return [1.8,4.2].map(month=>{const p=new DOMPoint(vegaView.scale('sales_scatter_x')(month),140).matrixTransform(matrix);return {x:p.x,y:p.y};});})()`);
    const [start,end]=coordinates;
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:start.x,y:start.y},sessionId);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:start.x,y:start.y,button:'left',clickCount:1},sessionId);
    for(let step=1;step<=10;step++) await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:start.x+(end.x-start.x)*step/10,y:start.y,button:'left',buttons:1},sessionId);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:end.x,y:end.y,button:'left',clickCount:1},sessionId);
    const brushed=await assertState(120,true);
    const brush=brushed.brush;
    for(const threshold of [130,250,0,120]) {
      await evaluate(`(() => {const input=document.querySelector('input[type=range]');input.value=${threshold};input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      const state=await assertState(threshold,true);
      assert.deepEqual(state.brush,brush,'Changing threshold must retain the month brush, including after empty results');
    }
    const clear={x:start.x+15,y:start.y+20};
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...clear,button:'left',clickCount:2},sessionId);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...clear,button:'left',clickCount:2},sessionId);
    await assertState(120,false);
    console.log(JSON.stringify({passed:true,file:'vegalite/hard.json',browser_state_cases:cases,checks:['generated range input','physical horizontal brush','selected-point opacity','linked category totals','threshold changes preserve brush','empty results and restoration','physical double-click clears brush']}));
  } finally {
    socket?.close();
    await new Promise(resolve=>{browser.once('exit',resolve);browser.kill();setTimeout(resolve,2000);});
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
