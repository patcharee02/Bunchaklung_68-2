import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  PackagePlus,
  Plus,
  Receipt as ReceiptIcon,
  RotateCcw,
  Shield,
  Tag,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_ALLOWED_VIEWS } from '../../data/mockData';
import { ErpView } from '../../types';
import { ErpModals, ErpModalState } from './ErpModals';
import { ProductDetailModal } from './ProductDetailModal';
import { exportAllReportsExcel, exportSingleReportExcel } from '../../utils/exportExcel';

export const ErpPortal: React.FC = () => {
  const {
    state,
    erpView,
    switchErpView,
    openDocPreview,
    logout,
    resetDemoData,
    disposeDamagedStock,
    convertQTToInvoice,
    cancelQuotation,
    issueClaimDeliverySlip,
    toggleStaffActive,
  } = useApp();

  const [modal, setModal] = useState<ErpModalState>(null);
  const [detailProductId, setDetailProductId] = useState<number | null>(null);
  const [deliveryFilter, setDeliveryFilter] = useState<string>('ALL');
  const [reportTab, setReportTab] = useState<'sales' | 'stock' | 'ar'>('sales');
  const [reportYear, setReportYear] = useState<number>(2026);

  const staffUser = state.currentUser?.type === 'STAFF' ? state.currentUser : null;
  const role = staffUser?.role || 'ADMIN';
  const allowedViews = staffUser?.allowedViews || ROLE_ALLOWED_VIEWS[role];

  const navItems: { view: ErpView; label: string; icon: React.ReactNode }[] = [
    { view: 'dashboard', label: 'ภาพรวมธุรกิจ (Dashboard)', icon: <LayoutDashboard className="w-4 h-4" /> },
    { view: 'inventory', label: 'สินค้าคลังปกติ (Good Stock)', icon: <Boxes className="w-4 h-4" /> },
    { view: 'damaged', label: 'สินค้าชำรุด / เคลม', icon: <AlertTriangle className="w-4 h-4" /> },
    { view: 'stockin', label: 'รับของเข้าคลัง (Stock-In)', icon: <PackagePlus className="w-4 h-4" /> },
    { view: 'customers', label: 'ฐานข้อมูลลูกค้า (CRM)', icon: <Users className="w-4 h-4" /> },
    { view: 'quotation', label: '1. ใบเสนอราคา (QT)', icon: <FileText className="w-4 h-4" /> },
    { view: 'invoice', label: '2. ใบแจ้งหนี้ (INV)', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { view: 'delivery', label: '3. ใบส่งของตัดสต็อก (DO)', icon: <Truck className="w-4 h-4" /> },
    { view: 'receipt', label: '4. ใบเสร็จ/กำกับภาษี (RC)', icon: <ReceiptIcon className="w-4 h-4" /> },
    { view: 'reports', label: 'รายงานสรุป 3 หมวด', icon: <BarChart3 className="w-4 h-4" /> },
    { view: 'staff', label: 'สิทธิ์พนักงาน (Admin)', icon: <Shield className="w-4 h-4" /> },
  ];

  // Computed KPIs
  const totalGoodStock = state.products.reduce((s, p) => s + p.good_stock, 0);
  const totalDamagedStock = state.products.reduce((s, p) => s + (p.damaged_stock || 0), 0);
  const totalRevenue = state.receipts.reduce((s, r) => s + r.amountPaid, 0);
  const totalOutstanding = state.invoices.reduce((s, i) => s + i.remainingBalance, 0);

  const pendingQtCount = state.quotations.filter((q) => q.status === 'PENDING').length;
  const pendingDoCount = state.invoices.filter((i) => i.deliveryStatus !== 'SHIPPED').length;
  const lowStockCount = state.products.filter((p) => p.good_stock < 50).length;
  const unpaidInvCount = state.invoices.filter((i) => i.paymentStatus !== 'PAID').length;

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-800">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center font-black">
            B
          </div>
          <div>
            <div className="font-extrabold text-white text-sm">บัญชาคลัง ERP</div>
            <div className="text-[10px] text-sky-400 font-bold">{staffUser?.roleName || 'Admin'}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto text-xs">
          {navItems
            .filter((item) => allowedViews.includes(item.view))
            .map((item) => (
              <button
                key={item.view}
                onClick={() => switchErpView(item.view)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold transition text-left ${
                  erpView === item.view
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'hover:bg-slate-800 text-slate-300'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2 text-xs">
          <div className="flex gap-2">
            <button
              onClick={() => {
                if (confirm('รีเซ็ตข้อมูลจำลองกลับเป็นค่าเริ่มต้นทั้งหมด?')) resetDemoData();
              }}
              className="flex-1 flex items-center justify-center gap-1 bg-slate-800 hover:bg-amber-900/50 text-amber-300 py-1.5 rounded-lg text-[11px]"
            >
              <RotateCcw className="w-3 h-3" /> รีเซ็ต
            </button>
            <button
              onClick={logout}
              className="flex-1 flex items-center justify-center gap-1 bg-slate-800 hover:bg-rose-900/50 text-rose-300 py-1.5 rounded-lg text-[11px]"
            >
              <LogOut className="w-3 h-3" /> ออก
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex justify-between items-center">
          <div>
            <h1 className="font-extrabold text-slate-900 text-base">
              {navItems.find((n) => n.view === erpView)?.label}
            </h1>
            <p className="text-[11px] text-slate-500">
              ผู้ใช้งาน: <span className="font-bold text-slate-700">{staffUser?.name}</span> ({role})
            </p>
          </div>
          <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[11px] font-bold">
            React + TypeScript Mockup Mode
          </span>
        </header>

        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          {/* 1. DASHBOARD */}
          {erpView === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-bold text-slate-500">ยอดรับชำระแล้ว (Receipts)</div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">฿{totalRevenue.toLocaleString()}</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-bold text-slate-500">ลูกหนี้ค้างชำระ (AR)</div>
                  <div className="text-2xl font-black text-amber-600 mt-1">฿{totalOutstanding.toLocaleString()}</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-bold text-slate-500">สต็อกพร้อมขายรวม (Good Stock)</div>
                  <div className="text-2xl font-black text-sky-700 mt-1">{totalGoodStock.toLocaleString()} หน่วย</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-xs font-bold text-slate-500">สต็อกชำรุด (Damaged)</div>
                  <div className="text-2xl font-black text-rose-600 mt-1">{totalDamagedStock.toLocaleString()} หน่วย</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <h2 className="font-bold text-sm text-slate-900">งานที่ต้องติดตามด่วนวันนี้</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-sky-50 border border-sky-100 rounded-xl">
                    <div className="text-slate-600">ใบเสนอราคารออนุมัติ (QT)</div>
                    <div className="text-lg font-black text-sky-800">{pendingQtCount} คำขอ</div>
                  </div>
                  <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                    <div className="text-slate-600">บิลรอส่งมอบของ (DO)</div>
                    <div className="text-lg font-black text-indigo-800">{pendingDoCount} รายการ</div>
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                    <div className="text-slate-600">สินค้าสต็อกต่ำกว่าเกณฑ์ (&lt;50)</div>
                    <div className="text-lg font-black text-amber-800">{lowStockCount} รายการ</div>
                  </div>
                  <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl">
                    <div className="text-slate-600">ใบแจ้งหนี้ค้างรับชำระ</div>
                    <div className="text-lg font-black text-rose-800">{unpaidInvCount} ฉบับ</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. GOOD STOCK INVENTORY (CLICKABLE ITEMS FOR STOCK-IN HISTORY) */}
          {erpView === 'inventory' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-xs text-slate-600">
                  คลิกที่ <b>ชื่อสินค้า</b> หรือปุ่ม <b>"ดูประวัติรับเข้า"</b> เพื่อตรวจสอบประวัติการรับเข้าสินค้า
                </p>
                {role === 'ADMIN' && (
                  <button
                    onClick={() => setModal({ type: 'addProduct' })}
                    className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> เพิ่มสินค้าใหม่
                  </button>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">รหัสสินค้า (SKU)</th>
                      <th className="py-3 px-4">ชื่อสินค้า</th>
                      <th className="py-3 px-4">หมวดหมู่</th>
                      <th className="py-3 px-4">หน่วยนับขาย</th>
                      <th className="py-3 px-4 text-right">ราคาต่อหน่วย</th>
                      <th className="py-3 px-4 text-center bg-sky-50 font-bold text-sky-900">
                        สต็อกพร้อมขาย (Good Stock)
                      </th>
                      <th className="py-3 px-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.products.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 transition">
                          <td className="py-3 px-4 font-mono text-slate-500 font-bold">{p.sku}</td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setDetailProductId(p.id)}
                              className="font-bold text-slate-900 hover:text-sky-600 text-left transition inline-flex items-center gap-1.5 group cursor-pointer"
                            >
                              <span>{p.name}</span>
                              <Eye className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600" />
                            </button>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                              {p.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-bold text-sky-800">{p.unit}</td>
                          <td className="py-3 px-4 text-right font-bold">฿{p.price.toLocaleString()}</td>
                          <td className="py-3 px-4 text-center font-bold text-sky-700 bg-sky-50/50 text-sm">
                            <span
                              onClick={() => setDetailProductId(p.id)}
                              className="cursor-pointer hover:underline"
                            >
                              {p.good_stock.toLocaleString()} {p.unit}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap space-x-1">
                            <button
                              onClick={() => setDetailProductId(p.id)}
                              className="bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-300 font-bold px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1"
                            >
                              <History className="w-3.5 h-3.5" /> ดูประวัติรับเข้า
                            </button>
                            {role === 'ADMIN' && (
                              <button
                                onClick={() => setModal({ type: 'editProduct', product: p })}
                                className="bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 font-bold px-2 py-1 rounded-lg text-xs inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> แก้ไข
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

          {/* 3. DAMAGED STOCK */}
          {erpView === 'damaged' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-rose-50 border-b border-rose-200 text-rose-900 font-semibold">
                  <tr>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">สินค้า</th>
                    <th className="py-3 px-4 text-center">จำนวนชำรุดคงค้าง</th>
                    <th className="py-3 px-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.products.filter((p) => p.damaged_stock > 0).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        ไม่มีสินค้าชำรุดคงค้างในคลัง
                      </td>
                    </tr>
                  ) : (
                    state.products
                      .filter((p) => p.damaged_stock > 0)
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-4 font-mono">{p.sku}</td>
                          <td className="py-3 px-4 font-bold">{p.name}</td>
                          <td className="py-3 px-4 text-center font-bold text-rose-600">
                            {p.damaged_stock} {p.unit}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => {
                                if (confirm(`ยืนยันตัดจำหน่าย/ส่งคืนผู้ผลิต "${p.name}" จำนวน ${p.damaged_stock} ${p.unit}?`)) {
                                  disposeDamagedStock(p.id);
                                }
                              }}
                              className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-3 py-1 rounded-lg"
                            >
                              ตัดจำหน่าย / เคลมผู้ผลิต
                            </button>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 4. STOCK-IN */}
          {erpView === 'stockin' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setModal({ type: 'stockIn' })}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <PackageCheck className="w-4 h-4" /> + บันทึกรับของเข้าคลัง
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">เลขที่เอกสาร</th>
                      <th className="py-3 px-4">วันที่</th>
                      <th className="py-3 px-4">สินค้า</th>
                      <th className="py-3 px-4 text-center">จำนวนรับเข้า</th>
                      <th className="py-3 px-4">ผู้บันทึก</th>
                      <th className="py-3 px-4">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.stockIns.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-sky-700">{s.docNo}</td>
                        <td className="py-3 px-4 text-slate-500">{s.date}</td>
                        <td className="py-3 px-4 font-bold">{s.productName}</td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700">+{s.qty}</td>
                        <td className="py-3 px-4">{s.createdBy}</td>
                        <td className="py-3 px-4 text-slate-500 italic">{s.note || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. CUSTOMERS CRM */}
          {erpView === 'customers' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setModal({ type: 'addCustomer' })}
                  className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" /> เพิ่มฐานข้อมูลลูกค้าใหม่
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">องค์กร / บริษัท</th>
                      <th className="py-3 px-4">Tax ID</th>
                      <th className="py-3 px-4">ผู้ติดต่อ &amp; โทร</th>
                      <th className="py-3 px-4 text-center">เงื่อนไข VAT</th>
                      <th className="py-3 px-4 text-center">ออกใบเสนอราคา</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.customers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {c.name}
                          <span className="block text-[10px] font-normal text-slate-500">{c.branch}</span>
                        </td>
                        <td className="py-3 px-4 font-mono">{c.taxId}</td>
                        <td className="py-3 px-4">
                          {c.contactPerson} ({c.phone})
                        </td>
                        <td className="py-3 px-4 text-center font-bold">{c.vatType}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => setModal({ type: 'newQuotation', defaultCustomerId: c.id })}
                            className="bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold px-2.5 py-1 rounded-lg"
                          >
                            + สร้าง QT
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. QUOTATIONS */}
          {erpView === 'quotation' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setModal({ type: 'newQuotation' })}
                  className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <FilePlus2 className="w-4 h-4" /> + สร้างใบเสนอราคา (QT)
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">เลขที่ QT</th>
                      <th className="py-3 px-4">วันที่</th>
                      <th className="py-3 px-4">ลูกค้า</th>
                      <th className="py-3 px-4 text-right">ยอดสุทธิ</th>
                      <th className="py-3 px-4 text-center">สถานะ</th>
                      <th className="py-3 px-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.quotations.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-sky-700">
                          {q.docNo}
                          {q.poNo && q.poNo !== '-' && (
                            <span className="block text-[10px] text-slate-500 font-normal">PO: {q.poNo}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500">{q.date}</td>
                        <td className="py-3 px-4 font-bold">{q.customerName}</td>
                        <td className="py-3 px-4 text-right font-bold">฿{q.totalAmount.toLocaleString()}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              q.status === 'CONVERTED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : q.status === 'CANCELLED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {q.status === 'CONVERTED'
                              ? 'แปลงเป็น INV แล้ว'
                              : q.status === 'CANCELLED'
                              ? 'ยกเลิกแล้ว'
                              : 'รออนุมัติ'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => openDocPreview('QT', q.id)}
                            className="text-slate-600 hover:text-sky-700 p-1"
                            title="ดูตัวอย่างพิมพ์ QT"
                          >
                            <Eye className="w-4 h-4 inline" />
                          </button>
                          {q.status === 'PENDING' && (
                            <>
                              <button
                                onClick={() => convertQTToInvoice(q.id)}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1 rounded-lg"
                              >
                                แปลงเป็น INV
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm(`ยืนยันยกเลิกใบเสนอราคา ${q.docNo} หรือไม่?`)) {
                                    cancelQuotation(q.id);
                                  }
                                }}
                                className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded-lg"
                              >
                                ยกเลิก
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. INVOICES */}
          {erpView === 'invoice' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-3 px-4">เลขที่ INV</th>
                    <th className="py-3 px-4">ลูกค้า</th>
                    <th className="py-3 px-4">เงื่อนไข &amp; ครบกำหนด</th>
                    <th className="py-3 px-4 text-right">ยอดรวม</th>
                    <th className="py-3 px-4 text-right">ชำระแล้ว / คงเหลือ</th>
                    <th className="py-3 px-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.invoices.map((inv) => {
                    const isOverdue =
                      inv.dueDate && new Date(inv.dueDate) < new Date() && inv.paymentStatus !== 'PAID';
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                          {inv.docNo}
                          {inv.poNo && inv.poNo !== '-' && (
                            <span className="block text-[10px] text-sky-700 font-normal">PO: {inv.poNo}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-bold">{inv.customerName}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-700">{inv.paymentTerm}</span>
                          <div className="mt-0.5">
                            {isOverdue ? (
                              <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                ⚠️ เกินกำหนด ({inv.dueDate})
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-500">ครบกำหนด: {inv.dueDate}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-bold">฿{inv.totalAmount.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right">
                          <span className="text-emerald-700 font-bold">฿{inv.paidAmount.toLocaleString()}</span> /{' '}
                          <span className="text-amber-700 font-bold">฿{inv.remainingBalance.toLocaleString()}</span>
                        </td>
                        <td className="py-3 px-4 text-center space-x-1.5">
                          <button
                            onClick={() => openDocPreview('INV', inv.id)}
                            className="text-slate-600 hover:text-indigo-700 p-1"
                            title="ดูตัวอย่างพิมพ์ INV"
                          >
                            <Eye className="w-4 h-4 inline" />
                          </button>
                          {inv.paymentStatus !== 'PAID' && (
                            <button
                              onClick={() => setModal({ type: 'newReceipt', invoiceId: inv.id })}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                            >
                              <Wallet className="w-3.5 h-3.5" /> รับเงิน
                            </button>
                          )}
                          {inv.deliveryStatus !== 'SHIPPED' && allowedViews.includes('delivery') && (
                            <button
                              onClick={() => setModal({ type: 'newDelivery', invoiceId: inv.id })}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                            >
                              <Truck className="w-3.5 h-3.5" /> ส่งของตัดสต็อก
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 8. DELIVERY SLIPS */}
          {erpView === 'delivery' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <select
                  value={deliveryFilter}
                  onChange={(e) => setDeliveryFilter(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="ALL">แสดงใบส่งของทั้งหมด</option>
                  <option value="NORMAL">ส่งปกติ 100%</option>
                  <option value="PARTIAL">ทยอยส่ง (Partial)</option>
                  <option value="BACKORDER">ส่งส่วนค้าง (Backorder)</option>
                  <option value="CLAIM">ล็อตเคลม (Claim)</option>
                </select>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">เลขที่ DO</th>
                      <th className="py-3 px-4">อ้างอิง INV</th>
                      <th className="py-3 px-4">ลูกค้า</th>
                      <th className="py-3 px-4">ประเภท</th>
                      <th className="py-3 px-4">สินค้า</th>
                      <th className="py-3 px-4 text-center">ส่ง / รับ / ชำรุด</th>
                      <th className="py-3 px-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.deliverySlips
                      .filter((d) => deliveryFilter === 'ALL' || d.type === deliveryFilter)
                      .map((d) => {
                        const it = d.items[0];
                        return (
                          <tr key={d.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono font-bold text-amber-800">{d.docNo}</td>
                            <td className="py-3 px-4 font-mono text-slate-500">{d.invoiceDocNo}</td>
                            <td className="py-3 px-4 font-bold">{d.customerName}</td>
                            <td className="py-3 px-4 font-semibold">{d.type}</td>
                            <td className="py-3 px-4">{it.productName}</td>
                            <td className="py-3 px-4 text-center font-bold">
                              {it.qtyShipped} / <span className="text-emerald-700">{it.qtyAccepted}</span> /{' '}
                              <span className="text-rose-600">{it.qtyDamaged}</span>
                            </td>
                            <td className="py-3 px-4 text-center space-x-1.5 whitespace-nowrap">
                              <button
                                onClick={() => openDocPreview('DO', d.id)}
                                className="text-slate-600 hover:text-amber-700 p-1"
                                title="พิมพ์ใบส่งของ DO"
                              >
                                <Eye className="w-4 h-4 inline" />
                              </button>
                              <button
                                onClick={() => openDocPreview('LABEL', d.id)}
                                className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold px-2 py-0.5 rounded inline-flex items-center gap-1"
                              >
                                <Tag className="w-3.5 h-3.5" /> ใบปะหน้า
                              </button>
                              {d.status !== 'DAMAGED_REPORTED' && it.qtyAccepted > 0 && (
                                <button
                                  onClick={() => setModal({ type: 'transitDamage', deliveryId: d.id })}
                                  className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-2 py-0.5 rounded"
                                >
                                  แจ้งชำรุด
                                </button>
                              )}
                              {d.status === 'DAMAGED_REPORTED' && (
                                <button
                                  onClick={() => {
                                    const res = issueClaimDeliverySlip(d.id);
                                    alert(res.message);
                                  }}
                                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 font-bold px-2 py-0.5 rounded"
                                >
                                  ออก DO เคลม (+{it.qtyDamaged})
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

          {/* 9. RECEIPTS */}
          {erpView === 'receipt' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-3 px-4">เลขที่ RC</th>
                    <th className="py-3 px-4">อ้างอิง INV</th>
                    <th className="py-3 px-4">ลูกค้า</th>
                    <th className="py-3 px-4 text-center">งวดที่</th>
                    <th className="py-3 px-4">สลิปอ้างอิง</th>
                    <th className="py-3 px-4 text-right">ยอดรับชำระ</th>
                    <th className="py-3 px-4 text-center">พิมพ์</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.receipts.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700">{r.docNo}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{r.invoiceDocNo}</td>
                      <td className="py-3 px-4 font-bold">{r.customerName}</td>
                      <td className="py-3 px-4 text-center font-bold">งวดที่ {r.installmentNo}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{r.slipRef}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        ฿{r.amountPaid.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => openDocPreview('RC', r.id)}
                          className="text-slate-600 hover:text-emerald-700 p-1"
                          title="ดูใบเสร็จ/ใบกำกับภาษี"
                        >
                          <Eye className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 10. REPORTS */}
          {erpView === 'reports' && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'sales', label: '1. รายงานยอดขายและใบเสร็จ' },
                    { id: 'stock', label: '2. รายงานความเคลื่อนไหวสต็อก' },
                    { id: 'ar', label: '3. รายงานลูกหนี้ค้างชำระ' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setReportTab(tab.id as 'sales' | 'stock' | 'ar')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        reportTab === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportSingleReportExcel(reportTab, state, reportYear)}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Export หมวดนี้ (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => exportAllReportsExcel(state, reportYear)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 shadow-sm transition"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Export ทั้ง 3 หมวด (.xlsx)
                  </button>
                </div>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 text-xs">
                {reportTab === 'sales' && (() => {
                  const monthNames = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
                  const prevYear = reportYear - 1;
                  const availableYears = Array.from(
                    new Set([
                      2026,
                      2025,
                      ...state.receipts.map((r) => new Date(r.date).getFullYear()).filter((y) => !isNaN(y)),
                    ])
                  ).sort((a, b) => b - a);

                  const monthlyRows = monthNames.map((name, idx) => {
                    const m = idx + 1;
                    const curRecs = state.receipts.filter((r) => {
                      const d = new Date(r.date);
                      return d.getFullYear() === reportYear && d.getMonth() + 1 === m;
                    });
                    const prevRecs = state.receipts.filter((r) => {
                      const d = new Date(r.date);
                      return d.getFullYear() === prevYear && d.getMonth() + 1 === m;
                    });
                    return {
                      month: m,
                      name,
                      curTotal: curRecs.reduce((s, r) => s + r.amountPaid, 0),
                      prevTotal: prevRecs.reduce((s, r) => s + r.amountPaid, 0),
                      count: curRecs.length,
                    };
                  });

                  const curYearTotal = monthlyRows.reduce((s, r) => s + r.curTotal, 0);
                  const prevYearTotal = monthlyRows.reduce((s, r) => s + r.prevTotal, 0);
                  const yoyDiff = curYearTotal - prevYearTotal;
                  const yoyPct = prevYearTotal > 0 ? ((yoyDiff / prevYearTotal) * 100).toFixed(1) : null;

                  return (
                    <div className="space-y-5">
                      <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-slate-100">
                        <div className="space-y-1">
                          <div className="font-bold text-sm">สรุปยอดรับชำระทั้งหมด: ฿{totalRevenue.toLocaleString()}</div>
                          <p className="text-slate-500">จำนวนใบเสร็จรับเงินที่ออกแล้วทั้งหมด {state.receipts.length} ฉบับ</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-600 font-semibold">เลือกปีเปรียบเทียบ:</span>
                          <select
                            value={reportYear}
                            onChange={(e) => setReportYear(Number(e.target.value))}
                            className="border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold bg-white text-slate-800"
                          >
                            {availableYears.map((y) => (
                              <option key={y} value={y}>
                                ปี {y} (เทียบ {y - 1})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Yearly Comparison Cards */}
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                          <div className="text-[11px] font-bold text-emerald-800">ยอดขายรวมปี {reportYear}</div>
                          <div className="text-xl font-black text-emerald-950 mt-1">฿{curYearTotal.toLocaleString()}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[11px] font-bold text-slate-600">ยอดขายรวมปี {prevYear}</div>
                          <div className="text-xl font-black text-slate-800 mt-1">฿{prevYearTotal.toLocaleString()}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200">
                          <div className="text-[11px] font-bold text-sky-800">เปรียบเทียบรายปี (YoY)</div>
                          <div className={`text-xl font-black mt-1 ${yoyDiff >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {yoyDiff >= 0 ? '+' : ''}฿{yoyDiff.toLocaleString()}
                            {yoyPct !== null && (
                              <span className="text-xs ml-1.5 font-bold">({yoyDiff >= 0 ? '+' : ''}{yoyPct}%)</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Monthly Breakdown Table */}
                      <div className="border border-slate-200 rounded-xl overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                            <tr>
                              <th className="py-2.5 px-3">เดือน</th>
                              <th className="py-2.5 px-3 text-right">ยอดขายปี {reportYear}</th>
                              <th className="py-2.5 px-3 text-right">ยอดขายปี {prevYear}</th>
                              <th className="py-2.5 px-3 text-right">ผลต่างรายปี</th>
                              <th className="py-2.5 px-3 text-center">จำนวนใบเสร็จ ({reportYear})</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {monthlyRows.map((row) => {
                              const diff = row.curTotal - row.prevTotal;
                              return (
                                <tr key={row.month} className="hover:bg-slate-50">
                                  <td className="py-2 px-3 font-bold text-slate-800">{row.name}</td>
                                  <td className="py-2 px-3 text-right font-bold text-emerald-700">฿{row.curTotal.toLocaleString()}</td>
                                  <td className="py-2 px-3 text-right text-slate-600">฿{row.prevTotal.toLocaleString()}</td>
                                  <td className={`py-2 px-3 text-right font-semibold ${diff > 0 ? 'text-emerald-700' : diff < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                    {diff > 0 ? `+฿${diff.toLocaleString()}` : diff < 0 ? `-฿${Math.abs(diff).toLocaleString()}` : '-'}
                                  </td>
                                  <td className="py-2 px-3 text-center font-mono">{row.count}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}
                {reportTab === 'stock' && (
                  <div className="space-y-2">
                    <div className="font-bold text-sm">
                      สต็อกพร้อมขายรวม: {totalGoodStock.toLocaleString()} หน่วย | สต็อกชำรุด: {totalDamagedStock} หน่วย
                    </div>
                    <p className="text-slate-500">ประวัติการรับของเข้าทั้งหมด {state.stockIns.length} รอบ | ใบส่งของตัดสต็อก {state.deliverySlips.length} ฉบับ</p>
                  </div>
                )}
                {reportTab === 'ar' && (
                  <div className="space-y-2">
                    <div className="font-bold text-sm">ยอดลูกหนี้ค้างรับชำระรวม: ฿{totalOutstanding.toLocaleString()}</div>
                    <p className="text-slate-500">จำนวนใบแจ้งหนี้ที่ยังชำระไม่ครบ: {unpaidInvCount} ฉบับ</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 11. STAFF & RBAC (ADMIN ONLY) */}
          {erpView === 'staff' && role === 'ADMIN' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setModal({ type: 'addStaff' })}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <FileCheck2 className="w-4 h-4" /> + เพิ่มพนักงานใหม่
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">ชื่อพนักงาน</th>
                      <th className="py-3 px-4">Username</th>
                      <th className="py-3 px-4">ตำแหน่ง (RBAC Role)</th>
                      <th className="py-3 px-4">รายละเอียดสิทธิ์</th>
                      <th className="py-3 px-4 text-center">สถานะ</th>
                      <th className="py-3 px-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.staffList.map((s) => {
                      const sViews = s.allowedViews || ROLE_ALLOWED_VIEWS[s.role];
                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-bold">{s.name}</td>
                          <td className="py-3 px-4 font-mono">{s.username}</td>
                          <td className="py-3 px-4">{s.roleName}</td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-sky-700">{sViews.length} / 11 เมนู</span>
                            <span className="block text-[10px] text-slate-500">
                              {sViews.slice(0, 3).join(', ')}
                              {sViews.length > 3 ? ` (+อีก ${sViews.length - 3})` : ''}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            {s.active ? (
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-bold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> เปิดใช้งาน
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-full font-bold">
                                ระงับชั่วคราว
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center space-x-1.5 whitespace-nowrap">
                            <button
                              onClick={() => setModal({ type: 'editStaffPermissions', staff: s })}
                              className="bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-300 font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                            >
                              <Shield className="w-3.5 h-3.5" /> ดู / แก้ไขสิทธิ์
                            </button>
                            {s.role !== 'ADMIN' && (
                              <button
                                onClick={() => toggleStaffActive(s.id)}
                                className="px-2.5 py-1 border rounded-lg hover:bg-slate-100 font-semibold"
                              >
                                {s.active ? 'ระงับบัญชี' : 'เปิดบัญชี'}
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
        </div>
      </main>

      <ErpModals modal={modal} onClose={() => setModal(null)} />
      <ProductDetailModal
        productId={detailProductId}
        onClose={() => setDetailProductId(null)}
      />
    </div>
  );
};
