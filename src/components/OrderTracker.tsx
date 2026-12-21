import React, { useState, useEffect } from 'react';
import { Search, Package, Truck, CheckCircle2, Clock } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type Order,
  type OrderStatus,
} from '../types';
import { ShirtPreview } from './ShirtPreview';

interface OrderTrackerProps {
  initialCode?: string;
  recentCodes?: string[];
}

const STEPS: { key: OrderStatus; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'pending', label: 'รับออเดอร์แล้ว', icon: Clock },
  { key: 'producing', label: 'กำลังผลิต / สกรีน', icon: Package },
  { key: 'shipped', label: 'จัดส่งแล้ว', icon: Truck },
  { key: 'completed', label: 'สำเร็จ', icon: CheckCircle2 },
];

export const OrderTracker: React.FC<OrderTrackerProps> = ({
  initialCode = '',
  recentCodes = [],
}) => {
  const [queryCode, setQueryCode] = useState(initialCode);
  const [trackedOrders, setTrackedOrders] = useState<Partial<Order>[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const lookupOrder = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(clean)}`);
      const data = (await res.json()) as {
        order?: Partial<Order>;
        orders?: Partial<Order>[];
        error?: string;
      };
      if (!res.ok || (!data.order && (!data.orders || data.orders.length === 0))) {
        setTrackedOrders([]);
        setErrorMsg(data.error || 'ไม่พบข้อมูลคำสั่งซื้อ');
        return;
      }
      setTrackedOrders(data.orders ?? (data.order ? [data.order] : []));
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเพื่อตรวจสอบสถานะได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setQueryCode(initialCode);
      void lookupOrder(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupOrder(queryCode);
  };

  const quickCodes = Array.from(new Set([...recentCodes, 'CL-1001', 'CL-1002'])).slice(0, 4);

  return (
    <section id="track-order" className="py-16 sm:py-20 bg-white border-t border-neutral-200">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-orange-600 mb-2">
            Order Tracking
          </p>
          <h2 className="text-3xl font-bold text-[#111215] text-balance">
            ติดตามสถานะคำสั่งซื้อ
          </h2>
          <p className="text-sm text-neutral-600 mt-2">
            กรอกรหัสคำสั่งซื้อ (เช่น CL-1001) หรือเบอร์โทรศัพท์ที่ใช้สั่งซื้อเพื่อเช็กสถานะและเลขพัสดุ
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 max-w-lg mx-auto">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryCode}
              onChange={(e) => setQueryCode(e.target.value)}
              placeholder="รหัสออเดอร์ เช่น CL-1001 หรือ เบอร์โทร"
              className="w-full pl-10 pr-4 py-3 text-sm bg-[#F7F7F5] border border-neutral-300 rounded-lg focus:outline-none focus:border-orange-500 font-mono-num"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#111215] hover:bg-orange-600 disabled:bg-neutral-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'กำลังค้นหา...' : 'ตรวจสอบสถานะ'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-3 text-xs text-neutral-500">
          <span>รหัสทดสอบ / ล่าสุด:</span>
          {quickCodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setQueryCode(code);
                void lookupOrder(code);
              }}
              className="font-mono-num text-orange-600 hover:underline cursor-pointer"
            >
              {code}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="mt-6 max-w-lg mx-auto p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 text-center">
            {errorMsg}
          </div>
        )}

        {trackedOrders.length > 0 && (
          <div className="mt-8 space-y-6">
            {trackedOrders.map((trackedOrder, orderIdx) => {
              const activeStepIdx = trackedOrder.status
                ? STEPS.findIndex((s) => s.key === trackedOrder.status)
                : -1;

              return (
                <div
                  key={trackedOrder.orderCode || orderIdx}
                  className="bg-[#FAFAFA] border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-neutral-200">
                    <div>
                      <p className="text-xs text-neutral-500">รหัสคำสั่งซื้อ</p>
                      <h3 className="text-xl font-bold text-[#111215] font-mono-num">
                        {trackedOrder.orderCode}
                      </h3>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        ผู้สั่งซื้อ: {trackedOrder.customerName} ·{' '}
                        {trackedOrder.paymentMethod &&
                          PAYMENT_METHOD_LABELS[trackedOrder.paymentMethod]}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-neutral-500">สถานะปัจจุบัน</p>
                      <p className="text-sm font-bold text-orange-600">
                        {trackedOrder.status ? ORDER_STATUS_LABELS[trackedOrder.status] : ''}
                      </p>
                      {trackedOrder.trackingNumber && (
                        <p className="text-xs text-neutral-700 font-mono-num mt-0.5">
                          เลขพัสดุ: {trackedOrder.trackingNumber}
                        </p>
                      )}
                    </div>
                  </div>

                  {trackedOrder.status === 'cancelled' ? (
                    <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                      คำสั่งซื้อนี้ถูกยกเลิกแล้ว หากมีข้อสงสัยกรุณาติดต่อร้านค้า
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {STEPS.map((step, idx) => {
                        const Icon = step.icon;
                        const reached = activeStepIdx >= idx;
                        return (
                          <div
                            key={step.key}
                            className={`p-3.5 rounded-xl border transition-colors ${
                              reached
                                ? 'bg-white border-orange-500 text-[#111215]'
                                : 'bg-neutral-100/70 border-neutral-200 text-neutral-400'
                            }`}
                          >
                            <Icon
                              className={`w-5 h-5 mb-2 ${
                                reached ? 'text-orange-600' : 'text-neutral-400'
                              }`}
                            />
                            <p className="text-xs font-semibold">{step.label}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      รายการสินค้า
                    </h4>
                    <div className="divide-y divide-neutral-200 bg-white border border-neutral-200 rounded-xl px-4">
                      {trackedOrder.items?.map((item, idx) => (
                        <div key={`${item.sku}-${idx}`} className="py-3 flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-md bg-[#F1F1EE] p-1 shrink-0">
                            <ShirtPreview
                              silhouette={item.silhouette}
                              primaryColor={item.primaryColor}
                              secondaryColor={item.secondaryColor}
                              accentColor={item.accentColor}
                              side={item.customPrint?.enabled ? 'back' : 'front'}
                              customName={item.customPrint?.name}
                              customNumber={item.customPrint?.number}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#111215] truncate">
                              {item.productName}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {item.colorwayName} · ไซส์ {item.size} × {item.quantity}
                            </p>
                            {item.customPrint?.enabled && (
                              <p className="text-[11px] text-orange-700">
                                สกรีน:{' '}
                                {[
                                  item.customPrint.name,
                                  item.customPrint.number,
                                  item.customPrint.subtitle,
                                ]
                                  .filter(Boolean)
                                  .join(' / ')}
                              </p>
                            )}
                          </div>
                          <span className="text-sm font-bold font-mono-num text-[#111215]">
                            ฿{(item.unitPrice * item.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between items-center pt-2 text-sm font-bold text-[#111215]">
                      <span>ยอดรวมทั้งหมด</span>
                      <span className="text-base font-mono-num">
                        ฿{(trackedOrder.total ?? 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
