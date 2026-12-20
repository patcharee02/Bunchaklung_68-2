import React from 'react';
import { Printer, X } from 'lucide-react';
import { Customer, DocPreviewPayload, Invoice } from '../../types/erp';
import { toThaiBahtText } from '../../utils/thaiBaht';

interface DocumentPreviewModalProps {
  preview: DocPreviewPayload | null;
  customers: Customer[];
  invoices: Invoice[];
  onClose: () => void;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  preview,
  customers,
  invoices,
  onClose,
}) => {
  if (!preview) return null;

  const renderContent = () => {
    if (preview.type === 'QT') {
      const doc = preview.doc;
      const cust = customers.find((c) => c.id === doc.customer_id);
      const validUntil = new Date(new Date(doc.doc_date).getTime() + 15 * 86400000)
        .toISOString()
        .split('T')[0];

      const termText = 'กำหนดเงื่อนไขชำระเงินเมื่อยืนยันออกใบแจ้งหนี้ (INV)';

      return (
        <div className="border-2 border-sky-600 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-sky-600 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center font-black text-lg">
                  N
                </div>
                <h2 className="text-xl font-black text-slate-900 font-sans tracking-tight">
                  ร้าน Nongmook เครื่องเขียน
                </h2>
              </div>
              <p className="text-slate-600 text-[11px] mt-1.5 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                เลขประจำตัวผู้เสียภาษี:{' '}
                <span className="font-mono font-bold text-slate-800">0105561099999</span> (สำนักงานใหญ่)
                <br />
                โทรศัพท์: 02-999-8888 | อีเมล: sales@nongmookstationery.co.th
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
                  <span className="font-mono font-bold text-sky-900 text-sm">{doc.doc_no}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่ออก:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.doc_date}</span>
                </div>
                <div>
                  <span className="text-slate-500">กำหนดยืนราคาถึง:</span>{' '}
                  <span className="font-bold text-amber-700">{validUntil} (15 วัน)</span>
                </div>
                {doc.po_no && doc.po_no !== '-' && (
                  <div>
                    <span className="text-slate-500">เลขที่ PO ลูกค้า:</span>{' '}
                    <span className="font-mono font-bold text-slate-800">{doc.po_no}</span>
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
              <div className="font-bold text-slate-900 text-xs">{cust?.name || `ลูกค้า #${doc.customer_id}`}</div>
              <div className="text-slate-600 mt-0.5">
                เลขประจำตัวผู้เสียภาษี: <span className="font-mono">{cust?.tax_id || '-'}</span> ({cust?.branch || 'สำนักงานใหญ่'})
              </div>
              <div className="text-slate-600">ที่อยู่จดทะเบียน: {cust?.billing_address || 'ตามเอกสาร ภ.พ.20'}</div>
              <div className="text-slate-600">
                ผู้ติดต่อ: {cust?.contact_person || '-'} | โทร: {cust?.phone || '-'}
              </div>
            </div>
            <div className="text-right border-l border-sky-100 pl-4 space-y-1">
              <div className="font-bold text-sky-900 mb-1">เงื่อนไขการค้าและส่งมอบ:</div>
              <div>
                <span className="text-slate-500">เงื่อนไขภาษี:</span>{' '}
                <span className="font-bold text-slate-800">{doc.vat_type}</span>
              </div>
              <div>
                <span className="text-slate-500">เงื่อนไขชำระเงิน:</span>{' '}
                <span className="font-bold text-slate-800">{termText}</span>
              </div>
              <div className="text-slate-500 text-[10px] pt-1">
                * ราคานี้รวมบริการจัดส่งมาตรฐานภายในเขตกรุงเทพฯ และปริมณฑล
              </div>
            </div>
          </div>

          <table className="w-full border-collapse border border-sky-200 text-xs">
            <thead>
              <tr className="bg-sky-800 text-white">
                <th className="py-2.5 px-3 text-center w-12 border-r border-sky-700">ลำดับ</th>
                <th className="py-2.5 px-3 text-left border-r border-sky-700">รายการสินค้า</th>
                <th className="py-2.5 px-3 text-center w-24 border-r border-sky-700">จำนวน (แพ็ค)</th>
                <th className="py-2.5 px-3 text-right w-28 border-r border-sky-700">ราคา/แพ็ค</th>
                <th className="py-2.5 px-3 text-right w-32">จำนวนเงิน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {doc.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 text-center border-r border-sky-100 text-slate-500">{idx + 1}</td>
                  <td className="py-2.5 px-3 font-medium border-r border-sky-100 text-slate-800">{it.product_name}</td>
                  <td className="py-2.5 px-3 text-center border-r border-sky-100 font-semibold">{it.qty}</td>
                  <td className="py-2.5 px-3 text-right border-r border-sky-100 font-mono">
                    {Number(it.unit_price).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {Number(it.total).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-between items-start gap-6 pt-2">
            <div className="flex-1 bg-sky-50/70 p-3.5 rounded-xl border border-sky-100 text-[11px] space-y-2">
              <div className="font-bold text-sky-900">
                จำนวนเงินตัวอักษร: <span className="text-slate-900 ml-1">({toThaiBahtText(Number(doc.total_amount))})</span>
              </div>
              <div className="text-slate-500 text-[10px]">
                หมายเหตุ: เอกสารนี้เป็นใบเสนอราคา ไม่สามารถใช้เป็นใบแจ้งหนี้หรือใบกำกับภาษีได้ กรุณาลงนามยืนยันสั่งซื้อหากตกลงตามเงื่อนไขนี้
              </div>
            </div>
            <div className="w-72 border border-sky-200 rounded-xl overflow-hidden text-xs">
              <div className="flex justify-between px-4 py-2 bg-slate-50 border-b border-sky-100">
                <span className="text-slate-600">มูลค่าสินค้า:</span>
                <span className="font-mono font-semibold">฿{Number(doc.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between px-4 py-2 bg-slate-50 border-b border-sky-100">
                <span className="text-slate-600">ภาษีมูลค่าเพิ่ม 7%:</span>
                <span className="font-mono font-semibold">฿{Number(doc.vat_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 bg-sky-800 text-white font-black text-sm">
                <span>รวมเป็นเงินสุทธิ:</span>
                <span className="font-mono">฿{Number(doc.total_amount).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-center text-[11px]">
            <div className="border border-dashed border-sky-300 rounded-xl p-4 bg-sky-50/20">
              <p className="font-bold text-sky-900 mb-8">อนุมัติสั่งซื้อตามใบเสนอราคานี้ (ผู้มีอำนาจลงนามลูกค้า)</p>
              <div className="border-b border-slate-400 w-48 mx-auto mb-1" />
              <p className="text-slate-600">วันที่: _____ / _____ / _________</p>
            </div>
            <div className="border border-slate-200 rounded-xl p-4">
              <p className="font-bold text-slate-800 mb-8">ผู้เสนอราคา / Sales Executive</p>
              <div className="border-b border-slate-400 w-48 mx-auto mb-1" />
              <p className="text-slate-600">ร้าน Nongmook เครื่องเขียน | วันที่ {doc.doc_date}</p>
            </div>
          </div>
        </div>
      );
    }

    if (preview.type === 'INV') {
      const doc = preview.doc;
      const cust = customers.find((c) => c.id === doc.customer_id);
      const isTaxInvoice = doc.vat_type !== 'NONE';
      const paidAmt = Number(doc.paid_amount || 0);
      const remainAmt = Number(doc.remaining_balance ?? doc.total_amount);

      return (
        <div className="border-2 border-indigo-700 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-indigo-700 pb-5">
            <div>
              <h2 className="text-xl font-black text-slate-900">ร้าน Nongmook เครื่องเขียน</h2>
              <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                เลขประจำตัวผู้เสียภาษี:{' '}
                <span className="font-mono font-bold text-indigo-900">0105561099999</span> (สำนักงานใหญ่)
                <br />
                โทร: 02-999-8888 | แผนกบัญชีและการเงิน: account@nongmookstationery.co.th
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-indigo-900 text-white font-black text-xs tracking-wider px-4 py-2 rounded-md uppercase">
                {isTaxInvoice ? 'ใบแจ้งหนี้ / ใบกำกับภาษี (INVOICE / TAX INV.)' : 'ใบแจ้งหนี้ / ใบวางบิล (INVOICE)'}
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่เอกสาร:</span>{' '}
                  <span className="font-mono font-bold text-indigo-950 text-sm">{doc.doc_no}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่ออกเอกสาร:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.doc_date}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันครบกำหนดชำระ:</span>{' '}
                  <span className="font-bold text-rose-700">{doc.due_date || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-500">อ้างอิง QT / PO:</span>{' '}
                  <span className="font-mono font-bold text-slate-800">
                    {doc.quotation_doc_no} / {doc.po_no}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-indigo-50/40 p-4 rounded-xl border border-indigo-100 text-[11px]">
            <div className="font-bold text-indigo-950 mb-1">
              ชื่อผู้ซื้อ / สถานที่ออกใบกำกับภาษี (ตามแบบ ภ.พ.20):
            </div>
            <div className="font-bold text-slate-900 text-xs">{doc.customer_name}</div>
            <div className="grid grid-cols-2 gap-2 mt-1 text-slate-600">
              <div>
                เลขประจำตัวผู้เสียภาษี:{' '}
                <span className="font-mono font-bold text-slate-800">{cust?.tax_id || '-'}</span> (
                {cust?.branch || 'สำนักงานใหญ่'})
              </div>
              <div>
                ผู้ติดต่อ: {cust?.contact_person || '-'} (โทร {cust?.phone || '-'})
              </div>
            </div>
            <div className="text-slate-600 mt-0.5">ที่อยู่: {cust?.billing_address || 'ตามที่อยู่จดทะเบียน'}</div>
          </div>

          <table className="w-full border-collapse border border-indigo-200 text-xs">
            <thead>
              <tr className="bg-indigo-900 text-white">
                <th className="py-2.5 px-3 text-center w-12 border-r border-indigo-800">ลำดับ</th>
                <th className="py-2.5 px-3 text-left border-r border-indigo-800">รายการสินค้า</th>
                <th className="py-2.5 px-3 text-center w-24 border-r border-indigo-800">จำนวน (แพ็ค)</th>
                <th className="py-2.5 px-3 text-right w-28 border-r border-indigo-800">ราคา/แพ็ค</th>
                <th className="py-2.5 px-3 text-right w-32">จำนวนเงิน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100">
              {doc.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 text-center border-r border-indigo-100">{idx + 1}</td>
                  <td className="py-2.5 px-3 font-medium border-r border-indigo-100">{it.product_name}</td>
                  <td className="py-2.5 px-3 text-center border-r border-indigo-100 font-semibold">{it.qty_ordered}</td>
                  <td className="py-2.5 px-3 text-right border-r border-indigo-100 font-mono">
                    {Number(it.unit_price).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">{Number(it.total).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-12 gap-5 items-start">
            <div className="col-span-7 bg-slate-50 border border-indigo-100 rounded-xl p-4 text-[11px] space-y-2">
              <div className="font-bold text-indigo-950 flex items-center gap-2">
                <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded font-bold">
                  ช่องทางโอนเงินเข้าบัญชีบริษัท
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-700 pt-1">
                <div>
                  <span className="font-bold">ธนาคารกสิกรไทย (KBANK)</span>
                  <br />
                  เลขที่บัญชี: <span className="font-mono font-bold">012-3-45678-9</span>
                  <br />
                  ชื่อบัญชี: บจก. Nongmook เครื่องเขียน
                </div>
                <div>
                  <span className="font-bold">ธนาคารไทยพาณิชย์ (SCB)</span>
                  <br />
                  เลขที่บัญชี: <span className="font-mono font-bold">111-2-33445-6</span>
                  <br />
                  ชื่อบัญชี: บจก. Nongmook เครื่องเขียน
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 font-bold text-indigo-950">
                ยอดเงินสุทธิ (ตัวอักษร):{' '}
                <span className="text-slate-900 ml-1">({toThaiBahtText(Number(doc.total_amount))})</span>
              </div>
            </div>

            <div className="col-span-5 border border-indigo-200 rounded-xl overflow-hidden text-xs">
              <div className="flex justify-between px-4 py-1.5 bg-slate-50 border-b border-indigo-100">
                <span className="text-slate-600">มูลค่าก่อนภาษี:</span>
                <span className="font-mono font-semibold">฿{Number(doc.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between px-4 py-1.5 bg-slate-50 border-b border-indigo-100">
                <span className="text-slate-600">ภาษีมูลค่าเพิ่ม 7%:</span>
                <span className="font-mono font-semibold">฿{Number(doc.vat_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between px-4 py-2 bg-indigo-900 text-white font-black">
                <span>ยอดรวมใบแจ้งหนี้:</span>
                <span className="font-mono">฿{Number(doc.total_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between px-4 py-1.5 bg-emerald-50 border-b border-indigo-100 text-emerald-800">
                <span>ชำระแล้ว (Paid):</span>
                <span className="font-mono font-bold">฿{paidAmt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between px-4 py-2 bg-amber-50 text-amber-900 font-black">
                <span>ยอดค้างชำระสุทธิ:</span>
                <span className="font-mono">฿{remainAmt.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-4 text-center text-[11px]">
            <div className="border-t border-slate-300 pt-3">
              <p className="font-bold text-slate-800 mb-6">ผู้รับวางบิล / ผู้รับใบแจ้งหนี้</p>
              <p className="text-slate-500">วันที่ _____ / _____ / _________</p>
            </div>
            <div className="border-t border-slate-300 pt-3">
              <p className="font-bold text-indigo-950 mb-6">ผู้มีอำนาจลงนาม / ฝ่ายบัญชีและการเงิน</p>
              <p className="text-slate-500">ร้าน Nongmook เครื่องเขียน | {doc.doc_date}</p>
            </div>
          </div>
        </div>
      );
    }

    if (preview.type === 'DO') {
      const doc = preview.doc;
      return (
        <div className="border-2 border-amber-600 rounded-xl p-8 space-y-6 bg-white shadow-sm">
          <div className="flex justify-between items-start border-b-2 border-amber-600 pb-5">
            <div>
              <h2 className="text-xl font-black text-slate-900">ร้าน Nongmook เครื่องเขียน (คลังสินค้าและจัดส่ง)</h2>
              <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                แผนกคลังสินค้าและโลจิสติกส์ โทร: 02-999-8888 ต่อ 202
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-amber-600 text-white font-black text-sm tracking-wider px-4 py-1.5 rounded-md uppercase">
                ใบส่งของ / DELIVERY ORDER (DO)
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่ใบส่งของ:</span>{' '}
                  <span className="font-mono font-bold text-amber-900 text-sm">{doc.doc_no}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่จัดส่ง:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.doc_date}</span>
                </div>
                <div>
                  <span className="text-slate-500">อ้างอิง INV / PO:</span>{' '}
                  <span className="font-mono font-bold text-slate-800">
                    {doc.invoice_doc_no} / {doc.po_no}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">ประเภทการจัดส่ง:</span>{' '}
                  <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 font-bold rounded text-[10px]">
                    {doc.slip_type}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200 text-xs">
            <div className="font-bold text-amber-900 mb-1">สถานที่จัดส่งสินค้าและผู้รับปลายทาง (Shipping Destination):</div>
            <div className="font-bold text-slate-900 text-sm">{doc.customer_name}</div>
            <div className="text-slate-700 mt-1">{doc.shipping_address}</div>
            <div className="text-slate-700 mt-1 font-semibold">
              ผู้รับปลายทาง: {doc.contact_person} | โทรติดต่อ: {doc.contact_phone}
            </div>
          </div>

          <table className="w-full border-collapse border border-amber-200 text-xs">
            <thead>
              <tr className="bg-amber-700 text-white">
                <th className="py-2.5 px-3 text-center w-12 border-r border-amber-600">ลำดับ</th>
                <th className="py-2.5 px-3 text-left border-r border-amber-600">รายการสินค้า</th>
                <th className="py-2.5 px-3 text-center w-28 border-r border-amber-600">จำนวนที่ส่ง (แพ็ค)</th>
                <th className="py-2.5 px-3 text-center w-28 border-r border-amber-600">รับเข้าคลังจริง</th>
                <th className="py-2.5 px-3 text-center w-28">ชำรุด/เคลม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100">
              {doc.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-3 px-3 text-center border-r border-amber-100">{idx + 1}</td>
                  <td className="py-3 px-3 font-bold border-r border-amber-100 text-slate-800">{it.product_name}</td>
                  <td className="py-3 px-3 text-center border-r border-amber-100 font-black text-amber-900">
                    {it.qty_shipped} แพ็ค
                  </td>
                  <td className="py-3 px-3 text-center border-r border-amber-100 font-bold text-emerald-700">
                    {it.qty_accepted} แพ็ค
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-rose-600">
                    {it.qty_damaged > 0 ? `${it.qty_damaged} แพ็ค` : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">หมายเหตุการตรวจรับสินค้า (สำหรับพนักงานขนส่งและลูกค้า):</div>
            <div>1. กรุณาตรวจนับจำนวนแพ็คและตรวจสอบสภาพหีบห่อสินค้าก่อนลงนามรับมอบทุกครั้ง</div>
            <div>2. เอกสารฉบับนี้ไม่แสดงราคาสินค้า ใช้สำหรับตรวจรับพัสดุและตัดยอดสต็อกคลังสินค้าเท่านั้น</div>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-4 text-center text-[11px]">
            <div className="border border-slate-200 rounded-xl p-4">
              <p className="font-bold text-slate-800 mb-8">ผู้จัดเตรียมสินค้า (Warehouse)</p>
              <div className="border-b border-slate-400 w-36 mx-auto mb-1" />
              <p className="text-slate-500">วันที่ {doc.doc_date}</p>
            </div>
            <div className="border border-slate-200 rounded-xl p-4">
              <p className="font-bold text-slate-800 mb-8">พนักงานขับรถ / ผู้ส่งมอบ</p>
              <div className="border-b border-slate-400 w-36 mx-auto mb-1" />
              <p className="text-slate-500">เวลา: _____ : _____ น.</p>
            </div>
            <div className="border-2 border-amber-400 rounded-xl p-4 bg-amber-50/30">
              <p className="font-bold text-amber-900 mb-8">ผู้ตรวจรับสินค้าปลายทาง</p>
              <div className="border-b border-slate-400 w-36 mx-auto mb-1" />
              <p className="text-slate-600">วันที่ _____ / _____ / _________</p>
            </div>
          </div>
        </div>
      );
    }

    if (preview.type === 'RC') {
      const doc = preview.doc;
      const inv = invoices.find((i) => i.id === doc.invoice_id);
      const remainingAfter = inv ? Number(inv.remaining_balance) : 0;

      return (
        <div className="border-2 border-emerald-600 rounded-xl p-8 space-y-6 bg-white shadow-sm relative overflow-hidden">
          <div className="flex justify-between items-start border-b-2 border-emerald-600 pb-5">
            <div>
              <h2 className="text-xl font-black text-slate-900">ร้าน Nongmook เครื่องเขียน</h2>
              <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                99/1 ถ.สาทร แขวงยานนาวา เขตสาทร กรุงเทพมหานคร 10120
                <br />
                เลขประจำตัวผู้เสียภาษี:{' '}
                <span className="font-mono font-bold text-emerald-900">0105561099999</span> (สำนักงานใหญ่)
                <br />
                โทร: 02-999-8888 | แผนกการเงินและการรับชำระเงิน
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block bg-emerald-700 text-white font-black text-sm tracking-widest px-4 py-1.5 rounded-md uppercase">
                ใบเสร็จรับเงิน / RECEIPT
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500">เลขที่ใบเสร็จ:</span>{' '}
                  <span className="font-mono font-bold text-emerald-900 text-sm">{doc.doc_no}</span>
                </div>
                <div>
                  <span className="text-slate-500">วันที่รับชำระ:</span>{' '}
                  <span className="font-semibold text-slate-800">{doc.doc_date}</span>
                </div>
                <div>
                  <span className="text-slate-500">อ้างอิงใบแจ้งหนี้:</span>{' '}
                  <span className="font-mono font-bold text-slate-800">
                    {doc.invoice_doc_no} (งวดที่ {doc.installment_no})
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 text-xs flex justify-between items-center">
            <div>
              <div className="text-emerald-800 font-bold mb-0.5">ได้รับเงินจาก (Received From):</div>
              <div className="text-base font-black text-slate-900">{doc.customer_name}</div>
            </div>
            <div className="text-right">
              <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-black rounded-full text-xs border border-emerald-300">
                ✓ ชำระเงินเรียบร้อยแล้ว / PAID
              </span>
            </div>
          </div>

          <table className="w-full border-collapse border border-emerald-200 text-xs">
            <thead>
              <tr className="bg-emerald-700 text-white">
                <th className="py-2.5 px-3 text-left border-r border-emerald-600">รายการรับชำระ</th>
                <th className="py-2.5 px-3 text-center w-36 border-r border-emerald-600">ช่องทางชำระเงิน</th>
                <th className="py-2.5 px-3 text-center w-44 border-r border-emerald-600">หลักฐานอ้างอิง (Slip Ref)</th>
                <th className="py-2.5 px-3 text-right w-36">จำนวนเงินที่รับชำระ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-4 px-3 font-medium border-r border-emerald-100">
                  รับชำระค่าสินค้าตามใบแจ้งหนี้เลขที่ <span className="font-mono font-bold">{doc.invoice_doc_no}</span> (งวดที่{' '}
                  {doc.installment_no})
                </td>
                <td className="py-4 px-3 text-center border-r border-emerald-100 font-semibold">{doc.payment_method}</td>
                <td className="py-4 px-3 text-center border-r border-emerald-100 font-mono text-slate-700">
                  {doc.slip_ref}
                </td>
                <td className="py-4 px-3 text-right font-mono font-black text-emerald-800 text-sm">
                  ฿{Number(doc.amount_paid).toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex justify-between items-center bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="text-xs space-y-1">
              <div className="font-bold text-emerald-950">
                จำนวนเงินตัวอักษร:{' '}
                <span className="text-slate-900 ml-1">({toThaiBahtText(Number(doc.amount_paid))})</span>
              </div>
              {inv && (
                <div className="text-[11px] text-slate-600">
                  ยอดรวมใบแจ้งหนี้: ฿{Number(inv.total_amount).toLocaleString()} | ยอดค้างชำระคงเหลือหลังใบเสร็จนี้:{' '}
                  <span className="font-bold text-slate-900">฿{remainingAfter.toLocaleString()}</span>
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-[11px] text-emerald-800 font-bold">รวมรับเงินสุทธิ</div>
              <div className="text-2xl font-black font-mono text-emerald-800">
                ฿{Number(doc.amount_paid).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-4 text-center text-[11px]">
            <div className="border-t border-slate-300 pt-3">
              <p className="font-bold text-slate-800 mb-6">ผู้จ่ายเงิน / ตัวแทนลูกค้า</p>
              <p className="text-slate-500">วันที่ {doc.doc_date}</p>
            </div>
            <div className="border-t border-slate-300 pt-3">
              <p className="font-bold text-emerald-900 mb-6">ผู้รับเงิน / พนักงานการเงิน</p>
              <p className="text-slate-500">ร้าน Nongmook เครื่องเขียน (เอกสารสมบูรณ์)</p>
            </div>
          </div>
        </div>
      );
    }

    // LABEL
    const doc = preview.doc;
    return (
      <div className="border-4 border-slate-900 rounded-xl p-8 max-w-md mx-auto bg-white space-y-5 shadow-lg">
        <div className="flex justify-between items-center border-b-2 border-slate-900 pb-3">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-slate-500">SHIPPING LABEL</div>
            <div className="text-lg font-black text-slate-900">ร้าน Nongmook เครื่องเขียน</div>
          </div>
          <div className="bg-slate-900 text-white px-3 py-1 font-mono font-black text-sm rounded">
            {doc.doc_no}
          </div>
        </div>

        <div className="space-y-2 border-b-2 border-dashed border-slate-300 pb-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">ผู้ส่ง (FROM):</div>
          <div className="text-xs font-semibold text-slate-800">
            คลังสินค้าร้าน Nongmook 99/1 ถ.สาทร กทม. 10120 (โทร 02-999-8888)
          </div>
        </div>

        <div className="space-y-1.5 bg-slate-50 p-4 rounded-xl border-2 border-slate-900">
          <div className="text-[11px] font-black text-slate-600 uppercase">ผู้รับปลายทาง (TO):</div>
          <div className="text-lg font-black text-slate-900">{doc.customer_name}</div>
          <div className="text-sm text-slate-800 font-medium leading-snug">{doc.shipping_address}</div>
          <div className="pt-2 text-sm font-bold text-slate-900">
            ผู้ติดต่อ: {doc.contact_person} | โทร: {doc.contact_phone}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs pt-1">
          <div className="bg-slate-100 p-2.5 rounded-lg">
            <div className="text-slate-500 text-[10px]">อ้างอิง PO / INV</div>
            <div className="font-mono font-bold text-slate-900">
              {doc.po_no} / {doc.invoice_doc_no}
            </div>
          </div>
          <div className="bg-slate-100 p-2.5 rounded-lg text-right">
            <div className="text-slate-500 text-[10px]">จำนวนพัสดุรวม</div>
            <div className="font-black text-slate-900 text-base">
              {doc.items.reduce((s, it) => s + it.qty_shipped, 0)} แพ็ค
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-100 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3 flex justify-between items-center print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-sky-600" />
            <span className="font-bold text-slate-800 text-sm">ตัวอย่างเอกสารก่อนพิมพ์ (Document Preview)</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-xs transition"
            >
              <Printer className="w-3.5 h-3.5" /> สั่งพิมพ์เอกสาร / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="p-6">{renderContent()}</div>
      </div>
    </div>
  );
};
