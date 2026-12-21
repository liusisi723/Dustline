// Run with PLAYWRIGHT_PATH, EDGE_PATH and TEST_URL for a local Chromium smoke test.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
(async()=>{
  const browser=process.env.CHROMIUM_ENDPOINT
    ? await chromium.connectOverCDP(process.env.CHROMIUM_ENDPOINT)
    : await chromium.launch({executablePath:process.env.EDGE_PATH||undefined, headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try {
    const url=process.env.TEST_URL||'http://127.0.0.1:49318/';
    const failures=[];
    const monitor=page=>{page.on('pageerror',e=>failures.push(e.message));page.on('console',m=>{if(m.type()==='error')failures.push(m.text())});};
    const desktop=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:2});monitor(desktop);
    await desktop.goto(url);await desktop.locator('#play').click();await desktop.locator('#hud').waitFor();
    const resolution=()=>desktop.locator('#viewport canvas').evaluate(canvas=>canvas.width*canvas.height);
    const initialPixels=await resolution();
    await desktop.waitForFunction(()=>document.querySelector('#compass').textContent==='N 000°');
    await desktop.keyboard.down('Space');await desktop.waitForFunction(()=>document.querySelector('#remaining').textContent==='9');await desktop.keyboard.up('Space');
    const radar=()=>document.querySelector('#minimap').toDataURL();
    const first=await desktop.evaluate(radar);
    await desktop.keyboard.down('KeyW');await desktop.waitForTimeout(680);await desktop.keyboard.up('KeyW');
    assert.notEqual(await desktop.evaluate(radar),first);
    await desktop.keyboard.press('KeyR');await desktop.waitForFunction(()=>document.querySelector('#magazine').classList.contains('is-loading'));
    await desktop.waitForFunction(()=>document.querySelector('#ammo').textContent==='24');
    await desktop.keyboard.press('Escape');await desktop.locator('#overlay').waitFor();
    assert.match(await desktop.locator('#panel-title').innerText(),/暂停/);
    assert.equal(await desktop.locator('#report-kills').innerText(),'1 / 10');
    const time=await desktop.locator('#report-time').innerText();
    await desktop.waitForTimeout(1100);
    assert.equal(await desktop.locator('#report-time').innerText(),time);
    await desktop.locator('#quality').selectOption('smooth');
    await desktop.locator('#play').click();await desktop.locator('#hud').waitFor();
    assert.equal(await desktop.locator('#remaining').innerText(),'9');
    assert.ok(await resolution()<initialPixels);
    if(process.env.SHOT)await desktop.screenshot({path:process.env.SHOT});
    await desktop.close();
    const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});monitor(phone);
    await phone.goto(url);await phone.locator('#play').tap();await phone.locator('#touch').waitFor();
    const cdp=await phone.context().newCDPSession(phone);
    const point=async id=>{const b=await phone.locator(id).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}};
    const touch=async(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const f=await point('#fire');await touch('touchStart',[{...f,id:8}]);
    await phone.waitForFunction(()=>document.querySelector('#remaining').textContent==='9');await touch('touchEnd',[]);
    const m=await point('#move-pad'),l=await point('#look-pad');const prior=await phone.evaluate(radar);
    await touch('touchStart',[{x:m.x,y:m.y-28,id:1},{...l,id:2}]);
    await touch('touchMove',[{x:m.x,y:m.y-35,id:1},{x:l.x+44,y:l.y,id:2}]);
    await phone.waitForFunction(()=>document.querySelector('#compass').textContent!=='N 000°');assert.notEqual(await phone.evaluate(radar),prior);
    await touch('touchEnd',[]);await phone.locator('#reload').tap();await phone.waitForFunction(()=>document.querySelector('#ammo').textContent==='24');
    await phone.locator('#pause').tap();await phone.locator('#overlay').waitFor();
    assert.deepEqual(failures,[]);
    console.log('Desktop and emulated touch passed: launch, targeting, firing, movement, reload, pause.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
