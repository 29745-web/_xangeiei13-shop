import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Clock,
  Music,
  Plus,
  Search,
  Check,
  Wine,
  Sparkles,
  ArrowDown,
} from 'lucide-react';
import {
  BAR_CATEGORIES,
  type BarCategory,
  type BarMenuItem,
  type PreOrderItem,
} from '../types';
import { GENERATED_MEDIA, resolveMediaUrl } from '../assets/generatedMedia';

interface LoungeSectionProps {
  menuItems: BarMenuItem[];
  loading: boolean;
  preOrderItems: PreOrderItem[];
  onAddPreOrder: (item: BarMenuItem) => void;
  onJumpToBooking: () => void;
}

export const LoungeSection: React.FC<LoungeSectionProps> = ({
  menuItems,
  loading,
  preOrderItems,
  onAddPreOrder,
  onJumpToBooking,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'ทั้งหมด' | BarCategory>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const preOrderQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of preOrderItems) {
      map[entry.menuItemId] = entry.quantity;
    }
    return map;
  }, [preOrderItems]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems
      .filter((item) => {
        const matchCat = selectedCategory === 'ทั้งหมด' || item.category === selectedCategory;
        const matchQ =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.tastingNotes ?? '').toLowerCase().includes(q);
        return matchCat && matchQ;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.price - b.price;
        if (sortBy === 'price-desc') return b.price - a.price;
        return Number(b.featured) - Number(a.featured);
      });
  }, [menuItems, selectedCategory, searchQuery, sortBy]);

  const totalPreOrderCount = preOrderItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalPreOrderAmount = preOrderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div id="lounge" className="bg-[#0F0D0B] text-stone-100">
      {/* 1. Atmospheric Bar & Lounge Hero */}
      <section className="relative overflow-hidden border-b border-amber-500/15">
        <div className="absolute inset-0 bg-gradient-to-br from-[#1C150F] via-[#0F0D0B] to-[#080706]" />
        <img
          src={GENERATED_MEDIA.lounge_hero}
          alt="บรรยากาศบาร์และเลานจ์ CROWNLINE Lounge"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0C0A08]/95 via-[#0C0A08]/75 to-[#0C0A08]/35" />

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-semibold tracking-[0.2em] uppercase">
              <Wine className="w-4 h-4" />
              <span>CROWNLINE Speakeasy &amp; Lounge</span>
            </div>

            <h1
              className="font-bold tracking-tight text-white text-balance leading-[1.12]"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)' }}
            >
              บาร์คราฟต์ค็อกเทล วิสกี้คัดพิเศษ และค่ำคืนที่มีสไตล์
            </h1>

            <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
              ดื่มด่ำบรรยากาศบาร์ไม้โอ๊คแสงไฟอบอุ่น พร้อมเมนูค็อกเทลซิกเนเจอร์ วิสกี้ซิงเกิลมอลต์
              คราฟต์เบียร์สด และกับแกล้มพรีเมียม จองโต๊ะออนไลน์ได้ทันทีทั้งโซน VIP Lounge,
              Rooftop และหน้าเวทีดนตรีสด
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onJumpToBooking}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#110D09] bg-amber-400 hover:bg-amber-300 rounded-lg shadow-lg shadow-amber-500/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" />
                <span>จองโต๊ะออนไลน์ทันที</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('lounge-menu');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-stone-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>ดูเมนูเครื่องดื่ม ({menuItems.length} รายการ)</span>
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-stone-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                เปิดทุกวัน 18:00 – 02:00 น.
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-amber-400" />
                ดนตรีสดแจ๊ส &amp; อะคูสติก 20:30 น.
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                สำหรับผู้มีอายุ 20 ปีขึ้นไป
              </span>
            </div>
          </div>

          {/* 3 Visual Editorial Highlights Strip */}
          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                img: GENERATED_MEDIA.cocktails,
                alt: 'ค็อกเทลซิกเนเจอร์ชงสด',
                title: 'Signature Cocktails',
                subtitle: 'สูตรเฉพาะประจำบาร์ รมควันไม้โอ๊ค & สมุนไพรสด',
              },
              {
                img: GENERATED_MEDIA.whiskey,
                alt: 'บริการวิสกี้และเหล้าขวดโซน VIP',
                title: 'Single Malt & Bottle Service',
                subtitle: 'รวม Macallan, Glenfiddich, Hibiki พร้อมมิกเซอร์',
              },
              {
                img: GENERATED_MEDIA.bar_food,
                alt: 'ชุดทาปาสและกับแกล้มพรีเมียม',
                title: 'Gourmet Tapas & Bar Bites',
                subtitle: 'วากิวเสียบไม้ ทรัฟเฟิลฟรายส์ มินิสไลเดอร์บริยอช',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="group relative rounded-2xl overflow-hidden border border-white/10 bg-[#171310] aspect-[16/10]"
              >
                <img
                  src={card.img}
                  alt={card.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                  <p className="text-xs text-stone-300 mt-0.5">{card.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Interactive Bar & Food Menu */}
      <section id="lounge-menu" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400 mb-2">
              Bar &amp; Kitchen Menu
            </p>
            <h2 className="text-3xl font-bold text-white text-balance">
              เมนูเครื่องดื่ม วิสกี้ คราฟต์เบียร์ และกับแกล้ม
            </h2>
            <p className="text-sm text-stone-400 mt-1.5">
              กดเลือกเมนูเพื่อสั่งล่วงหน้าคู่กับการจองโต๊ะได้ทันที (ชำระเงินที่ร้านเมื่อเข้ารับโต๊ะ)
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อเครื่องดื่ม หรือรสชาติ..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-[#1A1613] border border-stone-800 text-stone-100 placeholder-stone-500 rounded-lg focus:outline-none focus:border-amber-500"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
              }
              className="px-3 py-2 text-sm bg-[#1A1613] border border-stone-800 text-stone-100 rounded-lg focus:outline-none focus:border-amber-500"
            >
              <option value="featured">เรียงตาม: แนะนำ</option>
              <option value="price-asc">ราคา: ต่ำไปสูง</option>
              <option value="price-desc">ราคา: สูงไปต่ำ</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-[#1A1613] border border-stone-800/80 rounded-xl w-fit max-w-full overflow-x-auto mb-8">
          {(['ทั้งหมด', ...BAR_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-[#120D08]'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Floating inline pre-order summary strip */}
        {totalPreOrderCount > 0 && (
          <div className="mb-8 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-amber-200">
              เลือกเมนูสั่งล่วงหน้าคู่โต๊ะไว้{' '}
              <span className="font-bold font-mono-num text-white">{totalPreOrderCount}</span>{' '}
              รายการ · ยอดประมาณ{' '}
              <span className="font-bold font-mono-num text-amber-400">
                ฿{totalPreOrderAmount.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onJumpToBooking}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-[#120D08] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>ไปเลือกโต๊ะและยืนยันการจอง</span>
            </button>
          </div>
        )}

        {/* Menu Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-[340px] bg-[#181411] border border-stone-800 rounded-2xl animate-pulse"
              />
            ))}
          </div>
        ) : filteredMenu.length === 0 ? (
          <div className="bg-[#181411] border border-stone-800 rounded-2xl p-12 text-center space-y-3">
            <p className="text-base font-semibold text-white">ไม่พบเมนูที่ตรงกับคำค้นหา</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ทั้งหมด');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-semibold bg-amber-400 text-[#120D08] rounded-lg cursor-pointer"
            >
              แสดงเมนูทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredMenu.map((item) => {
              const imgSrc = resolveMediaUrl(item.mediaKey, GENERATED_MEDIA.cocktails);
              const qtyInPreOrder = preOrderQtyMap[item.id] ?? 0;

              return (
                <article
                  key={item.id}
                  className="group bg-[#181411] border border-stone-800/90 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/40"
                >
                  <div className="relative aspect-[4/3] bg-gradient-to-br from-[#231B15] to-[#130F0C] overflow-hidden">
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#181411]/80 via-transparent to-transparent" />
                    {item.tag && (
                      <span className="absolute top-3 left-3.5 text-[11px] font-semibold tracking-wide text-amber-300 drop-shadow">
                        {item.tag}
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-400 mb-1">
                        <span className="truncate">{item.volume}</span>
                        {item.abv && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num text-amber-400/90">
                              ABV {item.abv}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-white leading-snug">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">
                        {item.nameEn}
                      </p>
                      <p className="text-xs text-stone-400 mt-2 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                      {item.tastingNotes && (
                        <p className="text-[11px] text-amber-300/80 mt-2 line-clamp-1">
                          {item.tastingNotes}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-stone-800/80 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-base font-bold text-white font-mono-num">
                          ฿{item.price.toLocaleString()}
                        </span>
                        <span className="block text-[10px] text-stone-500 font-mono-num">
                          คงเหลือ {item.stockQty}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAddPreOrder(item)}
                        disabled={item.stockQty <= 0}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                          qtyInPreOrder > 0
                            ? 'bg-amber-400 text-[#120D08] hover:bg-amber-300'
                            : 'bg-stone-800 text-stone-100 hover:bg-amber-400 hover:text-[#120D08]'
                        }`}
                      >
                        {qtyInPreOrder > 0 ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span className="font-mono-num">สั่งไว้ {qtyInPreOrder}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>สั่งคู่โต๊ะ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
