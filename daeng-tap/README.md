# แดง • 100–1000

แป้นพิมพ์ลัดสำหรับ Keyman บน iPhone เวอร์ชัน 1.0

**แตะ ด → แตะ 500 → ได้ `แดง 500`** แป้นกลับหน้าแรกเอง ไม่มีการส่งข้อความอัตโนมัติ

[ดาวน์โหลด daeng_tap.kmp สำหรับ Keyman บน iPhone](https://raw.githubusercontent.com/PURagent/duang-nine-stars/daeng-tap/daeng-tap/daeng_tap.kmp)

## ติดตั้งบน iPhone

1. ติดตั้ง [Keyman ของ SIL จาก App Store](https://apps.apple.com/th/app/keyman/id933676545) แล้วเปิดแอป
2. เปิด[ลิงก์ดาวน์โหลด daeng_tap.kmp](https://raw.githubusercontent.com/PURagent/duang-nine-stars/daeng-tap/daeng-tap/daeng_tap.kmp) ใน Safari แล้วเลือกเปิดด้วย Keyman หากเห็นหน้าพรีวิวไฟล์ใน GitHub ให้แตะปุ่มดาวน์โหลดไฟล์ดิบ
3. ถ้าไฟล์ถูกเก็บไว้ในแอปไฟล์ ให้เปิด Keyman แล้วเลือก **Install From File** เลือกไฟล์ในโฟลเดอร์ดาวน์โหลด ตรวจชื่อ **แดง • 100–1000** แล้วแตะ **Install**
4. ไปที่ **การตั้งค่า → ทั่วไป → แป้นพิมพ์ → แป้นพิมพ์ → เพิ่มแป้นพิมพ์ใหม่ → Keyman** ทำตามคำแนะนำเรื่องสิทธิ์ใน [คู่มือ Keyman](https://help.keyman.com/products/iphone-and-ipad/current-version/start/installing-system-keyboard)
5. เปิดแอปโน้ต แตะค้างที่ปุ่มลูกโลกของ iPhone เพื่อเลือก Keyman ถ้ามีหลายแป้นใน Keyman ให้เลือก **แดง • 100–1000** จากเมนูลูกโลกของ Keyman

## ทดลอง

- แตะ **ด** เพื่อใส่คำว่า `แดง` แล้วเลือกตัวเลข 100–1000 ทีละ 100 แป้นจะเติมเว้นวรรคหนึ่งตัวก่อนตัวเลขแล้วกลับหน้าแรก
- ลองแตะ **ด → 100 → เว้นวรรค → ด → 1000** ควรได้ `แดง 100 แดง 1000`
- ถ้าไม่ต้องการใส่เลข ให้แตะ **กลับหน้าแรก** คำว่า `แดง` จะยังอยู่
- ในแอปแชต ปุ่ม Enter อาจส่งข้อความตามการตั้งค่าของแอป จึงควรทดสอบครั้งแรกในโน้ต

## สร้างแพ็กเกจและตรวจสอบ

ใช้ Node.js 24, npm, sh, curl และ unzip เริ่มจากโฟลเดอร์โปรเจกต์

```sh
npm install --no-save --no-package-lock @keymanapp/kmc@18.0.255 jsdom@27.4.0
KMC=./node_modules/.bin/kmc sh build.sh
curl --fail --location https://s.keyman.com/kmw/engine/18.0.255/keymanweb.js -o build/keymanweb.js
node tests/check.cjs
```

ชุดทดสอบอ่านไฟล์จากแพ็กเกจที่สร้างแล้ว ตรวจข้อมูลการติดตั้งภาษาไทยและส่งเหตุการณ์กดปุ่มให้ KeymanWeb ใน jsdom แบบจำลอง iPhone และ iPad ทั้งขาไปและขากลับครบ 10 ตัวเลข รวม 20 รอบต่อแบบ รวมทั้งปุ่มเว้นวรรค กลับหน้าแรก และลบ การแสดงผล การสัมผัส และการติดตั้งใน iOS ต้องทดสอบบนอุปกรณ์จริงอีกครั้ง

[วิธีนำเข้าไฟล์ .kmp บน iPhone จาก Keyman](https://help.keyman.com/products/iphone-and-ipad/current-version/basic/installing-custom-keyboards-dictionaries)
