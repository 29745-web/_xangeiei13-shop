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
  brand?: string;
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
  mediaKey?: string;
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

// --- Bar / Lounge & Table Reservation Types ---

export type BarCategory =
  | 'ค็อกเทลซิกเนเจอร์'
  | 'วิสกี้ & เหล้าขวด'
  | 'คราฟต์เบียร์'
  | 'ไวน์ & สปาร์กลิง'
  | 'ม็อกเทล & มิกเซอร์'
  | 'อาหารและกับแกล้ม';

export interface BarMenuItem {
  id: string;
  sku: string;
  name: string;
  nameEn: string;
  category: BarCategory;
  price: number;
  costPrice?: number;
  volume: string;
  abv?: string;
  description: string;
  tastingNotes?: string;
  mediaKey: 'cocktails' | 'whiskey' | 'bar_food' | 'lounge_hero';
  stockQty: number;
  available: boolean;
  featured: boolean;
  tag?: string;
  createdAt: string;
  updatedAt?: string;
}

export type TableZone =
  | 'VIP Lounge'
  | 'Rooftop'
  | 'Counter Bar'
  | 'Acoustic Stage'
  | 'Outdoor Garden';

export type TableStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';

export interface LoungeTable {
  id: string;
  code: string;
  name: string;
  zone: TableZone;
  capacity: number;
  minSpend: number;
  bookingFee: number;
  status: TableStatus;
  features: string[];
  description: string;
}

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'cancelled';

export interface PreOrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface TableReservation {
  id: string;
  reservationCode: string;
  customerName: string;
  customerPhone: string;
  customerContact?: string;
  guestCount: number;
  date: string;
  timeSlot: string;
  tableId: string;
  tableCode: string;
  tableZone: TableZone;
  preOrderItems?: PreOrderItem[];
  totalPreOrder?: number;
  occasion?: string;
  note?: string;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BookedSlotSummary {
  tableId: string;
  date: string;
  timeSlot: string;
  status: ReservationStatus;
}

export const BAR_CATEGORIES: BarCategory[] = [
  'ค็อกเทลซิกเนเจอร์',
  'วิสกี้ & เหล้าขวด',
  'คราฟต์เบียร์',
  'ไวน์ & สปาร์กลิง',
  'ม็อกเทล & มิกเซอร์',
  'อาหารและกับแกล้ม',
];

export const TABLE_ZONES: TableZone[] = [
  'VIP Lounge',
  'Rooftop',
  'Acoustic Stage',
  'Counter Bar',
  'Outdoor Garden',
];

export const TABLE_STATUS_LABELS: Record<TableStatus, string> = {
  available: 'ว่าง',
  reserved: 'ถูกจองแล้ว',
  occupied: 'มีลูกค้าใช้งาน',
  maintenance: 'ปิดปรับปรุง',
};

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: 'รอยืนยัน',
  confirmed: 'ยืนยันแล้ว',
  seated: 'เข้ารับโต๊ะแล้ว',
  completed: 'เสร็จสิ้น',
  cancelled: 'ยกเลิก',
};

export const LOUNGE_TIME_SLOTS: string[] = [
  '18:00 - 20:00',
  '19:30 - 21:30',
  '20:30 - 23:00',
  '21:30 - 00:00',
  '22:30 - 02:00',
];

