from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Literal
from sqlmodel import Field, Relationship, SQLModel


# =============================================================================
# 1. STAFF & RBAC PERMISSIONS
# =============================================================================

class StaffUser(SQLModel, table=True):
    __tablename__ = "staff_users"

    id: int | None = Field(default=None, primary_key=True)
    name: str
    username: str = Field(unique=True, index=True)
    password_hash: str
    role: str = Field(default="WAREHOUSE")  # ADMIN | WAREHOUSE | SALES
    role_name: str
    active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    permissions: list["StaffPermission"] = Relationship(
        back_populates="staff", sa_relationship_kwargs={"cascade": "all, delete-orphan"}
    )


class StaffPermission(SQLModel, table=True):
    __tablename__ = "staff_permissions"

    id: int | None = Field(default=None, primary_key=True)
    staff_id: int = Field(foreign_key="staff_users.id", index=True)
    view_key: str

    staff: StaffUser | None = Relationship(back_populates="permissions")


# =============================================================================
# 2. PRODUCTS & STOCK-IN HISTORY
# =============================================================================

class Product(SQLModel, table=True):
    __tablename__ = "products"

    id: int | None = Field(default=None, primary_key=True)
    sku: str = Field(unique=True, index=True)
    name: str = Field(index=True)
    category: str
    unit: str = Field(default="แพ็ค")
    price: Decimal = Field(max_digits=12, decimal_places=2)
    good_stock: int = Field(default=0, ge=0)
    damaged_stock: int = Field(default=0, ge=0)
    opening_stock: int = Field(default=0, ge=0)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    stock_ins: list["StockInRecord"] = Relationship(back_populates="product")


class StockInRecord(SQLModel, table=True):
    __tablename__ = "stock_ins"

    id: int | None = Field(default=None, primary_key=True)
    doc_no: str = Field(unique=True, index=True)
    received_date: date = Field(default_factory=date.today)
    product_id: int = Field(foreign_key="products.id", index=True)
    qty: int = Field(gt=0)
    created_by_id: int | None = Field(default=None, foreign_key="staff_users.id")
    created_by_name: str = Field(default="ฝ่ายคลังสินค้า")
    note: str = Field(default="")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    product: Product | None = Relationship(back_populates="stock_ins")


# =============================================================================
# 3. CUSTOMERS (CRM - ภ.พ.20)
# =============================================================================

class Customer(SQLModel, table=True):
    __tablename__ = "customers"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    tax_id: str
    branch: str = Field(default="สำนักงานใหญ่")
    vat_type: str = Field(default="EXCLUDE")  # EXCLUDE | INCLUDE | NONE
    billing_address: str
    shipping_address: str
    contact_person: str
    phone: str
    email: str = Field(default="-")
    total_spend: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# =============================================================================
# 4. QUOTATIONS (QT)
# =============================================================================

class Quotation(SQLModel, table=True):
    __tablename__ = "quotations"

    id: int | None = Field(default=None, primary_key=True)
    doc_no: str = Field(unique=True, index=True)
    po_no: str = Field(unique=True, index=True)
    doc_date: date = Field(default_factory=date.today)
    customer_id: int = Field(foreign_key="customers.id", index=True)
    created_by_id: int | None = Field(default=None, foreign_key="staff_users.id")
    vat_type: str = Field(default="EXCLUDE")
    payment_term: str = Field(default="FULL_PREPAID")
    deposit_amount: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    discount_amount: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    subtotal: Decimal = Field(max_digits=12, decimal_places=2)
    vat_amount: Decimal = Field(max_digits=12, decimal_places=2)
    total_amount: Decimal = Field(max_digits=12, decimal_places=2)
    status: str = Field(default="PENDING")  # PENDING | CONVERTED | CANCELLED
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    items: list["QuotationItem"] = Relationship(
        back_populates="quotation", sa_relationship_kwargs={"cascade": "all, delete-orphan"}
    )


class QuotationItem(SQLModel, table=True):
    __tablename__ = "quotation_items"

    id: int | None = Field(default=None, primary_key=True)
    quotation_id: int = Field(foreign_key="quotations.id", index=True)
    product_id: int = Field(foreign_key="products.id")
    product_name: str
    qty: int = Field(gt=0)
    unit_price: Decimal = Field(max_digits=12, decimal_places=2)
    total: Decimal = Field(max_digits=12, decimal_places=2)

    quotation: Quotation | None = Relationship(back_populates="items")


# =============================================================================
# 5. INVOICES (INV)
# =============================================================================

class Invoice(SQLModel, table=True):
    __tablename__ = "invoices"

    id: int | None = Field(default=None, primary_key=True)
    doc_no: str = Field(unique=True, index=True)
    quotation_id: int = Field(foreign_key="quotations.id", unique=True)
    quotation_doc_no: str
    po_no: str
    customer_id: int = Field(foreign_key="customers.id", index=True)
    customer_name: str
    vat_type: str
    payment_term: str
    deposit_amount: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    discount_amount: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    subtotal: Decimal = Field(max_digits=12, decimal_places=2)
    vat_amount: Decimal = Field(max_digits=12, decimal_places=2)
    total_amount: Decimal = Field(max_digits=12, decimal_places=2)
    paid_amount: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)
    remaining_balance: Decimal = Field(max_digits=12, decimal_places=2)
    payment_status: str = Field(default="UNPAID")  # UNPAID | PARTIAL | PAID
    delivery_status: str = Field(default="NOT_SHIPPED")  # NOT_SHIPPED | PARTIAL_SHIPPED | SHIPPED
    doc_date: date = Field(default_factory=date.today)
    due_date: date
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    items: list["InvoiceItem"] = Relationship(
        back_populates="invoice", sa_relationship_kwargs={"cascade": "all, delete-orphan"}
    )


class InvoiceItem(SQLModel, table=True):
    __tablename__ = "invoice_items"

    id: int | None = Field(default=None, primary_key=True)
    invoice_id: int = Field(foreign_key="invoices.id", index=True)
    product_id: int = Field(foreign_key="products.id")
    product_name: str
    qty_ordered: int = Field(gt=0)
    qty_delivered: int = Field(default=0, ge=0)
    unit_price: Decimal = Field(max_digits=12, decimal_places=2)
    total: Decimal = Field(max_digits=12, decimal_places=2)

    invoice: Invoice | None = Relationship(back_populates="items")


# =============================================================================
# 6. DELIVERY SLIPS (DO) & RECEIPTS (RC)
# =============================================================================

class DeliverySlip(SQLModel, table=True):
    __tablename__ = "delivery_slips"

    id: int | None = Field(default=None, primary_key=True)
    doc_no: str = Field(unique=True, index=True)
    invoice_id: int = Field(foreign_key="invoices.id", index=True)
    invoice_doc_no: str
    customer_id: int = Field(foreign_key="customers.id")
    customer_name: str
    created_by_id: int | None = Field(default=None, foreign_key="staff_users.id")
    po_no: str
    shipping_address: str
    contact_person: str
    contact_phone: str
    doc_date: date = Field(default_factory=date.today)
    slip_type: str = Field(default="NORMAL")  # NORMAL | PARTIAL | BACKORDER | CLAIM
    status: str = Field(default="ACCEPTED")  # ACCEPTED | DAMAGED_REPORTED
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    items: list["DeliverySlipItem"] = Relationship(
        back_populates="delivery_slip", sa_relationship_kwargs={"cascade": "all, delete-orphan"}
    )


class DeliverySlipItem(SQLModel, table=True):
    __tablename__ = "delivery_slip_items"

    id: int | None = Field(default=None, primary_key=True)
    delivery_slip_id: int = Field(foreign_key="delivery_slips.id", index=True)
    product_id: int = Field(foreign_key="products.id")
    product_name: str
    qty_shipped: int = Field(gt=0)
    qty_accepted: int = Field(ge=0)
    qty_damaged: int = Field(default=0, ge=0)

    delivery_slip: DeliverySlip | None = Relationship(back_populates="items")


class Receipt(SQLModel, table=True):
    __tablename__ = "receipts"

    id: int | None = Field(default=None, primary_key=True)
    doc_no: str = Field(unique=True, index=True)
    invoice_id: int = Field(foreign_key="invoices.id", index=True)
    invoice_doc_no: str
    customer_name: str
    created_by_id: int | None = Field(default=None, foreign_key="staff_users.id")
    installment_no: int = Field(default=1, ge=1)
    amount_paid: Decimal = Field(max_digits=12, decimal_places=2)
    payment_method: str
    slip_ref: str
    doc_date: date = Field(default_factory=date.today)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# =============================================================================
# 7. API REQUEST / RESPONSE SCHEMAS (SQLModel)
# =============================================================================

class LoginRequest(SQLModel):
    username: str
    password: str


class StaffPublic(SQLModel):
    id: int
    name: str
    username: str
    role: str
    role_name: str
    active: bool
    allowed_views: list[str]


class StaffCreate(SQLModel):
    name: str
    username: str
    password: str
    role: Literal["ADMIN", "WAREHOUSE", "SALES"]


class StaffPermissionsUpdate(SQLModel):
    role: Literal["ADMIN", "WAREHOUSE", "SALES"]
    allowed_views: list[str]


class ProductCreate(SQLModel):
    sku_prefix: Literal["ST-BK", "ST-PP", "ST-PN", "ST-OF"]
    name: str
    category: str
    price: Decimal = Field(gt=0)
    good_stock: int = Field(default=0, ge=0)


class ProductUpdate(SQLModel):
    name: str | None = None
    category: str | None = None
    price: Decimal | None = Field(default=None, gt=0)
    good_stock: int | None = Field(default=None, ge=0)
    damaged_stock: int | None = Field(default=None, ge=0)


class StockInCreate(SQLModel):
    product_id: int
    qty: int = Field(gt=0)
    note: str = ""


class CustomerCreate(SQLModel):
    name: str
    tax_id: str
    branch: str = "สำนักงานใหญ่"
    vat_type: Literal["EXCLUDE", "INCLUDE", "NONE"] = "EXCLUDE"
    billing_address: str
    shipping_address: str = ""
    contact_person: str
    phone: str
    email: str = "-"


class QuotationItemCreate(SQLModel):
    product_id: int
    qty: int = Field(gt=0)


class QuotationCreate(SQLModel):
    customer_id: int
    vat_type: Literal["EXCLUDE", "INCLUDE", "NONE"] = "EXCLUDE"
    payment_term: Literal["FULL_PREPAID", "SPLIT_DEPOSIT", "CREDIT_POSTPAID"] = "FULL_PREPAID"
    items: list[QuotationItemCreate]


class ConvertQuotationRequest(SQLModel):
    payment_term: Literal["FULL_PREPAID", "SPLIT_DEPOSIT", "CREDIT_POSTPAID"] = "FULL_PREPAID"


class DeliveryCreate(SQLModel):
    invoice_id: int
    qty_shipped: int = Field(gt=0)


class TransitDamageRequest(SQLModel):
    qty_accepted: int = Field(ge=0)


class ReceiptCreate(SQLModel):
    invoice_id: int
    amount_paid: Decimal = Field(gt=0)
    payment_method: str
    slip_ref: str = ""


class DamagedResolveRequest(SQLModel):
    return_to_good_qty: int = Field(default=0, ge=0)
    dispose_qty: int = Field(default=0, ge=0)
