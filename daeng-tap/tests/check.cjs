// Run the compiled keyboard from the actual KMP in KeymanWeb. No Safari or iOS UI.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const pack = 'daeng_tap.kmp';
const extract = name => execFileSync('unzip', ['-p', pack, name]);
execFileSync('unzip', ['-t', pack]);
const manifest = JSON.parse(extract('kmp.json'));
assert.deepEqual(manifest.keyboards.map(k => k.id), ['daeng_tap']);
assert.deepEqual(manifest.keyboards[0].languages, [{name:'Thai', id:'th'}]);
assert.equal(manifest.keyboards[0].version, '1.0');
assert(!manifest.lexicalModels);
for (const f of manifest.files) {
  assert.equal(typeof f.description, 'string');
  assert(extract(f.name).length > 0, f.name);
}
const keyboard = extract('daeng_tap.js');
const engine = readFileSync('build/keymanweb.js');
assert.equal(createHash('sha256').update(engine).digest('hex'),
  'ea7c460fc90c6dd75401738c3665664723daaad46fc6567dfcf6974a2ed73ea8');
class LocalOnly extends ResourceLoader {
  fetch(url) {
    if (url === 'https://localhost/daeng_tap.js') return Promise.resolve(keyboard);
    return null;
  }
}

async function check(device) {
  const ua = 'Mozilla/5.0 (' + device + '; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/18.6 Mobile/15E148 Safari/604.1';
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => {throw error;});
  const dom = new JSDOM('<!doctype html><html><head><script src="https://s.keyman.com/kmw/engine/18.0.255/keymanweb.js"></script></head><body><textarea id="box"></textarea></body></html>', {
    url: 'https://localhost/', pretendToBeVisual: true, virtualConsole,
    runScripts: 'dangerously', resources: new LocalOnly()
  });
  const w = dom.window, doc = w.document;
  try {
    for (const [key,value] of Object.entries({userAgent:ua, platform:device, maxTouchPoints:5})) {
      Object.defineProperty(w.navigator, key, {value});
    }
    // jsdom provides no font rasterizer, layout, gesture events or OS keyboard.
    w.ongesturestart = null;
    w.scrollTo = () => {};
    w.TextDecoder = TextDecoder;
    w.TextEncoder = TextEncoder;
    w.FontFace = class {load(){return Promise.resolve(this)}};
    doc.fonts = {add(){},check(){return true},ready:Promise.resolve(),delete(){},load(){return Promise.resolve([])}};
    w.HTMLCanvasElement.prototype.getContext = () => ({measureText:() => ({
      width:10, actualBoundingBoxAscent:9, actualBoundingBoxDescent:1
    })});
    w.ResizeObserver = class {observe(){} unobserve(){} disconnect(){}};
    w.eval(engine.toString());
    const km = w.keyman;
    await km.init({attachType:'manual',ui:'none',root:'https://localhost/',
      fonts:'https://localhost/',keyboards:'https://localhost/'});
    const meta = manifest.keyboards[0];
    await km.addKeyboards({...meta,filename:'daeng_tap.js'});
    const box = doc.getElementById('box');
    km.attachToControl(box);
    box.focus();
    await km.setActiveKeyboard('Keyboard_daeng_tap','th');
    assert.equal(km.core.contextDevice.OS, 'ios');
    assert.equal(km.core.contextDevice.formFactor, device === 'iPhone' ? 'phone' : 'tablet');
    const view = km.osk.keyboardView;
    const keys = () => view.currentLayer.spec.row.flatMap(r => r.key);
    function tap(key) {
      assert(key && keys().includes(key), 'key absent on active layer');
      view.raiseKeyEvent(view.keyEventFromSpec(key));
    }
    const choices = Array.from({length:10}, (_,i) => String((i+1)*100));
    let expected = '';
    for (const n of [...choices, ...choices.slice().reverse()]) {
      assert.equal(view.layerId, 'default');
      if (expected) {
        tap(keys().find(k => k.id === 'K_SPACE'));
        expected += ' ';
      }
      tap(keys().find(k => k.text === 'ด'));
      expected += 'แดง';
      assert.equal(box.value, expected);
      assert.equal(view.layerId, 'numbers');
      assert.deepEqual(Array.from(keys().filter(k => /^\d+$/.test(k.text)), k=>k.text), choices);
      tap(keys().find(k => k.text === n));
      expected += ' ' + n;
      assert.equal(box.value, expected);
      assert.equal(view.layerId, 'default');
    }
    tap(keys().find(k => k.text === 'ด'));
    tap(keys().find(k => k.id === 'T_HOME'));
    assert.equal(view.layerId, 'default');
    assert.equal(box.value, expected+'แดง');
    tap(keys().find(k => k.id === 'K_BKSP'));
    assert.equal(box.value, expected+'แด');
    console.log('PASS KeymanWeb '+device+' profile, 20 consecutive pairs, space, home and delete');
  } finally { await new Promise(resolve => setTimeout(resolve, 100)); w.close(); }
}

(async () => {await check('iPhone'); await check('iPad')})().catch(e => {
  console.error(e); process.exitCode = 1;
});
