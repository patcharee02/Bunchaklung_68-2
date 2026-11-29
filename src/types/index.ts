export type VatType = 'EXCLUDE' | 'INCLUDE' | 'NONE';
export type PaymentTerm = 'FULL_PREPAID' | 'SPLIT_DEPOSIT' | 'CREDIT_POSTPAID';
export type StaffRole = 'ADMIN' | 'WAREHOUSE' | 'SALES';

export type ErpView =
  | 'dashboard'
  | 'inventory'
  | 'damaged'
  | 'stockin'
  | 'customers'
  | 'quotation'
  | 'invoice'
  | 'delivery'
  | 'receipt'
  | 'reports'
  | 'staff';

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  good_stock: number;
  damaged_stock: number;
  opening_stock: number;
}

export interface Customer {
  id: number;
  name: string;
  username: string;
  password?: string;
  taxId: string;
  branch: string;
  vatType: VatType;
  paymentTerm?: PaymentTerm;
  billingAddress: string;
  shippingAddress: string;
  contactPerson: string;
  phone: string;
  email: string;
  totalSpend: number;
}

export interface StockInRecord {
  id: number;
  docNo: string;
  date: string;
  productId: number;
  productName: string;
  qty: number;
  createdBy: string;
  note: string;
}

export interface QuotationItem {
  productId: number;
  productName: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface Quotation {
  id: number;
  docNo: string;
  date: string;
  customerId: number;
  customerName: string;
  vatType: VatType;
  poNo?: string;
  discountAmount?: number;
  items: QuotationItem[];
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  paymentTerm: PaymentTerm;
  depositAmount: number;
  status: 'PENDING' | 'CONVERTED' | 'CANCELLED';
}

export interface InvoiceItem {
  productId: number;
  productName: string;
  qtyOrdered: number;
  qtyDelivered: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: number;
  docNo: string;
  quotationId: number;
  quotationDocNo: string;
  poNo?: string;
  customerId: number;
  customerName: string;
  vatType: VatType;
  items: InvoiceItem[];
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  paymentTerm: PaymentTerm;
  depositAmount: number;
  discountAmount?: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  deliveryStatus: 'NOT_SHIPPED' | 'PARTIAL_SHIPPED' | 'SHIPPED';
  date: string;
  dueDate: string;
}

export interface DeliveryItem {
  productId: number;
  productName: string;
  qtyShipped: number;
  qtyAccepted: number;
  qtyDamaged: number;
}

export interface DeliverySlip {
  id: number;
  docNo: string;
  invoiceId: number;
  invoiceDocNo: string;
  customerId: number;
  customerName: string;
  poNo?: string;
  shippingAddress: string;
  contactPerson: string;
  contactPhone: string;
  date: string;
  type: 'NORMAL' | 'PARTIAL' | 'BACKORDER' | 'CLAIM';
  items: DeliveryItem[];
  status: 'ACCEPTED' | 'DAMAGED_REPORTED';
}

export interface Receipt {
  id: number;
  docNo: string;
  invoiceId: number;
  invoiceDocNo: string;
  customerName: string;
  installmentNo: number;
  amountPaid: number;
  paymentMethod: string;
  slipRef: string;
  date: string;
}

export interface StaffUser {
  id: number;
  name: string;
  username: string;
  password?: string;
  role: StaffRole;
  roleName: string;
  active: boolean;
  allowedViews?: ErpView[];
}

export type CurrentUser = {
  type: 'STAFF';
  id: number;
  name: string;
  username: string;
  role: StaffRole;
  roleName: string;
  allowedViews?: ErpView[];
};

export type DocPreviewType = 'QT' | 'INV' | 'DO' | 'RC' | 'LABEL';

export interface AppState {
  currentUser: CurrentUser | null;
  products: Product[];
  customers: Customer[];
  stockIns: StockInRecord[];
  quotations: Quotation[];
  invoices: Invoice[];
  deliverySlips: DeliverySlip[];
  receipts: Receipt[];
  staffList: StaffUser[];
}
