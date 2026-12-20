import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  PackageCheck,
  Plus,
  Printer,
  RefreshCw,
  Shield,
  Tag,
  Trash2,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { StaffUserPublic } from '../../types/auth';
import {
  Customer,
  DeliverySlip,
  DocPreviewPayload,
  ErpViewId,
  Invoice,
  Product,
  Quotation,
  Receipt,
  SalesSummaryReport,
  StockInRecord,
  StockMovementReport,
} from '../../types/erp';
import {
  cancelQuotation,
  fetchCustomers,
  fetchDeliveries,
  fetchInvoices,
  fetchProducts,
  fetchQuotations,
  fetchReceipts,
  fetchSalesSummary,
  fetchStaffList,
  fetchStockIns,
  fetchStockMovementReport,
  getExportExcelUrl,
  issueClaimDelivery,
  toggleStaffStatus,
} from '../../services/api';
import { ProductDetailModal } from './ProductDetailModal';
import { ActiveModalType, ErpModals } from './ErpModals';
import { DocumentPreviewModal } from '../documents/DocumentPreviewModal';

interface ErpPortalProps {
  user: StaffUserPublic;
  onLogout: () => void;
}

const NAV_ITEMS: {
  id: ErpViewId;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'ภาพรวมกิจการ', group: 'หลัก', icon: LayoutDashboard },
  { id: 'inventory', label: 'คลังสินค้าพร้อมขาย', group: 'คลังสินค้า', icon: Boxes },
  { id: 'damaged', label: 'คลังสินค้าชำรุด', group: 'คลังสินค้า', icon: AlertTriangle },
  { id: 'stockin', label: 'รับสินค้าเข้าคลัง', group: 'คลังสินค้า', icon: Archive },
  { id: 'customers', label: 'ฐานข้อมูลลูกค้า (CRM)', group: 'การขายและเอกสาร', icon: Users },
  { id: 'quotation', label: '1. ใบเสนอราคา (QT)', group: 'การขายและเอกสาร', icon: FileText },
  { id: 'invoice', label: '2. ใบแจ้งหนี้ (INV)', group: 'การขายและเอกสาร', icon: ClipboardList },
  { id: 'delivery', label: '3. ใบส่งของ (DO)', group: 'การขายและเอกสาร', icon: Truck },
  { id: 'receipt', label: '4. ใบเสร็จรับเงิน (RC)', group: 'การขายและเอกสาร', icon: CreditCard },
  { id: 'reports', label: 'รายงานและ Export', group: 'ผู้บริหาร', icon: BarChart3 },
  { id: 'staff', label: 'จัดการพนักงานและสิทธิ์', group: 'ผู้บริหาร', icon: Shield },
];

export const ErpPortal: React.FC<ErpPortalProps> = ({ user, onLogout }) => {
  const allowedSet = useMemo(() => {
    if (user.role === 'ADMIN') return new Set<string>(NAV_ITEMS.map((i) => i.id));
    return new Set<string>(user.allowed_views);
  }, [user]);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => allowedSet.has(item.id)),
    [allowedSet]
  );

  const [activeView, setActiveView] = useState<ErpViewId>(() => {
    return (visibleNavItems[0]?.id as ErpViewId) || 'dashboard';
  });

  useEffect(() => {
    if (!allowedSet.has(activeView) && visibleNavItems.length > 0) {
      setActiveView(visibleNavItems[0].id);
    }
  }, [allowedSet, activeView, visibleNavItems]);

  // Core state from Backend PostgreSQL
  const [products, setProducts] = useState<Product[]>([]);
  const [stockIns, setStockIns] = useState<StockInRecord[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [deliveries, setDeliveries] = useState<DeliverySlip[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [staffList, setStaffList] = useState<StaffUserPublic[]>([]);

  // Reports state
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const [reportYear, setReportYear] = useState<number>(currentYear);
  const [reportMonth, setReportMonth] = useState<number>(currentMonth);
  const [reportTab, setReportTab] = useState<'sales' | 'stock' | 'ar'>('sales');
  const [salesReport, setSalesReport] = useState<SalesSummaryReport | null>(null);
  const [stockReport, setStockReport] = useState<StockMovementReport | null>(null);
  const [stockFilterProductId, setStockFilterProductId] = useState<number | 'ALL'>('ALL');

  // UI state
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [docPreview, setDocPreview] = useState<DocPreviewPayload | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, ins, custs, qts, invs, dels, rcs] = await Promise.all([
        fetchProducts(),
        fetchStockIns(),
        fetchCustomers(),
        fetchQuotations(),
        fetchInvoices(),
        fetchDeliveries(),
        fetchReceipts(),
      ]);
      setProducts(prods);
      setStockIns(ins);
      setCustomers(custs);
      setQuotations(qts);
      setInvoices(invs);
      setDeliveries(dels);
      setReceipts(rcs);

      if (allowedSet.has('staff')) {
        const staff = await fetchStaffList();
        setStaffList(staff);
      }
      if (allowedSet.has('reports')) {
        const [rep, stkRep] = await Promise.all([
          fetchSalesSummary(reportYear),
          fetchStockMovementReport(reportYear, reportMonth),
        ]);
        setSalesReport(rep);
        setStockReport(stkRep);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจากเซิร์ฟเวอร์ได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [allowedSet, reportYear, reportMonth, showToast]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    if (!allowedSet.has('reports')) return;
    fetchSalesSummary(reportYear)
      .then(setSalesReport)
      .catch(() => {});
    fetchStockMovementReport(reportYear, reportMonth)
      .then(setStockReport)
      .catch(() => {});
  }, [reportYear, reportMonth, allowedSet]);

  const handleAction = async (fn: () => Promise<string>) => {
    try {
      const msg = await fn();
      showToast(msg, 'success');
      await loadAllData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  // KPI computations for Dashboard
  const todayStr = new Date().toISOString().split('T')[0];
  const pendingQTs = quotations.filter((q) => q.status === 'PENDING');
  const unshippedInvs = invoices.filter((i) => i.delivery_status !== 'SHIPPED');
  const unpaidInvs = invoices.filter((i) => i.payment_status !== 'PAID');
  const totalAR = unpaidInvs.reduce((s, i) => s + Number(i.remaining_balance ?? i.total_amount), 0);
  const lowStockProducts = products.filter((p) => p.good_stock <= 10);
  const totalDamaged = products.reduce((s, p) => s + p.damaged_stock, 0);
  const totalSalesAll = invoices.reduce((s, i) => s + Number(i.total_amount), 0);

  return (
    <div className="min-h-screen bg-slate-100 flex text-slate-800">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 print:hidden">
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center font-black text-lg shadow-sm">
              N
            </div>
            <div>
              <div className="font-black text-white text-sm leading-tight">Nongmook Stationery</div>
              <div className="text-[11px] text-sky-400 font-semibold">Backoffice ERP (PostgreSQL)</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="bg-slate-800/80 rounded-xl p-3">
            <div className="text-xs font-bold text-white truncate">{user.name}</div>
            <div className="text-[11px] text-sky-300 font-semibold mt-0.5">{user.role_name}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-0.5">@{user.username}</div>
          </div>
          <button
            onClick={onLogout}
            className="w-full py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex justify-between items-center print:hidden">
          <div>
            <h1 className="text-base font-black text-slate-900">
              {NAV_ITEMS.find((n) => n.id === activeView)?.label || 'ระบบจัดการหลังร้าน'}
            </h1>
            <p className="text-[11px] text-slate-500">
              เชื่อมต่อฐานข้อมูลจริง FastAPI + PostgreSQL | ผู้ใช้งาน: {user.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadAllData}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> รีเฟรชข้อมูล
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="px-6 pt-4 print:hidden">
            <div
              className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        <main className="flex-1 p-6 space-y-6 overflow-y-auto">
          {loading && products.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-slate-500 text-sm">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-sky-600" />
              กำลังโหลดข้อมูลจาก PostgreSQL...
            </div>
          ) : (
            <>
              {/* 1. DASHBOARD */}
              {activeView === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                      <div className="text-xs font-bold text-slate-500">ยอดขายสะสม (Invoices)</div>
                      <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                        ฿{totalSalesAll.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-sky-600 font-semibold mt-1">
                        จากใบแจ้งหนี้ทั้งหมด {invoices.length} ฉบับ
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                      <div className="text-xs font-bold text-slate-500">ลูกหนี้ค้างชำระ (AR)</div>
                      <div className="text-2xl font-black text-amber-600 font-mono mt-1">
                        ฿{totalAR.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        รอรับชำระ {unpaidInvs.length} ฉบับ
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                      <div className="text-xs font-bold text-slate-500">รอจัดส่งสินค้า (DO)</div>
                      <div className="text-2xl font-black text-indigo-600 font-mono mt-1">
                        {unshippedInvs.length} รายการ
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        ใบเสนอราคารออนุมัติ {pendingQTs.length} ฉบับ
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                      <div className="text-xs font-bold text-slate-500">แจ้งเตือนสต็อก / ชำรุด</div>
                      <div className="text-2xl font-black text-rose-600 font-mono mt-1">
                        {lowStockProducts.length} / {totalDamaged} แพ็ค
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        สินค้าใกล้หมด (≤10 แพ็ค) / ชำรุดรอเคลียร์
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. INVENTORY (GOOD STOCK) */}
              {activeView === 'inventory' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">คลังสินค้าพร้อมขาย (Good Stock)</h2>
                      <p className="text-[11px] text-slate-500">
                        คลิกที่รายการสินค้าเพื่อดูประวัติการรับเข้า (Stock-In History) — หน่วยนับขายมาตรฐาน: แพ็ค
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveModal({ type: 'addProduct' })}
                      className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> เพิ่มสินค้าใหม่ (Auto-SKU)
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">รหัส SKU</th>
                          <th className="py-3 px-4">ชื่อสินค้า</th>
                          <th className="py-3 px-4">หมวดหมู่</th>
                          <th className="py-3 px-4 text-right">ราคา/แพ็ค</th>
                          <th className="py-3 px-4 text-center">สต็อกพร้อมขาย</th>
                          <th className="py-3 px-4 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.map((p) => (
                          <tr
                            key={p.id}
                            onClick={() => setDetailProduct(p)}
                            className="hover:bg-sky-50/50 cursor-pointer transition"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-sky-700">{p.sku}</td>
                            <td className="py-3 px-4 font-bold text-slate-900">{p.name}</td>
                            <td className="py-3 px-4 text-slate-600">{p.category}</td>
                            <td className="py-3 px-4 text-right font-mono font-semibold">
                              ฿{Number(p.price).toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-black text-emerald-700">
                              {p.good_stock.toLocaleString()} {p.unit}
                            </td>
                            <td className="py-3 px-4 text-right space-x-1" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => setDetailProduct(p)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                              >
                                <History className="w-3 h-3" /> ประวัติ
                              </button>
                              <button
                                onClick={() => setActiveModal({ type: 'editProduct', product: p })}
                                className="px-2.5 py-1 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-lg font-bold inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" /> แก้ไข
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 3. DAMAGED STOCK */}
              {activeView === 'damaged' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-black text-slate-900">คลังสินค้าชำรุด / รอจำหน่ายทิ้ง (Damaged Stock)</h2>
                    <p className="text-[11px] text-slate-500">
                      สินค้าที่ตรวจพบชำรุดระหว่างขนส่งหรือในคลัง (แยกออกจากสต็อกพร้อมขาย)
                    </p>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">SKU</th>
                          <th className="py-3 px-4">ชื่อสินค้า</th>
                          <th className="py-3 px-4 text-center">จำนวนชำรุด</th>
                          <th className="py-3 px-4 text-right">ดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.filter((p) => p.damaged_stock > 0).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-400">
                              ไม่มีสินค้าชำรุดค้างในคลัง
                            </td>
                          </tr>
                        ) : (
                          products
                            .filter((p) => p.damaged_stock > 0)
                            .map((p) => (
                              <tr key={p.id}>
                                <td className="py-3 px-4 font-mono font-bold text-rose-700">{p.sku}</td>
                                <td className="py-3 px-4 font-bold">{p.name}</td>
                                <td className="py-3 px-4 text-center font-mono font-black text-rose-600">
                                  {p.damaged_stock} {p.unit}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => setActiveModal({ type: 'resolveDamaged', product: p })}
                                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> จัดการสต็อกชำรุด
                                  </button>
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 4. STOCK-IN */}
              {activeView === 'stockin' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">ประวัติการรับสินค้าเข้าคลัง (Stock-In)</h2>
                      <p className="text-[11px] text-slate-500">บันทึกรับสินค้าเข้าเพิ่มจำนวนสต็อกพร้อมขายทันที</p>
                    </div>
                    <button
                      onClick={() => setActiveModal({ type: 'stockIn' })}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> บันทึกรับสินค้าเข้าคลัง
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">เลขที่เอกสาร</th>
                          <th className="py-3 px-4">วันที่รับเข้า</th>
                          <th className="py-3 px-4">สินค้า</th>
                          <th className="py-3 px-4 text-center">จำนวน</th>
                          <th className="py-3 px-4">ผู้บันทึก</th>
                          <th className="py-3 px-4">หมายเหตุ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {stockIns.map((s) => {
                          const prod = products.find((p) => p.id === s.product_id);
                          return (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono font-bold text-sky-700">{s.doc_no}</td>
                              <td className="py-3 px-4">{s.received_date}</td>
                              <td className="py-3 px-4 font-semibold">
                                {prod ? `${prod.sku} — ${prod.name}` : `Product #${s.product_id}`}
                              </td>
                              <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700">
                                +{s.qty} แพ็ค
                              </td>
                              <td className="py-3 px-4">{s.created_by_name}</td>
                              <td className="py-3 px-4 text-slate-500">{s.note || '-'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 5. CUSTOMERS (CRM) */}
              {activeView === 'customers' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">ฐานข้อมูลลูกค้าองค์กร (CRM / ภ.พ.20)</h2>
                      <p className="text-[11px] text-slate-500">จัดการข้อมูลผู้เสียภาษีและที่อยู่จัดส่งสำหรับออกเอกสาร 5 ขั้นตอน</p>
                    </div>
                    <button
                      onClick={() => setActiveModal({ type: 'addCustomer' })}
                      className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> เพิ่มฐานข้อมูลลูกค้าใหม่
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">ชื่อองค์กร / บริษัท</th>
                          <th className="py-3 px-4">เลขผู้เสียภาษี</th>
                          <th className="py-3 px-4">VAT</th>
                          <th className="py-3 px-4">ผู้ติดต่อ / โทร</th>
                          <th className="py-3 px-4 text-right">ยอดซื้อสะสม</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customers.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-bold text-slate-900">
                              {c.name}
                              <div className="text-[11px] font-normal text-slate-500">{c.billing_address}</div>
                            </td>
                            <td className="py-3 px-4 font-mono">
                              {c.tax_id} ({c.branch})
                            </td>
                            <td className="py-3 px-4 font-bold">{c.vat_type}</td>
                            <td className="py-3 px-4">
                              {c.contact_person} <span className="text-slate-500">({c.phone})</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                              ฿{Number(c.total_spend || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 6. QUOTATION (QT) */}
              {activeView === 'quotation' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">1. ใบเสนอราคา (Quotation / Auto-PO)</h2>
                      <p className="text-[11px] text-slate-500">สร้างใบเสนอราคา เลข PO รันอัตโนมัติ (PO-001...) และแปลงเป็นใบแจ้งหนี้</p>
                    </div>
                    <button
                      onClick={() => setActiveModal({ type: 'createQT' })}
                      className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> สร้างใบเสนอราคาใหม่
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">เลขที่ QT / PO</th>
                          <th className="py-3 px-4">วันที่</th>
                          <th className="py-3 px-4">ลูกค้า</th>
                          <th className="py-3 px-4 text-right">ยอดรวมสุทธิ</th>
                          <th className="py-3 px-4 text-center">สถานะ</th>
                          <th className="py-3 px-4 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {quotations.map((q) => {
                          const cust = customers.find((c) => c.id === q.customer_id);
                          return (
                            <tr key={q.id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono">
                                <div className="font-bold text-sky-700">{q.doc_no}</div>
                                <div className="text-[11px] text-slate-500">{q.po_no}</div>
                              </td>
                              <td className="py-3 px-4">{q.doc_date}</td>
                              <td className="py-3 px-4 font-semibold">{cust?.name || `ลูกค้า #${q.customer_id}`}</td>
                              <td className="py-3 px-4 text-right font-mono font-bold">
                                ฿{Number(q.total_amount).toLocaleString()}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    q.status === 'PENDING'
                                      ? 'bg-amber-100 text-amber-800'
                                      : q.status === 'CONVERTED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  {q.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right space-x-1">
                                <button
                                  onClick={() => setDocPreview({ type: 'QT', doc: q })}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3 h-3" /> พิมพ์
                                </button>
                                {q.status === 'PENDING' && (
                                  <>
                                    <button
                                      onClick={() => setActiveModal({ type: 'convertQT', quotation: q })}
                                      className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold"
                                    >
                                      แปลงเป็น INV
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleAction(async () => {
                                          await cancelQuotation(q.id);
                                          return `ยกเลิกใบเสนอราคา ${q.doc_no} แล้ว`;
                                        })
                                      }
                                      className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg font-bold"
                                    >
                                      ยกเลิก
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 7. INVOICE (INV) */}
              {activeView === 'invoice' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-black text-slate-900">2. ใบแจ้งหนี้ / ใบกำกับภาษี (Invoices)</h2>
                    <p className="text-[11px] text-slate-500">ติดตามกำหนดชำระ (Due Date), ออกใบส่งของ (DO), และบันทึกรับชำระเงิน (RC)</p>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">เลขที่ INV / PO</th>
                          <th className="py-3 px-4">ลูกค้า</th>
                          <th className="py-3 px-4">ครบกำหนดชำระ</th>
                          <th className="py-3 px-4 text-right">ยอดสุทธิ / ค้างชำระ</th>
                          <th className="py-3 px-4 text-center">จัดส่ง / ชำระเงิน</th>
                          <th className="py-3 px-4 text-right">ดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {invoices.map((inv) => {
                          const isOverdue = inv.payment_status !== 'PAID' && inv.due_date < todayStr;
                          return (
                            <tr key={inv.id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono">
                                <div className="font-bold text-indigo-700">{inv.doc_no}</div>
                                <div className="text-[11px] text-slate-500">{inv.po_no}</div>
                              </td>
                              <td className="py-3 px-4 font-semibold">{inv.customer_name}</td>
                              <td className="py-3 px-4">
                                <span className="font-mono">{inv.due_date}</span>
                                {isOverdue && (
                                  <span className="ml-1.5 px-1.5 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-bold rounded">
                                    เกินกำหนด
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-mono">
                                <div className="font-bold">฿{Number(inv.total_amount).toLocaleString()}</div>
                                <div className="text-[11px] text-amber-700">
                                  ค้าง ฿{Number(inv.remaining_balance).toLocaleString()}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-center space-y-1">
                                <div className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                  {inv.delivery_status}
                                </div>
                                <div
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                    inv.payment_status === 'PAID'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : inv.payment_status === 'PARTIAL'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  {inv.payment_status}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right space-x-1">
                                <button
                                  onClick={() => setDocPreview({ type: 'INV', doc: inv })}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3 h-3" /> พิมพ์
                                </button>
                                {inv.delivery_status !== 'SHIPPED' && (
                                  <button
                                    onClick={() => setActiveModal({ type: 'issueDO', invoice: inv })}
                                    className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold"
                                  >
                                    ออก DO
                                  </button>
                                )}
                                {inv.payment_status === 'UNPAID' && (
                                  <button
                                    onClick={() => setActiveModal({ type: 'editInvoicePaymentTerm', invoice: inv })}
                                    className="px-2.5 py-1 bg-indigo-100 hover:bg-indigo-200 text-indigo-800 rounded-lg font-bold"
                                  >
                                    วิธีชำระ
                                  </button>
                                )}
                                {inv.payment_status !== 'PAID' && (
                                  <button
                                    onClick={() => setActiveModal({ type: 'recordPayment', invoice: inv })}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold"
                                  >
                                    รับชำระ
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 8. DELIVERY SLIPS (DO) */}
              {activeView === 'delivery' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-black text-slate-900">3. ใบส่งของและจัดส่ง (Delivery Orders)</h2>
                    <p className="text-[11px] text-slate-500">
                      จุดตัดสต็อกพร้อมขายเพียงจุดเดียว (Single Point of Stock Deduction) พร้อมรองรับแจ้งชำรุดและส่งล็อตเคลม
                    </p>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">เลขที่ DO / INV</th>
                          <th className="py-3 px-4">ลูกค้า / สินค้า</th>
                          <th className="py-3 px-4 text-center">ส่ง / รับจริง / ชำรุด</th>
                          <th className="py-3 px-4 text-center">ประเภท / สถานะ</th>
                          <th className="py-3 px-4 text-right">พิมพ์ & จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {deliveries.map((d) => {
                          const item = d.items[0];
                          return (
                            <tr key={d.id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono">
                                <div className="font-bold text-amber-700">{d.doc_no}</div>
                                <div className="text-[11px] text-slate-500">{d.invoice_doc_no}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">{d.customer_name}</div>
                                <div className="text-[11px] text-slate-500">{item?.product_name}</div>
                              </td>
                              <td className="py-3 px-4 text-center font-mono">
                                {item?.qty_shipped || 0} /{' '}
                                <span className="text-emerald-700 font-bold">{item?.qty_accepted || 0}</span> /{' '}
                                <span className="text-rose-600 font-bold">{item?.qty_damaged || 0}</span>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <div className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 inline-block">
                                  {d.slip_type}
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5">{d.status}</div>
                              </td>
                              <td className="py-3 px-4 text-right space-x-1">
                                <button
                                  onClick={() => setDocPreview({ type: 'DO', doc: d })}
                                  className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3 h-3" /> ใบส่งของ
                                </button>
                                <button
                                  onClick={() => setDocPreview({ type: 'LABEL', doc: d })}
                                  className="px-2 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold inline-flex items-center gap-1"
                                >
                                  <Tag className="w-3 h-3" /> ใบปะหน้า
                                </button>
                                {d.status === 'ACCEPTED' && (item?.qty_shipped || 0) > 0 && (
                                  <button
                                    onClick={() => setActiveModal({ type: 'transitDamage', delivery: d })}
                                    className="px-2 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg font-bold"
                                  >
                                    แจ้งชำรุด
                                  </button>
                                )}
                                {d.status === 'DAMAGED_REPORTED' && (
                                  <button
                                    onClick={() =>
                                      handleAction(async () => {
                                        const claim = await issueClaimDelivery(d.id);
                                        return `ออกใบส่งของล็อตเคลม ${claim.doc_no} เรียบร้อย`;
                                      })
                                    }
                                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold inline-flex items-center gap-1"
                                  >
                                    <PackageCheck className="w-3 h-3" /> ส่งล็อตเคลม
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 9. RECEIPTS (RC) */}
              {activeView === 'receipt' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-black text-slate-900">4. ใบเสร็จรับเงิน (Receipts)</h2>
                    <p className="text-[11px] text-slate-500">ประวัติการรับชำระเงินและหลักฐานอ้างอิงสลิป (Slip Ref)</p>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">เลขที่ RC</th>
                          <th className="py-3 px-4">วันที่</th>
                          <th className="py-3 px-4">อ้างอิง INV</th>
                          <th className="py-3 px-4">ลูกค้า</th>
                          <th className="py-3 px-4">ช่องทาง / Slip Ref</th>
                          <th className="py-3 px-4 text-right">ยอดรับชำระ</th>
                          <th className="py-3 px-4 text-right">พิมพ์</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {receipts.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono font-bold text-emerald-700">{r.doc_no}</td>
                            <td className="py-3 px-4">{r.doc_date}</td>
                            <td className="py-3 px-4 font-mono">
                              {r.invoice_doc_no} (งวด {r.installment_no})
                            </td>
                            <td className="py-3 px-4 font-semibold">{r.customer_name}</td>
                            <td className="py-3 px-4">
                              {r.payment_method} <span className="font-mono text-slate-500">({r.slip_ref})</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                              ฿{Number(r.amount_paid).toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => setDocPreview({ type: 'RC', doc: r })}
                                className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg font-bold inline-flex items-center gap-1"
                              >
                                <Printer className="w-3 h-3" /> พิมพ์ RC
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 10. REPORTS & EXCEL EXPORT */}
              {activeView === 'reports' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
                  <div className="flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">รายงานผู้บริหารและส่งออก Excel (3 หมวด)</h2>
                      <p className="text-[11px] text-slate-500">
                        สรุปยอดขายรายเดือนเปรียบเทียบรายปี (YoY), ความเคลื่อนไหวสต็อก, และลูกหนี้ค้างชำระ
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={reportYear}
                        onChange={(e) => setReportYear(Number(e.target.value))}
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                      >
                        <option value={currentYear}>ปี {currentYear}</option>
                        <option value={currentYear - 1}>ปี {currentYear - 1}</option>
                      </select>
                      <select
                        value={reportMonth}
                        onChange={(e) => setReportMonth(Number(e.target.value))}
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                      >
                        <option value={0}>สต็อกมูฟเมนต์: ทั้งปี</option>
                        <option value={1}>มกราคม (ม.ค.)</option>
                        <option value={2}>กุมภาพันธ์ (ก.พ.)</option>
                        <option value={3}>มีนาคม (มี.ค.)</option>
                        <option value={4}>เมษายน (เม.ย.)</option>
                        <option value={5}>พฤษภาคม (พ.ค.)</option>
                        <option value={6}>มิถุนายน (มิ.ย.)</option>
                        <option value={7}>กรกฎาคม (ก.ค.)</option>
                        <option value={8}>สิงหาคม (ส.ค.)</option>
                        <option value={9}>กันยายน (ก.ย.)</option>
                        <option value={10}>ตุลาคม (ต.ค.)</option>
                        <option value={11}>พฤศจิกายน (พ.ย.)</option>
                        <option value={12}>ธันวาคม (ธ.ค.)</option>
                      </select>
                      <a
                        href={getExportExcelUrl(reportYear, reportMonth)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
                      >
                        <Download className="w-4 h-4" /> Export Excel (.xlsx) ครบทั้ง 4 ชีต
                      </a>
                    </div>
                  </div>

                  {/* 3 Tabs */}
                  <div className="flex gap-2 border-b border-slate-200 pb-2">
                    <button
                      onClick={() => setReportTab('sales')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        reportTab === 'sales' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      1. ยอดขายรายเดือน / YoY
                    </button>
                    <button
                      onClick={() => setReportTab('stock')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        reportTab === 'stock' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      2. สต็อกมูฟเมนต์ (In/Out & Stock Card)
                    </button>
                    <button
                      onClick={() => setReportTab('ar')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        reportTab === 'ar' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      3. ลูกหนี้ค้างชำระ (AR)
                    </button>
                  </div>

                  {reportTab === 'sales' && salesReport && (() => {
                    const bestRow = salesReport.monthly_sales.reduce(
                      (best, row) =>
                        Number(row.current_year_total) > Number(best.current_year_total) ? row : best,
                      salesReport.monthly_sales[0] || { month_name: '-', current_year_total: 0 }
                    );

                    return (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="p-4 rounded-xl bg-sky-50 border border-sky-100">
                            <div className="text-xs text-sky-800 font-bold">ยอดขายรวมปี {salesReport.year}</div>
                            <div className="text-xl font-black font-mono text-sky-950 mt-1">
                              ฿{Number(salesReport.current_year_total).toLocaleString()}
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                            <div className="text-xs text-slate-600 font-bold">ยอดขายปีก่อน ({salesReport.previous_year})</div>
                            <div className="text-xl font-black font-mono text-slate-800 mt-1">
                              ฿{Number(salesReport.previous_year_total).toLocaleString()}
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
                            <div className="text-xs text-emerald-800 font-bold">เดือนที่ขายดีที่สุด / YoY รวม</div>
                            <div className="text-xl font-black text-emerald-900 mt-1">
                              {bestRow.month_name} (฿{Number(bestRow.current_year_total).toLocaleString()})
                            </div>
                            <div className="text-[11px] text-emerald-700 font-bold mt-0.5">
                              YoY:{' '}
                              {salesReport.yoy_growth_percent === null
                                ? '-'
                                : `${salesReport.yoy_growth_percent > 0 ? '+' : ''}${salesReport.yoy_growth_percent}%`}
                            </div>
                          </div>
                        </div>

                        <div className="overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                              <tr>
                                <th className="py-2.5 px-4">เดือน</th>
                                <th className="py-2.5 px-4 text-center">จำนวนใบเสร็จ</th>
                                <th className="py-2.5 px-4 text-right">ยอดขายปี {salesReport.year}</th>
                                <th className="py-2.5 px-4 text-right">ยอดขายปี {salesReport.previous_year}</th>
                                <th className="py-2.5 px-4 text-right">เติบโต YoY (%)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {salesReport.monthly_sales.map((m) => {
                                const cur = Number(m.current_year_total);
                                const prev = Number(m.previous_year_total);
                                const yoyPct = prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null;
                                return (
                                  <tr key={m.month}>
                                    <td className="py-2.5 px-4 font-bold">{m.month_name}</td>
                                    <td className="py-2.5 px-4 text-center font-mono">{m.receipt_count}</td>
                                    <td className="py-2.5 px-4 text-right font-mono font-bold">
                                      ฿{cur.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono text-slate-500">
                                      ฿{prev.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono font-bold">
                                      {yoyPct === null ? '-' : `${yoyPct > 0 ? '+' : ''}${yoyPct}%`}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}

                  {reportTab === 'stock' && stockReport && (() => {
                    const filteredMovements =
                      stockFilterProductId === 'ALL'
                        ? stockReport.movements
                        : stockReport.movements.filter((m) => m.product_id === stockFilterProductId);

                    return (
                      <div className="space-y-5">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="p-4 rounded-xl bg-sky-50 border border-sky-100">
                            <div className="text-xs text-sky-800 font-bold">ยอดยกมาต้นงวด (ยกยอดจากเดือนก่อน)</div>
                            <div className="text-lg font-black font-mono text-sky-950 mt-1">
                              {stockReport.total_opening_qty.toLocaleString()} แพ็ค
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
                            <div className="text-xs text-emerald-800 font-bold">รับเข้าในงวด (+)</div>
                            <div className="text-lg font-black font-mono text-emerald-700 mt-1">
                              +{stockReport.total_in_qty.toLocaleString()} แพ็ค
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-amber-50 border border-amber-100">
                            <div className="text-xs text-amber-800 font-bold">จ่ายออกในงวด (-)</div>
                            <div className="text-lg font-black font-mono text-amber-700 mt-1">
                              -{stockReport.total_out_qty.toLocaleString()} แพ็ค
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100">
                            <div className="text-xs text-indigo-800 font-bold">คงเหลือปลายงวด / มูลค่า</div>
                            <div className="text-lg font-black font-mono text-indigo-950 mt-1">
                              {stockReport.total_closing_qty.toLocaleString()} แพ็ค (฿{Number(stockReport.total_stock_value).toLocaleString()})
                            </div>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-xs font-black text-slate-800 mb-2">
                            สรุปยอดเคลื่อนไหวและยอดยกมาข้ามเดือน ({stockReport.month ? `เดือน ${stockReport.month}/${stockReport.year}` : `ทั้งปี ${stockReport.year}`})
                          </h3>
                          <div className="overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                <tr>
                                  <th className="py-2.5 px-3">SKU</th>
                                  <th className="py-2.5 px-3">สินค้า</th>
                                  <th className="py-2.5 px-3 text-center">ยอดยกมาต้นงวด</th>
                                  <th className="py-2.5 px-3 text-center">รับเข้า (+)</th>
                                  <th className="py-2.5 px-3 text-center">จ่ายออก (-)</th>
                                  <th className="py-2.5 px-3 text-center">คงเหลือปลายงวด</th>
                                  <th className="py-2.5 px-3 text-center">ชำรุดปัจจุบัน</th>
                                  <th className="py-2.5 px-3 text-right">มูลค่าปลายงวด</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {stockReport.summary.map((row) => (
                                  <tr key={row.product_id} className="hover:bg-slate-50">
                                    <td className="py-2.5 px-3 font-mono font-bold text-sky-700">{row.sku}</td>
                                    <td className="py-2.5 px-3 font-semibold">{row.name}</td>
                                    <td className="py-2.5 px-3 text-center font-mono">{row.opening_stock}</td>
                                    <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                                      +{row.total_in}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700">
                                      -{row.total_out}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-mono font-black text-slate-900">
                                      {row.closing_stock}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-600">
                                      {row.damaged_stock}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                                      ฿{Number(row.stock_value).toLocaleString()}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div>
                          <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                            <h3 className="text-xs font-black text-slate-800">
                              ประวัติสต็อกมูฟเมนต์รายรายการ (Stock Movement Ledger / Stock Card)
                            </h3>
                            <select
                              value={stockFilterProductId}
                              onChange={(e) =>
                                setStockFilterProductId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                              }
                              className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50"
                            >
                              <option value="ALL">แสดงสินค้าทั้งหมด ({stockReport.movements.length} รายการ)</option>
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.sku} — {p.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                <tr>
                                  <th className="py-2.5 px-3">วันที่</th>
                                  <th className="py-2.5 px-3">เลขที่เอกสาร</th>
                                  <th className="py-2.5 px-3">ประเภท</th>
                                  <th className="py-2.5 px-3">สินค้า</th>
                                  <th className="py-2.5 px-3 text-center">รับเข้า (+)</th>
                                  <th className="py-2.5 px-3 text-center">จ่ายออก (-)</th>
                                  <th className="py-2.5 px-3">หมายเหตุ / ลูกค้า</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {filteredMovements.length === 0 ? (
                                  <tr>
                                    <td colSpan={7} className="py-6 text-center text-slate-400">
                                      ยังไม่มีรายการเคลื่อนไหวสต็อก
                                    </td>
                                  </tr>
                                ) : (
                                  filteredMovements.map((mv, idx) => (
                                    <tr key={`${mv.doc_no}-${idx}`} className="hover:bg-slate-50">
                                      <td className="py-2.5 px-3 font-mono">{mv.date}</td>
                                      <td className="py-2.5 px-3 font-mono font-bold text-sky-700">{mv.doc_no}</td>
                                      <td className="py-2.5 px-3">
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            mv.qty_in > 0
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : 'bg-amber-100 text-amber-800'
                                          }`}
                                        >
                                          {mv.movement_type}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 font-semibold">
                                        <span className="font-mono text-slate-500 mr-1">{mv.sku}</span>
                                        {mv.product_name}
                                      </td>
                                      <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                                        {mv.qty_in > 0 ? `+${mv.qty_in}` : '-'}
                                      </td>
                                      <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700">
                                        {mv.qty_out > 0 ? `-${mv.qty_out}` : '-'}
                                      </td>
                                      <td className="py-2.5 px-3 text-slate-600">{mv.note}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {reportTab === 'ar' && (() => {
                    const overdueCount = unpaidInvs.filter((i) => i.due_date < todayStr).length;
                    return (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="p-4 rounded-xl bg-rose-50 border border-rose-100">
                            <div className="text-xs text-rose-800 font-bold">ยอดลูกหนี้ค้างชำระรวม</div>
                            <div className="text-lg font-black font-mono text-rose-700 mt-1">
                              ฿{totalAR.toLocaleString()}
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-amber-50 border border-amber-100">
                            <div className="text-xs text-amber-800 font-bold">จำนวนใบแจ้งหนี้ค้างชำระ</div>
                            <div className="text-lg font-black font-mono text-amber-800 mt-1">
                              {unpaidInvs.length} ฉบับ
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                            <div className="text-xs text-slate-700 font-bold">บิลเกินกำหนดชำระ (Overdue)</div>
                            <div className="text-lg font-black font-mono text-rose-600 mt-1">
                              {overdueCount} ฉบับ
                            </div>
                          </div>
                        </div>

                        <div className="overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                              <tr>
                                <th className="py-2.5 px-4">เลขที่ INV</th>
                                <th className="py-2.5 px-4">ลูกค้า</th>
                                <th className="py-2.5 px-4">ครบกำหนด</th>
                                <th className="py-2.5 px-4 text-right">ยอดรวม</th>
                                <th className="py-2.5 px-4 text-right">ชำระแล้ว</th>
                                <th className="py-2.5 px-4 text-right">ค้างชำระ</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {unpaidInvs.length === 0 ? (
                                <tr>
                                  <td colSpan={6} className="py-6 text-center text-slate-400">
                                    ไม่มีลูกหนี้ค้างชำระ
                                  </td>
                                </tr>
                              ) : (
                                unpaidInvs.map((i) => {
                                  const isOverdue = i.due_date < todayStr;
                                  return (
                                    <tr key={i.id}>
                                      <td className="py-2.5 px-4 font-mono font-bold text-indigo-700">{i.doc_no}</td>
                                      <td className="py-2.5 px-4 font-semibold">{i.customer_name}</td>
                                      <td className="py-2.5 px-4 font-mono">
                                        {i.due_date}
                                        {isOverdue && (
                                          <span className="ml-1.5 px-1.5 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-bold rounded">
                                            เกินกำหนด
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-4 text-right font-mono">
                                        ฿{Number(i.total_amount).toLocaleString()}
                                      </td>
                                      <td className="py-2.5 px-4 text-right font-mono text-emerald-700">
                                        ฿{Number(i.paid_amount).toLocaleString()}
                                      </td>
                                      <td className="py-2.5 px-4 text-right font-mono font-bold text-rose-600">
                                        ฿{Number(i.remaining_balance).toLocaleString()}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* 11. STAFF & RBAC */}
              {activeView === 'staff' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">จัดการพนักงานและสิทธิ์การเข้าถึง (RBAC)</h2>
                      <p className="text-[11px] text-slate-500">
                        เจ้าของร้านสามารถดูและกำหนดเมนูที่พนักงานแต่ละคนเข้าใช้งานได้
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveModal({ type: 'addStaff' })}
                      className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" /> เพิ่มพนักงานใหม่
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">ชื่อพนักงาน</th>
                          <th className="py-3 px-4">Username</th>
                          <th className="py-3 px-4">ตำแหน่ง</th>
                          <th className="py-3 px-4">สิทธิ์เข้าถึง</th>
                          <th className="py-3 px-4 text-center">สถานะ</th>
                          <th className="py-3 px-4 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {staffList.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                            <td className="py-3 px-4 font-mono">{s.username}</td>
                            <td className="py-3 px-4">{s.role_name}</td>
                            <td className="py-3 px-4 text-[11px] text-slate-600">
                              {s.allowed_views.length} เมนู ({s.allowed_views.slice(0, 3).join(', ')}
                              {s.allowed_views.length > 3 ? '...' : ''})
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  s.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {s.active ? 'ใช้งานอยู่' : 'ระงับสิทธิ์'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right space-x-1">
                              <button
                                onClick={() => setActiveModal({ type: 'editStaffPermissions', staff: s })}
                                className="px-2.5 py-1 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-lg font-bold inline-flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3" /> ดู/แก้สิทธิ์
                              </button>
                              {s.username !== 'admin' && (
                                <button
                                  onClick={() =>
                                    handleAction(async () => {
                                      const updated = await toggleStaffStatus(s.id);
                                      return `${updated.active ? 'เปิดใช้งาน' : 'ระงับบัญชี'} ${updated.name} แล้ว`;
                                    })
                                  }
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold"
                                >
                                  {s.active ? 'ระงับ' : 'เปิดใช้'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <ProductDetailModal product={detailProduct} onClose={() => setDetailProduct(null)} />
      <ErpModals
        activeModal={activeModal}
        products={products}
        customers={customers}
        quotations={quotations}
        invoices={invoices}
        onClose={() => setActiveModal(null)}
        onSuccess={async (msg) => {
          showToast(msg, 'success');
          await loadAllData();
        }}
      />
      <DocumentPreviewModal
        preview={docPreview}
        customers={customers}
        invoices={invoices}
        onClose={() => setDocPreview(null)}
      />
    </div>
  );
};
