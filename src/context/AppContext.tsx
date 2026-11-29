import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  AppState,
  Customer,
  DocPreviewType,
  ErpView,
  PaymentTerm,
  Product,
  QuotationItem,
  StaffRole,
  VatType,
} from '../types';
import { INITIAL_STATE, ROLE_ALLOWED_VIEWS } from '../data/mockData';
import { calcVatBreakdown, generateNextPoNo } from '../utils/thaiBaht';

const STORAGE_KEY = 'banchaklang_ts_mockup_v4';

interface DocPreviewState {
  type: DocPreviewType;
  id: number;
}

interface AppContextValue {
  state: AppState;
  erpView: ErpView;
  docPreview: DocPreviewState | null;
  switchErpView: (view: ErpView) => void;
  openDocPreview: (type: DocPreviewType, id: number) => void;
  closeDocPreview: () => void;
  login: (username: string, password: string) => { ok: boolean; message?: string };
  logout: () => void;
  resetDemoData: () => void;
  addProduct: (p: Omit<Product, 'id' | 'damaged_stock' | 'opening_stock'>) => void;
  editProduct: (p: Product) => void;
  recordStockIn: (productId: number, qty: number, note: string) => void;
  disposeDamagedStock: (productId: number) => void;
  addCustomer: (c: Omit<Customer, 'id' | 'totalSpend' | 'username' | 'password'>) => Customer;
  createQuotation: (params: {
    customerId: number;
    vatType: VatType;
    paymentTerm: PaymentTerm;
    poNo?: string;
    items: { productId: number; qty: number }[];
  }) => { ok: boolean; docNo?: string; totalAmount?: number };
  convertQTToInvoice: (qtId: number) => void;
  cancelQuotation: (qtId: number) => void;
  createDeliverySlip: (invId: number, shipQty: number) => { ok: boolean; message: string };
  reportTransitDamage: (delId: number, acceptedQty: number) => { ok: boolean; message: string };
  issueClaimDeliverySlip: (delId: number) => { ok: boolean; message: string };
  createReceipt: (params: {
    invId: number;
    amount: number;
    paymentMethod: string;
    slipRef: string;
  }) => { ok: boolean; message: string };
  addStaff: (params: { name: string; username: string; password: string; role: StaffRole }) => { ok: boolean; message?: string };
  updateStaffPermissions: (staffId: number, params: { role: StaffRole; allowedViews: ErpView[] }) => void;
  toggleStaffActive: (staffId: number) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as AppState;
    } catch {
      // ignore corrupted storage
    }
    return INITIAL_STATE;
  });

  const [erpView, setErpView] = useState<ErpView>(() => {
    if (state.currentUser?.type === 'STAFF') {
      const allowed = state.currentUser.allowedViews || ROLE_ALLOWED_VIEWS[state.currentUser.role];
      return allowed[0] || 'dashboard';
    }
    return 'dashboard';
  });
  const [docPreview, setDocPreview] = useState<DocPreviewState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const switchErpView = (view: ErpView) => {
    if (state.currentUser?.type === 'STAFF') {
      const allowed = state.currentUser.allowedViews || ROLE_ALLOWED_VIEWS[state.currentUser.role];
      if (!allowed.includes(view)) {
        alert(`ไม่มีสิทธิ์เข้าถึงเมนูนี้ (${state.currentUser.roleName})`);
        return;
      }
    }
    setErpView(view);
  };

  const openDocPreview = (type: DocPreviewType, id: number) => setDocPreview({ type, id });
  const closeDocPreview = () => setDocPreview(null);

  const login = (username: string, password: string): { ok: boolean; message?: string } => {
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    const staff = state.staffList.find(
      (s) =>
        s.username.toLowerCase() === cleanUser &&
        (s.password === cleanPass || (s.username === 'admin' && cleanPass === 'admin'))
    );
    if (staff) {
      if (!staff.active) {
        return { ok: false, message: 'บัญชีพนักงานนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อเจ้าของร้าน' };
      }
      const allowed = staff.allowedViews || ROLE_ALLOWED_VIEWS[staff.role];
      const userObj: AppState['currentUser'] = {
        type: 'STAFF',
        id: staff.id,
        name: staff.name,
        username: staff.username,
        role: staff.role,
        roleName: staff.roleName,
        allowedViews: allowed,
      };
      setState((prev) => ({ ...prev, currentUser: userObj }));
      const firstView = allowed[0] || 'dashboard';
      setErpView(firstView);
      return { ok: true };
    }

    return { ok: false, message: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง (เฉพาะเจ้าหน้าที่ภายใน)' };
  };

  const logout = () => {
    setState((prev) => ({ ...prev, currentUser: null }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
    setErpView('dashboard');
  };

  const addProduct = (p: Omit<Product, 'id' | 'damaged_stock' | 'opening_stock'>) => {
    const newId = Math.max(0, ...state.products.map((x) => x.id)) + 1;
    const newProd: Product = {
      ...p,
      id: newId,
      damaged_stock: 0,
      opening_stock: p.good_stock,
    };
    setState((prev) => ({ ...prev, products: [...prev.products, newProd] }));
  };

  const editProduct = (updated: Product) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === updated.id ? updated : p)),
    }));
  };

  const recordStockIn = (productId: number, qty: number, note: string) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod || qty <= 0) return;
    const recorder =
      state.currentUser?.type === 'STAFF'
        ? state.currentUser.role === 'ADMIN'
          ? 'เจ้าของร้าน (Admin)'
          : state.currentUser.name
        : 'ฝ่ายคลังสินค้า';
    const docNo = `IN-256911-${String(state.stockIns.length + 1).padStart(3, '0')}`;
    const today = new Date().toISOString().split('T')[0];

    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, good_stock: p.good_stock + qty } : p
      ),
      stockIns: [
        {
          id: prev.stockIns.length + 1,
          docNo,
          date: today,
          productId: prod.id,
          productName: prod.name,
          qty,
          createdBy: recorder,
          note: note || 'รับสินค้าเข้าคลัง',
        },
        ...prev.stockIns,
      ],
    }));
  };

  const disposeDamagedStock = (productId: number) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === productId ? { ...p, damaged_stock: 0 } : p)),
    }));
  };

  const addCustomer = (c: Omit<Customer, 'id' | 'totalSpend' | 'username' | 'password'>) => {
    const newId = Math.max(0, ...state.customers.map((x) => x.id)) + 1;
    const newCust: Customer = {
      ...c,
      id: newId,
      username: `corp_${newId}`,
      password: '1234',
      totalSpend: 0,
    };
    setState((prev) => ({ ...prev, customers: [...prev.customers, newCust] }));
    return newCust;
  };

  const createQuotation = ({
    customerId,
    vatType,
    paymentTerm,
    poNo,
    items,
  }: {
    customerId: number;
    vatType: VatType;
    paymentTerm: PaymentTerm;
    poNo?: string;
    items: { productId: number; qty: number }[];
  }) => {
    const cust = state.customers.find((c) => c.id === customerId);
    if (!cust || items.length === 0) return { ok: false };

    const qtItems: QuotationItem[] = items.map((it) => {
      const prod = state.products.find((p) => p.id === it.productId)!;
      return {
        productId: prod.id,
        productName: prod.name,
        qty: it.qty,
        unitPrice: prod.price,
        total: prod.price * it.qty,
      };
    });

    const rawSum = qtItems.reduce((acc, it) => acc + it.total, 0);
    const { subtotal, vatAmount, totalAmount } = calcVatBreakdown(rawSum, vatType);
    const depositAmount = paymentTerm === 'SPLIT_DEPOSIT' ? Math.round(totalAmount * 0.4) : 0;
    const docNo = `QT-256911-${String(state.quotations.length + 1).padStart(3, '0')}`;
    const autoPoNo = generateNextPoNo(state.quotations, state.invoices);
    const today = new Date().toISOString().split('T')[0];

    setState((prev) => ({
      ...prev,
      quotations: [
        {
          id: prev.quotations.length + 1,
          docNo,
          date: today,
          customerId: cust.id,
          customerName: cust.name,
          vatType,
          poNo: poNo?.trim() && poNo.trim() !== '-' ? poNo.trim() : autoPoNo,
          discountAmount: 0,
          items: qtItems,
          subtotal,
          vatAmount,
          totalAmount,
          paymentTerm,
          depositAmount,
          status: 'PENDING',
        },
        ...prev.quotations,
      ],
    }));
    return { ok: true, docNo, totalAmount };
  };

  const convertQTToInvoice = (qtId: number) => {
    const qt = state.quotations.find((q) => q.id === qtId);
    if (!qt || qt.status !== 'PENDING') return;

    const today = new Date();
    const daysToAdd = qt.paymentTerm === 'FULL_PREPAID' ? 7 : qt.paymentTerm === 'SPLIT_DEPOSIT' ? 14 : 30;
    const dueObj = new Date(today);
    dueObj.setDate(dueObj.getDate() + daysToAdd);

    const docNo = `INV-256911-${String(state.invoices.length + 1).padStart(3, '0')}`;

    setState((prev) => ({
      ...prev,
      quotations: prev.quotations.map((q) => (q.id === qtId ? { ...q, status: 'CONVERTED' } : q)),
      invoices: [
        {
          id: prev.invoices.length + 1,
          docNo,
          quotationId: qt.id,
          quotationDocNo: qt.docNo,
          poNo: qt.poNo || '-',
          customerId: qt.customerId,
          customerName: qt.customerName,
          vatType: qt.vatType,
          items: qt.items.map((it) => ({
            productId: it.productId,
            productName: it.productName,
            qtyOrdered: it.qty,
            qtyDelivered: 0,
            unitPrice: it.unitPrice,
            total: it.total,
          })),
          subtotal: qt.subtotal,
          vatAmount: qt.vatAmount,
          totalAmount: qt.totalAmount,
          paidAmount: 0,
          remainingBalance: qt.totalAmount,
          paymentTerm: qt.paymentTerm,
          depositAmount: qt.depositAmount,
          discountAmount: qt.discountAmount || 0,
          paymentStatus: 'UNPAID',
          deliveryStatus: 'NOT_SHIPPED',
          date: today.toISOString().split('T')[0],
          dueDate: dueObj.toISOString().split('T')[0],
        },
        ...prev.invoices,
      ],
    }));
    setErpView('invoice');
  };

  const cancelQuotation = (qtId: number) => {
    setState((prev) => ({
      ...prev,
      quotations: prev.quotations.map((q) =>
        q.id === qtId && q.status === 'PENDING' ? { ...q, status: 'CANCELLED' } : q
      ),
    }));
  };

  const createDeliverySlip = (invId: number, shipQty: number) => {
    const inv = state.invoices.find((i) => i.id === invId);
    if (!inv) return { ok: false, message: 'ไม่พบใบแจ้งหนี้' };
    const item = inv.items[0];
    const prod = state.products.find((p) => p.id === item.productId);
    if (!prod) return { ok: false, message: 'ไม่พบสินค้าในคลัง' };

    if (shipQty <= 0 || shipQty > prod.good_stock) {
      return {
        ok: false,
        message: `ไม่สามารถส่งของได้! จำนวน (${shipQty}) ไม่ถูกต้อง หรือมากกว่าสต็อกพร้อมขาย (${prod.good_stock})`,
      };
    }

    const cust = state.customers.find((c) => c.id === inv.customerId);
    const newDelivered = item.qtyDelivered + shipQty;
    const isFull = newDelivered >= item.qtyOrdered;
    const isBackorder = state.deliverySlips.some((d) => d.invoiceId === inv.id);
    const delType = isBackorder ? 'BACKORDER' : isFull ? 'NORMAL' : 'PARTIAL';
    const docNo = `DO-256911-${String(state.deliverySlips.length + 1).padStart(3, '0')}`;

    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === prod.id ? { ...p, good_stock: p.good_stock - shipQty } : p
      ),
      invoices: prev.invoices.map((i) =>
        i.id === inv.id
          ? {
              ...i,
              deliveryStatus: isFull ? 'SHIPPED' : 'PARTIAL_SHIPPED',
              items: i.items.map((it, idx) => (idx === 0 ? { ...it, qtyDelivered: newDelivered } : it)),
            }
          : i
      ),
      deliverySlips: [
        {
          id: prev.deliverySlips.length + 1,
          docNo,
          invoiceId: inv.id,
          invoiceDocNo: inv.docNo,
          customerId: inv.customerId,
          customerName: inv.customerName,
          poNo: inv.poNo || '-',
          shippingAddress: cust?.shippingAddress || cust?.billingAddress || 'ตามที่อยู่จดทะเบียน ภ.พ.20',
          contactPerson: cust?.contactPerson || inv.customerName,
          contactPhone: cust?.phone || '02-999-8888',
          date: new Date().toISOString().split('T')[0],
          type: delType,
          items: [
            {
              productId: prod.id,
              productName: prod.name,
              qtyShipped: shipQty,
              qtyAccepted: shipQty,
              qtyDamaged: 0,
            },
          ],
          status: 'ACCEPTED',
        },
        ...prev.deliverySlips,
      ],
    }));
    setErpView('delivery');
    return { ok: true, message: `ออกใบส่งของ ${docNo} และตัดสต็อกพร้อมขาย -${shipQty} ${prod.unit} เรียบร้อย` };
  };

  const reportTransitDamage = (delId: number, acceptedQty: number) => {
    const del = state.deliverySlips.find((d) => d.id === delId);
    if (!del) return { ok: false, message: 'ไม่พบใบส่งของ' };
    const item = del.items[0];
    const damagedQty = item.qtyShipped - acceptedQty;
    if (damagedQty <= 0 || acceptedQty < 0) {
      return { ok: false, message: 'จำนวนที่รับจริงต้องน้อยกว่าจำนวนที่ส่งมอบ' };
    }

    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === item.productId ? { ...p, damaged_stock: (p.damaged_stock || 0) + damagedQty } : p
      ),
      deliverySlips: prev.deliverySlips.map((d) =>
        d.id === delId
          ? {
              ...d,
              status: 'DAMAGED_REPORTED',
              items: [{ ...item, qtyAccepted: acceptedQty, qtyDamaged: damagedQty }],
            }
          : d
      ),
    }));
    return { ok: true, message: `บันทึกสินค้าชำรุดระหว่างขนส่ง ${damagedQty} หน่วยเข้าคลังชำรุดแล้ว` };
  };

  const issueClaimDeliverySlip = (delId: number) => {
    const oldDel = state.deliverySlips.find((d) => d.id === delId);
    if (!oldDel) return { ok: false, message: 'ไม่พบใบส่งของ' };
    const item = oldDel.items[0];
    const prod = state.products.find((p) => p.id === item.productId);
    if (!prod || prod.good_stock < item.qtyDamaged) {
      return { ok: false, message: 'สต็อกพร้อมขายไม่เพียงพอสำหรับส่งล็อตเคลมทดแทน' };
    }

    const docNo = `DO-256911-${String(state.deliverySlips.length + 1).padStart(3, '0')}`;
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === prod.id ? { ...p, good_stock: p.good_stock - item.qtyDamaged } : p
      ),
      deliverySlips: [
        {
          id: prev.deliverySlips.length + 1,
          docNo,
          invoiceId: oldDel.invoiceId,
          invoiceDocNo: oldDel.invoiceDocNo,
          customerId: oldDel.customerId,
          customerName: oldDel.customerName,
          poNo: oldDel.poNo,
          shippingAddress: oldDel.shippingAddress,
          contactPerson: oldDel.contactPerson,
          contactPhone: oldDel.contactPhone,
          date: new Date().toISOString().split('T')[0],
          type: 'CLAIM',
          items: [
            {
              productId: prod.id,
              productName: prod.name,
              qtyShipped: item.qtyDamaged,
              qtyAccepted: item.qtyDamaged,
              qtyDamaged: 0,
            },
          ],
          status: 'ACCEPTED',
        },
        ...prev.deliverySlips.map((d) => (d.id === delId ? { ...d, status: 'ACCEPTED' as const } : d)),
      ],
    }));
    return { ok: true, message: `ออก DO ล็อตเคลม ${docNo} (+${item.qtyDamaged} หน่วย) สำเร็จ` };
  };

  const createReceipt = ({
    invId,
    amount,
    paymentMethod,
    slipRef,
  }: {
    invId: number;
    amount: number;
    paymentMethod: string;
    slipRef: string;
  }) => {
    const inv = state.invoices.find((i) => i.id === invId);
    if (!inv) return { ok: false, message: 'ไม่พบใบแจ้งหนี้' };
    if (amount <= 0 || amount > inv.remainingBalance) {
      return { ok: false, message: `ยอดรับชำระต้องมากกว่า 0 และไม่เกิน ฿${inv.remainingBalance.toLocaleString()}` };
    }

    const newPaid = inv.paidAmount + amount;
    const newRemain = Math.max(0, inv.totalAmount - newPaid);
    const docNo = `RC-256911-${String(state.receipts.length + 1).padStart(3, '0')}`;
    const installmentNo = state.receipts.filter((r) => r.invoiceId === inv.id).length + 1;

    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === inv.id
          ? {
              ...i,
              paidAmount: newPaid,
              remainingBalance: newRemain,
              paymentStatus: newRemain === 0 ? 'PAID' : 'PARTIAL',
            }
          : i
      ),
      receipts: [
        {
          id: prev.receipts.length + 1,
          docNo,
          invoiceId: inv.id,
          invoiceDocNo: inv.docNo,
          customerName: inv.customerName,
          installmentNo,
          amountPaid: amount,
          paymentMethod,
          slipRef: slipRef.trim() || `KBANK-TRF-${Date.now().toString().slice(-8)}`,
          date: new Date().toISOString().split('T')[0],
        },
        ...prev.receipts,
      ],
    }));
    setErpView('receipt');
    return { ok: true, message: `ออกใบเสร็จรับเงิน ${docNo} ยอด ฿${amount.toLocaleString()} สำเร็จ` };
  };

  const addStaff = ({
    name,
    username,
    password,
    role,
  }: {
    name: string;
    username: string;
    password: string;
    role: StaffRole;
  }) => {
    const exists = state.staffList.some((s) => s.username.toLowerCase() === username.toLowerCase());
    if (exists) return { ok: false, message: 'ชื่อผู้ใช้งานนี้มีอยู่ในระบบแล้ว' };

    const roleNameMap: Record<StaffRole, string> = {
      ADMIN: 'เจ้าของร้าน (Admin)',
      WAREHOUSE: 'ฝ่ายคลังสินค้า (Warehouse)',
      SALES: 'ฝ่ายขายและเอกสาร (Sales)',
    };

    setState((prev) => ({
      ...prev,
      staffList: [
        ...prev.staffList,
        {
          id: prev.staffList.length + 1,
          name,
          username,
          password,
          role,
          roleName: roleNameMap[role],
          active: true,
          allowedViews: ROLE_ALLOWED_VIEWS[role],
        },
      ],
    }));
    return { ok: true };
  };

  const updateStaffPermissions = (
    staffId: number,
    { role, allowedViews }: { role: StaffRole; allowedViews: ErpView[] }
  ) => {
    const roleNameMap: Record<StaffRole, string> = {
      ADMIN: 'เจ้าของร้าน (Admin)',
      WAREHOUSE: 'ฝ่ายคลังสินค้า (Warehouse)',
      SALES: 'ฝ่ายขายและเอกสาร (Sales)',
    };
    setState((prev) => ({
      ...prev,
      staffList: prev.staffList.map((s) =>
        s.id === staffId ? { ...s, role, roleName: roleNameMap[role], allowedViews } : s
      ),
      currentUser:
        prev.currentUser && prev.currentUser.id === staffId
          ? { ...prev.currentUser, role, roleName: roleNameMap[role], allowedViews }
          : prev.currentUser,
    }));
  };

  const toggleStaffActive = (staffId: number) => {
    setState((prev) => ({
      ...prev,
      staffList: prev.staffList.map((s) => (s.id === staffId ? { ...s, active: !s.active } : s)),
    }));
  };

  return (
    <AppContext.Provider
      value={{
        state,
        erpView,
        docPreview,
        switchErpView,
        openDocPreview,
        closeDocPreview,
        login,
        logout,
        resetDemoData,
        addProduct,
        editProduct,
        recordStockIn,
        disposeDamagedStock,
        addCustomer,
        createQuotation,
        convertQTToInvoice,
        cancelQuotation,
        createDeliverySlip,
        reportTransitDamage,
        issueClaimDeliverySlip,
        createReceipt,
        addStaff,
        updateStaffPermissions,
        toggleStaffActive,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
