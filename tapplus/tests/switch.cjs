// Switch the active keyboard inside the real Keyman iOS WebView scripts.
// iOS system app launches and the globe tap itself are outside this harness.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {IDBFactory}=require('fake-indexeddb');
const open=require('./ios-check.cjs');

(async()=>{
  const alternate=process.env.OTHER_KMP||join(__dirname,'../../daeng-tap/daeng_tap.kmp');
  const k=await open(undefined,'iPhone','file:///local/',
      w=>Object.defineProperty(w,'indexedDB',{value:new IDBFactory()}),alternate);
  try{
    const other={KI:'Keyboard_daeng_tap',KN:'แดง • 100–1000',KLC:'th',KL:'Thai',
                 KF:'file:///local/daeng_tap.js',KP:'daeng_tap'};
    k.w.KeymanWeb.registerStub(other);
    async function switchTo(stub){
      await k.km.setActiveKeyboard(stub.KI,stub.KLC);
      k.km.refreshOskLayout();
      k.w.doResetContext();
      await k.pause(100);
      assert.equal(k.w.KeymanWeb.activeKeyboard.id,stub.KI);
    }
    // On a cold start IndexedDB may still be loading when the OSK first appears.
    const addLabel=()=>k.doc.getElementById('default-T_ADD').querySelector('.kmw-key-text').textContent;
    const deadline=Date.now()+3000;
    while(addLabel()!=='＋ เพิ่มคำ' && Date.now()<deadline)await k.pause(20);
    assert.equal(addLabel(),'＋ เพิ่มคำ');
    for(const key of ['T_ADD','ข','า','ว','T_ACCEPT','T_CUSTOM','5','0','T_FINISH','K_ENTER'])await k.tap(key);
    await k.pause(100);
    assert.equal(k.value,'');
    for(let round=0;round<2;round++){
      await switchTo(other);
      await switchTo(k.stub);
      k.context('');
      assert.equal(k.layer,'default');
      assert.equal(k.doc.getElementById('default-T_WORD1').querySelector('.kmw-key-text').textContent,'ขาว');
      await k.tap('T_WORD1');
      await k.tap('T_AMT0');
      assert.equal(k.value,'ขาว 50');
    }
    console.log('PASS 2 switches to Daeng Tap and back, custom word and number preserved');
  }finally{await k.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
