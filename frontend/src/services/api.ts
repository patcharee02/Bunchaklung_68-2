import { LoginResponse, StaffUserPublic } from '../types/auth';
import {
  Customer,
  DeliverySlip,
  Invoice,
  PaymentTerm,
  Product,
  Quotation,
  Receipt,
  SalesSummaryReport,
  SkuPrefix,
  StockInRecord,
  StockMovementReport,
  VatType,
} from '../types/erp';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์';
    try {
      const err = await res.json();
      if (typeof err?.detail === 'string') message = err.detail;
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(message);
  }

  return res.json();
}

// =============================================================================
// AUTH
// =============================================================================

export async function loginStaff(username: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function fetchCurrentStaff(token: string): Promise<StaffUserPublic> {
  return request<StaffUserPublic>('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// =============================================================================
// STAFF & RBAC
// =============================================================================

export async function fetchStaffList(): Promise<StaffUserPublic[]> {
  return request<StaffUserPublic[]>('/api/staff');
}

export async function createStaff(payload: {
  name: string;
  username: string;
  password: string;
  role: 'ADMIN' | 'WAREHOUSE' | 'SALES';
}): Promise<StaffUserPublic> {
  return request<StaffUserPublic>('/api/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStaffPermissions(
  staffId: number,
  payload: { role: 'ADMIN' | 'WAREHOUSE' | 'SALES'; allowed_views: string[] }
): Promise<StaffUserPublic> {
  return request<StaffUserPublic>(`/api/staff/${staffId}/permissions`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function toggleStaffStatus(staffId: number): Promise<StaffUserPublic> {
  return request<StaffUserPublic>(`/api/staff/${staffId}/status`, {
    method: 'PATCH',
  });
}

// =============================================================================
// PRODUCTS & STOCK-IN
// =============================================================================

export async function fetchProducts(): Promise<Product[]> {
  return request<Product[]>('/api/products');
}

export async function createProduct(payload: {
  sku_prefix: SkuPrefix;
  name: string;
  category: string;
  price: number;
  good_stock: number;
}): Promise<Product> {
  return request<Product>('/api/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProduct(
  productId: number,
  payload: {
    name?: string;
    category?: string;
    price?: number;
    good_stock?: number;
    damaged_stock?: number;
  }
): Promise<Product> {
  return request<Product>(`/api/products/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchProductStockIns(productId: number): Promise<StockInRecord[]> {
  return request<StockInRecord[]>(`/api/products/${productId}/stock-ins`);
}

export async function disposeDamagedStock(
  productId: number,
  payload?: { return_to_good_qty: number; dispose_qty: number }
): Promise<Product> {
  return request<Product>(`/api/products/${productId}/dispose-damaged`, {
    method: 'POST',
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
}

export async function fetchStockIns(): Promise<StockInRecord[]> {
  return request<StockInRecord[]>('/api/stock-ins');
}

export async function createStockIn(payload: {
  product_id: number;
  qty: number;
  note: string;
}): Promise<StockInRecord> {
  return request<StockInRecord>('/api/stock-ins', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// =============================================================================
// CUSTOMERS
// =============================================================================

export async function fetchCustomers(): Promise<Customer[]> {
  return request<Customer[]>('/api/customers');
}

export async function createCustomer(payload: {
  name: string;
  tax_id: string;
  branch: string;
  vat_type: VatType;
  billing_address: string;
  shipping_address: string;
  contact_person: string;
  phone: string;
  email: string;
}): Promise<Customer> {
  return request<Customer>('/api/customers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// =============================================================================
// QUOTATIONS, INVOICES, DELIVERIES, RECEIPTS
// =============================================================================

export async function fetchQuotations(): Promise<Quotation[]> {
  return request<Quotation[]>('/api/quotations');
}

export async function createQuotation(payload: {
  customer_id: number;
  vat_type: VatType;
  payment_term?: PaymentTerm;
  items: { product_id: number; qty: number }[];
}): Promise<Quotation> {
  return request<Quotation>('/api/quotations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cancelQuotation(qtId: number): Promise<{ ok: boolean; doc_no: string; status: string }> {
  return request(`/api/quotations/${qtId}/cancel`, { method: 'POST' });
}

export async function convertQuotation(qtId: number, payment_term: PaymentTerm = 'FULL_PREPAID'): Promise<Invoice> {
  return request<Invoice>(`/api/quotations/${qtId}/convert`, {
    method: 'POST',
    body: JSON.stringify({ payment_term }),
  });
}

export async function fetchInvoices(): Promise<Invoice[]> {
  return request<Invoice[]>('/api/invoices');
}

export async function updateInvoicePaymentTerm(invId: number, payment_term: PaymentTerm): Promise<Invoice> {
  return request<Invoice>(`/api/invoices/${invId}/payment-term`, {
    method: 'PATCH',
    body: JSON.stringify({ payment_term }),
  });
}

export async function fetchDeliveries(): Promise<DeliverySlip[]> {
  return request<DeliverySlip[]>('/api/deliveries');
}

export async function createDeliverySlip(payload: {
  invoice_id: number;
  qty_shipped: number;
}): Promise<DeliverySlip> {
  return request<DeliverySlip>('/api/deliveries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reportTransitDamage(
  deliveryId: number,
  qtyAccepted: number
): Promise<{ ok: boolean; damaged_qty: number }> {
  return request(`/api/deliveries/${deliveryId}/damage`, {
    method: 'POST',
    body: JSON.stringify({ qty_accepted: qtyAccepted }),
  });
}

export async function issueClaimDelivery(deliveryId: number): Promise<DeliverySlip> {
  return request<DeliverySlip>(`/api/deliveries/${deliveryId}/claim`, {
    method: 'POST',
  });
}

export async function fetchReceipts(): Promise<Receipt[]> {
  return request<Receipt[]>('/api/receipts');
}

export async function createReceipt(payload: {
  invoice_id: number;
  amount_paid: number;
  payment_method: string;
  slip_ref: string;
}): Promise<Receipt> {
  return request<Receipt>('/api/receipts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// =============================================================================
// REPORTS
// =============================================================================

export async function fetchSalesSummary(year: number): Promise<SalesSummaryReport> {
  return request<SalesSummaryReport>(`/api/reports/sales-summary?year=${year}`);
}

export async function fetchStockMovementReport(
  year: number,
  month?: number | null
): Promise<StockMovementReport> {
  const params = new URLSearchParams({ year: String(year) });
  if (month && month >= 1 && month <= 12) {
    params.set('month', String(month));
  }
  return request<StockMovementReport>(`/api/reports/stock-movement?${params.toString()}`);
}

export function getExportExcelUrl(year: number, month?: number | null): string {
  const params = new URLSearchParams({ year: String(year) });
  if (month && month >= 1 && month <= 12) {
    params.set('month', String(month));
  }
  return `${API_BASE}/api/reports/export-excel?${params.toString()}`;
}
