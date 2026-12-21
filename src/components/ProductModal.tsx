import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Check, RotateCw, Image as ImageIcon } from 'lucide-react';
import {
  SHIRT_SIZES,
  type ShirtColorway,
  type ShirtProduct,
  type ShirtSize,
} from '../types';
import { ShirtPreview } from './ShirtPreview';

interface ProductModalProps {
  product: ShirtProduct | null;
  initialColorway?: ShirtColorway;
  onClose: () => void;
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

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  initialColorway,
  onClose,
  onAddToCart,
}) => {
  const [selectedColorway, setSelectedColorway] = useState<ShirtColorway | null>(null);
  const [selectedSize, setSelectedSize] = useState<ShirtSize>('L');
  const [quantity, setQuantity] = useState(1);
  const [viewMode, setViewMode] = useState<'front' | 'back' | 'poster'>('front');
  const [enableCustom, setEnableCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customNumber, setCustomNumber] = useState('');
  const [customSubtitle, setCustomSubtitle] = useState('');

  useEffect(() => {
    if (!product) return;
    setSelectedColorway(initialColorway ?? product.colorways[0]);
    const firstAvailableSize =
      SHIRT_SIZES.find((s) => (product.stockBySize[s] ?? 0) > 0) ?? 'L';
    setSelectedSize(firstAvailableSize);
    setQuantity(1);
    setViewMode('front');
    setEnableCustom(false);
    setCustomName('');
    setCustomNumber('');
    setCustomSubtitle('');
  }, [product, initialColorway]);

  if (!product || !selectedColorway) return null;

  const stockForSize = product.stockBySize[selectedSize] ?? 0;
  const hasCustomText =
    enableCustom &&
    product.allowCustomPrint &&
    Boolean(customName.trim() || customNumber.trim() || customSubtitle.trim());
  const effectiveUnitPrice =
    product.price + (hasCustomText ? product.customPrintFee : 0);

  const handleConfirm = () => {
    if (stockForSize < quantity) return;
    onAddToCart({
      product,
      colorway: selectedColorway,
      size: selectedSize,
      quantity,
      customPrint: hasCustomText
        ? {
            enabled: true,
            name: customName.trim(),
            number: customNumber.trim(),
            subtitle: customSubtitle.trim(),
          }
        : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="bg-white border border-neutral-200 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <span className="font-mono-num">{product.sku}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-2 text-neutral-500 hover:text-[#111215] rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Visual Preview */}
          <div className="bg-[#F1F1EE] p-6 sm:p-8 flex flex-col justify-between gap-4 border-b md:border-b-0 md:border-r border-neutral-200">
            <div className="flex-1 flex items-center justify-center min-h-[280px]">
              {viewMode === 'poster' && product.posterImage ? (
                <img
                  src={product.posterImage}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[340px] object-contain rounded-lg"
                />
              ) : (
                <ShirtPreview
                  silhouette={product.silhouette}
                  primaryColor={selectedColorway.primaryColor}
                  secondaryColor={selectedColorway.secondaryColor}
                  accentColor={selectedColorway.accentColor}
                  side={viewMode === 'back' ? 'back' : 'front'}
                  customName={enableCustom ? customName : undefined}
                  customNumber={enableCustom ? customNumber : undefined}
                  customSubtitle={enableCustom ? customSubtitle : undefined}
                  className="w-full max-w-[290px] max-h-[330px]"
                />
              )}
            </div>

            {/* View Switcher */}
            <div className="flex items-center justify-center gap-1.5 bg-white p-1 rounded-lg border border-neutral-200 self-center">
              <button
                type="button"
                onClick={() => setViewMode('front')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'front'
                    ? 'bg-[#111215] text-white'
                    : 'text-neutral-600 hover:text-[#111215]'
                }`}
              >
                ด้านหน้า
              </button>
              <button
                type="button"
                onClick={() => setViewMode('back')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'back'
                    ? 'bg-[#111215] text-white'
                    : 'text-neutral-600 hover:text-[#111215]'
                }`}
              >
                <RotateCw className="w-3 h-3" />
                <span>ด้านหลัง</span>
              </button>
              {product.posterImage && (
                <button
                  type="button"
                  onClick={() => setViewMode('poster')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'poster'
                      ? 'bg-[#111215] text-white'
                      : 'text-neutral-600 hover:text-[#111215]'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>ภาพโปสเตอร์จริง</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Purchase Module */}
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6 max-h-[78vh] overflow-y-auto">
            <div className="space-y-5">
              <div>
                <p className="text-xs text-neutral-500 mb-1">{product.fabric}</p>
                <h2 className="text-2xl font-bold text-[#111215] leading-tight">
                  {product.name}
                </h2>
                <p className="text-sm text-neutral-600 mt-1.5">{product.description}</p>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold text-[#111215] font-mono-num">
                  ฿{effectiveUnitPrice.toLocaleString()}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="text-sm text-neutral-400 line-through font-mono-num">
                    ฿{product.compareAtPrice.toLocaleString()}
                  </span>
                )}
                {hasCustomText && (
                  <span className="text-xs text-orange-600 font-medium">
                    (รวมค่าสกรีน +฿{product.customPrintFee})
                  </span>
                )}
              </div>

              {/* Colorway Selection */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-neutral-800">โทนสี</span>
                  <span className="text-neutral-500">{selectedColorway.name}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colorways.map((cw) => {
                    const active = cw.id === selectedColorway.id;
                    return (
                      <button
                        key={cw.id}
                        type="button"
                        onClick={() => setSelectedColorway(cw)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-orange-600 bg-orange-50/70 text-[#111215]'
                            : 'border-neutral-200 hover:border-neutral-300 text-neutral-700'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${cw.primaryColor} 55%, ${cw.secondaryColor} 55%)`,
                          }}
                        />
                        <span>{cw.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size Selection */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-neutral-800">ขนาดไซส์</span>
                  <span className="text-neutral-500 font-mono-num">
                    คงเหลือ {stockForSize} ตัว
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {SHIRT_SIZES.map((size) => {
                    const qty = product.stockBySize[size] ?? 0;
                    const active = size === selectedSize;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={qty === 0}
                        onClick={() => {
                          setSelectedSize(size);
                          if (quantity > qty) setQuantity(Math.max(1, qty));
                        }}
                        className={`py-2 text-xs font-semibold rounded-lg border transition-colors font-mono-num cursor-pointer ${
                          active
                            ? 'bg-[#111215] text-white border-[#111215]'
                            : qty === 0
                              ? 'bg-neutral-100 text-neutral-300 border-neutral-200 cursor-not-allowed line-through'
                              : 'bg-white text-neutral-800 border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Custom Back Print */}
              {product.allowCustomPrint && (
                <div className="border-t border-neutral-200 pt-4">
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <span className="text-sm font-semibold text-[#111215]">
                        เพิ่มบริการสกรีนชื่อ / เลขด้านหลัง
                      </span>
                      <p className="text-xs text-neutral-500">
                        +฿{product.customPrintFee} ต่อตัว (ดูตัวอย่างด้านหลังแบบเรียลไทม์)
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enableCustom}
                      onChange={(e) => {
                        setEnableCustom(e.target.checked);
                        if (e.target.checked) setViewMode('back');
                      }}
                      className="w-4 h-4 accent-orange-600 cursor-pointer"
                    />
                  </label>

                  {enableCustom && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                          ชื่อหลังเสื้อ
                        </label>
                        <input
                          type="text"
                          maxLength={20}
                          value={customName}
                          onChange={(e) => {
                            setCustomName(e.target.value);
                            setViewMode('back');
                          }}
                          placeholder="เช่น JIRADECH"
                          className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                          หมายเลข
                        </label>
                        <input
                          type="text"
                          maxLength={8}
                          value={customNumber}
                          onChange={(e) => {
                            setCustomNumber(e.target.value);
                            setViewMode('back');
                          }}
                          placeholder="เช่น No.24"
                          className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                          ชั้น / ทีม
                        </label>
                        <input
                          type="text"
                          maxLength={20}
                          value={customSubtitle}
                          onChange={(e) => {
                            setCustomSubtitle(e.target.value);
                            setViewMode('back');
                          }}
                          placeholder="เช่น M.5/12"
                          className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quantity & Add to Cart */}
            <div className="flex items-center gap-3 pt-4 border-t border-neutral-200">
              <div className="inline-flex items-center border border-neutral-300 rounded-lg">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="ลดจำนวน"
                  className="p-2.5 text-neutral-600 hover:text-[#111215] cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-3 text-sm font-semibold font-mono-num min-w-[36px] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(stockForSize, q + 1))}
                  aria-label="เพิ่มจำนวน"
                  className="p-2.5 text-neutral-600 hover:text-[#111215] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={stockForSize === 0}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-neutral-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>
                  เพิ่มลงตะกร้า · ฿{(effectiveUnitPrice * quantity).toLocaleString()}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
