import React, { useEffect, useState } from 'react';
import { Loader2, Shield, X } from 'lucide-react';
import { StaffUserPublic } from '../../types/auth';
import {
  Customer,
  DeliverySlip,
  ErpViewId,
  Invoice,
  PaymentTerm,
  Product,
  Quotation,
  SkuPrefix,
  VatType,
} from '../../types/erp';
import {
  convertQuotation,
  createCustomer,
  createDeliverySlip,
  createProduct,
  createQuotation,
  createReceipt,
  createStaff,
  createStockIn,
  disposeDamagedStock,
  reportTransitDamage,
  updateInvoicePaymentTerm,
  updateProduct,
  updateStaffPermissions,
} from '../../services/api';
import { calcVatBreakdown, generateNextPoNo } from '../../utils/thaiBaht';

export const SKU_CATEGORIES: { prefix: SkuPrefix; label: string; category: string }[] = [
  { prefix: 'ST-BK', label: 'ST-BK — หมวดหมู่ สมุด/หนังสือ', category: 'สมุด/หนังสือ' },
  { prefix: 'ST-PP', label: 'ST-PP — หมวดหมู่ กระดาษ', category: 'กระดาษ' },
  { prefix: 'ST-PN', label: 'ST-PN — หมวดหมู่ เครื่องเขียน/ปากกา', category: 'เครื่องเขียน/ปากกา' },
  { prefix: 'ST-OF', label: 'ST-OF — หมวดหมู่ อุปกรณ์สำนักงาน', category: 'อุปกรณ์สำนักงาน' },
];

export const ALL_VIEW_OPTIONS: { id: ErpViewId; label: string }[] = [
  { id: 'dashboard', label: 'ภาพรวมกิจการ (Dashboard)' },
  { id: 'inventory', label: 'คลังสินค้าพร้อมขาย (Good Stock)' },
  { id: 'damaged', label: 'คลังสินค้าชำรุด (Damaged)' },
  { id: 'stockin', label: 'รับสินค้าเข้าคลัง (Stock-In)' },
  { id: 'customers', label: 'ฐานข้อมูลลูกค้า (CRM)' },
  { id: 'quotation', label: '1. ใบเสนอราคา (QT)' },
  { id: 'invoice', label: '2. ใบแจ้งหนี้ (INV)' },
  { id: 'delivery', label: '3. ใบส่งของ (DO)' },
  { id: 'receipt', label: '4. ใบเสร็จรับเงิน (RC)' },
  { id: 'reports', label: 'รายงานและ Export Excel' },
  { id: 'staff', label: 'จัดการพนักงานและสิทธิ์ (RBAC)' },
];

export function computeNextSkuPreview(prefix: SkuPrefix, products: Product[]): string {
  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  products.forEach((p) => {
    const m = p.sku.match(regex);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export type ActiveModalType =
  | { type: 'addProduct' }
  | { type: 'editProduct'; product: Product }
  | { type: 'resolveDamaged'; product: Product }
  | { type: 'stockIn'; productId?: number }
  | { type: 'addCustomer' }
  | { type: 'createQT' }
  | { type: 'convertQT'; quotation: Quotation }
  | { type: 'editInvoicePaymentTerm'; invoice: Invoice }
  | { type: 'issueDO'; invoice: Invoice }
  | { type: 'transitDamage'; delivery: DeliverySlip }
  | { type: 'recordPayment'; invoice: Invoice }
  | { type: 'addStaff' }
  | { type: 'editStaffPermissions'; staff: StaffUserPublic }
  | null;

interface ErpModalsProps {
  activeModal: ActiveModalType;
  products: Product[];
  customers: Customer[];
  quotations: Quotation[];
  invoices: Invoice[];
  onClose: () => void;
  onSuccess: (message: string) => Promise<void> | void;
}

export const ErpModals: React.FC<ErpModalsProps> = ({
  activeModal,
  products,
  customers,
  quotations,
  invoices,
  onClose,
  onSuccess,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit Product states
  const [skuPrefix, setSkuPrefix] = useState<SkuPrefix>('ST-BK');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('สมุด/หนังสือ');
  const [prodPrice, setProdPrice] = useState('120');
  const [prodGoodStock, setProdGoodStock] = useState('0');
  const [prodDamagedStock, setProdDamagedStock] = useState('0');

  // Stock-In states
  const [stockInProdId, setStockInProdId] = useState<number>(products[0]?.id || 0);
  const [stockInQty, setStockInQty] = useState('50');
  const [stockInNote, setStockInNote] = useState('');

  // Customer states
  const [custName, setCustName] = useState('');
  const [custTaxId, setCustTaxId] = useState('');
  const [custBranch, setCustBranch] = useState('สำนักงานใหญ่');
  const [custVatType, setCustVatType] = useState<VatType>('EXCLUDE');
  const [custBilling, setCustBilling] = useState('');
  const [custShipping, setCustShipping] = useState('');
  const [custContact, setCustContact] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');

  // Quotation states
  const [qtCustomerId, setQtCustomerId] = useState<number>(customers[0]?.id || 0);
  const [qtVatType, setQtVatType] = useState<VatType>('EXCLUDE');
  const [qtPaymentTerm, setQtPaymentTerm] = useState<PaymentTerm>('FULL_PREPAID');
  const [qtProductId, setQtProductId] = useState<number>(products[0]?.id || 0);
  const [qtQty, setQtQty] = useState('10');

  // Delivery / Damage / Payment states
  const [doQty, setDoQty] = useState('1');
  const [damageAcceptedQty, setDamageAcceptedQty] = useState('0');
  const [returnToGoodQty, setReturnToGoodQty] = useState('0');
  const [disposeQty, setDisposeQty] = useState('0');
  const [payAmount, setPayAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('โอนเงินเข้าบัญชีธนาคาร');
  const [paySlipRef, setPaySlipRef] = useState('');

  // Staff states
  const [staffName, setStaffName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'ADMIN' | 'WAREHOUSE' | 'SALES'>('SALES');
  const [staffViews, setStaffViews] = useState<string[]>([]);

  useEffect(() => {
    setError(null);
    setSubmitting(false);
    if (!activeModal) return;

    if (activeModal.type === 'addProduct') {
      setSkuPrefix('ST-BK');
      setProdCategory('สมุด/หนังสือ');
      setProdName('');
      setProdPrice('120');
      setProdGoodStock('0');
    } else if (activeModal.type === 'editProduct') {
      setProdName(activeModal.product.name);
      setProdCategory(activeModal.product.category);
      setProdPrice(String(Number(activeModal.product.price)));
      setProdGoodStock(String(activeModal.product.good_stock));
      setProdDamagedStock(String(activeModal.product.damaged_stock));
    } else if (activeModal.type === 'resolveDamaged') {
      setReturnToGoodQty('0');
      setDisposeQty(String(activeModal.product.damaged_stock));
    } else if (activeModal.type === 'stockIn') {
      setStockInProdId(activeModal.productId || products[0]?.id || 0);
      setStockInQty('50');
      setStockInNote('');
    } else if (activeModal.type === 'addCustomer') {
      setCustName('');
      setCustTaxId('');
      setCustBranch('สำนักงานใหญ่');
      setCustVatType('EXCLUDE');
      setCustBilling('');
      setCustShipping('');
      setCustContact('');
      setCustPhone('');
      setCustEmail('');
    } else if (activeModal.type === 'createQT') {
      const firstCust = customers[0];
      setQtCustomerId(firstCust?.id || 0);
      setQtVatType(firstCust?.vat_type || 'EXCLUDE');
      setQtPaymentTerm('FULL_PREPAID');
      setQtProductId(products[0]?.id || 0);
      setQtQty('10');
    } else if (activeModal.type === 'convertQT') {
      setQtPaymentTerm('FULL_PREPAID');
    } else if (activeModal.type === 'editInvoicePaymentTerm') {
      setQtPaymentTerm(activeModal.invoice.payment_term);
    } else if (activeModal.type === 'issueDO') {
      const item = activeModal.invoice.items[0];
      const remaining = item ? Math.max(1, item.qty_ordered - item.qty_delivered) : 1;
      setDoQty(String(remaining));
    } else if (activeModal.type === 'transitDamage') {
      const item = activeModal.delivery.items[0];
      setDamageAcceptedQty(String(Math.max(0, (item?.qty_shipped || 1) - 1)));
    } else if (activeModal.type === 'recordPayment') {
      const remain = Number(activeModal.invoice.remaining_balance ?? activeModal.invoice.total_amount);
      setPayAmount(String(remain));
      setPayMethod('โอนเงินเข้าบัญชีธนาคาร');
      setPaySlipRef(`SLIP-${Date.now().toString().slice(-6)}`);
    } else if (activeModal.type === 'addStaff') {
      setStaffName('');
      setStaffUsername('');
      setStaffPassword('');
      setStaffRole('SALES');
    } else if (activeModal.type === 'editStaffPermissions') {
      setStaffRole(activeModal.staff.role);
      setStaffViews([...activeModal.staff.allowed_views]);
    }
  }, [activeModal, products, customers]);

  if (!activeModal) return null;

  const wrapSubmit = async (fn: () => Promise<string>) => {
    setError(null);
    setSubmitting(true);
    try {
      const msg = await fn();
      await onSuccess(msg);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="text-base font-black text-slate-900">
            {activeModal.type === 'addProduct' && 'เพิ่มสินค้าใหม่เข้าคลัง (Auto-SKU)'}
            {activeModal.type === 'editProduct' && `แก้ไขสินค้า: ${activeModal.product.sku}`}
            {activeModal.type === 'resolveDamaged' && `จัดการสต็อกชำรุด: ${activeModal.product.sku}`}
            {activeModal.type === 'stockIn' && 'บันทึกรับสินค้าเข้าคลัง (Stock-In)'}
            {activeModal.type === 'addCustomer' && 'เพิ่มฐานข้อมูลลูกค้าใหม่ (CRM / ภ.พ.20)'}
            {activeModal.type === 'createQT' && 'สร้างใบเสนอราคาใหม่ (Quotation)'}
            {activeModal.type === 'convertQT' && `ออกใบแจ้งหนี้จาก ${activeModal.quotation.doc_no}`}
            {activeModal.type === 'editInvoicePaymentTerm' && `กำหนดวิธีชำระเงิน — ${activeModal.invoice.doc_no}`}
            {activeModal.type === 'issueDO' && `ออกใบส่งของ (DO) — ${activeModal.invoice.doc_no}`}
            {activeModal.type === 'transitDamage' && `แจ้งสินค้าชำรุดระหว่างขนส่ง — ${activeModal.delivery.doc_no}`}
            {activeModal.type === 'recordPayment' && `บันทึกรับชำระเงิน (RC) — ${activeModal.invoice.doc_no}`}
            {activeModal.type === 'addStaff' && 'เพิ่มบัญชีพนักงานใหม่'}
            {activeModal.type === 'editStaffPermissions' && `จัดการสิทธิ์การเข้าถึง: ${activeModal.staff.name}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* 1. ADD PRODUCT */}
        {activeModal.type === 'addProduct' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                const created = await createProduct({
                  sku_prefix: skuPrefix,
                  name: prodName.trim(),
                  category: prodCategory,
                  price: Number(prodPrice),
                  good_stock: Number(prodGoodStock),
                });
                return `เพิ่มสินค้า ${created.sku} (${created.name}) สำเร็จ`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 mb-1">หมวดหมู่รหัสสินค้า (Auto-SKU)</label>
              <select
                value={skuPrefix}
                onChange={(e) => {
                  const p = e.target.value as SkuPrefix;
                  setSkuPrefix(p);
                  const found = SKU_CATEGORIES.find((c) => c.prefix === p);
                  if (found) setProdCategory(found.category);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
              >
                {SKU_CATEGORIES.map((c) => (
                  <option key={c.prefix} value={c.prefix}>
                    {c.label}
                  </option>
                ))}
              </select>
              <div className="mt-1 text-[11px] text-sky-700 font-mono font-bold">
                รหัส SKU ถัดไป: {computeNextSkuPreview(skuPrefix, products)}
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">ชื่อสินค้า</label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="เช่น สมุดปกอ่อน A4 80 แกรม"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">หน่วยนับขาย</label>
                <input
                  type="text"
                  disabled
                  value="แพ็ค"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-100 text-slate-500 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ราคาต่อแพ็ค (บาท)</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">จำนวนสต็อกพร้อมขายตั้งต้น (แพ็ค)</label>
              <input
                type="number"
                required
                min="0"
                value={prodGoodStock}
                onChange={(e) => setProdGoodStock(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} บันทึกสินค้าใหม่
              </button>
            </div>
          </form>
        )}

        {/* 2. EDIT PRODUCT */}
        {activeModal.type === 'editProduct' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                const updated = await updateProduct(activeModal.product.id, {
                  name: prodName.trim(),
                  category: prodCategory,
                  price: Number(prodPrice),
                  good_stock: Number(prodGoodStock),
                  damaged_stock: Number(prodDamagedStock),
                });
                return `อัปเดตสินค้า ${updated.sku} เรียบร้อย`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 mb-1">ชื่อสินค้า</label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">หมวดหมู่</label>
                <select
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  {SKU_CATEGORIES.map((c) => (
                    <option key={c.prefix} value={c.category}>
                      {c.category}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ราคา/แพ็ค (บาท)</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">สต็อกพร้อมขาย (แพ็ค)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={prodGoodStock}
                  onChange={(e) => setProdGoodStock(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">สต็อกชำรุด (แพ็ค)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={prodDamagedStock}
                  onChange={(e) => setProdDamagedStock(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} บันทึกการแก้ไข
              </button>
            </div>
          </form>
        )}

        {/* 3. STOCK IN */}
        {activeModal.type === 'stockIn' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                const rec = await createStockIn({
                  product_id: stockInProdId,
                  qty: Number(stockInQty),
                  note: stockInNote.trim(),
                });
                return `บันทึกรับสินค้าเข้าคลัง ${rec.doc_no} (+${rec.qty} แพ็ค) เรียบร้อย`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 mb-1">เลือกสินค้า</label>
              <select
                value={stockInProdId}
                onChange={(e) => setStockInProdId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-medium"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} (คงเหลือ {p.good_stock} แพ็ค)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">จำนวนรับเข้า (แพ็ค)</label>
              <input
                type="number"
                required
                min="1"
                value={stockInQty}
                onChange={(e) => setStockInQty(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">หมายเหตุ / อ้างอิงซัพพลายเออร์</label>
              <input
                type="text"
                value={stockInNote}
                onChange={(e) => setStockInNote(e.target.value)}
                placeholder="เช่น รับเข้าจากโรงงานล็อตใหม่"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} ยืนยันรับสินค้าเข้าคลัง
              </button>
            </div>
          </form>
        )}

        {/* 4. ADD CUSTOMER */}
        {activeModal.type === 'addCustomer' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                const c = await createCustomer({
                  name: custName.trim(),
                  tax_id: custTaxId.trim(),
                  branch: custBranch.trim() || 'สำนักงานใหญ่',
                  vat_type: custVatType,
                  billing_address: custBilling.trim(),
                  shipping_address: custShipping.trim() || custBilling.trim(),
                  contact_person: custContact.trim(),
                  phone: custPhone.trim(),
                  email: custEmail.trim() || '-',
                });
                return `เพิ่มข้อมูลลูกค้า ${c.name} เรียบร้อย`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 mb-1">ชื่อองค์กร / บริษัท (ตาม ภ.พ.20)</label>
              <input
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="เช่น บจก. สยามออฟฟิศ ซัพพลาย"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">เลขประจำตัวผู้เสียภาษี (13 หลัก)</label>
                <input
                  type="text"
                  required
                  value={custTaxId}
                  onChange={(e) => setCustTaxId(e.target.value)}
                  placeholder="0105560001122"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">สาขา</label>
                <input
                  type="text"
                  value={custBranch}
                  onChange={(e) => setCustBranch(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ประเภทภาษีเริ่มต้น</label>
              <select
                value={custVatType}
                onChange={(e) => setCustVatType(e.target.value as VatType)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="EXCLUDE">EXCLUDE (แยก VAT 7%)</option>
                <option value="INCLUDE">INCLUDE (รวม VAT 7% แล้ว)</option>
                <option value="NONE">NONE (ไม่คิด VAT)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ที่อยู่ออกใบกำกับภาษี (Billing Address)</label>
              <textarea
                required
                rows={2}
                value={custBilling}
                onChange={(e) => setCustBilling(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">สถานที่จัดส่งสินค้า (เว้นว่างได้ถ้าเหมือนที่อยู่บิล)</label>
              <input
                type="text"
                value={custShipping}
                onChange={(e) => setCustShipping(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">ผู้ติดต่อ</label>
                <input
                  type="text"
                  required
                  value={custContact}
                  onChange={(e) => setCustContact(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">เบอร์โทร</label>
                <input
                  type="text"
                  required
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">อีเมล</label>
                <input
                  type="email"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} บันทึกลูกค้าใหม่
              </button>
            </div>
          </form>
        )}

        {/* 5. CREATE QUOTATION */}
        {activeModal.type === 'createQT' && (() => {
          const selectedProd = products.find((p) => p.id === qtProductId);
          const qtyNum = Math.max(1, Number(qtQty) || 1);
          const rawSum = (selectedProd ? Number(selectedProd.price) : 0) * qtyNum;
          const breakdown = calcVatBreakdown(rawSum, qtVatType);
          const nextPo = generateNextPoNo(quotations, invoices);

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wrapSubmit(async () => {
                  const qt = await createQuotation({
                    customer_id: qtCustomerId,
                    vat_type: qtVatType,
                    items: [{ product_id: qtProductId, qty: qtyNum }],
                  });
                  return `สร้างใบเสนอราคา ${qt.doc_no} (${qt.po_no}) สำเร็จ`;
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 flex justify-between items-center">
                <span className="text-sky-900 font-bold">เลขที่ PO ลูกค้า (Auto-PO):</span>
                <span className="font-mono font-black text-sky-700 text-sm">{nextPo}</span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">เลือกลูกค้า</label>
                <select
                  value={qtCustomerId}
                  onChange={(e) => {
                    const cid = Number(e.target.value);
                    setQtCustomerId(cid);
                    const c = customers.find((x) => x.id === cid);
                    if (c) setQtVatType(c.vat_type);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.tax_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ประเภทภาษี</label>
                <select
                  value={qtVatType}
                  onChange={(e) => setQtVatType(e.target.value as VatType)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="EXCLUDE">แยก VAT 7% (EXCLUDE)</option>
                  <option value="INCLUDE">รวม VAT 7% (INCLUDE)</option>
                  <option value="NONE">ไม่คิด VAT (NONE)</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">เลือกสินค้า</label>
                  <select
                    value={qtProductId}
                    onChange={(e) => setQtProductId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} (฿{Number(p.price).toLocaleString()}/แพ็ค)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">จำนวน (แพ็ค)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={qtQty}
                    onChange={(e) => setQtQty(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>มูลค่าสินค้า (Subtotal):</span>
                  <span className="font-mono">฿{breakdown.subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>VAT 7%:</span>
                  <span className="font-mono">฿{breakdown.vatAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-black text-slate-900 text-sm pt-1 border-t border-slate-200">
                  <span>ยอดรวมสุทธิ:</span>
                  <span className="font-mono text-sky-700">฿{breakdown.totalAmount.toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} สร้างใบเสนอราคา
                </button>
              </div>
            </form>
          );
        })()}

        {/* 5B. CONVERT QT -> INV (CHOOSE PAYMENT TERM FOR INVOICE) */}
        {(activeModal.type === 'convertQT' || activeModal.type === 'editInvoicePaymentTerm') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                if (activeModal.type === 'convertQT') {
                  const inv = await convertQuotation(activeModal.quotation.id, qtPaymentTerm);
                  return `ออกใบแจ้งหนี้ ${inv.doc_no} เรียบร้อย`;
                }
                const updated = await updateInvoicePaymentTerm(activeModal.invoice.id, qtPaymentTerm);
                return `อัปเดตวิธีชำระเงินของ ${updated.doc_no} เรียบร้อย`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-1">
              <div className="font-bold text-indigo-950">
                {activeModal.type === 'convertQT'
                  ? `แปลงใบเสนอราคา ${activeModal.quotation.doc_no} เป็นใบแจ้งหนี้ (INV)`
                  : `แก้ไขวิธีชำระเงินของใบแจ้งหนี้ ${activeModal.invoice.doc_no}`}
              </div>
              <div className="text-indigo-800">
                ยอดรวมสุทธิ:{' '}
                <span className="font-mono font-black">
                  ฿
                  {Number(
                    activeModal.type === 'convertQT'
                      ? activeModal.quotation.total_amount
                      : activeModal.invoice.total_amount
                  ).toLocaleString()}
                </span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">เลือกเงื่อนไขการชำระเงิน (สำหรับใบแจ้งหนี้)</label>
              <select
                value={qtPaymentTerm}
                onChange={(e) => setQtPaymentTerm(e.target.value as PaymentTerm)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
              >
                <option value="FULL_PREPAID">ชำระ 100% ก่อนส่งมอบ (Due +7 วัน)</option>
                <option value="SPLIT_DEPOSIT">แบ่งมัดจำ 40% / คงเหลือ 60% (Due +14 วัน)</option>
                <option value="CREDIT_POSTPAID">เครดิตเทอมองค์กร 30 วัน (Due +30 วัน)</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {activeModal.type === 'convertQT' ? 'ยืนยันออกใบแจ้งหนี้ (INV)' : 'บันทึกวิธีชำระเงิน'}
              </button>
            </div>
          </form>
        )}

        {/* 6. ISSUE DELIVERY SLIP */}
        {activeModal.type === 'issueDO' && (() => {
          const item = activeModal.invoice.items[0];
          const prod = products.find((p) => p.id === item?.product_id);
          const remaining = item ? item.qty_ordered - item.qty_delivered : 0;

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wrapSubmit(async () => {
                  const slip = await createDeliverySlip({
                    invoice_id: activeModal.invoice.id,
                    qty_shipped: Number(doQty),
                  });
                  return `ออกใบส่งของ ${slip.doc_no} และตัดสต็อกพร้อมขายแล้ว`;
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
                <div className="font-bold text-amber-900">
                  ลูกค้า: {activeModal.invoice.customer_name}
                </div>
                <div className="text-amber-800">
                  สินค้า: {item?.product_name} | ค้างส่งมอบ: <span className="font-bold">{remaining} แพ็ค</span>
                </div>
                <div className="text-slate-700">
                  สต็อกพร้อมขายในคลัง (Good Stock):{' '}
                  <span className="font-mono font-bold text-emerald-700">{prod?.good_stock ?? 0} แพ็ค</span>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">จำนวนที่ต้องการส่งมอบครั้งนี้ (แพ็ค)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={remaining}
                  value={doQty}
                  onChange={(e) => setDoQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} ยืนยันออกใบส่งของ & ตัดสต็อก
                </button>
              </div>
            </form>
          );
        })()}

        {/* 7. TRANSIT DAMAGE */}
        {activeModal.type === 'transitDamage' && (() => {
          const item = activeModal.delivery.items[0];
          const shipped = item?.qty_shipped || 0;
          const accepted = Math.max(0, Math.min(shipped, Number(damageAcceptedQty) || 0));
          const damaged = Math.max(0, shipped - accepted);

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wrapSubmit(async () => {
                  const res = await reportTransitDamage(activeModal.delivery.id, accepted);
                  return `บันทึกสินค้าชำรุดระหว่างขนส่ง ${res.damaged_qty} แพ็ค เข้าคลังชำรุดแล้ว`;
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
                <div className="font-bold text-rose-900">{item?.product_name}</div>
                <div className="text-rose-700 mt-0.5">จำนวนที่ส่งออกไปทั้งหมด: {shipped} แพ็ค</div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">จำนวนที่ลูกค้าตรวจรับได้จริง (สภาพสมบูรณ์)</label>
                <input
                  type="number"
                  required
                  min="0"
                  max={Math.max(0, shipped - 1)}
                  value={damageAcceptedQty}
                  onChange={(e) => setDamageAcceptedQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div className="text-rose-700 font-bold">
                จำนวนที่จะถูกบันทึกเข้าคลังชำรุด (Damaged Stock): {damaged} แพ็ค
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting || damaged <= 0}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} บันทึกยอดชำรุด
                </button>
              </div>
            </form>
          );
        })()}

        {/* 8. RECORD PAYMENT */}
        {activeModal.type === 'recordPayment' && (() => {
          const remain = Number(activeModal.invoice.remaining_balance ?? activeModal.invoice.total_amount);

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wrapSubmit(async () => {
                  const rc = await createReceipt({
                    invoice_id: activeModal.invoice.id,
                    amount_paid: Number(payAmount),
                    payment_method: payMethod,
                    slip_ref: paySlipRef.trim(),
                  });
                  return `ออกใบเสร็จรับเงิน ${rc.doc_no} (฿${Number(rc.amount_paid).toLocaleString()}) เรียบร้อย`;
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-1">
                <div className="font-bold text-emerald-950">{activeModal.invoice.customer_name}</div>
                <div className="text-emerald-800">
                  ยอดค้างชำระคงเหลือ:{' '}
                  <span className="font-mono font-black">฿{remain.toLocaleString()}</span>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">จำนวนเงินที่รับชำระ (บาท)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={remain}
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ช่องทางชำระเงิน</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="โอนเงินเข้าบัญชีธนาคาร">โอนเงินเข้าบัญชีธนาคาร</option>
                  <option value="เช็คธนาคาร">เช็คธนาคาร</option>
                  <option value="เงินสด">เงินสด</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">เลขที่อ้างอิงสลิป / Slip Ref</label>
                <input
                  type="text"
                  required
                  value={paySlipRef}
                  onChange={(e) => setPaySlipRef(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} ออกใบเสร็จรับเงิน
                </button>
              </div>
            </form>
          );
        })()}

        {/* 9. ADD STAFF */}
        {activeModal.type === 'addStaff' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                const s = await createStaff({
                  name: staffName.trim(),
                  username: staffUsername.trim(),
                  password: staffPassword,
                  role: staffRole,
                });
                return `เพิ่มพนักงาน ${s.name} (${s.username}) สำเร็จ`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 mb-1">ชื่อ-นามสกุลพนักงาน</label>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Username สำหรับเข้าระบบ</label>
                <input
                  type="text"
                  required
                  value={staffUsername}
                  onChange={(e) => setStaffUsername(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">รหัสผ่าน</label>
                <input
                  type="password"
                  required
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ตำแหน่ง / บทบาท (Role)</label>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as 'ADMIN' | 'WAREHOUSE' | 'SALES')}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="SALES">ฝ่ายขายและการเงิน (SALES)</option>
                <option value="WAREHOUSE">ฝ่ายคลังสินค้าและจัดส่ง (WAREHOUSE)</option>
                <option value="ADMIN">เจ้าของร้าน / Admin (ADMIN)</option>
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} เพิ่มพนักงาน
              </button>
            </div>
          </form>
        )}

        {/* 10. EDIT STAFF PERMISSIONS */}
        {activeModal.type === 'editStaffPermissions' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              wrapSubmit(async () => {
                const updated = await updateStaffPermissions(activeModal.staff.id, {
                  role: staffRole,
                  allowed_views: staffViews,
                });
                return `อัปเดตสิทธิ์ของ ${updated.name} เรียบร้อย`;
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-bold text-slate-700 mb-1">ตำแหน่ง (Role)</label>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as 'ADMIN' | 'WAREHOUSE' | 'SALES')}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="ADMIN">เจ้าของร้าน / Admin</option>
                <option value="WAREHOUSE">ฝ่ายคลังสินค้า</option>
                <option value="SALES">ฝ่ายขายและการเงิน</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-sky-600" /> เมนูที่อนุญาตให้เข้าถึง (RBAC Allowed Views)
              </label>
              <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto border border-slate-200 rounded-xl p-3 bg-slate-50">
                {ALL_VIEW_OPTIONS.map((v) => {
                  const checked = staffViews.includes(v.id);
                  return (
                    <label key={v.id} className="flex items-center gap-2 cursor-pointer py-1 px-2 rounded hover:bg-white">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setStaffViews((prev) => [...prev, v.id]);
                          else setStaffViews((prev) => prev.filter((id) => id !== v.id));
                        }}
                        className="rounded text-sky-600"
                      />
                      <span className="font-medium text-slate-700">{v.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} บันทึกสิทธิ์การใช้งาน
              </button>
            </div>
          </form>
        )}

        {/* 11. RESOLVE DAMAGED STOCK (RETURN TO GOOD / DISPOSE) */}
        {activeModal.type === 'resolveDamaged' && (() => {
          const maxDamaged = activeModal.product.damaged_stock;
          const retNum = Math.max(0, Number(returnToGoodQty) || 0);
          const dispNum = Math.max(0, Number(disposeQty) || 0);
          const totalResolve = retNum + dispNum;
          const remainDamaged = maxDamaged - totalResolve;
          const invalid = totalResolve <= 0 || totalResolve > maxDamaged;

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wrapSubmit(async () => {
                  await disposeDamagedStock(activeModal.product.id, {
                    return_to_good_qty: retNum,
                    dispose_qty: dispNum,
                  });
                  return `จัดการสต็อกชำรุด ${activeModal.product.sku} เรียบร้อย (คืนคลัง ${retNum} / เคลียร์ทิ้ง ${dispNum} ${activeModal.product.unit})`;
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-1">
                <div className="font-bold text-slate-900">{activeModal.product.name}</div>
                <div className="text-rose-700 font-bold">
                  ยอดสินค้าชำรุดคงเหลือทั้งหมด: <span className="font-mono">{maxDamaged} {activeModal.product.unit}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-emerald-700 mb-1">
                    นำกลับเข้าคลังพร้อมขาย ({activeModal.product.unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={maxDamaged}
                    value={returnToGoodQty}
                    onChange={(e) => setReturnToGoodQty(e.target.value)}
                    className="w-full px-3 py-2 border border-emerald-200 rounded-xl font-mono font-bold bg-emerald-50/40"
                  />
                </div>
                <div>
                  <label className="block font-bold text-rose-700 mb-1">
                    จำหน่ายซาก / เคลียร์ทิ้ง ({activeModal.product.unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={maxDamaged}
                    value={disposeQty}
                    onChange={(e) => setDisposeQty(e.target.value)}
                    className="w-full px-3 py-2 border border-rose-200 rounded-xl font-mono font-bold bg-rose-50/40"
                  />
                </div>
              </div>

              <div className={`p-3 rounded-xl border text-xs ${
                invalid ? 'bg-rose-50 border-rose-200 text-rose-700 font-bold' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                {totalResolve > maxDamaged ? (
                  <span>จำนวนรวม ({totalResolve} {activeModal.product.unit}) เกินกว่ายอดชำรุดที่มีอยู่ ({maxDamaged} {activeModal.product.unit})</span>
                ) : totalResolve <= 0 ? (
                  <span>กรุณาระบุจำนวนอย่างน้อย 1 {activeModal.product.unit}</span>
                ) : (
                  <div className="flex justify-between">
                    <span>รวมจัดการครั้งนี้: <b>{totalResolve} {activeModal.product.unit}</b></span>
                    <span>คงเหลือในคลังชำรุด: <b>{remainDamaged} {activeModal.product.unit}</b></span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting || invalid}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-xl font-bold flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} ยืนยันจัดการสต็อกชำรุด
                </button>
              </div>
            </form>
          );
        })()}
      </div>
    </div>
  );
};
