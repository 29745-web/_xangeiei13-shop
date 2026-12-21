export type ShirtSilhouette =
  | 'polo-slash'
  | 'polo-classic'
  | 'polo-stripe'
  | 'polo-varsity'
  | 'tshirt-oversize'
  | 'tshirt-minimal'
  | 'jersey-esport'
  | 'hoodie-club';

export type ShirtSize = 'S' | 'M' | 'L' | 'XL' | '2XL' | '3XL';

export type ProductCategory =
  | 'เสื้อโปโล'
  | 'เสื้อยืดสตรีท'
  | 'เสื้อกีฬา'
  | 'เสื้อฮู้ดดี้';

export interface ShirtColorway {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface ShirtProduct {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  fabric: string;
  price: number;
  costPrice?: number;
  compareAtPrice?: number;
  silhouette: ShirtSilhouette;
  colorways: ShirtColorway[];
  stockBySize: Record<ShirtSize, number>;
  allowCustomPrint: boolean;
  customPrintFee: number;
  featured: boolean;
  active: boolean;
  tag?: string;
  posterImage?: string;
  description: string;
  createdAt: string;
  updatedAt?: string;
}

export type OrderStatus =
  | 'pending'
  | 'producing'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export type PaymentMethod = 'promptpay' | 'cod' | 'transfer';

export interface OrderItem {
  productId: string;
  sku: string;
  productName: string;
  silhouette: ShirtSilhouette;
  colorwayName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  size: ShirtSize;
  quantity: number;
  unitPrice: number;
  customPrint?: {
    enabled: boolean;
    name: string;
    number: string;
    subtitle: string;
  };
}

export interface Order {
  id: string;
  orderCode: string;
  customerUid?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerNote?: string;
  paymentMethod: PaymentMethod;
  promoCode?: string;
  discount?: number;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export type CustomerTier = 'ทั่วไป' | 'ลูกค้าประจำ' | 'VIP';

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  tier: CustomerTier;
  totalOrders: number;
  totalSpent: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseCategory =
  | 'ค่าผ้าและตัดเย็บ'
  | 'ค่าสกรีนและปัก'
  | 'ค่าจัดส่งและแพ็ก'
  | 'ค่าการตลาดและแอด'
  | 'อื่นๆ';

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromoCode {
  id: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minSpend: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'staff';
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettings {
  brandName: string;
  tagline: string;
  announcementText: string;
  freeShippingThreshold: number;
  shippingFee: number;
  promptPayId: string;
  contactLine: string;
  contactPhone: string;
  publicUrl: string;
}

export interface CartItem {
  cartKey: string;
  product: ShirtProduct;
  colorway: ShirtColorway;
  size: ShirtSize;
  quantity: number;
  customPrint?: {
    enabled: boolean;
    name: string;
    number: string;
    subtitle: string;
  };
}

export const SHIRT_SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', '2XL', '3XL'];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'ค่าผ้าและตัดเย็บ',
  'ค่าสกรีนและปัก',
  'ค่าจัดส่งและแพ็ก',
  'ค่าการตลาดและแอด',
  'อื่นๆ',
];

export const CUSTOMER_TIERS: CustomerTier[] = ['ทั่วไป', 'ลูกค้าประจำ', 'VIP'];

export const SILHOUETTE_LABELS: Record<ShirtSilhouette, string> = {
  'polo-slash': 'โปโลลายเฉียงสปอร์ต (Signature Slash)',
  'polo-classic': 'โปโลคลาสสิกขลิบปก (Classic Ribbed)',
  'polo-stripe': 'โปโลแถบข้างทูโทน (Side Panel)',
  'polo-varsity': 'โปโลแขนสโลป (Raglan Varsity)',
  'tshirt-oversize': 'เสื้อยืดโอเวอร์ไซส์สตรีท (Oversize Tee)',
  'tshirt-minimal': 'เสื้อยืดมินิมอลปักมงกุฎ (Minimal Tee)',
  'jersey-esport': 'เสื้อกีฬา / อีสปอร์ตคอวี (Pro Jersey)',
  'hoodie-club': 'เสื้อฮู้ดดี้คลับผ้าฟลีซ (Club Hoodie)',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'รอดำเนินการ',
  producing: 'กำลังผลิต / สกรีน',
  shipped: 'จัดส่งแล้ว',
  completed: 'สำเร็จ',
  cancelled: 'ยกเลิก',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  promptpay: 'พร้อมเพย์ (PromptPay)',
  cod: 'เก็บเงินปลายทาง (COD)',
  transfer: 'โอนผ่านธนาคาร',
};
