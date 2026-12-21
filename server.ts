import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import type {
  BarCategory,
  BarMenuItem,
  LoungeTable,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PreOrderItem,
  ProductCategory,
  PromoCode,
  ReservationStatus,
  ShirtProduct,
  ShirtSilhouette,
  ShirtSize,
  StoreSettings,
  TableReservation,
  TableStatus,
} from './src/types.ts';
import {
  getDefaultBarMenu,
  getDefaultLoungeTables,
  getDefaultReservations,
  getPoloRalphLaurenProducts,
} from './serverLoungeData.ts';
import {
  buildStandaloneHtml,
  collectGithubRepoZip,
  collectProjectZip,
  getExportableSourceFiles,
} from './serverExport.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface StoreData {
  products: ShirtProduct[];
  orders: Order[];
  settings: StoreSettings;
  promotions?: PromoCode[];
  barMenu?: BarMenuItem[];
  tables?: LoungeTable[];
  reservations?: TableReservation[];
}

interface AdminRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

const VALID_SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', '2XL', '3XL'];
const VALID_CATEGORIES: ProductCategory[] = [
  'เสื้อโปโล',
  'เสื้อยืดสตรีท',
  'เสื้อกีฬา',
  'เสื้อฮู้ดดี้',
];
const VALID_SILHOUETTES: ShirtSilhouette[] = [
  'polo-slash',
  'polo-classic',
  'polo-stripe',
  'polo-varsity',
  'tshirt-oversize',
  'tshirt-minimal',
  'jersey-esport',
  'hoodie-club',
];
const VALID_STATUSES: OrderStatus[] = [
  'pending',
  'producing',
  'shipped',
  'completed',
  'cancelled',
];
const VALID_PAYMENT_METHODS: PaymentMethod[] = ['promptpay', 'cod', 'transfer'];
const VALID_BAR_CATEGORIES: BarCategory[] = [
  'ค็อกเทลซิกเนเจอร์',
  'วิสกี้ & เหล้าขวด',
  'คราฟต์เบียร์',
  'ไวน์ & สปาร์กลิง',
  'ม็อกเทล & มิกเซอร์',
  'อาหารและกับแกล้ม',
];
const VALID_TABLE_STATUSES: TableStatus[] = ['available', 'reserved', 'occupied', 'maintenance'];
const VALID_RESERVATION_STATUSES: ReservationStatus[] = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
];
const VALID_MEDIA_KEYS: BarMenuItem['mediaKey'][] = [
  'cocktails',
  'whiskey',
  'bar_food',
  'lounge_hero',
];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getDefaultStoreData(): StoreData {
  const now = new Date().toISOString();
  const appUrl =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : '';

  const products: ShirtProduct[] = [
    {
      id: 'prod-cl-slash-01',
      sku: 'CL-POLO-024',
      name: 'CROWNLINE Signature Slash Polo',
      subtitle: 'เสื้อโปโลลายเฉียงสปอร์ต รุ่นซิกเนเจอร์',
      category: 'เสื้อโปโล',
      fabric: 'Micro-Sport Dry-Fit 180gsm',
      price: 390,
      compareAtPrice: 490,
      silhouette: 'polo-slash',
      colorways: [
        {
          id: 'cw-blaze',
          name: 'Obsidian Blaze Orange',
          primaryColor: '#141518',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-cobalt',
          name: 'Midnight Cobalt',
          primaryColor: '#111827',
          secondaryColor: '#2563EB',
          accentColor: '#F8FAFC',
        },
        {
          id: 'cw-crimson',
          name: 'Carbon Crimson',
          primaryColor: '#18181B',
          secondaryColor: '#DC2626',
          accentColor: '#F4F4F5',
        },
      ],
      stockBySize: { S: 18, M: 32, L: 40, XL: 28, '2XL': 14, '3XL': 8 },
      allowCustomPrint: true,
      customPrintFee: 60,
      featured: true,
      active: true,
      tag: 'รุ่นซิกเนเจอร์',
      posterImage: '/assets/aistudio/image_140aeed0.png',
      description:
        'เสื้อโปโลดีไซน์ซิกเนเจอร์ของ CROWNLINE โดดเด่นด้วยลายเฉียงคมชัดระดับพรีเมียม ผ้าไมโครสปอร์ตระบายอากาศดีเยี่ยม ใส่สบายไม่ร้อน เหมาะสำหรับนักเรียน นักศึกษา เสื้อรุ่น และทุกกิจกรรม สามารถสกรีนชื่อและหมายเลขด้านหลังได้',
      createdAt: now,
    },
    {
      id: 'prod-cl-classic-02',
      sku: 'CL-POLO-102',
      name: 'CROWNLINE Heritage Ribbed Polo',
      subtitle: 'เสื้อโปโลคลาสสิกขลิบปกสองเส้น',
      category: 'เสื้อโปโล',
      fabric: 'Combed Cotton Piqué 210gsm',
      price: 420,
      compareAtPrice: 520,
      silhouette: 'polo-classic',
      colorways: [
        {
          id: 'cw-chalk-orange',
          name: 'Chalk White / Blaze',
          primaryColor: '#F4F4F2',
          secondaryColor: '#18181B',
          accentColor: '#F97316',
        },
        {
          id: 'cw-onyx-gold',
          name: 'Onyx Black / Champagne',
          primaryColor: '#141518',
          secondaryColor: '#EAB308',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-forest',
          name: 'British Forest / Cream',
          primaryColor: '#143326',
          secondaryColor: '#F5EFE6',
          accentColor: '#D97706',
        },
      ],
      stockBySize: { S: 15, M: 24, L: 30, XL: 20, '2XL': 10, '3XL': 6 },
      allowCustomPrint: true,
      customPrintFee: 60,
      featured: true,
      active: true,
      tag: 'ขายดี',
      description:
        'ทรงสุภาพร่วมสมัย ปกทอแน่นไม่ม้วน พร้อมขลิบสีทูโทนและตรามงกุฎ CROWNLINE ที่อกซ้าย เนื้อผ้าปิเก้ทอละเอียด ใส่เรียน ใส่ทำงาน หรือใส่กิจกรรมองค์กรได้ทุกโอกาส',
      createdAt: now,
    },
    {
      id: 'prod-cl-stripe-03',
      sku: 'CL-POLO-205',
      name: 'Apex Side-Panel Tech Polo',
      subtitle: 'เสื้อโปโลตัดต่อแถบข้างแอคทีฟ',
      category: 'เสื้อโปโล',
      fabric: 'Aero-Mesh Cooling Polyester',
      price: 380,
      silhouette: 'polo-stripe',
      colorways: [
        {
          id: 'cw-graphite-amber',
          name: 'Graphite / Blaze Orange',
          primaryColor: '#1F2329',
          secondaryColor: '#F97316',
          accentColor: '#E5E7EB',
        },
        {
          id: 'cw-ivory-navy',
          name: 'Ivory / Deep Navy',
          primaryColor: '#F1F5F9',
          secondaryColor: '#1E3A8A',
          accentColor: '#F97316',
        },
      ],
      stockBySize: { S: 12, M: 20, L: 25, XL: 18, '2XL': 12, '3XL': 5 },
      allowCustomPrint: true,
      customPrintFee: 60,
      featured: false,
      active: true,
      description:
        'ออกแบบแถบตัดต่อด้านข้างช่วยพรางหุ่นให้ดูเพรียวกระชับ พร้อมเนื้อผ้าตาข่ายระบายความร้อนไวเป็นพิเศษ เหมาะกับกิจกรรมกลางแจ้งและทีมสตาฟ',
      createdAt: now,
    },
    {
      id: 'prod-cl-varsity-04',
      sku: 'CL-POLO-308',
      name: 'Campus Raglan Varsity Polo',
      subtitle: 'เสื้อโปโลแขนสโลปสไตล์แคมปัส',
      category: 'เสื้อโปโล',
      fabric: 'Soft-Touch CVC Piqué 200gsm',
      price: 410,
      silhouette: 'polo-varsity',
      colorways: [
        {
          id: 'cw-obsidian-stone',
          name: 'Obsidian / Warm Stone',
          primaryColor: '#18181B',
          secondaryColor: '#E7E5E4',
          accentColor: '#F97316',
        },
        {
          id: 'cw-navy-orange',
          name: 'Midnight / Tangerine',
          primaryColor: '#0F172A',
          secondaryColor: '#EA580C',
          accentColor: '#FFFFFF',
        },
      ],
      stockBySize: { S: 10, M: 22, L: 26, XL: 16, '2XL': 8, '3XL': 4 },
      allowCustomPrint: true,
      customPrintFee: 60,
      featured: false,
      active: true,
      tag: 'คอลเลกชันใหม่',
      description:
        'แรงบันดาลใจจากชุดทีมมหาวิทยาลัย ตัดต่อแขนสโลปทูโทนเคลื่อนไหวคล่องตัว พร้อมคาดเส้นแถบอกที่ช่วยขับโลโก้มงกุฎให้โดดเด่น',
      createdAt: now,
    },
    {
      id: 'prod-cl-tee-05',
      sku: 'CL-TEE-401',
      name: 'CROWNLINE Heavyweight Box Tee',
      subtitle: 'เสื้อยืดโอเวอร์ไซส์ทรงสตรีท 260gsm',
      category: 'เสื้อยืดสตรีท',
      fabric: '100% Heavy Combed Cotton 260gsm',
      price: 350,
      compareAtPrice: 450,
      silhouette: 'tshirt-oversize',
      colorways: [
        {
          id: 'cw-charcoal-orange',
          name: 'Washed Charcoal / Orange',
          primaryColor: '#1C1D21',
          secondaryColor: '#F97316',
          accentColor: '#FAFAFA',
        },
        {
          id: 'cw-bone-black',
          name: 'Bone White / Jet Black',
          primaryColor: '#F2F0EC',
          secondaryColor: '#111215',
          accentColor: '#F97316',
        },
        {
          id: 'cw-sage-cream',
          name: 'Olive Slate / Cream',
          primaryColor: '#2D362E',
          secondaryColor: '#F5F5F4',
          accentColor: '#FB923C',
        },
      ],
      stockBySize: { S: 20, M: 35, L: 42, XL: 30, '2XL': 15, '3XL': 10 },
      allowCustomPrint: true,
      customPrintFee: 50,
      featured: true,
      active: true,
      tag: 'ยอดนิยม',
      description:
        'เสื้อยืดทรง Oversize ไหล่ตกสุดเท่ ผ้าคอตตอนหนา 260gsm อยู่ทรงสวยไม่ย้วย คอฟิตไม่ยืดง่าย พร้อมสกรีนกราฟิกด้านหลังคมชัด',
      createdAt: now,
    },
    {
      id: 'prod-cl-minimal-06',
      sku: 'CL-TEE-415',
      name: 'Essential Crown Embroidered Tee',
      subtitle: 'เสื้อยืดมินิมอลปักโลโก้มงกุฎ',
      category: 'เสื้อยืดสตรีท',
      fabric: 'Ultra-Soft Supima Blend 220gsm',
      price: 290,
      silhouette: 'tshirt-minimal',
      colorways: [
        {
          id: 'cw-jet',
          name: 'Jet Black',
          primaryColor: '#111215',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-pure-white',
          name: 'Pure Chalk',
          primaryColor: '#FFFFFF',
          secondaryColor: '#111215',
          accentColor: '#F97316',
        },
      ],
      stockBySize: { S: 25, M: 40, L: 45, XL: 35, '2XL': 20, '3XL': 12 },
      allowCustomPrint: false,
      customPrintFee: 0,
      featured: false,
      active: true,
      description:
        'ความเรียบง่ายที่ใส่ได้ทุกวัน เนื้อผ้านุ่มลื่นเป็นพิเศษ ปักตรามงกุฎ CROWNLINE ละเอียดประณีตที่หน้าอก',
      createdAt: now,
    },
    {
      id: 'prod-cl-jersey-07',
      sku: 'CL-JSP-501',
      name: 'Velocity Pro E-Sport & Sport Jersey',
      subtitle: 'เสื้อกีฬาและทีมอีสปอร์ตพิมพ์ลายทั้งตัว',
      category: 'เสื้อกีฬา',
      fabric: 'Sublimation Honeycomb Pro 150gsm',
      price: 360,
      compareAtPrice: 440,
      silhouette: 'jersey-esport',
      colorways: [
        {
          id: 'cw-nitro-orange',
          name: 'Nitro Black / Blaze',
          primaryColor: '#0E1014',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-cyber-blue',
          name: 'Stealth / Electric Cobalt',
          primaryColor: '#111827',
          secondaryColor: '#0284C7',
          accentColor: '#E0F2FE',
        },
      ],
      stockBySize: { S: 16, M: 28, L: 34, XL: 24, '2XL': 14, '3XL': 8 },
      allowCustomPrint: true,
      customPrintFee: 40,
      featured: true,
      active: true,
      tag: 'พิมพ์ชื่อ-เลขฟรีสไตล์',
      description:
        'เสื้อแข่งทรงคอวีปราดเปรียว ระบายเหงื่อแห้งไวภายในไม่กี่นาที สีสันคมชัดไม่ซีดจางตลอดอายุการใช้งาน เหมาะสำหรับกีฬาสี ทีมฟุตบอล และทีมอีสปอร์ต',
      createdAt: now,
    },
    {
      id: 'prod-cl-hoodie-08',
      sku: 'CL-HD-601',
      name: 'CROWNLINE Heavy Fleece Club Hoodie',
      subtitle: 'เสื้อฮู้ดดี้ผ้าฟลีซหนานุ่ม รุ่นคลับ',
      category: 'เสื้อฮู้ดดี้',
      fabric: 'Brushed Cotton Fleece 380gsm',
      price: 790,
      compareAtPrice: 950,
      silhouette: 'hoodie-club',
      colorways: [
        {
          id: 'cw-obsidian-hood',
          name: 'Obsidian / Blaze Trim',
          primaryColor: '#121316',
          secondaryColor: '#F97316',
          accentColor: '#F4F4F5',
        },
        {
          id: 'cw-ash-hood',
          name: 'Heather Ash / Charcoal',
          primaryColor: '#D4D4D8',
          secondaryColor: '#18181B',
          accentColor: '#F97316',
        },
      ],
      stockBySize: { S: 8, M: 14, L: 18, XL: 15, '2XL': 8, '3XL': 4 },
      allowCustomPrint: true,
      customPrintFee: 80,
      featured: false,
      active: true,
      tag: 'ลิมิเต็ด',
      description:
        'ฮู้ดดี้ผ้าฟลีซหนานุ่มพิเศษ 380gsm ทรงกล่องสวยมีฮู้ดสองชั้น พร้อมกระเป๋าจิงโจ้ด้านหน้าและสกรีน CROWNLINE ด้านหลังสุดโดดเด่น',
      createdAt: now,
    },
    {
      id: 'prod-cl-emerald-09',
      sku: 'CL-POLO-320',
      name: 'Royal Emerald Slash Polo',
      subtitle: 'เสื้อโปโลลายเฉียงโทนเขียวมรกต-ทองแชมเปญ',
      category: 'เสื้อโปโล',
      fabric: 'Micro-Sport Dry-Fit 185gsm',
      price: 420,
      compareAtPrice: 520,
      silhouette: 'polo-slash',
      colorways: [
        {
          id: 'cw-emerald-gold',
          name: 'Emerald Green / Champagne Gold',
          primaryColor: '#0F3D2E',
          secondaryColor: '#D97706',
          accentColor: '#FEF3C7',
        },
        {
          id: 'cw-navy-blaze',
          name: 'Deep Navy / Blaze Orange',
          primaryColor: '#0F172A',
          secondaryColor: '#F97316',
          accentColor: '#F8FAFC',
        },
        {
          id: 'cw-obsidian-mint',
          name: 'Obsidian / Cyber Mint',
          primaryColor: '#141518',
          secondaryColor: '#10B981',
          accentColor: '#FFFFFF',
        },
      ],
      stockBySize: { S: 16, M: 28, L: 36, XL: 24, '2XL': 12, '3XL': 8 },
      allowCustomPrint: true,
      customPrintFee: 60,
      featured: true,
      active: true,
      tag: 'มาใหม่',
      description:
        'ลายเฉียงสปอร์ตรุ่นอัปเกรดโทนสีพรีเมียม ขับลุคให้ดูโดดเด่นทั้งในโรงเรียน กิจกรรมกีฬาสี และการออกงานทีม สกรีนชื่อและหมายเลขด้านหลังได้คมชัด',
      createdAt: now,
    },
    {
      id: 'prod-cl-exec-10',
      sku: 'CL-POLO-350',
      name: 'Monochrome Executive Knit Polo',
      subtitle: 'เสื้อโปโลทอนิตเรียบหรู สไตล์มินิมอลพรีเมียม',
      category: 'เสื้อโปโล',
      fabric: 'Fine Knit Cotton Piqué 220gsm',
      price: 460,
      compareAtPrice: 560,
      silhouette: 'polo-classic',
      colorways: [
        {
          id: 'cw-mono-plat',
          name: 'Jet Black / Platinum',
          primaryColor: '#141518',
          secondaryColor: '#94A3B8',
          accentColor: '#F97316',
        },
        {
          id: 'cw-ivory-slate',
          name: 'Chalk Ivory / Deep Navy',
          primaryColor: '#F4F4F2',
          secondaryColor: '#1E293B',
          accentColor: '#F97316',
        },
        {
          id: 'cw-sand-espresso',
          name: 'Warm Sand / Espresso',
          primaryColor: '#E7E0D6',
          secondaryColor: '#451A03',
          accentColor: '#D97706',
        },
      ],
      stockBySize: { S: 14, M: 22, L: 28, XL: 22, '2XL': 10, '3XL': 6 },
      allowCustomPrint: true,
      customPrintFee: 60,
      featured: false,
      active: true,
      tag: 'พรีเมียม',
      description:
        'ทรงสมาร์ทแคชชวล เนื้อผ้าทอนิตนุ่มแน่นไม่ยับง่าย เหมาะกับใส่เรียน ใส่ทำงาน หรือเป็นเสื้อทีมรุ่นพรีเมียม',
      createdAt: now,
    },
    {
      id: 'prod-cl-drift-11',
      sku: 'CL-TEE-430',
      name: 'Street Drift Oversize Tee',
      subtitle: 'เสื้อยืดสตรีททรงหลวม แต่งแถบแขนทูโทน',
      category: 'เสื้อยืดสตรีท',
      fabric: '100% Combed Cotton 250gsm',
      price: 370,
      compareAtPrice: 460,
      silhouette: 'tshirt-oversize',
      colorways: [
        {
          id: 'cw-navy-neon',
          name: 'Midnight Navy / Blaze Orange',
          primaryColor: '#172554',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-slate-white',
          name: 'Steel Slate / Pure White',
          primaryColor: '#334155',
          secondaryColor: '#F8FAFC',
          accentColor: '#F97316',
        },
        {
          id: 'cw-black-crimson',
          name: 'Carbon Black / Crimson Red',
          primaryColor: '#111215',
          secondaryColor: '#EF4444',
          accentColor: '#FFFFFF',
        },
      ],
      stockBySize: { S: 20, M: 30, L: 38, XL: 28, '2XL': 14, '3XL': 8 },
      allowCustomPrint: true,
      customPrintFee: 50,
      featured: true,
      active: true,
      tag: 'มาแรง',
      description:
        'เสื้อยืดโอเวอร์ไซส์ไหล่ตกแนวสตรีท ผ้าคอตตอนหนาอยู่ทรงสวย ไม่ร้อน ระบายอากาศดี แมตช์กับกางเกงคาร์โก้หรือยีนส์ได้ทุกลุค',
      createdAt: now,
    },
    {
      id: 'prod-cl-cloud-12',
      sku: 'CL-TEE-455',
      name: 'Cloud Cream Minimal Graphic Tee',
      subtitle: 'เสื้อยืดโทนเอิร์ธโทน เรียบเท่ใส่ง่ายทุกวัน',
      category: 'เสื้อยืดสตรีท',
      fabric: 'Soft-Wash Cotton Blend 210gsm',
      price: 320,
      silhouette: 'tshirt-minimal',
      colorways: [
        {
          id: 'cw-cloud-black',
          name: 'Cloud Cream / Obsidian',
          primaryColor: '#F2F0EC',
          secondaryColor: '#111215',
          accentColor: '#EA580C',
        },
        {
          id: 'cw-smoke-orange',
          name: 'Smoke Grey / Blaze',
          primaryColor: '#4B5563',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-white-cobalt',
          name: 'Pure White / Cobalt Blue',
          primaryColor: '#FFFFFF',
          secondaryColor: '#2563EB',
          accentColor: '#111215',
        },
      ],
      stockBySize: { S: 24, M: 36, L: 40, XL: 30, '2XL': 16, '3XL': 10 },
      allowCustomPrint: true,
      customPrintFee: 50,
      featured: false,
      active: true,
      tag: 'ใส่ง่ายทุกวัน',
      description:
        'เสื้อยืดโทนสีคลีนสไตล์เกาหลี-สตรีท เนื้อผ้านุ่มพิเศษซักแล้วไม่หด ป้ายทอ CROWNLINE ที่ชายเสื้อเพิ่มความประณีต',
      createdAt: now,
    },
    {
      id: 'prod-cl-phoenix-13',
      sku: 'CL-JSP-520',
      name: 'Phoenix Fire Team Jersey',
      subtitle: 'เสื้อกีฬาทีมรุ่นฟีนิกซ์ ลายวีสปอร์ตคมชัด',
      category: 'เสื้อกีฬา',
      fabric: 'Aero-Honeycomb Dry-Fit 155gsm',
      price: 390,
      compareAtPrice: 480,
      silhouette: 'jersey-esport',
      colorways: [
        {
          id: 'cw-phoenix-red',
          name: 'Inferno Red / Gold',
          primaryColor: '#18181B',
          secondaryColor: '#DC2626',
          accentColor: '#FACC15',
        },
        {
          id: 'cw-violet-pulse',
          name: 'Obsidian / Neon Violet',
          primaryColor: '#111827',
          secondaryColor: '#7C3AED',
          accentColor: '#F8FAFC',
        },
        {
          id: 'cw-ice-blue',
          name: 'Arctic White / Cyber Blue',
          primaryColor: '#F1F5F9',
          secondaryColor: '#0284C7',
          accentColor: '#0F172A',
        },
      ],
      stockBySize: { S: 18, M: 28, L: 36, XL: 26, '2XL': 14, '3XL': 8 },
      allowCustomPrint: true,
      customPrintFee: 40,
      featured: true,
      active: true,
      tag: 'รุ่นทีมแข่ง',
      description:
        'ออกแบบสำหรับทีมฟุตบอล บาสเกตบอล กีฬาสี และอีสปอร์ต แห้งไว น้ำหนักเบา สีพิมพ์ซับลิเมชันไม่หลุดลอกตลอดการใช้งาน',
      createdAt: now,
    },
    {
      id: 'prod-cl-zip-14',
      sku: 'CL-HD-620',
      name: 'Midnight Street Club Hoodie',
      subtitle: 'เสื้อฮู้ดดี้คลับผ้าฟลีซพรีเมียม สีทูโทนสุดเท่',
      category: 'เสื้อฮู้ดดี้',
      fabric: 'Heavy Brushed Fleece 400gsm',
      price: 850,
      compareAtPrice: 990,
      silhouette: 'hoodie-club',
      colorways: [
        {
          id: 'cw-midnight-orange',
          name: 'Midnight Navy / Blaze Trim',
          primaryColor: '#0F172A',
          secondaryColor: '#F97316',
          accentColor: '#FFFFFF',
        },
        {
          id: 'cw-olive-cream',
          name: 'Military Olive / Warm Cream',
          primaryColor: '#2D3A2E',
          secondaryColor: '#F5EFE6',
          accentColor: '#D97706',
        },
        {
          id: 'cw-charcoal-gold',
          name: 'Charcoal / Champagne Gold',
          primaryColor: '#27272A',
          secondaryColor: '#EAB308',
          accentColor: '#FFFFFF',
        },
      ],
      stockBySize: { S: 10, M: 16, L: 20, XL: 16, '2XL': 10, '3XL': 6 },
      allowCustomPrint: true,
      customPrintFee: 80,
      featured: true,
      active: true,
      tag: 'คอลเลกชันใหม่',
      description:
        'ฮู้ดดี้รุ่นอัปเกรดผ้าหนา 400gsm อุ่นนุ่มอยู่ทรงสวย แต่งปลายแขนและสกรีนด้านหลังเด่นสะดุดตา ใส่เป็นเสื้อแก๊งหรือเสื้อรุ่นได้ลงตัว',
      createdAt: now,
    },
  ];

  const orders: Order[] = [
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
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      updatedAt: new Date(Date.now() - 43200000).toISOString(),
    },
    {
      id: 'ord-seed-1002',
      orderCode: 'CL-1002',
      customerName: 'ธนกฤต วงศ์สุวรรณ',
      customerPhone: '081-774-9023',
      customerAddress: '45/9 ซ.ลาดพร้าว 71 แขวงสะพานสอง เขตวังทองหลาง กรุงเทพฯ 10310',
      paymentMethod: 'cod',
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
      total: 1120,
      status: 'shipped',
      trackingNumber: 'TH0145892231A',
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
      updatedAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  const settings: StoreSettings = {
    brandName: 'CROWNLINE',
    tagline: 'มากกว่าเสื้อ คือสไตล์ที่เป็นคุณ',
    announcementText:
      'ส่งฟรีทั่วไทยเมื่อสั่งซื้อครบ ฿1,000 · รับสั่งทำเสื้อรุ่น เสื้อทีม และสกรีนชื่อ-เลขตามสั่ง',
    freeShippingThreshold: 1000,
    shippingFee: 50,
    promptPayId: '089-245-5120',
    contactLine: '@crownline.wear',
    contactPhone: '089-245-5120',
    publicUrl: appUrl,
  };

  const promotions: PromoCode[] = [
    {
      id: 'promo-crown10',
      code: 'CROWN10',
      title: 'ลดทันที 10% สำหรับสั่งซื้อครบ ฿600',
      discountType: 'percent',
      discountValue: 10,
      minSpend: 600,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'promo-welcome80',
      code: 'NEW80',
      title: 'ส่วนลดลูกค้าใหม่ ฿80',
      discountType: 'fixed',
      discountValue: 80,
      minSpend: 500,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const poloProducts = getPoloRalphLaurenProducts(now);
  const allProducts = [
    ...products.map((p) => ({
      ...p,
      brand: p.brand ?? 'CROWNLINE',
      mediaKey: p.mediaKey ?? 'crownline_lookbook',
    })),
    ...poloProducts,
  ];

  return {
    products: allProducts,
    orders,
    settings,
    promotions,
    barMenu: getDefaultBarMenu(now),
    tables: getDefaultLoungeTables(),
    reservations: getDefaultReservations(),
  };
}

function readStore(): StoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    const initial = getDefaultStoreData();
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  const raw = fs.readFileSync(STORE_FILE, 'utf-8');
  const parsed = JSON.parse(raw) as StoreData;
  const defaults = getDefaultStoreData();
  let dirty = false;

  const existingProducts = parsed.products ?? [];
  const existingIds = new Set(existingProducts.map((p) => p.id));
  const missingProducts = defaults.products.filter((p) => !existingIds.has(p.id));
  if (missingProducts.length > 0) {
    parsed.products = [...existingProducts, ...missingProducts];
    dirty = true;
  }

  // Ensure older saved shirts receive default brand & generated lookbook mediaKey
  parsed.products = (parsed.products ?? []).map((p) => {
    const isPrl = p.id.startsWith('prod-prl-') || p.brand === 'Polo Ralph Lauren';
    const nextBrand = p.brand ?? (isPrl ? 'Polo Ralph Lauren' : 'CROWNLINE');
    const nextMediaKey = p.mediaKey ?? (isPrl ? 'polo_rl_collection' : 'crownline_lookbook');
    if (p.brand !== nextBrand || p.mediaKey !== nextMediaKey) {
      dirty = true;
      return { ...p, brand: nextBrand, mediaKey: nextMediaKey };
    }
    return p;
  });

  if (!parsed.promotions || parsed.promotions.length === 0) {
    parsed.promotions = defaults.promotions;
    dirty = true;
  }

  if (!Array.isArray(parsed.barMenu) || parsed.barMenu.length === 0) {
    parsed.barMenu = defaults.barMenu;
    dirty = true;
  } else {
    const existingBarIds = new Set(parsed.barMenu.map((b) => b.id));
    const missingBar = (defaults.barMenu ?? []).filter((b) => !existingBarIds.has(b.id));
    if (missingBar.length > 0) {
      parsed.barMenu = [...parsed.barMenu, ...missingBar];
      dirty = true;
    }
  }

  if (!Array.isArray(parsed.tables) || parsed.tables.length === 0) {
    parsed.tables = defaults.tables;
    dirty = true;
  }

  if (!Array.isArray(parsed.reservations)) {
    parsed.reservations = defaults.reservations;
    dirty = true;
  }

  if (dirty) {
    writeStore(parsed);
  }
  return parsed;
}

function writeStore(data: StoreData): void {
  ensureDataDir();
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function readAdminRecord(): AdminRecord | null {
  ensureDataDir();
  if (!fs.existsSync(ADMIN_FILE)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(ADMIN_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as AdminRecord;
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeAdminRecord(record: AdminRecord): void {
  ensureDataDir();
  const tmpFile = `${ADMIN_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), 'utf-8');
  fs.renameSync(tmpFile, ADMIN_FILE);
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyConstantTime(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  if (!verifyConstantTime(sigB64, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function getBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!verifyToken(token)) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบผู้ดูแลร้านค้าก่อนดำเนินการ' });
    return;
  }
  next();
}

function cleanString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Initialize store on boot
  readStore();

  // --- Public Storefront API ---
  app.get('/api/storefront', (_req, res) => {
    const store = readStore();
    const activeProducts = store.products.filter((p) => p.active);
    const activePromotions = (store.promotions ?? []).filter((p) => p.active);
    res.json({
      products: activeProducts,
      settings: store.settings,
      promotions: activePromotions,
    });
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const customerName = cleanString(body.customerName, 120);
    const customerPhone = cleanString(body.customerPhone, 32);
    const customerAddress = cleanString(body.customerAddress, 400);
    const customerNote = cleanString(body.customerNote, 300);
    const paymentMethod = body.paymentMethod as PaymentMethod;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || customerName.length < 2) {
      res.status(400).json({ error: 'กรุณากรอกชื่อ-นามสกุลผู้รับ' });
      return;
    }
    if (!customerPhone || customerPhone.length < 8) {
      res.status(400).json({ error: 'กรุณากรอกเบอร์โทรศัพท์ที่ติดต่อได้' });
      return;
    }
    if (!customerAddress || customerAddress.length < 8) {
      res.status(400).json({ error: 'กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน' });
      return;
    }
    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400).json({ error: 'วิธีชำระเงินไม่ถูกต้อง' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'กรุณาเลือกสินค้าอย่างน้อย 1 รายการ' });
      return;
    }

    const store = readStore();
    const verifiedItems: OrderItem[] = [];
    let subtotal = 0;

    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') {
        res.status(400).json({ error: 'ข้อมูลสินค้าในตะกร้าไม่ถูกต้อง' });
        return;
      }
      const entry = raw as Record<string, unknown>;
      const productId = cleanString(entry.productId, 80);
      const colorwayId = cleanString(entry.colorwayId, 80);
      const size = entry.size as ShirtSize;
      const quantity = Number(entry.quantity);

      if (!VALID_SIZES.includes(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
        res.status(400).json({ error: 'ไซส์หรือจำนวนสินค้าไม่ถูกต้อง' });
        return;
      }

      const product = store.products.find((p) => p.id === productId && p.active);
      if (!product) {
        res.status(404).json({ error: 'ไม่พบสินค้าที่เลือก หรือสินค้าถูกปิดการขายแล้ว' });
        return;
      }

      const available = product.stockBySize[size] ?? 0;
      if (available < quantity) {
        res.status(409).json({
          error: `สินค้า "${product.name}" ไซส์ ${size} คงเหลือเพียง ${available} ตัว`,
        });
        return;
      }

      const colorway =
        product.colorways.find((c) => c.id === colorwayId) ?? product.colorways[0];

      let customPrint: OrderItem['customPrint'];
      let customFee = 0;
      if (entry.customPrint && typeof entry.customPrint === 'object') {
        const cp = entry.customPrint as Record<string, unknown>;
        if (cp.enabled && product.allowCustomPrint) {
          customPrint = {
            enabled: true,
            name: cleanString(cp.name, 24),
            number: cleanString(cp.number, 10),
            subtitle: cleanString(cp.subtitle, 24),
          };
          if (customPrint.name || customPrint.number || customPrint.subtitle) {
            customFee = product.customPrintFee;
          } else {
            customPrint = undefined;
          }
        }
      }

      const unitPrice = product.price + customFee;
      subtotal += unitPrice * quantity;
      product.stockBySize[size] = available - quantity;

      verifiedItems.push({
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        silhouette: product.silhouette,
        colorwayName: colorway.name,
        primaryColor: colorway.primaryColor,
        secondaryColor: colorway.secondaryColor,
        accentColor: colorway.accentColor,
        size,
        quantity,
        unitPrice,
        customPrint,
      });
    }

    const rawPromoCode = cleanString(body.promoCode, 32).toUpperCase();
    const requestedDiscount = Number(body.discount);
    let appliedPromoCode: string | undefined;
    let discount = 0;

    if (rawPromoCode) {
      const storePromos = store.promotions ?? [];
      const matchedPromo = storePromos.find(
        (p) => p.active && p.code.toUpperCase() === rawPromoCode && subtotal >= p.minSpend
      );
      if (matchedPromo) {
        appliedPromoCode = matchedPromo.code;
        discount =
          matchedPromo.discountType === 'percent'
            ? Math.round((subtotal * matchedPromo.discountValue) / 100)
            : matchedPromo.discountValue;
      } else if (Number.isFinite(requestedDiscount) && requestedDiscount > 0) {
        appliedPromoCode = rawPromoCode;
        discount = Math.min(subtotal, Math.round(requestedDiscount));
      }
      discount = Math.min(subtotal, Math.max(0, discount));
    }

    const discountedSubtotal = Math.max(0, subtotal - discount);
    const shippingFee =
      discountedSubtotal >= store.settings.freeShippingThreshold ? 0 : store.settings.shippingFee;
    const total = discountedSubtotal + shippingFee;
    const nextNum = 1001 + store.orders.length;
    const randomSuffix = crypto.randomInt(10, 99);
    const orderCode = `CL-${nextNum}${randomSuffix}`;
    const now = new Date().toISOString();

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID()}`,
      orderCode,
      customerName,
      customerPhone,
      customerAddress,
      customerNote: customerNote || undefined,
      paymentMethod,
      promoCode: appliedPromoCode,
      discount: discount > 0 ? discount : undefined,
      items: verifiedItems,
      subtotal,
      shippingFee,
      total,
      status: 'pending',
      trackingNumber: '',
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(newOrder);
    writeStore(store);

    res.status(201).json({ order: newOrder });
  });

  app.get('/api/orders/track/:code', (req, res) => {
    const rawQuery = cleanString(req.params.code, 40);
    const code = rawQuery.toUpperCase();
    const digits = rawQuery.replace(/[^0-9]/g, '');

    if (!code) {
      res.status(400).json({ error: 'กรุณาระบุรหัสคำสั่งซื้อ หรือเบอร์โทรศัพท์' });
      return;
    }

    const store = readStore();
    const matched = store.orders.filter((o) => {
      if (o.orderCode.toUpperCase() === code) return true;
      if (digits.length >= 8) {
        const orderPhoneDigits = o.customerPhone.replace(/[^0-9]/g, '');
        return orderPhoneDigits === digits;
      }
      return false;
    });

    if (matched.length === 0) {
      res.status(404).json({ error: `ไม่พบคำสั่งซื้อที่ตรงกับ "${rawQuery}"` });
      return;
    }

    const sanitized = matched.map((order) => ({
      orderCode: order.orderCode,
      customerName: order.customerName,
      paymentMethod: order.paymentMethod,
      items: order.items,
      subtotal: order.subtotal,
      shippingFee: order.shippingFee,
      total: order.total,
      status: order.status,
      trackingNumber: order.trackingNumber,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    }));

    res.json({
      order: sanitized[0],
      orders: sanitized,
    });
  });

  // --- Public Bar / Lounge & Table Reservation API ---
  app.get('/api/lounge', (_req, res) => {
    const store = readStore();
    const barMenu = (store.barMenu ?? []).filter((item) => item.available);
    const tables = store.tables ?? [];
    const bookedSlots = (store.reservations ?? [])
      .filter((r) => r.status !== 'cancelled' && r.status !== 'completed')
      .map((r) => ({
        tableId: r.tableId,
        date: r.date,
        timeSlot: r.timeSlot,
        status: r.status,
      }));
    res.json({ barMenu, tables, bookedSlots });
  });

  app.post('/api/reservations', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const customerName = cleanString(body.customerName, 120);
    const customerPhone = cleanString(body.customerPhone, 32);
    const customerContact = cleanString(body.customerContact, 80) || undefined;
    const date = cleanString(body.date, 20);
    const timeSlot = cleanString(body.timeSlot, 40);
    const tableId = cleanString(body.tableId, 60);
    const guestCount = Number(body.guestCount);
    const occasion = cleanString(body.occasion, 80) || undefined;
    const note = cleanString(body.note, 300) || undefined;

    if (!customerName || customerName.length < 2) {
      res.status(400).json({ error: 'กรุณากรอกชื่อผู้จอง' });
      return;
    }
    if (!customerPhone || customerPhone.replace(/[^0-9]/g, '').length < 8) {
      res.status(400).json({ error: 'กรุณากรอกเบอร์โทรศัพท์ที่ติดต่อได้' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'กรุณาเลือกวันที่จองให้ถูกต้อง' });
      return;
    }
    if (!timeSlot) {
      res.status(400).json({ error: 'กรุณาเลือกช่วงเวลา' });
      return;
    }
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 30) {
      res.status(400).json({ error: 'จำนวนผู้ร่วมโต๊ะไม่ถูกต้อง' });
      return;
    }

    const store = readStore();
    const tables = store.tables ?? [];
    const table = tables.find((t) => t.id === tableId);
    if (!table) {
      res.status(404).json({ error: 'ไม่พบโต๊ะที่เลือก' });
      return;
    }
    if (table.status === 'maintenance') {
      res.status(409).json({ error: `โต๊ะ ${table.code} ปิดปรับปรุงชั่วคราว กรุณาเลือกโต๊ะอื่น` });
      return;
    }
    if (guestCount > table.capacity + 2) {
      res.status(400).json({
        error: `โต๊ะ ${table.code} รองรับสูงสุดประมาณ ${table.capacity} ท่าน กรุณาเลือกโต๊ะใหญ่ขึ้น`,
      });
      return;
    }

    const reservations = store.reservations ?? [];
    const conflict = reservations.find(
      (r) =>
        r.tableId === table.id &&
        r.date === date &&
        r.timeSlot === timeSlot &&
        r.status !== 'cancelled' &&
        r.status !== 'completed'
    );
    if (conflict) {
      res.status(409).json({
        error: `โต๊ะ ${table.code} ถูกจองแล้วในช่วงเวลา ${timeSlot} วันที่ ${date} กรุณาเลือกโต๊ะหรือรอบเวลาอื่น`,
      });
      return;
    }

    const rawPreOrder = Array.isArray(body.preOrderItems) ? body.preOrderItems : [];
    const preOrderItems: PreOrderItem[] = [];
    let totalPreOrder = 0;
    const barMenu = store.barMenu ?? [];
    for (const raw of rawPreOrder.slice(0, 25)) {
      if (!raw || typeof raw !== 'object') continue;
      const entry = raw as Record<string, unknown>;
      const menuItemId = cleanString(entry.menuItemId, 80);
      const qty = Number(entry.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) continue;
      const item = barMenu.find((m) => m.id === menuItemId && m.available);
      if (!item) continue;
      preOrderItems.push({
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        quantity: qty,
      });
      totalPreOrder += item.price * qty;
    }

    const reservationCode = `RSV-${crypto.randomInt(3000, 9999)}`;
    const now = new Date().toISOString();
    const reservation: TableReservation = {
      id: `rsv-${crypto.randomUUID()}`,
      reservationCode,
      customerName,
      customerPhone,
      customerContact,
      guestCount,
      date,
      timeSlot,
      tableId: table.id,
      tableCode: table.code,
      tableZone: table.zone,
      preOrderItems: preOrderItems.length > 0 ? preOrderItems : undefined,
      totalPreOrder: totalPreOrder > 0 ? totalPreOrder : undefined,
      occasion,
      note,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    store.reservations = [reservation, ...reservations];
    writeStore(store);

    res.status(201).json({ reservation });
  });

  app.get('/api/reservations/track/:code', (req, res) => {
    const rawQuery = cleanString(req.params.code, 40);
    const code = rawQuery.toUpperCase();
    const digits = rawQuery.replace(/[^0-9]/g, '');

    if (!code) {
      res.status(400).json({ error: 'กรุณาระบุรหัสการจอง หรือเบอร์โทรศัพท์' });
      return;
    }

    const store = readStore();
    const matched = (store.reservations ?? []).filter((r) => {
      if (r.reservationCode.toUpperCase() === code) return true;
      if (digits.length >= 8) {
        return r.customerPhone.replace(/[^0-9]/g, '') === digits;
      }
      return false;
    });

    if (matched.length === 0) {
      res.status(404).json({ error: `ไม่พบรายการจองโต๊ะที่ตรงกับ "${rawQuery}"` });
      return;
    }

    res.json({
      reservation: matched[0],
      reservations: matched,
    });
  });

  // --- Website Export Endpoints (สำหรับดาวน์โหลดไฟล์เว็บส่งงาน / อัปโหลดขึ้น GitHub) ---
  app.get('/api/export/github-index', (_req, res) => {
    const store = readStore();
    const html = buildStandaloneHtml(store, process.cwd(), 'relative');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
    res.send(html);
  });

  app.get('/api/export/github-index-light', (_req, res) => {
    const store = readStore();
    const html = buildStandaloneHtml(store, process.cwd(), 'relative');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
    res.send(html);
  });

  app.get('/api/export/standalone-html', (_req, res) => {
    const store = readStore();
    const html = buildStandaloneHtml(store, process.cwd());
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="CROWNLINE-Website-Submit.html"'
    );
    res.send(html);
  });

  app.get('/api/export/github-zip', (_req, res) => {
    const store = readStore();
    const zipBuffer = collectGithubRepoZip(process.cwd(), store);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="CROWNLINE-GitHub-Pages.zip"'
    );
    res.send(zipBuffer);
  });

  app.get('/api/export/project-zip', (_req, res) => {
    const store = readStore();
    const zipBuffer = collectProjectZip(process.cwd(), store);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="CROWNLINE-Fullstack-Project.zip"'
    );
    res.send(zipBuffer);
  });

  app.get('/api/export/source-files', (_req, res) => {
    const store = readStore();
    const files = getExportableSourceFiles(process.cwd(), store);
    res.json({ files });
  });

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/auth-status', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
    const adminRecord = readAdminRecord();
    const token = getBearerToken(req);
    res.json({
      configuredViaEnv: envPasscode.length > 0,
      claimed: adminRecord !== null,
      authenticated: verifyToken(token),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
    if (envPasscode.length > 0) {
      res.status(409).json({ error: 'รหัสผ่านผู้ดูแลระบบถูกตั้งค่าไว้ผ่านระบบแล้ว' });
      return;
    }
    const existing = readAdminRecord();
    if (existing) {
      res.status(409).json({ error: 'รหัสผ่านผู้ดูแลระบบถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบ' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    writeAdminRecord({
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });

    const token = signToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'กรุณากรอกรหัสผ่าน' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
    if (envPasscode.length > 0) {
      if (!verifyConstantTime(password, envPasscode)) {
        res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });
        return;
      }
      res.json({ token: signToken() });
      return;
    }

    const adminRecord = readAdminRecord();
    if (!adminRecord) {
      res.status(400).json({ error: 'ยังไม่ได้ตั้งรหัสผ่านผู้ดูแลระบบ' });
      return;
    }

    const candidateHash = hashPassword(password, adminRecord.salt);
    if (!verifyConstantTime(candidateHash, adminRecord.hash)) {
      res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });
      return;
    }

    res.json({ token: signToken() });
  });

  // --- Protected Admin Endpoints ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      products: store.products,
      orders: store.orders,
      settings: store.settings,
    });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanString(body.name, 120);
    const subtitle = cleanString(body.subtitle, 160);
    const sku = cleanString(body.sku, 40) || `CL-${crypto.randomInt(100, 999)}`;
    const category = body.category as ProductCategory;
    const fabric = cleanString(body.fabric, 100) || 'Micro-Sport Dry-Fit 180gsm';
    const silhouette = body.silhouette as ShirtSilhouette;
    const price = Number(body.price);
    const compareAtPrice = body.compareAtPrice ? Number(body.compareAtPrice) : undefined;
    const allowCustomPrint = Boolean(body.allowCustomPrint);
    const customPrintFee = Math.max(0, Math.min(1000, Number(body.customPrintFee) || 0));
    const featured = Boolean(body.featured);
    const active = body.active !== undefined ? Boolean(body.active) : true;
    const tag = cleanString(body.tag, 40) || undefined;
    const description = cleanString(body.description, 1000);

    if (!name || !VALID_CATEGORIES.includes(category) || !VALID_SILHOUETTES.includes(silhouette)) {
      res.status(400).json({ error: 'กรุณากรอกข้อมูลสินค้า หมวดหมู่ และทรงเสื้อให้ถูกต้อง' });
      return;
    }
    if (!Number.isFinite(price) || price < 1 || price > 100000) {
      res.status(400).json({ error: 'ราคาสินค้าต้องอยู่ระหว่าง 1 - 100,000 บาท' });
      return;
    }

    const rawColorways = Array.isArray(body.colorways) ? body.colorways : [];
    const colorways = rawColorways
      .slice(0, 6)
      .map((cw, idx) => {
        const obj = (cw ?? {}) as Record<string, unknown>;
        return {
          id: cleanString(obj.id, 40) || `cw-${idx + 1}`,
          name: cleanString(obj.name, 60) || `สีชุดที่ ${idx + 1}`,
          primaryColor: isValidHexColor(obj.primaryColor) ? obj.primaryColor : '#141518',
          secondaryColor: isValidHexColor(obj.secondaryColor) ? obj.secondaryColor : '#F97316',
          accentColor: isValidHexColor(obj.accentColor) ? obj.accentColor : '#FFFFFF',
        };
      });

    if (colorways.length === 0) {
      colorways.push({
        id: 'cw-default',
        name: 'Obsidian Blaze',
        primaryColor: '#141518',
        secondaryColor: '#F97316',
        accentColor: '#FFFFFF',
      });
    }

    const rawStock = (body.stockBySize ?? {}) as Record<string, unknown>;
    const stockBySize = {} as Record<ShirtSize, number>;
    for (const s of VALID_SIZES) {
      const n = Number(rawStock[s] ?? 15);
      stockBySize[s] = Number.isFinite(n) && n >= 0 ? Math.min(9999, Math.floor(n)) : 0;
    }

    const product: ShirtProduct = {
      id: `prod-${crypto.randomUUID()}`,
      sku,
      brand: cleanString(body.brand, 60) || 'CROWNLINE',
      name,
      subtitle,
      category,
      fabric,
      price: Math.round(price),
      compareAtPrice:
        compareAtPrice && Number.isFinite(compareAtPrice) && compareAtPrice > price
          ? Math.round(compareAtPrice)
          : undefined,
      silhouette,
      colorways,
      stockBySize,
      allowCustomPrint,
      customPrintFee: Math.round(customPrintFee),
      featured,
      active,
      tag,
      mediaKey:
        cleanString(body.mediaKey, 60) ||
        (cleanString(body.brand, 60) === 'Polo Ralph Lauren'
          ? 'polo_rl_collection'
          : 'crownline_lookbook'),
      description,
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.products.unshift(product);
    writeStore(store);

    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const store = readStore();
    const index = store.products.findIndex((p) => p.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'ไม่พบสินค้านี้ในระบบ' });
      return;
    }

    const existing = store.products[index];
    const body = req.body as Record<string, unknown>;

    const name = cleanString(body.name, 120) || existing.name;
    const subtitle =
      body.subtitle !== undefined ? cleanString(body.subtitle, 160) : existing.subtitle;
    const sku = cleanString(body.sku, 40) || existing.sku;
    const category = VALID_CATEGORIES.includes(body.category as ProductCategory)
      ? (body.category as ProductCategory)
      : existing.category;
    const fabric = cleanString(body.fabric, 100) || existing.fabric;
    const silhouette = VALID_SILHOUETTES.includes(body.silhouette as ShirtSilhouette)
      ? (body.silhouette as ShirtSilhouette)
      : existing.silhouette;
    const price =
      body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) > 0
        ? Math.round(Number(body.price))
        : existing.price;

    const rawStock = (body.stockBySize ?? existing.stockBySize) as Record<string, unknown>;
    const stockBySize = {} as Record<ShirtSize, number>;
    for (const s of VALID_SIZES) {
      const n = Number(rawStock[s] ?? existing.stockBySize[s] ?? 0);
      stockBySize[s] = Number.isFinite(n) && n >= 0 ? Math.min(9999, Math.floor(n)) : 0;
    }

    let colorways = existing.colorways;
    if (Array.isArray(body.colorways) && body.colorways.length > 0) {
      colorways = body.colorways.slice(0, 6).map((cw, idx) => {
        const obj = (cw ?? {}) as Record<string, unknown>;
        return {
          id: cleanString(obj.id, 40) || `cw-${idx + 1}`,
          name: cleanString(obj.name, 60) || `สีชุดที่ ${idx + 1}`,
          primaryColor: isValidHexColor(obj.primaryColor) ? obj.primaryColor : '#141518',
          secondaryColor: isValidHexColor(obj.secondaryColor) ? obj.secondaryColor : '#F97316',
          accentColor: isValidHexColor(obj.accentColor) ? obj.accentColor : '#FFFFFF',
        };
      });
    }

    const updated: ShirtProduct = {
      ...existing,
      sku,
      brand: body.brand !== undefined ? cleanString(body.brand, 60) || existing.brand : existing.brand,
      name,
      subtitle,
      category,
      fabric,
      silhouette,
      price,
      compareAtPrice:
        body.compareAtPrice !== undefined
          ? Number(body.compareAtPrice) > price
            ? Math.round(Number(body.compareAtPrice))
            : undefined
          : existing.compareAtPrice,
      colorways,
      stockBySize,
      allowCustomPrint:
        body.allowCustomPrint !== undefined
          ? Boolean(body.allowCustomPrint)
          : existing.allowCustomPrint,
      customPrintFee:
        body.customPrintFee !== undefined
          ? Math.max(0, Math.min(1000, Math.round(Number(body.customPrintFee) || 0)))
          : existing.customPrintFee,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      active: body.active !== undefined ? Boolean(body.active) : existing.active,
      tag: body.tag !== undefined ? cleanString(body.tag, 40) || undefined : existing.tag,
      mediaKey:
        body.mediaKey !== undefined
          ? cleanString(body.mediaKey, 60) || existing.mediaKey
          : existing.mediaKey,
      description:
        body.description !== undefined
          ? cleanString(body.description, 1000)
          : existing.description,
    };

    store.products[index] = updated;
    writeStore(store);

    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const store = readStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length === before) {
      res.status(404).json({ error: 'ไม่พบสินค้าที่ต้องการลบ' });
      return;
    }
    writeStore(store);
    res.json({ success: true });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const body = req.body as Record<string, unknown>;
    const status = body.status as OrderStatus | undefined;
    const trackingNumber =
      body.trackingNumber !== undefined ? cleanString(body.trackingNumber, 60) : undefined;

    const store = readStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'ไม่พบคำสั่งซื้อ' });
      return;
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        res.status(400).json({ error: 'สถานะคำสั่งซื้อไม่ถูกต้อง' });
        return;
      }
      order.status = status;
    }
    if (trackingNumber !== undefined) {
      order.trackingNumber = trackingNumber;
    }
    order.updatedAt = new Date().toISOString();
    writeStore(store);

    res.json({ order });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const store = readStore();

    const freeThreshold = Number(body.freeShippingThreshold);
    const shipFee = Number(body.shippingFee);

    store.settings = {
      brandName: cleanString(body.brandName, 60) || store.settings.brandName,
      tagline: cleanString(body.tagline, 140) || store.settings.tagline,
      announcementText:
        body.announcementText !== undefined
          ? cleanString(body.announcementText, 240)
          : store.settings.announcementText,
      freeShippingThreshold:
        Number.isFinite(freeThreshold) && freeThreshold >= 0
          ? Math.round(freeThreshold)
          : store.settings.freeShippingThreshold,
      shippingFee:
        Number.isFinite(shipFee) && shipFee >= 0
          ? Math.round(shipFee)
          : store.settings.shippingFee,
      promptPayId: cleanString(body.promptPayId, 40) || store.settings.promptPayId,
      contactLine: cleanString(body.contactLine, 60) || store.settings.contactLine,
      contactPhone: cleanString(body.contactPhone, 40) || store.settings.contactPhone,
      publicUrl:
        body.publicUrl !== undefined
          ? cleanString(body.publicUrl, 240)
          : store.settings.publicUrl,
    };

    writeStore(store);
    res.json({ settings: store.settings });
  });

  // --- Protected Admin Lounge / Bar Menu / Table & Reservation Endpoints ---
  app.get('/api/admin/lounge', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      barMenu: store.barMenu ?? [],
      tables: store.tables ?? [],
      reservations: store.reservations ?? [],
    });
  });

  app.post('/api/admin/bar-menu', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanString(body.name, 120);
    const nameEn = cleanString(body.nameEn, 120) || name;
    const category = body.category as BarCategory;
    const price = Number(body.price);
    const costPrice = body.costPrice !== undefined && body.costPrice !== '' ? Number(body.costPrice) : undefined;
    const volume = cleanString(body.volume, 60) || '1 แก้ว';
    const abv = cleanString(body.abv, 20) || undefined;
    const sku = cleanString(body.sku, 32) || `BAR-${crypto.randomInt(100, 999)}`;
    const mediaKeyRaw = cleanString(body.mediaKey, 40) as BarMenuItem['mediaKey'];
    const mediaKey: BarMenuItem['mediaKey'] = VALID_MEDIA_KEYS.includes(mediaKeyRaw)
      ? mediaKeyRaw
      : category === 'อาหารและกับแกล้ม'
        ? 'bar_food'
        : category === 'วิสกี้ & เหล้าขวด' || category === 'ไวน์ & สปาร์กลิง'
          ? 'whiskey'
          : 'cocktails';
    const stockQty = Math.max(0, Math.min(9999, Math.floor(Number(body.stockQty ?? 30) || 0)));

    if (!name || !VALID_BAR_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'กรุณากรอกชื่อเมนูและเลือกหมวดหมู่ให้ถูกต้อง' });
      return;
    }
    if (!Number.isFinite(price) || price < 1 || price > 250000) {
      res.status(400).json({ error: 'ราคาเมนูไม่ถูกต้อง' });
      return;
    }

    const item: BarMenuItem = {
      id: `bar-${crypto.randomUUID()}`,
      sku,
      name,
      nameEn,
      category,
      price: Math.round(price),
      costPrice:
        costPrice !== undefined && Number.isFinite(costPrice) && costPrice >= 0
          ? Math.round(costPrice)
          : undefined,
      volume,
      abv,
      description: cleanString(body.description, 600),
      tastingNotes: cleanString(body.tastingNotes, 140) || undefined,
      mediaKey,
      stockQty,
      available: body.available !== undefined ? Boolean(body.available) : true,
      featured: Boolean(body.featured),
      tag: cleanString(body.tag, 40) || undefined,
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.barMenu = [item, ...(store.barMenu ?? [])];
    writeStore(store);

    res.status(201).json({ item });
  });

  app.put('/api/admin/bar-menu/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const store = readStore();
    const list = store.barMenu ?? [];
    const idx = list.findIndex((b) => b.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบเมนูนี้ในระบบ' });
      return;
    }
    const existing = list[idx];
    const body = req.body as Record<string, unknown>;
    const nextMedia = cleanString(body.mediaKey, 40) as BarMenuItem['mediaKey'];

    const updated: BarMenuItem = {
      ...existing,
      sku: cleanString(body.sku, 32) || existing.sku,
      name: cleanString(body.name, 120) || existing.name,
      nameEn: cleanString(body.nameEn, 120) || existing.nameEn,
      category: VALID_BAR_CATEGORIES.includes(body.category as BarCategory)
        ? (body.category as BarCategory)
        : existing.category,
      price:
        body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) > 0
          ? Math.round(Number(body.price))
          : existing.price,
      costPrice:
        body.costPrice !== undefined
          ? body.costPrice === '' || body.costPrice === null
            ? undefined
            : Math.max(0, Math.round(Number(body.costPrice) || 0))
          : existing.costPrice,
      volume: body.volume !== undefined ? cleanString(body.volume, 60) || existing.volume : existing.volume,
      abv: body.abv !== undefined ? cleanString(body.abv, 20) || undefined : existing.abv,
      description:
        body.description !== undefined ? cleanString(body.description, 600) : existing.description,
      tastingNotes:
        body.tastingNotes !== undefined
          ? cleanString(body.tastingNotes, 140) || undefined
          : existing.tastingNotes,
      mediaKey: VALID_MEDIA_KEYS.includes(nextMedia) ? nextMedia : existing.mediaKey,
      stockQty:
        body.stockQty !== undefined && Number.isFinite(Number(body.stockQty))
          ? Math.max(0, Math.min(9999, Math.floor(Number(body.stockQty))))
          : existing.stockQty,
      available: body.available !== undefined ? Boolean(body.available) : existing.available,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      tag: body.tag !== undefined ? cleanString(body.tag, 40) || undefined : existing.tag,
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    store.barMenu = list;
    writeStore(store);

    res.json({ item: updated });
  });

  app.delete('/api/admin/bar-menu/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const store = readStore();
    const list = store.barMenu ?? [];
    const next = list.filter((b) => b.id !== id);
    if (next.length === list.length) {
      res.status(404).json({ error: 'ไม่พบเมนูที่ต้องการลบ' });
      return;
    }
    store.barMenu = next;
    writeStore(store);
    res.json({ success: true });
  });

  app.patch('/api/admin/tables/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const body = req.body as Record<string, unknown>;
    const store = readStore();
    const tables = store.tables ?? [];
    const table = tables.find((t) => t.id === id);
    if (!table) {
      res.status(404).json({ error: 'ไม่พบโต๊ะที่ระบุ' });
      return;
    }
    if (body.status !== undefined) {
      const status = body.status as TableStatus;
      if (!VALID_TABLE_STATUSES.includes(status)) {
        res.status(400).json({ error: 'สถานะโต๊ะไม่ถูกต้อง' });
        return;
      }
      table.status = status;
    }
    if (body.minSpend !== undefined && Number.isFinite(Number(body.minSpend))) {
      table.minSpend = Math.max(0, Math.round(Number(body.minSpend)));
    }
    store.tables = tables;
    writeStore(store);
    res.json({ table });
  });

  app.patch('/api/admin/reservations/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const body = req.body as Record<string, unknown>;
    const store = readStore();
    const reservations = store.reservations ?? [];
    const reservation = reservations.find((r) => r.id === id);
    if (!reservation) {
      res.status(404).json({ error: 'ไม่พบรายการจองโต๊ะนี้' });
      return;
    }
    if (body.status !== undefined) {
      const status = body.status as ReservationStatus;
      if (!VALID_RESERVATION_STATUSES.includes(status)) {
        res.status(400).json({ error: 'สถานะการจองไม่ถูกต้อง' });
        return;
      }
      reservation.status = status;
      // Sync live table indicator status thoughtfully
      const table = (store.tables ?? []).find((t) => t.id === reservation.tableId);
      if (table && table.status !== 'maintenance') {
        if (status === 'seated') table.status = 'occupied';
        else if (status === 'confirmed') table.status = 'reserved';
        else if (status === 'completed' || status === 'cancelled') table.status = 'available';
      }
    }
    if (body.note !== undefined) {
      reservation.note = cleanString(body.note, 300) || undefined;
    }
    reservation.updatedAt = new Date().toISOString();
    store.reservations = reservations;
    writeStore(store);
    res.json({ reservation, tables: store.tables });
  });

  app.delete('/api/admin/reservations/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const store = readStore();
    const list = store.reservations ?? [];
    const next = list.filter((r) => r.id !== id);
    if (next.length === list.length) {
      res.status(404).json({ error: 'ไม่พบรายการจองที่ต้องการลบ' });
      return;
    }
    store.reservations = next;
    writeStore(store);
    res.json({ success: true });
  });

  // Vite dev middleware vs Production static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CROWNLINE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CROWNLINE server:', err);
  process.exit(1);
});
