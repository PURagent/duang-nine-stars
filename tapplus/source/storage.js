// Only user-confirmed button settings go to storage. No document or input text.
// A single localStorage value and a single IndexedDB record prevent partial layouts.
// Keep each serialized snapshot immutable even if a second edit follows immediately.
function openLayoutStore(state, validate, redraw) {
  var key='org.keyman.tap_plus.v2.slots', dbName='org.keyman.tap_plus';
  var current=null, restoring=false, serial=0, lastRead=0;
  function decode(raw) {
    try {
      if(typeof raw!=='string'||raw.length>65536)return null;
      var obj=JSON.parse(raw);
      // Version 2.0 stored a bare array with 24 slots and no revision.
      if(Array.isArray(obj))obj={format:1,revisions:Array(24).fill(1),slots:obj};
      if(!obj||obj.format!==1||!Array.isArray(obj.revisions)||obj.revisions.length!==24||
         obj.revisions.some(function(r){return !Number.isSafeInteger(r)||r<0||r>9000000000000000;})||
         !Array.isArray(obj.slots)||obj.slots.length!==24)return null;
      var items=obj.slots.map(function(x) {
        if(x===null)return null;
        var item=validate(x);
        if(!item||typeof x.gap!=='boolean')throw new Error('Invalid shortcut');
        return item;
      });
      return {format:1,revisions:obj.revisions,slots:items};
    } catch(err){return null;}
  }
  // A keyboard can be suspended while a second instance edits a different
  // button. Retain each slot's own revision, including null (a deletion).
  // A slot with revision zero is only the factory default.
  function merge(a,b){
    if(!a||!b)return a||b;
    var out={format:1,revisions:a.revisions.slice(),slots:a.slots.slice()};
    for(var i=0;i<24;i++){
      var left=a.revisions[i],right=b.revisions[i];
      // A stable tie break keeps both copies consistent for simultaneous writes.
      if(right>left||(right===left &&
        (b.slots[i]===null||(a.slots[i]!==null&&JSON.stringify(b.slots[i])>JSON.stringify(a.slots[i]))))){
        out.revisions[i]=right;out.slots[i]=b.slots[i];
      }
    }
    return out;
  }
  function readLocal(){
    try {return decode(window.localStorage.getItem(key));}
    catch(err){return null;}
  }
  function writeLocal(raw){
    try {
      var memory=window.localStorage;
      if(memory.getItem(key)!==raw)memory.setItem(key,raw);
      return memory.getItem(key)===raw;
    } catch(err){return false;}
  }
  // The read, revision check and optional write run in the same transaction.
  // A stale WebView must never replace a later record during a delayed restore.
  function reconcile(candidate,done) {
    var db,request,tx,ended=false,timer,chosen=candidate;
    function finish(ok) {
      if(ended)return;
      ended=true;
      clearTimeout(timer);
      if(db)db.close();
      done(ok,ok?chosen:candidate);
    }
    function fail(){
      try{if(tx)tx.abort();}catch(err){}
      finish(false);
    }
    try {
      if(!window.indexedDB){finish(false);return;}
      request=window.indexedDB.open(dbName,1);
      timer=setTimeout(fail,2500);
      request.onblocked=request.onerror=fail;
      request.onupgradeneeded=function(){
        if(ended){request.transaction.abort();return;}
        request.result.createObjectStore('layout');
      };
      request.onsuccess=function(){
        db=request.result;
        if(ended){db.close();return;}
        try {
          db.onversionchange=function(){db.close();};
          tx=db.transaction('layout','readwrite');
          tx.oncomplete=function(){finish(true);};
          tx.onabort=function(){finish(false);};
          var store=tx.objectStore('layout'), query=store.get('saved');
          query.onsuccess=function(){
            if(ended)return;
            try {
              var stored=decode(query.result);
              chosen=merge(candidate,stored);
              if(!chosen)return;
              var raw=JSON.stringify(chosen);
              if(query.result===raw)return;
              store.put(raw,'saved');
              var check=store.get('saved');
              check.onsuccess=function(){if(check.result!==raw)fail();};
            }catch(err){fail();}
          };
        }catch(err){fail();}
      };
    }catch(err){fail();}
  }
  function adopt(record){
    current=record;
    // Separate the mutable working array from the immutable stored record.
    state.slots=record.slots.slice();
  }
  function status(text){
    clearTimeout(state.statusTimer);
    state.storageMessage=text;
    if(text!=='กำลังเก็บ')state.statusTimer=setTimeout(function(){
      state.storageMessage='';redraw();
    },text==='รอบนี้'?3000:1700);
    redraw();
  }
  function restore(first) {
    if(restoring||state.saving||state.draft||state.active||state.edit||state.screen!=='default')return;
    var local=readLocal();
    if(local)adopt(merge(current,local));
    if(!first&&Date.now()-lastRead<500)return;
    lastRead=Date.now();
    restoring=true;
    var ticket=++serial;
    state.loading=first;
    reconcile(current,function(ok,best){
      restoring=false;
      if(ticket!==serial)return;
      state.loading=false;
      // Never replace an active draft, or change the amounts mid-selection.
      if(!state.draft&&!state.active&&!state.edit&&state.screen==='default'){
        best=merge(best,readLocal());
        if(best){
          adopt(best);
          state.persist=writeLocal(JSON.stringify(best))||ok;
        }else if(ok)state.persist=true;
      }
      redraw();
    });
  }
  function save(indices){
    var ticket=++serial;
    var base=merge(current,readLocal());
    var change={format:1,revisions:base?base.revisions.slice():Array(24).fill(0),
                slots:base?base.slots.slice():state.slots.slice()};
    var rev=Math.max(Date.now(),Math.max.apply(null,change.revisions)+1);
    indices.forEach(function(i){
      change.revisions[i]=rev;
      change.slots[i]=state.slots[i];
    });
    adopt(change);
    var localOK=writeLocal(JSON.stringify(change));
    state.persist=localOK;
    state.saving=true;
    status(localOK?'บันทึกแล้ว':'กำลังเก็บ');
    reconcile(change,function(ok,best){
      if(ticket!==serial)return;
      state.saving=false;
      best=merge(best,readLocal());
      var conflict=indices.some(function(i){
        return JSON.stringify(best.slots[i])!==JSON.stringify(change.slots[i]);
      });
      adopt(best);
      state.persist=writeLocal(JSON.stringify(best))||ok||localOK;
      status(conflict?'มีค่าที่ใหม่กว่า':state.persist?'บันทึกแล้ว':'รอบนี้');
    });
  }
  return {save:save,restore:restore};
}
