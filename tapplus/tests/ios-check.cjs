// iOS SDK 18.0.255 WebView scripts with jsdom; simulates native message handling and OSK taps, not a physical device.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {join,basename} = require('node:path');
const {JSDOM,ResourceLoader,VirtualConsole} = require('jsdom');
const {createHash} = require('node:crypto');
// From tapplus/ with Node 24 and unzip:
//   npm install --no-save --no-package-lock jsdom@27.4.0
//   curl -fL https://downloads.keyman.com/ios/stable/18.0.255/keyman-engine-ios-18.0.255.zip -o sdk.zip
//   node tests/test.cjs
// The test extracts the three WebView resources in memory. KEYMAN_SDK
// can point to an existing copy of the official 18.0.255 SDK ZIP.
const zip = process.env.KEYMAN_SDK || join(__dirname,'../sdk.zip');
const sdkFiles = {
  'keymanweb-webview.js':'c146a8d2c4d45cbd2657169f48e3cec6900c0880fc39ba54318b5d96e3b0fad1',
  'ios-host.js':'11f30e189ddf1d182b8fd54a64763faf9dcb3f0327586d6ebadf02c33b8455c3',
  'keyboard.html':'6f2e9d7730795784f4163388d0aa33da2d8f2de0e471cb47f35241ed0c39c7a5',
};
function read(file) {
  const path='KeymanEngine.xcframework/ios-arm64/KeymanEngine.framework/Keyman.bundle/Contents/Resources/';
  const bytes=execFileSync('unzip',['-p',zip,path+file]);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sdkFiles[file],file);
  return bytes.toString('utf8');
}
const engine = read('keymanweb-webview.js');
const html = read('keyboard.html');
// Omit telemetry and wait for initialization explicitly. Keep insertText and setKeymanContext intact.
const host = read('ios-host.js').replace(/var sentryManager =[\s\S]+?window\.addEventListener\('load', init, false\);/,'').replace("    kmw.init({","    return kmw.init({");

async function open(pack=join(__dirname,'../tap_plus.kmp'),device='iPhone',origin='file:///local/',setup=()=>{},alternate) {
  execFileSync('unzip',['-t',pack]);
  const extract = name=>execFileSync('unzip',['-p',pack,name]);
  const meta = JSON.parse(extract('kmp.json')).keyboards[0];
  const resources = new Map([[meta.id+'.js',extract(meta.id+'.js')]]);
  if (alternate) resources.set('daeng_tap.js',execFileSync('unzip',['-p',alternate,'daeng_tap.js']));
  class LocalOnly extends ResourceLoader {
    fetch(url) {
      const keyboard=resources.get(url.split('?')[0].split('/').pop());
      return keyboard?Promise.resolve(keyboard):null;
    }
  }
  const ua = 'Mozilla/5.0 (' + device + '; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/18.6 Mobile/15E148 Safari/604.1';
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => { throw error });
  const dom = new JSDOM(html,{url:origin,pretendToBeVisual:true,virtualConsole,runScripts:'dangerously',resources:new LocalOnly()});
  const w = dom.window,doc = w.document;
  const pause = (ms=30)=>new Promise(res=>setTimeout(res,ms));
  const close = async ()=>{await pause(120); w.close()};
  try {
    for(const [key,value] of Object.entries({userAgent:ua,platform:device,maxTouchPoints:5}))Object.defineProperty(w.navigator,key,{value});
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
    const events = [];
    let output='', start=0,end=0;
    w.webkit={messageHandlers:{keyman:{postMessage(message){
      events.push(message);
      const match = /^#insertText-\d+\+dn=(\d+)\+s=(.*?)\+dr=(\d+)/.exec(message);
      if(match){
        const left=Array.from(output).slice(0,Math.max(0,start-Number(match[1])));
        const right=Array.from(output).slice(end+Number(match[3]));
        const text=match[2] ? String.fromCharCode(...match[2].split(',').map(Number)):'';
        output = left.join('')+text+right.join('');
        start=end=left.length+Array.from(text).length;
      }
    }}}};
    setup(w);
    w.eval(engine);
    w.eval(host);
    w.oskHeight=275;
    w.oskWidth=device==='iPhone'?390:768;
    const km = w.keyman;
    await w.init();
    const stub={KI:'Keyboard_'+meta.id,KN:meta.name,KLC:meta.languages[0].id,KL:meta.languages[0].name,KF:origin+meta.id+'.js',KP:basename(pack,'.kmp')};
    w.KeymanWeb.registerStub(stub);
    await km.setActiveKeyboard(stub.KI,stub.KLC);
    km.refreshOskLayout();
    w.doResetContext();
    await pause();
    assert.equal(km.core.contextDevice.OS,'ios');
    assert.equal(km.core.contextDevice.formFactor,device==='iPhone'?'phone':'tablet');
    const keys=()=>km.osk.keyboardView.currentLayer.spec.row.flatMap(r=>r.key);
    const tap=(id,neighborId,point)=>{
      const view=km.osk.keyboardView;
      const key=keys().find(k=>id===k||id===k.id||id===k.text);
      assert(key,'Key '+id+' absent on '+view.layerId+' '+keys().map(k=>k.id).join(','));
      const event=view.keyEventFromSpec(key);
      if(point)event.source=point;
      if(neighborId){
        const neighbor=keys().find(k=>neighborId===k.id||neighborId===k.text);
        assert(neighbor,'Missing adjacent key '+neighborId);
        event.keyDistribution=[{keySpec:key,p:0.9},{keySpec:neighbor,p:0.1}];
      }
      view.raiseKeyEvent(event);
      return pause(5);
    };
    function context(text=output,sync=false,pos=Array.from(text).length,len=0){
      output=text; start=pos; end=pos+len;
      w.setKeymanContext(text,sync,pos,len);
    }
    return {w,doc,km,meta,stub,events,get view(){return km.osk.keyboardView},keys,tap,context,close,pause,get value(){return output},get layer(){return km.osk.keyboardView.layerId}};
  } catch(err){await close();throw err;}
}
module.exports = open;
