from datetime import date
from decimal import Decimal
import bcrypt
from sqlmodel import Session, select
from .database import engine
from .models import Customer, Product, StaffPermission, StaffUser, StockInRecord

ROLE_DEFAULT_VIEWS: dict[str, list[str]] = {
    "ADMIN": [
        "dashboard",
        "inventory",
        "damaged",
        "stockin",
        "customers",
        "quotation",
        "invoice",
        "delivery",
        "receipt",
        "reports",
        "staff",
    ],
    "WAREHOUSE": ["inventory", "damaged", "stockin", "delivery", "reports"],
    "SALES": ["dashboard", "inventory", "customers", "quotation", "invoice", "receipt", "reports"],
}


def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def seed_initial_data() -> None:
    with Session(engine) as session:
        existing_staff = session.exec(select(StaffUser)).first()
        if existing_staff:
            return

        staff_seed = [
            ("คุณบัญชา มีทรัพย์ (เจ้าของร้าน)", "admin", "1234", "ADMIN", "เจ้าของร้าน (Admin)"),
            ("สมศักดิ์ คลังมั่น", "wh_staff1", "1234", "WAREHOUSE", "ฝ่ายคลังสินค้า (Warehouse)"),
            ("วิไลวรรณ ขายเก่ง", "sales_staff1", "1234", "SALES", "ฝ่ายขายและเอกสาร (Sales)"),
        ]

        for name, username, pwd, role, role_name in staff_seed:
            staff = StaffUser(
                name=name,
                username=username,
                password_hash=hash_password(pwd),
                role=role,
                role_name=role_name,
                active=True,
            )
            session.add(staff)
            session.flush()
            for view_key in ROLE_DEFAULT_VIEWS[role]:
                session.add(StaffPermission(staff_id=staff.id, view_key=view_key))

        products_seed = [
            Product(
                sku="ST-BK-001",
                name="สมุดรายงาน A4 มีเส้น 70g (แพ็ก 10 เล่ม)",
                category="สมุด/หนังสือ",
                unit="แพ็ค",
                price=Decimal("280.00"),
                good_stock=120,
                damaged_stock=0,
                opening_stock=100,
            ),
            Product(
                sku="ST-PN-002",
                name="ปากกาลูกลื่นน้ำเงิน 0.5 มม. (กล่อง 50 ด้าม)",
                category="เครื่องเขียน/ปากกา",
                unit="แพ็ค",
                price=Decimal("350.00"),
                good_stock=55,
                damaged_stock=5,
                opening_stock=60,
            ),
            Product(
                sku="ST-OF-003",
                name="แฟ้มห่วง 2 นิ้ว สันกว้าง (แพ็ก 6 ชิ้น)",
                category="อุปกรณ์สำนักงาน",
                unit="แพ็ค",
                price=Decimal("420.00"),
                good_stock=85,
                damaged_stock=0,
                opening_stock=80,
            ),
            Product(
                sku="ST-PP-004",
                name="กระดาษถ่ายเอกสาร A4 80g (กล่อง 5 รีม)",
                category="กระดาษ",
                unit="แพ็ค",
                price=Decimal("550.00"),
                good_stock=45,
                damaged_stock=0,
                opening_stock=40,
            ),
        ]
        for prod in products_seed:
            session.add(prod)
        session.flush()

        stockin_seed = [
            StockInRecord(
                doc_no="IN-256911-001",
                received_date=date(2026, 11, 15),
                product_id=products_seed[0].id,
                qty=50,
                created_by_name="เจ้าของร้าน (Admin)",
                note="รับสินค้ารอบกลางเดือน ล็อต A-102",
            ),
            StockInRecord(
                doc_no="IN-256911-002",
                received_date=date(2026, 11, 18),
                product_id=products_seed[3].id,
                qty=20,
                created_by_name="ฝ่ายคลังสินค้า (สมศักดิ์)",
                note="เติมสต็อกกระดาษสำนักงาน",
            ),
        ]
        for si in stockin_seed:
            session.add(si)

        customers_seed = [
            Customer(
                name="บริษัท สยามวิทยภัณฑ์ จำกัด",
                tax_id="0105559012345",
                branch="สำนักงานใหญ่",
                vat_type="EXCLUDE",
                billing_address="88/9 ถ.สุขุมวิท 71 แขวงพระโขนงเหนือ เขตวัฒนา กรุงเทพฯ 10110",
                shipping_address="คลังสินค้าสยามวิทยภัณฑ์ อาคาร B เลขที่ 88/9 ถ.สุขุมวิท 71 เขตวัฒนา กรุงเทพฯ 10110",
                contact_person="คุณกิตติศักดิ์ พานิชย์ (ฝ่ายจัดซื้อ)",
                phone="081-234-5678",
                email="procure@siamstationery.co.th",
                total_spend=Decimal("84000.00"),
            ),
            Customer(
                name="โรงเรียนก้าวหน้าพัฒนาการ",
                tax_id="0994000123456",
                branch="สำนักงานใหญ่",
                vat_type="NONE",
                billing_address="12 หมู่ 3 ถ.พหลโยธิน ต.คลองหนึ่ง อ.คลองหลวง จ.ปทุมธานี 12120",
                shipping_address="ห้องพัสดุและธุรการ อาคาร 1 โรงเรียนก้าวหน้าพัฒนาการ จ.ปทุมธานี 12120",
                contact_person="อาจารย์รัตนา วัฒนา (หัวหน้างานพัสดุ)",
                phone="02-998-1122",
                email="admin@kaonaschool.ac.th",
                total_spend=Decimal("52000.00"),
            ),
        ]
        for cust in customers_seed:
            session.add(cust)

        session.commit()
