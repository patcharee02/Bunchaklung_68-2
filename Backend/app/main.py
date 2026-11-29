from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
import os
import re
import bcrypt
import jwt
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import select

from .database import SessionDep, create_db_and_tables
from .models import (
    Customer,
    CustomerCreate,
    DeliveryCreate,
    DeliverySlip,
    DeliverySlipItem,
    Invoice,
    InvoiceItem,
    LoginRequest,
    Product,
    ProductCreate,
    ProductUpdate,
    Quotation,
    QuotationCreate,
    QuotationItem,
    Receipt,
    ReceiptCreate,
    StaffCreate,
    StaffPermission,
    StaffPermissionsUpdate,
    StaffPublic,
    StaffUser,
    StockInCreate,
    StockInRecord,
    TransitDamageRequest,
)
from .seed import ROLE_DEFAULT_VIEWS, hash_password, seed_initial_data

SECRET_KEY = os.getenv("SECRET_KEY", "banchaklang-erp-dev-secret-key-change-in-production")
ALGORITHM = "HS256"


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_db_and_tables()
    seed_initial_data()
    yield


app = FastAPI(
    title="Banchaklang ERP API",
    description="Backend API for Banchaklang B2B Wholesale & Inventory System (FastAPI + SQLModel + PostgreSQL)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _calc_vat(raw_total: Decimal, vat_type: str) -> tuple[Decimal, Decimal, Decimal]:
    if vat_type == "EXCLUDE":
        vat = (raw_total * Decimal("0.07")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return raw_total, vat, raw_total + vat
    if vat_type == "INCLUDE":
        base = (raw_total / Decimal("1.07")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return base, raw_total - base, raw_total
    return raw_total, Decimal("0.00"), raw_total


def _next_sku(session: SessionDep, prefix: str) -> str:
    pattern = re.compile(rf"^{re.escape(prefix)}-(\d+)$", re.IGNORECASE)
    max_num = 0
    for sku in session.exec(select(Product.sku)).all():
        match = pattern.match(sku.strip())
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"{prefix}-{max_num + 1:03d}"


def _next_po_no(session: SessionDep) -> str:
    pattern = re.compile(r"^PO-(\d{1,4})$", re.IGNORECASE)
    max_num = 0
    for po in session.exec(select(Quotation.po_no)).all():
        match = pattern.match(po.strip())
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"PO-{max_num + 1:03d}"


def _staff_to_public(staff: StaffUser) -> StaffPublic:
    return StaffPublic(
        id=staff.id,
        name=staff.name,
        username=staff.username,
        role=staff.role,
        role_name=staff.role_name,
        active=staff.active,
        allowed_views=[p.view_key for p in staff.permissions],
    )


# =============================================================================
# AUTH & STAFF RBAC
# =============================================================================

@app.post("/api/auth/login")
def login(payload: LoginRequest, session: SessionDep):
    staff = session.exec(
        select(StaffUser).where(StaffUser.username == payload.username.strip().lower())
    ).first()
    if not staff or not bcrypt.checkpw(payload.password.encode("utf-8"), staff.password_hash.encode("utf-8")):
        raise HTTPException(status_code=401, detail="ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง")
    if not staff.active:
        raise HTTPException(status_code=403, detail="บัญชีพนักงานนี้ถูกระงับการใช้งานชั่วคราว")

    token = jwt.encode(
        {
            "sub": str(staff.id),
            "username": staff.username,
            "role": staff.role,
            "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        },
        SECRET_KEY,
        algorithm=ALGORITHM,
    )
    return {"access_token": token, "token_type": "bearer", "user": _staff_to_public(staff)}


@app.get("/api/staff", response_model=list[StaffPublic])
def list_staff(session: SessionDep):
    staff_list = session.exec(select(StaffUser)).all()
    return [_staff_to_public(s) for s in staff_list]


@app.post("/api/staff", response_model=StaffPublic)
def create_staff(payload: StaffCreate, session: SessionDep):
    exists = session.exec(
        select(StaffUser).where(StaffUser.username == payload.username.strip().lower())
    ).first()
    if exists:
        raise HTTPException(status_code=400, detail="ชื่อผู้ใช้งานนี้มีอยู่ในระบบแล้ว")

    role_names = {
        "ADMIN": "เจ้าของร้าน (Admin)",
        "WAREHOUSE": "ฝ่ายคลังสินค้า (Warehouse)",
        "SALES": "ฝ่ายขายและเอกสาร (Sales)",
    }
    staff = StaffUser(
        name=payload.name.strip(),
        username=payload.username.strip().lower(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        role_name=role_names[payload.role],
        active=True,
    )
    session.add(staff)
    session.flush()
    for view_key in ROLE_DEFAULT_VIEWS[payload.role]:
        session.add(StaffPermission(staff_id=staff.id, view_key=view_key))
    session.commit()
    session.refresh(staff)
    return _staff_to_public(staff)


@app.patch("/api/staff/{staff_id}/permissions", response_model=StaffPublic)
def update_staff_permissions(staff_id: int, payload: StaffPermissionsUpdate, session: SessionDep):
    staff = session.get(StaffUser, staff_id)
    if not staff:
        raise HTTPException(status_code=404, detail="ไม่พบพนักงาน")

    role_names = {
        "ADMIN": "เจ้าของร้าน (Admin)",
        "WAREHOUSE": "ฝ่ายคลังสินค้า (Warehouse)",
        "SALES": "ฝ่ายขายและเอกสาร (Sales)",
    }
    staff.role = payload.role
    staff.role_name = role_names[payload.role]

    for old_perm in list(staff.permissions):
        session.delete(old_perm)
    session.flush()

    for view_key in dict.fromkeys(payload.allowed_views):
        session.add(StaffPermission(staff_id=staff.id, view_key=view_key))

    session.add(staff)
    session.commit()
    session.refresh(staff)
    return _staff_to_public(staff)


@app.patch("/api/staff/{staff_id}/status", response_model=StaffPublic)
def toggle_staff_status(staff_id: int, session: SessionDep):
    staff = session.get(StaffUser, staff_id)
    if not staff:
        raise HTTPException(status_code=404, detail="ไม่พบพนักงาน")
    staff.active = not staff.active
    session.add(staff)
    session.commit()
    session.refresh(staff)
    return _staff_to_public(staff)


# =============================================================================
# PRODUCTS & STOCK-IN
# =============================================================================

@app.get("/api/products", response_model=list[Product])
def list_products(session: SessionDep):
    return session.exec(select(Product).order_by(Product.id)).all()


@app.post("/api/products", response_model=Product)
def create_product(payload: ProductCreate, session: SessionDep):
    sku = _next_sku(session, payload.sku_prefix)
    product = Product(
        sku=sku,
        name=payload.name.strip(),
        category=payload.category.strip(),
        unit="แพ็ค",  # Locked to แพ็ค
        price=payload.price,
        good_stock=payload.good_stock,
        damaged_stock=0,
        opening_stock=payload.good_stock,
    )
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


@app.patch("/api/products/{product_id}", response_model=Product)
def update_product(product_id: int, payload: ProductUpdate, session: SessionDep):
    product = session.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")

    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(product, k, v)
    product.unit = "แพ็ค"
    product.updated_at = datetime.now(timezone.utc)
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


@app.get("/api/products/{product_id}/stock-ins", response_model=list[StockInRecord])
def get_product_stock_ins(product_id: int, session: SessionDep):
    return session.exec(
        select(StockInRecord)
        .where(StockInRecord.product_id == product_id)
        .order_by(StockInRecord.id.desc())
    ).all()


@app.post("/api/products/{product_id}/dispose-damaged", response_model=Product)
def dispose_damaged_stock(product_id: int, session: SessionDep):
    product = session.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")
    product.damaged_stock = 0
    product.updated_at = datetime.now(timezone.utc)
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


@app.get("/api/stock-ins", response_model=list[StockInRecord])
def list_stock_ins(session: SessionDep):
    return session.exec(select(StockInRecord).order_by(StockInRecord.id.desc())).all()


@app.post("/api/stock-ins", response_model=StockInRecord)
def create_stock_in(payload: StockInCreate, session: SessionDep):
    product = session.exec(
        select(Product).where(Product.id == payload.product_id).with_for_update()
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")

    count = len(session.exec(select(StockInRecord.id)).all()) + 1
    record = StockInRecord(
        doc_no=f"IN-256911-{count:03d}",
        received_date=date.today(),
        product_id=product.id,
        qty=payload.qty,
        created_by_name="ฝ่ายคลังสินค้า",
        note=payload.note.strip() or "รับสินค้าเข้าคลัง",
    )
    product.good_stock += payload.qty
    product.updated_at = datetime.now(timezone.utc)
    session.add(product)
    session.add(record)
    session.commit()
    session.refresh(record)
    return record


# =============================================================================
# CUSTOMERS (CRM)
# =============================================================================

@app.get("/api/customers", response_model=list[Customer])
def list_customers(session: SessionDep):
    return session.exec(select(Customer).order_by(Customer.id)).all()


@app.post("/api/customers", response_model=Customer)
def create_customer(payload: CustomerCreate, session: SessionDep):
    cust = Customer(
        name=payload.name.strip(),
        tax_id=payload.tax_id.strip(),
        branch=payload.branch.strip() or "สำนักงานใหญ่",
        vat_type=payload.vat_type,
        billing_address=payload.billing_address.strip(),
        shipping_address=(payload.shipping_address.strip() or payload.billing_address.strip()),
        contact_person=payload.contact_person.strip(),
        phone=payload.phone.strip(),
        email=payload.email.strip() or "-",
    )
    session.add(cust)
    session.commit()
    session.refresh(cust)
    return cust


# =============================================================================
# QUOTATIONS (QT) -> INVOICES (INV) -> DELIVERIES (DO) -> RECEIPTS (RC)
# =============================================================================

@app.get("/api/quotations")
def list_quotations(session: SessionDep):
    quotes = session.exec(select(Quotation).order_by(Quotation.id.desc())).all()
    return [
        {**q.model_dump(), "items": [it.model_dump() for it in q.items]}
        for q in quotes
    ]


@app.post("/api/quotations")
def create_quotation(payload: QuotationCreate, session: SessionDep):
    cust = session.get(Customer, payload.customer_id)
    if not cust:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลลูกค้า")
    if not payload.items:
        raise HTTPException(status_code=400, detail="ต้องมีรายการสินค้าอย่างน้อย 1 รายการ")

    qt_items: list[QuotationItem] = []
    raw_sum = Decimal("0.00")
    for item_in in payload.items:
        prod = session.get(Product, item_in.product_id)
        if not prod:
            raise HTTPException(status_code=404, detail=f"ไม่พบสินค้า ID {item_in.product_id}")
        line_total = prod.price * item_in.qty
        raw_sum += line_total
        qt_items.append(
            QuotationItem(
                product_id=prod.id,
                product_name=prod.name,
                qty=item_in.qty,
                unit_price=prod.price,
                total=line_total,
            )
        )

    subtotal, vat_amount, total_amount = _calc_vat(raw_sum, payload.vat_type)
    deposit = (
        (total_amount * Decimal("0.40")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if payload.payment_term == "SPLIT_DEPOSIT"
        else Decimal("0.00")
    )

    count = len(session.exec(select(Quotation.id)).all()) + 1
    qt = Quotation(
        doc_no=f"QT-256911-{count:03d}",
        po_no=_next_po_no(session),
        doc_date=date.today(),
        customer_id=cust.id,
        vat_type=payload.vat_type,
        payment_term=payload.payment_term,
        deposit_amount=deposit,
        subtotal=subtotal,
        vat_amount=vat_amount,
        total_amount=total_amount,
        status="PENDING",
    )
    session.add(qt)
    session.flush()
    for it in qt_items:
        it.quotation_id = qt.id
        session.add(it)
    session.commit()
    session.refresh(qt)
    return {**qt.model_dump(), "items": [it.model_dump() for it in qt.items]}


@app.post("/api/quotations/{qt_id}/cancel")
def cancel_quotation(qt_id: int, session: SessionDep):
    qt = session.get(Quotation, qt_id)
    if not qt:
        raise HTTPException(status_code=404, detail="ไม่พบใบเสนอราคา")
    if qt.status != "PENDING":
        raise HTTPException(status_code=400, detail="ยกเลิกได้เฉพาะใบเสนอราคาที่รออนุมัติเท่านั้น")
    qt.status = "CANCELLED"
    session.add(qt)
    session.commit()
    return {"ok": True, "doc_no": qt.doc_no, "status": qt.status}


@app.post("/api/quotations/{qt_id}/convert")
def convert_quotation_to_invoice(qt_id: int, session: SessionDep):
    qt = session.get(Quotation, qt_id)
    if not qt:
        raise HTTPException(status_code=404, detail="ไม่พบใบเสนอราคา")
    if qt.status != "PENDING":
        raise HTTPException(status_code=400, detail="ไม่สามารถแปลงใบเสนอราคาที่ไม่อยู่ในสถานะรออนุมัติ")

    cust = session.get(Customer, qt.customer_id)
    days_map = {"FULL_PREPAID": 7, "SPLIT_DEPOSIT": 14, "CREDIT_POSTPAID": 30}
    due = date.today() + timedelta(days=days_map.get(qt.payment_term, 30))
    count = len(session.exec(select(Invoice.id)).all()) + 1

    inv = Invoice(
        doc_no=f"INV-256911-{count:03d}",
        quotation_id=qt.id,
        quotation_doc_no=qt.doc_no,
        po_no=qt.po_no,
        customer_id=qt.customer_id,
        customer_name=cust.name if cust else "-",
        vat_type=qt.vat_type,
        payment_term=qt.payment_term,
        deposit_amount=qt.deposit_amount,
        discount_amount=qt.discount_amount,
        subtotal=qt.subtotal,
        vat_amount=qt.vat_amount,
        total_amount=qt.total_amount,
        paid_amount=Decimal("0.00"),
        remaining_balance=qt.total_amount,
        payment_status="UNPAID",
        delivery_status="NOT_SHIPPED",
        doc_date=date.today(),
        due_date=due,
    )
    qt.status = "CONVERTED"
    session.add(qt)
    session.add(inv)
    session.flush()

    for it in qt.items:
        session.add(
            InvoiceItem(
                invoice_id=inv.id,
                product_id=it.product_id,
                product_name=it.product_name,
                qty_ordered=it.qty,
                qty_delivered=0,
                unit_price=it.unit_price,
                total=it.total,
            )
        )
    session.commit()
    session.refresh(inv)
    return {**inv.model_dump(), "items": [it.model_dump() for it in inv.items]}


@app.get("/api/invoices")
def list_invoices(session: SessionDep):
    invs = session.exec(select(Invoice).order_by(Invoice.id.desc())).all()
    return [{**i.model_dump(), "items": [it.model_dump() for it in i.items]} for i in invs]


@app.get("/api/deliveries")
def list_deliveries(session: SessionDep):
    slips = session.exec(select(DeliverySlip).order_by(DeliverySlip.id.desc())).all()
    return [{**d.model_dump(), "items": [it.model_dump() for it in d.items]} for d in slips]


@app.post("/api/deliveries")
def create_delivery_slip(payload: DeliveryCreate, session: SessionDep):
    inv = session.get(Invoice, payload.invoice_id)
    if not inv or not inv.items:
        raise HTTPException(status_code=404, detail="ไม่พบใบแจ้งหนี้")

    inv_item = inv.items[0]
    prod = session.exec(
        select(Product).where(Product.id == inv_item.product_id).with_for_update()
    ).first()
    if not prod or payload.qty_shipped > prod.good_stock:
        raise HTTPException(
            status_code=400,
            detail=f"สต็อกพร้อมขายไม่เพียงพอ (คงเหลือ {prod.good_stock if prod else 0} แพ็ค)",
        )

    # Single Point of Stock Deduction
    prod.good_stock -= payload.qty_shipped
    inv_item.qty_delivered += payload.qty_shipped
    is_full = inv_item.qty_delivered >= inv_item.qty_ordered
    has_prev = session.exec(
        select(DeliverySlip.id).where(DeliverySlip.invoice_id == inv.id)
    ).first() is not None
    slip_type = "BACKORDER" if has_prev else ("NORMAL" if is_full else "PARTIAL")
    inv.delivery_status = "SHIPPED" if is_full else "PARTIAL_SHIPPED"

    cust = session.get(Customer, inv.customer_id)
    count = len(session.exec(select(DeliverySlip.id)).all()) + 1
    slip = DeliverySlip(
        doc_no=f"DO-256911-{count:03d}",
        invoice_id=inv.id,
        invoice_doc_no=inv.doc_no,
        customer_id=inv.customer_id,
        customer_name=inv.customer_name,
        po_no=inv.po_no,
        shipping_address=(cust.shipping_address if cust else "ตามที่อยู่จดทะเบียน ภ.พ.20"),
        contact_person=(cust.contact_person if cust else inv.customer_name),
        contact_phone=(cust.phone if cust else "-"),
        doc_date=date.today(),
        slip_type=slip_type,
        status="ACCEPTED",
    )
    session.add(prod)
    session.add(inv_item)
    session.add(inv)
    session.add(slip)
    session.flush()

    session.add(
        DeliverySlipItem(
            delivery_slip_id=slip.id,
            product_id=prod.id,
            product_name=prod.name,
            qty_shipped=payload.qty_shipped,
            qty_accepted=payload.qty_shipped,
            qty_damaged=0,
        )
    )
    session.commit()
    session.refresh(slip)
    return {**slip.model_dump(), "items": [it.model_dump() for it in slip.items]}


@app.post("/api/deliveries/{del_id}/damage")
def report_transit_damage(del_id: int, payload: TransitDamageRequest, session: SessionDep):
    slip = session.get(DeliverySlip, del_id)
    if not slip or not slip.items:
        raise HTTPException(status_code=404, detail="ไม่พบใบส่งของ")
    item = slip.items[0]
    damaged_qty = item.qty_shipped - payload.qty_accepted
    if damaged_qty <= 0:
        raise HTTPException(status_code=400, detail="จำนวนรับจริงต้องน้อยกว่าจำนวนที่ส่งมอบ")

    prod = session.exec(
        select(Product).where(Product.id == item.product_id).with_for_update()
    ).first()
    if prod:
        prod.damaged_stock += damaged_qty
        session.add(prod)

    item.qty_accepted = payload.qty_accepted
    item.qty_damaged = damaged_qty
    slip.status = "DAMAGED_REPORTED"
    session.add(item)
    session.add(slip)
    session.commit()
    return {"ok": True, "damaged_qty": damaged_qty}


@app.post("/api/deliveries/{del_id}/claim")
def issue_claim_delivery(del_id: int, session: SessionDep):
    old_slip = session.get(DeliverySlip, del_id)
    if not old_slip or not old_slip.items:
        raise HTTPException(status_code=404, detail="ไม่พบใบส่งของ")
    item = old_slip.items[0]
    prod = session.exec(
        select(Product).where(Product.id == item.product_id).with_for_update()
    ).first()
    if not prod or prod.good_stock < item.qty_damaged:
        raise HTTPException(status_code=400, detail="สต็อกพร้อมขายไม่เพียงพอสำหรับส่งล็อตเคลม")

    prod.good_stock -= item.qty_damaged
    old_slip.status = "ACCEPTED"
    count = len(session.exec(select(DeliverySlip.id)).all()) + 1
    claim_slip = DeliverySlip(
        doc_no=f"DO-256911-{count:03d}",
        invoice_id=old_slip.invoice_id,
        invoice_doc_no=old_slip.invoice_doc_no,
        customer_id=old_slip.customer_id,
        customer_name=old_slip.customer_name,
        po_no=old_slip.po_no,
        shipping_address=old_slip.shipping_address,
        contact_person=old_slip.contact_person,
        contact_phone=old_slip.contact_phone,
        doc_date=date.today(),
        slip_type="CLAIM",
        status="ACCEPTED",
    )
    session.add(prod)
    session.add(old_slip)
    session.add(claim_slip)
    session.flush()
    session.add(
        DeliverySlipItem(
            delivery_slip_id=claim_slip.id,
            product_id=prod.id,
            product_name=prod.name,
            qty_shipped=item.qty_damaged,
            qty_accepted=item.qty_damaged,
            qty_damaged=0,
        )
    )
    session.commit()
    session.refresh(claim_slip)
    return {**claim_slip.model_dump(), "items": [it.model_dump() for it in claim_slip.items]}


@app.get("/api/receipts", response_model=list[Receipt])
def list_receipts(session: SessionDep):
    return session.exec(select(Receipt).order_by(Receipt.id.desc())).all()


@app.post("/api/receipts", response_model=Receipt)
def create_receipt(payload: ReceiptCreate, session: SessionDep):
    inv = session.get(Invoice, payload.invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="ไม่พบใบแจ้งหนี้")
    if payload.amount_paid > inv.remaining_balance:
        raise HTTPException(status_code=400, detail="ยอดรับชำระเกินยอดค้างชำระ")

    inv.paid_amount += payload.amount_paid
    inv.remaining_balance = max(Decimal("0.00"), inv.total_amount - inv.paid_amount)
    inv.payment_status = "PAID" if inv.remaining_balance == Decimal("0.00") else "PARTIAL"

    installment_no = (
        len(session.exec(select(Receipt.id).where(Receipt.invoice_id == inv.id)).all()) + 1
    )
    count = len(session.exec(select(Receipt.id)).all()) + 1
    receipt = Receipt(
        doc_no=f"RC-256911-{count:03d}",
        invoice_id=inv.id,
        invoice_doc_no=inv.doc_no,
        customer_name=inv.customer_name,
        installment_no=installment_no,
        amount_paid=payload.amount_paid,
        payment_method=payload.payment_method,
        slip_ref=payload.slip_ref.strip() or f"KBANK-TRF-{int(datetime.now().timestamp())}",
        doc_date=date.today(),
    )
    session.add(inv)
    session.add(receipt)
    session.commit()
    session.refresh(receipt)
    return receipt
