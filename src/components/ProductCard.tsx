import React, { useState } from 'react';
import { RotateCw } from 'lucide-react';
import type { ShirtColorway, ShirtProduct } from '../types';
import { ShirtPreview } from './ShirtPreview';

interface ProductCardProps {
  product: ShirtProduct;
  onSelect: (product: ShirtProduct, colorway: ShirtColorway) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [side, setSide] = useState<'front' | 'back'>('front');

  const activeColorway = product.colorways[selectedColorIdx] ?? product.colorways[0];
  const totalStock = Object.values(product.stockBySize).reduce((sum, n) => sum + n, 0);

  return (
    <article className="group bg-white border border-neutral-200/90 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/5">
      {/* Studio Backdrop Image Frame */}
      <div
        className="relative aspect-[4/3] p-5 flex items-center justify-center overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, #FFFFFF 0%, #F1F0EC 70%, #E7E5DF 100%)',
        }}
      >
        <button
          type="button"
          onClick={() => onSelect(product, activeColorway)}
          className="w-full h-full flex items-center justify-center cursor-pointer focus-visible:outline-none"
          aria-label={`ดูรายละเอียด ${product.name}`}
        >
          <ShirtPreview
            silhouette={product.silhouette}
            primaryColor={activeColorway.primaryColor}
            secondaryColor={activeColorway.secondaryColor}
            accentColor={activeColorway.accentColor}
            side={side}
            customName={side === 'back' && product.allowCustomPrint ? 'YOUR NAME' : undefined}
            customNumber={side === 'back' && product.allowCustomPrint ? '24' : undefined}
            className="w-full h-full max-h-[214px] drop-shadow-[0_12px_18px_rgba(17,18,21,0.14)] transition-transform duration-200 group-hover:scale-[1.04]"
          />
        </button>

        {/* Quiet 1-line text tag */}
        {product.tag && (
          <span className="absolute top-3.5 left-4 text-[11px] font-semibold tracking-wide text-orange-700">
            {product.tag}
          </span>
        )}

        {/* Front / Back Flip Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSide((prev) => (prev === 'front' ? 'back' : 'front'));
          }}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-neutral-700 bg-white/95 hover:bg-white border border-neutral-200/90 rounded-md shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="สลับดูด้านหน้า / ด้านหลัง"
        >
          <RotateCw className="w-3 h-3" />
          <span>{side === 'front' ? 'ดูด้านหลัง' : 'ดูด้านหน้า'}</span>
        </button>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 mb-1.5">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.fabric}</span>
          </div>

          <h3
            onClick={() => onSelect(product, activeColorway)}
            className="text-base font-semibold text-[#111215] leading-snug cursor-pointer hover:text-orange-600 transition-colors"
          >
            {product.name}
          </h3>
          <p className="text-xs text-neutral-500 mt-1 line-clamp-1">{product.subtitle}</p>
        </div>

        <div className="space-y-3 pt-2.5 border-t border-neutral-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {product.colorways.map((cw, idx) => {
                const active = idx === selectedColorIdx;
                return (
                  <button
                    key={cw.id}
                    type="button"
                    onClick={() => setSelectedColorIdx(idx)}
                    title={cw.name}
                    aria-label={`เลือกสี ${cw.name}`}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      active
                        ? 'ring-2 ring-orange-500 ring-offset-1 scale-110 border-neutral-400'
                        : 'border-neutral-300 hover:scale-105'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${cw.primaryColor} 60%, ${cw.secondaryColor} 60%)`,
                    }}
                  />
                );
              })}
            </div>
            <span className="text-[11px] text-neutral-500 font-mono-num">
              {totalStock > 0 ? `พร้อมส่ง ${totalStock} ตัว` : 'สินค้าหมด'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-[#111215] font-mono-num">
                ฿{product.price.toLocaleString()}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-xs text-neutral-400 line-through font-mono-num">
                  ฿{product.compareAtPrice.toLocaleString()}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect(product, activeColorway)}
              disabled={totalStock === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#111215] hover:bg-orange-600 disabled:bg-neutral-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              เลือกไซส์ / สั่งซื้อ
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
