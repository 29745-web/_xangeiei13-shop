import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  auth,
  cleanText,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
  sanitizeId,
  serverTimestamp,
  tsToIso,
} from '../firebase';
import {
  CUSTOMER_TIERS,
  EXPENSE_CATEGORIES,
  SHIRT_SIZES,
  type AdminUserRecord,
  type CustomerRecord,
  type ExpenseRecord,
  type Order,
  type OrderItem,
  type OrderStatus,
  type ProductCategory,
  type PromoCode,
  type ShirtProduct,
  type ShirtSilhouette,
  type ShirtSize,
  type StoreSettings,
} from '../types';

const createdAtCache = new Map<string, Timestamp>();

function cacheCreatedAt(path: string, ts: unknown): void {
  if (ts instanceof Timestamp) {
    createdAtCache.set(path, ts);
  }
}

function getCachedCreatedAt(path: string) {
  return createdAtCache.get(path) ?? serverTimestamp();
}

function stripUndefinedFromOrderItem(item: OrderItem): OrderItem {
  const clean: OrderItem = {
    productId: cleanText(item.productId, 80) || 'item',
    sku: cleanText(item.sku, 40) || 'CL-ITEM',
    productName: cleanText(item.productName, 120) || 'CROWNLINE Shirt',
    silhouette: item.silhouette,
    colorwayName: cleanText(item.colorwayName, 60) || 'Default',
    primaryColor: item.primaryColor || '#141518',
    secondaryColor: item.secondaryColor || '#F97316',
    accentColor: item.accentColor || '#FFFFFF',
    size: item.size,
    quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
    unitPrice: Math.max(0, Math.round(Number(item.unitPrice) || 0)),
  };
  if (item.customPrint?.enabled) {
    clean.customPrint = {
      enabled: true,
      name: cleanText(item.customPrint.name, 24),
      number: cleanText(item.customPrint.number, 10),
      subtitle: cleanText(item.customPrint.subtitle, 24),
    };
  }
  return clean;
}

function buildProductPayload(product: ShirtProduct, isCreate: boolean, docPath: string) {
  const stockBySize = {} as Record<ShirtSize, number>;
  for (const s of SHIRT_SIZES) {
    const val = Number(product.stockBySize?.[s] ?? 0);
    stockBySize[s] = Number.isFinite(val) && val >= 0 ? Math.min(9999, Math.floor(val)) : 0;
  }

  const colorways = (product.colorways?.length
    ? product.colorways
    : [
        {
          id: 'cw-default',
          name: 'Obsidian Blaze',
          primaryColor: '#141518',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
      ]
  )
    .slice(0, 6)
    .map((cw, idx) => ({
      id: cleanText(cw.id, 40) || `cw-${idx + 1}`,
      name: cleanText(cw.name, 60) || `ชุดสี ${idx + 1}`,
      primaryColor: cw.primaryColor || '#141518',
      secondaryColor: cw.secondaryColor || '#F97316',
      accentColor: cw.accentColor || '#FFFFFF',
    }));

  const payload: Record<string, unknown> = {
    sku: cleanText(product.sku, 40) || 'CL-001',
    name: cleanText(product.name, 120) || 'CROWNLINE Shirt',
    category: product.category as ProductCategory,
    fabric: cleanText(product.fabric, 100) || 'Micro-Sport Dry-Fit',
    price: Math.max(1, Math.min(100000, Math.round(Number(product.price) || 390))),
    silhouette: product.silhouette as ShirtSilhouette,
    colorways,
    stockBySize,
    allowCustomPrint: Boolean(product.allowCustomPrint),
    customPrintFee: Math.max(0, Math.min(5000, Math.round(Number(product.customPrintFee) || 0))),
    featured: Boolean(product.featured),
    active: Boolean(product.active),
    createdAt: isCreate ? serverTimestamp() : getCachedCreatedAt(docPath),
    updatedAt: serverTimestamp(),
  };

  const subtitle = cleanText(product.subtitle, 160);
  if (subtitle) payload.subtitle = subtitle;

  if (
    product.costPrice !== undefined &&
    Number.isFinite(Number(product.costPrice)) &&
    Number(product.costPrice) >= 0
  ) {
    payload.costPrice = Math.min(100000, Math.round(Number(product.costPrice)));
  }

  if (
    product.compareAtPrice !== undefined &&
    Number.isFinite(Number(product.compareAtPrice)) &&
    Number(product.compareAtPrice) > (payload.price as number)
  ) {
    payload.compareAtPrice = Math.min(100000, Math.round(Number(product.compareAtPrice)));
  }

  const tag = cleanText(product.tag, 40);
  if (tag) payload.tag = tag;

  const posterImage = cleanText(product.posterImage, 240);
  if (posterImage) payload.posterImage = posterImage;

  const description = cleanText(product.description, 1000);
  if (description) payload.description = description;

  return payload;
}

function buildOrderPayload(order: Order, isCreate: boolean, docPath: string) {
  const payload: Record<string, unknown> = {
    orderCode: cleanText(order.orderCode, 32) || `CL-${Date.now().toString().slice(-4)}`,
    customerName: cleanText(order.customerName, 120) || 'ลูกค้า CROWNLINE',
    customerPhone: cleanText(order.customerPhone, 32) || '080-000-0000',
    customerAddress: cleanText(order.customerAddress, 400) || 'จัดส่งในประเทศไทย',
    paymentMethod: order.paymentMethod || 'promptpay',
    items: (order.items || []).slice(0, 50).map(stripUndefinedFromOrderItem),
    subtotal: Math.max(0, Math.min(5000000, Math.round(Number(order.subtotal) || 0))),
    shippingFee: Math.max(0, Math.min(10000, Math.round(Number(order.shippingFee) || 0))),
    total: Math.max(0, Math.min(5000000, Math.round(Number(order.total) || 0))),
    status: (order.status || 'pending') as OrderStatus,
    createdAt: isCreate ? serverTimestamp() : getCachedCreatedAt(docPath),
    updatedAt: serverTimestamp(),
  };

  const customerUid = cleanText(order.customerUid, 128);
  if (customerUid) payload.customerUid = customerUid;

  const customerNote = cleanText(order.customerNote, 300);
  if (customerNote) payload.customerNote = customerNote;

  const promoCode = cleanText(order.promoCode, 32).toUpperCase();
  if (promoCode) payload.promoCode = promoCode;

  if (order.discount !== undefined && Number.isFinite(Number(order.discount)) && Number(order.discount) >= 0) {
    payload.discount = Math.min(100000, Math.round(Number(order.discount)));
  }

  const trackingNumber = cleanText(order.trackingNumber, 60);
  if (trackingNumber) payload.trackingNumber = trackingNumber;

  return payload;
}

function buildCustomerPayload(customer: CustomerRecord, isCreate: boolean, docPath: string) {
  const tier = CUSTOMER_TIERS.includes(customer.tier) ? customer.tier : 'ทั่วไป';
  const payload: Record<string, unknown> = {
    name: cleanText(customer.name, 120) || 'ลูกค้า',
    phone: cleanText(customer.phone, 32) || '080-000-0000',
    tier,
    totalOrders: Math.max(0, Math.min(100000, Math.floor(Number(customer.totalOrders) || 0))),
    totalSpent: Math.max(0, Math.min(10000000, Math.round(Number(customer.totalSpent) || 0))),
    createdAt: isCreate ? serverTimestamp() : getCachedCreatedAt(docPath),
    updatedAt: serverTimestamp(),
  };

  const email = cleanText(customer.email, 120);
  if (email) payload.email = email;

  const address = cleanText(customer.address, 400);
  if (address) payload.address = address;

  const note = cleanText(customer.note, 300);
  if (note) payload.note = note;

  return payload;
}

function buildExpensePayload(expense: ExpenseRecord, isCreate: boolean, docPath: string) {
  const category = EXPENSE_CATEGORIES.includes(expense.category)
    ? expense.category
    : 'อื่นๆ';
  const payload: Record<string, unknown> = {
    title: cleanText(expense.title, 140) || 'ค่าใช้จ่ายร้านค้า',
    category,
    amount: Math.max(0, Math.min(5000000, Math.round(Number(expense.amount) || 0))),
    createdAt: isCreate ? serverTimestamp() : getCachedCreatedAt(docPath),
    updatedAt: serverTimestamp(),
  };

  const note = cleanText(expense.note, 300);
  if (note) payload.note = note;

  return payload;
}

function buildPromotionPayload(promo: PromoCode, isCreate: boolean, docPath: string) {
  return {
    code: cleanText(promo.code, 32).toUpperCase() || 'CROWN10',
    title: cleanText(promo.title, 120) || 'ส่วนลดพิเศษ',
    discountType: promo.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: Math.max(1, Math.min(50000, Math.round(Number(promo.discountValue) || 10))),
    minSpend: Math.max(0, Math.min(500000, Math.round(Number(promo.minSpend) || 0))),
    active: Boolean(promo.active),
    createdAt: isCreate ? serverTimestamp() : getCachedCreatedAt(docPath),
    updatedAt: serverTimestamp(),
  };
}

function buildSettingsPayload(settings: StoreSettings) {
  const payload: Record<string, unknown> = {
    brandName: cleanText(settings.brandName, 60) || 'CROWNLINE',
    tagline: cleanText(settings.tagline, 140) || 'มากกว่าเสื้อ คือสไตล์ที่เป็นคุณ',
    freeShippingThreshold: Math.max(
      0,
      Math.min(100000, Math.round(Number(settings.freeShippingThreshold) || 1000))
    ),
    shippingFee: Math.max(0, Math.min(5000, Math.round(Number(settings.shippingFee) || 50))),
    promptPayId: cleanText(settings.promptPayId, 40) || '089-245-5120',
    contactLine: cleanText(settings.contactLine, 60) || '@crownline.wear',
    contactPhone: cleanText(settings.contactPhone, 40) || '089-245-5120',
    updatedAt: serverTimestamp(),
  };

  const announcementText = cleanText(settings.announcementText, 240);
  if (announcementText) payload.announcementText = announcementText;

  const publicUrl = cleanText(settings.publicUrl, 240);
  if (publicUrl) payload.publicUrl = publicUrl;

  return payload;
}

export async function checkUserIsAdmin(user: User | null): Promise<{
  isAdmin: boolean;
  isOwner: boolean;
  role: 'owner' | 'staff' | null;
}> {
  if (!user || !user.emailVerified) {
    return { isAdmin: false, isOwner: false, role: null };
  }
  if (user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
    return { isAdmin: true, isOwner: true, role: 'owner' };
  }
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists()) {
      const data = snap.data();
      const role = data.role === 'owner' ? 'owner' : 'staff';
      return { isAdmin: true, isOwner: false, role };
    }
    return { isAdmin: false, isOwner: false, role: null };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, adminPath);
  }
}

export interface AdminSnapshotData {
  products: ShirtProduct[];
  orders: Order[];
  customers: CustomerRecord[];
  expenses: ExpenseRecord[];
  promotions: PromoCode[];
  admins: AdminUserRecord[];
  settings: StoreSettings | null;
}

export async function loadAllAdminData(isOwner: boolean): Promise<AdminSnapshotData> {
  if (!auth.currentUser) {
    throw new Error('กรุณาเข้าสู่ระบบด้วย Google ก่อนโหลดข้อมูล');
  }

  let products: ShirtProduct[] = [];
  let orders: Order[] = [];
  let customers: CustomerRecord[] = [];
  let expenses: ExpenseRecord[] = [];
  let promotions: PromoCode[] = [];
  let admins: AdminUserRecord[] = [];
  let settings: StoreSettings | null = null;

  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(100)));
    products = snap.docs.map((d) => {
      const data = d.data();
      cacheCreatedAt(`products/${d.id}`, data.createdAt);
      return {
        id: d.id,
        sku: data.sku ?? '',
        name: data.name ?? '',
        subtitle: data.subtitle ?? '',
        category: data.category ?? 'เสื้อโปโล',
        fabric: data.fabric ?? '',
        price: Number(data.price ?? 0),
        costPrice: data.costPrice !== undefined ? Number(data.costPrice) : undefined,
        compareAtPrice: data.compareAtPrice !== undefined ? Number(data.compareAtPrice) : undefined,
        silhouette: data.silhouette ?? 'polo-slash',
        colorways: Array.isArray(data.colorways) ? data.colorways : [],
        stockBySize: data.stockBySize ?? { S: 0, M: 0, L: 0, XL: 0, '2XL': 0, '3XL': 0 },
        allowCustomPrint: Boolean(data.allowCustomPrint),
        customPrintFee: Number(data.customPrintFee ?? 0),
        featured: Boolean(data.featured),
        active: Boolean(data.active),
        tag: data.tag,
        posterImage: data.posterImage,
        description: data.description ?? '',
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      } as ShirtProduct;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }

  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(150)));
    orders = snap.docs
      .map((d) => {
        const data = d.data();
        cacheCreatedAt(`orders/${d.id}`, data.createdAt);
        return {
          id: d.id,
          orderCode: data.orderCode ?? '',
          customerUid: data.customerUid,
          customerName: data.customerName ?? '',
          customerPhone: data.customerPhone ?? '',
          customerAddress: data.customerAddress ?? '',
          customerNote: data.customerNote,
          paymentMethod: data.paymentMethod ?? 'promptpay',
          promoCode: data.promoCode,
          discount: data.discount !== undefined ? Number(data.discount) : undefined,
          items: Array.isArray(data.items) ? data.items : [],
          subtotal: Number(data.subtotal ?? 0),
          shippingFee: Number(data.shippingFee ?? 0),
          total: Number(data.total ?? 0),
          status: data.status ?? 'pending',
          trackingNumber: data.trackingNumber ?? '',
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        } as Order;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }

  try {
    const snap = await getDocs(query(collection(db, 'customers'), limit(150)));
    customers = snap.docs
      .map((d) => {
        const data = d.data();
        cacheCreatedAt(`customers/${d.id}`, data.createdAt);
        return {
          id: d.id,
          name: data.name ?? '',
          phone: data.phone ?? '',
          email: data.email,
          address: data.address,
          tier: data.tier ?? 'ทั่วไป',
          totalOrders: Number(data.totalOrders ?? 0),
          totalSpent: Number(data.totalSpent ?? 0),
          note: data.note,
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        } as CustomerRecord;
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customers');
  }

  try {
    const snap = await getDocs(query(collection(db, 'expenses'), limit(150)));
    expenses = snap.docs
      .map((d) => {
        const data = d.data();
        cacheCreatedAt(`expenses/${d.id}`, data.createdAt);
        return {
          id: d.id,
          title: data.title ?? '',
          category: data.category ?? 'อื่นๆ',
          amount: Number(data.amount ?? 0),
          note: data.note,
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        } as ExpenseRecord;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'expenses');
  }

  try {
    const snap = await getDocs(query(collection(db, 'promotions'), limit(50)));
    promotions = snap.docs.map((d) => {
      const data = d.data();
      cacheCreatedAt(`promotions/${d.id}`, data.createdAt);
      return {
        id: d.id,
        code: data.code ?? '',
        title: data.title ?? '',
        discountType: data.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: Number(data.discountValue ?? 10),
        minSpend: Number(data.minSpend ?? 0),
        active: Boolean(data.active),
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      } as PromoCode;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'promotions');
  }

  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    admins = snap.docs.map((d) => {
      const data = d.data();
      cacheCreatedAt(`admins/${d.id}`, data.createdAt);
      return {
        uid: d.id,
        email: data.email ?? '',
        displayName: data.displayName ?? '',
        role: data.role === 'owner' ? 'owner' : 'staff',
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      } as AdminUserRecord;
    });
  } catch (err) {
    if (isOwner) {
      handleFirestoreError(err, OperationType.LIST, 'admins');
    }
  }

  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (snap.exists()) {
      const data = snap.data();
      settings = {
        brandName: data.brandName ?? 'CROWNLINE',
        tagline: data.tagline ?? '',
        announcementText: data.announcementText ?? '',
        freeShippingThreshold: Number(data.freeShippingThreshold ?? 1000),
        shippingFee: Number(data.shippingFee ?? 50),
        promptPayId: data.promptPayId ?? '',
        contactLine: data.contactLine ?? '',
        contactPhone: data.contactPhone ?? '',
        publicUrl: data.publicUrl ?? '',
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/store');
  }

  return { products, orders, customers, expenses, promotions, admins, settings };
}

export async function saveProductToFirestore(
  product: ShirtProduct,
  isCreate: boolean
): Promise<void> {
  const id = sanitizeId(product.id);
  const path = `products/${id}`;
  try {
    const payload = buildProductPayload(product, isCreate, path);
    await setDoc(doc(db, 'products', id), payload);
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const id = sanitizeId(productId);
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveOrderToFirestore(order: Order, isCreate: boolean): Promise<void> {
  const id = sanitizeId(order.id);
  const path = `orders/${id}`;
  try {
    const payload = buildOrderPayload(order, isCreate, path);
    await setDoc(doc(db, 'orders', id), payload);
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveCustomerToFirestore(
  customer: CustomerRecord,
  isCreate: boolean
): Promise<void> {
  const id = sanitizeId(customer.id);
  const path = `customers/${id}`;
  try {
    const payload = buildCustomerPayload(customer, isCreate, path);
    await setDoc(doc(db, 'customers', id), payload);
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCustomerFromFirestore(customerId: string): Promise<void> {
  const id = sanitizeId(customerId);
  const path = `customers/${id}`;
  try {
    await deleteDoc(doc(db, 'customers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveExpenseToFirestore(
  expense: ExpenseRecord,
  isCreate: boolean
): Promise<void> {
  const id = sanitizeId(expense.id);
  const path = `expenses/${id}`;
  try {
    const payload = buildExpensePayload(expense, isCreate, path);
    await setDoc(doc(db, 'expenses', id), payload);
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteExpenseFromFirestore(expenseId: string): Promise<void> {
  const id = sanitizeId(expenseId);
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function savePromoToFirestore(
  promo: PromoCode,
  isCreate: boolean
): Promise<void> {
  const id = sanitizeId(promo.id);
  const path = `promotions/${id}`;
  try {
    const payload = buildPromotionPayload(promo, isCreate, path);
    await setDoc(doc(db, 'promotions', id), payload);
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePromoFromFirestore(promoId: string): Promise<void> {
  const id = sanitizeId(promoId);
  const path = `promotions/${id}`;
  try {
    await deleteDoc(doc(db, 'promotions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAdminUserToFirestore(
  adminRecord: AdminUserRecord,
  isCreate: boolean
): Promise<void> {
  const uid = sanitizeId(adminRecord.uid);
  const path = `admins/${uid}`;
  try {
    const payload = {
      email: cleanText(adminRecord.email, 120) || 'staff@crownline.wear',
      displayName: cleanText(adminRecord.displayName, 120) || 'ทีมงาน CROWNLINE',
      role: adminRecord.role === 'owner' ? 'owner' : 'staff',
      createdAt: isCreate ? serverTimestamp() : getCachedCreatedAt(path),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'admins', uid), payload);
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAdminUserFromFirestore(uid: string): Promise<void> {
  const id = sanitizeId(uid);
  const path = `admins/${id}`;
  try {
    await deleteDoc(doc(db, 'admins', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSettingsToFirestore(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  try {
    await setDoc(doc(db, 'settings', 'store'), buildSettingsPayload(settings));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchPublicPromotions(): Promise<PromoCode[]> {
  try {
    const q = query(
      collection(db, 'promotions'),
      where('active', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: data.code ?? '',
        title: data.title ?? '',
        discountType: data.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: Number(data.discountValue ?? 10),
        minSpend: Number(data.minSpend ?? 0),
        active: Boolean(data.active),
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      } as PromoCode;
    });
  } catch {
    return [];
  }
}

export async function seedStoreDataToFirestore(params: {
  products: ShirtProduct[];
  orders: Order[];
  settings: StoreSettings;
  user: User;
}): Promise<void> {
  const batch = writeBatch(db);

  for (const prod of params.products) {
    const id = sanitizeId(prod.id);
    const costPrice =
      prod.costPrice ?? Math.max(80, Math.round(prod.price * 0.45));
    const payload = buildProductPayload({ ...prod, costPrice }, true, `products/${id}`);
    batch.set(doc(db, 'products', id), payload);
  }

  for (const ord of params.orders) {
    const id = sanitizeId(ord.id);
    const payload = buildOrderPayload(ord, true, `orders/${id}`);
    batch.set(doc(db, 'orders', id), payload);

    const custId = sanitizeId(`cust-${ord.customerPhone.replace(/[^0-9]/g, '') || ord.id}`);
    batch.set(
      doc(db, 'customers', custId),
      buildCustomerPayload(
        {
          id: custId,
          name: ord.customerName,
          phone: ord.customerPhone,
          address: ord.customerAddress,
          tier: ord.total >= 1000 ? 'ลูกค้าประจำ' : 'ทั่วไป',
          totalOrders: 1,
          totalSpent: ord.total,
          note: ord.customerNote,
          createdAt: ord.createdAt,
          updatedAt: ord.updatedAt,
        },
        true,
        `customers/${custId}`
      )
    );
  }

  const starterPromos: PromoCode[] = [
    {
      id: 'promo-crown10',
      code: 'CROWN10',
      title: 'ลดทันที 10% สำหรับสั่งซื้อครบ ฿600',
      discountType: 'percent',
      discountValue: 10,
      minSpend: 600,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'promo-welcome80',
      code: 'NEW80',
      title: 'ส่วนลดลูกค้าใหม่ ฿80',
      discountType: 'fixed',
      discountValue: 80,
      minSpend: 500,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  for (const p of starterPromos) {
    batch.set(
      doc(db, 'promotions', p.id),
      buildPromotionPayload(p, true, `promotions/${p.id}`)
    );
  }

  const starterExpenses: ExpenseRecord[] = [
    {
      id: 'exp-seed-01',
      title: 'ค่าผ้า Micro-Sport ล็อตเริ่มต้น',
      category: 'ค่าผ้าและตัดเย็บ',
      amount: 1200,
      note: 'วัตถุดิบเสื้อโปโลและเสื้อกีฬา',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'exp-seed-02',
      title: 'ค่าบล็อกสกรีน DTF และปักมงกุฎ',
      category: 'ค่าสกรีนและปัก',
      amount: 450,
      note: 'บล็อกสกรีนชื่อ-เลขด้านหลัง',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  for (const exp of starterExpenses) {
    batch.set(
      doc(db, 'expenses', exp.id),
      buildExpensePayload(exp, true, `expenses/${exp.id}`)
    );
  }

  batch.set(doc(db, 'settings', 'store'), buildSettingsPayload(params.settings));

  if (params.user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
    batch.set(doc(db, 'admins', params.user.uid), {
      email: params.user.email,
      displayName: cleanText(params.user.displayName || 'เจ้าของร้าน CROWNLINE', 120),
      role: 'owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch-seed');
  }
}
