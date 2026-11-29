# System Specification & Handoff Document
## โครงการ: บัญชาคลัง ERP (Banchaklang B2B Wholesale & Inventory System)

เอกสารฉบับนี้สรุปโครงสร้างระบบ กฎทางธุรกิจ (Business Rules) โครงสร้างข้อมูล (Data Models) และแนวทางการพัฒนาต่อยอดเป็นระบบจริง (Production) จาก Frontend Mockup ปัจจุบัน

---

## 1. ขอบเขตระบบ (System Scope)

* **ประเภทระบบ:** ระบบบริหารจัดการหลังบ้านสำหรับเจ้าหน้าที่ภายในองค์กร (Back-office ERP Only — ไม่มีหน้าเว็บสาธารณะสำหรับลูกค้า)
* **วัตถุประสงค์หลัก:** บริหารคลังสินค้าขายส่งเครื่องเขียน (หน่วยขายมาตรฐาน: `แพ็ค`), จัดการฐานข้อมูลลูกค้าองค์กร (ภ.พ.20), ออกเอกสารขายส่ง 5 ขั้นตอน, และควบคุมสิทธิ์พนักงานรายบุคคล (RBAC)

---

## 2. Tech Stack ที่แนะนำสำหรับระบบจริง (Production)

| ส่วนประกอบ | เทคโนโลยีที่แนะนำ | หน้าที่หลัก |
| :--- | :--- | :--- |
| **Frontend** | **React + TypeScript + Vite + Tailwind CSS** | UI หลังบ้าน, Form Validation, แม่แบบพิมพ์เอกสาร `@media print` |
| **Backend** | **Node.js + TypeScript (NestJS / Express)** | REST API, JWT Auth, RBAC Guard, Transaction Locking, PDF Generation |
| **Database** | **PostgreSQL + Prisma ORM** | เก็บข้อมูลเชิงสัมพันธ์และรองรับ ACID Transaction สำหรับการตัดสต็อกและตัวเลขบัญชี (`DECIMAL(12,2)`) |

---

## 3. โครงสร้างข้อมูลหลัก (Data Models / Entities)

อ้างอิงจาก `src/types/index.ts`:

### 3.1 `Product` (สินค้าในคลัง)
* `id`: `number`
* `sku`: `string` (รหัสสินค้า เช่น `ST-BK-001`)
* `name`: `string`
* `category`: `string`
* `unit`: `string` (กำหนดมาตรฐานเป็น **`แพ็ค`** เท่านั้น)
* `price`: `number` (ราคาขายส่งต่อแพ็ค)
* `good_stock`: `number` (สต็อกพร้อมขาย)
* `damaged_stock`: `number` (สต็อกชำรุด)
* `opening_stock`: `number`

### 3.2 `StockInRecord` (ประวัติการรับสินค้าเข้าคลัง)
* `id`: `number`
* `docNo`: `string` (เช่น `IN-256911-001`)
* `date`: `string` (`YYYY-MM-DD`)
* `productId`: `number`
* `productName`: `string`
* `qty`: `number`
* `createdBy`: `string`
* `note`: `string`

### 3.3 `Customer` (ฐานข้อมูลลูกค้าองค์กร / CRM)
* `id`: `number`
* `name`: `string` (ชื่อบริษัท / สถานศึกษา / องค์กร)
* `taxId`: `string` (เลขประจำตัวผู้เสียภาษี 13 หลัก)
* `branch`: `string` (เช่น `สำนักงานใหญ่`, `สาขาที่ 00001`)
* `vatType`: `'EXCLUDE' | 'INCLUDE' | 'NONE'`
* `billingAddress`: `string` (ที่อยู่ออกใบกำกับภาษี ภ.พ.20)
* `shippingAddress`: `string` (สถานที่จัดส่งสินค้าจริง)
* `contactPerson`: `string`
* `phone`: `string`
* `email`: `string`
* `totalSpend`: `number`

### 3.4 `Quotation` (1. ใบเสนอราคา - `QT`)
* `id`: `number`
* `docNo`: `string` (เช่น `QT-256911-001`)
* `date`: `string`
* `customerId`: `number`
* `customerName`: `string`
* `vatType`: `'EXCLUDE' | 'INCLUDE' | 'NONE'`
* `poNo`: `string` (รันอัตโนมัติ: `PO-001`, `PO-002`, ...)
* `items`: `{ productId, productName, qty, unitPrice, total }[]`
* `subtotal`: `number`, `vatAmount`: `number`, `totalAmount`: `number`
* `paymentTerm`: `'FULL_PREPAID' | 'SPLIT_DEPOSIT' | 'CREDIT_POSTPAID'`
* `depositAmount`: `number`
* `status`: `'PENDING' | 'CONVERTED' | 'CANCELLED'`

### 3.5 `Invoice` (2. ใบแจ้งหนี้ / ใบวางบิล - `INV`)
* `id`: `number`
* `docNo`: `string` (เช่น `INV-256911-001`)
* `quotationId`: `number`, `quotationDocNo`: `string`, `poNo`: `string`
* `customerId`: `number`, `customerName`: `string`, `vatType`: `VatType`
* `items`: `{ productId, productName, qtyOrdered, qtyDelivered, unitPrice, total }[]`
* `subtotal`, `vatAmount`, `totalAmount`, `paidAmount`, `remainingBalance`
* `paymentTerm`: `PaymentTerm`, `depositAmount`: `number`
* `paymentStatus`: `'UNPAID' | 'PARTIAL' | 'PAID'`
* `deliveryStatus`: `'NOT_SHIPPED' | 'PARTIAL_SHIPPED' | 'SHIPPED'`
* `date`: `string`, `dueDate`: `string`

### 3.6 `DeliverySlip` (3. ใบส่งของ / ใบตรวจรับพัสดุ - `DO`)
* `id`: `number`, `docNo`: `string` (`DO-256911-001`)
* `invoiceId`: `number`, `invoiceDocNo`: `string`, `poNo`: `string`
* `customerId`: `number`, `customerName`: `string`
* `shippingAddress`, `contactPerson`, `contactPhone`
* `date`: `string`
* `type`: `'NORMAL' | 'PARTIAL' | 'BACKORDER' | 'CLAIM'`
* `items`: `{ productId, productName, qtyShipped, qtyAccepted, qtyDamaged }[]`
* `status`: `'ACCEPTED' | 'DAMAGED_REPORTED'`

### 3.7 `Receipt` (4. ใบเสร็จรับเงิน / ใบกำกับภาษี - `RC`)
* `id`: `number`, `docNo`: `string` (`RC-256911-001`)
* `invoiceId`: `number`, `invoiceDocNo`: `string`, `customerName`: `string`
* `installmentNo`: `number`
* `amountPaid`: `number`
* `paymentMethod`: `string`
* `slipRef`: `string` (เลขอ้างอิงสลิปโอนเงิน)
* `date`: `string`

### 3.8 `StaffUser` (พนักงานและสิทธิ์การใช้งาน)
* `id`: `number`, `name`: `string`, `username`: `string`, `password`: `string`
* `role`: `'ADMIN' | 'WAREHOUSE' | 'SALES'`
* `roleName`: `string`
* `active`: `boolean`
* `allowedViews`: `ErpView[]` (กำหนดสิทธิ์การเข้าถึงเมนูรายบุคคลได้)

---

## 4. กฎทางธุรกิจที่สำคัญ (Business Rules)

1. **การรันรหัสสินค้าอัตโนมัติ (Auto-SKU):**
   * `ST-BK` → หมวดหมู่ **สมุด/หนังสือ**
   * `ST-PP` → หมวดหมู่ **กระดาษ**
   * `ST-PN` → หมวดหมู่ **เครื่องเขียน/ปากกา**
   * `ST-OF` → หมวดหมู่ **อุปกรณ์สำนักงาน**
   * ตัวเลขต่อท้ายรันอัตโนมัติตามลำดับสูงสุดของหมวดนั้นๆ (`-001`, `-002`, ...)
2. **หน่วยนับขาย:** ใช้หน่วย **`แพ็ค`** เพียงอย่างเดียวทั้งระบบ
3. **คลังสินค้าพร้อมขาย (Good Stock):**
   * แสดงตารางสินค้าโดยไม่แสดงคอลัมน์สถานะสต็อกและคอลัมน์รับเข้าล่าสุดซ้ำซ้อน
   * คลิกที่ชื่อสินค้าหรือปุ่ม **"ดูประวัติรับเข้า"** จะเปิดหน้าต่างแสดงเฉพาะตาราง **`Stock-In History`** ของสินค้านั้น
4. **เลข PO ลูกค้าอัตโนมัติ:** รันอัตโนมัติเป็น `PO-001`, `PO-002`, ... ป้องกันการกรอกซ้ำ
5. **การยกเลิกใบเสนอราคา:** ใบเสนอราคาที่ยังอยู่ในสถานะ `PENDING` สามารถกด **ยกเลิก** (`CANCELLED`) ได้ และจะไม่สามารถแปลงเป็นใบแจ้งหนี้ได้
6. **Single Point of Stock Deduction:**
   * การสร้าง `QT` หรือ `INV` **ไม่ตัดสต็อก**
   * **ตัดสต็อก (`good_stock`) เฉพาะตอนออกใบส่งของ (`DO`) เท่านั้น**
   * การออกใบเสร็จ (`RC`) **ไม่ตัดสต็อกซ้ำ**
7. **การคำนวณวันครบกำหนดชำระ (`dueDate`) เมื่อแปลง QT เป็น INV:**
   * `FULL_PREPAID`: +7 วัน
   * `SPLIT_DEPOSIT`: +14 วัน
   * `CREDIT_POSTPAID`: +30 วัน
8. **การเคลมของชำรุดระหว่างขนส่ง:**
   * แจ้งของชำรุดบนใบ `DO` → ย้ายยอดชำรุดเข้า `damaged_stock` → สามารถออก `DO` ประเภท `CLAIM` เพื่อส่งทดแทนและตัด `good_stock` ได้
9. **รูปแบบเอกสารพิมพ์ 5 ชนิด (`DocumentPreviewModal`):**
   * `QT`: ธีมสีน้ำเงิน Royal Navy (กำหนดยืนราคา 15 วัน, ลายเซ็น 2 ฝ่าย)
   * `INV`: ธีมสีคราม Deep Indigo (เน้น `Due Date`, แจ้งเตือนเกินกำหนด, กล่องเลขบัญชีธนาคาร)
   * `DO`: ธีมสีส้ม Amber (**ไม่แสดงราคาและยอดเงิน**, เน้นที่อยู่จัดส่ง, ช่องตรวจรับสภาพ, ลายเซ็น 3 ฝ่าย)
   * `RC`: ธีมสีเขียวมรกต Emerald (ป้าย `ต้นฉบับ / ORIGINAL`, Tax ID 13 หลัก, `Slip Ref`, แปลงยอดเงินเป็นภาษาไทย)
   * `LABEL`: ใบปะหน้ากล่องพัสดุ (FROM vs TO, รายการสินค้า, สัญลักษณ์ระวังแตกหัก/ห้ามโดนน้ำ)
10. **การจัดการสิทธิ์พนักงาน (RBAC):**
    * `ADMIN` สามารถเพิ่มพนักงาน, เปิด/ระงับบัญชี, ดูรายละเอียดสิทธิ์ และติ๊กแก้ไขสิทธิ์การเข้าถึงเมนูรายบุคคล (`allowedViews`) ได้

---

## 5. แผนผัง API Endpoints แนะนำสำหรับพัฒนา Backend

* **Auth:** `POST /api/auth/login`, `GET /api/auth/me`
* **Staff & RBAC:** `GET /api/staff`, `POST /api/staff`, `PATCH /api/staff/:id/permissions`, `PATCH /api/staff/:id/status`
* **Inventory:** `GET /api/products`, `POST /api/products`, `PATCH /api/products/:id`, `GET /api/products/:id/stock-ins`, `POST /api/stock-ins`, `POST /api/products/:id/dispose-damaged`
* **Customers:** `GET /api/customers`, `POST /api/customers`
* **Quotations:** `GET /api/quotations`, `POST /api/quotations`, `POST /api/quotations/:id/cancel`, `POST /api/quotations/:id/convert`
* **Invoices:** `GET /api/invoices`
* **Deliveries:** `GET /api/deliveries`, `POST /api/deliveries` (Database Transaction: ตัด `good_stock`), `POST /api/deliveries/:id/damage`, `POST /api/deliveries/:id/claim`
* **Receipts:** `GET /api/receipts`, `POST /api/receipts`
