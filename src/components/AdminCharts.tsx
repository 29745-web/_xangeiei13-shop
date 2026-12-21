import React from 'react';
import type { ExpenseRecord, Order, OrderStatus, ProductCategory, ShirtProduct } from '../types';
import { EXPENSE_CATEGORIES, ORDER_STATUS_LABELS } from '../types';

interface RevenueChartProps {
  orders: Order[];
  expenses: ExpenseRecord[];
}

export const RevenueTrendChart: React.FC<RevenueChartProps> = ({ orders, expenses }) => {
  // Build last 7 days buckets (Thai short labels)
  const days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - idx));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
    return { key, label, revenue: 0, expense: 0, count: 0 };
  });

  const dayMap = new Map(days.map((d) => [d.key, d]));

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    const key = order.createdAt.slice(0, 10);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.revenue += order.total;
      bucket.count += 1;
    }
  }

  for (const exp of expenses) {
    const key = exp.createdAt.slice(0, 10);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.expense += exp.amount;
    }
  }

  const maxVal = Math.max(
    1000,
    ...days.map((d) => Math.max(d.revenue, d.expense))
  );

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            กราฟยอดขายและรายจ่าย 7 วันล่าสุด
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            เปรียบเทียบรายรับจากออเดอร์จริงกับค่าใช้จ่ายรายวัน
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600" />
            รายรับ (฿)
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            รายจ่าย (฿)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-48 pt-6 pb-1 px-1 border-b border-slate-100">
        {days.map((d) => {
          const revHeight = Math.max(6, Math.round((d.revenue / maxVal) * 100));
          const expHeight = d.expense > 0 ? Math.max(6, Math.round((d.expense / maxVal) * 100)) : 2;
          return (
            <div key={d.key} className="flex flex-col items-center h-full justify-end group relative">
              {/* Hover tooltip */}
              <div className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none absolute -top-8 z-10 bg-slate-900 text-white text-[10px] font-mono-num px-2 py-1 rounded-md whitespace-nowrap shadow-md">
                รับ ฿{d.revenue.toLocaleString()} · จ่าย ฿{d.expense.toLocaleString()}
              </div>
              <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-full">
                <div
                  className="w-3 sm:w-5 rounded-t-md bg-gradient-to-t from-indigo-600 to-violet-500 transition-all duration-300"
                  style={{ height: `${d.revenue > 0 ? revHeight : 4}%`, opacity: d.revenue > 0 ? 1 : 0.2 }}
                />
                <div
                  className="w-2 sm:w-3.5 rounded-t-md bg-gradient-to-t from-rose-500 to-amber-400 transition-all duration-300"
                  style={{ height: `${expHeight}%`, opacity: d.expense > 0 ? 1 : 0.15 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-2 sm:gap-4 pt-2.5 text-center">
        {days.map((d) => (
          <div key={d.key}>
            <p className="text-[11px] font-medium text-slate-600 truncate">{d.label}</p>
            <p className="text-[10px] font-mono-num text-indigo-600 font-semibold">
              {d.revenue > 0 ? `฿${d.revenue.toLocaleString()}` : '-'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

interface CategoryChartProps {
  products: ShirtProduct[];
  orders: Order[];
}

const CATEGORY_COLORS: Record<ProductCategory, { bar: string; badge: string; dot: string }> = {
  'เสื้อโปโล': {
    bar: 'from-indigo-500 to-blue-500',
    badge: 'bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  'เสื้อยืดสตรีท': {
    bar: 'from-orange-500 to-amber-500',
    badge: 'bg-orange-50 text-orange-700',
    dot: 'bg-orange-500',
  },
  'เสื้อกีฬา': {
    bar: 'from-emerald-500 to-teal-500',
    badge: 'bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  'เสื้อฮู้ดดี้': {
    bar: 'from-violet-500 to-purple-500',
    badge: 'bg-violet-50 text-violet-700',
    dot: 'bg-violet-500',
  },
};

export const CategoryBreakdownCard: React.FC<CategoryChartProps> = ({ products, orders }) => {
  const categories: ProductCategory[] = [
    'เสื้อโปโล',
    'เสื้อยืดสตรีท',
    'เสื้อกีฬา',
    'เสื้อฮู้ดดี้',
  ];

  const productCategoryMap = new Map(products.map((p) => [p.id, p.category]));
  const salesByCategory: Record<ProductCategory, { qty: number; revenue: number; stock: number }> = {
    'เสื้อโปโล': { qty: 0, revenue: 0, stock: 0 },
    'เสื้อยืดสตรีท': { qty: 0, revenue: 0, stock: 0 },
    'เสื้อกีฬา': { qty: 0, revenue: 0, stock: 0 },
    'เสื้อฮู้ดดี้': { qty: 0, revenue: 0, stock: 0 },
  };

  for (const p of products) {
    const totalStock = Object.values(p.stockBySize).reduce((s, n) => s + n, 0);
    if (salesByCategory[p.category]) {
      salesByCategory[p.category].stock += totalStock;
    }
  }

  for (const ord of orders) {
    if (ord.status === 'cancelled') continue;
    for (const item of ord.items) {
      const cat = productCategoryMap.get(item.productId) ?? 'เสื้อโปโล';
      if (salesByCategory[cat]) {
        salesByCategory[cat].qty += item.quantity;
        salesByCategory[cat].revenue += item.unitPrice * item.quantity;
      }
    }
  }

  const maxRev = Math.max(
    1,
    ...categories.map((c) => salesByCategory[c].revenue || salesByCategory[c].stock)
  );

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900">สัดส่วนหมวดหมู่สินค้า & ยอดขาย</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          แยกตามประเภทเสื้อผ้าและจำนวนสต็อกคงเหลือ
        </p>
      </div>

      <div className="space-y-3.5">
        {categories.map((cat) => {
          const stat = salesByCategory[cat];
          const metric = stat.revenue > 0 ? stat.revenue : stat.stock;
          const pct = Math.min(100, Math.max(8, Math.round((metric / maxRev) * 100)));
          const theme = CATEGORY_COLORS[cat];
          return (
            <div key={cat} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                  <span className={`w-2 h-2 rounded-full ${theme.dot}`} />
                  {cat}
                </span>
                <div className="flex items-center gap-2 font-mono-num">
                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${theme.badge}`}>
                    ขาย {stat.qty} ตัว · ฿{stat.revenue.toLocaleString()}
                  </span>
                  <span className="text-slate-500 text-[11px]">สต็อก {stat.stock}</span>
                </div>
              </div>
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${theme.bar} transition-all duration-300`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface OrderStatusStripProps {
  orders: Order[];
}

const STATUS_THEMES: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  producing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  shipped: 'bg-sky-50 text-sky-800 border-sky-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const OrderStatusDistribution: React.FC<OrderStatusStripProps> = ({ orders }) => {
  const statuses: OrderStatus[] = ['pending', 'producing', 'shipped', 'completed', 'cancelled'];
  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between mb-3.5">
        <h3 className="text-sm font-bold text-slate-900">สถานะคำสั่งซื้อทั้งหมด</h3>
        <span className="text-xs font-mono-num text-slate-500">
          รวม {orders.length} ออเดอร์
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {statuses.map((st) => {
          const count = orders.filter((o) => o.status === st).length;
          return (
            <div
              key={st}
              className={`rounded-xl border px-3.5 py-3 flex flex-col justify-between ${STATUS_THEMES[st]}`}
            >
              <span className="text-[11px] font-semibold">{ORDER_STATUS_LABELS[st]}</span>
              <span className="text-2xl font-bold font-mono-num mt-1">{count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ExpenseBreakdownBars: React.FC<{ expenses: ExpenseRecord[] }> = ({ expenses }) => {
  const palette = [
    'from-rose-500 to-pink-500',
    'from-amber-500 to-orange-500',
    'from-sky-500 to-cyan-500',
    'from-violet-500 to-indigo-500',
    'from-emerald-500 to-teal-500',
  ];

  const totalExp = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">โครงสร้างค่าใช้จ่ายแยกตามหมวด</h3>
        <span className="text-xs font-mono-num font-bold text-rose-600">
          รวม ฿{totalExp.toLocaleString()}
        </span>
      </div>
      <div className="space-y-3">
        {EXPENSE_CATEGORIES.map((cat, idx) => {
          const sum = expenses
            .filter((e) => e.category === cat)
            .reduce((s, e) => s + e.amount, 0);
          const pct = totalExp > 0 ? Math.round((sum / totalExp) * 100) : 0;
          return (
            <div key={cat} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">{cat}</span>
                <span className="font-mono-num font-semibold text-slate-900">
                  ฿{sum.toLocaleString()} ({pct}%)
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${palette[idx % palette.length]}`}
                  style={{ width: `${sum > 0 ? Math.max(4, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
