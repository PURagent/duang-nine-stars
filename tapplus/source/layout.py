"""Generate the Thai shortcut pad, the word editor and the keypad."""
from pathlib import Path
import json, shutil
here = Path(__file__).resolve().parent
out = here.parent / 'build'
out.mkdir(exist_ok=True)
layers, codes = [], []
def button(id,text,w=100,style=0,size=None):
    obj={'id':id,'text':text,'width':str(w),'sp':str(style)}
    if size: obj['fontsize']=str(size)+'em'
    if id.startswith('T_') and id not in codes: codes.append(id)
    return obj
def tap(id,label,w=100,style=0,size=None):
    return button('T_'+id,label,w,style,size)
def layer(id,*rows):
    layers.append(dict(id=id,row=[dict(id=i+1,key=r) for i,r in enumerate(rows)]))
def chars(s):
    return [tap('C'+format(ord(c),'X'), c) for c in s]
globe=button('K_LOPT','*Menu*',125,1)
erase=button('K_BKSP','*BkSp*',135,1)
enter=button('K_ENTER','*Enter*',140,1)
space=button('K_SPACE','เว้นวรรค',380,0,0.78)
done=button('K_ENTER','ตกลง',170,1,0.8)
back=tap('BACK','กลับ',195,1,0.85)
def slots(first):
    return [tap('WORD'+str(j),'ด' if j==0 else '＋',330,0,1.02) for j in range(first,first+3)]
layer('default',
      [tap('PREV','‹',120,1,1.25),tap('PAGE','1 / 4',145,1,0.76),tap('NEXT','›',120,1,1.25),
       tap('EDIT','แก้คำ/เลข',245,1,.85),tap('ADD','＋ เพิ่มคำ',350,1,.9)],
      slots(0),slots(3),
      [globe,tap('NUM','123',195,1),space,erase,enter])
layer('place',
      [tap('PREV','‹',120,1,1.25),tap('PAGE','1 / 4',145,1,0.76),tap('NEXT','›',120,1,1.25),
       tap('TO','เลือกช่องปลายทาง',595,1,.85)],
      slots(0),slots(3),
      [globe,tap('HINT','แตะปุ่มเพื่อสลับที่',427,1,.8),button('K_BKSP','กลับ',180,1,.83),
       button('K_ENTER','คงที่เดิม',235,1,.8)])
def amounts(first):
    return [tap('AMT'+str(i),str(100*(i+1)),195,0,1.0) for i in range(first,first+5)]
layer('numbers',
      [tap('CHOSEN','เลือกตัวเลข',644,1,.85),tap('ONLY','เฉพาะคำ',341,1,.85)],
      amounts(0),amounts(5),
      [globe,tap('MANUAL','ใส่เลขเอง',290,1,.86),tap('HOME','หน้าแรก',280,1,.82),erase,enter])
layer('settings',
      [button('K_BKSP','ยกเลิก',210,1,.8),tap('DETAIL','ตั้งค่าปุ่ม',503,1,.82),
       button('K_ENTER','บันทึก',260,1,.95)],
      [tap('WORD','คำ',585,0,.87),tap('LABEL','ป้าย',400,0,.86)],
      [tap('STEP','100–1000',340,0,.83),tap('CUSTOM','ตั้งเลขเอง',330,0,.84),tap('PLAIN','คำอย่างเดียว',305,0,.8)],
      [globe,tap('GAP','เว้นวรรค',325,1,.8),tap('MOVE','ย้ายปุ่ม',265,1,.84),tap('DELETE','ลบปุ่ม',252,1,.8)])
layer('confirm',[tap('QUESTION','ยืนยันการลบปุ่มนี้',1000,1,.89)],
      [tap('RETAIN','เก็บไว้',495),tap('REMOVE','ลบปุ่ม',495)],[globe,back,erase,done])
thai=['ๅ/-ภถุึคตจขช','ๆไำพะัีรนยบลฃ','ฟหกดเ้่าสวง','ผปแอิืทมใฝ']
thai2=['+๑๒๓๔ู฿๕๖๗๘๙','๐"ฎฑธํ๊ณฯญฐ,ฅ','ฤฆฏโฌ็๋ษศซ.','()ฉฮฺ์?ฒฬฦ']
english=['qwertyuiop','asdfghjkl','zxcvbnm']
symbols=['1234567890','-/:;()฿&@"',".,?!'+=*#%",'[]{}<>_~|$']
for lid,keys in [('thai',thai),('thaiupper',thai2),('en',english),('enupper',[s.upper() for s in english]),('sym',symbols)]:
    isThai=lid.startswith('th')
    isEn=lid.startswith('en')
    controls=[globe,tap('SHIFT','⇧' if lid not in ('enupper','thaiupper') else '⇧•',125,1),
              tap('LANG','ABC' if isThai else 'ไทย',165,1,.85),
              tap('SYM','123' if lid!='sym' else 'ABC',135,1,.85),
              tap('BLANK','วรรค',235,0,.74),erase,done]
    charRows=[chars(s) for s in keys]
    for row in charRows:
        for k in row:k['width']=str(int(1120/len(row)-5))
    layer(lid,[tap('ESC','กลับ',200,1,.86),tap('FIELD','พิมพ์คำ',650,0,.88),tap('ACCEPT','ต่อไป',250,1,.84)],*charRows,controls)
def digits(first):
    return [tap('DIG'+str(i%10),str(i%10),195,0,1.05) for i in range(first,first+5)]
layer('pad',
      [back,tap('BUFFER','ใส่ตัวเลข',534,0,.87),tap('FINISH','เสร็จ',245,1,.88)],
      digits(1),digits(6),
      [globe,tap('UNDO','ลบล่าสุด',236,1,.79),tap('ADDNUM','＋ เพิ่มเลข',292,1,.84),erase,done])
layout={'layer':layers}
(out/'tap_plus.keyman-touch-layout').write_text(json.dumps({'phone':layout,'tablet':layout},ensure_ascii=False,indent=1),encoding='utf-8')
head="""store(&VERSION) '15.0'
store(&KEYBOARDVERSION) '2.2'
store(&NAME) 'แตะพลัส'
store(&TARGETS) 'mobile'
store(&LAYOUTFILE) 'tap_plus.keyman-touch-layout'
store(&KMW_EMBEDCSS) 'keys.css'
store(action) 'tapplus.dll:TapPlus'
begin Unicode > use(main)
begin NewContext > use(start)

group(start) readonly
  nomatch > call(action)

group(main) using keys
"""
rules=['  + ['+id+'] > call(action)' for id in codes]
for l in layers:
    if l['id'] not in ['default','numbers']:
        for key in ('K_ENTER','K_BKSP'):
            rules.append("  if(&layer='%s') + [%s] > call(action)"%(l['id'],key))
(out/'tap_plus.kmn').write_text(head+'\n'.join(rules)+'\n',encoding='utf-8')
storage=(here/'storage.js').read_text(encoding='utf-8')
script=(here/'TapPlus.call_js').read_text(encoding='utf-8')
assert script.count('// INCLUDE storage.js')==1
(out/'TapPlus.call_js').write_text(script.replace('// INCLUDE storage.js',storage),encoding='utf-8')
shutil.copyfile(here/'keys.css',out/'keys.css')
