import * as XLSX from 'xlsx';
import { AppState } from '../types';

const MONTH_NAMES = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function buildSalesSheet(state: AppState, reportYear: number) {
  const prevYear = reportYear - 1;
  const rows = MONTH_NAMES.map((name, idx) => {
    const m = idx + 1;
    const curRecs = state.receipts.filter((r) => {
      const d = new Date(r.date);
      return d.getFullYear() === reportYear && d.getMonth() + 1 === m;
    });
    const prevRecs = state.receipts.filter((r) => {
      const d = new Date(r.date);
      return d.getFullYear() === prevYear && d.getMonth() + 1 === m;
    });
    const curTotal = curRecs.reduce((s, r) => s + r.amountPaid, 0);
    const prevTotal = prevRecs.reduce((s, r) => s + r.amountPaid, 0);
    return {
      เดือน: name,
      [`ยอดขายปี ${reportYear} (บาท)`]: curTotal,
      [`ยอดขายปี ${prevYear} (บาท)`]: prevTotal,
      'ผลต่างรายปี (บาท)': curTotal - prevTotal,
      [`จำนวนใบเสร็จ (${reportYear})`]: curRecs.length,
    };
  });
  return XLSX.utils.json_to_sheet(rows);
}

function buildStockSheet(state: AppState) {
  const rows = state.products.map((p) => {
    const inQty = state.stockIns
      .filter((s) => s.productId === p.id)
      .reduce((sum, s) => sum + s.qty, 0);
    return {
      'รหัสสินค้า (SKU)': p.sku,
      ชื่อสินค้า: p.name,
      หมวดหมู่: p.category,
      หน่วยนับ: p.unit,
      'ราคาส่ง (บาท)': p.price,
      'รับเข้าสะสม (แพ็ค)': inQty,
      'สต็อกพร้อมขาย (Good Stock)': p.good_stock,
      'สต็อกชำรุด (Damaged)': p.damaged_stock || 0,
    };
  });
  return XLSX.utils.json_to_sheet(rows);
}

function buildArSheet(state: AppState) {
  const rows = state.invoices.map((inv) => ({
    'เลขที่ใบแจ้งหนี้ (INV)': inv.docNo,
    'เลข PO ลูกค้า': inv.poNo || '-',
    ลูกค้าองค์กร: inv.customerName,
    วันที่ออกบิล: inv.date,
    วันครบกำหนดชำระ: inv.dueDate,
    เงื่อนไขชำระเงิน: inv.paymentTerm,
    'ยอดรวมทั้งสิ้น (บาท)': inv.totalAmount,
    'ชำระแล้ว (บาท)': inv.paidAmount,
    'ยอดค้างชำระ (บาท)': inv.remainingBalance,
    สถานะชำระเงิน: inv.paymentStatus,
    สถานะจัดส่ง: inv.deliveryStatus,
  }));
  return XLSX.utils.json_to_sheet(rows);
}

export function exportSingleReportExcel(
  tab: 'sales' | 'stock' | 'ar',
  state: AppState,
  reportYear: number
) {
  const wb = XLSX.utils.book_new();
  if (tab === 'sales') {
    XLSX.utils.book_append_sheet(wb, buildSalesSheet(state, reportYear), 'ยอดขายรายเดือน_YoY');
    XLSX.writeFile(wb, `รายงานยอดขาย_${reportYear}.xlsx`);
  } else if (tab === 'stock') {
    XLSX.utils.book_append_sheet(wb, buildStockSheet(state), 'ความเคลื่อนไหวสต็อก');
    XLSX.writeFile(wb, 'รายงานความเคลื่อนไหวสต็อก.xlsx');
  } else {
    XLSX.utils.book_append_sheet(wb, buildArSheet(state), 'ลูกหนี้ค้างชำระ');
    XLSX.writeFile(wb, 'รายงานลูกหนี้ค้างชำระ.xlsx');
  }
}

export function exportAllReportsExcel(state: AppState, reportYear: number) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildSalesSheet(state, reportYear), '1_ยอดขาย_YoY');
  XLSX.utils.book_append_sheet(wb, buildStockSheet(state), '2_ความเคลื่อนไหวสต็อก');
  XLSX.utils.book_append_sheet(wb, buildArSheet(state), '3_ลูกหนี้ค้างชำระ');
  XLSX.writeFile(wb, `รายงานสรุปทั้ง3หมวด_${reportYear}.xlsx`);
}
