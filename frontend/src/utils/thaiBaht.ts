export function toThaiBahtText(num: number): string {
  if (isNaN(num) || num === null || num === undefined) return '-';
  const rounded = Math.round(Number(num) * 100) / 100;
  const [bahtPart, satangPart] = rounded.toFixed(2).split('.');
  const digits = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  const units = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

  const readGroup = (str: string): string => {
    let res = '';
    const len = str.length;
    for (let i = 0; i < len; i++) {
      const d = parseInt(str[i], 10);
      const pos = len - i - 1;
      if (d !== 0) {
        if (pos === 1 && d === 1) res += 'สิบ';
        else if (pos === 1 && d === 2) res += 'ยี่สิบ';
        else if (pos === 0 && d === 1 && len > 1 && parseInt(str[len - 2], 10) !== 0) res += 'เอ็ด';
        else res += digits[d] + units[pos];
      }
    }
    return res;
  };

  let bahtText = '';
  if (parseInt(bahtPart, 10) === 0) {
    bahtText = 'ศูนย์บาท';
  } else if (bahtPart.length > 6) {
    const overMil = bahtPart.substring(0, bahtPart.length - 6);
    const underMil = bahtPart.substring(bahtPart.length - 6);
    bahtText = `${readGroup(overMil)}ล้าน${readGroup(underMil)}บาท`;
  } else {
    bahtText = `${readGroup(bahtPart)}บาท`;
  }

  if (parseInt(satangPart, 10) === 0) {
    bahtText += 'ถ้วน';
  } else {
    bahtText += `${readGroup(satangPart)}สตางค์`;
  }
  return bahtText;
}

export function calcVatBreakdown(subtotal: number, vatType: 'EXCLUDE' | 'INCLUDE' | 'NONE') {
  if (vatType === 'EXCLUDE') {
    const vatAmount = Math.round(subtotal * 0.07 * 100) / 100;
    return { subtotal, vatAmount, totalAmount: Math.round((subtotal + vatAmount) * 100) / 100 };
  }
  if (vatType === 'INCLUDE') {
    const base = Math.round((subtotal / 1.07) * 100) / 100;
    const vatAmount = Math.round((subtotal - base) * 100) / 100;
    return { subtotal: base, vatAmount, totalAmount: subtotal };
  }
  return { subtotal, vatAmount: 0, totalAmount: subtotal };
}

export function generateNextPoNo(
  quotations: { po_no?: string }[],
  invoices: { po_no?: string }[] = []
): string {
  let maxNum = 0;
  const check = (po?: string) => {
    if (!po) return;
    const match = po.trim().match(/^PO-(\d{1,4})$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  };
  quotations.forEach((q) => check(q.po_no));
  invoices.forEach((i) => check(i.po_no));
  return `PO-${String(maxNum + 1).padStart(3, '0')}`;
}
