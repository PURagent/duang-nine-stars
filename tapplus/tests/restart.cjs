// Each step is a separate Node process. The only shared state is a temporary
// file-backed Web Storage database. This test cannot establish an iOS policy.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const phase=process.argv[2];

if(!phase){
  const dir=mkdtempSync(join(tmpdir(),'tapplus-'));
  try{
    for(const step of ['create','edit','reopen']){
      execFileSync(process.execPath,[
        '--experimental-webstorage','--localstorage-file='+join(dir,'local.db'),
        __filename,step
      ],{stdio:'inherit'});
    }
    console.log('PASS file-backed settings across 3 independent processes, including an unfinished draft');
  }finally{rmSync(dir,{recursive:true,force:true});}
}else{
  const open=require('./ios-check.cjs');
  (async()=>{
    const pack=phase==='create'?process.env.PREVIOUS_KMP:undefined;
    const k=await open(pack,'iPhone','file:///local/',w=>
      Object.defineProperty(w,'localStorage',{value:globalThis.localStorage}));
    const label=i=>k.doc.getElementById(k.layer+'-T_'+i).querySelector('.kmw-key-text').textContent;
    async function press(...ids) {
      for(const id of ids)await k.tap(id.length===1||id.startsWith('K_')?id:'T_'+id);
    }
    try{
      assert.equal(k.meta.id,'tap_plus');
      if(!pack)assert.equal(k.meta.version,'2.4');
      k.context('เดิม ');
      if(phase==='create'){
        await press('ADD','ข','า','ว','K_ENTER','LABEL','ข','K_ENTER',
                    'CUSTOM','2','5','ADDNUM','5','0');
        if(k.layer==='pad')await press('FINISH'); // 2.0–2.2 returned to settings before saving.
        await press('K_ENTER');
        assert.equal(k.value,'เดิม ');
        assert.equal(label('WORD1'),pack?'ข':'ข · ขาว');
      }else if(phase==='edit'){
        assert.equal(label('WORD1'),'ข · ขาว');
        await press('WORD1','AMT1');
        assert.equal(k.value,'เดิม ขาว 50');
        await press('EDIT','WORD1','GAP','K_ENTER');
        assert.equal(label('EDIT'),'บันทึกแล้ว');
        // Simulate the host disappearing during another, unconfirmed edit.
        const deadline=Date.now()+5000;
        while(label('EDIT')==='บันทึกแล้ว' && Date.now()<deadline)await k.pause(25);
        assert.equal(label('EDIT'),'แก้คำ/เลข');
        await press('EDIT','WORD1','WORD','ก');
        assert.equal(k.layer,'thai');
        assert.equal(k.value,'เดิม ขาว 50');
      }else{
        assert.equal(label('WORD1'),'ข · ขาว');
        await press('WORD1');
        assert.equal(label('AMT0'),'25');
        assert.equal(label('AMT1'),'50');
        await press('AMT0');
        assert.equal(k.value,'เดิม ขาว25');
        assert.equal(k.layer,'default');
      }
      assert(!globalThis.localStorage.getItem('org.keyman.tap_plus.v2.slots').includes('เดิม'));
    }finally{await k.close();}
  })().catch(e=>{console.error(e);process.exitCode=1;});
}
