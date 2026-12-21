import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowRight,
  Search,
  Sparkles,
  ShieldCheck,
  Feather,
  Shirt,
  Copy,
  Check,
  X,
  Download,
  FileCode2,
  Code2,
} from 'lucide-react';
import type {
  BarMenuItem,
  BookedSlotSummary,
  CartItem,
  LoungeTable,
  Order,
  PreOrderItem,
  ProductCategory,
  PromoCode,
  ShirtColorway,
  ShirtProduct,
  ShirtSize,
  StoreSettings,
  TableReservation,
} from './types';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { fetchPublicPromotions } from './services/firestoreStore';
import { GENERATED_MEDIA } from './assets/generatedMedia';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActivePage } from './components/Header';
import { LoungeSection } from './components/LoungeSection';
import { TableBookingSection } from './components/TableBookingSection';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { CustomStudioSection } from './components/CustomStudioSection';
import { CartDrawer } from './components/CartDrawer';
import { OrderTracker } from './components/OrderTracker';
import { AdminDashboard } from './components/AdminDashboard';
import { CrownIcon } from './components/ShirtPreview';
import { CodeExportModal, triggerBlobDownload } from './components/CodeExportModal';

const DEFAULT_SETTINGS: StoreSettings = {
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

type CatalogFilter = 'ทั้งหมด' | 'Polo Ralph Lauren' | 'CROWNLINE' | ProductCategory;

const FILTER_CATEGORIES: CatalogFilter[] = [
  'ทั้งหมด',
  'Polo Ralph Lauren',
  'CROWNLINE',
  'เสื้อโปโล',
  'เสื้อยืดสตรีท',
  'เสื้อกีฬา',
  'เสื้อฮู้ดดี้',
];

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('storefront');
  const [products, setProducts] = useState<ShirtProduct[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [promotions, setPromotions] = useState<PromoCode[]>([]);
  const [barMenu, setBarMenu] = useState<BarMenuItem[]>([]);
  const [tables, setTables] = useState<LoungeTable[]>([]);
  const [bookedSlots, setBookedSlots] = useState<BookedSlotSummary[]>([]);
  const [preOrderItems, setPreOrderItems] = useState<PreOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  // Storefront filters
  const [selectedCategory, setSelectedCategory] = useState<CatalogFilter>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  // Product detail modal
  const [modalProduct, setModalProduct] = useState<ShirtProduct | null>(null);
  const [modalColorway, setModalColorway] = useState<ShirtColorway | undefined>(undefined);

  // Cart & Tracking
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerCode, setTrackerCode] = useState('');
  const [recentOrderCodes, setRecentOrderCodes] = useState<string[]>([]);
  const [copiedFooterLink, setCopiedFooterLink] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [exportMsg, setExportMsg] = useState('');

  const loadLounge = useCallback(async () => {
    try {
      const res = await fetch('/api/lounge');
      if (res.ok) {
        const data = (await res.json()) as {
          barMenu: BarMenuItem[];
          tables: LoungeTable[];
          bookedSlots: BookedSlotSummary[];
        };
        setBarMenu(data.barMenu ?? []);
        setTables(data.tables ?? []);
        setBookedSlots(data.bookedSlots ?? []);
      }
    } catch {
      // Keep current lounge state on transient error
    }
  }, []);

  const loadStorefront = useCallback(async () => {
    try {
      const [res] = await Promise.all([fetch('/api/storefront'), loadLounge()]);
      let fallbackProducts: ShirtProduct[] = [];
      let fallbackSettings = DEFAULT_SETTINGS;
      let fallbackPromos: PromoCode[] = [];
      if (res.ok) {
        const data = (await res.json()) as {
          products: ShirtProduct[];
          settings: StoreSettings;
          promotions?: PromoCode[];
        };
        fallbackProducts = data.products;
        fallbackSettings = data.settings;
        fallbackPromos = data.promotions ?? [];
      }

      try {
        const [fsProductsSnap, fsSettingsSnap, fsPromos] = await Promise.all([
          getDocs(
            query(
              collection(db, 'products'),
              where('active', '==', true),
              limit(100)
            )
          ),
          getDoc(doc(db, 'settings', 'store')),
          fetchPublicPromotions(),
        ]);

        if (!fsProductsSnap.empty) {
          const fsProducts = fsProductsSnap.docs.map((d) => {
            const data = d.data();
            const isPrl =
              d.id.startsWith('prod-prl-') || data.brand === 'Polo Ralph Lauren';
            return {
              id: d.id,
              sku: data.sku ?? '',
              brand: data.brand ?? (isPrl ? 'Polo Ralph Lauren' : 'CROWNLINE'),
              name: data.name ?? '',
              subtitle: data.subtitle ?? '',
              category: data.category ?? 'เสื้อโปโล',
              fabric: data.fabric ?? '',
              price: Number(data.price ?? 0),
              costPrice: data.costPrice !== undefined ? Number(data.costPrice) : undefined,
              compareAtPrice:
                data.compareAtPrice !== undefined ? Number(data.compareAtPrice) : undefined,
              silhouette: data.silhouette ?? 'polo-slash',
              colorways: Array.isArray(data.colorways) ? data.colorways : [],
              stockBySize: data.stockBySize ?? { S: 0, M: 0, L: 0, XL: 0, '2XL': 0, '3XL': 0 },
              allowCustomPrint: Boolean(data.allowCustomPrint),
              customPrintFee: Number(data.customPrintFee ?? 0),
              featured: Boolean(data.featured),
              active: Boolean(data.active),
              tag: data.tag,
              posterImage: data.posterImage,
              mediaKey:
                data.mediaKey ?? (isPrl ? 'polo_rl_collection' : 'crownline_lookbook'),
              description: data.description ?? '',
              createdAt: new Date().toISOString(),
            } as ShirtProduct;
          });
          // Merge any server catalog items not yet synced into Firestore (e.g. Polo Ralph Lauren)
          const existingIds = new Set(fsProducts.map((p) => p.id));
          const extraFromServer = fallbackProducts.filter((p) => !existingIds.has(p.id));
          setProducts([...fsProducts, ...extraFromServer]);
        } else {
          setProducts(fallbackProducts);
        }

        if (fsSettingsSnap.exists()) {
          const sData = fsSettingsSnap.data();
          setSettings({
            brandName: sData.brandName ?? fallbackSettings.brandName,
            tagline: sData.tagline ?? fallbackSettings.tagline,
            announcementText: sData.announcementText ?? fallbackSettings.announcementText,
            freeShippingThreshold: Number(
              sData.freeShippingThreshold ?? fallbackSettings.freeShippingThreshold
            ),
            shippingFee: Number(sData.shippingFee ?? fallbackSettings.shippingFee),
            promptPayId: sData.promptPayId ?? fallbackSettings.promptPayId,
            contactLine: sData.contactLine ?? fallbackSettings.contactLine,
            contactPhone: sData.contactPhone ?? fallbackSettings.contactPhone,
            publicUrl: sData.publicUrl ?? fallbackSettings.publicUrl,
          });
        } else {
          setSettings(fallbackSettings);
        }

        setPromotions(fsPromos.length > 0 ? fsPromos : fallbackPromos);
      } catch {
        setProducts(fallbackProducts);
        setSettings(fallbackSettings);
        setPromotions(fallbackPromos);
      }
    } finally {
      setLoading(false);
    }
  }, [loadLounge]);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddToCart = (payload: {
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
  }) => {
    const customSig = payload.customPrint?.enabled
      ? `${payload.customPrint.name}|${payload.customPrint.number}|${payload.customPrint.subtitle}`
      : 'plain';
    const cartKey = `${payload.product.id}__${payload.colorway.id}__${payload.size}__${customSig}`;

    setCartItems((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      const maxStock = payload.product.stockBySize[payload.size] ?? 99;
      if (existing) {
        return prev.map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: Math.min(maxStock, item.quantity + payload.quantity) }
            : item
        );
      }
      return [
        ...prev,
        {
          cartKey,
          product: payload.product,
          colorway: payload.colorway,
          size: payload.size,
          quantity: payload.quantity,
          customPrint: payload.customPrint,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.cartKey !== cartKey) return item;
          const maxStock = item.product.stockBySize[item.size] ?? 99;
          const nextQty = Math.min(maxStock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCartItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleOrderSuccess = (order: Order) => {
    setCartItems([]);
    setRecentOrderCodes((prev) => [order.orderCode, ...prev]);
    void loadStorefront();
  };

  const handleTrackOrderCode = (code: string) => {
    setTrackerCode(code);
    setActivePage('storefront');
    setTimeout(() => scrollToSection('track-order'), 80);
  };

  const handleAddPreOrder = (item: BarMenuItem) => {
    setPreOrderItems((prev) => {
      const existing = prev.find((p) => p.menuItemId === item.id);
      if (existing) {
        return prev.map((p) =>
          p.menuItemId === item.id ? { ...p, quantity: p.quantity + 1 } : p
        );
      }
      return [
        ...prev,
        { menuItemId: item.id, name: item.name, price: item.price, quantity: 1 },
      ];
    });
  };

  const handleUpdatePreOrderQty = (menuItemId: string, delta: number) => {
    setPreOrderItems((prev) =>
      prev
        .map((p) =>
          p.menuItemId === menuItemId ? { ...p, quantity: p.quantity + delta } : p
        )
        .filter((p) => p.quantity > 0)
    );
  };

  const handleRemovePreOrder = (menuItemId: string) => {
    setPreOrderItems((prev) => prev.filter((p) => p.menuItemId !== menuItemId));
  };

  const handleReservationCreated = (reservation: TableReservation) => {
    setPreOrderItems([]);
    setBookedSlots((prev) => [
      ...prev,
      {
        tableId: reservation.tableId,
        date: reservation.date,
        timeSlot: reservation.timeSlot,
        status: reservation.status,
      },
    ]);
    void loadLounge();
  };

  const filteredProducts = products
    .filter((p) => {
      const isPrl = p.brand === 'Polo Ralph Lauren' || p.id.startsWith('prod-prl-');
      const matchCategory =
        selectedCategory === 'ทั้งหมด'
          ? true
          : selectedCategory === 'Polo Ralph Lauren'
            ? isPrl
            : selectedCategory === 'CROWNLINE'
              ? !isPrl
              : p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.fabric.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return Number(b.featured) - Number(a.featured);
    });

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : settings.publicUrl;

  const handleCopyWebsiteLink = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedFooterLink(true);
      setTimeout(() => setCopiedFooterLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#111215]">
        {/* Slim Dismissible Announcement Bar (<= 40px) */}
        {showAnnouncement && activePage === 'storefront' && settings.announcementText && (
          <div className="bg-[#111215] text-neutral-200 text-xs h-9 px-4 flex items-center justify-center relative border-b border-neutral-800">
            <p className="truncate pr-8 text-center">{settings.announcementText}</p>
            <button
              type="button"
              onClick={() => setShowAnnouncement(false)}
              aria-label="ปิดประกาศ"
              className="absolute right-3 p-1 text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <Header
          activePage={activePage}
          onNavigatePage={setActivePage}
          onScrollToSection={scrollToSection}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
        />

        {activePage === 'admin' ? (
          <AdminDashboard
            onBackToStore={() => setActivePage('storefront')}
            onStorefrontUpdated={() => void loadStorefront()}
            seedProducts={products}
            seedSettings={settings}
          />
        ) : (
        <main className="flex-1">
          {/* 0. New Bar / Lounge Showcase & Interactive Menu */}
          <LoungeSection
            menuItems={barMenu}
            loading={loading}
            preOrderItems={preOrderItems}
            onAddPreOrder={handleAddPreOrder}
            onJumpToBooking={() => scrollToSection('table-booking')}
          />

          {/* 0.5 Interactive Table Reservation & Lookup */}
          <TableBookingSection
            tables={tables}
            bookedSlots={bookedSlots}
            preOrderItems={preOrderItems}
            onUpdatePreOrderQty={handleUpdatePreOrderQty}
            onRemovePreOrder={handleRemovePreOrder}
            onReservationCreated={handleReservationCreated}
          />

          {/* 1. Storefront Apparel Hero Section (with original brand poster) */}
          <section
            id="hero"
            className="text-white border-b border-neutral-800"
            style={{
              background:
                'radial-gradient(ellipse at 78% 20%, rgba(249,115,22,0.18) 0%, rgba(249,115,22,0.04) 38%, rgba(17,18,21,1) 70%), #111215',
            }}
          >
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                {/* Left Editorial Focal Copy */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-8 py-2">
                  <div className="space-y-5">
                    <div className="inline-flex items-center gap-2 text-orange-400 text-xs font-semibold tracking-widest uppercase">
                      <CrownIcon className="w-5 h-4" />
                      <span>Wear Your Style</span>
                    </div>

                    <h1
                      className="font-bold tracking-tight text-white text-balance leading-[1.12]"
                      style={{ fontSize: 'clamp(2.25rem, 4vw, 3.4rem)' }}
                    >
                      มากกว่าเสื้อ คือสไตล์ที่เป็นคุณ
                    </h1>

                    <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-md">
                      CROWNLINE ออกแบบและจัดจำหน่ายเสื้อโปโล เสื้อรุ่น เสื้อกีฬา และสตรีทแวร์คุณภาพสูง
                      เนื้อผ้านุ่ม ใส่สบาย ระบายอากาศดี เหมาะสำหรับนักเรียน นักศึกษา และทุกกิจกรรม
                    </p>
                  </div>

                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => scrollToSection('catalog')}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg shadow-lg shadow-orange-600/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>เลือกชมคอลเลกชัน ({products.length} แบบ)</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => scrollToSection('custom-studio')}
                        className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-neutral-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-orange-400" />
                        <span>ออกแบบเสื้อรุ่น / สกรีนชื่อ</span>
                      </button>
                    </div>

                    <div className="pt-5 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-400">
                      <span>ส่งฟรีเมื่อครบ ฿{settings.freeShippingThreshold.toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>รองรับเก็บเงินปลายทาง &amp; พร้อมเพย์</span>
                      <span aria-hidden="true">·</span>
                      <span>สั่งทำชื่อ-เลขได้ทันที</span>
                    </div>
                  </div>
                </div>

                {/* Right Brand Poster Showcase */}
                <div className="lg:col-span-7 flex flex-col gap-3">
                  <div className="w-full rounded-2xl overflow-hidden border border-white/15 bg-[#0B0C0E] shadow-2xl shadow-black/50 flex items-center justify-center">
                    <img
                      src="/assets/aistudio/image_140aeed0.png"
                      alt="CROWNLINE Wear Your Style เสื้อโปโลคุณภาพพรีเมียม"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover lg:max-h-[470px]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs">
                    <span className="text-neutral-300 font-medium">
                      ไฟล์โปรเจกต์ทั้งหมด (.zip) &amp; ส่งงาน:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setExportMsg('กำลังสร้างไฟล์ .zip สำหรับ GitHub...');
                          const res = await triggerBlobDownload('/api/export/github-zip', 'CROWNLINE-GitHub-Pages.zip');
                          setExportMsg(res.ok ? 'ดาวน์โหลด CROWNLINE-GitHub-Pages.zip สำเร็จ' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5" />
                        <span>ดาวน์โหลด ZIP ใส่ GitHub</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setExportMsg('กำลังเตรียม index.html...');
                          const res = await triggerBlobDownload('/api/export/github-index', 'index.html');
                          setExportMsg(res.ok ? 'ดาวน์โหลด index.html สำเร็จ' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-500 text-white font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>โหลด index.html</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setExportMsg('กำลังโหลดรูปโปสเตอร์...');
                          const res = await triggerBlobDownload('/assets/aistudio/image_140aeed0.png', 'CROWNLINE-Poster.png');
                          setExportMsg(res.ok ? 'ดาวน์โหลดรูปโปสเตอร์สำเร็จ' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white/10 hover:bg-white/15 text-neutral-100 font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-orange-400" />
                        <span>โหลดรูปโปสเตอร์</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodeModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white/10 hover:bg-white/15 text-orange-300 font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>ดูโค้ด</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3-Column Brand Pillars Strip */}
              <div className="mt-10 pt-8 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-orange-400 shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">คุณภาพพรีเมียม</h2>
                    <p className="text-xs text-neutral-400 mt-1">
                      ตัดเย็บประณีต สีพิมพ์คมชัดไม่หลุดลอก ทรงสวยเข้ากับทุกรูปร่าง
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-orange-400 shrink-0">
                    <Feather className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">เนื้อผ้านุ่ม ใส่สบาย</h2>
                    <p className="text-xs text-neutral-400 mt-1">
                      เลือกใช้ผ้า Micro-Sport และ Combed Cotton ระบายอากาศดี ไม่ร้อนอับชื้น
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-orange-400 shrink-0">
                    <Shirt className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">ดีไซน์ทันสมัย หลายรูปแบบ</h2>
                    <p className="text-xs text-neutral-400 mt-1">
                      มีทั้งโปโลลายเฉียง โปโลคลาสสิก โอเวอร์ไซส์สตรีท เสื้อกีฬา และฮู้ดดี้
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Featured Collection Grid */}
          <section id="catalog" className="py-16 sm:py-20">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-orange-600 mb-2">
                    CROWNLINE &amp; Polo Ralph Lauren Boutique
                  </p>
                  <h2 className="text-3xl font-bold text-[#111215] text-balance">
                    รวมแบบเสื้อ CROWNLINE และคอลเลกชัน Polo Ralph Lauren
                  </h2>
                </div>

                {/* Search & Sort */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อรุ่น หรือเนื้อผ้า..."
                      className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
                    }
                    className="px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-orange-500"
                  >
                    <option value="featured">เรียงตาม: แนะนำ</option>
                    <option value="price-asc">ราคา: ต่ำไปสูง</option>
                    <option value="price-desc">ราคา: สูงไปต่ำ</option>
                  </select>
                </div>
              </div>

              {/* Generated Editorial Lookbook Banners for the Existing Apparel Page */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Polo Ralph Lauren')}
                  className="group relative aspect-[16/9] rounded-2xl overflow-hidden border border-neutral-200 bg-[#14213D] text-left cursor-pointer"
                >
                  <img
                    src={GENERATED_MEDIA.polo_rl_collection}
                    alt="Polo Ralph Lauren Classic Pique Collection"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                      Heritage Edit
                    </span>
                    <h3 className="text-lg font-bold text-white mt-0.5">
                      Polo Ralph Lauren Collection
                    </h3>
                    <p className="text-xs text-stone-200 mt-1">
                      เสื้อโปโลปิเก้คลาสสิก เสื้อยืด Old Money และฮู้ดดี้คลับเฮาส์
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedCategory('CROWNLINE')}
                  className="group relative aspect-[16/9] rounded-2xl overflow-hidden border border-neutral-200 bg-[#141518] text-left cursor-pointer"
                >
                  <img
                    src={GENERATED_MEDIA.crownline_lookbook}
                    alt="CROWNLINE Streetwear and Athletic Polo Lookbook"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-orange-300">
                      Signature Streetwear
                    </span>
                    <h3 className="text-lg font-bold text-white mt-0.5">
                      CROWNLINE Apparel Lookbook
                    </h3>
                    <p className="text-xs text-stone-200 mt-1">
                      โปโลลายเฉียงสปอร์ต เสื้อยืดโอเวอร์ไซส์ และฮู้ดดี้ผ้าฟลีซหนานุ่ม
                    </p>
                  </div>
                </button>
              </div>

              {/* Category Filter Segmented Control */}
              <div className="flex items-center gap-1.5 p-1 bg-neutral-200/70 rounded-xl w-fit max-w-full overflow-x-auto mb-8">
                {FILTER_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? cat === 'Polo Ralph Lauren'
                            ? 'bg-[#14213D] text-white shadow-xs'
                            : 'bg-white text-[#111215] shadow-xs'
                          : 'text-neutral-600 hover:text-[#111215]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Product Grid */}
              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-[380px] bg-white border border-neutral-200 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-2xl p-12 text-center space-y-3">
                  <p className="text-base font-semibold text-[#111215]">
                    ไม่พบแบบเสื้อที่ตรงกับคำค้นหา
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ทั้งหมด');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#111215] rounded-lg cursor-pointer"
                  >
                    แสดงสินค้าทั้งหมด
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(prod, cw) => {
                        setModalProduct(prod);
                        setModalColorway(cw);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. Interactive Custom Studio */}
          <CustomStudioSection products={products} onAddToCart={handleAddToCart} />

          {/* 4. Order Tracker */}
          <OrderTracker initialCode={trackerCode} recentCodes={recentOrderCodes} />
        </main>
      )}

      {/* Footer */}
      {activePage === 'storefront' && (
        <footer className="bg-[#111215] text-neutral-300 border-t border-neutral-800 py-12">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <div className="text-xl font-extrabold text-white tracking-tight">
                CROWN<span className="text-orange-500">LINE</span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed max-w-sm">
                {settings.tagline} — แบรนด์เสื้อผ้าที่ออกแบบและจัดจำหน่ายเสื้อโปโล เสื้อรุ่น
                และสตรีทแวร์คุณภาพสูง เพราะทุกการแต่งตัวคือความมั่นใจ
              </p>
              <div className="pt-2 space-y-2.5">
                <div>
                  <p className="text-[11px] text-neutral-500 mb-1.5">ลิงก์เว็บไซต์ร้านค้า</p>
                  <div className="flex items-center gap-2 max-w-md">
                    <span className="flex-1 px-3 py-1.5 text-xs bg-[#181A1F] border border-neutral-800 rounded-md font-mono-num text-neutral-300 truncate">
                      {currentUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyWebsiteLink}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-orange-600 hover:bg-orange-500 text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedFooterLink ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอกลิงก์</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] text-neutral-500 mb-1.5">ไฟล์เว็บสำหรับส่งงาน / อัปโหลดลง GitHub</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setExportMsg('กำลังสร้างไฟล์ .zip สำหรับ GitHub...');
                        const res = await triggerBlobDownload('/api/export/github-zip', 'CROWNLINE-GitHub-Pages.zip');
                        setExportMsg(res.ok ? 'ดาวน์โหลด CROWNLINE-GitHub-Pages.zip สำเร็จ (แตกไฟล์แล้วอัปโหลดขึ้น GitHub ได้เลย)' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลด .zip สำหรับใส่ GitHub</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setExportMsg('กำลังเตรียม index.html...');
                        const res = await triggerBlobDownload('/api/export/github-index', 'index.html');
                        setExportMsg(res.ok ? 'ดาวน์โหลด index.html สำเร็จ' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181A1F] hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-orange-400" />
                      <span>ดาวน์โหลด index.html (ไฟล์เดียว)</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setExportMsg('กำลังโหลดรูปโปสเตอร์...');
                        const res = await triggerBlobDownload('/assets/aistudio/image_140aeed0.png', 'CROWNLINE-Poster.png');
                        setExportMsg(res.ok ? 'ดาวน์โหลดรูปโปสเตอร์สำเร็จ' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181A1F] hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-orange-400" />
                      <span>ดาวน์โหลดรูปโปสเตอร์ (.png)</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setExportMsg('กำลังบีบอัดไฟล์ .zip...');
                        const res = await triggerBlobDownload('/api/export/project-zip', 'CROWNLINE-Fullstack-Project.zip');
                        setExportMsg(res.ok ? 'ดาวน์โหลด .zip สำเร็จ (เปิดไฟล์ OPEN-ME-WEBSITE.html ด้านในได้เลย)' : res.error || 'ดาวน์โหลดไม่สำเร็จ');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181A1F] hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-orange-400" />
                      <span>ดาวน์โหลดซอร์สโค้ด (.zip)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/40 text-orange-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>ดู / คัดลอกโค้ดทั้งหมด</span>
                    </button>
                  </div>
                  {exportMsg && (
                    <p className="text-[11px] text-orange-400 mt-1.5">{exportMsg}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-white mb-3">ติดต่อสั่งซื้อ / สอบถาม</h3>
              <p className="text-neutral-400">
                LINE Official: <span className="text-white">{settings.contactLine}</span>
              </p>
              <p className="text-neutral-400">
                โทรศัพท์: <span className="text-white font-mono-num">{settings.contactPhone}</span>
              </p>
              <p className="text-neutral-400">
                PromptPay: <span className="text-white font-mono-num">{settings.promptPayId}</span>
              </p>
            </div>

            <div className="md:col-span-3 space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-white mb-3">เมนูลัด</h3>
              <div className="flex flex-col items-start gap-2">
                <button
                  type="button"
                  onClick={() => scrollToSection('lounge')}
                  className="text-neutral-400 hover:text-amber-300 cursor-pointer"
                >
                  ร้านเหล้า &amp; เมนูเครื่องดื่ม
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('table-booking')}
                  className="text-neutral-400 hover:text-amber-300 cursor-pointer"
                >
                  จองโต๊ะออนไลน์
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('Polo Ralph Lauren');
                    scrollToSection('catalog');
                  }}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
                  Polo Ralph Lauren &amp; CROWNLINE
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('custom-studio')}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
                  ออกแบบเสื้อรุ่น / สกรีนชื่อ
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('track-order')}
                  className="text-neutral-400 hover:text-white cursor-pointer"
                >
                  ติดตามสถานะออเดอร์
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('admin')}
                  className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                >
                  เข้าสู่ระบบหลังบ้าน (Admin)
                </button>
              </div>
            </div>
          </div>

          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 mt-10 pt-6 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
            <span>© {new Date().getFullYear()} CROWNLINE — Lounge, Bar &amp; Apparel Boutique</span>
            <span>เครื่องดื่มแอลกอฮอล์สำหรับผู้มีอายุ 20 ปีขึ้นไปเท่านั้น · ดื่มอย่างรับผิดชอบ</span>
          </div>
        </footer>
      )}

      {/* Product Detail Modal */}
      <ProductModal
        product={modalProduct}
        initialColorway={modalColorway}
        onClose={() => setModalProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        settings={settings}
        promotions={promotions}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onOrderSuccess={handleOrderSuccess}
        onTrackOrderCode={handleTrackOrderCode}
      />

      {/* Source Code Viewer & Exporter Modal */}
      <CodeExportModal open={codeModalOpen} onClose={() => setCodeModalOpen(false)} />
      </div>
    </ErrorBoundary>
  );
}
