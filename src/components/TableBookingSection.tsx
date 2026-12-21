import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  Copy,
  Minus,
  Plus,
  Search,
  Trash2,
  Users,
  MapPin,
  Clock,
} from 'lucide-react';
import {
  LOUNGE_TIME_SLOTS,
  RESERVATION_STATUS_LABELS,
  TABLE_ZONES,
  type BookedSlotSummary,
  type LoungeTable,
  type PreOrderItem,
  type TableReservation,
  type TableZone,
} from '../types';

interface TableBookingSectionProps {
  tables: LoungeTable[];
  bookedSlots: BookedSlotSummary[];
  preOrderItems: PreOrderItem[];
  onUpdatePreOrderQty: (menuItemId: string, delta: number) => void;
  onRemovePreOrder: (menuItemId: string) => void;
  onReservationCreated: (reservation: TableReservation) => void;
}

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const TableBookingSection: React.FC<TableBookingSectionProps> = ({
  tables,
  bookedSlots,
  preOrderItems,
  onUpdatePreOrderQty,
  onRemovePreOrder,
  onReservationCreated,
}) => {
  const [activeTab, setActiveTab] = useState<'book' | 'lookup'>('book');
  const [selectedZone, setSelectedZone] = useState<'ทั้งหมด' | TableZone>('ทั้งหมด');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState<string>(LOUNGE_TIME_SLOTS[2]);
  const [guestCount, setGuestCount] = useState<number>(4);
  const [selectedTableId, setSelectedTableId] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [occasion, setOccasion] = useState('สังสรรค์กับเพื่อน');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedReservation, setConfirmedReservation] = useState<TableReservation | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResults, setLookupResults] = useState<TableReservation[]>([]);

  const bookedTableIdsForSlot = useMemo(() => {
    const set = new Set<string>();
    for (const slot of bookedSlots) {
      if (slot.date === date && slot.timeSlot === timeSlot) {
        set.add(slot.tableId);
      }
    }
    return set;
  }, [bookedSlots, date, timeSlot]);

  const visibleTables = useMemo(() => {
    return tables.filter((t) => selectedZone === 'ทั้งหมด' || t.zone === selectedZone);
  }, [tables, selectedZone]);

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? null;
  const preOrderTotal = preOrderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const availableCountForSlot = tables.filter(
    (t) => t.status !== 'maintenance' && !bookedTableIdsForSlot.has(t.id)
  ).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedTable) {
      setErrorMsg('กรุณาคลิกเลือกโต๊ะจากผังด้านซ้ายก่อนยืนยันการจอง');
      return;
    }
    if (bookedTableIdsForSlot.has(selectedTable.id)) {
      setErrorMsg(`โต๊ะ ${selectedTable.code} ถูกจองแล้วในช่วงเวลานี้ กรุณาเลือกโต๊ะอื่น`);
      return;
    }
    if (customerName.trim().length < 2) {
      setErrorMsg('กรุณากรอกชื่อผู้จอง');
      return;
    }
    if (customerPhone.replace(/[^0-9]/g, '').length < 8) {
      setErrorMsg('กรุณากรอกเบอร์โทรศัพท์ที่ติดต่อได้');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerContact: customerContact.trim() || undefined,
          guestCount,
          date,
          timeSlot,
          tableId: selectedTable.id,
          preOrderItems: preOrderItems.map((i) => ({
            menuItemId: i.menuItemId,
            quantity: i.quantity,
          })),
          occasion,
          note: note.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { reservation?: TableReservation; error?: string };
      if (!res.ok || !data.reservation) {
        setErrorMsg(data.error ?? 'ไม่สามารถบันทึกการจองได้ กรุณาลองใหม่');
        return;
      }

      setConfirmedReservation(data.reservation);
      onReservationCreated(data.reservation);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerContact('');
      setNote('');
      setSelectedTableId('');
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResults([]);
    const q = lookupQuery.trim();
    if (!q) {
      setLookupError('กรุณากรอกรหัสการจอง (เช่น RSV-2041) หรือเบอร์โทรศัพท์');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/reservations/track/${encodeURIComponent(q)}`);
      const data = (await res.json()) as {
        reservations?: TableReservation[];
        error?: string;
      };
      if (!res.ok || !data.reservations) {
        setLookupError(data.error ?? 'ไม่พบข้อมูลการจอง');
        return;
      }
      setLookupResults(data.reservations);
    } catch {
      setLookupError('ไม่สามารถเชื่อมต่อระบบตรวจสอบการจองได้');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const getReservationStatusBadge = (status: TableReservation['status']) => {
    switch (status) {
      case 'confirmed':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'seated':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
      case 'completed':
        return 'bg-stone-500/15 text-stone-300 border-stone-500/30';
      case 'cancelled':
        return 'bg-red-500/15 text-red-300 border-red-500/30';
      default:
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    }
  };

  return (
    <section
      id="table-booking"
      className="bg-[#14110E] text-stone-100 border-t border-b border-amber-500/15 py-16 sm:py-20"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">
              Table Reservation
            </p>
            <h2 className="text-3xl font-bold text-white text-balance">
              ผังโต๊ะและระบบจองโต๊ะออนไลน์
            </h2>
            <p className="text-sm text-stone-400 mt-1.5">
              เลือกวันที่ รอบเวลา และโซนที่ชอบ · โต๊ะว่างในรอบนี้{' '}
              <span className="font-mono-num text-amber-400 font-semibold">
                {availableCountForSlot}/{tables.length}
              </span>{' '}
              โต๊ะ
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-[#1D1814] border border-stone-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'book'
                  ? 'bg-amber-400 text-[#120D08]'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              จองโต๊ะใหม่
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lookup')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'lookup'
                  ? 'bg-amber-400 text-[#120D08]'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              เช็กสถานะการจอง
            </button>
          </div>
        </div>

        {activeTab === 'lookup' ? (
          <div className="max-w-2xl bg-[#1A1612] border border-stone-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="กรอกรหัสจอง เช่น RSV-2041 หรือเบอร์โทรศัพท์"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#120F0C] border border-stone-700 text-white placeholder-stone-500 rounded-lg focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={lookupLoading}
                className="px-5 py-2.5 text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-[#120D08] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {lookupLoading ? 'กำลังค้นหา...' : 'ค้นหารายการจอง'}
              </button>
            </form>

            {lookupError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3.5 py-2.5">
                {lookupError}
              </p>
            )}

            {lookupResults.length > 0 && (
              <div className="space-y-4">
                {lookupResults.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-xl bg-[#120F0C] border border-stone-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-base font-bold text-amber-400">
                          {r.reservationCode}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${getReservationStatusBadge(
                            r.status
                          )}`}
                        >
                          {RESERVATION_STATUS_LABELS[r.status]}
                        </span>
                      </div>
                      <span className="text-xs text-stone-400 font-mono-num">
                        {r.date} · {r.timeSlot}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <span className="text-stone-500 block">ชื่อผู้จอง</span>
                        <span className="text-stone-100 font-medium">{r.customerName}</span>
                      </div>
                      <div>
                        <span className="text-stone-500 block">โต๊ะ / โซน</span>
                        <span className="text-stone-100 font-mono-num">
                          {r.tableCode} · {r.tableZone}
                        </span>
                      </div>
                      <div>
                        <span className="text-stone-500 block">จำนวนแขก</span>
                        <span className="text-stone-100 font-mono-num">{r.guestCount} ท่าน</span>
                      </div>
                      <div>
                        <span className="text-stone-500 block">โอกาส</span>
                        <span className="text-stone-100">{r.occasion ?? 'ทั่วไป'}</span>
                      </div>
                    </div>

                    {r.preOrderItems && r.preOrderItems.length > 0 && (
                      <div className="pt-2 border-t border-stone-800/80 text-xs text-stone-300 space-y-1">
                        <p className="text-amber-300 font-medium">เมนูสั่งล่วงหน้า:</p>
                        {r.preOrderItems.map((po) => (
                          <div key={po.menuItemId} className="flex justify-between font-mono-num">
                            <span>
                              {po.name} × {po.quantity}
                            </span>
                            <span>฿{(po.price * po.quantity).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Interactive Floor Plan / Zone Grid */}
            <div className="lg:col-span-7 space-y-5">
              {/* Date & Time Slot Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#1A1612] border border-stone-800 rounded-2xl p-4">
                <div>
                  <label className="block text-[11px] font-medium text-stone-400 mb-1.5">
                    วันที่ต้องการจอง
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={getTodayDateString()}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-stone-400 mb-1.5">
                    รอบเวลา
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400 font-mono-num"
                  >
                    {LOUNGE_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot} น.
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-stone-400 mb-1.5">
                    จำนวนผู้ร่วมโต๊ะ
                  </label>
                  <div className="flex items-center justify-between bg-[#120F0C] border border-stone-700 rounded-lg px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => setGuestCount((v) => Math.max(1, v - 1))}
                      className="p-1 text-stone-300 hover:text-white cursor-pointer"
                      aria-label="ลดจำนวนคน"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold text-white font-mono-num">
                      {guestCount} ท่าน
                    </span>
                    <button
                      type="button"
                      onClick={() => setGuestCount((v) => Math.min(20, v + 1))}
                      className="p-1 text-stone-300 hover:text-white cursor-pointer"
                      aria-label="เพิ่มจำนวนคน"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Zone Filter */}
              <div className="flex items-center gap-1.5 p-1 bg-[#1A1612] border border-stone-800 rounded-xl w-fit max-w-full overflow-x-auto">
                {(['ทั้งหมด', ...TABLE_ZONES] as const).map((zone) => {
                  const active = selectedZone === zone;
                  return (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => setSelectedZone(zone)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-stone-100 text-[#120D08]'
                          : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      {zone}
                    </button>
                  );
                })}
              </div>

              {/* Table Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {visibleTables.map((table) => {
                  const isMaintenance = table.status === 'maintenance';
                  const isBooked = bookedTableIdsForSlot.has(table.id);
                  const isSelected = selectedTableId === table.id;
                  const unavailable = isMaintenance || isBooked;

                  return (
                    <button
                      key={table.id}
                      type="button"
                      disabled={unavailable}
                      onClick={() => {
                        setSelectedTableId(table.id);
                        setErrorMsg('');
                      }}
                      className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                        unavailable
                          ? 'bg-[#15120F] border-stone-800/60 opacity-55 cursor-not-allowed'
                          : isSelected
                            ? 'bg-amber-500/12 border-amber-400 ring-1 ring-amber-400/60 cursor-pointer'
                            : 'bg-[#1A1612] border-stone-800 hover:border-amber-500/50 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-sm font-bold text-white">
                              {table.code}
                            </span>
                            <span className="text-[11px] text-stone-400">{table.zone}</span>
                          </div>
                          <h3 className="text-sm font-semibold text-stone-100 mt-0.5">
                            {table.name}
                          </h3>
                        </div>

                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            isMaintenance
                              ? 'text-red-400'
                              : isBooked
                                ? 'text-stone-400'
                                : isSelected
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                          }`}
                        >
                          {isMaintenance
                            ? 'ปิดปรับปรุง'
                            : isBooked
                              ? 'ถูกจองแล้ว'
                              : isSelected
                                ? 'เลือกอยู่'
                                : 'ว่าง'}
                        </span>
                      </div>

                      <p className="text-xs text-stone-400 leading-relaxed">{table.description}</p>

                      <div className="pt-2.5 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-300 font-mono-num">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-amber-400" />
                          สูงสุด {table.capacity} ท่าน
                        </span>
                        <span>
                          ขั้นต่ำ ฿{table.minSpend.toLocaleString()}
                          {table.bookingFee > 0
                            ? ` · มัดจำ ฿${table.bookingFee.toLocaleString()}`
                            : ' · จองฟรี'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Reservation Form / Receipt */}
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              {confirmedReservation ? (
                <div className="bg-[#1A1612] border border-emerald-500/40 rounded-2xl p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                        จองโต๊ะสำเร็จ
                      </p>
                      <h3 className="text-xl font-bold text-white mt-1">
                        ยืนยันคำขอจองของคุณแล้ว
                      </h3>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
                      <Check className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#120F0C] border border-stone-800 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] text-stone-500 block">รหัสการจองโต๊ะ</span>
                      <span className="font-mono-num text-2xl font-bold text-amber-400">
                        {confirmedReservation.reservationCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(confirmedReservation.reservationCode)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-white rounded-lg cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอก</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-2 text-xs text-stone-300">
                    <div className="flex justify-between">
                      <span className="text-stone-500">ผู้จอง</span>
                      <span className="font-medium text-white">
                        {confirmedReservation.customerName} ({confirmedReservation.customerPhone})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">โต๊ะ / โซน</span>
                      <span className="font-mono-num text-white">
                        {confirmedReservation.tableCode} · {confirmedReservation.tableZone}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">วันและเวลา</span>
                      <span className="font-mono-num text-white">
                        {confirmedReservation.date} · {confirmedReservation.timeSlot} น.
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">จำนวนแขก</span>
                      <span className="font-mono-num text-white">
                        {confirmedReservation.guestCount} ท่าน
                      </span>
                    </div>
                    {confirmedReservation.totalPreOrder && confirmedReservation.totalPreOrder > 0 && (
                      <div className="flex justify-between pt-2 border-t border-stone-800">
                        <span className="text-stone-400">ยอดเมนูสั่งล่วงหน้า</span>
                        <span className="font-mono-num text-amber-400 font-bold">
                          ฿{confirmedReservation.totalPreOrder.toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setLookupQuery(confirmedReservation.reservationCode);
                        setActiveTab('lookup');
                        setConfirmedReservation(null);
                      }}
                      className="flex-1 py-2.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-[#120D08] rounded-lg cursor-pointer"
                    >
                      ดูสถานะการจอง
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmedReservation(null)}
                      className="flex-1 py-2.5 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-white rounded-lg cursor-pointer"
                    >
                      จองโต๊ะเพิ่ม
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="bg-[#1A1612] border border-stone-800 rounded-2xl p-6 space-y-4"
                >
                  <div className="pb-3 border-b border-stone-800">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <CalendarCheck className="w-4 h-4 text-amber-400" />
                      <span>รายละเอียดการจองโต๊ะ</span>
                    </h3>
                    {selectedTable ? (
                      <div className="mt-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1">
                        <div className="flex items-center justify-between font-semibold text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-amber-400" />
                            โต๊ะ {selectedTable.code} · {selectedTable.name}
                          </span>
                          <span className="font-mono-num text-amber-300">
                            {selectedTable.zone}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-stone-300 font-mono-num">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          <span>
                            {date} · {timeSlot} น. · {guestCount} ท่าน
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-amber-300/90 mt-2">
                        กรุณาเลือกโต๊ะที่ว่างจากรายการด้านซ้าย
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-stone-400 mb-1">
                        ชื่อผู้จอง *
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="ชื่อ-นามสกุล หรือชื่อเล่น"
                        className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-400 mb-1">
                        เบอร์โทรศัพท์ *
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="08x-xxx-xxxx"
                        className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400 font-mono-num"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-stone-400 mb-1">
                        LINE ID / IG (ไม่บังคับ)
                      </label>
                      <input
                        type="text"
                        value={customerContact}
                        onChange={(e) => setCustomerContact(e.target.value)}
                        placeholder="@lineid"
                        className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-400 mb-1">โอกาสพิเศษ</label>
                      <select
                        value={occasion}
                        onChange={(e) => setOccasion(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400"
                      >
                        <option>สังสรรค์กับเพื่อน</option>
                        <option>ฉลองวันเกิด</option>
                        <option>นัดเลี้ยงทีมงาน</option>
                        <option>เดท / นั่งชิล</option>
                        <option>ปาร์ตี้ส่วนตัว</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">
                      หมายเหตุเพิ่มเติมถึงทางร้าน
                    </label>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="เช่น ขอเตรียมแก้วไวน์, เค้กวันเกิด, มุมเงียบ..."
                      className="w-full px-3 py-2 text-sm bg-[#120F0C] border border-stone-700 text-white rounded-lg focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {/* Pre-order Tray */}
                  {preOrderItems.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#120F0C] border border-stone-800 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
                        <span>เมนูเครื่องดื่ม/กับแกล้มสั่งล่วงหน้า</span>
                        <span className="font-mono-num">
                          ฿{preOrderTotal.toLocaleString()}
                        </span>
                      </div>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {preOrderItems.map((po) => (
                          <div
                            key={po.menuItemId}
                            className="flex items-center justify-between gap-2 text-xs text-stone-200"
                          >
                            <span className="truncate flex-1">{po.name}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onUpdatePreOrderQty(po.menuItemId, -1)}
                                className="p-1 bg-stone-800 hover:bg-stone-700 rounded cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-5 text-center font-mono-num">{po.quantity}</span>
                              <button
                                type="button"
                                onClick={() => onUpdatePreOrderQty(po.menuItemId, 1)}
                                className="p-1 bg-stone-800 hover:bg-stone-700 rounded cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemovePreOrder(po.menuItemId)}
                                className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {errorMsg && (
                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !selectedTable}
                    className="w-full py-3 text-sm font-bold text-[#120D08] bg-amber-400 hover:bg-amber-300 disabled:bg-stone-700 disabled:text-stone-400 rounded-xl transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'กำลังบันทึกการจอง...'
                      : selectedTable
                        ? `ยืนยันจองโต๊ะ ${selectedTable.code}`
                        : 'กรุณาเลือกโต๊ะก่อน'}
                  </button>
                  <p className="text-[11px] text-center text-stone-500">
                    สงวนสิทธิ์เฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป · ทางร้านจะโทรยืนยันก่อนเวลานัดหมาย
                  </p>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
