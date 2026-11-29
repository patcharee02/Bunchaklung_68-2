import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ErpView, PaymentTerm, Product, StaffRole, StaffUser, VatType } from '../../types';
import { ERP_PERMISSION_ITEMS, ROLE_ALLOWED_VIEWS } from '../../data/mockData';
import { calcVatBreakdown, generateNextPoNo } from '../../utils/thaiBaht';

const SKU_CATEGORY_OPTIONS = [
  { prefix: 'ST-BK', category: 'สมุด/หนังสือ', label: 'ST-BK (หมวดหมู่: สมุด/หนังสือ)' },
  { prefix: 'ST-PP', category: 'กระดาษ', label: 'ST-PP (หมวดหมู่: กระดาษ)' },
  { prefix: 'ST-PN', category: 'เครื่องเขียน/ปากกา', label: 'ST-PN (หมวดหมู่: เครื่องเขียน/ปากกา)' },
  { prefix: 'ST-OF', category: 'อุปกรณ์สำนักงาน', label: 'ST-OF (หมวดหมู่: อุปกรณ์สำนักงาน)' },
];

function generateNextSku(prefix: string, products: Product[]): string {
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxNum = 0;
  products.forEach((p) => {
    const match = p.sku.trim().match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export type ErpModalState =
  | { type: 'addProduct' }
  | { type: 'editProduct'; product: Product }
  | { type: 'stockIn'; defaultProductId?: number }
  | { type: 'addCustomer' }
  | { type: 'newQuotation'; defaultCustomerId?: number }
  | { type: 'newDelivery'; invoiceId: number }
  | { type: 'transitDamage'; deliveryId: number }
  | { type: 'newReceipt'; invoiceId: number }
  | { type: 'addStaff' }
  | { type: 'editStaffPermissions'; staff: StaffUser }
  | null;

interface ErpModalsProps {
  modal: ErpModalState;
  onClose: () => void;
}

export const ErpModals: React.FC<ErpModalsProps> = ({ modal, onClose }) => {
  const {
    state,
    addProduct,
    editProduct,
    recordStockIn,
    addCustomer,
    createQuotation,
    createDeliverySlip,
    reportTransitDamage,
    createReceipt,
    addStaff,
    updateStaffPermissions,
  } = useApp();

  // Product form
  const [skuPrefix, setSkuPrefix] = useState('ST-BK');
  const [sku, setSku] = useState('');
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState('สมุด/หนังสือ');
  const [pUnit, setPUnit] = useState('แพ็ค');
  const [pPrice, setPPrice] = useState(250);
  const [pGoodStock, setPGoodStock] = useState(50);
  const [pDamagedStock, setPDamagedStock] = useState(0);

  // Stock-in form
  const [siProdId, setSiProdId] = useState<number>(state.products[0]?.id || 1);
  const [siQty, setSiQty] = useState(20);
  const [siNote, setSiNote] = useState('');

  // New QT form
  const [qtCustId, setQtCustId] = useState<number>(state.customers[0]?.id || 1);
  const [qtVat, setQtVat] = useState<VatType>('EXCLUDE');
  const [qtTerm, setQtTerm] = useState<PaymentTerm>('FULL_PREPAID');
  const [qtPo, setQtPo] = useState('');
  const [qtProdId, setQtProdId] = useState<number>(state.products[0]?.id || 1);
  const [qtQty, setQtQty] = useState(10);

  // Delivery form
  const [shipQty, setShipQty] = useState(1);

  // Transit damage form
  const [acceptedQty, setAcceptedQty] = useState(0);

  // Receipt form
  const [rcAmount, setRcAmount] = useState(0);
  const [rcChannel, setRcChannel] = useState('โอนเงินผ่านธนาคาร (กสิกรไทย)');
  const [rcSlipRef, setRcSlipRef] = useState('');

  // Staff form
  const [stName, setStName] = useState('');
  const [stUser, setStUser] = useState('');
  const [stPass, setStPass] = useState('1234');
  const [stRole, setStRole] = useState<StaffRole>('WAREHOUSE');

  // Edit staff permissions form
  const [permRole, setPermRole] = useState<StaffRole>('WAREHOUSE');
  const [permViews, setPermViews] = useState<ErpView[]>([]);

  // Customer form
  const [cName, setCName] = useState('');
  const [cTaxId, setCTaxId] = useState('');
  const [cBranch, setCBranch] = useState('สำนักงานใหญ่');
  const [cVat, setCVat] = useState<VatType>('EXCLUDE');
  const [cBilling, setCBilling] = useState('');
  const [cShipping, setCShipping] = useState('');
  const [cContact, setCContact] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');

  useEffect(() => {
    if (!modal) return;
    if (modal.type === 'addProduct') {
      const defaultOpt = SKU_CATEGORY_OPTIONS[0];
      setSkuPrefix(defaultOpt.prefix);
      setSku(generateNextSku(defaultOpt.prefix, state.products));
      setPName('');
      setPCat(defaultOpt.category);
      setPUnit('แพ็ค');
      setPPrice(250);
      setPGoodStock(50);
    } else if (modal.type === 'editProduct') {
      setSku(modal.product.sku);
      setPName(modal.product.name);
      setPCat(modal.product.category);
      setPUnit('แพ็ค');
      setPPrice(modal.product.price);
      setPGoodStock(modal.product.good_stock);
      setPDamagedStock(modal.product.damaged_stock);
    } else if (modal.type === 'stockIn') {
      setSiProdId(modal.defaultProductId || state.products[0]?.id || 1);
      setSiQty(20);
      setSiNote('');
    } else if (modal.type === 'addCustomer') {
      setCName('');
      setCTaxId('');
      setCBranch('สำนักงานใหญ่');
      setCVat('EXCLUDE');
      setCBilling('');
      setCShipping('');
      setCContact('');
      setCPhone('');
      setCEmail('');
    } else if (modal.type === 'newQuotation') {
      const cid = modal.defaultCustomerId || state.customers[0]?.id || 1;
      setQtCustId(cid);
      const c = state.customers.find((x) => x.id === cid);
      setQtVat(c?.vatType || 'EXCLUDE');
      setQtTerm('FULL_PREPAID');
      setQtPo(generateNextPoNo(state.quotations, state.invoices));
      setQtProdId(state.products[0]?.id || 1);
      setQtQty(10);
    } else if (modal.type === 'newDelivery') {
      const inv = state.invoices.find((i) => i.id === modal.invoiceId);
      if (inv) {
        const it = inv.items[0];
        const remain = Math.max(1, it.qtyOrdered - it.qtyDelivered);
        const prod = state.products.find((p) => p.id === it.productId);
        setShipQty(Math.min(remain, prod?.good_stock || remain));
      }
    } else if (modal.type === 'transitDamage') {
      const del = state.deliverySlips.find((d) => d.id === modal.deliveryId);
      if (del) {
        setAcceptedQty(Math.max(0, del.items[0].qtyShipped - 1));
      }
    } else if (modal.type === 'newReceipt') {
      const inv = state.invoices.find((i) => i.id === modal.invoiceId);
      if (inv) {
        setRcAmount(
          inv.paymentTerm === 'SPLIT_DEPOSIT' && inv.paidAmount === 0
            ? inv.depositAmount || Math.round(inv.totalAmount * 0.4)
            : inv.remainingBalance
        );
        setRcSlipRef('');
      }
    } else if (modal.type === 'addStaff') {
      setStName('');
      setStUser('');
      setStPass('1234');
      setStRole('WAREHOUSE');
    } else if (modal.type === 'editStaffPermissions') {
      setPermRole(modal.staff.role);
      setPermViews(modal.staff.allowedViews || ROLE_ALLOWED_VIEWS[modal.staff.role]);
    }
  }, [modal, state.customers, state.deliverySlips, state.invoices, state.products]);

  if (!modal) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-xs">
        {modal.type === 'addProduct' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addProduct({
                sku,
                name: pName,
                category: pCat,
                unit: pUnit,
                price: pPrice,
                good_stock: pGoodStock,
              });
              onClose();
            }}
            className="space-y-3"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-sm text-slate-900">เพิ่มสินค้าใหม่เข้าคลัง</h3>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">เลือกประเภทรหัสสินค้า (SKU Prefix)</label>
              <select
                value={skuPrefix}
                onChange={(e) => {
                  const prefix = e.target.value;
                  const opt = SKU_CATEGORY_OPTIONS.find((o) => o.prefix === prefix);
                  setSkuPrefix(prefix);
                  setSku(generateNextSku(prefix, state.products));
                  if (opt) setPCat(opt.category);
                }}
                className="w-full border rounded-lg p-2 bg-white font-semibold"
              >
                {SKU_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.prefix} value={opt.prefix}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">รหัสสินค้า (SKU - รันอัตโนมัติ)</label>
              <input
                value={sku}
                readOnly
                className="w-full border bg-slate-50 text-sky-800 font-bold rounded-lg p-2 font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">ชื่อสินค้า</label>
              <input value={pName} onChange={(e) => setPName(e.target.value)} required className="w-full border rounded-lg p-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">หมวดหมู่</label>
                <input value={pCat} onChange={(e) => setPCat(e.target.value)} required className="w-full border rounded-lg p-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">หน่วยขาย</label>
                <input value={pUnit} readOnly className="w-full border bg-slate-50 text-slate-700 font-bold rounded-lg p-2 cursor-not-allowed" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">ราคาส่ง/หน่วย (บาท)</label>
                <input type="number" min={1} value={pPrice} onChange={(e) => setPPrice(Number(e.target.value))} required className="w-full border rounded-lg p-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">สต็อกตั้งต้น</label>
                <input type="number" min={0} value={pGoodStock} onChange={(e) => setPGoodStock(Number(e.target.value))} required className="w-full border rounded-lg p-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white font-bold rounded-lg">บันทึกสินค้า</button>
            </div>
          </form>
        )}

        {modal.type === 'editProduct' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editProduct({
                ...modal.product,
                sku,
                name: pName,
                category: pCat,
                unit: pUnit,
                price: pPrice,
                good_stock: pGoodStock,
                damaged_stock: pDamagedStock,
              });
              onClose();
            }}
            className="space-y-3"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-sm text-slate-900">แก้ไขข้อมูลสินค้า (Admin)</h3>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">ชื่อสินค้า</label>
              <input value={pName} onChange={(e) => setPName(e.target.value)} required className="w-full border rounded-lg p-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">ราคาส่ง (บาท)</label>
                <input type="number" min={1} value={pPrice} onChange={(e) => setPPrice(Number(e.target.value))} required className="w-full border rounded-lg p-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">หน่วยขาย</label>
                <input value={pUnit} readOnly className="w-full border bg-slate-50 text-slate-700 font-bold rounded-lg p-2 cursor-not-allowed" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">สต็อกพร้อมขาย</label>
                <input type="number" min={0} value={pGoodStock} onChange={(e) => setPGoodStock(Number(e.target.value))} required className="w-full border rounded-lg p-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">สต็อกชำรุด</label>
                <input type="number" min={0} value={pDamagedStock} onChange={(e) => setPDamagedStock(Number(e.target.value))} required className="w-full border rounded-lg p-2 text-rose-600 font-bold" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
              <button type="submit" className="px-4 py-2 bg-amber-600 text-white font-bold rounded-lg">บันทึกการแก้ไข</button>
            </div>
          </form>
        )}

        {modal.type === 'stockIn' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              recordStockIn(siProdId, siQty, siNote);
              onClose();
            }}
            className="space-y-3"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-sm text-slate-900">บันทึกรับสินค้าเข้าคลัง (Stock-In)</h3>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">เลือกสินค้า</label>
              <select value={siProdId} onChange={(e) => setSiProdId(Number(e.target.value))} className="w-full border rounded-lg p-2 bg-white">
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (คงเหลือ: {p.good_stock} {p.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">จำนวนที่รับเข้า</label>
              <input type="number" min={1} value={siQty} onChange={(e) => setSiQty(Number(e.target.value))} required className="w-full border rounded-lg p-2 font-bold text-emerald-700" />
            </div>
            <div>
              <label className="block font-bold mb-1">หมายเหตุ / เลขล็อต</label>
              <input value={siNote} onChange={(e) => setSiNote(e.target.value)} placeholder="เช่น รับเข้าจากโรงงาน ล็อต B-201" className="w-full border rounded-lg p-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-lg">ยืนยันรับเข้าสต็อก</button>
            </div>
          </form>
        )}

        {modal.type === 'addCustomer' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const created = addCustomer({
                name: cName.trim(),
                taxId: cTaxId.trim(),
                branch: cBranch.trim() || 'สำนักงานใหญ่',
                vatType: cVat,
                billingAddress: cBilling.trim(),
                shippingAddress: cShipping.trim() || cBilling.trim(),
                contactPerson: cContact.trim(),
                phone: cPhone.trim(),
                email: cEmail.trim() || '-',
              });
              alert(`เพิ่มลูกค้า "${created.name}" เข้าฐานข้อมูลเรียบร้อยแล้ว (Username: ${created.username})`);
              onClose();
            }}
            className="space-y-3"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-sm text-slate-900">เพิ่มฐานข้อมูลลูกค้าองค์กรใหม่ (CRM)</h3>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">ชื่อองค์กร / บริษัท / สถานศึกษา *</label>
              <input value={cName} onChange={(e) => setCName(e.target.value)} required placeholder="เช่น บริษัท รุ่งเรืองวิทยา จำกัด" className="w-full border rounded-lg p-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">เลขผู้เสียภาษี (13 หลัก) *</label>
                <input value={cTaxId} onChange={(e) => setCTaxId(e.target.value)} required placeholder="01055XXXXXXXX" className="w-full border rounded-lg p-2 font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">สาขา</label>
                <input value={cBranch} onChange={(e) => setCBranch(e.target.value)} className="w-full border rounded-lg p-2" />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">รูปแบบภาษีมูลค่าเพิ่ม (VAT)</label>
              <select value={cVat} onChange={(e) => setCVat(e.target.value as VatType)} className="w-full border rounded-lg p-2 bg-white">
                <option value="EXCLUDE">คิด VAT เพิ่ม 7% (Exclude VAT)</option>
                <option value="INCLUDE">รวม VAT 7% ในราคาแล้ว (Include VAT)</option>
                <option value="NONE">ยกเว้น VAT (สถานศึกษา/ราชการ)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">ที่อยู่ออกใบกำกับภาษี (ภ.พ.20) *</label>
              <textarea rows={2} value={cBilling} onChange={(e) => setCBilling(e.target.value)} required placeholder="ที่อยู่ตามทะเบียน ภ.พ.20" className="w-full border rounded-lg p-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">สถานที่จัดส่งสินค้า</label>
              <textarea rows={2} value={cShipping} onChange={(e) => setCShipping(e.target.value)} placeholder="หากเหมือนที่อยู่ ภ.พ.20 เว้นว่างได้" className="w-full border rounded-lg p-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">ผู้ติดต่อ *</label>
                <input value={cContact} onChange={(e) => setCContact(e.target.value)} required placeholder="คุณสมศรี ฝ่ายจัดซื้อ" className="w-full border rounded-lg p-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">เบอร์โทรศัพท์ *</label>
                <input value={cPhone} onChange={(e) => setCPhone(e.target.value)} required placeholder="08X-XXX-XXXX" className="w-full border rounded-lg p-2" />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">อีเมล</label>
              <input type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="contact@company.co.th" className="w-full border rounded-lg p-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white font-bold rounded-lg">บันทึกลูกค้าใหม่</button>
            </div>
          </form>
        )}

        {modal.type === 'newQuotation' && (() => {
          const prod = state.products.find((p) => p.id === qtProdId);
          const raw = (prod?.price || 0) * qtQty;
          const { totalAmount } = calcVatBreakdown(raw, qtVat);
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createQuotation({
                  customerId: qtCustId,
                  vatType: qtVat,
                  paymentTerm: qtTerm,
                  poNo: qtPo,
                  items: [{ productId: qtProdId, qty: qtQty }],
                });
                onClose();
              }}
              className="space-y-3"
            >
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-sm text-slate-900">สร้างใบเสนอราคาใหม่ (QT)</h3>
                <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div>
                <label className="block font-bold mb-1">ลูกค้าองค์กร</label>
                <select value={qtCustId} onChange={(e) => setQtCustId(Number(e.target.value))} className="w-full border rounded-lg p-2 bg-white">
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} [{c.vatType}]
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">รูปแบบ VAT</label>
                  <select value={qtVat} onChange={(e) => setQtVat(e.target.value as VatType)} className="w-full border rounded-lg p-2 bg-white">
                    <option value="EXCLUDE">Exclude VAT 7%</option>
                    <option value="INCLUDE">Include VAT 7%</option>
                    <option value="NONE">ยกเว้น VAT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">เลข PO ลูกค้า (รันอัตโนมัติ)</label>
                  <input value={qtPo} readOnly className="w-full border bg-slate-50 text-sky-800 font-bold rounded-lg p-2 font-mono cursor-not-allowed" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">เงื่อนไขชำระเงิน</label>
                <select value={qtTerm} onChange={(e) => setQtTerm(e.target.value as PaymentTerm)} className="w-full border rounded-lg p-2 bg-white">
                  <option value="FULL_PREPAID">1. จ่ายเต็ม 100% ก่อนส่ง</option>
                  <option value="SPLIT_DEPOSIT">2. มัดจำ 40% / งวดท้าย 60%</option>
                  <option value="CREDIT_POSTPAID">3. เครดิตเทอม 30 วัน</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold mb-1">สินค้า</label>
                  <select value={qtProdId} onChange={(e) => setQtProdId(Number(e.target.value))} className="w-full border rounded-lg p-2 bg-white">
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (฿{p.price})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">จำนวน</label>
                  <input type="number" min={1} value={qtQty} onChange={(e) => setQtQty(Number(e.target.value))} className="w-full border rounded-lg p-2 text-center font-bold" />
                </div>
              </div>
              <div className="bg-sky-50 p-2.5 rounded-lg font-bold text-sky-900 flex justify-between">
                <span>ยอดรวมสุทธิ:</span>
                <span>฿{totalAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
                <button type="submit" className="px-4 py-2 bg-sky-600 text-white font-bold rounded-lg">สร้าง QT</button>
              </div>
            </form>
          );
        })()}

        {modal.type === 'newDelivery' && (() => {
          const inv = state.invoices.find((i) => i.id === modal.invoiceId);
          if (!inv) return null;
          const item = inv.items[0];
          const prod = state.products.find((p) => p.id === item.productId);
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = createDeliverySlip(inv.id, shipQty);
                alert(res.message);
                if (res.ok) onClose();
              }}
              className="space-y-3"
            >
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-sm text-indigo-900">ออกใบส่งของตัดสต็อก (DO)</h3>
                <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <div>ใบแจ้งหนี้: <span className="font-mono font-bold">{inv.docNo}</span></div>
                <div>สินค้า: <span className="font-bold">{item.productName}</span></div>
                <div>
                  สั่งซื้อ: <b>{item.qtyOrdered}</b> | ส่งแล้ว: <b>{item.qtyDelivered}</b> | สต็อกพร้อมขาย:{' '}
                  <b className="text-sky-700">{prod?.good_stock || 0}</b>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">จำนวนที่ส่งมอบรอบนี้</label>
                <input type="number" min={1} max={item.qtyOrdered - item.qtyDelivered} value={shipQty} onChange={(e) => setShipQty(Number(e.target.value))} required className="w-full border rounded-lg p-2 font-bold text-indigo-700" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg">ยืนยันส่งมอบ &amp; ตัดสต็อก</button>
              </div>
            </form>
          );
        })()}

        {modal.type === 'transitDamage' && (() => {
          const del = state.deliverySlips.find((d) => d.id === modal.deliveryId);
          if (!del) return null;
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = reportTransitDamage(del.id, acceptedQty);
                alert(res.message);
                if (res.ok) onClose();
              }}
              className="space-y-3"
            >
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-sm text-rose-700">บันทึกของชำรุดระหว่างขนส่ง</h3>
                <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-rose-50 p-3 rounded-xl border border-rose-200">
                เอกสาร DO: <b className="font-mono">{del.docNo}</b> | ส่งออกทั้งหมด: <b>{del.items[0].qtyShipped}</b>
              </div>
              <div>
                <label className="block font-bold mb-1">จำนวนที่ลูกค้ารับจริง (สภาพสมบูรณ์)</label>
                <input type="number" min={0} max={del.items[0].qtyShipped - 1} value={acceptedQty} onChange={(e) => setAcceptedQty(Number(e.target.value))} required className="w-full border rounded-lg p-2 font-bold" />
                <p className="text-[11px] text-rose-600 mt-1">
                  ยอดชำรุดที่จะบันทึกเข้าคลังชำรุด: {Math.max(0, del.items[0].qtyShipped - acceptedQty)} หน่วย
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
                <button type="submit" className="px-4 py-2 bg-rose-600 text-white font-bold rounded-lg">บันทึกเข้าคลังชำรุด</button>
              </div>
            </form>
          );
        })()}

        {modal.type === 'newReceipt' && (() => {
          const inv = state.invoices.find((i) => i.id === modal.invoiceId);
          if (!inv) return null;
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = createReceipt({
                  invId: inv.id,
                  amount: rcAmount,
                  paymentMethod: rcChannel,
                  slipRef: rcSlipRef,
                });
                alert(res.message);
                if (res.ok) onClose();
              }}
              className="space-y-3"
            >
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-sm text-emerald-900">รับชำระเงิน &amp; ออกใบเสร็จ (RC)</h3>
                <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                ใบแจ้งหนี้: <b className="font-mono">{inv.docNo}</b> | ยอดค้างชำระ:{' '}
                <b className="text-emerald-800">฿{inv.remainingBalance.toLocaleString()}</b>
              </div>
              <div>
                <label className="block font-bold mb-1">จำนวนเงินที่รับชำระ (บาท)</label>
                <input type="number" step="0.01" min={1} max={inv.remainingBalance} value={rcAmount} onChange={(e) => setRcAmount(Number(e.target.value))} required className="w-full border rounded-lg p-2 font-bold text-emerald-700" />
              </div>
              <div>
                <label className="block font-bold mb-1">ช่องทางชำระเงิน</label>
                <select value={rcChannel} onChange={(e) => setRcChannel(e.target.value)} className="w-full border rounded-lg p-2 bg-white">
                  <option value="โอนเงินผ่านธนาคาร (กสิกรไทย)">โอนเงินผ่านธนาคาร (กสิกรไทย)</option>
                  <option value="โอนเงินผ่านธนาคาร (ไทยพาณิชย์)">โอนเงินผ่านธนาคาร (ไทยพาณิชย์)</option>
                  <option value="เช็คสั่งจ่ายนิติบุคคล">เช็คสั่งจ่ายนิติบุคคล</option>
                  <option value="เงินสด">เงินสด</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">เลขอ้างอิงสลิปโอนเงิน (Slip Reference)</label>
                <input value={rcSlipRef} onChange={(e) => setRcSlipRef(e.target.value)} placeholder="เช่น KBANK-TRF-90284712" className="w-full border rounded-lg p-2 font-mono" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-lg">ออกใบเสร็จรับเงิน</button>
              </div>
            </form>
          );
        })()}

        {modal.type === 'addStaff' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = addStaff({ name: stName, username: stUser, password: stPass, role: stRole });
              if (!res.ok) {
                alert(res.message);
                return;
              }
              onClose();
            }}
            className="space-y-3"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-sm text-slate-900">เพิ่มพนักงานเข้าระบบ (Admin)</h3>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">ชื่อ-นามสกุล พนักงาน</label>
              <input value={stName} onChange={(e) => setStName(e.target.value)} required className="w-full border rounded-lg p-2" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Username</label>
                <input value={stUser} onChange={(e) => setStUser(e.target.value)} required className="w-full border rounded-lg p-2 font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">Password</label>
                <input value={stPass} onChange={(e) => setStPass(e.target.value)} required className="w-full border rounded-lg p-2" />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">ตำแหน่ง / สิทธิ์การใช้งาน (RBAC)</label>
              <select value={stRole} onChange={(e) => setStRole(e.target.value as StaffRole)} className="w-full border rounded-lg p-2 bg-white">
                <option value="WAREHOUSE">📦 ฝ่ายคลังสินค้า (Warehouse)</option>
                <option value="SALES">📄 ฝ่ายขายและเอกสาร (Sales)</option>
                <option value="ADMIN">👑 เจ้าของร้าน (Admin)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white font-bold rounded-lg">บันทึกพนักงาน</button>
            </div>
          </form>
        )}

        {modal.type === 'editStaffPermissions' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateStaffPermissions(modal.staff.id, { role: permRole, allowedViews: permViews });
              alert(`บันทึกสิทธิ์การใช้งานของ "${modal.staff.name}" เรียบร้อยแล้ว`);
              onClose();
            }}
            className="space-y-4"
          >
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900">ดูและแก้ไขสิทธิ์พนักงาน (RBAC)</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  พนักงาน: <b className="text-slate-800">{modal.staff.name}</b> (<code className="font-mono">{modal.staff.username}</code>)
                </p>
              </div>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block font-bold mb-1">ตำแหน่งหลัก (Role Preset)</label>
              <select
                value={permRole}
                disabled={modal.staff.username === 'admin'}
                onChange={(e) => {
                  const newRole = e.target.value as StaffRole;
                  setPermRole(newRole);
                  setPermViews(ROLE_ALLOWED_VIEWS[newRole]);
                }}
                className="w-full border rounded-lg p-2 bg-white font-semibold disabled:bg-slate-100"
              >
                <option value="WAREHOUSE">📦 ฝ่ายคลังสินค้า (Warehouse)</option>
                <option value="SALES">📄 ฝ่ายขายและเอกสาร (Sales)</option>
                <option value="ADMIN">👑 เจ้าของร้าน (Admin)</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="font-bold text-slate-800">
                  รายละเอียดสิทธิ์การเข้าถึงเมนู ({permViews.length} / {ERP_PERMISSION_ITEMS.length} เมนู)
                </label>
                {modal.staff.username !== 'admin' && (
                  <button
                    type="button"
                    onClick={() => setPermViews(ROLE_ALLOWED_VIEWS[permRole])}
                    className="text-[11px] text-sky-700 hover:underline font-semibold"
                  >
                    รีเซ็ตตามค่าเริ่มต้นของตำแหน่ง
                  </button>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {ERP_PERMISSION_ITEMS.map((item) => {
                  const checked = permViews.includes(item.view);
                  const isLockedAdminSelf = modal.staff.username === 'admin' && item.view === 'staff';
                  return (
                    <label
                      key={item.view}
                      className={`flex items-start gap-2.5 p-2.5 cursor-pointer hover:bg-slate-50 transition ${
                        checked ? 'bg-sky-50/40' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isLockedAdminSelf}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setPermViews((prev) => [...prev, item.view]);
                          } else {
                            setPermViews((prev) => prev.filter((v) => v !== item.view));
                          }
                        }}
                        className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      <div className="flex-1">
                        <div className="font-bold text-slate-900">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.desc}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button type="button" onClick={onClose} className="px-3 py-2 border rounded-lg">ยกเลิก</button>
              <button type="submit" className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg">
                บันทึกสิทธิ์พนักงาน
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
