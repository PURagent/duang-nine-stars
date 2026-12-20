// Run from tapplus/ following the SDK setup in ios-check.cjs.
const assert = require('node:assert/strict');
const open = require('./ios-check.cjs');

function controls(k) {
  const label = id => k.doc.getElementById(k.layer+'-T_'+id).querySelector('.kmw-key-text').textContent;
  async function press(...keys) {
    for (const id of keys) await k.tap(id.startsWith('K_') || id.length===1 ? id : 'T_'+id);
  }
  function check(layer, text) {
    assert.equal(k.layer,layer,'Active layer');
    assert.equal(k.value,text,'Text received via iOS insertText');
  }
  return {press,check,label};
}

async function exercise(device) {
  const k = await open(undefined,device);
  const {press,check,label}=controls(k);
  try {
    assert.equal(k.meta.id,'tap_plus');
    assert.equal(label('WORD0'),'ด · แดง');
    for (let i=0; i<10; ++i) {
      const prefix = 'ตัวอย่าง '+i+' ';
      k.context(prefix);
      await press('WORD0');
      check('numbers10',prefix+'แดง');
      k.context(k.value,true);
      assert.equal(label('AMT'+i), String((i+1)*100));
      await press('AMT'+i);
      k.context(k.value,true);
      check('default',prefix+'แดง '+(i+1)*100);
    }

    k.context('');
    await press('WORD0','ONLY');
    check('default','แดง');
    await press('K_SPACE','WORD0','MANUAL','2','4','K_BKSP','5','0','FINISH');
    check('default','แดง แดง 250');
    await press('K_SPACE','NUM','7','8','K_ENTER');
    check('default','แดง แดง 250 78');

    // A draft must stay inside the keyboard, including backspace and return.
    k.context('ข้อความเดิม');
    const before=k.events.length;
    await press('ADD','ข','า','K_BKSP','า','ว','K_ENTER','DETAIL');
    check('settings','ข้อความเดิม');
    assert.equal(label('WORD'),'ขาว');
    await press('LABEL','ข','CUSTOM','2','5','ADDNUM','5','0','GAP','K_ENTER');
    check('default','ข้อความเดิม');
    assert.equal(k.events.length,before);
    assert.equal(label('WORD1'),'ข · ขาว');
    assert.equal(label('EDIT'),'เก็บไม่ได้'); // file origin, unavailable localStorage
    await press('WORD1');
    check('numbers2','ข้อความเดิมขาว');
    assert.deepEqual([label('AMT0'),label('AMT1')],['25','50']);
    assert.equal(k.keys().filter(key=>key.id.startsWith('T_AMT')).length,2);
    await press('MANUAL','BACK');
    check('numbers2','ข้อความเดิมขาว');
    await press('AMT1');
    check('default','ข้อความเดิมขาว50');

    k.context('');
    await press('EDIT','WORD1','WORD','K_BKSP','ย','K_ENTER','PLAIN','K_ENTER','WORD1');
    check('default','ขาย');
    await press('EDIT','WORD1','DELETE');
    assert.equal(label('QUESTION'),'ลบปุ่ม “ขาย” ไหม');
    await press('K_ENTER','K_BKSP','WORD1');
    check('default','ขายขาย');
    await press('EDIT','WORD1','DELETE','REMOVE');
    check('default','ขายขาย');
    assert.equal(label('WORD1'),'＋');
    await press('NEXT','WORD0','ด','K_ENTER','PLAIN','K_ENTER','PREV');
    assert.equal(label('WORD0'),'ด · แดง');
    await press('NEXT','WORD0');
    check('default','ขายขายด');
    await press('EDIT','WORD0','MOVE','PREV','K_BKSP');
    check('settings','ขายขายด');
    await press('MOVE','PREV','WORD0');
    check('default','ขายขายด');
    await press('WORD0','NEXT','WORD0','AMT9');
    check('default','ขายขายดดแดง 1000');
    await press('EDIT','WORD0','MOVE','NEXT','WORD5');
    assert.equal(label('WORD5'),'ด · แดง');
    await press('WORD5','AMT0');
    check('default','ขายขายดดแดง 1000แดง 100');
    await press('PREV');
    assert.equal(label('WORD0'),'＋');
    k.context('ทดสอบ ');
    await press('WORD1','SHIFT','ฉ','K_BKSP','LANG','SHIFT','A','b','BLANK','SYM','1','K_ENTER');
    assert.equal(label('WORD'),'Ab 1');
    await press('PLAIN','K_ENTER','WORD1');
    check('default','ทดสอบ Ab 1');
    await press('EDIT','WORD1','CUSTOM','7','ADDNUM','7','K_ENTER');
    assert.equal(label('BUFFER'),'เลขซ้ำ กดลบเลขนี้');
    await press('K_BKSP','UNDO','6','K_ENTER','K_SPACE','WORD1','AMT0');
    check('default','ทดสอบ Ab 1 Ab 1 6');
    console.log('PASS',device,'amounts, manual input, Thai shortcuts, custom numbers, edit, delete, move and swap');
  } finally { await k.close(); }
}

// Real touch events include candidate keys. Run the SDK's candidate processing
// without loading a language model or requesting suggestions from a worker.
async function predictiveTouches() {
  const k=await open(undefined,'iPhone','https://keyboard.test/');
  const {label,check}=controls(k);
  try {
    k.context('เดิม ');
    const processor=k.km.core.languageProcessor;
    Object.defineProperty(processor,'isActive',{value:true});
    processor.mayCorrect=true;
    processor.predict=()=>null;
    const tap=k.tap;
    await tap('T_ADD','T_WORD2');
    check('thai','เดิม ');
    await tap('ข','จ');
    assert.equal(label('FIELD'),'ข');
    await tap('า','ส');
    await tap('ว','ง');
    assert.equal(label('FIELD'),'ขาว');
    await tap('K_ENTER','ข');
    assert.equal(label('WORD'),'ขาว');
    await tap('T_LABEL','T_PLAIN');
    await tap('ข','จ');
    await tap('K_ENTER','ข');
    await tap('T_CUSTOM','T_STEP');
    await tap('2','7');
    await tap('5','0');
    assert.equal(label('BUFFER'),'25');
    await tap('T_ADDNUM','8');
    await tap('5','0');
    await tap('0','5');
    await tap('K_ENTER','T_DETAIL');
    await tap('T_EDIT','T_ADD');
    check('default','เดิม ');
    assert.equal(label('EDIT'),'บันทึกแล้ว');
    assert.equal(label('WORD1'),'ข · ขาว');
    assert.equal(label('WORD2'),'＋');
    await tap('T_WORD1','T_WORD4');
    assert.deepEqual([label('AMT0'),label('AMT1')],['25','50']);
    await tap('T_AMT1','T_AMT0');
    check('default','เดิม ขาว 50');
    console.log('PASS predictive touches, one shortcut and one number per tap');
  } finally {await k.close();}
}

async function easyTouch() {
  const k=await open(undefined,'iPhone','https://keyboard.test/');
  const {press,check,label}=controls(k);
  const touch=(id,clientX,clientY)=>k.tap('T_'+id,null,{clientX,clientY});
  try {
    await touch('WORD0',65,120);
    await touch('AMT0',82,132);
    check('numbers10','แดง');
    await touch('AMT4',346,120);
    await touch('WORD2',335,125);
    check('default','แดง 500');

    const values=['55','100','3','4','5','6','7','8','9','123456789'];
    for(let n=1;n<=values.length;n++){
      k.context('');
      await press('EDIT','WORD0','CUSTOM');
      if(n===2){
        await press('5','5','K_ENTER');
        assert.equal(label('BUFFER'),'เลขซ้ำ กดลบเลขนี้');
        await touch('UNDO',236,233);
        await touch('UNDO',238,232);
        assert.equal(label('BUFFER'),'55, …');
      }
      await press(...values[n-1],'K_ENTER','WORD0');
      check('numbers'+n,'แดง');
      const amounts=k.keys().filter(key=>key.id.startsWith('T_AMT'));
      assert.equal(amounts.length,n);
      assert.deepEqual(Array.from(amounts,(_,i)=>label('AMT'+i)),values.slice(0,n));
      await press('AMT'+(n-1));
      check('default','แดง '+values[n-1]);
    }
    await press('EDIT','WORD0','CUSTOM','4');
    assert.equal(label('BUFFER'),'เต็ม กดลบล่าสุด');
    await press('UNDO','4','2','K_ENTER','WORD0','AMT9');
    check('default','แดง 123456789แดง 42');
    console.log('PASS double taps, duplicate recovery, 1–10 number layouts and repeated digits');
  } finally {await k.close();}
}

// A mock store checks save and reload logic independently of WKWebView's storage policy.
async function persistence() {
  const saved = new Map();
  const reopen=()=>open(undefined,'iPhone','file:///local/',w=>
    Object.defineProperty(w,'localStorage',{value:{
      getItem:key=>saved.get(key) ?? null, setItem:(key,value)=>saved.set(key,String(value))
    }}));
  let k=await reopen();
  try {
    const {press,check,label}=controls(k);
    await press('ADD','CUSTOM');
    assert.equal(label('FIELD'),'ใส่คำก่อน');
    await press('ช','า','CUSTOM','K_ENTER');
    check('custom','');
    assert.equal(label('BUFFER'),'ใส่ตัวเลขก่อน');
    await press('2','5','ADDNUM','5','0','BACK');
    check('settings','');
    assert.equal(label('CUSTOM'),'✓ แก้เลข (2)');
    await press('CUSTOM');
    assert.match(label('BUFFER'),/25, 50/);
    await press('BACK','K_BKSP');
    assert.equal(saved.size,0);
    await press('EDIT','WORD0','CUSTOM','2','5','ADDNUM','5','0','ADDNUM','K_ENTER');
    check('default','');
    await press('ADD','ช','า','CUSTOM','9','9','K_ENTER');
    check('default','');
    assert.equal(saved.size,1);
  } finally {await k.close();}
  k=await reopen();
  try {
    const {press,check,label}=controls(k);
    assert.equal(label('WORD1'),'ชา');
    await press('WORD0');
    assert.deepEqual([label('AMT0'),label('AMT1')],['25','50']);
    await press('AMT0');
    check('default','แดง 25');
    k.context('');
    await press('WORD1','AMT0');
    check('default','ชา 99');
    console.log('PASS reload with mock storage');
  } finally {await k.close();}
}

(async()=>{
  await easyTouch();
  await predictiveTouches();
  for (const device of ['iPhone','iPad']) await exercise(device);
  await persistence();
})().catch(error=>{console.error(error);process.exitCode=1});
