import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  ArrowRight,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import {
  PAYMENT_METHOD_LABELS,
  type CartItem,
  type Order,
  type PaymentMethod,
  type PromoCode,
  type StoreSettings,
} from '../types';
import { auth } from '../firebase';
import { saveOrderToFirestore } from '../services/firestoreStore';
import { ShirtPreview } from './ShirtPreview';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: StoreSettings;
  promotions: PromoCode[];
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onOrderSuccess: (order: Order) => void;
  onTrackOrderCode: (code: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  settings,
  promotions,
  onUpdateQty,
  onRemoveItem,
  onOrderSuccess,
  onTrackOrderCode,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('promptpay');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => {
    const customFee = item.customPrint?.enabled ? item.product.customPrintFee : 0;
    return sum + (item.product.price + customFee) * item.quantity;
  }, 0);

  let discount = 0;
  if (appliedPromo && appliedPromo.active && subtotal >= appliedPromo.minSpend) {
    discount =
      appliedPromo.discountType === 'percent'
        ? Math.round((subtotal * appliedPromo.discountValue) / 100)
        : appliedPromo.discountValue;
    discount = Math.min(subtotal, Math.max(0, discount));
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const isFreeShipping = discountedSubtotal >= settings.freeShippingThreshold || subtotal === 0;
  const shippingFee = isFreeShipping ? 0 : settings.shippingFee;
  const total = discountedSubtotal + shippingFee;
  const remainingForFree = Math.max(0, settings.freeShippingThreshold - discountedSubtotal);

  const handleApplyPromo = (codeOverride?: string) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    setPromoMsg('');
    if (!code) {
      setAppliedPromo(null);
      return;
    }
    const found = promotions.find((p) => p.active && p.code.toUpperCase() === code);
    if (!found) {
      setAppliedPromo(null);
      setPromoMsg(`ไม่พบโค้ดส่วนลด "${code}" หรือโค้ดหมดอายุแล้ว`);
      return;
    }
    if (subtotal < found.minSpend) {
      setAppliedPromo(null);
      setPromoMsg(`โค้ด ${found.code} ใช้ได้เมื่อสั่งซื้อครบ ฿${found.minSpend.toLocaleString()}`);
      return;
    }
    setPromoInput(found.code);
    setAppliedPromo(found);
    setPromoMsg(`ใช้โค้ด ${found.code} สำเร็จ (${found.title})`);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerAddress,
          customerNote,
          paymentMethod,
          promoCode: discount > 0 && appliedPromo ? appliedPromo.code : undefined,
          discount: discount > 0 ? discount : undefined,
          items: items.map((item) => ({
            productId: item.product.id,
            colorwayId: item.colorway.id,
            size: item.size,
            quantity: item.quantity,
            customPrint: item.customPrint,
          })),
        }),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        setErrorMsg(data.error || 'ไม่สามารถส่งคำสั่งซื้อได้ กรุณาตรวจสอบข้อมูล');
        return;
      }

      const finalOrder = data.order;
      if (auth.currentUser?.emailVerified) {
        try {
          await saveOrderToFirestore(
            { ...finalOrder, customerUid: auth.currentUser.uid },
            true
          );
        } catch {
          // Order already succeeded on Express store
        }
      }

      setConfirmedOrder(finalOrder);
      setStep('confirmed');
      setAppliedPromo(null);
      setPromoInput('');
      setPromoMsg('');
      onOrderSuccess(finalOrder);
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseDrawer = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setCustomerNote('');
    }
    setErrorMsg('');
    onClose();
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-neutral-200">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#111215]">
              {step === 'cart'
                ? 'ตะกร้าสินค้า'
                : step === 'checkout'
                  ? 'ข้อมูลจัดส่ง & ชำระเงิน'
                  : 'สั่งซื้อสำเร็จ'}
            </h2>
            {step === 'cart' && (
              <p className="text-xs text-neutral-500 font-mono-num">
                {items.reduce((s, i) => s + i.quantity, 0)} รายการในตะกร้า
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="ปิดตะกร้า"
            className="p-2 text-neutral-500 hover:text-[#111215] rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-6 py-4">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-[#111215]">
                  รับคำสั่งซื้อเรียบร้อยแล้ว
                </h3>
                <p className="text-sm text-neutral-600">
                  กรุณาเก็บรหัสคำสั่งซื้อเพื่อใช้ติดตามสถานะการจัดส่ง
                </p>
              </div>

              <div className="bg-[#F7F7F5] border border-neutral-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-neutral-500">รหัสคำสั่งซื้อ</span>
                  <p className="text-xl font-bold text-[#111215] font-mono-num">
                    {confirmedOrder.orderCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(confirmedOrder.orderCode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกรหัส</span>
                    </>
                  )}
                </button>
              </div>

              {confirmedOrder.paymentMethod === 'promptpay' && (
                <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-4 text-xs space-y-1">
                  <p className="font-semibold text-orange-900">
                    ช่องทางชำระเงิน PromptPay
                  </p>
                  <p className="text-orange-800">
                    หมายเลขพร้อมเพย์: <span className="font-mono-num font-bold">{settings.promptPayId}</span>
                  </p>
                  <p className="text-orange-800">
                    ยอดโอนสุทธิ: <span className="font-mono-num font-bold">฿{confirmedOrder.total.toLocaleString()}</span>
                  </p>
                </div>
              )}

              <div className="space-y-2 text-sm border-t border-neutral-200 pt-4">
                <div className="flex justify-between text-neutral-600">
                  <span>ผู้รับ</span>
                  <span className="font-medium text-[#111215]">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>วิธีชำระเงิน</span>
                  <span className="font-medium text-[#111215]">
                    {PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}
                  </span>
                </div>
                {confirmedOrder.discount && confirmedOrder.discount > 0 ? (
                  <div className="flex justify-between text-emerald-700">
                    <span>ส่วนลด ({confirmedOrder.promoCode})</span>
                    <span className="font-mono-num">-฿{confirmedOrder.discount.toLocaleString()}</span>
                  </div>
                ) : null}
                <div className="flex justify-between font-bold text-[#111215] pt-2 border-t border-neutral-100">
                  <span>ยอดรวมทั้งสิ้น</span>
                  <span className="font-mono-num">฿{confirmedOrder.total.toLocaleString()}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const code = confirmedOrder.orderCode;
                  handleCloseDrawer();
                  onTrackOrderCode(code);
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-[#111215] hover:bg-orange-600 rounded-lg transition-colors cursor-pointer"
              >
                <span>ติดตามสถานะคำสั่งซื้อนี้</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-14 h-14 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-[#111215]">
                ตะกร้าสินค้าของคุณยังว่างอยู่
              </h3>
              <p className="text-xs text-neutral-500 max-w-xs">
                เลือกชมเสื้อโปโล เสื้อยืดสตรีท และเสื้อกีฬาหลากหลายแบบจากคอลเลกชัน CROWNLINE
              </p>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-4">
              <div className="bg-[#F7F7F5] border border-neutral-200 rounded-lg p-3 text-xs text-neutral-700">
                {remainingForFree === 0 ? (
                  <span className="font-semibold text-emerald-700">
                    คุณได้รับสิทธิ์จัดส่งฟรีแล้ว (ครบ ฿{settings.freeShippingThreshold.toLocaleString()})
                  </span>
                ) : (
                  <span>
                    สั่งเพิ่มอีก <strong className="font-mono-num">฿{remainingForFree.toLocaleString()}</strong> เพื่อรับสิทธิ์จัดส่งฟรี
                  </span>
                )}
              </div>

              <ul className="divide-y divide-neutral-200">
                {items.map((item) => {
                  const unit =
                    item.product.price +
                    (item.customPrint?.enabled ? item.product.customPrintFee : 0);
                  return (
                    <li key={item.cartKey} className="py-4 flex gap-3.5">
                      <div className="w-20 h-20 rounded-lg bg-[#F1F1EE] border border-neutral-200 p-1.5 shrink-0 flex items-center justify-center">
                        <ShirtPreview
                          silhouette={item.product.silhouette}
                          primaryColor={item.colorway.primaryColor}
                          secondaryColor={item.colorway.secondaryColor}
                          accentColor={item.colorway.accentColor}
                          side={item.customPrint?.enabled ? 'back' : 'front'}
                          customName={item.customPrint?.name}
                          customNumber={item.customPrint?.number}
                          customSubtitle={item.customPrint?.subtitle}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-[#111215] truncate">
                            {item.product.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.cartKey)}
                            aria-label="ลบรายการ"
                            className="text-neutral-400 hover:text-red-600 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-neutral-500 mt-0.5">
                          {item.colorway.name} · ไซส์ <span className="font-mono-num font-semibold">{item.size}</span>
                        </p>

                        {item.customPrint?.enabled && (
                          <p className="text-[11px] text-orange-700 mt-1">
                            สกรีน: {[item.customPrint.name, item.customPrint.number, item.customPrint.subtitle].filter(Boolean).join(' / ')}
                          </p>
                        )}

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center border border-neutral-200 rounded-md">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartKey, -1)}
                              aria-label="ลดจำนวน"
                              className="p-1.5 text-neutral-600 hover:text-[#111215] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-mono-num font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartKey, 1)}
                              aria-label="เพิ่มจำนวน"
                              className="p-1.5 text-neutral-600 hover:text-[#111215] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-[#111215] font-mono-num">
                            ฿{(unit * item.quantity).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {promotions.filter((p) => p.active).length > 0 && (
                <div className="pt-3 border-t border-neutral-200 space-y-2">
                  <label className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-orange-600" />
                    <span>โค้ดส่วนลด</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="กรอกโค้ด เช่น CROWN10"
                      className="flex-1 px-3 py-2 text-xs border border-neutral-300 rounded-lg font-mono-num uppercase focus:outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyPromo()}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#111215] hover:bg-orange-600 text-white rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      ใช้โค้ด
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {promotions
                      .filter((p) => p.active)
                      .slice(0, 3)
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleApplyPromo(p.code)}
                          className="px-2 py-1 text-[11px] font-mono-num bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 rounded cursor-pointer"
                        >
                          {p.code} ({p.discountType === 'percent' ? `-${p.discountValue}%` : `-฿${p.discountValue}`})
                        </button>
                      ))}
                  </div>
                  {promoMsg && (
                    <p
                      className={`text-[11px] font-medium ${
                        appliedPromo ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {promoMsg}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  ชื่อ-นามสกุล ผู้รับ *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="เช่น นายจิรเดช ชารีงาม"
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  เบอร์โทรศัพท์ติดต่อ *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500 font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  ที่อยู่สำหรับจัดส่ง *
                </label>
                <textarea
                  required
                  rows={3}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="บ้านเลขที่ ถนน ตำบล/แขวง อำเภอ/เขต จังหวัด รหัสไปรษณีย์"
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  หมายเหตุถึงร้านค้า (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="เช่น ฝากไว้ที่ป้อมยาม / นัดรับ"
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-2">
                  วิธีชำระเงิน
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {(['promptpay', 'cod', 'transfer'] as PaymentMethod[]).map((method) => (
                    <label
                      key={method}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                        paymentMethod === method
                          ? 'border-orange-600 bg-orange-50/60 text-[#111215] font-medium'
                          : 'border-neutral-200 text-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      <span>{PAYMENT_METHOD_LABELS[method]}</span>
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === method}
                        onChange={() => setPaymentMethod(method)}
                        className="accent-orange-600"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {items.length > 0 && step !== 'confirmed' && (
          <div className="p-6 border-t border-neutral-200 bg-[#FAFAFA] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>ยอดรวมสินค้า</span>
                <span className="font-mono-num">฿{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && appliedPromo && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>ส่วนลด ({appliedPromo.code})</span>
                  <span className="font-mono-num">-฿{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>ค่าจัดส่ง</span>
                <span className="font-mono-num">
                  {shippingFee === 0 ? 'ฟรี' : `฿${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#111215] pt-2 border-t border-neutral-200">
                <span>ยอดสุทธิ</span>
                <span className="font-mono-num">฿{total.toLocaleString()}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors cursor-pointer"
              >
                ดำเนินการสั่งซื้อ
              </button>
            ) : (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg cursor-pointer"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 px-5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-neutral-400 rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'กำลังบันทึกคำสั่งซื้อ...' : 'ยืนยันการสั่งซื้อ'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
