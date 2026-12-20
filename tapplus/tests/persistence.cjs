// Run with the SDK from ios-check.cjs and fake-indexeddb@6.2.9.
// Every session creates a fresh WebView. Only the chosen storage adapters survive.
const assert = require('node:assert/strict');
const {IDBFactory} = require('fake-indexeddb');
const open = require('./ios-check.cjs');

const legacy = Array(24).fill(null);
legacy[0] = {word:'กาแฟ',label:'ก',mode:'plain',nums:[],gap:true};
const local = new Map([['org.keyman.tap_plus.v2.slots', JSON.stringify(legacy)]]);
const idb = new IDBFactory();
const existing = 'ข้อความส่วนตัว ';

async function session(map, db, test) {
  const k = await open(undefined,'iPhone','file:///local/',w=>{
    // Without this override, jsdom's file: origin throws on localStorage access.
    if (map) Object.defineProperty(w,'localStorage',{value:{
      getItem:key=>map.get(key) ?? null,
      setItem:(key,value)=>map.set(key,String(value)),
      removeItem:key=>map.delete(key)
    }});
    if (db) Object.defineProperty(w,'indexedDB',{value:db});
  });
  try {
    const label = id=>k.doc.getElementById(k.layer+'-T_'+id)?.querySelector('.kmw-key-text')?.textContent;
    async function expect(id, text) {
      const deadline = Date.now()+2000;
      while (label(id)!==text && Date.now()<deadline) await k.pause(20);
      assert.equal(label(id),text,k.layer+' '+id);
    }
    async function tap(...ids) {
      for (const id of ids) await k.tap(id.length===1 || id.startsWith('K_') ? id : 'T_'+id);
    }
    k.context(existing);
    const before = k.events.length;
    function untouched() {
      assert.equal(k.value,existing);
      assert.equal(k.events.slice(before).filter(e=>e.startsWith('#insertText-')).length,0);
    }
    await test({k,tap,expect,untouched});
    // Give outstanding transactions a chance to commit before discarding this realm.
    await k.pause(80);
    if (map) for (const item of map.values()) assert(!item.includes(existing.trim()));
  } finally {await k.close();}
}

// Storage was unavailable at first open. A later write must preserve unknown slots.
async function interruptedRestore() {
  const db = new IDBFactory();
  await session(null,db,async ({tap,expect,untouched})=>{
    await expect('WORD1','＋');
    await tap('WORD1','ข','า','ว','CUSTOM','2','5','K_ENTER');
    await expect('WORD1','ขาว');
    untouched();
  });
  let blocked = true;
  const recovering = {open(...args) {
    if (blocked) throw new Error('Temporary IndexedDB failure');
    return db.open(...args);
  }};
  await session(null,recovering,async ({tap,expect,untouched})=>{
    await expect('WORD1','＋');
    await tap('WORD2','ช','า','K_ENTER','PLAIN');
    blocked = false;
    await tap('K_ENTER');
    await expect('WORD2','ชา');
    untouched();
  });
  await session(null,db,async ({k,tap,expect})=>{
    await expect('WORD2','ชา');
    await expect('WORD1','ขาว');
    await tap('WORD1','AMT0','K_SPACE','WORD2');
    assert.equal(k.value,existing+'ขาว 25 ชา');
  });
}

// A second WebView changes another button while the first has an open draft.
async function independentEdits() {
  const map = new Map();
  await session(map,null,async first=>{
    await first.tap('WORD1','ช','า','K_ENTER','PLAIN');
    await session(map,null,async second=>{
      await second.tap('WORD2','ข','า','ว','K_ENTER','PLAIN','K_ENTER');
      await second.expect('WORD2','ขาว');
      second.untouched();
    });
    await first.tap('K_ENTER');
    await first.expect('WORD1','ชา');
    first.untouched();
  });
  await session(map,null,async ({k,tap,expect})=>{
    await expect('WORD1','ชา');
    await expect('WORD2','ขาว');
    await tap('WORD1','K_SPACE','WORD2');
    assert.equal(k.value,existing+'ชา ขาว');
  });
}

async function run() {
  await session(local,idb,async ({tap,expect,untouched})=>{
    await expect('WORD0','ก · กาแฟ');
    await tap('ADD','ช','า','K_ENTER','LABEL','ช','K_ENTER',
      'CUSTOM','0','2','5','ADDNUM','5','0','GAP','K_ENTER');
    await expect('WORD1','ช · ชา');
    untouched();
  });
  const stale = new Map(local);
  await session(local,null,async ({k,tap,expect})=>{
    await expect('WORD1','ช · ชา');
    await tap('WORD0','K_SPACE','WORD1');
    await expect('AMT0','025');
    await expect('AMT1','50');
    assert.equal(k.layer,'numbers2');
    await tap('AMT0');
    assert.equal(k.value,existing+'กาแฟ ชา025');
  });
  // A malformed local record must not overwrite the working IndexedDB snapshot.
  for (const key of local.keys()) local.set(key,'{broken');
  await session(local,idb,async ({k,tap,expect})=>{
    await expect('WORD1','ช · ชา');
    await expect('WORD0','ก · กาแฟ');
    await tap('WORD1','AMT1');
    assert.equal(k.value,existing+'ชา50');
  });
  await session(null,idb,async ({tap,expect,untouched})=>{
    await expect('WORD1','ช · ชา');
    await tap('EDIT','WORD1','MOVE','NEXT','WORD4');
    await expect('WORD4','ช · ชา');
    untouched();
  });
  // Reconnecting a stale mirror must not undo a move made with IndexedDB alone.
  await session(stale,idb,async ({tap,expect,untouched})=>{
    await expect('WORD1','＋');
    await tap('NEXT');
    await expect('WORD4','ช · ชา');
    await tap('EDIT','WORD4','DELETE','REMOVE');
    await expect('WORD4','＋');
    untouched();
  });
  for (const [map,db] of [[stale,null],[null,idb]]) {
    await session(map,db,async ({tap,expect,untouched})=>{
      await expect('WORD0','ก · กาแฟ');
      await expect('WORD1','＋');
      await tap('NEXT');
      await expect('WORD4','＋');
      untouched();
    });
  }
  await session(null,null,async ({tap,expect,untouched})=>{
    await tap('ADD','ช','า','K_ENTER','PLAIN','K_ENTER');
    await expect('EDIT','เก็บไม่ได้');
    await expect('WORD1','ชา');
    untouched();
  });
  console.log('PASS migration, both storage backends, corruption, stale data, move, delete, temporary mode, chat isolation');
  await interruptedRestore();
  await independentEdits();
  console.log('PASS interrupted IndexedDB restore and independent edits from concurrent WebViews');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
