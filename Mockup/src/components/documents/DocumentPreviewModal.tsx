import React from 'react';
import { Printer, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { toThaiBahtText } from '../../utils/thaiBaht';

export const DocumentPreviewModal: React.FC = () => {
  const { state, docPreview, closeDocPreview } = useApp();
  if (!docPreview) return null;

  const { type, id } = docPreview;

  const renderContent = () => {
    if (type === 'QT') {
      const doc = state.quotations.find((q) => q.id === id);
      if (!doc) return null;
      const cust = state.customers.find((c) => c.id === doc.customerId || c.name === doc.customerName);
      const validUntil = new Date(new Date(doc.date).getTime() + 15 * 86400000).toISOString().split('T')[0];

      let termText = 'ชำระเต็มจำนวน 100% ก่อนจัดส่งสินค้า';
      if (doc.paymentTerm === 'SPLIT_DEPOSIT') {
        termText = `แบ่งชำระ 2 งวด (มัดจำ 40% ฿${(doc.depositAmount || 0).toLocaleString()} / คงเหลือ 60% ก่อนส่งมอบ)`;
      } else if (doc.paymentTerm === 'CREDIT_POSTPAID') {
        termText = 'เครดิตเทอมองค์กร 30 วัน (ตรวจรับสินค้าก่อนวางบิลชำระเงิน)';
      }

      return (
        <div className="border-2 border-sky-600 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-sky-600 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center font-black text-lg">
                  B
                </div>
                <h2 className="text-xl font-black text-slate-900 font-sans tracking-tight">
                  ร้านบัญชาคลังเครื่องเขียน
                </h2>
              </div>
              <p className="text-slate-600 text-[11px] mt-1.5 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                เลขประจำตัวผู้เสียภาษี: <span className="font-mono font-bold text-slate-800">0105561099999</span> (สำนักงานใหญ่)
                <br />
                โทรศัพท์: 02-999-8888 | อีเมล: sales@banchastationery.co.th
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-sky-800 text-white font-black text-sm tracking-widest px-4 py-1.5 rounded-md uppercase">
                ใบเสนอราคา / QUOTATION
              </div>
              {doc.status === 'CANCELLED' && (
                <div className="mt-1 inline-block bg-rose-600 text-white font-black text-xs px-3 py-1 rounded-md ml-2">
                  ยกเลิกแล้ว / CANCELLED
                </div>
              )}
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่เอกสาร:</span>{' '}
                  <span className="font-mono font-bold text-sky-900 text-sm">{doc.docNo}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่ออก:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.date}</span>
                </div>
                <div>
                  <span className="text-slate-500">กำหนดยืนราคาถึง:</span>{' '}
                  <span className="font-bold text-amber-700">{validUntil} (15 วัน)</span>
                </div>
                {doc.poNo && doc.poNo !== '-' && (
                  <div>
                    <span className="text-slate-500">เลขที่ PO ลูกค้า:</span>{' '}
                    <span className="font-mono font-bold text-slate-800">{doc.poNo}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-sky-50/40 p-4 rounded-xl border border-sky-100 text-[11px]">
            <div>
              <div className="font-bold text-sky-900 mb-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-600" /> ข้อมูลลูกค้า / องค์กรที่เสนอราคา:
              </div>
              <div className="font-bold text-slate-900 text-xs">{doc.customerName}</div>
              <div className="text-slate-600 mt-0.5">
                เลขประจำตัวผู้เสียภาษี: <span className="font-mono">{cust?.taxId || '-'}</span> ({cust?.branch || 'สำนักงานใหญ่'})
              </div>
              <div className="text-slate-600">ที่อยู่จดทะเบียน: {cust?.billingAddress || 'ตามเอกสาร ภ.พ.20'}</div>
              <div className="text-slate-600">
                ผู้ติดต่อ: {cust?.contactPerson || '-'} | โทร: {cust?.phone || '-'}
              </div>
            </div>
            <div className="text-right border-l border-sky-100 pl-4 space-y-1">
              <div className="font-bold text-sky-900 mb-1">เงื่อนไขการค้าและส่งมอบ:</div>
              <div>
                <span className="text-slate-500">เงื่อนไขภาษี:</span>{' '}
                <span className="font-bold text-slate-800">{doc.vatType}</span>
              </div>
              <div>
                <span className="text-slate-500">เงื่อนไขชำระเงิน:</span>{' '}
                <span className="font-bold text-slate-800">{termText}</span>
              </div>
              <div>
                <span className="text-slate-500">ระยะเวลาจัดส่ง:</span>{' '}
                <span className="font-semibold text-slate-800">3-5 วันทำการหลังยืนยันสั่งซื้อ</span>
              </div>
              <div>
                <span className="text-slate-500">พนักงานขาย:</span>{' '}
                <span className="font-semibold text-slate-800">ฝ่ายขายส่งองค์กร (B2B Sales)</span>
              </div>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-200 text-xs">
            <thead className="bg-sky-900 text-white font-semibold">
              <tr>
                <th className="py-2.5 px-3 border border-sky-800 text-center w-12">ลำดับ</th>
                <th className="py-2.5 px-3 border border-sky-800">รายการสินค้า / รายละเอียด</th>
                <th className="py-2.5 px-3 border border-sky-800 text-center w-24">จำนวน</th>
                <th className="py-2.5 px-3 border border-sky-800 text-right w-28">ราคา/แพ็ก</th>
                <th className="py-2.5 px-3 border border-sky-800 text-right w-20">ส่วนลด</th>
                <th className="py-2.5 px-3 border border-sky-800 text-right w-32">จำนวนเงิน (บาท)</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 divide-y divide-slate-200">
              {doc.items.map((it, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-3 border border-slate-200 text-center text-slate-500">{idx + 1}</td>
                  <td className="py-2.5 px-3 border border-slate-200">
                    <span className="font-bold text-slate-900">{it.productName}</span>
                    <span className="block text-[11px] text-slate-500">มาตรฐานเครื่องเขียนขายส่งสำหรับองค์กร</span>
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-center font-bold text-slate-800">
                    {it.qty} แพ็ก
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right">
                    ฿{it.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right text-slate-400">0.00%</td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right font-bold text-slate-900">
                    ฿{it.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-12 gap-4 items-start pt-2">
            <div className="col-span-7 bg-slate-50 p-4 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1.5">
              <div className="font-bold text-slate-800">ข้อกำหนดและเงื่อนไข (Terms &amp; Conditions):</div>
              <p>1. ใบเสนอราคานี้กำหนดยืนราคาภายใน 15 วัน นับแต่วันที่ออกเอกสาร</p>
              <p>2. การออกใบเสนอราคายังไม่มีผลผูกพันเป็นการตัดสต็อกสินค้าในคลัง</p>
              <p>3. ระบบจะทำการตัดสต็อกจริงเมื่อมีการออก "ใบส่งของ (Delivery Slip)" เท่านั้น</p>
              <p>4. หากตกลงสั่งซื้อตามใบเสนอราคานี้ โปรดลงนามยืนยันและส่งกลับฝ่ายขาย</p>
            </div>
            <div className="col-span-5 bg-sky-50/50 p-4 rounded-xl border border-sky-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">มูลค่ารวมก่อนภาษี:</span>
                <span className="font-bold text-slate-900">
                  ฿{doc.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">ภาษีมูลค่าเพิ่ม ({doc.vatType}):</span>
                <span className="font-bold text-slate-900">
                  ฿{doc.vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-base font-black text-sky-950 pt-2 border-t-2 border-sky-300">
                <span>ยอดสุทธิรวมทั้งสิ้น:</span>
                <span className="text-sky-800 font-mono">
                  ฿{doc.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs border-t border-slate-200">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <div className="text-[11px] font-bold text-slate-700">ในนาม ร้านบัญชาคลังเครื่องเขียน</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-8" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( ฝ่ายขายและเสนอราคาองค์กร )</p>
                <p className="text-slate-400">วันที่ ...... / ...... / 2569</p>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <div className="text-[11px] font-bold text-slate-700">
                ยืนยันการสั่งซื้อโดยลูกค้า (Customer Acceptance)
              </div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-8" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( ผู้อนุมัติสั่งซื้อ / ประทับตราสำคัญ )</p>
                <p className="text-slate-400">วันที่ ...... / ...... / 2569</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (type === 'INV') {
      const doc = state.invoices.find((i) => i.id === id);
      if (!doc) return null;
      const cust = state.customers.find((c) => c.id === doc.customerId || c.name === doc.customerName);
      const isOverdue = doc.dueDate && new Date(doc.dueDate) < new Date() && doc.paymentStatus !== 'PAID';

      let termText = 'ชำระเต็มจำนวน 100% ก่อนจัดส่งสินค้า';
      if (doc.paymentTerm === 'SPLIT_DEPOSIT') {
        termText = `แบ่งชำระ 2 งวด (มัดจำ 40% ฿${(doc.depositAmount || 0).toLocaleString()} / งวดปิดท้าย 60%)`;
      } else if (doc.paymentTerm === 'CREDIT_POSTPAID') {
        termText = 'เครดิตเทอม 30 วัน (ตรวจรับสินค้าก่อนวางบิลชำระเงิน)';
      }

      return (
        <div className="border-2 border-indigo-600 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-indigo-600 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-black text-sm">
                  INV
                </div>
                <h2 className="text-xl font-black text-slate-900 font-sans tracking-tight">
                  ร้านบัญชาคลังเครื่องเขียน
                </h2>
              </div>
              <p className="text-slate-600 text-[11px] mt-1.5 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                เลขประจำตัวผู้เสียภาษี: <span className="font-mono font-bold text-slate-800">0105561099999</span> (สำนักงานใหญ่)
                <br />
                ฝ่ายการเงินและการบัญชี: 02-999-8888 ต่อ 102
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-indigo-900 text-white font-black text-sm tracking-widest px-4 py-1.5 rounded-md uppercase">
                ใบแจ้งหนี้ / ใบวางบิล (INVOICE / BILLING)
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่ใบแจ้งหนี้:</span>{' '}
                  <span className="font-mono font-bold text-indigo-900 text-sm">{doc.docNo}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่วางบิล:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.date}</span>
                </div>
                <div>
                  <span className="text-slate-500">อ้างอิงใบเสนอราคา:</span>{' '}
                  <span className="font-mono font-bold text-slate-700">{doc.quotationDocNo}</span>
                </div>
                {doc.poNo && doc.poNo !== '-' && (
                  <div>
                    <span className="text-slate-500">เลขที่ PO ลูกค้า:</span>{' '}
                    <span className="font-mono font-bold text-slate-800">{doc.poNo}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className={`border-2 p-4 rounded-xl flex items-center justify-between text-xs ${
              isOverdue ? 'border-rose-400 bg-rose-50/50' : 'border-indigo-200 bg-indigo-50'
            }`}
          >
            <div className="space-y-0.5">
              <div className={`font-bold flex items-center gap-2 ${isOverdue ? 'text-rose-900' : 'text-indigo-950'}`}>
                <span className={`w-3 h-3 rounded-full ${isOverdue ? 'bg-rose-600' : 'bg-indigo-600'}`} />
                วันครบกำหนดชำระเงิน (PAYMENT DUE DATE):{' '}
                <span className={`font-mono font-black text-sm ${isOverdue ? 'text-rose-700' : 'text-indigo-700'}`}>
                  {doc.dueDate}
                </span>
                {isOverdue && (
                  <span className="bg-rose-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">เกินกำหนดชำระ</span>
                )}
              </div>
              <div className="text-slate-600 text-[11px]">เงื่อนไขการชำระ: {termText}</div>
            </div>
            <div className="text-right">
              <span className="text-slate-500 text-[11px] block">สถานะยอดเงิน:</span>
              <span
                className={`font-bold text-xs ${
                  doc.paymentStatus === 'PAID'
                    ? 'text-emerald-700'
                    : doc.paymentStatus === 'PARTIAL'
                    ? 'text-amber-700'
                    : 'text-rose-700'
                }`}
              >
                {doc.paymentStatus === 'PAID'
                  ? '✓ ชำระครบถ้วนแล้ว'
                  : doc.paymentStatus === 'PARTIAL'
                  ? 'ชำระมัดจำแล้ว ค้างงวดสุดท้าย'
                  : 'รอรับชำระ'}
              </span>
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-[11px]">
            <div className="font-bold text-slate-800 mb-1">ข้อมูลผู้วางบิล / ลูกค้า:</div>
            <div className="font-bold text-slate-900 text-xs">{doc.customerName}</div>
            <div className="text-slate-600 mt-0.5">
              เลขประจำตัวผู้เสียภาษี: <span className="font-mono">{cust?.taxId || '-'}</span> ({cust?.branch || 'สำนักงานใหญ่'})
            </div>
            <div className="text-slate-600">
              ที่อยู่ออกใบแจ้งหนี้/ใบกำกับภาษี: {cust?.billingAddress || 'ตามเอกสาร ภ.พ.20'}
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-200 text-xs">
            <thead className="bg-indigo-900 text-white font-semibold">
              <tr>
                <th className="py-2.5 px-3 border border-indigo-800 text-center w-12">ลำดับ</th>
                <th className="py-2.5 px-3 border border-indigo-800">รายการสินค้า</th>
                <th className="py-2.5 px-3 border border-indigo-800 text-center w-24">สั่งซื้อ</th>
                <th className="py-2.5 px-3 border border-indigo-800 text-center w-24">ส่งมอบแล้ว</th>
                <th className="py-2.5 px-3 border border-indigo-800 text-right w-28">ราคา/แพ็ก</th>
                <th className="py-2.5 px-3 border border-indigo-800 text-right w-32">จำนวนเงิน (บาท)</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 divide-y divide-slate-200">
              {doc.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 border border-slate-200 text-center text-slate-500">{idx + 1}</td>
                  <td className="py-2.5 px-3 border border-slate-200">
                    <span className="font-bold text-slate-900">{it.productName}</span>
                    <span className="block text-[11px] text-slate-500">อ้างอิงใบเสนอราคา {doc.quotationDocNo}</span>
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-center font-bold text-slate-800">
                    {it.qtyOrdered} แพ็ก
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-center font-bold text-indigo-700">
                    {it.qtyDelivered || 0} แพ็ก
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right">
                    ฿{it.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 border border-slate-200 text-right font-bold text-slate-900">
                    ฿{it.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-12 gap-4 items-start pt-2">
            <div className="col-span-7 bg-indigo-50/40 p-4 rounded-xl border border-indigo-200 text-[11px] text-slate-700 space-y-2">
              <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-indigo-700" /> ข้อมูลบัญชีธนาคารสำหรับโอนชำระเงิน:
              </div>
              <div className="bg-white p-3 rounded-lg border border-indigo-100 space-y-1 font-sans">
                <div>
                  ธนาคาร: <span className="font-bold text-slate-900">ธนาคารกสิกรไทย (KBANK)</span> สาขาสาทร
                </div>
                <div>
                  ชื่อบัญชี: <span className="font-bold text-slate-900">บริษัท บัญชาคลังเครื่องเขียน จำกัด</span>
                </div>
                <div>
                  เลขที่บัญชีกระแสรายวัน: <span className="font-mono font-bold text-indigo-700 text-sm">029-1-88492-3</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500">
                * กรุณาส่งสลิปหลักฐานการโอนพร้อมระบุเลขที่ใบแจ้งหนี้ {doc.docNo} มาที่ account@banchastationery.co.th
              </p>
            </div>
            <div className="col-span-5 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600">มูลค่ารวมก่อนภาษี:</span>
                <span className="font-bold text-slate-900">
                  ฿{doc.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">ภาษีมูลค่าเพิ่ม ({doc.vatType}):</span>
                <span className="font-bold text-slate-900">
                  ฿{doc.vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5">
                <span className="text-slate-600">ยอดรวมทั้งสิ้น:</span>
                <span className="font-bold text-slate-900">
                  ฿{doc.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>หัก ยอดที่ชำระแล้ว:</span>
                <span className="font-bold font-mono">
                  -฿{doc.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-base font-black text-indigo-950 pt-2 border-t-2 border-indigo-400">
                <span>ยอดคงเหลือที่ต้องชำระ:</span>
                <span className="text-indigo-800 font-mono">
                  ฿{doc.remainingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs border-t border-slate-200">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <div className="text-[11px] font-bold text-slate-700">ผู้วางบิล / เจ้าหน้าที่การเงิน (Billed By)</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-8" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( ร้านบัญชาคลังเครื่องเขียน )</p>
                <p className="text-slate-400">วันที่ ...... / ...... / 2569</p>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <div className="text-[11px] font-bold text-slate-700">ผู้รับวางบิล / แผนกการเงินลูกค้า (Received By)</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-8" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( ................................................................ )</p>
                <p className="text-slate-400">นัดชำระเงินวันที่ ...... / ...... / 2569</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (type === 'DO') {
      const doc = state.deliverySlips.find((d) => d.id === id);
      if (!doc) return null;

      let typeLabel = 'ส่งมอบปกติ 100%';
      if (doc.type === 'PARTIAL') typeLabel = 'ทยอยส่งมอบบางส่วน (Partial Delivery)';
      else if (doc.type === 'BACKORDER') typeLabel = 'ส่งมอบส่วนค้าง (Backorder Delivery)';
      else if (doc.type === 'CLAIM') typeLabel = 'ส่งมอบสินค้าทดแทนเคลมชำรุด (Claim Replacement)';

      return (
        <div className="border-2 border-amber-500 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-amber-500 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-black text-base">
                  DO
                </div>
                <h2 className="text-xl font-black text-slate-900 font-sans tracking-tight">
                  ร้านบัญชาคลังเครื่องเขียน
                </h2>
              </div>
              <p className="text-slate-600 text-[11px] mt-1.5 leading-relaxed">
                แผนกคลังสินค้าและการกระจายพัสดุ (Logistics &amp; Distribution Center)
                <br />
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120 | ฝ่ายจัดส่ง: 02-999-8888 ต่อ 201
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-amber-600 text-white font-black text-sm tracking-widest px-4 py-1.5 rounded-md uppercase">
                ใบส่งสินค้า / ใบตรวจรับพัสดุ (DELIVERY ORDER)
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่ใบส่งของ:</span>{' '}
                  <span className="font-mono font-bold text-amber-900 text-sm">{doc.docNo}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่จัดส่งมอบ:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.date}</span>
                </div>
                <div>
                  <span className="text-slate-500">อ้างอิงใบแจ้งหนี้:</span>{' '}
                  <span className="font-mono font-bold text-slate-700">{doc.invoiceDocNo}</span>
                </div>
                {doc.poNo && doc.poNo !== '-' && (
                  <div>
                    <span className="text-slate-500">เลขที่ PO ลูกค้า:</span>{' '}
                    <span className="font-mono font-bold text-slate-800">{doc.poNo}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-300 p-3.5 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-amber-600 text-white rounded font-bold text-[11px]">จุดตัดสต็อกสินค้า</span>
              <span className="text-amber-950 font-bold">ประเภทการจัดส่ง: {typeLabel}</span>
            </div>
            <div className="text-slate-500 text-[11px] italic">
              * เอกสารสำหรับการตรวจนับพัสดุคลังสินค้า ไม่แสดงมูลค่าทางการเงิน
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div className="font-bold text-slate-800 mb-1 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> สถานที่จัดส่งสินค้า (Delivery Destination):
            </div>
            <div className="font-bold text-slate-900 text-sm">{doc.customerName}</div>
            <div className="text-slate-700 mt-1 font-medium">
              ที่อยู่จัดส่งหน้างาน: <span className="text-slate-900 font-semibold">{doc.shippingAddress}</span>
            </div>
            <div className="text-slate-600 mt-0.5">
              ผู้รับพัสดุหน้างาน: <span className="font-bold text-slate-800">{doc.contactPerson}</span> | โทรศัพท์:{' '}
              <span className="font-bold font-mono text-slate-800">{doc.contactPhone}</span>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-200 text-xs">
            <thead className="bg-amber-800 text-white font-semibold">
              <tr>
                <th className="py-2.5 px-3 border border-amber-700 text-center w-12">ลำดับ</th>
                <th className="py-2.5 px-3 border border-amber-700 w-28">รหัสสินค้า</th>
                <th className="py-2.5 px-3 border border-amber-700">รายการสินค้า (แพ็ก)</th>
                <th className="py-2.5 px-3 border border-amber-700 text-center w-28">จำนวนส่งมอบ</th>
                <th className="py-2.5 px-3 border border-amber-700 text-center w-36">สภาพกล่องพัสดุ</th>
                <th className="py-2.5 px-3 border border-amber-700 text-center w-28">รับจริง</th>
                <th className="py-2.5 px-3 border border-amber-700 w-28">หมายเหตุ</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 divide-y divide-slate-200">
              {doc.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-3 px-3 border border-slate-200 text-center text-slate-500">{idx + 1}</td>
                  <td className="py-3 px-3 border border-slate-200 font-mono text-[11px] text-slate-500">
                    SKU-STN-{String(it.productId).padStart(4, '0')}
                  </td>
                  <td className="py-3 px-3 border border-slate-200">
                    <span className="font-bold text-slate-900 text-xs">{it.productName}</span>
                    <span className="block text-[11px] text-slate-500">หน่วยบรรจุ: กล่อง/แพ็กมาตรฐานโรงงาน</span>
                  </td>
                  <td className="py-3 px-3 border border-slate-200 text-center font-bold text-amber-900 bg-amber-50/50 text-sm">
                    {it.qtyShipped} แพ็ก
                  </td>
                  <td className="py-3 px-3 border border-slate-200 text-center text-[11px] text-slate-600">
                    [ ✓ ] สมบูรณ์ 100%
                    <br />[ &nbsp;&nbsp; ] กล่องบุบฉีกขาด
                  </td>
                  <td className="py-3 px-3 border border-slate-200 text-center font-bold text-emerald-800 text-sm">
                    {it.qtyAccepted} แพ็ก
                  </td>
                  <td className="py-3 px-3 border border-slate-200 text-slate-500 text-[11px]">
                    {it.qtyDamaged > 0 ? (
                      <span className="text-rose-600 font-bold">ชำรุด {it.qtyDamaged} แพ็ก</span>
                    ) : (
                      'ปกติ'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">คำรับรองการตรวจรับพัสดุ:</div>
            <p>
              ข้าพเจ้าได้ตรวจสอบสินค้าตามรายการข้างต้นแล้ว พบว่าถูกต้องครบถ้วนตามจำนวนที่ระบุ และบรรจุภัณฑ์อยู่ในสภาพเรียบร้อยสมบูรณ์
              หากพบสินค้าชำรุดจากการขนส่ง โปรดแจ้งพนักงานจัดส่งทันทีเพื่อลงบันทึกในใบตรวจรับนี้
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-6 text-center text-xs border-t border-slate-200">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="text-[11px] font-bold text-slate-700">1. ผู้จัดของ / ฝ่ายคลังสินค้า</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-4" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( พนักงานจัดของคลัง )</p>
                <p className="text-slate-400">วันที่ ....../....../......</p>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="text-[11px] font-bold text-slate-700">2. พนักงานขับรถจัดส่ง (Driver)</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-4" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( พนักงานขนส่ง )</p>
                <p className="text-slate-400">ทะเบียนรถ: ....................</p>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="text-[11px] font-bold text-slate-700">3. ผู้รับพัสดุ / ตรวจรับหน้างาน</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-4" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( ผู้รับสินค้าหน้างาน )</p>
                <p className="text-slate-400">วันที่ ....../....../......</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (type === 'RC') {
      const doc = state.receipts.find((r) => r.id === id);
      if (!doc) return null;
      const cust = state.customers.find((c) => c.name === doc.customerName);
      const beforeVat = Math.round((doc.amountPaid / 1.07) * 100) / 100;
      const vatAmt = Math.round((doc.amountPaid - beforeVat) * 100) / 100;
      const thaiBaht = toThaiBahtText(doc.amountPaid);

      return (
        <div className="border-2 border-emerald-600 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-emerald-600 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-base">
                  RC
                </div>
                <h2 className="text-xl font-black text-slate-900 font-sans tracking-tight">
                  บริษัท บัญชาคลังเครื่องเขียน จำกัด
                </h2>
              </div>
              <p className="text-slate-600 text-[11px] mt-1.5 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                เลขประจำตัวผู้เสียภาษีอากร 13 หลัก:{' '}
                <span className="font-mono font-bold text-emerald-900 text-xs">0105561099999</span> (สำนักงานใหญ่)
                <br />
                โทร: 02-999-8888 | ทะเบียนพาณิชย์อิเล็กทรอนิกส์ DBD Registered
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-emerald-800 text-white font-black text-sm tracking-widest px-4 py-1.5 rounded-md uppercase">
                ใบเสร็จรับเงิน / ใบกำกับภาษี
              </div>
              <div className="text-[10px] text-emerald-700 font-bold tracking-widest mt-0.5">
                ต้นฉบับ / ORIGINAL (เอกสารออกเป็นชุด)
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่ใบเสร็จ:</span>{' '}
                  <span className="font-mono font-bold text-emerald-900 text-sm">{doc.docNo}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่รับเงิน:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.date}</span>
                </div>
                <div>
                  <span className="text-slate-500">อ้างอิงใบแจ้งหนี้:</span>{' '}
                  <span className="font-mono font-bold text-slate-700">{doc.invoiceDocNo}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-emerald-50/40 p-4 rounded-xl border border-emerald-200 text-[11px]">
            <div>
              <div className="font-bold text-emerald-900 mb-1">ข้อมูลผู้ซื้อ / ผู้รับบริการ:</div>
              <div className="font-bold text-slate-900 text-xs">{doc.customerName}</div>
              <div className="text-slate-700 mt-0.5">
                เลขประจำตัวผู้เสียภาษี:{' '}
                <span className="font-mono font-bold text-slate-900">{cust?.taxId || '0105559012345'}</span> (
                {cust?.branch || 'สำนักงานใหญ่'})
              </div>
              <div className="text-slate-600">
                ที่อยู่ตาม ภ.พ.20: {cust?.billingAddress || '88/9 ถ.สุขุมวิท 71 เขตวัฒนา กรุงเทพฯ 10110'}
              </div>
            </div>
            <div className="text-right border-l border-emerald-200 pl-4 space-y-1">
              <div className="font-bold text-emerald-900 mb-1">รายละเอียดการรับชำระเงิน:</div>
              <div>
                <span className="text-slate-500">ช่องทางการชำระ:</span>{' '}
                <span className="font-bold text-slate-800">{doc.paymentMethod}</span>
              </div>
              <div>
                <span className="text-slate-500">เลขอ้างอิงสลิปโอนเงิน:</span>{' '}
                <span className="font-mono font-bold text-emerald-800">{doc.slipRef}</span>
              </div>
              <div>
                <span className="text-slate-500">งวดการชำระ:</span>{' '}
                <span className="font-bold text-slate-800">
                  งวดที่ {doc.installmentNo} (ตามใบแจ้งหนี้ {doc.invoiceDocNo})
                </span>
              </div>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-200 text-xs">
            <thead className="bg-emerald-900 text-white font-semibold">
              <tr>
                <th className="py-2.5 px-3 border border-emerald-800 text-center w-12">ลำดับ</th>
                <th className="py-2.5 px-3 border border-emerald-800">รายการรับชำระ / คำอธิบายภาษี</th>
                <th className="py-2.5 px-3 border border-emerald-800 text-center w-24">จำนวน</th>
                <th className="py-2.5 px-3 border border-emerald-800 text-right w-32">มูลค่าก่อนภาษี</th>
                <th className="py-2.5 px-3 border border-emerald-800 text-right w-28">VAT 7%</th>
                <th className="py-2.5 px-3 border border-emerald-800 text-right w-36">จำนวนเงินรวม (บาท)</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 divide-y divide-slate-200">
              <tr>
                <td className="py-3 px-3 border border-slate-200 text-center text-slate-500">1</td>
                <td className="py-3 px-3 border border-slate-200">
                  <span className="font-bold text-slate-900">
                    รับชำระค่างวดสินค้าเครื่องเขียนขายส่ง งวดที่ {doc.installmentNo}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    อ้างอิงใบแจ้งหนี้ {doc.invoiceDocNo} (สลิป: {doc.slipRef})
                  </span>
                </td>
                <td className="py-3 px-3 border border-slate-200 text-center font-bold text-slate-800">1 งวด</td>
                <td className="py-3 px-3 border border-slate-200 text-right">
                  ฿{beforeVat.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-3 border border-slate-200 text-right">
                  ฿{vatAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-3 border border-slate-200 text-right font-bold text-emerald-800">
                  ฿{doc.amountPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-12 gap-4 items-center pt-2">
            <div className="col-span-7 bg-emerald-50/80 p-3.5 rounded-xl border border-emerald-200 text-xs">
              <span className="text-slate-500 text-[11px] block">จำนวนเงินตัวอักษร (THAI BAHT TEXT):</span>
              <span className="font-bold text-emerald-950 text-sm mt-0.5 block">( {thaiBaht} )</span>
            </div>
            <div className="col-span-5 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">มูลค่าสินค้าก่อนภาษี:</span>
                <span className="font-bold text-slate-900">
                  ฿{beforeVat.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">ภาษีมูลค่าเพิ่ม 7%:</span>
                <span className="font-bold text-slate-900">
                  ฿{vatAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-base font-black text-emerald-950 pt-2 border-t-2 border-emerald-400">
                <span>ยอดรับชำระสุทธิทั้งสิ้น:</span>
                <span className="text-emerald-700 font-mono">
                  ฿{doc.amountPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs border-t border-slate-200">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <div className="text-[11px] font-bold text-slate-700">ผู้รับเงิน / แคชเชียร์ (Cashier)</div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-8" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( แผนกการเงินและรับชำระ )</p>
                <p className="text-slate-400">วันที่ ...... / ...... / 2569</p>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
              <div className="text-[11px] font-bold text-slate-700">
                ผู้มีอำนาจลงนาม / ประทับตราสำคัญ (Authorized Signature)
              </div>
              <div className="pt-8 border-b border-dashed border-slate-400 mx-8" />
              <div className="text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">( บริษัท บัญชาคลังเครื่องเขียน จำกัด )</p>
                <p className="text-slate-400">วันที่ ...... / ...... / 2569</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // LABEL
    const doc = state.deliverySlips.find((d) => d.id === id);
    if (!doc) return null;

    return (
      <div className="max-w-2xl mx-auto border-4 border-slate-900 rounded-2xl p-6 bg-white space-y-5 font-sans">
        <div className="flex justify-between items-center border-b-4 border-slate-900 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-xl">
              B
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight">BANCHA EXPRESS LOGISTICS</h2>
              <p className="text-[11px] text-slate-600 font-semibold">
                ใบปะหน้าพัสดุขนส่งสินค้าขายส่ง (PARCEL SHIPPING LABEL)
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono font-black text-xl text-slate-900 tracking-wider">{doc.docNo}</div>
            <div className="text-[11px] text-slate-500">REF: {doc.invoiceDocNo}</div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-5 border-2 border-slate-300 rounded-xl p-3 bg-slate-50/50 text-xs space-y-1">
            <div className="font-black text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200 pb-1">
              FROM (ผู้ส่ง)
            </div>
            <div className="font-bold text-slate-900">ร้านบัญชาคลังเครื่องเขียน (สำนักงานใหญ่)</div>
            <div className="text-slate-600 text-[11px]">99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพฯ 10120</div>
            <div className="text-slate-800 font-bold text-[11px] pt-1">โทร: 02-999-8888, 089-111-2222</div>
          </div>

          <div className="col-span-7 border-2 border-slate-900 rounded-xl p-3.5 bg-amber-50/40 text-xs space-y-1.5 shadow-sm">
            <div className="font-black text-amber-900 uppercase text-[10px] tracking-wider border-b border-amber-200 pb-1">
              TO (ผู้รับสินค้าปลายทาง)
            </div>
            <div className="font-black text-slate-900 text-sm leading-snug">{doc.customerName}</div>
            <div className="text-slate-800 text-xs leading-relaxed font-medium">
              ที่อยู่: <span className="font-bold">{doc.shippingAddress}</span>
            </div>
            <div className="pt-1 border-t border-amber-200 flex justify-between items-center text-xs">
              <div>
                ผู้รับของ: <span className="font-bold text-slate-900">{doc.contactPerson}</span>
              </div>
              <div>
                โทร: <span className="font-mono font-black text-sm text-slate-900">{doc.contactPhone}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-2 border-slate-200 rounded-xl p-3 bg-slate-50 text-xs">
          <div className="font-bold text-slate-700 mb-1 flex justify-between">
            <span>รายการสินค้าภายในกล่อง:</span>
            <span className="font-bold text-slate-900">กล่องที่ 1 / ทั้งหมด 1 กล่อง (BOX 1/1)</span>
          </div>
          <div className="text-slate-800 font-medium pl-2 space-y-0.5">
            {doc.items.map((it, idx) => (
              <div key={idx}>
                • {it.productName} ({it.qtyShipped} แพ็ก)
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center text-xs pt-1">
          <div className="border-2 border-slate-800 rounded-xl p-2 font-bold text-slate-900 flex flex-col items-center justify-center gap-1 bg-white">
            <span className="text-xl">📦</span>
            <span className="text-[10px] tracking-wider">
              ระวังแตกหัก
              <br />
              HANDLE WITH CARE
            </span>
          </div>
          <div className="border-2 border-slate-800 rounded-xl p-2 font-bold text-slate-900 flex flex-col items-center justify-center gap-1 bg-white">
            <span className="text-xl">☂️</span>
            <span className="text-[10px] tracking-wider">
              ห้ามโดนน้ำ
              <br />
              KEEP DRY
            </span>
          </div>
          <div className="border-2 border-slate-800 rounded-xl p-2 font-bold text-slate-900 flex flex-col items-center justify-center gap-1 bg-white">
            <span className="text-xl">⬆️</span>
            <span className="text-[10px] tracking-wider">
              ด้านนี้ตั้งขึ้น
              <br />
              THIS SIDE UP
            </span>
          </div>
        </div>

        <div className="border-t-2 border-dashed border-slate-400 pt-3 text-center space-y-1">
          <div className="font-mono tracking-widest text-2xl font-black text-slate-900 select-all">
            ||||| | |||| || |||||| | |||||||
          </div>
          <div className="font-mono text-xs font-bold text-slate-600">
            {doc.docNo} * BANCHA LOGISTICS TRACKING
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[95vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b pb-3 no-print">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-sky-600" />
            <h3 className="font-bold text-sm text-slate-900">
              ตัวอย่างพิมพ์เอกสารทางธุรกิจ ({type})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-sm"
            >
              <Printer className="w-4 h-4" /> พิมพ์ / ดาวน์โหลด PDF
            </button>
            <button
              onClick={closeDocPreview}
              className="text-slate-400 hover:text-slate-600 p-1"
              title="ปิด"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div id="printable-doc" className="bg-white font-sarabun text-slate-800 text-xs">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};
