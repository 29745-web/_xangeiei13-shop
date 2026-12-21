import React, { useState, useEffect } from 'react';
import { Sparkles, Check } from 'lucide-react';
import {
  SHIRT_SIZES,
  type ShirtColorway,
  type ShirtProduct,
  type ShirtSize,
} from '../types';
import { ShirtPreview } from './ShirtPreview';

interface CustomStudioSectionProps {
  products: ShirtProduct[];
  onAddToCart: (payload: {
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
  }) => void;
}

export const CustomStudioSection: React.FC<CustomStudioSectionProps> = ({
  products,
  onAddToCart,
}) => {
  const customProducts = products.filter((p) => p.allowCustomPrint);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [size, setSize] = useState<ShirtSize>('L');
  const [name, setName] = useState('JIRADECH');
  const [number, setNumber] = useState('No.24');
  const [subtitle, setSubtitle] = useState('M.5/12');
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (customProducts.length > 0 && !customProducts.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(customProducts[0].id);
      setSelectedColorIdx(0);
    }
  }, [customProducts, selectedProductId]);

  if (customProducts.length === 0) return null;

  const product =
    customProducts.find((p) => p.id === selectedProductId) ?? customProducts[0];
  const colorway = product.colorways[selectedColorIdx] ?? product.colorways[0];
  const stockForSize = product.stockBySize[size] ?? 0;
  const totalUnit = product.price + product.customPrintFee;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (stockForSize < 1) return;
    onAddToCart({
      product,
      colorway,
      size,
      quantity: 1,
      customPrint: {
        enabled: true,
        name: name.trim(),
        number: number.trim(),
        subtitle: subtitle.trim(),
      },
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <section
      id="custom-studio"
      className="py-16 sm:py-20 bg-[#111215] text-white border-y border-neutral-800"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-500 mb-2">
              Custom Studio
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              ออกแบบเสื้อรุ่น &amp; สกรีนชื่อ-เลขของคุณเอง
            </h2>
          </div>
          <p className="text-sm text-neutral-400 max-w-md">
            ทดลองวางชื่อ หมายเลข และชั้นเรียนบนหลังเสื้อ CROWNLINE ได้ทันทีทั้งด้านหน้าและด้านหลัง
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Dual Front & Back Live Preview */}
          <div className="lg:col-span-7 bg-[#181A1F] border border-neutral-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div className="grid grid-cols-2 gap-4 items-center flex-1">
              <div className="flex flex-col items-center">
                <ShirtPreview
                  silhouette={product.silhouette}
                  primaryColor={colorway.primaryColor}
                  secondaryColor={colorway.secondaryColor}
                  accentColor={colorway.accentColor}
                  side="front"
                  className="w-full max-w-[230px]"
                />
                <span className="mt-3 text-xs font-medium text-neutral-400">
                  ด้านหน้า (Front)
                </span>
              </div>

              <div className="flex flex-col items-center">
                <ShirtPreview
                  silhouette={product.silhouette}
                  primaryColor={colorway.primaryColor}
                  secondaryColor={colorway.secondaryColor}
                  accentColor={colorway.accentColor}
                  side="back"
                  customName={name}
                  customNumber={number}
                  customSubtitle={subtitle}
                  className="w-full max-w-[230px]"
                />
                <span className="mt-3 text-xs font-medium text-orange-400">
                  ด้านหลัง (Back Print Preview)
                </span>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
              <span>รุ่นที่เลือก: {product.name}</span>
              <span className="font-mono-num text-neutral-300">
                สี: {colorway.name} · ไซส์ {size}
              </span>
            </div>
          </div>

          {/* Customizer Controls */}
          <form
            onSubmit={handleAdd}
            className="lg:col-span-5 bg-[#181A1F] border border-neutral-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  1. เลือกรูปแบบเสื้อ
                </label>
                <select
                  value={product.id}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setSelectedColorIdx(0);
                  }}
                  className="w-full bg-[#111215] border border-neutral-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-orange-500"
                >
                  {customProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (฿{p.price})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  2. เลือกโทนสี
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.colorways.map((cw, idx) => (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        idx === selectedColorIdx
                          ? 'border-orange-500 bg-orange-500/15 text-white'
                          : 'border-neutral-700 text-neutral-300 hover:border-neutral-500'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{
                          background: `linear-gradient(135deg, ${cw.primaryColor} 55%, ${cw.secondaryColor} 55%)`,
                        }}
                      />
                      <span>{cw.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    ชื่อหลังเสื้อ
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="JIRADECH"
                    className="w-full bg-[#111215] border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    หมายเลข
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    placeholder="No.24"
                    className="w-full bg-[#111215] border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    ชั้น / ห้อง / ทีม
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="M.5/12"
                    className="w-full bg-[#111215] border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-neutral-300">3. เลือกไซส์</span>
                  <span className="text-neutral-400 font-mono-num">
                    คงเหลือ {stockForSize} ตัว
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {SHIRT_SIZES.map((s) => {
                    const qty = product.stockBySize[s] ?? 0;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={qty === 0}
                        onClick={() => setSize(s)}
                        className={`py-2 text-xs font-semibold rounded-lg border font-mono-num transition-colors cursor-pointer ${
                          size === s
                            ? 'bg-orange-600 text-white border-orange-600'
                            : qty === 0
                              ? 'bg-neutral-900 text-neutral-600 border-neutral-800 cursor-not-allowed'
                              : 'bg-[#111215] text-neutral-300 border-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-800 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-neutral-400">ราคาสุทธิ (รวมค่าสกรีน)</p>
                <p className="text-2xl font-bold text-white font-mono-num">
                  ฿{totalUnit.toLocaleString()}
                </p>
              </div>
              <button
                type="submit"
                disabled={stockForSize === 0}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:bg-neutral-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>เพิ่มลงตะกร้าแล้ว</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>สั่งทำและเพิ่มลงตะกร้า</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
