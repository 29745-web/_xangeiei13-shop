import React, { useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  Shirt,
  ShoppingCart,
  Users,
  Wallet,
  TicketPercent,
  Settings,
  Plus,
  Pencil,
  Trash2,
  LogOut,
  Copy,
  Check,
  ExternalLink,
  Search,
  RotateCw,
  ArrowLeft,
  X,
  Download,
  FileCode2,
  Code2,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Receipt,
  Sparkles,
  Cloud,
  UserPlus,
  KeyRound,
  Wine,
  CalendarCheck,
} from 'lucide-react';
import {
  CUSTOMER_TIERS,
  EXPENSE_CATEGORIES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  SHIRT_SIZES,
  SILHOUETTE_LABELS,
  type AdminUserRecord,
  type BarMenuItem,
  type CustomerRecord,
  type CustomerTier,
  type ExpenseCategory,
  type ExpenseRecord,
  type LoungeTable,
  type Order,
  type OrderStatus,
  type ProductCategory,
  type PromoCode,
  type ShirtProduct,
  type ShirtSilhouette,
  type ShirtSize,
  type StoreSettings,
  type TableReservation,
} from '../types';
import {
  auth,
  OWNER_EMAIL,
  signInWithGoogle,
  signOutGoogle,
} from '../firebase';
import {
  checkUserIsAdmin,
  deleteAdminUserFromFirestore,
  deleteCustomerFromFirestore,
  deleteExpenseFromFirestore,
  deleteProductFromFirestore,
  deletePromoFromFirestore,
  loadAllAdminData,
  saveAdminUserToFirestore,
  saveCustomerToFirestore,
  saveExpenseToFirestore,
  saveOrderToFirestore,
  saveProductToFirestore,
  savePromoToFirestore,
  saveSettingsToFirestore,
  seedStoreDataToFirestore,
} from '../services/firestoreStore';
import { ShirtPreview } from './ShirtPreview';
import { CodeExportModal, triggerBlobDownload } from './CodeExportModal';
import {
  CategoryBreakdownCard,
  ExpenseBreakdownBars,
  OrderStatusDistribution,
  RevenueTrendChart,
} from './AdminCharts';
import { AdminBarMenuPanel, AdminReservationsPanel } from './AdminLoungePanels';

interface AdminDashboardProps {
  onBackToStore: () => void;
  onStorefrontUpdated: () => void;
  seedProducts?: ShirtProduct[];
  seedSettings?: StoreSettings;
}

type AdminTab =
  | 'overview'
  | 'bar_menu'
  | 'reservations'
  | 'products'
  | 'orders'
  | 'customers'
  | 'finance'
  | 'promotions'
  | 'team_settings';

const CATEGORIES: ProductCategory[] = [
  'เสื้อโปโล',
  'เสื้อยืดสตรีท',
  'เสื้อกีฬา',
  'เสื้อฮู้ดดี้',
];

const SILHOUETTES: ShirtSilhouette[] = [
  'polo-slash',
  'polo-classic',
  'polo-stripe',
  'polo-varsity',
  'tshirt-oversize',
  'tshirt-minimal',
  'jersey-esport',
  'hoodie-club',
];

const ORDER_STATUS_BADGES: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  producing: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  shipped: 'bg-sky-100 text-sky-800 border-sky-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cancelled: 'bg-rose-100 text-rose-700 border-rose-200',
};

const TIER_BADGES: Record<CustomerTier, string> = {
  'ทั่วไป': 'bg-slate-100 text-slate-700',
  'ลูกค้าประจำ': 'bg-sky-100 text-sky-700',
  VIP: 'bg-amber-100 text-amber-800',
};

function buildSampleSeedOrders(): Order[] {
  const now = Date.now();
  return [
    {
      id: 'ord-seed-1001',
      orderCode: 'CL-1001',
      customerName: 'จิรเดช ชารีงาม',
      customerPhone: '089-245-5120',
      customerAddress: '128/24 ถ.ราชดำเนิน ต.ในเมือง อ.เมือง จ.ขอนแก่น 40000',
      customerNote: 'สกรีนด้านหลังตามแบบโปสเตอร์ ม.5/12',
      paymentMethod: 'promptpay',
      items: [
        {
          productId: 'prod-cl-slash-01',
          sku: 'CL-POLO-024',
          productName: 'CROWNLINE Signature Slash Polo',
          silhouette: 'polo-slash',
          colorwayName: 'Obsidian Blaze Orange',
          primaryColor: '#141518',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
          size: 'L',
          quantity: 2,
          unitPrice: 450,
          customPrint: {
            enabled: true,
            name: 'JIRADECH',
            number: 'No.24',
            subtitle: 'M.5/12',
          },
        },
      ],
      subtotal: 900,
      shippingFee: 50,
      total: 950,
      status: 'producing',
      trackingNumber: '',
      createdAt: new Date(now - 86400000 * 1).toISOString(),
      updatedAt: new Date(now - 43200000).toISOString(),
    },
    {
      id: 'ord-seed-1002',
      orderCode: 'CL-1002',
      customerName: 'ธนกฤต วงศ์สุวรรณ',
      customerPhone: '081-774-9023',
      customerAddress: '45/9 ซ.ลาดพร้าว 71 เขตวังทองหลาง กรุงเทพฯ 10310',
      paymentMethod: 'cod',
      promoCode: 'CROWN10',
      discount: 112,
      items: [
        {
          productId: 'prod-cl-tee-05',
          sku: 'CL-TEE-401',
          productName: 'CROWNLINE Heavyweight Box Tee',
          silhouette: 'tshirt-oversize',
          colorwayName: 'Bone White / Jet Black',
          primaryColor: '#F2F0EC',
          secondaryColor: '#111215',
          accentColor: '#F97316',
          size: 'XL',
          quantity: 2,
          unitPrice: 350,
        },
        {
          productId: 'prod-cl-classic-02',
          sku: 'CL-POLO-102',
          productName: 'CROWNLINE Heritage Ribbed Polo',
          silhouette: 'polo-classic',
          colorwayName: 'Onyx Black / Champagne',
          primaryColor: '#141518',
          secondaryColor: '#EAB308',
          accentColor: '#FFFFFF',
          size: 'L',
          quantity: 1,
          unitPrice: 420,
        },
      ],
      subtotal: 1120,
      shippingFee: 0,
      total: 1008,
      status: 'shipped',
      trackingNumber: 'TH0145892231A',
      createdAt: new Date(now - 86400000 * 3).toISOString(),
      updatedAt: new Date(now - 86400000).toISOString(),
    },
    {
      id: 'ord-seed-1003',
      orderCode: 'CL-1003',
      customerName: 'ณัฐวุฒิ ศรีสมาน',
      customerPhone: '092-318-4410',
      customerAddress: '88/12 ถ.นิมมานเหมินท์ อ.เมือง จ.เชียงใหม่ 50200',
      paymentMethod: 'transfer',
      items: [
        {
          productId: 'prod-cl-jersey-07',
          sku: 'CL-JSP-501',
          productName: 'Velocity Pro E-Sport & Sport Jersey',
          silhouette: 'jersey-esport',
          colorwayName: 'Nitro Black / Blaze',
          primaryColor: '#0E1014',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
          size: 'M',
          quantity: 4,
          unitPrice: 400,
          customPrint: {
            enabled: true,
            name: 'VELOCITY',
            number: '07',
            subtitle: 'ESPORT',
          },
        },
      ],
      subtotal: 1600,
      shippingFee: 0,
      total: 1600,
      status: 'completed',
      trackingNumber: 'TH9981200451B',
      createdAt: new Date(now - 86400000 * 5).toISOString(),
      updatedAt: new Date(now - 86400000 * 2).toISOString(),
    },
  ];
}

const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brandName: 'CROWNLINE',
  tagline: 'มากกว่าเสื้อ คือสไตล์ที่เป็นคุณ',
  announcementText:
    'ส่งฟรีทั่วไทยเมื่อสั่งซื้อครบ ฿1,000 · รับสั่งทำเสื้อรุ่น เสื้อทีม และสกรีนชื่อ-เลขตามสั่ง',
  freeShippingThreshold: 1000,
  shippingFee: 50,
  promptPayId: '089-245-5120',
  contactLine: '@crownline.wear',
  contactPhone: '089-245-5120',
  publicUrl: '',
};

const GoogleLogoIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onBackToStore,
  onStorefrontUpdated,
  seedProducts = [],
  seedSettings,
}) => {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [adminRole, setAdminRole] = useState<'owner' | 'staff' | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  // Server-side Local Admin Passcode Mode (fallback when Google popup/account isn't available)
  const [authMode, setAuthMode] = useState<'google' | 'local'>('google');
  const [localToken, setLocalToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem('crownline_admin_token') || '';
    } catch {
      return '';
    }
  });
  const [localClaimed, setLocalClaimed] = useState<boolean>(false);
  const [localConfiguredEnv, setLocalConfiguredEnv] = useState<boolean>(false);
  const [localAuthenticated, setLocalAuthenticated] = useState<boolean>(false);
  const [localPasscode, setLocalPasscode] = useState('');
  const [localAuthLoading, setLocalAuthLoading] = useState(false);
  const [localAuthError, setLocalAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [syncingSeed, setSyncingSeed] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const seededOnceRef = useRef(false);

  // Cloud Firestore Datasets
  const [products, setProducts] = useState<ShirtProduct[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [promotions, setPromotions] = useState<PromoCode[]>([]);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [barMenu, setBarMenu] = useState<BarMenuItem[]>([]);
  const [tables, setTables] = useState<LoungeTable[]>([]);
  const [reservations, setReservations] = useState<TableReservation[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(
    seedSettings ?? DEFAULT_STORE_SETTINGS
  );

  // Filters & Drafts
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState<'ทั้งหมด' | ProductCategory>('ทั้งหมด');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ShirtProduct | null>(null);
  const [formPreviewSide, setFormPreviewSide] = useState<'front' | 'back'>('front');
  const [formSku, setFormSku] = useState('');
  const [formName, setFormName] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('เสื้อโปโล');
  const [formFabric, setFormFabric] = useState('Micro-Sport Dry-Fit 180gsm');
  const [formSilhouette, setFormSilhouette] = useState<ShirtSilhouette>('polo-slash');
  const [formPrice, setFormPrice] = useState('390');
  const [formCostPrice, setFormCostPrice] = useState('175');
  const [formComparePrice, setFormComparePrice] = useState('');
  const [formColorName, setFormColorName] = useState('Obsidian Blaze Orange');
  const [formPrimaryColor, setFormPrimaryColor] = useState('#141518');
  const [formSecondaryColor, setFormSecondaryColor] = useState('#F97316');
  const [formAccentColor, setFormAccentColor] = useState('#FFFFFF');
  const [formStock, setFormStock] = useState<Record<ShirtSize, number>>({
    S: 15,
    M: 25,
    L: 30,
    XL: 20,
    '2XL': 10,
    '3XL': 5,
  });
  const [formAllowCustom, setFormAllowCustom] = useState(true);
  const [formCustomFee, setFormCustomFee] = useState('60');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formActive, setFormActive] = useState(true);
  const [formTag, setFormTag] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [productFormError, setProductFormError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Customer CRM Modal / Form
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custTier, setCustTier] = useState<CustomerTier>('ทั่วไป');
  const [custOrdersCount, setCustOrdersCount] = useState('1');
  const [custTotalSpent, setCustTotalSpent] = useState('0');
  const [custNote, setCustNote] = useState('');

  // Expense Form
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('ค่าผ้าและตัดเย็บ');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Promo Form
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoTitleInput, setPromoTitleInput] = useState('');
  const [promoTypeInput, setPromoTypeInput] = useState<'percent' | 'fixed'>('percent');
  const [promoValueInput, setPromoValueInput] = useState('10');
  const [promoMinInput, setPromoMinInput] = useState('500');
  const [savingPromo, setSavingPromo] = useState(false);

  // Co-Admin Form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'staff' | 'owner'>('staff');

  // Settings & Export
  const [savingSettings, setSavingSettings] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [exportStatusMsg, setExportStatusMsg] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const refreshCloudData = useCallback(
    async (user: User, ownerFlag: boolean) => {
      setLoadingData(true);
      try {
        const snapshot = await loadAllAdminData(ownerFlag);
        if (
          ownerFlag &&
          snapshot.products.length === 0 &&
          !seededOnceRef.current
        ) {
          seededOnceRef.current = true;
          let productsToSeed = seedProducts;
          let settingsToSeed = seedSettings ?? DEFAULT_STORE_SETTINGS;
          if (productsToSeed.length === 0) {
            try {
              const res = await fetch('/api/storefront');
              if (res.ok) {
                const sf = (await res.json()) as {
                  products: ShirtProduct[];
                  settings: StoreSettings;
                };
                productsToSeed = sf.products;
                settingsToSeed = sf.settings;
              }
            } catch {
              // ignore fetch failure
            }
          }
          if (productsToSeed.length > 0) {
            await seedStoreDataToFirestore({
              products: productsToSeed,
              orders: buildSampleSeedOrders(),
              settings: settingsToSeed,
              user,
            });
            const reloaded = await loadAllAdminData(ownerFlag);
            setProducts(reloaded.products);
            setOrders(reloaded.orders);
            setCustomers(reloaded.customers);
            setExpenses(reloaded.expenses);
            setPromotions(reloaded.promotions);
            setAdmins(reloaded.admins);
            if (reloaded.settings) setSettings(reloaded.settings);
            const drafts: Record<string, string> = {};
            for (const o of reloaded.orders) drafts[o.id] = o.trackingNumber ?? '';
            setTrackingDrafts(drafts);
            onStorefrontUpdated();
            showToast('ซิงค์ข้อมูลร้านค้าเริ่มต้นเข้า Google Firestore แล้ว');
            return;
          }
        }

        setProducts(snapshot.products);
        setOrders(snapshot.orders);
        setCustomers(snapshot.customers);
        setExpenses(snapshot.expenses);
        setPromotions(snapshot.promotions);
        setAdmins(snapshot.admins);
        if (snapshot.settings) setSettings(snapshot.settings);
        const drafts: Record<string, string> = {};
        for (const o of snapshot.orders) {
          drafts[o.id] = o.trackingNumber ?? '';
        }
        setTrackingDrafts(drafts);
      } finally {
        setLoadingData(false);
      }
    },
    [onStorefrontUpdated, seedProducts, seedSettings]
  );

  const loadLoungeAdminData = useCallback(
    async (tokenOverride?: string) => {
      const tk = tokenOverride ?? localToken;
      try {
        if (tk) {
          const res = await fetch('/api/admin/lounge', {
            headers: { Authorization: `Bearer ${tk}` },
          });
          if (res.ok) {
            const data = (await res.json()) as {
              barMenu?: BarMenuItem[];
              tables?: LoungeTable[];
              reservations?: TableReservation[];
            };
            setBarMenu(data.barMenu ?? []);
            setTables(data.tables ?? []);
            setReservations(data.reservations ?? []);
            onStorefrontUpdated();
            return;
          }
        }
        const pubRes = await fetch('/api/lounge');
        if (pubRes.ok) {
          const pubData = (await pubRes.json()) as {
            barMenu?: BarMenuItem[];
            tables?: LoungeTable[];
          };
          setBarMenu(pubData.barMenu ?? []);
          setTables(pubData.tables ?? []);
        }
      } catch {
        // Ignore transient errors
      }
    },
    [localToken, onStorefrontUpdated]
  );

  const loadLocalAdminData = useCallback(async (token: string) => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        try {
          sessionStorage.removeItem('crownline_admin_token');
        } catch {
          // ignore
        }
        setLocalToken('');
        setLocalAuthenticated(false);
        return false;
      }
      if (!res.ok) {
        throw new Error('โหลดข้อมูลหลังบ้านไม่สำเร็จ');
      }
      const data = (await res.json()) as {
        products: ShirtProduct[];
        orders: Order[];
        settings: StoreSettings;
      };
      setProducts(data.products ?? []);
      setOrders(data.orders ?? []);
      if (data.settings) setSettings(data.settings);
      const drafts: Record<string, string> = {};
      for (const o of data.orders ?? []) {
        drafts[o.id] = o.trackingNumber ?? '';
      }
      setTrackingDrafts(drafts);
      await loadLoungeAdminData(token);
      return true;
    } finally {
      setLoadingData(false);
    }
  }, [loadLoungeAdminData]);

  useEffect(() => {
    void loadLoungeAdminData();
  }, [loadLoungeAdminData]);

  useEffect(() => {
    const checkLocalStatus = async () => {
      try {
        const headers: Record<string, string> = {};
        if (localToken) {
          headers.Authorization = `Bearer ${localToken}`;
        }
        const res = await fetch('/api/admin/auth-status', { headers });
        if (!res.ok) return;
        const st = (await res.json()) as {
          configuredViaEnv: boolean;
          claimed: boolean;
          authenticated: boolean;
        };
        setLocalConfiguredEnv(Boolean(st.configuredViaEnv));
        setLocalClaimed(Boolean(st.claimed));
        if (st.authenticated && localToken) {
          const ok = await loadLocalAdminData(localToken);
          if (ok) {
            setLocalAuthenticated(true);
            setAuthMode('local');
            setIsAuthorizedAdmin(true);
            setIsOwner(true);
            setAdminRole('owner');
          }
        }
      } catch {
        // ignore network hiccup
      }
    };
    void checkLocalStatus();
  }, [loadLocalAdminData, localToken]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setGoogleUser(user);
      setAuthError('');
      if (!user) {
        if (!localAuthenticated) {
          setIsAuthorizedAdmin(false);
          setIsOwner(false);
          setAdminRole(null);
        }
        setAuthReady(true);
        return;
      }
      try {
        const perm = await checkUserIsAdmin(user);
        if (perm.isAdmin) {
          setAuthMode('google');
          setIsAuthorizedAdmin(true);
          setIsOwner(perm.isOwner);
          setAdminRole(perm.role);
          setAuthReady(true);
          await refreshCloudData(user, perm.isOwner);
        } else {
          if (!localAuthenticated) {
            setIsAuthorizedAdmin(false);
            setIsOwner(false);
            setAdminRole(null);
          }
          setAuthReady(true);
        }
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        if (raw.includes('permission') || raw.includes('PERMISSION_DENIED')) {
          setAuthError('บัญชี Google นี้ไม่มีสิทธิ์เข้าถึง Firestore กรุณาใช้บัญชีเจ้าของร้านหรือเข้าสู่ระบบด้วยรหัสผ่านด้านล่าง');
        } else {
          setAuthError('ไม่สามารถตรวจสอบสิทธิ์ Google Admin ได้ในขณะนี้ คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านผู้ดูแลด้านล่างแทนได้');
        }
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [localAuthenticated, refreshCloudData]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthError('คุณปิดหน้าต่างเข้าสู่ระบบ Google ก่อนดำเนินการเสร็จสิ้น');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setAuthError('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป Google กรุณาอนุญาตป๊อปอัป หรือเข้าสู่ระบบด้วยรหัสผ่านผู้ดูแลด้านล่างแทน');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setAuthError('โดเมนนี้ยังไม่ได้เปิดอนุญาต Google Sign-In กรุณาเข้าสู่ระบบด้วยรหัสผ่านผู้ดูแลด้านล่างได้ทันที');
      } else if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
        setAuthError('เชื่อมต่อเครือข่าย Google ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต หรือใช้รหัสผ่านผู้ดูแลด้านล่างแทน');
      } else {
        setAuthError('เข้าสู่ระบบด้วย Google ไม่สำเร็จ คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านผู้ดูแลด้านล่างได้ทันที');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLocalAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalAuthError('');
    const pw = localPasscode.trim();
    if (!localClaimed && !localConfiguredEnv && pw.length < 6) {
      setLocalAuthError('กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (!pw) {
      setLocalAuthError('กรุณากรอกรหัสผ่านผู้ดูแลระบบ');
      return;
    }
    setLocalAuthLoading(true);
    try {
      const endpoint =
        localClaimed || localConfiguredEnv ? '/api/admin/login' : '/api/admin/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setLocalAuthError(data.error || 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่');
        return;
      }
      try {
        sessionStorage.setItem('crownline_admin_token', data.token);
      } catch {
        // ignore
      }
      setLocalToken(data.token);
      setLocalClaimed(true);
      setLocalAuthenticated(true);
      setAuthMode('local');
      setIsAuthorizedAdmin(true);
      setIsOwner(true);
      setAdminRole('owner');
      setLocalPasscode('');
      await loadLocalAdminData(data.token);
      showToast('เข้าสู่ระบบหลังบ้านสำเร็จ');
    } catch {
      setLocalAuthError('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLocalAuthLoading(false);
    }
  };

  const handleAdminSignOut = async () => {
    if (authMode === 'local') {
      try {
        sessionStorage.removeItem('crownline_admin_token');
      } catch {
        // ignore
      }
      setLocalToken('');
      setLocalAuthenticated(false);
      setIsAuthorizedAdmin(false);
      setIsOwner(false);
      setAdminRole(null);
      setAuthMode('google');
      return;
    }
    await signOutGoogle();
  };

  const handleManualSeedSync = async () => {
    if (!googleUser) return;
    setSyncingSeed(true);
    try {
      let productsToSeed = seedProducts;
      let settingsToSeed = seedSettings ?? settings;
      try {
        const res = await fetch('/api/storefront');
        if (res.ok) {
          const sf = (await res.json()) as {
            products: ShirtProduct[];
            settings: StoreSettings;
          };
          if (sf.products?.length) {
            productsToSeed = sf.products;
          }
          if (sf.settings) {
            settingsToSeed = sf.settings;
          }
        }
      } catch {
        // fallback to existing props
      }
      await seedStoreDataToFirestore({
        products: productsToSeed,
        orders: orders.length === 0 ? buildSampleSeedOrders() : orders,
        settings: settingsToSeed,
        user: googleUser,
      });
      await refreshCloudData(googleUser, isOwner);
      onStorefrontUpdated();
      showToast('ซิงค์ข้อมูลเข้า Google Firestore เรียบร้อยแล้ว');
    } finally {
      setSyncingSeed(false);
    }
  };

  // --- Product Handlers ---
  const openAddProductModal = () => {
    setEditingProduct(null);
    setFormPreviewSide('front');
    setFormSku(`CL-${Math.floor(100 + Math.random() * 899)}`);
    setFormName('');
    setFormSubtitle('');
    setFormCategory('เสื้อโปโล');
    setFormFabric('Micro-Sport Dry-Fit 180gsm');
    setFormSilhouette('polo-slash');
    setFormPrice('390');
    setFormCostPrice('175');
    setFormComparePrice('');
    setFormColorName('Obsidian Blaze Orange');
    setFormPrimaryColor('#141518');
    setFormSecondaryColor('#F97316');
    setFormAccentColor('#FFFFFF');
    setFormStock({ S: 15, M: 25, L: 30, XL: 20, '2XL': 10, '3XL': 5 });
    setFormAllowCustom(true);
    setFormCustomFee('60');
    setFormFeatured(false);
    setFormActive(true);
    setFormTag('');
    setFormDescription('');
    setProductFormError('');
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: ShirtProduct) => {
    setEditingProduct(prod);
    setFormPreviewSide('front');
    setFormSku(prod.sku);
    setFormName(prod.name);
    setFormSubtitle(prod.subtitle);
    setFormCategory(prod.category);
    setFormFabric(prod.fabric);
    setFormSilhouette(prod.silhouette);
    setFormPrice(String(prod.price));
    setFormCostPrice(
      prod.costPrice !== undefined
        ? String(prod.costPrice)
        : String(Math.round(prod.price * 0.45))
    );
    setFormComparePrice(prod.compareAtPrice ? String(prod.compareAtPrice) : '');
    const firstCw = prod.colorways[0];
    setFormColorName(firstCw?.name ?? 'Default');
    setFormPrimaryColor(firstCw?.primaryColor ?? '#141518');
    setFormSecondaryColor(firstCw?.secondaryColor ?? '#F97316');
    setFormAccentColor(firstCw?.accentColor ?? '#FFFFFF');
    setFormStock({ ...prod.stockBySize });
    setFormAllowCustom(prod.allowCustomPrint);
    setFormCustomFee(String(prod.customPrintFee));
    setFormFeatured(prod.featured);
    setFormActive(prod.active);
    setFormTag(prod.tag ?? '');
    setFormDescription(prod.description);
    setProductFormError('');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductFormError('');
    if (!formName.trim()) {
      setProductFormError('กรุณากรอกชื่อรุ่นเสื้อ');
      return;
    }
    const priceNum = Math.round(Number(formPrice));
    if (!Number.isFinite(priceNum) || priceNum < 1) {
      setProductFormError('กรุณากรอกราคาขายที่ถูกต้อง');
      return;
    }
    setSavingProduct(true);
    try {
      const updatedColorways = editingProduct
        ? [
            {
              id: editingProduct.colorways[0]?.id ?? 'cw-1',
              name: formColorName,
              primaryColor: formPrimaryColor,
              secondaryColor: formSecondaryColor,
              accentColor: formAccentColor,
            },
            ...editingProduct.colorways.slice(1),
          ]
        : [
            {
              id: 'cw-1',
              name: formColorName,
              primaryColor: formPrimaryColor,
              secondaryColor: formSecondaryColor,
              accentColor: formAccentColor,
            },
          ];

      const isCreate = !editingProduct;
      const prodObj: ShirtProduct = {
        id: editingProduct?.id ?? `prod-${Date.now()}`,
        sku: formSku.trim() || `CL-${Math.floor(100 + Math.random() * 899)}`,
        name: formName.trim(),
        subtitle: formSubtitle.trim(),
        category: formCategory,
        fabric: formFabric.trim() || 'Micro-Sport Dry-Fit',
        price: priceNum,
        costPrice: Math.max(0, Math.round(Number(formCostPrice) || 0)),
        compareAtPrice:
          formComparePrice && Number(formComparePrice) > priceNum
            ? Math.round(Number(formComparePrice))
            : undefined,
        silhouette: formSilhouette,
        colorways: updatedColorways,
        stockBySize: formStock,
        allowCustomPrint: formAllowCustom,
        customPrintFee: Math.max(0, Math.round(Number(formCustomFee) || 0)),
        featured: formFeatured,
        active: formActive,
        tag: formTag.trim() || undefined,
        posterImage: editingProduct?.posterImage,
        description: formDescription.trim(),
        createdAt: editingProduct?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (authMode === 'local' && localToken) {
        const endpoint = isCreate
          ? '/api/admin/products'
          : `/api/admin/products/${encodeURIComponent(prodObj.id)}`;
        const res = await fetch(endpoint, {
          method: isCreate ? 'POST' : 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localToken}`,
          },
          body: JSON.stringify(prodObj),
        });
        const data = (await res.json()) as { product?: ShirtProduct; error?: string };
        if (!res.ok || !data.product) {
          setProductFormError(data.error || 'บันทึกสินค้าไม่สำเร็จ');
          return;
        }
        const saved = data.product;
        if (isCreate) {
          setProducts((prev) => [saved, ...prev]);
        } else {
          setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
        }
        setProductModalOpen(false);
        onStorefrontUpdated();
        showToast(isCreate ? 'เพิ่มสินค้าใหม่เรียบร้อยแล้ว' : 'อัปเดตสินค้าเรียบร้อย');
      } else {
        await saveProductToFirestore(prodObj, isCreate);
        if (isCreate) {
          setProducts((prev) => [prodObj, ...prev]);
        } else {
          setProducts((prev) => prev.map((p) => (p.id === prodObj.id ? prodObj : p)));
        }
        setProductModalOpen(false);
        onStorefrontUpdated();
        showToast(isCreate ? 'เพิ่มสินค้าใหม่ใน Google Cloud แล้ว' : 'อัปเดตสินค้าเรียบร้อย');
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductField = async (
    prod: ShirtProduct,
    field: 'active' | 'featured'
  ) => {
    const next: ShirtProduct = { ...prod, [field]: !prod[field] };
    if (authMode === 'local' && localToken) {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(prod.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify(next),
      });
      if (!res.ok) {
        showToast('อัปเดตสถานะสินค้าไม่สำเร็จ');
        return;
      }
    } else {
      await saveProductToFirestore(next, false);
    }
    setProducts((prev) => prev.map((p) => (p.id === prod.id ? next : p)));
    onStorefrontUpdated();
    showToast('อัปเดตสถานะสินค้าแล้ว');
  };

  const handleDeleteProduct = async (id: string) => {
    if (authMode === 'local' && localToken) {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localToken}` },
      });
      if (!res.ok) {
        showToast('ลบสินค้าไม่สำเร็จ');
        return;
      }
    } else {
      await deleteProductFromFirestore(id);
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
    onStorefrontUpdated();
    showToast('ลบสินค้าออกจากระบบแล้ว');
  };

  // --- Order Handlers ---
  const handleUpdateOrder = async (order: Order, nextStatus?: OrderStatus) => {
    setSavingOrderId(order.id);
    try {
      const updatedOrder: Order = {
        ...order,
        status: nextStatus ?? order.status,
        trackingNumber: trackingDrafts[order.id] ?? order.trackingNumber ?? '',
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'local' && localToken) {
        const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localToken}`,
          },
          body: JSON.stringify({
            status: updatedOrder.status,
            trackingNumber: updatedOrder.trackingNumber,
          }),
        });
        if (!res.ok) {
          showToast('อัปเดตออเดอร์ไม่สำเร็จ');
          return;
        }
      } else {
        await saveOrderToFirestore(updatedOrder, false);
      }
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updatedOrder : o)));
      showToast(`อัปเดตออเดอร์ ${order.orderCode} แล้ว`);
    } finally {
      setSavingOrderId(null);
    }
  };

  // --- Customer CRM Handlers ---
  const openAddCustomerModal = (prefill?: Partial<CustomerRecord>) => {
    setEditingCustomer(null);
    setCustName(prefill?.name ?? '');
    setCustPhone(prefill?.phone ?? '');
    setCustEmail(prefill?.email ?? '');
    setCustAddress(prefill?.address ?? '');
    setCustTier(prefill?.tier ?? 'ทั่วไป');
    setCustOrdersCount(String(prefill?.totalOrders ?? 1));
    setCustTotalSpent(String(prefill?.totalSpent ?? 0));
    setCustNote(prefill?.note ?? '');
    setCustomerModalOpen(true);
  };

  const openEditCustomerModal = (cust: CustomerRecord) => {
    setEditingCustomer(cust);
    setCustName(cust.name);
    setCustPhone(cust.phone);
    setCustEmail(cust.email ?? '');
    setCustAddress(cust.address ?? '');
    setCustTier(cust.tier);
    setCustOrdersCount(String(cust.totalOrders));
    setCustTotalSpent(String(cust.totalSpent));
    setCustNote(cust.note ?? '');
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const isCreate = !editingCustomer;
    const rec: CustomerRecord = {
      id: editingCustomer?.id ?? `cust-${Date.now()}`,
      name: custName.trim(),
      phone: custPhone.trim(),
      email: custEmail.trim() || undefined,
      address: custAddress.trim() || undefined,
      tier: custTier,
      totalOrders: Math.max(0, Math.floor(Number(custOrdersCount) || 0)),
      totalSpent: Math.max(0, Math.round(Number(custTotalSpent) || 0)),
      note: custNote.trim() || undefined,
      createdAt: editingCustomer?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (authMode === 'google') {
      await saveCustomerToFirestore(rec, isCreate);
    }
    if (isCreate) {
      setCustomers((prev) => [rec, ...prev]);
    } else {
      setCustomers((prev) => prev.map((c) => (c.id === rec.id ? rec : c)));
    }
    setCustomerModalOpen(false);
    showToast('บันทึกข้อมูลลูกค้าเรียบร้อย');
  };

  const handleDeleteCustomer = async (id: string) => {
    if (authMode === 'google') {
      await deleteCustomerFromFirestore(id);
    }
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    showToast('ลบข้อมูลลูกค้าแล้ว');
  };

  // --- Expense Handlers ---
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Math.round(Number(expAmount));
    if (!expTitle.trim() || !Number.isFinite(amountNum) || amountNum < 0) return;
    setSavingExpense(true);
    try {
      const rec: ExpenseRecord = {
        id: `exp-${Date.now()}`,
        title: expTitle.trim(),
        category: expCategory,
        amount: amountNum,
        note: expNote.trim() || undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'google') {
        await saveExpenseToFirestore(rec, true);
      }
      setExpenses((prev) => [rec, ...prev]);
      setExpTitle('');
      setExpAmount('');
      setExpNote('');
      showToast(
        authMode === 'google'
          ? 'บันทึกรายจ่ายเข้า Google Firestore แล้ว'
          : 'บันทึกรายจ่ายเรียบร้อย (โหมดเซิร์ฟเวอร์ร้าน)'
      );
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (authMode === 'google') {
      await deleteExpenseFromFirestore(id);
    }
    setExpenses((prev) => prev.filter((x) => x.id !== id));
    showToast('ลบรายการค่าใช้จ่ายแล้ว');
  };

  // --- Promo Handlers ---
  const handleAddPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCodeInput.trim().toUpperCase();
    const val = Math.round(Number(promoValueInput));
    if (!code || !promoTitleInput.trim() || !Number.isFinite(val) || val < 1) return;
    setSavingPromo(true);
    try {
      const promo: PromoCode = {
        id: `promo-${code.toLowerCase().replace(/[^a-z0-9_-]/g, '')}-${Date.now().toString().slice(-4)}`,
        code,
        title: promoTitleInput.trim(),
        discountType: promoTypeInput,
        discountValue: val,
        minSpend: Math.max(0, Math.round(Number(promoMinInput) || 0)),
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'google') {
        await savePromoToFirestore(promo, true);
      }
      setPromotions((prev) => [promo, ...prev]);
      setPromoCodeInput('');
      setPromoTitleInput('');
      onStorefrontUpdated();
      showToast(`สร้างโค้ดส่วนลด ${promo.code} แล้ว`);
    } finally {
      setSavingPromo(false);
    }
  };

  const handleTogglePromo = async (promo: PromoCode) => {
    const next: PromoCode = { ...promo, active: !promo.active };
    if (authMode === 'google') {
      await savePromoToFirestore(next, false);
    }
    setPromotions((prev) => prev.map((p) => (p.id === promo.id ? next : p)));
    onStorefrontUpdated();
    showToast(`อัปเดตสถานะโค้ด ${promo.code} แล้ว`);
  };

  const handleDeletePromo = async (id: string) => {
    if (authMode === 'google') {
      await deletePromoFromFirestore(id);
    }
    setPromotions((prev) => prev.filter((p) => p.id !== id));
    onStorefrontUpdated();
    showToast('ลบโค้ดส่วนลดแล้ว');
  };

  // --- Co-Admin Handlers ---
  const handleAddAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !newAdminUid.trim() || !newAdminEmail.trim()) return;
    const rec: AdminUserRecord = {
      uid: newAdminUid.trim(),
      email: newAdminEmail.trim(),
      displayName: newAdminName.trim() || newAdminEmail.trim(),
      role: newAdminRole,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (authMode === 'google') {
      await saveAdminUserToFirestore(rec, true);
    }
    setAdmins((prev) => {
      const filtered = prev.filter((a) => a.uid !== rec.uid);
      return [rec, ...filtered];
    });
    setNewAdminUid('');
    setNewAdminEmail('');
    setNewAdminName('');
    showToast('เพิ่มสิทธิ์บัญชี Google ผู้ช่วยร้านแล้ว');
  };

  const handleRemoveAdminUser = async (uid: string) => {
    if (!isOwner || uid === googleUser?.uid) return;
    if (authMode === 'google') {
      await deleteAdminUserFromFirestore(uid);
    }
    setAdmins((prev) => prev.filter((a) => a.uid !== uid));
    showToast('ถอนสิทธิ์ผู้ช่วยร้านแล้ว');
  };

  // --- Settings Handler ---
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      if (authMode === 'local' && localToken) {
        const res = await fetch('/api/admin/settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localToken}`,
          },
          body: JSON.stringify(settings),
        });
        if (!res.ok) {
          showToast('บันทึกการตั้งค่าไม่สำเร็จ');
          return;
        }
        onStorefrontUpdated();
        showToast('บันทึกการตั้งค่าร้านค้าเรียบร้อยแล้ว');
      } else {
        await saveSettingsToFirestore(settings);
        onStorefrontUpdated();
        showToast('บันทึกการตั้งค่าร้านค้าขึ้น Google Cloud แล้ว');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  // --- Analytics Calculations ---
  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
  const productCostMap = new Map(
    products.map((p) => [p.id, p.costPrice ?? Math.round(p.price * 0.45)])
  );
  const totalCogs = validOrders.reduce((sum, ord) => {
    return (
      sum +
      ord.items.reduce((itemSum, item) => {
        const unitCost = productCostMap.get(item.productId) ?? Math.round(item.unitPrice * 0.45);
        return itemSum + unitCost * item.quantity;
      }, 0)
    );
  }, 0);
  const totalOperatingExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = totalRevenue - totalCogs - totalOperatingExpenses;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const lowStockList = products.flatMap((p) =>
    SHIRT_SIZES.filter((s) => (p.stockBySize[s] ?? 0) <= 5).map((s) => ({
      product: p,
      size: s,
      qty: p.stockBySize[s] ?? 0,
    }))
  );

  // Merge orders into CRM view for unregistered buyers
  const mergedCustomers: CustomerRecord[] = [...customers];
  const knownPhones = new Set(customers.map((c) => c.phone.replace(/[^0-9]/g, '')));
  const derivedMap = new Map<string, CustomerRecord>();
  for (const ord of validOrders) {
    const phoneKey = ord.customerPhone.replace(/[^0-9]/g, '') || ord.customerName;
    if (knownPhones.has(phoneKey)) continue;
    const existing = derivedMap.get(phoneKey);
    if (existing) {
      existing.totalOrders += 1;
      existing.totalSpent += ord.total;
      if (existing.totalSpent >= 1500) existing.tier = 'VIP';
      else if (existing.totalOrders >= 2 || existing.totalSpent >= 900)
        existing.tier = 'ลูกค้าประจำ';
    } else {
      derivedMap.set(phoneKey, {
        id: `derived-${phoneKey}`,
        name: ord.customerName,
        phone: ord.customerPhone,
        address: ord.customerAddress,
        tier: ord.total >= 1500 ? 'VIP' : ord.total >= 900 ? 'ลูกค้าประจำ' : 'ทั่วไป',
        totalOrders: 1,
        totalSpent: ord.total,
        note: ord.customerNote,
        createdAt: ord.createdAt,
        updatedAt: ord.updatedAt,
      });
    }
  }
  const allCustomersDisplay = [...mergedCustomers, ...Array.from(derivedMap.values())].filter(
    (c) => {
      const q = customerSearch.trim().toLowerCase();
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
    }
  );

  const filteredProducts = products.filter((p) => {
    const catMatch = productCatFilter === 'ทั้งหมด' || p.category === productCatFilter;
    const q = productSearch.trim().toLowerCase();
    const qMatch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.fabric.toLowerCase().includes(q);
    return catMatch && qMatch;
  });

  const filteredOrders = orders.filter((o) => {
    const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.orderCode.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerPhone.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const storePublicUrl =
    typeof window !== 'undefined' ? window.location.origin : settings.publicUrl;

  const handleCopyUrl = async () => {
    if (!storePublicUrl) return;
    try {
      await navigator.clipboard.writeText(storePublicUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  // --- AUTH GATE SCREEN ---
  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F4F6FB] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600 text-sm">
          <RotateCw className="w-6 h-6 animate-spin text-indigo-600" />
          <span>กำลังตรวจสอบการเชื่อมต่อบัญชี Google...</span>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#FFF7ED] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200/90 rounded-3xl shadow-lg p-7 sm:p-9 space-y-6">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
              <Cloud className="w-3.5 h-3.5" />
              เชื่อมต่อ Google Cloud &amp; Firestore
            </span>
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับหน้าร้าน</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              ระบบหลังบ้าน <span className="text-orange-600">CROWNLINE</span>
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              จัดการสินค้า สต็อกไซส์ ออเดอร์ ลูกค้า รายรับ-รายจ่าย และโค้ดส่วนลดแบบเรียลไทม์
              โดยเชื่อมต่อความปลอดภัยผ่านบัญชี Google ของคุณ
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {authError}
            </div>
          )}

          {googleUser && !isAuthorizedAdmin ? (
            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                {googleUser.photoURL && (
                  <img
                    src={googleUser.photoURL}
                    alt={googleUser.displayName ?? 'Google User'}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full border border-amber-300"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {googleUser.displayName}
                  </p>
                  <p className="text-xs text-slate-600 truncate">{googleUser.email}</p>
                </div>
              </div>

              <div className="text-xs text-amber-900 space-y-1.5 leading-relaxed">
                <p className="font-semibold">
                  บัญชี Google นี้ยังไม่ได้รับสิทธิ์เข้าถึงระบบหลังบ้าน
                </p>
                <p>
                  กรุณาเข้าสู่ระบบด้วยบัญชีเจ้าของร้าน ({OWNER_EMAIL}) หรือส่งรหัส UID ด้านล่างให้เจ้าของร้านเพิ่มสิทธิ์ในแท็บทีมแอดมิน
                </p>
              </div>

              <div className="flex items-center gap-2 bg-white border border-amber-200 rounded-xl px-3 py-2">
                <span className="text-[11px] font-mono-num text-slate-700 truncate flex-1">
                  UID: {googleUser.uid}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(googleUser.uid);
                    setCopiedUid(true);
                    setTimeout(() => setCopiedUid(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-md cursor-pointer"
                >
                  {copiedUid ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUid ? 'คัดลอกแล้ว' : 'คัดลอก UID'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authLoading}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                >
                  <span>สลับบัญชี Google อื่น</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
                >
                  ออกจากระบบ
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-indigo-900 font-medium">
                  กราฟยอดขาย &amp; กำไรสุทธิ
                </div>
                <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-100 text-orange-900 font-medium">
                  จัดการสต็อก 8 ทรง 6 ไซส์
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-emerald-900 font-medium">
                  ทะเบียนลูกค้า CRM &amp; ใบเสร็จ
                </div>
                <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-100 text-violet-900 font-medium">
                  โค้ดส่วนลด &amp; บันทึกรายจ่าย
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authLoading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3.5 bg-white hover:bg-slate-50 border border-slate-300 shadow-sm rounded-xl text-sm font-bold text-slate-800 transition-all cursor-pointer disabled:opacity-60"
              >
                <GoogleLogoIcon />
                <span>
                  {authLoading
                    ? 'กำลังเชื่อมต่อบัญชี Google...'
                    : 'เข้าสู่ระบบด้วย Google (Sign in with Google)'}
                </span>
              </button>

              <p className="text-[11px] text-center text-slate-500">
                ปลอดภัยด้วย Firebase Google Authentication · ข้อมูลจัดเก็บบน Google Cloud Firestore
              </p>
            </div>
          )}

          {/* Direct Local Store Passcode Login / First-time Setup */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <KeyRound className="w-4 h-4 text-orange-600" />
              <span>
                {localClaimed || localConfiguredEnv
                  ? 'เข้าสู่ระบบหลังบ้านด้วยรหัสผ่าน (เข้าได้ทันทีแม้ไม่มีป๊อปอัป Google)'
                  : 'ตั้งรหัสผ่านผู้ดูแลระบบครั้งแรก (เข้าหลังบ้านได้ทันทีโดยไม่ต้องใช้ Google)'}
              </span>
            </div>

            {localAuthError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {localAuthError}
              </div>
            )}

            <form onSubmit={(e) => void handleLocalAuthSubmit(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={localPasscode}
                onChange={(e) => setLocalPasscode(e.target.value)}
                placeholder={
                  localClaimed || localConfiguredEnv
                    ? 'กรอกรหัสผ่านผู้ดูแลระบบ'
                    : 'ตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร'
                }
                className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 bg-slate-50/60"
              />
              <button
                type="submit"
                disabled={localAuthLoading}
                className="px-5 py-2.5 text-sm font-bold text-white bg-[#111215] hover:bg-orange-600 disabled:bg-slate-400 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {localAuthLoading
                  ? 'กำลังตรวจสอบ...'
                  : localClaimed || localConfiguredEnv
                    ? 'เข้าสู่ระบบ'
                    : 'ตั้งรหัส & เข้าหลังบ้าน'}
              </button>
            </form>
            <p className="text-[11px] text-slate-500">
              โหมดนี้จัดการสินค้า (ครบ 14 แบบ) สต็อก ออเดอร์ และตั้งค่าร้านค้าได้ทันที และซิงค์เข้าไฟล์ ZIP/GitHub Pages อัตโนมัติ
            </p>
          </div>
        </div>
      </div>
    );
  }

  // --- SIDEBAR ITEMS ---
  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    iconBg: string;
  }[] = [
    {
      id: 'overview',
      label: 'ภาพรวม & กราฟ',
      icon: LayoutDashboard,
      iconBg: 'bg-indigo-100 text-indigo-700',
    },
    {
      id: 'bar_menu',
      label: 'เมนูร้านเหล้า',
      icon: Wine,
      badge: barMenu.length,
      iconBg: 'bg-amber-100 text-amber-700',
    },
    {
      id: 'reservations',
      label: 'จองโต๊ะ & ผังโต๊ะ',
      icon: CalendarCheck,
      badge: reservations.filter((r) => r.status === 'pending').length || undefined,
      iconBg: 'bg-emerald-100 text-emerald-700',
    },
    {
      id: 'products',
      label: 'เสื้อ & Polo RL',
      icon: Shirt,
      badge: products.length,
      iconBg: 'bg-orange-100 text-orange-700',
    },
    {
      id: 'orders',
      label: 'คำสั่งซื้อ',
      icon: ShoppingCart,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      iconBg: 'bg-sky-100 text-sky-700',
    },
    {
      id: 'customers',
      label: 'ลูกค้า CRM',
      icon: Users,
      badge: allCustomersDisplay.length,
      iconBg: 'bg-teal-100 text-teal-700',
    },
    {
      id: 'finance',
      label: 'รายรับ-รายจ่าย',
      icon: Wallet,
      iconBg: 'bg-rose-100 text-rose-700',
    },
    {
      id: 'promotions',
      label: 'โค้ดส่วนลด',
      icon: TicketPercent,
      badge: promotions.filter((p) => p.active).length,
      iconBg: 'bg-violet-100 text-violet-700',
    },
    {
      id: 'team_settings',
      label: 'Google & ส่งออกเว็บ',
      icon: Settings,
      iconBg: 'bg-slate-200 text-slate-700',
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F4F6FB] text-slate-900">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Gradient Command Header */}
      <div className="bg-white border-b border-slate-200/80">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-orange-500 text-white flex items-center justify-center font-extrabold text-sm shadow-xs">
              CL
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                  CROWNLINE Cloud Console
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                  <Cloud className="w-3 h-3" />
                  {authMode === 'google' ? 'Google Connected' : 'Local Admin Active'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {authMode === 'google'
                  ? 'ระบบบริหารจัดการร้านเสื้อผ้าครบวงจร · เชื่อมต่อ Google Firestore'
                  : 'ระบบบริหารจัดการร้านเสื้อผ้า · บันทึกตรงเข้าเซิร์ฟเวอร์ร้าน (data/store.json)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
              {authMode === 'google' && googleUser?.photoURL && (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName ?? 'Admin'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full"
                />
              )}
              <div className="text-left hidden sm:block">
                <p className="text-xs font-bold text-slate-900 leading-tight">
                  {authMode === 'google'
                    ? googleUser?.displayName || 'ผู้ดูแลระบบ'
                    : 'ผู้ดูแลระบบ CROWNLINE'}
                </p>
                <p className="text-[10px] text-slate-500 leading-tight">
                  {authMode === 'google'
                    ? `${googleUser?.email ?? ''} · ${adminRole === 'owner' ? 'เจ้าของร้าน' : 'แอดมิน'}`
                    : 'โหมดรหัสผ่าน · เจ้าของร้าน'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (authMode === 'local' && localToken) {
                  void loadLocalAdminData(localToken);
                } else if (googleUser) {
                  void refreshCloudData(googleUser, isOwner);
                  void loadLoungeAdminData();
                }
              }}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>

            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>ดูหน้าร้าน</span>
            </button>

            <button
              type="button"
              onClick={() => void handleAdminSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออก</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Navigation Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2">
          <nav className="bg-white border border-slate-200/80 rounded-2xl p-2 shadow-xs flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`p-1.5 rounded-lg ${
                        active ? 'bg-white/20 text-white' : item.iconBg
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`font-mono-num px-1.5 py-0.5 rounded-md text-[10px] ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick Cloud Summary Card */}
          <div className="hidden lg:block mt-4 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider">
                ยอดขายสุทธิ
              </span>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-extrabold font-mono-num">
              ฿{totalRevenue.toLocaleString()}
            </p>
            <div className="pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-300">
              <div className="flex justify-between">
                <span>กำไรสุทธิ</span>
                <span className="font-mono-num font-bold text-emerald-400">
                  ฿{netProfit.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>รอจัดส่ง</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {pendingOrdersCount} ออเดอร์
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Tab Content */}
        <div className="lg:col-span-9 xl:col-span-10 space-y-6">
          {/* 1. OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 4 Colorful KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                  <div className="h-1.5 bg-gradient-to-r from-indigo-600 to-blue-500" />
                  <div className="p-5 flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">ยอดขายรวม (ไม่รวมยกเลิก)</p>
                      <p className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1.5">
                        ฿{totalRevenue.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-indigo-600 font-medium mt-1 font-mono-num">
                        จาก {validOrders.length} ออเดอร์
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                  <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500" />
                  <div className="p-5 flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">กำไรสุทธิประเมิน</p>
                      <p
                        className={`text-2xl font-extrabold font-mono-num mt-1.5 ${
                          netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        ฿{netProfit.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 font-mono-num">
                        หักต้นทุน ฿{(totalCogs + totalOperatingExpenses).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                      <Wallet className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                  <div className="h-1.5 bg-gradient-to-r from-orange-500 to-amber-500" />
                  <div className="p-5 flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">ออเดอร์รอดำเนินการ</p>
                      <p className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1.5">
                        {pendingOrdersCount}
                      </p>
                      <p className="text-[11px] text-orange-600 font-medium mt-1 font-mono-num">
                        ทั้งหมด {orders.length} ออเดอร์
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-orange-50 text-orange-600">
                      <ShoppingCart className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                  <div className="h-1.5 bg-gradient-to-r from-rose-500 to-pink-500" />
                  <div className="p-5 flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">แจ้งเตือนสต็อกใกล้หมด</p>
                      <p className="text-2xl font-extrabold text-rose-600 font-mono-num mt-1.5">
                        {lowStockList.length}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        ไซส์ที่เหลือ ≤ 5 ตัว
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Lounge, Reservations & Polo Ralph Lauren Snapshot Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('bar_menu')}
                  className="text-left bg-white border border-slate-200/80 hover:border-amber-400 rounded-2xl p-4 shadow-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500">เมนูร้านเหล้า &amp; กับแกล้ม</p>
                    <p className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1">
                      {barMenu.length}
                    </p>
                    <p className="text-[11px] text-amber-600 font-medium mt-0.5 font-mono-num">
                      เปิดขาย {barMenu.filter((b) => b.available).length} รายการ
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                    <Wine className="w-5 h-5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reservations')}
                  className="text-left bg-white border border-slate-200/80 hover:border-emerald-400 rounded-2xl p-4 shadow-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500">คิวจองโต๊ะร้านเหล้า</p>
                    <p className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1">
                      {reservations.length}
                    </p>
                    <p className="text-[11px] text-emerald-600 font-medium mt-0.5 font-mono-num">
                      รอยืนยัน {reservations.filter((r) => r.status === 'pending').length} คิว
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reservations')}
                  className="text-left bg-white border border-slate-200/80 hover:border-sky-400 rounded-2xl p-4 shadow-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500">โต๊ะว่างพร้อมรับลูกค้า</p>
                    <p className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1">
                      {tables.filter((t) => t.status === 'available').length}/{tables.length}
                    </p>
                    <p className="text-[11px] text-sky-600 font-medium mt-0.5 font-mono-num">
                      มีลูกค้า {tables.filter((t) => t.status === 'occupied').length} โต๊ะ
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
                    <Users className="w-5 h-5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('products')}
                  className="text-left bg-white border border-slate-200/80 hover:border-indigo-400 rounded-2xl p-4 shadow-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Polo Ralph Lauren &amp; เสื้อ</p>
                    <p className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1">
                      {products.length}
                    </p>
                    <p className="text-[11px] text-indigo-600 font-medium mt-0.5 font-mono-num">
                      Polo RL{' '}
                      {
                        products.filter(
                          (p) =>
                            p.brand === 'Polo Ralph Lauren' || p.id.startsWith('prod-prl-')
                        ).length
                      }{' '}
                      แบบ
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                    <Shirt className="w-5 h-5" />
                  </div>
                </button>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-7">
                  <RevenueTrendChart orders={orders} expenses={expenses} />
                </div>
                <div className="xl:col-span-5">
                  <CategoryBreakdownCard products={products} orders={orders} />
                </div>
              </div>

              {/* Order Status Distribution */}
              <OrderStatusDistribution orders={orders} />

              {/* Bottom Grid: Low Stock Alerts + Recent Orders */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      สต็อกใกล้หมด (≤ 5 ตัว)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      เติมสต็อก
                    </button>
                  </div>

                  {lowStockList.length === 0 ? (
                    <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                      สต็อกสินค้าทุกไซส์อยู่ในเกณฑ์ปกติ
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {lowStockList.slice(0, 8).map((item, idx) => (
                        <div
                          key={`${item.product.id}-${item.size}-${idx}`}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/60 border border-rose-100 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono-num">
                              {item.product.sku} · ไซส์ {item.size}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-mono-num font-bold text-[11px] shrink-0">
                            เหลือ {item.qty}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="xl:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">ออเดอร์ล่าสุด</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      ดูทั้งหมด →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {orders.slice(0, 5).map((ord) => (
                      <div
                        key={ord.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-slate-900">
                              {ord.orderCode}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${ORDER_STATUS_BADGES[ord.status]}`}
                            >
                              {ORDER_STATUS_LABELS[ord.status]}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-0.5">
                            {ord.customerName} · {ord.items.length} รายการ
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono-num font-bold text-slate-900 text-sm">
                            ฿{ord.total.toLocaleString()}
                          </p>
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(ord)}
                            className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
                          >
                            ดูใบเสร็จ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS & INVENTORY TAB */}
          {/* 1.5 BAR & LOUNGE MENU TAB */}
          {activeTab === 'bar_menu' && (
            <div className="bg-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-md">
              <AdminBarMenuPanel
                barMenu={barMenu}
                localToken={localToken}
                onRefresh={() => loadLoungeAdminData()}
                onNotice={(msg) => setToastMsg(msg)}
                onError={(msg) => setToastMsg(msg)}
              />
            </div>
          )}

          {/* 1.6 LOUNGE TABLE & RESERVATIONS TAB */}
          {activeTab === 'reservations' && (
            <div className="bg-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-md">
              <AdminReservationsPanel
                tables={tables}
                reservations={reservations}
                localToken={localToken}
                onRefresh={() => loadLoungeAdminData()}
                onNotice={(msg) => setToastMsg(msg)}
                onError={(msg) => setToastMsg(msg)}
              />
            </div>
          )}

          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    จัดการแบบเสื้อ &amp; สต็อกแยกไซส์
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    คำนวณต้นทุน กำไรต่อตัว และปรับสต็อก S–3XL ได้ทันที
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAddProductModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 rounded-xl shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มแบบเสื้อใหม่</span>
                </button>
              </div>

              {/* Filter Toolbar */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['ทั้งหมด', ...CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProductCatFilter(cat)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        productCatFilter === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="ค้นหารหัส SKU หรือชื่อรุ่น..."
                    className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Products Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredProducts.map((prod) => {
                  const firstCw = prod.colorways[0];
                  const cost = prod.costPrice ?? Math.round(prod.price * 0.45);
                  const margin = prod.price - cost;
                  const marginPct = Math.round((margin / Math.max(1, prod.price)) * 100);
                  const totalStock = Object.values(prod.stockBySize).reduce((s, n) => s + n, 0);

                  return (
                    <div
                      key={prod.id}
                      className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="flex gap-4">
                        <div className="w-24 h-24 rounded-xl bg-slate-100 p-2 shrink-0 flex items-center justify-center">
                          <ShirtPreview
                            silhouette={prod.silhouette}
                            primaryColor={firstCw?.primaryColor ?? '#141518'}
                            secondaryColor={firstCw?.secondaryColor ?? '#F97316'}
                            accentColor={firstCw?.accentColor ?? '#FFFFFF'}
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono-num font-bold text-indigo-600">
                              {prod.sku}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleProductField(prod, 'featured')}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                                  prod.featured
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {prod.featured ? 'แนะนำ' : 'ทั่วไป'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleProductField(prod, 'active')}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                                  prod.active
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {prod.active ? 'เปิดขาย' : 'ซ่อน'}
                              </button>
                            </div>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {prod.name}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">
                            {prod.category} · {prod.fabric}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono-num">
                            <span className="font-extrabold text-slate-900">
                              ขาย ฿{prod.price.toLocaleString()}
                            </span>
                            <span className="text-slate-500">
                              ทุน ฿{cost.toLocaleString()}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                              กำไร +{marginPct}% (฿{margin})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Stock Matrix */}
                      <div className="grid grid-cols-6 gap-1.5">
                        {SHIRT_SIZES.map((sz) => {
                          const qty = prod.stockBySize[sz] ?? 0;
                          return (
                            <div
                              key={sz}
                              className={`text-center py-1.5 rounded-lg border text-[11px] font-mono-num ${
                                qty <= 5
                                  ? 'bg-rose-50 border-rose-200 text-rose-700 font-bold'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="text-[10px] opacity-70">{sz}</div>
                              <div>{qty}</div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                        <span className="font-mono-num text-slate-600">
                          สต็อกรวม <strong>{totalStock}</strong> ตัว
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProductModal(prod)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>แก้ไข</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(prod.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ลบ</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. ORDERS & FULFILLMENT TAB */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    จัดการคำสั่งซื้อ &amp; เลขพัสดุ
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    อัปเดตสถานะการผลิต สกรีน และกรอกเลขติดตามพัสดุให้ลูกค้าเช็กได้ทันที
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ค้นหารหัสออเดอร์ / ชื่อ / เบอร์..."
                    className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['all', 'pending', 'producing', 'shipped', 'completed', 'cancelled'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        orderStatusFilter === st
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st === 'all' ? 'ทั้งหมด' : ORDER_STATUS_LABELS[st]} (
                      {st === 'all'
                        ? orders.length
                        : orders.filter((o) => o.status === st).length}
                      )
                    </button>
                  )
                )}
              </div>

              <div className="space-y-4">
                {filteredOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold font-mono-num text-slate-900">
                            {ord.orderCode}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${ORDER_STATUS_BADGES[ord.status]}`}
                          >
                            {ORDER_STATUS_LABELS[ord.status]}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">
                            {PAYMENT_METHOD_LABELS[ord.paymentMethod]}
                          </span>
                          {ord.promoCode && (
                            <span className="px-2 py-0.5 rounded-lg bg-violet-100 text-violet-700 text-[11px] font-mono-num font-semibold">
                              โค้ด {ord.promoCode} (-฿{ord.discount ?? 0})
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 font-medium">
                          ผู้รับ: {ord.customerName} · โทร{' '}
                          <span className="font-mono-num">{ord.customerPhone}</span>
                        </p>
                        <p className="text-xs text-slate-500">ที่อยู่: {ord.customerAddress}</p>
                        {ord.customerNote && (
                          <p className="text-xs text-orange-700">หมายเหตุ: {ord.customerNote}</p>
                        )}
                      </div>

                      <div className="text-right space-y-1">
                        <p className="text-xl font-extrabold font-mono-num text-slate-900">
                          ฿{ord.total.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono-num">
                          {new Date(ord.createdAt).toLocaleString('th-TH')}
                        </p>
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(ord)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>ใบเสร็จ / ปะหน้า</span>
                        </button>
                      </div>
                    </div>

                    {/* Items */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {ord.items.map((item, idx) => (
                        <div
                          key={`${ord.id}-${idx}`}
                          className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                        >
                          <div className="w-12 h-12 rounded-lg bg-white p-1 shrink-0 border border-slate-200">
                            <ShirtPreview
                              silhouette={item.silhouette}
                              primaryColor={item.primaryColor}
                              secondaryColor={item.secondaryColor}
                              accentColor={item.accentColor}
                              side={item.customPrint?.enabled ? 'back' : 'front'}
                              customName={item.customPrint?.name}
                              customNumber={item.customPrint?.number}
                            />
                          </div>
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="font-bold text-slate-900 truncate">{item.productName}</p>
                            <p className="text-slate-500">
                              {item.colorwayName} · ไซส์ {item.size} × {item.quantity}
                            </p>
                            {item.customPrint?.enabled && (
                              <p className="text-[11px] text-orange-600 font-medium">
                                สกรีน:{' '}
                                {[
                                  item.customPrint.name,
                                  item.customPrint.number,
                                  item.customPrint.subtitle,
                                ]
                                  .filter(Boolean)
                                  .join(' / ')}
                              </p>
                            )}
                          </div>
                          <span className="font-mono-num font-bold text-xs text-slate-900">
                            ฿{(item.unitPrice * item.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Status & Tracking Controls */}
                    <div className="flex flex-col sm:flex-row gap-3 pt-2 items-stretch sm:items-center justify-between">
                      <div className="flex flex-wrap gap-1.5">
                        {(['pending', 'producing', 'shipped', 'completed', 'cancelled'] as OrderStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={savingOrderId === ord.id}
                              onClick={() => void handleUpdateOrder(ord, st)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                ord.status === st
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {ORDER_STATUS_LABELS[st]}
                            </button>
                          )
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={trackingDrafts[ord.id] ?? ''}
                          onChange={(e) =>
                            setTrackingDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="กรอกเลขพัสดุ (เช่น TH0145...)"
                          className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono-num focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          disabled={savingOrderId === ord.id}
                          onClick={() => void handleUpdateOrder(ord)}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          บันทึกเลขพัสดุ
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. CUSTOMERS CRM TAB */}
          {activeTab === 'customers' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    ฐานข้อมูลลูกค้า (CRM)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รวมรายชื่อลูกค้าจากคำสั่งซื้อและสมาชิก VIP พร้อมยอดซื้อสะสม
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="ค้นหาชื่อ หรือเบอร์โทร..."
                      className="pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddCustomerModal()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มลูกค้า</span>
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">ลูกค้า</th>
                        <th className="px-4 py-3 font-semibold">ระดับสมาชิก</th>
                        <th className="px-4 py-3 font-semibold">เบอร์โทร</th>
                        <th className="px-4 py-3 font-semibold text-right">ออเดอร์</th>
                        <th className="px-4 py-3 font-semibold text-right">ยอดซื้อสะสม</th>
                        <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allCustomersDisplay.map((cust) => {
                        const isDerived = cust.id.startsWith('derived-');
                        return (
                          <tr key={cust.id} className="hover:bg-slate-50/60">
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900">{cust.name}</p>
                              {cust.address && (
                                <p className="text-[11px] text-slate-500 truncate max-w-xs">
                                  {cust.address}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${TIER_BADGES[cust.tier]}`}
                              >
                                {cust.tier}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono-num text-slate-700">
                              {cust.phone}
                            </td>
                            <td className="px-4 py-3 text-right font-mono-num font-semibold">
                              {cust.totalOrders}
                            </td>
                            <td className="px-4 py-3 text-right font-mono-num font-bold text-emerald-700">
                              ฿{cust.totalSpent.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isDerived
                                      ? openAddCustomerModal(cust)
                                      : openEditCustomerModal(cust)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 cursor-pointer"
                                >
                                  {isDerived ? 'บันทึกเข้า CRM' : 'แก้ไข'}
                                </button>
                                {!isDerived && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteCustomer(cust.id)}
                                    className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. FINANCE & EXPENSES TAB */}
          {activeTab === 'finance' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
                  <p className="text-xs font-semibold text-slate-500">รายรับจากยอดขาย</p>
                  <p className="text-2xl font-extrabold font-mono-num text-indigo-700 mt-1">
                    ฿{totalRevenue.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
                  <p className="text-xs font-semibold text-slate-500">ต้นทุนเสื้อที่ขาย (COGS)</p>
                  <p className="text-2xl font-extrabold font-mono-num text-amber-600 mt-1">
                    ฿{totalCogs.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
                  <p className="text-xs font-semibold text-slate-500">ค่าใช้จ่ายดำเนินงาน</p>
                  <p className="text-2xl font-extrabold font-mono-num text-rose-600 mt-1">
                    ฿{totalOperatingExpenses.toLocaleString()}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-emerald-600 to-teal-600 text-white rounded-2xl p-5 shadow-sm">
                  <p className="text-xs font-semibold text-emerald-100">กำไรสุทธิคงเหลือ</p>
                  <p className="text-2xl font-extrabold font-mono-num mt-1">
                    ฿{netProfit.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 space-y-5">
                  <form
                    onSubmit={handleAddExpense}
                    className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4"
                  >
                    <h3 className="text-sm font-bold text-slate-900">
                      บันทึกรายจ่ายใหม่
                    </h3>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        รายการค่าใช้จ่าย *
                      </label>
                      <input
                        type="text"
                        required
                        value={expTitle}
                        onChange={(e) => setExpTitle(e.target.value)}
                        placeholder="เช่น ค่าผ้าล็อตใหม่ / ค่าโฆษณาเพจ"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          หมวดหมู่
                        </label>
                        <select
                          value={expCategory}
                          onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                        >
                          {EXPENSE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          จำนวนเงิน (บาท) *
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={expAmount}
                          onChange={(e) => setExpAmount(e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono-num"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        หมายเหตุ
                      </label>
                      <input
                        type="text"
                        value={expNote}
                        onChange={(e) => setExpNote(e.target.value)}
                        placeholder="รายละเอียดเพิ่มเติม..."
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingExpense}
                      className="w-full py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer"
                    >
                      {savingExpense ? 'กำลังบันทึก...' : 'บันทึกรายจ่ายเข้า Google Cloud'}
                    </button>
                  </form>

                  <ExpenseBreakdownBars expenses={expenses} />
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    ประวัติรายจ่ายทั้งหมด ({expenses.length} รายการ)
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {expenses.map((exp) => (
                      <div
                        key={exp.id}
                        className="py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{exp.title}</p>
                          <p className="text-slate-500 mt-0.5">
                            {exp.category}
                            {exp.note ? ` · ${exp.note}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num font-bold text-rose-600 text-sm">
                            -฿{exp.amount.toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteExpense(exp.id)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. PROMOTIONS TAB */}
          {activeTab === 'promotions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={handleAddPromo}
                className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4 h-fit"
              >
                <h2 className="text-base font-bold text-slate-900">สร้างโค้ดส่วนลดใหม่</h2>
                <p className="text-xs text-slate-500">
                  โค้ดที่เปิดใช้งานจะใช้ลดราคาได้ทันทีในตะกร้าสินค้าหน้าร้าน
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    รหัสโค้ด (ภาษาอังกฤษ/ตัวเลข) *
                  </label>
                  <input
                    type="text"
                    required
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                    placeholder="เช่น CROWN20"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono-num uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ชื่อแคมเปญ / รายละเอียด *
                  </label>
                  <input
                    type="text"
                    required
                    value={promoTitleInput}
                    onChange={(e) => setPromoTitleInput(e.target.value)}
                    placeholder="เช่น ลดพิเศษช่วงเปิดเทอม 20%"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      ประเภทส่วนลด
                    </label>
                    <select
                      value={promoTypeInput}
                      onChange={(e) =>
                        setPromoTypeInput(e.target.value as 'percent' | 'fixed')
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="percent">ลดเป็น %</option>
                      <option value="fixed">ลดเป็นบาท (฿)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      มูลค่าส่วนลด
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={promoValueInput}
                      onChange={(e) => setPromoValueInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    ยอดสั่งซื้อขั้นต่ำ (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={promoMinInput}
                    onChange={(e) => setPromoMinInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono-num"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPromo}
                  className="w-full py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 rounded-xl cursor-pointer"
                >
                  {savingPromo ? 'กำลังสร้าง...' : 'เพิ่มโค้ดส่วนลด'}
                </button>
              </form>

              <div className="lg:col-span-8 space-y-3">
                {promotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="px-3 py-1 rounded-lg bg-violet-100 text-violet-800 font-mono-num font-extrabold text-sm">
                          {promo.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            promo.active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {promo.active ? 'เปิดใช้งาน' : 'ปิดชั่วคราว'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{promo.title}</p>
                      <p className="text-xs text-slate-500 font-mono-num">
                        ส่วนลด{' '}
                        {promo.discountType === 'percent'
                          ? `${promo.discountValue}%`
                          : `฿${promo.discountValue.toLocaleString()}`}{' '}
                        · ขั้นต่ำ ฿{promo.minSpend.toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTogglePromo(promo)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                      >
                        {promo.active ? 'พักโค้ด' : 'เปิดใช้'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePromo(promo.id)}
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. GOOGLE TEAM, SETTINGS, LINKS & EXPORT TAB */}
          {activeTab === 'team_settings' && (
            <div className="space-y-6">
              {/* Google Team Management */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-indigo-600" />
                      <span>บัญชี Google &amp; ทีมผู้ดูแลร้าน</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      เจ้าของร้าน ({OWNER_EMAIL}) สามารถเพิ่มบัญชี Google ของทีมงานเพื่อช่วยดูแลออเดอร์และสต็อกได้
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleManualSeedSync()}
                    disabled={syncingSeed}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl cursor-pointer"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>
                      {syncingSeed ? 'กำลังซิงค์...' : 'ซิงค์ข้อมูลหน้าร้านเริ่มต้นเข้า Google'}
                    </span>
                  </button>
                </div>

                {isOwner && (
                  <form
                    onSubmit={handleAddAdminUser}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5"
                  >
                    <input
                      type="text"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="Google UID ของทีมงาน"
                      className="sm:col-span-4 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-mono-num"
                    />
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="อีเมล Google"
                      className="sm:col-span-3 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="ชื่อเรียก"
                      className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as 'staff' | 'owner')}
                      className="sm:col-span-1 px-2 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="staff">Staff</option>
                      <option value="owner">Owner</option>
                    </select>
                    <button
                      type="submit"
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>เพิ่มสิทธิ์</span>
                    </button>
                  </form>
                )}

                <div className="divide-y divide-slate-100">
                  {admins.map((adm) => (
                    <div
                      key={adm.uid}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {adm.displayName}{' '}
                          <span className="ml-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">
                            {adm.role}
                          </span>
                        </p>
                        <p className="text-slate-500 font-mono-num">
                          {adm.email} · UID: {adm.uid}
                        </p>
                      </div>
                      {isOwner && adm.uid !== googleUser?.uid && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveAdminUser(adm.uid)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold cursor-pointer"
                        >
                          ถอนสิทธิ์
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Website Link & Export */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
                <h2 className="text-base font-bold text-slate-900">
                  ลิงก์เว็บไซต์ &amp; ไฟล์สำหรับส่งงาน / อัปโหลด GitHub
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    ลิงก์เว็บไซต์ร้านค้าของคุณ
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      readOnly
                      value={storePublicUrl}
                      className="flex-1 min-w-[240px] px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono-num text-slate-700"
                    />
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-orange-600 text-white rounded-xl cursor-pointer"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrl ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setExportStatusMsg('กำลังสร้างไฟล์ .zip สำหรับ GitHub...');
                      const res = await triggerBlobDownload(
                        '/api/export/github-zip',
                        'CROWNLINE-GitHub-Pages.zip'
                      );
                      setExportStatusMsg(
                        res.ok
                          ? 'ดาวน์โหลด CROWNLINE-GitHub-Pages.zip สำเร็จ (แตกไฟล์แล้วอัปโหลดขึ้น GitHub ได้ทันที)'
                          : res.error || 'ดาวน์โหลดไม่สำเร็จ'
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                  >
                    <FileCode2 className="w-4 h-4" />
                    <span>ดาวน์โหลด .zip สำหรับใส่ GitHub</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setExportStatusMsg('กำลังเตรียมไฟล์ index.html...');
                      const res = await triggerBlobDownload('/api/export/github-index', 'index.html');
                      setExportStatusMsg(
                        res.ok
                          ? 'ดาวน์โหลด index.html สำเร็จ (ไม่เป็น ZIP เปิดดูหรืออัปโหลด GitHub ได้ทันที)'
                          : res.error || 'ดาวน์โหลดไม่สำเร็จ'
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>ดาวน์โหลด index.html (ไฟล์เดียว)</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setExportStatusMsg('กำลังโหลดรูปโปสเตอร์...');
                      const res = await triggerBlobDownload(
                        '/assets/aistudio/image_140aeed0.png',
                        'CROWNLINE-Poster.png'
                      );
                      setExportStatusMsg(
                        res.ok
                          ? 'ดาวน์โหลดรูปโปสเตอร์ (.png) สำเร็จ'
                          : res.error || 'ดาวน์โหลดไม่สำเร็จ'
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-800 bg-amber-100 hover:bg-amber-200 rounded-xl cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-orange-600" />
                    <span>ดาวน์โหลดรูปโปสเตอร์ (.png)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl cursor-pointer"
                  >
                    <Code2 className="w-4 h-4" />
                    <span>ดู / คัดลอกโค้ดทั้งหมด</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setExportStatusMsg('กำลังสร้างไฟล์ .zip...');
                      const res = await triggerBlobDownload(
                        '/api/export/project-zip',
                        'CROWNLINE-Fullstack-Project.zip'
                      );
                      setExportStatusMsg(
                        res.ok
                          ? 'ดาวน์โหลดไฟล์ .zip สำเร็จ'
                          : res.error || 'ดาวน์โหลดไม่สำเร็จ'
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                  >
                    <FileCode2 className="w-4 h-4" />
                    <span>ดาวน์โหลดซอร์สโค้ด (.zip)</span>
                  </button>
                </div>

                {exportStatusMsg && (
                  <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
                    {exportStatusMsg}
                  </p>
                )}
              </div>

              {/* Storefront Settings Form */}
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900">ตั้งค่าข้อมูลร้านค้าหน้าร้าน</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ชื่อแบรนด์</label>
                    <input
                      type="text"
                      value={settings.brandName}
                      onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">สโลแกน</label>
                    <input
                      type="text"
                      value={settings.tagline}
                      onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-600 mb-1">แถบประกาศด้านบน</label>
                    <input
                      type="text"
                      value={settings.announcementText}
                      onChange={(e) =>
                        setSettings({ ...settings, announcementText: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      ยอดสั่งซื้อส่งฟรี (บาท)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={settings.freeShippingThreshold}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          freeShippingThreshold: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ค่าจัดส่งมาตรฐาน (บาท)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.shippingFee}
                      onChange={(e) =>
                        setSettings({ ...settings, shippingFee: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">เบอร์ PromptPay</label>
                    <input
                      type="text"
                      value={settings.promptPayId}
                      onChange={(e) => setSettings({ ...settings, promptPayId: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">LINE Official</label>
                    <input
                      type="text"
                      value={settings.contactLine}
                      onChange={(e) => setSettings({ ...settings, contactLine: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">เบอร์โทรศัพท์ร้าน</label>
                    <input
                      type="text"
                      value={settings.contactPhone}
                      onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                >
                  {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าร้านค้า'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* PRODUCT CREATE / EDIT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'แก้ไขข้อมูลแบบเสื้อ' : 'เพิ่มแบบเสื้อใหม่เข้า Google Cloud'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {productFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {productFormError}
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-4 space-y-3">
                <div className="aspect-square bg-slate-100 rounded-2xl p-4 flex items-center justify-center border border-slate-200">
                  <ShirtPreview
                    silhouette={formSilhouette}
                    primaryColor={formPrimaryColor}
                    secondaryColor={formSecondaryColor}
                    accentColor={formAccentColor}
                    side={formPreviewSide}
                    customName="CROWN"
                    customNumber="24"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFormPreviewSide('front')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      formPreviewSide === 'front'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    ด้านหน้า
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormPreviewSide('back')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      formPreviewSide === 'back'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    ด้านหลัง
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <label className="space-y-1">
                    <span className="text-slate-500 block">สีหลัก</span>
                    <input
                      type="color"
                      value={formPrimaryColor}
                      onChange={(e) => setFormPrimaryColor(e.target.value)}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500 block">สีรอง</span>
                    <input
                      type="color"
                      value={formSecondaryColor}
                      onChange={(e) => setFormSecondaryColor(e.target.value)}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500 block">สีตัด</span>
                    <input
                      type="color"
                      value={formAccentColor}
                      onChange={(e) => setFormAccentColor(e.target.value)}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="md:col-span-8 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ชื่อรุ่น *</label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">รหัส SKU *</label>
                    <input
                      type="text"
                      required
                      value={formSku}
                      onChange={(e) => setFormSku(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">หมวดหมู่</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ProductCategory)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ทรงเสื้อ</label>
                    <select
                      value={formSilhouette}
                      onChange={(e) => setFormSilhouette(e.target.value as ShirtSilhouette)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      {SILHOUETTES.map((s) => (
                        <option key={s} value={s}>
                          {SILHOUETTE_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ราคาขาย (฿) *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ราคาทุน (฿)</label>
                    <input
                      type="number"
                      min={0}
                      value={formCostPrice}
                      onChange={(e) => setFormCostPrice(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ราคาเต็มก่อนลด</label>
                    <input
                      type="number"
                      min={0}
                      value={formComparePrice}
                      onChange={(e) => setFormComparePrice(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ชื่อสี</label>
                    <input
                      type="text"
                      value={formColorName}
                      onChange={(e) => setFormColorName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">เนื้อผ้า</label>
                    <input
                      type="text"
                      value={formFabric}
                      onChange={(e) => setFormFabric(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1.5">
                    จำนวนสต็อกแยกไซส์
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {SHIRT_SIZES.map((sz) => (
                      <label key={sz} className="text-center">
                        <span className="text-[10px] font-bold text-slate-500 block mb-0.5">
                          {sz}
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={formStock[sz]}
                          onChange={(e) =>
                            setFormStock({
                              ...formStock,
                              [sz]: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-center font-mono-num"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">คำโปรย / รุ่นย่อย</label>
                    <input
                      type="text"
                      value={formSubtitle}
                      onChange={(e) => setFormSubtitle(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">ป้าย Tag</label>
                    <input
                      type="text"
                      value={formTag}
                      onChange={(e) => setFormTag(e.target.value)}
                      placeholder="เช่น ขายดี / คอลเลกชันใหม่"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formAllowCustom}
                      onChange={(e) => setFormAllowCustom(e.target.checked)}
                    />
                    <span>รับสกรีนชื่อ/เลข</span>
                  </label>
                  {formAllowCustom && (
                    <label className="inline-flex items-center gap-1.5">
                      <span>ค่าสกรีน ฿</span>
                      <input
                        type="number"
                        min={0}
                        value={formCustomFee}
                        onChange={(e) => setFormCustomFee(e.target.value)}
                        className="w-16 px-2 py-1 border border-slate-200 rounded-lg font-mono-num"
                      />
                    </label>
                  )}
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formFeatured}
                      onChange={(e) => setFormFeatured(e.target.checked)}
                    />
                    <span>แสดงแนะนำ</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formActive}
                      onChange={(e) => setFormActive(e.target.checked)}
                    />
                    <span>เปิดขายหน้าร้าน</span>
                  </label>
                </div>

                <div className="pt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
                  >
                    {savingProduct ? 'กำลังบันทึก...' : 'บันทึกสินค้า'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOMER CRM MODAL */}
      {customerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingCustomer ? 'แก้ไขข้อมูลลูกค้า CRM' : 'เพิ่มข้อมูลลูกค้า CRM'}
              </h3>
              <button
                type="button"
                onClick={() => setCustomerModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">ชื่อลูกค้า *</label>
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">เบอร์โทรศัพท์ *</label>
                  <input
                    type="text"
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">ระดับสมาชิก</label>
                  <select
                    value={custTier}
                    onChange={(e) => setCustTier(e.target.value as CustomerTier)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {CUSTOMER_TIERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">จำนวนออเดอร์</label>
                  <input
                    type="number"
                    min={0}
                    value={custOrdersCount}
                    onChange={(e) => setCustOrdersCount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">ยอดซื้อสะสม (฿)</label>
                  <input
                    type="number"
                    min={0}
                    value={custTotalSpent}
                    onChange={(e) => setCustTotalSpent(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">ที่อยู่</label>
                <textarea
                  rows={2}
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">โน้ตถึงลูกค้า</label>
                <input
                  type="text"
                  value={custNote}
                  onChange={(e) => setCustNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
                >
                  บันทึกข้อมูลลูกค้า
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ORDER RECEIPT MODAL */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ใบสรุปออเดอร์ &amp; ใบปะหน้าพัสดุ
                </h3>
                <p className="text-xs font-mono-num text-indigo-600 font-bold">
                  {receiptOrder.orderCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
              <p className="font-bold text-slate-900">ผู้ส่ง: {settings.brandName} ({settings.contactPhone})</p>
              <p className="font-bold text-slate-900 pt-1">
                ผู้รับ: {receiptOrder.customerName} ({receiptOrder.customerPhone})
              </p>
              <p className="text-slate-600">{receiptOrder.customerAddress}</p>
              {receiptOrder.trackingNumber && (
                <p className="font-mono-num font-bold text-indigo-700 pt-1">
                  Tracking: {receiptOrder.trackingNumber}
                </p>
              )}
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {receiptOrder.items.map((item, idx) => (
                <div key={idx} className="py-2 flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{item.productName}</p>
                    <p className="text-slate-500">
                      {item.colorwayName} · ไซส์ {item.size} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-num font-bold">
                    ฿{(item.unitPrice * item.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 text-xs space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>ค่าจัดส่ง</span>
                <span className="font-mono-num">฿{receiptOrder.shippingFee.toLocaleString()}</span>
              </div>
              {receiptOrder.discount ? (
                <div className="flex justify-between text-emerald-700">
                  <span>ส่วนลด ({receiptOrder.promoCode})</span>
                  <span className="font-mono-num">-฿{receiptOrder.discount.toLocaleString()}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1">
                <span>ยอดรวมสุทธิ</span>
                <span className="font-mono-num">฿{receiptOrder.total.toLocaleString()}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const summary = `${settings.brandName} ออเดอร์ ${receiptOrder.orderCode}\nผู้รับ: ${receiptOrder.customerName} (${receiptOrder.customerPhone})\nที่อยู่: ${receiptOrder.customerAddress}\nยอดสุทธิ: ฿${receiptOrder.total.toLocaleString()}`;
                  await navigator.clipboard.writeText(summary);
                  showToast('คัดลอกใบปะหน้าพัสดุแล้ว');
                }}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
              >
                คัดลอกใบปะหน้า
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                พิมพ์
              </button>
            </div>
          </div>
        </div>
      )}

      <CodeExportModal open={codeModalOpen} onClose={() => setCodeModalOpen(false)} />
    </div>
  );
};
