import React, { useState } from 'react';
import { ShoppingBag, Menu, X } from 'lucide-react';

export type ActivePage = 'storefront' | 'admin';

interface HeaderProps {
  activePage: ActivePage;
  onNavigatePage: (page: ActivePage) => void;
  onScrollToSection: (sectionId: string) => void;
  cartCount: number;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activePage,
  onNavigatePage,
  onScrollToSection,
  cartCount,
  onOpenCart,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activePage !== 'storefront') {
      onNavigatePage('storefront');
      setTimeout(() => onScrollToSection(sectionId), 60);
    } else {
      onScrollToSection(sectionId);
    }
  };

  const handleAdminClick = () => {
    setMobileMenuOpen(false);
    onNavigatePage('admin');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#12100E]/95 backdrop-blur-md border-b border-amber-500/15 text-stone-100">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('lounge')}
          className="text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
        >
          CROWN<span className="text-amber-400">LINE</span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-300">
          <button
            type="button"
            onClick={() => handleNavClick('lounge')}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ร้านเหล้า
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('table-booking')}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            จองโต๊ะ
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            เสื้อ &amp; Polo
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('custom-studio')}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            สั่งทำพิเศษ
          </button>
          <button
            type="button"
            onClick={handleAdminClick}
            className={`hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'admin' ? 'text-amber-400 font-semibold' : ''
            }`}
          >
            ระบบหลังบ้าน
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#120D08] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>ตะกร้า</span>
            <span className="font-mono-num text-xs bg-black/15 px-1.5 py-0.5 rounded">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="เปิดเมนู"
            className="md:hidden p-2 text-stone-200 hover:text-white rounded-lg border border-stone-700"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-stone-800 bg-[#171411] px-4 py-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleNavClick('lounge')}
            className="text-left px-3 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800 rounded-lg"
          >
            ร้านเหล้า &amp; เมนูเครื่องดื่ม
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('table-booking')}
            className="text-left px-3 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800 rounded-lg"
          >
            จองโต๊ะออนไลน์
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className="text-left px-3 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800 rounded-lg"
          >
            เสื้อผ้า &amp; Polo Ralph Lauren
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('custom-studio')}
            className="text-left px-3 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800 rounded-lg"
          >
            สั่งทำพิเศษ / เสื้อรุ่น
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('track-order')}
            className="text-left px-3 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-800 rounded-lg"
          >
            ติดตามสถานะออเดอร์
          </button>
          <button
            type="button"
            onClick={handleAdminClick}
            className="text-left px-3 py-2.5 text-sm font-semibold text-amber-400 hover:bg-amber-500/10 rounded-lg"
          >
            ระบบหลังบ้าน (Admin)
          </button>
        </div>
      )}
    </header>
  );
};
