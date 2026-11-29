# การวิเคราะห์ระบบ & ออกแบบ ER-Diagram (FastAPI + PostgreSQL)
## โครงการ: บัญชาคลัง ERP (Backend Database Design)

---

## 1. ผลการ Review ข้อมูลจาก Mockup และความเหมาะสมของ FastAPI + PostgreSQL

**สรุป: สามารถใช้งาน Python FastAPI + PostgreSQL ได้ดีเยี่ยม 100% และเหมาะสมกับระบบ ERP ขายส่งอย่างยิ่ง**

### จุดแข็งเมื่อเทียบกับระบบใน `Mockup/`:
1. **ACID Transaction & Row-Level Locking:** การออกใบส่งของ (`DO`) และ `DO เคลม` เป็นจุดตัดสต็อกจุดเดียว (`Single Point of Stock Deduction`) ใน PostgreSQL สามารถใช้ `SELECT ... FOR UPDATE` ร่วมกับ Transaction ของ SQLAlchemy เพื่อป้องกันสต็อกติดลบหากมีพนักงานกดส่งของพร้อมกัน
2. **ความแม่นยำทางการเงิน (Financial Precision):** ใน Mockup ใช้ `number` ของ JavaScript แต่ใน PostgreSQL + Python สามารถใช้ `NUMERIC(12, 2)` คู่กับ `decimal.Decimal` เพื่อคำนวณ VAT 7% (`EXCLUDE` / `INCLUDE` / `NONE`) และยอดมัดจำได้แม่นยำไม่คลาดเคลื่อน
3. **การตรวจสอบข้อมูลและสิทธิ์ (Pydantic v2 + RBAC):** FastAPI สามารถตรวจสอบเลขผู้เสียภาษี 13 หลัก, สถานะเอกสาร, และบังคับใช้สิทธิ์รายบุคคล (`staff_permissions`) ผ่าน Dependency Injection (`Depends`) ได้ทุก Endpoint
4. **การปรับโครงสร้างจาก Mockup (Normalization):** ใน Mockup เก็บรายการสินค้าในเอกสารเป็น Array ซ้อนใน JSON (`items[]`) และเก็บสิทธิ์เป็น Array (`allowedViews[]`) เมื่อนำลง PostgreSQL จริงจึงแยกออกมาเป็น **ตารางลูก (Child Tables)** ครบทั้ง **12 ตาราง** เพื่อให้ Query รายงานและทำ Foreign Key Constraints ได้สมบูรณ์

---

## 2. ER-Diagram (PostgreSQL Relational Schema)

```mermaid
erDiagram
  staff_users ||--o{ staff_permissions : "has"
  staff_users ||--o{ stock_ins : "records"
  staff_users ||--o{ quotations : "creates"
  staff_users ||--o{ delivery_slips : "issues"
  staff_users ||--o{ receipts : "issues"

  products ||--o{ stock_ins : "receives"
  products ||--o{ quotation_items : "referenced_in"
  products ||--o{ invoice_items : "billed_in"
  products ||--o{ delivery_slip_items : "delivered_in"

  customers ||--o{ quotations : "requests"
  customers ||--o{ invoices : "billed_to"
  customers ||--o{ delivery_slips : "shipped_to"

  quotations ||--|{ quotation_items : "contains"
  quotations ||--o| invoices : "converts_to"

  invoices ||--|{ invoice_items : "contains"
  invoices ||--o{ delivery_slips : "fulfilled_by"
  invoices ||--o{ receipts : "paid_by"

  delivery_slips ||--|{ delivery_slip_items : "contains"

  staff_users {
    serial id PK
    varchar name
    varchar username UK
    varchar password_hash
    varchar role
    varchar role_name
    boolean active
    timestamptz created_at
  }

  staff_permissions {
    serial id PK
    int staff_id FK
    varchar view_key
  }

  products {
    serial id PK
    varchar sku UK
    varchar name
    varchar category
    varchar unit
    numeric price
    int good_stock
    int damaged_stock
    int opening_stock
    timestamptz updated_at
  }

  stock_ins {
    serial id PK
    varchar doc_no UK
    date received_date
    int product_id FK
    int qty
    int created_by_id FK
    text note
    timestamptz created_at
  }

  customers {
    serial id PK
    varchar name
    varchar tax_id
    varchar branch
    varchar vat_type
    text billing_address
    text shipping_address
    varchar contact_person
    varchar phone
    varchar email
    numeric total_spend
    timestamptz created_at
  }

  quotations {
    serial id PK
    varchar doc_no UK
    varchar po_no UK
    date doc_date
    int customer_id FK
    int created_by_id FK
    varchar vat_type
    varchar payment_term
    numeric deposit_amount
    numeric discount_amount
    numeric subtotal
    numeric vat_amount
    numeric total_amount
    varchar status
    timestamptz created_at
  }

  quotation_items {
    serial id PK
    int quotation_id FK
    int product_id FK
    int qty
    numeric unit_price
    numeric total
  }

  invoices {
    serial id PK
    varchar doc_no UK
    int quotation_id FK
    varchar po_no
    int customer_id FK
    varchar vat_type
    varchar payment_term
    numeric deposit_amount
    numeric discount_amount
    numeric subtotal
    numeric vat_amount
    numeric total_amount
    numeric paid_amount
    numeric remaining_balance
    varchar payment_status
    varchar delivery_status
    date doc_date
    date due_date
    timestamptz created_at
  }

  invoice_items {
    serial id PK
    int invoice_id FK
    int product_id FK
    int qty_ordered
    int qty_delivered
    numeric unit_price
    numeric total
  }

  delivery_slips {
    serial id PK
    varchar doc_no UK
    int invoice_id FK
    int customer_id FK
    int created_by_id FK
    varchar po_no
    text shipping_address
    varchar contact_person
    varchar contact_phone
    date doc_date
    varchar slip_type
    varchar status
    timestamptz created_at
  }

  delivery_slip_items {
    serial id PK
    int delivery_slip_id FK
    int product_id FK
    int qty_shipped
    int qty_accepted
    int qty_damaged
  }

  receipts {
    serial id PK
    varchar doc_no UK
    int invoice_id FK
    int created_by_id FK
    int installment_no
    numeric amount_paid
    varchar payment_method
    varchar slip_ref
    date doc_date
    timestamptz created_at
  }
```

---

## 3. รายละเอียด Constraints สำคัญสำหรับ PostgreSQL

1. **ป้องกันข้อมูลซ้ำซ้อน (Unique Constraints):**
   * `products.sku` → `UNIQUE` (รองรับ Auto-SKU: `ST-BK-001`, `ST-PP-001`, ...)
   * `quotations.po_no` → `UNIQUE` (รองรับ Auto-PO: `PO-001`, `PO-002`, ...)
   * `doc_no` ของทุกเอกสาร (`stock_ins`, `quotations`, `invoices`, `delivery_slips`, `receipts`) → `UNIQUE`
   * `staff_permissions` → `UNIQUE (staff_id, view_key)` ป้องกันสิทธิ์ซ้ำ
2. **การตรวจสอบความถูกต้องระดับฐานข้อมูล (Check Constraints):**
   * `products.unit = 'แพ็ค'` (มาตรฐานหน่วยขายแพ็คอย่างเดียว)
   * `products.good_stock >= 0` และ `products.damaged_stock >= 0` (ห้ามสต็อกติดลบเด็ดขาด)
   * `quotations.status IN ('PENDING', 'CONVERTED', 'CANCELLED')`
   * `invoices.payment_status IN ('UNPAID', 'PARTIAL', 'PAID')`
   * `invoices.delivery_status IN ('NOT_SHIPPED', 'PARTIAL_SHIPPED', 'SHIPPED')`
   * `delivery_slips.slip_type IN ('NORMAL', 'PARTIAL', 'BACKORDER', 'CLAIM')`
3. **การป้องกันการลบข้อมูลบัญชี/สต็อก (`ON DELETE RESTRICT`):**
   * ตารางเอกสารและรายการสินค้าใช้ `ON DELETE RESTRICT` สำหรับ Foreign Keys ไปยัง `products` และ `customers` เพื่อไม่ให้ประวัติย้อนหลังสูญหาย
   * ใช้ `ON DELETE CASCADE` เฉพาะตารางลูกที่เป็นส่วนหนึ่งของเอกสาร/พนักงานเดียวกัน (`staff_permissions`, `quotation_items`, `invoice_items`, `delivery_slip_items`)
