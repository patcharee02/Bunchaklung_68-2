from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
import os
import re
import bcrypt
import jwt
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from sqlmodel import select

from .database import SessionDep, create_db_and_tables
from .models import (
    ConvertQuotationRequest,
    Customer,
    CustomerCreate,
    DamagedResolveRequest,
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
    title="Nongmook ERP API",
    description="Backend API for Nongmook B2B Wholesale & Inventory System (FastAPI + SQLModel + PostgreSQL)",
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


@app.get("/")
def root():
    return {
        "service": "Nongmook Stationery ERP API",
        "status": "running",
        "docs": "/docs",
        "frontend_docker": "http://localhost:9000",
        "frontend_dev": "http://localhost:5173",
    }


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


@app.get("/api/auth/me", response_model=StaffPublic)
def get_current_staff(session: SessionDep, authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="กรุณาเข้าสู่ระบบ")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        staff_id = int(payload.get("sub", 0))
    except Exception:
        raise HTTPException(status_code=401, detail="Token ไม่ถูกต้องหรือหมดอายุ")

    staff = session.get(StaffUser, staff_id)
    if not staff or not staff.active:
        raise HTTPException(status_code=401, detail="ไม่พบบัญชีพนักงานหรือบัญชีถูกระงับ")
    return _staff_to_public(staff)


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

    staff.permissions.clear()
    session.flush()

    for view_key in dict.fromkeys(payload.allowed_views):
        staff.permissions.append(StaffPermission(staff_id=staff.id, view_key=view_key))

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
def dispose_damaged_stock(
    product_id: int,
    session: SessionDep,
    payload: DamagedResolveRequest | None = None,
):
    product = session.exec(
        select(Product).where(Product.id == product_id).with_for_update()
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")

    if payload is None:
        return_qty = 0
        dispose_qty = product.damaged_stock
    else:
        return_qty = payload.return_to_good_qty
        dispose_qty = payload.dispose_qty

    total_resolve = return_qty + dispose_qty
    if total_resolve <= 0:
        raise HTTPException(
            status_code=400,
            detail="กรุณาระบุจำนวนที่นำกลับเข้าคลังหรือเคลียร์ทิ้งอย่างน้อย 1 แพ็ค",
        )
    if total_resolve > product.damaged_stock:
        raise HTTPException(
            status_code=400,
            detail=f"จำนวนรวมเกินกว่ายอดสินค้าชำรุดคงเหลือ ({product.damaged_stock} แพ็ค)",
        )

    product.damaged_stock -= total_resolve
    product.good_stock += return_qty
    product.updated_at = datetime.now(timezone.utc)
    session.add(product)

    if return_qty > 0:
        count = len(session.exec(select(StockInRecord.id)).all()) + 1
        session.add(
            StockInRecord(
                doc_no=f"IN-256911-{count:03d}",
                received_date=date.today(),
                product_id=product.id,
                qty=return_qty,
                created_by_name="ฝ่ายคลังสินค้า",
                note="คัดแยกจากคลังชำรุดกลับเข้าคลังพร้อมขาย",
            )
        )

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
def convert_quotation_to_invoice(
    qt_id: int,
    session: SessionDep,
    payload: ConvertQuotationRequest | None = None,
):
    qt = session.get(Quotation, qt_id)
    if not qt:
        raise HTTPException(status_code=404, detail="ไม่พบใบเสนอราคา")
    if qt.status != "PENDING":
        raise HTTPException(status_code=400, detail="ไม่สามารถแปลงใบเสนอราคาที่ไม่อยู่ในสถานะรออนุมัติ")

    cust = session.get(Customer, qt.customer_id)
    chosen_term = payload.payment_term if payload else qt.payment_term
    days_map = {"FULL_PREPAID": 7, "SPLIT_DEPOSIT": 14, "CREDIT_POSTPAID": 30}
    due = date.today() + timedelta(days=days_map.get(chosen_term, 30))
    deposit = (
        (qt.total_amount * Decimal("0.40")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if chosen_term == "SPLIT_DEPOSIT"
        else Decimal("0.00")
    )
    count = len(session.exec(select(Invoice.id)).all()) + 1

    inv = Invoice(
        doc_no=f"INV-256911-{count:03d}",
        quotation_id=qt.id,
        quotation_doc_no=qt.doc_no,
        po_no=qt.po_no,
        customer_id=qt.customer_id,
        customer_name=cust.name if cust else "-",
        vat_type=qt.vat_type,
        payment_term=chosen_term,
        deposit_amount=deposit,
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


@app.patch("/api/invoices/{inv_id}/payment-term")
def update_invoice_payment_term(
    inv_id: int,
    payload: ConvertQuotationRequest,
    session: SessionDep,
):
    inv = session.get(Invoice, inv_id)
    if not inv:
        raise HTTPException(status_code=404, detail="ไม่พบใบแจ้งหนี้")
    if inv.payment_status != "UNPAID":
        raise HTTPException(status_code=400, detail="เปลี่ยนวิธีชำระได้เฉพาะใบแจ้งหนี้ที่ยังไม่รับชำระเงินเท่านั้น")

    days_map = {"FULL_PREPAID": 7, "SPLIT_DEPOSIT": 14, "CREDIT_POSTPAID": 30}
    inv.payment_term = payload.payment_term
    inv.due_date = inv.doc_date + timedelta(days=days_map.get(payload.payment_term, 30))
    inv.deposit_amount = (
        (inv.total_amount * Decimal("0.40")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if payload.payment_term == "SPLIT_DEPOSIT"
        else Decimal("0.00")
    )
    session.add(inv)
    session.commit()
    session.refresh(inv)
    return {**inv.model_dump(), "items": [it.model_dump() for it in inv.items]}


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


# =============================================================================
# REPORTS: MONTHLY SALES & YEAR-OVER-YEAR COMPARISON
# =============================================================================

@app.get("/api/reports/sales-summary")
def get_sales_summary(session: SessionDep, year: int | None = None):
    target_year = year or date.today().year
    prev_year = target_year - 1
    month_names = [
        "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
        "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
    ]

    receipts = session.exec(select(Receipt)).all()

    cur_monthly = {m: Decimal("0.00") for m in range(1, 13)}
    prev_monthly = {m: Decimal("0.00") for m in range(1, 13)}
    cur_counts = {m: 0 for m in range(1, 13)}
    yearly_totals: dict[int, dict] = {}

    for r in receipts:
        y = r.doc_date.year
        m = r.doc_date.month
        if y not in yearly_totals:
            yearly_totals[y] = {"year": y, "total_sales": Decimal("0.00"), "receipt_count": 0}
        yearly_totals[y]["total_sales"] += r.amount_paid
        yearly_totals[y]["receipt_count"] += 1

        if y == target_year:
            cur_monthly[m] += r.amount_paid
            cur_counts[m] += 1
        elif y == prev_year:
            prev_monthly[m] += r.amount_paid

    cur_total = sum(cur_monthly.values(), Decimal("0.00"))
    prev_total = sum(prev_monthly.values(), Decimal("0.00"))
    yoy_growth = (
        float(((cur_total - prev_total) / prev_total * 100).quantize(Decimal("0.1")))
        if prev_total > 0
        else None
    )

    return {
        "year": target_year,
        "previous_year": prev_year,
        "current_year_total": cur_total,
        "previous_year_total": prev_total,
        "yoy_growth_percent": yoy_growth,
        "monthly_sales": [
            {
                "month": m,
                "month_name": month_names[m - 1],
                "current_year_total": cur_monthly[m],
                "previous_year_total": prev_monthly[m],
                "receipt_count": cur_counts[m],
            }
            for m in range(1, 13)
        ],
        "yearly_comparison": sorted(yearly_totals.values(), key=lambda x: x["year"], reverse=True),
    }


@app.get("/api/reports/stock-movement")
def get_stock_movement_report(
    session: SessionDep,
    year: int | None = None,
    month: int | None = None,
):
    target_year = year or date.today().year
    target_month = month if (month is not None and 1 <= month <= 12) else None

    if target_month is not None:
        period_start = date(target_year, target_month, 1)
        next_period_start = (
            date(target_year + 1, 1, 1)
            if target_month == 12
            else date(target_year, target_month + 1, 1)
        )
    else:
        period_start = date(target_year, 1, 1)
        next_period_start = date(target_year + 1, 1, 1)

    products = session.exec(select(Product).order_by(Product.id)).all()
    stock_ins = session.exec(select(StockInRecord).order_by(StockInRecord.id.desc())).all()
    deliveries = session.exec(select(DeliverySlip).order_by(DeliverySlip.id.desc())).all()

    prod_map = {p.id: p for p in products}
    in_before: dict[int, int] = {p.id: 0 for p in products}
    out_before: dict[int, int] = {p.id: 0 for p in products}
    in_period: dict[int, int] = {p.id: 0 for p in products}
    out_period: dict[int, int] = {p.id: 0 for p in products}
    movements: list[dict] = []

    for s in stock_ins:
        if s.received_date < period_start:
            in_before[s.product_id] = in_before.get(s.product_id, 0) + s.qty
        elif period_start <= s.received_date < next_period_start:
            in_period[s.product_id] = in_period.get(s.product_id, 0) + s.qty
            prod = prod_map.get(s.product_id)
            movements.append({
                "date": str(s.received_date),
                "doc_no": s.doc_no,
                "movement_type": "รับเข้า (IN)",
                "product_id": s.product_id,
                "sku": prod.sku if prod else "-",
                "product_name": prod.name if prod else f"Product #{s.product_id}",
                "qty_in": s.qty,
                "qty_out": 0,
                "note": s.note or s.created_by_name,
            })

    for d in deliveries:
        for it in d.items:
            if d.doc_date < period_start:
                out_before[it.product_id] = out_before.get(it.product_id, 0) + it.qty_shipped
            elif period_start <= d.doc_date < next_period_start:
                out_period[it.product_id] = out_period.get(it.product_id, 0) + it.qty_shipped
                prod = prod_map.get(it.product_id)
                movements.append({
                    "date": str(d.doc_date),
                    "doc_no": d.doc_no,
                    "movement_type": f"จ่ายออก ({d.slip_type})",
                    "product_id": it.product_id,
                    "sku": prod.sku if prod else "-",
                    "product_name": it.product_name,
                    "qty_in": 0,
                    "qty_out": it.qty_shipped,
                    "note": f"ส่งมอบ: {d.customer_name} ({d.invoice_doc_no})",
                })

    movements.sort(key=lambda x: (x["date"], x["doc_no"]), reverse=True)

    summary = []
    total_stock_value = Decimal("0.00")
    total_opening_qty = 0
    total_closing_qty = 0
    for p in products:
        opening_bal = max(0, p.opening_stock + in_before.get(p.id, 0) - out_before.get(p.id, 0))
        p_in = in_period.get(p.id, 0)
        p_out = out_period.get(p.id, 0)
        closing_bal = max(0, opening_bal + p_in - p_out)
        val = (p.price * closing_bal).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        total_stock_value += val
        total_opening_qty += opening_bal
        total_closing_qty += closing_bal
        summary.append({
            "product_id": p.id,
            "sku": p.sku,
            "name": p.name,
            "category": p.category,
            "unit": p.unit,
            "price": p.price,
            "opening_stock": opening_bal,
            "total_in": p_in,
            "total_out": p_out,
            "closing_stock": closing_bal,
            "good_stock": p.good_stock,
            "damaged_stock": p.damaged_stock,
            "stock_value": val,
        })

    return {
        "year": target_year,
        "month": target_month,
        "total_stock_value": total_stock_value,
        "total_opening_qty": total_opening_qty,
        "total_in_qty": sum(in_period.values()),
        "total_out_qty": sum(out_period.values()),
        "total_closing_qty": total_closing_qty,
        "total_damaged_qty": sum(p.damaged_stock for p in products),
        "summary": summary,
        "movements": movements,
    }


@app.get("/api/reports/export-excel")
def export_reports_excel(
    session: SessionDep,
    year: int | None = None,
    month: int | None = None,
):
    target_year = year or date.today().year
    summary = get_sales_summary(session=session, year=target_year)
    stock_report = get_stock_movement_report(session=session, year=target_year, month=month)

    wb = Workbook()

    # Sheet 1: ยอดขายรายเดือน & YoY
    ws1 = wb.active
    ws1.title = "1_ยอดขาย_YoY"
    ws1.append([
        "เดือน",
        f"ยอดขายปี {target_year} (บาท)",
        f"ยอดขายปี {target_year - 1} (บาท)",
        "ผลต่างรายปี (บาท)",
        f"จำนวนใบเสร็จ ({target_year})",
    ])
    for row in summary["monthly_sales"]:
        cur_val = float(row["current_year_total"])
        prev_val = float(row["previous_year_total"])
        ws1.append([row["month_name"], cur_val, prev_val, cur_val - prev_val, row["receipt_count"]])

    # Sheet 2: สรุปยอดคงเหลือและเคลื่อนไหวสต็อกรายสินค้า
    ws2 = wb.create_sheet("2_สรุปสต็อก_In_Out")
    ws2.append([
        "SKU", "ชื่อสินค้า", "หมวดหมู่", "หน่วยนับ", "ราคาส่ง",
        "ยอดยกมาต้นงวด", "รับเข้าในงวด (+)", "จ่ายออกในงวด (-)", "คงเหลือปลายงวด", "ชำรุดปัจจุบัน", "มูลค่าคงเหลือปลายงวด (บาท)",
    ])
    for row in stock_report["summary"]:
        ws2.append([
            row["sku"],
            row["name"],
            row["category"],
            row["unit"],
            float(row["price"]),
            row["opening_stock"],
            row["total_in"],
            row["total_out"],
            row["closing_stock"],
            row["damaged_stock"],
            float(row["stock_value"]),
        ])

    # Sheet 3: ประวัติสต็อกมูฟเมนต์รายรายการ (Stock Card)
    ws3 = wb.create_sheet("3_สต็อกมูฟเมนต์_รายวัน")
    ws3.append(["วันที่", "เลขที่เอกสาร", "ประเภท", "SKU", "ชื่อสินค้า", "รับเข้า (+)", "จ่ายออก (-)", "หมายเหตุ / ลูกค้า"])
    for mv in stock_report["movements"]:
        ws3.append([
            mv["date"],
            mv["doc_no"],
            mv["movement_type"],
            mv["sku"],
            mv["product_name"],
            mv["qty_in"],
            mv["qty_out"],
            mv["note"],
        ])

    # Sheet 4: ลูกหนี้ค้างชำระ
    ws4 = wb.create_sheet("4_ลูกหนี้ค้างชำระ")
    ws4.append(["เลขที่ INV", "PO ลูกค้า", "ลูกค้าองค์กร", "วันที่", "ครบกำหนด", "ยอดรวม", "ชำระแล้ว", "ค้างชำระ", "สถานะชำระ"])
    for inv in session.exec(select(Invoice).order_by(Invoice.id.desc())).all():
        ws4.append([
            inv.doc_no,
            inv.po_no,
            inv.customer_name,
            str(inv.doc_date),
            str(inv.due_date),
            float(inv.total_amount),
            float(inv.paid_amount),
            float(inv.remaining_balance),
            inv.payment_status,
        ])

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"nongmook_reports_{target_year}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
