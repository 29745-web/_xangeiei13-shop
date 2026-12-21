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
    <header className="sticky top-0 z-40 bg-[#FAFAFA]/95 backdrop-blur-md border-b border-neutral-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('hero')}
          className="text-xl font-extrabold tracking-tight text-[#111215] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-sm"
        >
          CROWN<span className="text-orange-600">LINE</span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
          <button
            type="button"
            onClick={() => handleNavClick('hero')}
            className={`hover:text-[#111215] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'storefront' ? 'text-[#111215]' : ''
            }`}
          >
            หน้าหลัก
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className="hover:text-[#111215] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            คอลเลกชัน
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('custom-studio')}
            className="hover:text-[#111215] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            สั่งทำพิเศษ
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('track-order')}
            className="hover:text-[#111215] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ติดตามออเดอร์
          </button>
          <button
            type="button"
            onClick={handleAdminClick}
            className={`hover:text-[#111215] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'admin' ? 'text-orange-600 font-semibold' : ''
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
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#111215] hover:bg-orange-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>ตะกร้า</span>
            <span className="font-mono-num text-xs bg-white/15 px-1.5 py-0.5 rounded">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="เปิดเมนู"
            className="md:hidden p-2 text-neutral-700 hover:text-[#111215] rounded-lg border border-neutral-200"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-neutral-200 bg-white px-4 py-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleNavClick('hero')}
            className="text-left px-3 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 rounded-lg"
          >
            หน้าหลัก
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className="text-left px-3 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 rounded-lg"
          >
            คอลเลกชันทั้งหมด
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('custom-studio')}
            className="text-left px-3 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 rounded-lg"
          >
            สั่งทำพิเศษ / เสื้อรุ่น
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('track-order')}
            className="text-left px-3 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 rounded-lg"
          >
            ติดตามสถานะออเดอร์
          </button>
          <button
            type="button"
            onClick={handleAdminClick}
            className="text-left px-3 py-2.5 text-sm font-semibold text-orange-600 hover:bg-orange-50 rounded-lg"
          >
            ระบบหลังบ้าน (Admin)
          </button>
        </div>
      )}
    </header>
  );
};
