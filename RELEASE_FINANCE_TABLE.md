# ขั้นตอนขึ้นระบบจริง: ตารางออเดอร์ในเมนูการเงิน

ต้องได้รับอนุมัติจากเจ้าของก่อนเริ่ม ทำตามลำดับ ถ้าขั้นไหนไม่ผ่านให้หยุดและยังไม่ทำขั้นถัดไป
รันทุกคำสั่งจากโฟลเดอร์โปรเจค และใช้ `npx supabase`

## ก่อนเริ่ม
- รัน `node --test "tests/*.test.cjs"` ต้องผ่านทั้งหมด
- จดจำนวนแถวและยอดรวมของ `document_import_entries`, `fin_orders`, `orders` ไว้เทียบหลังทำ
- commit งานบน `feature/finance-order-table` (ไม่รวม `supabase/.temp/`)
- repo นี้เป็น public ห้ามมีข้อมูลลูกค้าหรือรหัสลับใน commit

## 1. ฐานข้อมูล
ห้ามใช้ `supabase db push` เพราะเลข migration เก่าใน repo ไม่ตรงกับประวัติบนระบบจริง ระบบอาจพยายามรันไฟล์เก่าซ้ำ

ใช้ `apply_migration` หรือ `supabase db query --remote=dqipcgoqzikaghojujkg --file` กับไฟล์
`supabase/migrations/20261225090000_finance_order_table.sql` ไฟล์เดียว โดยให้ทั้งไฟล์อยู่ใน transaction เดียว
แล้วตรวจว่าประวัติ migration มีรายการนี้

ตรวจ: มีตาราง `order_trials`, มีฟังก์ชันผูก/ยกเลิก/ทดลอง, จำนวนแถวและยอดรวมเดิมไม่เปลี่ยน
migration นี้เพิ่มของใหม่และไม่แก้ข้อมูลเดิม เว็บเดิมต้องยังใช้ได้

## 2. เซิร์ฟเวอร์
`npx supabase functions deploy line-wms-api --remote=dqipcgoqzikaghojujkg --use-api --no-verify-jwt`

ห้ามใส่ `--prune` ระบบตรวจ LINE ID Token เอง จึงต้องคง `verify_jwt = false`

ตรวจ: เรียก `health` ต้องได้ `ready: true` และเว็บเดิมยังเข้าใช้งานได้

## 3. หน้าเว็บ
push branch เปิด PR แล้ว merge เข้า `main` จากนั้น GitHub Pages จะขึ้นเว็บเอง

ตรวจ: ไฟล์บนเว็บตรงกับ `main`, เปิดเมนูการเงินด้วยบัญชี ADMIN, จำนวนออเดอร์และยอดเงินเข้าตรงกับที่จดไว้

## ย้อนกลับ
- หน้าเว็บ: revert PR บน `main`
- เซิร์ฟเวอร์: deploy โฟลเดอร์ function จาก commit `4a4ef2b` อีกครั้ง
- ฐานข้อมูล: ปล่อยไว้ได้ โค้ดเก่าไม่ใช้ส่วนที่เพิ่ม ห้ามลบ `order_trials` ถ้ามีข้อมูลที่ mark ไว้แล้ว
- ถ้ามีออเดอร์ที่ mark ทดลองแล้ว ก่อนย้อนกลับให้แจ้งเจ้าของ เพราะโค้ดเก่าจะนับเป็นยอดขายอีกครั้ง
