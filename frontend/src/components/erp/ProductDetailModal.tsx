import React, { useEffect, useState } from 'react';
import { History, Loader2, X } from 'lucide-react';
import { Product, StockInRecord } from '../../types/erp';
import { fetchProductStockIns } from '../../services/api';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
}) => {
  const [records, setRecords] = useState<StockInRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchProductStockIns(product.id)
      .then((data) => {
        if (!cancelled) setRecords(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติรับเข้าได้');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [product]);

  if (!product) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-start border-b pb-3">
          <div>
            <span className="px-2 py-0.5 bg-sky-100 text-sky-800 text-[11px] font-mono font-bold rounded-md">
              {product.sku}
            </span>
            <h3 className="text-base font-black text-slate-900 mt-1">{product.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <History className="w-4 h-4 text-sky-600" /> ประวัติการรับเข้าสินค้าทั้งหมด (Stock-In History)
            </h4>
            <span className="text-[11px] text-slate-500 font-mono font-medium">
              รวม {records.length} รายการ
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">เลขที่รับเข้า</th>
                  <th className="py-2.5 px-3">วันที่</th>
                  <th className="py-2.5 px-3 text-center">จำนวนรับเข้า</th>
                  <th className="py-2.5 px-3">ผู้บันทึก</th>
                  <th className="py-2.5 px-3">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                      กำลังโหลดข้อมูลจากฐานข้อมูล...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      ยังไม่มีประวัติการรับเข้าสำหรับสินค้านี้
                    </td>
                  </tr>
                ) : (
                  records.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-sky-700">{s.doc_no}</td>
                      <td className="py-2.5 px-3 text-slate-600">{s.received_date}</td>
                      <td className="py-2.5 px-3 text-center font-bold text-emerald-700 bg-emerald-50/40 font-mono">
                        +{s.qty.toLocaleString()} {product.unit}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 font-medium">{s.created_by_name}</td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px] italic">{s.note || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
