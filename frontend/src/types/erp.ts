export type ErpViewId =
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

export type SkuPrefix = 'ST-BK' | 'ST-PP' | 'ST-PN' | 'ST-OF';
export type VatType = 'EXCLUDE' | 'INCLUDE' | 'NONE';
export type PaymentTerm = 'FULL_PREPAID' | 'SPLIT_DEPOSIT' | 'CREDIT_POSTPAID';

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
  updated_at?: string;
}

export interface StockInRecord {
  id: number;
  doc_no: string;
  received_date: string;
  product_id: number;
  qty: number;
  created_by_id?: number | null;
  created_by_name: string;
  note: string;
  created_at?: string;
}

export interface Customer {
  id: number;
  name: string;
  tax_id: string;
  branch: string;
  vat_type: VatType;
  billing_address: string;
  shipping_address: string;
  contact_person: string;
  phone: string;
  email: string;
  total_spend: number;
  created_at?: string;
}

export interface QuotationItem {
  id: number;
  quotation_id: number;
  product_id: number;
  product_name: string;
  qty: number;
  unit_price: number;
  total: number;
}

export interface Quotation {
  id: number;
  doc_no: string;
  po_no: string;
  doc_date: string;
  customer_id: number;
  created_by_id?: number | null;
  vat_type: VatType;
  payment_term: PaymentTerm;
  deposit_amount: number;
  discount_amount: number;
  subtotal: number;
  vat_amount: number;
  total_amount: number;
  status: 'PENDING' | 'CONVERTED' | 'CANCELLED';
  items: QuotationItem[];
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  product_id: number;
  product_name: string;
  qty_ordered: number;
  qty_delivered: number;
  unit_price: number;
  total: number;
}

export interface Invoice {
  id: number;
  doc_no: string;
  quotation_id: number;
  quotation_doc_no: string;
  po_no: string;
  customer_id: number;
  customer_name: string;
  vat_type: VatType;
  payment_term: PaymentTerm;
  deposit_amount: number;
  discount_amount: number;
  subtotal: number;
  vat_amount: number;
  total_amount: number;
  paid_amount: number;
  remaining_balance: number;
  payment_status: 'UNPAID' | 'PARTIAL' | 'PAID';
  delivery_status: 'NOT_SHIPPED' | 'PARTIAL_SHIPPED' | 'SHIPPED';
  doc_date: string;
  due_date: string;
  items: InvoiceItem[];
}

export interface DeliverySlipItem {
  id: number;
  delivery_slip_id: number;
  product_id: number;
  product_name: string;
  qty_shipped: number;
  qty_accepted: number;
  qty_damaged: number;
}

export interface DeliverySlip {
  id: number;
  doc_no: string;
  invoice_id: number;
  invoice_doc_no: string;
  customer_id: number;
  customer_name: string;
  po_no: string;
  shipping_address: string;
  contact_person: string;
  contact_phone: string;
  doc_date: string;
  slip_type: 'NORMAL' | 'PARTIAL' | 'BACKORDER' | 'CLAIM';
  status: 'ACCEPTED' | 'DAMAGED_REPORTED';
  items: DeliverySlipItem[];
}

export interface Receipt {
  id: number;
  doc_no: string;
  invoice_id: number;
  invoice_doc_no: string;
  customer_name: string;
  installment_no: number;
  amount_paid: number;
  payment_method: string;
  slip_ref: string;
  doc_date: string;
}

export interface MonthlySalesRow {
  month: number;
  month_name: string;
  current_year_total: number;
  previous_year_total: number;
  receipt_count: number;
}

export interface YearlyComparisonRow {
  year: number;
  total_sales: number;
  receipt_count: number;
}

export interface SalesSummaryReport {
  year: number;
  previous_year: number;
  current_year_total: number;
  previous_year_total: number;
  yoy_growth_percent: number | null;
  monthly_sales: MonthlySalesRow[];
  yearly_comparison: YearlyComparisonRow[];
}

export interface StockMovementSummaryRow {
  product_id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  opening_stock: number;
  total_in: number;
  total_out: number;
  closing_stock: number;
  good_stock: number;
  damaged_stock: number;
  stock_value: number;
}

export interface StockMovementLedgerRow {
  date: string;
  doc_no: string;
  movement_type: string;
  product_id: number;
  sku: string;
  product_name: string;
  qty_in: number;
  qty_out: number;
  note: string;
}

export interface StockMovementReport {
  year: number;
  month: number | null;
  total_stock_value: number;
  total_opening_qty: number;
  total_in_qty: number;
  total_out_qty: number;
  total_closing_qty: number;
  total_damaged_qty: number;
  summary: StockMovementSummaryRow[];
  movements: StockMovementLedgerRow[];
}

export type DocPreviewPayload =
  | { type: 'QT'; doc: Quotation }
  | { type: 'INV'; doc: Invoice }
  | { type: 'DO'; doc: DeliverySlip }
  | { type: 'RC'; doc: Receipt }
  | { type: 'LABEL'; doc: DeliverySlip };
