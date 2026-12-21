import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  Wine,
  CalendarCheck,
  Users,
  X,
  Check,
  Lock,
} from 'lucide-react';
import {
  BAR_CATEGORIES,
  RESERVATION_STATUS_LABELS,
  TABLE_STATUS_LABELS,
  type BarCategory,
  type BarMenuItem,
  type LoungeTable,
  type ReservationStatus,
  type TableReservation,
  type TableStatus,
} from '../types';
import { GENERATED_MEDIA, resolveMediaUrl } from '../assets/generatedMedia';

interface AdminBarMenuPanelProps {
  barMenu: BarMenuItem[];
  localToken: string;
  onRefresh: () => Promise<void>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const DEFAULT_BAR_FORM = {
  id: '',
  sku: '',
  name: '',
  nameEn: '',
  category: 'ค็อกเทลซิกเนเจอร์' as BarCategory,
  price: 290,
  costPrice: 95,
  volume: '150 ml',
  abv: '',
  description: '',
  tastingNotes: '',
  mediaKey: 'cocktails' as BarMenuItem['mediaKey'],
  stockQty: 30,
  available: true,
  featured: false,
  tag: '',
};

export const AdminBarMenuPanel: React.FC<AdminBarMenuPanelProps> = ({
  barMenu,
  localToken,
  onRefresh,
  onNotice,
  onError,
}) => {
  const [catFilter, setCatFilter] = useState<'ทั้งหมด' | BarCategory>('ทั้งหมด');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(DEFAULT_BAR_FORM);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return barMenu.filter((item) => {
      const matchCat = catFilter === 'ทั้งหมด' || item.category === catFilter;
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [barMenu, catFilter, search]);

  const lowStockCount = barMenu.filter((i) => i.stockQty <= 10).length;
  const availableCount = barMenu.filter((i) => i.available).length;

  const openCreate = () => {
    setForm(DEFAULT_BAR_FORM);
    setShowForm(true);
  };

  const openEdit = (item: BarMenuItem) => {
    setForm({
      id: item.id,
      sku: item.sku,
      name: item.name,
      nameEn: item.nameEn,
      category: item.category,
      price: item.price,
      costPrice: item.costPrice ?? 0,
      volume: item.volume,
      abv: item.abv ?? '',
      description: item.description,
      tastingNotes: item.tastingNotes ?? '',
      mediaKey: item.mediaKey,
      stockQty: item.stockQty,
      available: item.available,
      featured: item.featured,
      tag: item.tag ?? '',
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localToken) {
      onError('กรุณาปลดล็อกโหมดจัดการร้านด้วยรหัสผ่านแอดมินก่อนแก้ไขเมนูบาร์');
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/admin/bar-menu/${form.id}` : '/api/admin/bar-menu';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        onError(data.error ?? 'บันทึกเมนูไม่สำเร็จ');
        return;
      }
      onNotice(isEdit ? 'อัปเดตเมนูบาร์เรียบร้อยแล้ว' : 'เพิ่มเมนูบาร์ใหม่เรียบร้อยแล้ว');
      setShowForm(false);
      await onRefresh();
    } catch {
      onError('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async (item: BarMenuItem) => {
    if (!localToken) {
      onError('กรุณาปลดล็อกโหมดจัดการร้านด้วยรหัสผ่านแอดมินก่อนแก้ไขเมนูบาร์');
      return;
    }
    try {
      const res = await fetch(`/api/admin/bar-menu/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify({ available: !item.available }),
      });
      if (res.ok) {
        onNotice(
          !item.available ? `เปิดขาย "${item.name}" แล้ว` : `ปิดพัก "${item.name}" ชั่วคราวแล้ว`
        );
        await onRefresh();
      }
    } catch {
      onError('ไม่สามารถเปลี่ยนสถานะเมนูได้');
    }
  };

  const handleDelete = async (item: BarMenuItem) => {
    if (!localToken) {
      onError('กรุณาปลดล็อกโหมดจัดการร้านด้วยรหัสผ่านแอดมินก่อนลบเมนูบาร์');
      return;
    }
    try {
      const res = await fetch(`/api/admin/bar-menu/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localToken}` },
      });
      if (res.ok) {
        onNotice(`ลบเมนู "${item.name}" แล้ว`);
        await onRefresh();
      }
    } catch {
      onError('ไม่สามารถลบเมนูได้');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Wine className="w-5 h-5 text-amber-400" />
            <span>จัดการเมนูร้านเหล้า ค็อกเทล &amp; กับแกล้ม</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            ทั้งหมด <span className="font-mono-num text-white">{barMenu.length}</span> รายการ · เปิดขาย{' '}
            <span className="font-mono-num text-emerald-400">{availableCount}</span> · ใกล้หมด{' '}
            <span className="font-mono-num text-amber-400">{lowStockCount}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>รีเฟรช</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#110D09] bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มเมนูใหม่</span>
          </button>
        </div>
      </div>

      {!localToken && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            กำลังดูข้อมูลจากเซิร์ฟเวอร์แบบอ่านอย่างเดียว — หากต้องการแก้ไข/เพิ่มเมนูบาร์
            กรุณาเข้าสู่ระบบด้วยโหมดรหัสผ่านแอดมินร้าน
          </span>
        </div>
      )}

      {/* Search & Category Tabs */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl w-fit max-w-full overflow-x-auto">
          {(['ทั้งหมด', ...BAR_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                catFilter === cat
                  ? 'bg-amber-400 text-[#120D08] font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อเมนู หรือรหัส SKU..."
            className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-slate-900 border border-slate-700 text-white rounded-lg focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Add / Edit Inline Drawer Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {form.id ? 'แก้ไขเมนูบาร์' : 'เพิ่มเมนูบาร์ / อาหารใหม่'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              placeholder="ชื่อเมนู (ภาษาไทย) *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            />
            <input
              placeholder="ชื่อภาษาอังกฤษ"
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as BarCategory })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            >
              {BAR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.mediaKey}
              onChange={(e) =>
                setForm({ ...form, mediaKey: e.target.value as BarMenuItem['mediaKey'] })
              }
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            >
              <option value="cocktails">รูป: ค็อกเทลซิกเนเจอร์</option>
              <option value="whiskey">รูป: วิสกี้ / เหล้าขวด</option>
              <option value="bar_food">รูป: อาหาร / ทาปาส</option>
              <option value="lounge_hero">รูป: บรรยากาศบาร์ / เบียร์</option>
            </select>

            <input
              type="number"
              min={1}
              required
              placeholder="ราคาขาย (฿)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num"
            />
            <input
              type="number"
              min={0}
              placeholder="ต้นทุน (฿)"
              value={form.costPrice}
              onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num"
            />
            <input
              placeholder="ปริมาณ (เช่น 150 ml / 700 ml)"
              value={form.volume}
              onChange={(e) => setForm({ ...form, volume: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            />
            <input
              type="number"
              min={0}
              placeholder="คงเหลือ (สต็อก)"
              value={form.stockQty}
              onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num"
            />

            <input
              placeholder="ABV (เช่น 40% หรือ 0%)"
              value={form.abv}
              onChange={(e) => setForm({ ...form, abv: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            />
            <input
              placeholder="Tasting notes / จุดเด่น"
              value={form.tastingNotes}
              onChange={(e) => setForm({ ...form, tastingNotes: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            />
            <input
              placeholder="ป้ายแนะนำ (เช่น ขายดี / ลิมิเต็ด)"
              value={form.tag}
              onChange={(e) => setForm({ ...form, tag: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
            />
            <input
              placeholder="SKU (ปล่อยว่างให้สร้างอัตโนมัติ)"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg font-mono-num"
            />
          </div>

          <textarea
            rows={2}
            placeholder="คำอธิบายเมนู"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(e) => setForm({ ...form, available: e.target.checked })}
                />
                <span>เปิดขายหน้าร้าน</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                <span>เมนูแนะนำ</span>
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-800 text-slate-200 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-[#120D08] rounded-lg cursor-pointer"
              >
                {saving ? 'กำลังบันทึก...' : 'บันทึกเมนู'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Table List */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">เมนู</th>
                <th className="py-3 px-4 font-semibold">หมวด</th>
                <th className="py-3 px-4 font-semibold">ราคาขาย / ต้นทุน</th>
                <th className="py-3 px-4 font-semibold">กำไร/หน่วย</th>
                <th className="py-3 px-4 font-semibold">คงเหลือ</th>
                <th className="py-3 px-4 font-semibold">สถานะ</th>
                <th className="py-3 px-4 font-semibold text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              {filtered.map((item) => {
                const margin =
                  item.costPrice !== undefined ? item.price - item.costPrice : undefined;
                const img = resolveMediaUrl(item.mediaKey, GENERATED_MEDIA.cocktails);
                return (
                  <tr key={item.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={img}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-9 rounded-lg object-cover border border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate max-w-[200px]">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {item.sku} · {item.volume}
                            {item.abv ? ` · ${item.abv}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-300">{item.category}</td>
                    <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                      <span className="text-white font-semibold">
                        ฿{item.price.toLocaleString()}
                      </span>
                      {item.costPrice !== undefined && (
                        <span className="text-slate-500">
                          {' '}
                          / ฿{item.costPrice.toLocaleString()}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-num whitespace-nowrap text-emerald-400">
                      {margin !== undefined ? `฿${margin.toLocaleString()}` : '-'}
                    </td>
                    <td
                      className={`py-3 px-4 font-mono-num font-semibold ${
                        item.stockQty <= 10 ? 'text-amber-400' : 'text-slate-200'
                      }`}
                    >
                      {item.stockQty}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleAvailable(item)}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border cursor-pointer ${
                          item.available
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {item.available ? 'เปิดขาย' : 'พักขาย'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="p-1.5 text-slate-300 hover:text-amber-400 cursor-pointer"
                        title="แก้ไข"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="p-1.5 text-slate-300 hover:text-red-400 cursor-pointer"
                        title="ลบ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface AdminReservationsPanelProps {
  tables: LoungeTable[];
  reservations: TableReservation[];
  localToken: string;
  onRefresh: () => Promise<void>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AdminReservationsPanel: React.FC<AdminReservationsPanelProps> = ({
  tables,
  reservations,
  localToken,
  onRefresh,
  onNotice,
  onError,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      const matchS = statusFilter === 'all' || r.status === statusFilter;
      const matchQ =
        !q ||
        r.reservationCode.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerPhone.toLowerCase().includes(q) ||
        r.tableCode.toLowerCase().includes(q);
      return matchS && matchQ;
    });
  }, [reservations, statusFilter, search]);

  const handleUpdateTableStatus = async (table: LoungeTable, nextStatus: TableStatus) => {
    if (!localToken) {
      onError('กรุณาเข้าสู่ระบบโหมดรหัสผ่านแอดมินร้านเพื่ออัปเดตสถานะโต๊ะ');
      return;
    }
    try {
      const res = await fetch(`/api/admin/tables/${table.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        onNotice(`เปลี่ยนสถานะโต๊ะ ${table.code} เป็น "${TABLE_STATUS_LABELS[nextStatus]}" แล้ว`);
        await onRefresh();
      }
    } catch {
      onError('ไม่สามารถอัปเดตสถานะโต๊ะได้');
    }
  };

  const handleUpdateReservationStatus = async (
    rsv: TableReservation,
    nextStatus: ReservationStatus
  ) => {
    if (!localToken) {
      onError('กรุณาเข้าสู่ระบบโหมดรหัสผ่านแอดมินร้านเพื่อจัดการการจองโต๊ะ');
      return;
    }
    try {
      const res = await fetch(`/api/admin/reservations/${rsv.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        onNotice(
          `อัปเดตการจอง ${rsv.reservationCode} เป็น "${RESERVATION_STATUS_LABELS[nextStatus]}" แล้ว`
        );
        await onRefresh();
      }
    } catch {
      onError('ไม่สามารถอัปเดตสถานะการจองได้');
    }
  };

  const handleDeleteReservation = async (rsv: TableReservation) => {
    if (!localToken) {
      onError('กรุณาเข้าสู่ระบบโหมดรหัสผ่านแอดมินร้านเพื่อลบการจอง');
      return;
    }
    try {
      const res = await fetch(`/api/admin/reservations/${rsv.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localToken}` },
      });
      if (res.ok) {
        onNotice(`ลบรายการจอง ${rsv.reservationCode} แล้ว`);
        await onRefresh();
      }
    } catch {
      onError('ไม่สามารถลบรายการจองได้');
    }
  };

  const tableStats = {
    available: tables.filter((t) => t.status === 'available').length,
    reserved: tables.filter((t) => t.status === 'reserved').length,
    occupied: tables.filter((t) => t.status === 'occupied').length,
    maintenance: tables.filter((t) => t.status === 'maintenance').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-amber-400" />
            <span>ผังโต๊ะ &amp; จัดการคิวจองโต๊ะร้านเหล้า</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-mono-num">
            ว่าง {tableStats.available} · จองแล้ว {tableStats.reserved} · มีลูกค้า{' '}
            {tableStats.occupied} · ปิดปรับปรุง {tableStats.maintenance}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>รีเฟรชข้อมูล</span>
        </button>
      </div>

      {!localToken && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            กำลังดูผังโต๊ะและรายการจองแบบอ่านอย่างเดียว — กดสลับมาโหมดรหัสผ่านแอดมินร้าน
            เพื่อกดยืนยันโต๊ะหรือเปลี่ยนสถานะได้
          </span>
        </div>
      )}

      {/* Live Table Control Grid */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-white">สถานะโต๊ะหน้าร้าน (ปรับสถานะได้ทันที)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {tables.map((t) => {
            const borderTone =
              t.status === 'available'
                ? 'border-emerald-500/30 bg-emerald-500/5'
                : t.status === 'reserved'
                  ? 'border-amber-500/30 bg-amber-500/5'
                  : t.status === 'occupied'
                    ? 'border-sky-500/30 bg-sky-500/5'
                    : 'border-red-500/30 bg-red-500/5';
            return (
              <div key={t.id} className={`p-3.5 rounded-xl border ${borderTone} space-y-2.5`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-num text-sm font-bold text-white">{t.code}</div>
                    <div className="text-[11px] text-slate-400">{t.zone}</div>
                  </div>
                  <span className="text-[11px] text-slate-300 inline-flex items-center gap-1 font-mono-num">
                    <Users className="w-3 h-3" />
                    {t.capacity}
                  </span>
                </div>
                <select
                  value={t.status}
                  onChange={(e) =>
                    void handleUpdateTableStatus(t, e.target.value as TableStatus)
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg cursor-pointer"
                >
                  {(Object.keys(TABLE_STATUS_LABELS) as TableStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {TABLE_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reservations Queue */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl w-fit max-w-full overflow-x-auto">
            {(['all', 'pending', 'confirmed', 'seated', 'completed', 'cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === st
                      ? 'bg-amber-400 text-[#120D08] font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'ทั้งหมด' : RESERVATION_STATUS_LABELS[st]}
                </button>
              )
            )}
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหา RSV-xxxx / ชื่อ / เบอร์..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-slate-900 border border-slate-700 text-white rounded-lg"
            />
          </div>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              ไม่พบรายการจองโต๊ะที่ตรงกับตัวกรอง
            </div>
          ) : (
            filtered.map((rsv) => (
              <div
                key={rsv.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-num text-sm font-bold text-amber-400">
                      {rsv.reservationCode}
                    </span>
                    <span className="text-sm font-semibold text-white">{rsv.customerName}</span>
                    <span className="text-xs text-slate-400 font-mono-num">
                      {rsv.customerPhone}
                    </span>
                    {rsv.occasion && (
                      <span className="text-[11px] text-amber-300">{rsv.occasion}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 font-mono-num">
                    <span>
                      โต๊ะ {rsv.tableCode} ({rsv.tableZone})
                    </span>
                    <span>·</span>
                    <span>{rsv.date}</span>
                    <span>·</span>
                    <span>{rsv.timeSlot} น.</span>
                    <span>·</span>
                    <span>{rsv.guestCount} ท่าน</span>
                  </div>
                  {rsv.note && <p className="text-xs text-slate-400">หมายเหตุ: {rsv.note}</p>}
                  {rsv.preOrderItems && rsv.preOrderItems.length > 0 && (
                    <div className="text-[11px] text-emerald-300 font-mono-num">
                      สั่งล่วงหน้า:{' '}
                      {rsv.preOrderItems.map((p) => `${p.name}×${p.quantity}`).join(', ')} (฿
                      {(rsv.totalPreOrder ?? 0).toLocaleString()})
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rsv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void handleUpdateReservationStatus(rsv, 'confirmed')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>ยืนยัน</span>
                    </button>
                  )}
                  <select
                    value={rsv.status}
                    onChange={(e) =>
                      void handleUpdateReservationStatus(
                        rsv,
                        e.target.value as ReservationStatus
                      )
                    }
                    className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 text-white rounded-lg cursor-pointer"
                  >
                    {(Object.keys(RESERVATION_STATUS_LABELS) as ReservationStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {RESERVATION_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleDeleteReservation(rsv)}
                    className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
                    title="ลบรายการจอง"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
