# Use Case Diagram & Sequence Diagrams
## ระบบบัญชาคลัง ERP (Banchaklang B2B Wholesale & Inventory System)

---

## 1. Use Case Diagram (ภาพรวมสิทธิ์และหน้าที่ของผู้ใช้งานทั้ง 3 บทบาท)

```mermaid
flowchart LR
  Admin(["เจ้าของร้าน (Admin)"])
  Warehouse(["ฝ่ายคลังสินค้า (Warehouse)"])
  Sales(["ฝ่ายขายและเอกสาร (Sales)"])

  subgraph System["ระบบบัญชาคลัง ERP (Back-office Only)"]
    UC_Login("เข้าสู่ระบบเจ้าหน้าที่")

    subgraph InvGroup["คลังสินค้าและสต็อก"]
      UC_Inv("ดูสินค้าคลังปกติ (Good Stock) และประวัติรับเข้า")
      UC_ProdAdmin("เพิ่ม / แก้ไขสินค้า (Auto-SKU / หน่วยแพ็ค)")
      UC_StockIn("บันทึกรับสินค้าเข้าคลัง (Stock-In)")
      UC_Damaged("จัดการสินค้าชำรุด / เคลมผู้ผลิต")
    end

    subgraph SalesGroup["ลูกค้าและเอกสารขายส่ง"]
      UC_CRM("จัดการฐานข้อมูลลูกค้าองค์กร (CRM)")
      UC_QT("สร้าง / ยกเลิก / พิมพ์ใบเสนอราคา (QT)")
      UC_INV("แปลง QT เป็นใบแจ้งหนี้ (INV) และดู Due Date")
      UC_RC("รับชำระเงินและออกใบเสร็จ/กำกับภาษี (RC)")
    end

    subgraph DelGroup["การจัดส่งและตัดสต็อก"]
      UC_DO("ออกใบส่งของตัดสต็อก (DO) และพิมพ์ใบปะหน้า")
      UC_Claim("แจ้งของชำรุดขนส่งและออก DO ล็อตเคลม")
    end

    subgraph AdminGroup["รายงานและการบริหารสิทธิ์"]
      UC_Report("ดูรายงานสรุป 3 หมวด")
      UC_RBAC("เพิ่มพนักงานและแก้ไขสิทธิ์รายบุคคล (RBAC)")
    end
  end

  Admin --> UC_Login
  Warehouse --> UC_Login
  Sales --> UC_Login

  Admin --> UC_ProdAdmin
  Admin --> UC_RBAC
  Admin --> UC_Inv
  Admin --> UC_StockIn
  Admin --> UC_Damaged
  Admin --> UC_CRM
  Admin --> UC_QT
  Admin --> UC_INV
  Admin --> UC_DO
  Admin --> UC_Claim
  Admin --> UC_RC
  Admin --> UC_Report

  Warehouse --> UC_Inv
  Warehouse --> UC_StockIn
  Warehouse --> UC_Damaged
  Warehouse --> UC_DO
  Warehouse --> UC_Claim
  Warehouse --> UC_Report

  Sales --> UC_Inv
  Sales --> UC_CRM
  Sales --> UC_QT
  Sales --> UC_INV
  Sales --> UC_RC
  Sales --> UC_Report
```

---

## 2. Sequence Diagram 1: กระบวนการขายส่ง 5 ขั้นตอน (QT → INV → DO ตัดสต็อก → RC)

```mermaid
sequenceDiagram
  actor Sales as ฝ่ายขาย (Sales / Admin)
  actor WH as ฝ่ายคลังสินค้า (Warehouse / Admin)
  participant UI as หน้าจอ ERP (React)
  participant Store as State / Database

  Note over Sales,Store: ขั้นตอนที่ 1: สร้างใบเสนอราคา (QT) - ยังไม่ตัดสต็อก
  Sales->>UI: เลือกลูกค้า, สินค้า, VAT, เงื่อนไขชำระเงิน
  UI->>Store: สร้าง QT พร้อมรันเลข PO-001 อัตโนมัติ
  Store-->>UI: บันทึก QT (สถานะ PENDING)
  Sales->>UI: กดพิมพ์เอกสาร QT (ธีม Navy)

  Note over Sales,Store: ขั้นตอนที่ 2: แปลงเป็นใบแจ้งหนี้ (INV) - ยังไม่ตัดสต็อก
  Sales->>UI: กดปุ่ม "แปลงเป็น INV" บนใบเสนอราคา
  UI->>Store: อัปเดต QT เป็น CONVERTED และสร้าง INV + คำนวณ Due Date
  Store-->>UI: แสดงใบแจ้งหนี้ (สถานะ UNPAID / NOT_SHIPPED)
  Sales->>UI: กดพิมพ์ใบแจ้งหนี้ INV (ธีม Indigo)

  Note over WH,Store: ขั้นตอนที่ 3: ออกใบส่งของ (DO) - จุดตัดสต็อกจุดเดียว
  WH->>UI: กด "ส่งของตัดสต็อก" และระบุจำนวนส่งมอบ
  UI->>Store: ตรวจสอบ good_stock >= จำนวนส่ง
  alt สต็อกเพียงพอ
    Store->>Store: ตัด good_stock ลงตามจำนวนส่งมอบ
    Store-->>UI: สร้างใบส่งของ DO (ไม่แสดงราคา) + อัปเดตสถานะส่งของ
    WH->>UI: พิมพ์ใบส่งของ DO (ธีม Amber) และใบปะหน้าพัสดุ LABEL
  else สต็อกไม่พอ
    Store-->>UI: แจ้งเตือนไม่สามารถส่งของได้
  end

  Note over Sales,Store: ขั้นตอนที่ 4: รับชำระเงินและออกใบเสร็จ (RC) - ไม่ตัดสต็อกซ้ำ
  Sales->>UI: กด "รับเงิน", ระบุยอด, ช่องทาง และ Slip Ref
  UI->>Store: ลด remainingBalance และสร้างใบเสร็จ RC
  Store-->>UI: อัปเดตสถานะ INV (PARTIAL หรือ PAID)
  Sales->>UI: กดพิมพ์ใบเสร็จ/กำกับภาษี RC (ธีม Emerald + เงินบาทภาษาไทย)
```

---

## 3. Sequence Diagram 2: การแจ้งของชำรุดระหว่างขนส่งและออก DO ล็อตเคลม

```mermaid
sequenceDiagram
  actor WH as ฝ่ายคลังสินค้า (Warehouse / Admin)
  participant UI as หน้าจอใบส่งของ (DO)
  participant Store as State / Database

  WH->>UI: กดปุ่ม "แจ้งชำรุด" บนใบส่งของ DO
  WH->>UI: ระบุจำนวนที่ลูกค้ารับจริง (น้อยกว่าจำนวนที่ส่ง)
  UI->>Store: คำนวณยอดชำรุด = qtyShipped - qtyAccepted
  Store->>Store: เพิ่มยอด damaged_stock ของสินค้า
  Store-->>UI: เปลี่ยนสถานะ DO เป็น DAMAGED_REPORTED

  Note over WH,Store: ส่งมอบสินค้าทดแทนล็อตเคลม
  WH->>UI: กดปุ่ม "ออก DO เคลม"
  UI->>Store: ตรวจสอบ good_stock >= จำนวนชำรุด
  Store->>Store: ตัด good_stock เพื่อส่งทดแทน
  Store-->>UI: สร้างใบส่งของใหม่ประเภท CLAIM และปิดสถานะเคลม
```

---

## 4. Sequence Diagram 3: การเข้าสู่ระบบ การจัดการสิทธิ์ (RBAC) และดูประวัติรับเข้า

```mermaid
sequenceDiagram
  actor Admin as เจ้าของร้าน (Admin)
  actor Staff as พนักงาน (Warehouse / Sales)
  participant Login as StaffLoginScreen
  participant RBAC as AppContext (RBAC)
  participant ERP as ErpPortal

  Note over Admin,ERP: เจ้าของร้านกำหนดสิทธิ์รายบุคคล
  Admin->>ERP: เข้าเมนู "สิทธิ์พนักงาน (Admin)"
  Admin->>ERP: กด "ดู / แก้ไขสิทธิ์" ของพนักงาน
  ERP->>RBAC: บันทึก allowedViews รายเมนูของพนักงาน
  RBAC-->>ERP: อัปเดตสิทธิ์ใน State

  Note over Staff,ERP: พนักงานเข้าสู่ระบบ
  Staff->>Login: กรอก Username และ Password
  Login->>RBAC: ตรวจสอบบัญชี, สถานะ active และ allowedViews
  alt บัญชีถูกต้องและเปิดใช้งาน
    RBAC-->>ERP: แสดงเฉพาะเมนูที่อยู่ใน allowedViews
    Staff->>ERP: คลิกชื่อสินค้าในหน้า Good Stock
    ERP-->>Staff: แสดงหน้าต่าง Stock-In History ของสินค้านั้น
  else บัญชีถูกระงับหรือรหัสผิด
    RBAC-->>Login: แจ้งเตือนปฏิเสธการเข้าใช้งาน
  end
```
