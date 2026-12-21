import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  CircleDollarSign,
  Search,
  Camera,
  X,
  Plus,
  Minus,
  Trash2,
  User,
  Pause,
  Play,
  Receipt,
  Printer,
  RefreshCw,
  Package,
  Share2,
  Maximize2,
  Minimize2,
  Download,
} from 'lucide-react';
import { billingServices } from '../../../../redux/billing/billing.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import {
  buildBillHtml,
  buildReceiptHtml,
  printReceiptHtml,
} from '../../../../utils/invoiceReceipt';
import { downloadPosInvoicePdf } from './posInvoicePdf';
import StatusFilter from '../../../../components/panel/StatusFilter';
import '../../../../components/panel/pageHeader.scss';
import './billing.scss';

type CartLine = {
  key: string;
  product_id: number;
  product_name: string;
  image?: string;
  size: string;
  color: string;
  sku: string;
  barcode: string;
  quantity: number;
  price: number;
  item_discount: number;
  available_qty: number;
};

type HeldBill = {
  id: string;
  savedAt: string;
  cart: CartLine[];
  customer: typeof emptyCustomer;
  walkIn: boolean;
  billDiscount: string;
  couponDiscount: string;
  taxPercent: string;
  additionalCharges: string;
  roundOff: string;
  notes: string;
};

type InvoiceRow = {
  id: number;
  billingID?: number;
  invoice_no: string;
  customer_name: string;
  total: number;
  status: string;
  created_at?: string;
  order_id?: number;
  orderID?: number;
};

const emptyCustomer = {
  id: null as number | null,
  name: '',
  phone: '',
  whatsapp: '',
  address: '',
  email: '',
  city: 'Local',
  state: 'N/A',
  pincode: '000000',
  whatsapp_notify: true,
  email_notify: true,
  whatsapp_consent: false,
  preferred_language: 'en',
};

const HOLD_KEY = 'pos_held_bills';
const PAY_METHODS = [
  { id: 'cash', label: 'Cash' },
  { id: 'upi', label: 'UPI' },
  { id: 'card', label: 'Card' },
  { id: 'credit', label: 'Credit' },
  { id: 'gift_card', label: 'Gift Card' },
] as const;

function money(n: unknown) {
  return `₹${Number(n || 0).toFixed(2)}`;
}

function lineKey(row: { product_id: number; size?: string; color?: string; barcode?: string }) {
  return `${row.product_id}|${row.color || ''}|${row.size || ''}|${row.barcode || ''}`;
}

function loadHolds(): HeldBill[] {
  try {
    return JSON.parse(localStorage.getItem(HOLD_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveHolds(rows: HeldBill[]) {
  localStorage.setItem(HOLD_KEY, JSON.stringify(rows));
}

function stockToCart(row: any): CartLine {
  return {
    key: lineKey({
      product_id: row.product_id || row.productID || row.id,
      size: row.size,
      color: row.color,
      barcode: row.barcode || row.stock_code,
    }),
    product_id: Number(row.product_id || row.productID || row.id),
    product_name: row.product_name,
    image: row.image || row.variant_image || '',
    size: row.size || '',
    color: row.color || '',
    sku: row.stock_code || row.sku || row.product_code || '',
    barcode: row.barcode || row.stock_code || '',
    quantity: 1,
    price: Number(row.sale_price ?? row.variant_price ?? row.mrp ?? 0),
    item_discount: 0,
    available_qty: Number(row.available_qty || 0),
  };
}

function receiptFromSale(payload: {
  invoice: any;
  orderNumber: string;
  customer: typeof emptyCustomer;
  items: Array<{
    product_name: string;
    color?: string;
    size?: string;
    sku?: string;
    barcode?: string;
    quantity: number;
    price: number;
    item_discount?: number;
  }>;
  totals: any;
  payments: any[];
  company?: { name?: string | null; location?: string | null };
  taxPercent?: number;
  autoPrint?: boolean;
  receiptWidth?: '58mm' | '80mm';
  thermal?: boolean;
}) {
  const mode =
    (payload.payments || [])
      .map((p) => String(p.method || '').toUpperCase())
      .filter(Boolean)
      .join(' + ') || 'CASH';
  const taxPct = Number(payload.taxPercent);
  const billAddress = [
    payload.customer?.address,
    payload.customer?.city,
    payload.customer?.state,
    payload.customer?.pincode,
  ]
    .filter(Boolean)
    .join(', ');
  const receipt = {

    company: {
      name: payload.company?.name || 'Rajathra',
      location: payload.company?.location || undefined,
    },
    invoiceNo: payload.invoice?.invoice_no,
    orderNo: payload.orderNumber || 'NA',
    date: payload.invoice?.created_at || new Date(),
    dueDate: payload.invoice?.created_at || new Date(),
    terms: 'Due on Receipt',
    paymentMode: mode,
    billToName: payload.customer?.name || 'Walk-in Customer',
    billToPhone: payload.customer?.phone || '',
    billToLocation: payload.customer?.city || 'Local',
    billToAddress: billAddress,
    shipToName: payload.customer?.name || 'Walk-in Customer',
    shipToPhone: payload.customer?.phone || '',
    shipToLocation: payload.customer?.city || 'Local',
    shipToAddress: billAddress,
    items: (payload.items || []).map((i) => ({
      ...i,
      tax_percent: Number.isFinite(taxPct) ? taxPct : 0,
    })),
    subtotal: payload.totals?.subtotal,
    taxTotal: payload.totals?.tax_amount,
    taxPercent: Number.isFinite(taxPct) ? taxPct : 0,
    discount: Number(payload.totals?.discount || 0) + Number(payload.totals?.coupon_discount || 0),
    charges: payload.totals?.additional_charges,
    roundOff: payload.totals?.round_off,
    grandTotal: payload.totals?.total,
    amountReceived: payload.totals?.amount_received,
    changeAmount: payload.totals?.change_amount,
    payments: payload.payments,
    autoPrint: payload.autoPrint,
    receiptWidth: payload.receiptWidth || '80mm',
  };
  return payload.thermal ? buildBillHtml(receipt) : buildReceiptHtml(receipt);
}

function printInvoice(payload: Parameters<typeof receiptFromSale>[0]) {
  const html = receiptFromSale({ ...payload, autoPrint: true, thermal: true });
  if (!printReceiptHtml(html, 'bill')) toast.error('Allow popups to print invoice');
}

function printA4Invoice(payload: Parameters<typeof receiptFromSale>[0]) {
  const html = receiptFromSale({ ...payload, autoPrint: true, thermal: false });
  if (!printReceiptHtml(html, 'invoice')) toast.error('Allow popups to print invoice');
}

function downloadInvoice(payload: Parameters<typeof receiptFromSale>[0]) {
  downloadPosInvoicePdf({
    invoice: payload.invoice,
    orderNumber: payload.orderNumber,
    customer: payload.customer,
    items: payload.items,
    totals: payload.totals,
    payments: payload.payments,
    companyName: payload.company?.name || 'Rajathra',
  });
}

export default function BillingPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const canEdit = hasRight(rights, user, 'billing', 'edit');

  const scanRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<any>(null);
  const scanLoopRef = useRef<number | null>(null);

  const [scan, setScan] = useState('');
  const [hits, setHits] = useState<any[]>([]);
  const [stockFilter, setStockFilter] = useState('');
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customer, setCustomer] = useState(emptyCustomer);
  const [walkIn, setWalkIn] = useState(true);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);
  const [billingAddresses, setBillingAddresses] = useState<any[]>([]);
  const [billingAddressId, setBillingAddressId] = useState('');
  const [shippingAddressId, setShippingAddressId] = useState('');
  const [loyaltyBalance, setLoyaltyBalance] = useState(0);
  const [loyaltyPoints, setLoyaltyPoints] = useState('0');
  const [loyaltyValue, setLoyaltyValue] = useState(1);
  const [purchaseHistory, setPurchaseHistory] = useState<any[]>([]);
  const [receiptWidth, setReceiptWidth] = useState<'58mm' | '80mm'>('80mm');
  const [activeSession, setActiveSession] = useState<any>(null);
  const [billDiscount, setBillDiscount] = useState('0');
  const [groupPricing, setGroupPricing] = useState<any>(null);
  const [membershipBenefit, setMembershipBenefit] = useState<any>(null);
  const [giftCode, setGiftCode] = useState('');
  const [giftCard, setGiftCard] = useState<any>(null);
  const [giftAmount, setGiftAmount] = useState('');
  const [discountOverride, setDiscountOverride] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState('0');
  const [promoCode, setPromoCode] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [appliedPromoTitle, setAppliedPromoTitle] = useState('');
  const [taxPercent, setTaxPercent] = useState('5');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [roundOff, setRoundOff] = useState('0');
  const [notes, setNotes] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'card' | 'credit' | 'gift_card'>('cash');
  const [splitMode, setSplitMode] = useState(false);
  const [splitPays, setSplitPays] = useState([{ method: 'cash', amount: '', reference_no: '' }]);
  const [amountReceived, setAmountReceived] = useState('');
  const [payRef, setPayRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [holdsOpen, setHoldsOpen] = useState(false);
  const [holdsVisible, setHoldsVisible] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [invoiceBusyId, setInvoiceBusyId] = useState<number | null>(null);
  const [invVisible, setInvVisible] = useState(false);
  const [invQuery, setInvQuery] = useState('');
  const [holds, setHolds] = useState<any[]>([]);
  const [resumedHoldId, setResumedHoldId] = useState<number | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [lastSale, setLastSale] = useState<any>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(`pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    const syncFs = () => {
      const el = pageRef.current;
      const fsEl = document.fullscreenElement || (document as any).webkitFullscreenElement;
      const on = fsEl === el || !!el?.classList.contains('is-fullscreen');
      if (!fsEl && el) el.classList.remove('is-fullscreen');
      setIsFullscreen(on && !!el && (fsEl === el || el.classList.contains('is-fullscreen')));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs as any);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pageRef.current?.classList.contains('is-fullscreen')) {
        pageRef.current.classList.remove('is-fullscreen');
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs as any);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggleFullscreen = async () => {
    const el = pageRef.current;
    if (!el) return;
    try {
      const current =
        document.fullscreenElement || (document as any).webkitFullscreenElement;
      if (current === el) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if ((document as any).webkitExitFullscreen) (document as any).webkitExitFullscreen();
        el.classList.remove('is-fullscreen');
        setIsFullscreen(false);
        return;
      }
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
        return;
      }
      if ((el as any).webkitRequestFullscreen) {
        (el as any).webkitRequestFullscreen();
        setIsFullscreen(true);
        return;
      }
      // Fallback: CSS immersive mode when browser blocks Fullscreen API
      el.classList.toggle('is-fullscreen');
      setIsFullscreen(el.classList.contains('is-fullscreen'));
    } catch {
      el.classList.toggle('is-fullscreen');
      setIsFullscreen(el.classList.contains('is-fullscreen'));
      toast(el.classList.contains('is-fullscreen') ? 'Fullscreen on' : 'Fullscreen off');
    }
  };

  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, l) => s + Math.max(0, l.price * l.quantity - l.item_discount), 0);
    const discount = Math.max(0, Number(billDiscount) || 0);
    const coupon_discount = Math.max(0, Number(couponDiscount) || 0);
    const taxable = Math.max(0, subtotal - discount - coupon_discount);
    const tax_amount = Number(((taxable * (Number(taxPercent) || 0)) / 100).toFixed(2));
    const additional_charges = Math.max(0, Number(additionalCharges) || 0);
    const round_off = Number(roundOff) || 0;
    const loyaltyDiscount = Math.max(0, Number(((Number(loyaltyPoints) || 0) * loyaltyValue).toFixed(2)));
    const total = Number(Math.max(0, taxable + tax_amount + additional_charges + round_off - loyaltyDiscount).toFixed(2));
    const amount_received = Math.max(0, Number(amountReceived || total) || 0);
    const change_amount = Math.max(0, Number((amount_received - total).toFixed(2)));
    const outstanding = Math.max(0, Number((total - amount_received).toFixed(2)));
    return {
      subtotal: Number(subtotal.toFixed(2)),
      discount,
      coupon_discount,
      tax_amount,
      additional_charges,
      round_off,
      total,
      loyalty_discount: loyaltyDiscount,
      amount_received,
      change_amount,
      outstanding,
    };
  }, [cart, billDiscount, couponDiscount, taxPercent, additionalCharges, roundOff, amountReceived, loyaltyPoints, loyaltyValue]);

  const loadInvoices = useCallback(async (q = '') => {
    try {
      const { data } = await billingServices.http.get('/panel/billings', {
        params: q.trim() ? { q: q.trim() } : undefined,
      });
      setInvoices(data.items || []);
    } catch {
      setInvoices([]);
    }
  }, []);

  const invoiceKey = (inv: InvoiceRow) =>
    Number(inv.billingID || inv.id || 0) || String(inv.invoice_no || '');

  const exportInvoice = async (inv: InvoiceRow, mode: 'download' | 'print') => {
    const billingId = Number(inv.billingID || inv.id || 0);
    const lookup = billingId || inv.invoice_no;
    if (!lookup) {
      toast.error('Invoice id missing');
      return;
    }
    setInvoiceBusyId(billingId || -1);
    try {
      const data = await billingServices.getOne(lookup);
      const invoice = data.invoice || inv;
      const order = data.order || {};
      const items = (data.items || []).map((row: any) => ({
        product_name: row.product_name || 'Item',
        color: row.color || '',
        size: row.size || '',
        sku: row.sku || row.stock_code || '',
        barcode: row.barcode || '',
        quantity: Number(row.quantity || 0),
        price: Number(row.price || 0),
        item_discount: Number(row.item_discount || 0),
      }));
      const payload = {
        invoice,
        orderNumber: order.order_number || String(order.orderID || order.id || ''),
        customer: {
          ...emptyCustomer,
          name: order.shipping_name || invoice.customer_name || 'Walk-in Customer',
          phone: order.shipping_phone || '',
          address: order.shipping_address || '',
          email: invoice.customer_email || '',
          city: order.shipping_city || 'Local',
          state: order.shipping_state || 'N/A',
          pincode: order.shipping_pincode || '000000',
        },
        items,
        totals: data.totals || {
          subtotal: Number(invoice.amount || invoice.total || 0),
          discount: 0,
          coupon_discount: 0,
          tax_amount: Number(invoice.tax || 0),
          additional_charges: 0,
          round_off: 0,
          total: Number(invoice.total || 0),
          amount_received: Number(invoice.total || 0),
          change_amount: 0,
        },
        payments: data.payments || [],
        company: {
          name: user?.companyName || 'Rajathra',
          location: [user?.city, user?.state].filter(Boolean).join(', ') || undefined,
        },
        taxPercent: Number(taxPercent) || 0,
        receiptWidth,
      };
      if (mode === 'download') {
        downloadInvoice(payload);
        toast.success('Invoice PDF downloaded');
      } else {
        printInvoice(payload);
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not load invoice');
    } finally {
      setInvoiceBusyId(null);
    }
  };

  const refreshHolds = async () => {
    try {
      const { data } = await billingServices.http.get('/panel/pos/holds');
      setHolds(data.items || []);
    } catch {
      setHolds([]);
    }
  };

  const applyHeldPayload = (hold: any) => {
    const payload = hold?.payload || {};
    setCart(Array.isArray(payload.cart) ? payload.cart : []);
    setCustomer({ ...emptyCustomer, ...(payload.customer || {}) });
    setWalkIn(payload.walk_in !== false);
    setBillDiscount(String(payload.bill_discount ?? '0'));
    setDiscountOverride(true);
    const heldCustomerId = Number(payload.customer?.id || 0);
    if (heldCustomerId) {
      billingServices.http
        .get('/panel/customer-groups/pricing', { params: { user_id: heldCustomerId } })
        .then(({ data }) => setGroupPricing(data))
        .catch(() => setGroupPricing(null));
      billingServices.http
        .get(`/panel/memberships/customer/${heldCustomerId}`)
        .then(({ data }) => setMembershipBenefit(data.membership || null))
        .catch(() => setMembershipBenefit(null));
    } else {
      setGroupPricing(null);
      setMembershipBenefit(null);
    }
    setCouponDiscount(String(payload.coupon_discount ?? '0'));
    setTaxPercent(String(payload.tax_percent ?? taxPercent));
    setAdditionalCharges(String(payload.additional_charges ?? '0'));
    setRoundOff(String(payload.round_off ?? '0'));
    setNotes(String(payload.notes || ''));
    setAmountReceived(String(payload.amount_received ?? ''));
    setPayMethod((payload.pay_method || 'cash') as any);
    setPayRef(String(payload.pay_ref || ''));
    setSplitMode(!!payload.split_mode);
    if (Array.isArray(payload.split_pays) && payload.split_pays.length) setSplitPays(payload.split_pays);
    setResumedHoldId(Number(hold.id));
  };

  useEffect(() => {
    loadInvoices();
    scanRef.current?.focus();
    billingServices.http
      .get('/panel/pos/sessions/active')
      .then(async ({ data }) => {
        const session = data.session || null;
        setActiveSession(session);
        const local = loadHolds();
        if (session && local.length) {
          for (const row of local) {
            const cartRows = Array.isArray(row.cart) ? row.cart : [];
            if (!cartRows.length) continue;
            await billingServices.http.post('/panel/pos/holds', {
              cart: cartRows,
              customer: row.customer,
              walk_in: row.walkIn,
              bill_discount: row.billDiscount,
              coupon_discount: row.couponDiscount,
              tax_percent: row.taxPercent,
              additional_charges: row.additionalCharges,
              round_off: row.roundOff,
              notes: row.notes,
              total_amount: cartRows.reduce((sum: number, line: any) => sum + Number(line.price || 0) * Number(line.quantity || 0) - Number(line.item_discount || 0), 0),
            });
          }
          saveHolds([]);
        }
        await refreshHolds();
        const resumeId = searchParams.get('resume');
        if (resumeId && session) {
          const resumed = await billingServices.http.post(`/panel/pos/holds/${resumeId}/resume`);
          applyHeldPayload(resumed.data.hold);
          setSearchParams({}, { replace: true });
          toast.success('Bill resumed');
          await refreshHolds();
        }
      })
      .catch(() => setActiveSession(null));
    billingServices.http
      .get('/panel/ops/pos_settings')
      .then(({ data }) => {
        const width = data.items?.[0]?.payload?.receipt_width;
        if (width === '58mm' || width === '80mm') setReceiptWidth(width);
        const tax = data.items?.[0]?.payload?.tax_percent;
        if (tax != null && tax !== '') setTaxPercent(String(tax));
      })
      .catch(() => undefined);
  }, [loadInvoices]);

  useEffect(() => {
    if (holdsOpen) requestAnimationFrame(() => setHoldsVisible(true));
    else setHoldsVisible(false);
  }, [holdsOpen]);

  useEffect(() => {
    if (invOpen) requestAnimationFrame(() => setInvVisible(true));
    else setInvVisible(false);
  }, [invOpen]);

  useEffect(() => () => {
    stopCamera();
  }, []);

  const searchProducts = async (term: string) => {
    const q = term.trim();
    if (!q) {
      setHits([]);
      return;
    }
    setSearching(true);
    try {
      const { data } = await billingServices.http.get('/panel/pos/lookup', { params: { q } });
      const rows = (data.items || (data.item ? [data.item] : [])).filter(
        (r: any) => Number(r.available_qty) > 0
      );
      setHits(rows);
    } catch {
      setHits([]);
    } finally {
      setSearching(false);
    }
  };

  const addToCart = (row: any) => {
    const line = stockToCart(row);
    if (line.available_qty <= 0) {
      toast.error('Out of stock');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.key === line.key);
      if (idx >= 0) {
        const next = [...prev];
        const qty = next[idx].quantity + 1;
        if (qty > next[idx].available_qty) {
          toast.error(`Only ${next[idx].available_qty} available`);
          return prev;
        }
        next[idx] = { ...next[idx], quantity: qty };
        return next;
      }
      return [...prev, line];
    });
    setScan('');
    setHits([]);
    scanRef.current?.focus();
  };

  const resolveScan = async (code: string) => {
    const q = code.trim();
    if (!q) return;
    try {
      const { data } = await billingServices.http.get('/panel/pos/lookup', { params: { code: q } });
      const item = data.item;
      if (!item) {
        toast.error('Product not found');
        setHits(data.items || []);
        return;
      }
      addToCart(item);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Product not found');
    }
  };

  const updateQty = (key: string, qty: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.key !== key) return l;
          const nextQty = Math.max(0, qty);
          if (nextQty > l.available_qty) {
            toast.error(`Only ${l.available_qty} available`);
            return l;
          }
          return { ...l, quantity: nextQty };
        })
        .filter((l) => l.quantity > 0)
    );
  };

  const applyCustomer = async (c: any, fallbackPhone = '') => {
    setWalkIn(false);
    setCustomer({
      id: c.id,
      name: c.name || '',
      phone: c.phone || fallbackPhone,
      whatsapp: c.whatsapp || '',
      address: c.address || '',
      email: c.email && !String(c.email).endsWith('.local') ? c.email : '',
      city: c.city || 'Local',
      state: c.state || 'N/A',
      pincode: c.pincode || '000000',
      whatsapp_notify: c.whatsapp_notify !== 0 && c.whatsapp_notify !== false,
      email_notify: c.email_notify !== 0 && c.email_notify !== false,
      whatsapp_consent: c.whatsapp_consent === 1 || c.whatsapp_consent === true,
      preferred_language: c.preferred_language === 'ta' ? 'ta' : 'en',
    });
    setCustomerHits([]);
    setCustomerQuery('');
    setDiscountOverride(false);
    try {
      const { data } = await billingServices.http.get('/panel/customer-groups/pricing', { params: { user_id: c.id } });
      setGroupPricing(data);
    } catch {
      setGroupPricing(null);
    }
    try {
      const { data } = await billingServices.http.get(`/panel/memberships/customer/${c.id}`);
      setMembershipBenefit(data.membership || null);
    } catch {
      setMembershipBenefit(null);
    }
    try {
      const { data } = await billingServices.http.get(`/panel/pos/customers/${c.id}/orders`);
      setPurchaseHistory((data.orders || []).slice(0, 6));
    } catch {
      setPurchaseHistory([]);
    }
    try {
      const { data } = await billingServices.http.get(`/panel/customer-addresses/customer/${c.id}`);
      const addresses = data.addresses || [];
      setBillingAddresses(addresses.filter((row: any) => row.address_type !== 'shipping'));
      const shipping = data.shipping;
      const billing = data.billing;
      setShippingAddressId(shipping?.id ? String(shipping.id) : '');
      setBillingAddressId(billing?.id ? String(billing.id) : '');
      if (shipping) {
        setCustomer((current) => ({
          ...current,
          address: shipping.full_address || shipping.address_line1 || current.address,
          city: shipping.city || current.city,
          state: shipping.state || current.state,
          pincode: shipping.pincode || current.pincode,
          whatsapp: shipping.whatsapp || current.whatsapp,
        }));
      }
    } catch {
      setBillingAddresses([]);
      setBillingAddressId('');
      setShippingAddressId('');
    }
    try {
      const { data } = await billingServices.http.get(`/panel/loyalty/customer/${c.id}`);
      setLoyaltyBalance(Number(data.balance || 0));
      setLoyaltyValue(Number(data.settings?.redeem_value || 1));
      setLoyaltyPoints('0');
    } catch {
      setLoyaltyBalance(0);
      setLoyaltyPoints('0');
    }
  };

  useEffect(() => {
    if (discountOverride || walkIn || (!groupPricing?.group && !membershipBenefit)) return;
    const subtotal = cart.reduce((sum, line) => sum + Math.max(0, line.price * line.quantity - line.item_discount), 0);
    const groupExpected = groupPricing?.group ? subtotal * Number(groupPricing.group.discount_percent || 0) / 100 : 0;
    const membershipExpected = membershipBenefit ? subtotal * Number(membershipBenefit.discount_percent || 0) / 100 : 0;
    setBillDiscount(String(Number((groupExpected + membershipExpected).toFixed(2))));
  }, [cart, discountOverride, groupPricing, membershipBenefit, walkIn]);

  const searchCustomers = async (term = customerQuery) => {
    const q = term.trim();
    if (!q) {
      setCustomerHits([]);
      return;
    }
    try {
      const digits = q.replace(/\D/g, '');
      const { data } = await billingServices.http.get('/panel/pos/customers', {
        params: digits.length >= 10 ? { phone: digits.slice(-10) } : { q },
      });
      setCustomerHits(data.customers || data.items || []);
    } catch {
      setCustomerHits([]);
    }
  };

  const lookupCustomer = async () => {
    const phone = customer.phone.trim() || customerQuery.trim();
    if (!phone) {
      toast.error('Enter name, mobile or WhatsApp');
      return;
    }
    try {
      const digits = phone.replace(/\D/g, '');
      const { data } = await billingServices.http.get('/panel/pos/customers', {
        params: digits.length >= 10 ? { phone: digits.slice(-10) } : { q: phone },
      });
      const rows = data.customers || data.items || [];
      const c = data.customer || rows[0];
      if (!c) {
        toast('No saved customer — fill details to create');
        setWalkIn(false);
        setCustomerHits([]);
        return;
      }
      if (rows.length > 1 && digits.length < 10) {
        setCustomerHits(rows);
        return;
      }
      await applyCustomer(c, phone);
      toast.success('Customer loaded');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Customer lookup failed');
    }
  };

  const clearSale = (keepSale = false) => {
    setCart([]);
    setCustomer(emptyCustomer);
    setWalkIn(true);
    setCustomerQuery('');
    setCustomerHits([]);
    setBillingAddresses([]);
    setBillingAddressId('');
    setShippingAddressId('');
    setLoyaltyBalance(0);
    setLoyaltyPoints('0');
    setPurchaseHistory([]);
    setBillDiscount('0');
    setGroupPricing(null);
    setMembershipBenefit(null);
    setGiftCode('');
    setGiftCard(null);
    setGiftAmount('');
    setDiscountOverride(false);
    setCouponDiscount('0');
    setPromoCode('');
    setAppliedPromoTitle('');
    setAdditionalCharges('0');
    setRoundOff('0');
    setNotes('');
    setAmountReceived('');
    setPayRef('');
    setSplitMode(false);
    setSplitPays([{ method: 'cash', amount: '', reference_no: '' }]);
    setPayMethod('cash');
    if (!keepSale) setLastSale(null);
    requestIdRef.current = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    scanRef.current?.focus();
  };

  const holdBill = async () => {
    if (!activeSession) {
      toast.error('Open a POS session before holding a bill');
      return;
    }
    if (!cart.length) {
      toast.error('Cart is empty');
      return;
    }
    try {
      await billingServices.http.post('/panel/pos/holds', {
        cart,
        customer,
        walk_in: walkIn,
        bill_discount: billDiscount,
        coupon_discount: couponDiscount,
        tax_percent: taxPercent,
        additional_charges: additionalCharges,
        round_off: roundOff,
        notes,
        amount_received: amountReceived,
        pay_method: payMethod,
        pay_ref: payRef,
        split_mode: splitMode,
        split_pays: splitPays,
        total_amount: totals.total,
      });
      setResumedHoldId(null);
      clearSale();
      await refreshHolds();
      toast.success('Bill held');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not hold bill');
    }
  };

  const resumeBill = async (row: any) => {
    try {
      const { data } = await billingServices.http.post(`/panel/pos/holds/${row.id}/resume`);
      applyHeldPayload(data.hold);
      setHoldsOpen(false);
      await refreshHolds();
      toast.success('Bill resumed');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not resume bill');
    }
  };

  const deleteHeld = async (row: any) => {
    if (!window.confirm(`Delete ${row.hold_no || 'this held bill'}?`)) return;
    try {
      await billingServices.http.delete(`/panel/pos/holds/${row.id}`);
      await refreshHolds();
      toast.success('Held bill deleted');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not delete held bill');
    }
  };

  const stopCamera = () => {
    if (scanLoopRef.current) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  const startCamera = async () => {
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) {
      toast.error('Camera barcode not supported in this browser');
      return;
    }
    try {
      detectorRef.current = new Detector({ formats: ['ean_13', 'ean_8', 'code_128', 'qr_code', 'upc_a', 'upc_e'] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      });
      const loop = async () => {
        if (!videoRef.current || !detectorRef.current) return;
        try {
          const codes = await detectorRef.current.detect(videoRef.current);
          if (codes?.[0]?.rawValue) {
            const value = String(codes[0].rawValue);
            stopCamera();
            setScan(value);
            await resolveScan(value);
            return;
          }
        } catch {
          /* keep scanning */
        }
        scanLoopRef.current = requestAnimationFrame(loop);
      };
      scanLoopRef.current = requestAnimationFrame(loop);
    } catch {
      toast.error('Could not open camera');
      stopCamera();
    }
  };

  const lookupGiftCard = async () => {
    const code = giftCode.trim().toUpperCase();
    if (!code) {
      toast.error('Enter the gift card code');
      return;
    }
    try {
      const { data } = await billingServices.http.get(`/panel/gift-cards/code/${encodeURIComponent(code)}`);
      setGiftCard(data.item);
      setGiftCode(data.item?.card_code || code);
      const redeem = Math.min(Number(data.item?.balance || 0), Number(totals.total || 0));
      setGiftAmount(String(redeem));
      if (redeem + 0.05 >= Number(totals.total || 0)) setPayMethod('gift_card');
    } catch (err: any) {
      setGiftCard(null);
      toast.error(err?.response?.data?.message || 'Gift card code was not found');
    }
  };

  const buildPayments = () => {
    const redeem = Math.max(0, Number(giftAmount) || 0);
    if (splitMode) {
      return splitPays
        .map((p) => ({
          method: p.method,
          amount: Number(p.amount) || 0,
          reference_no: p.method === 'gift_card' ? (p.reference_no || giftCode) : p.reference_no,
          status: p.method === 'credit' ? 'pending' : 'paid',
        }))
        .filter((p) => p.amount > 0);
    }
    if (redeem > 0) {
      const rest = Number((Number(totals.total) - redeem).toFixed(2));
      const rows = [{ method: 'gift_card', amount: redeem, reference_no: giftCode, status: 'paid' }];
      if (rest > 0.009) {
        rows.push({
          method: payMethod === 'gift_card' ? 'cash' : payMethod,
          amount: rest,
          reference_no: payRef,
          status: payMethod === 'credit' ? 'pending' : 'paid',
        });
      }
      return rows;
    }
    return [
      {
        method: payMethod,
        amount: totals.total,
        reference_no: payMethod === 'gift_card' ? giftCode : payRef,
        status: payMethod === 'credit' ? 'pending' : 'paid',
      },
    ];
  };

  const checkout = async (print = true) => {
    if (!canCreate) {
      toast.error('No billing create permission');
      return;
    }
    if (!activeSession) {
      toast.error('Open a POS session before billing');
      return;
    }
    if (!cart.length) {
      toast.error('Cart is empty');
      return;
    }
    if (!walkIn) {
      if (!customer.name.trim() || !customer.phone.trim() || !customer.address.trim()) {
        toast.error('Customer name, mobile and address are required');
        return;
      }
    }
    if (payMethod === 'credit' && !canEdit) {
      toast.error('Credit sale needs billing edit permission');
      return;
    }
    if (splitMode && splitPays.some((p) => p.method === 'credit') && !canEdit) {
      toast.error('Credit sale needs billing edit permission');
      return;
    }

    if ((Number(giftAmount) > 0 || payMethod === 'gift_card') && !giftCode.trim() && !splitMode) {
      toast.error('Enter the gift card code');
      return;
    }
    const payments = buildPayments();
    const paySum = payments.reduce((s, p) => s + p.amount, 0);
    if (Math.abs(paySum - totals.total) > 0.05 && payMethod !== 'credit' && !payments.some((p) => p.method === 'credit')) {
      toast.error('Payment total must match grand total');
      return;
    }

    setBusy(true);
    try {
      const { data } = await billingServices.http.post('/panel/pos/checkout', {
        client_request_id: requestIdRef.current,
        hold_id: resumedHoldId || undefined,
        walk_in: walkIn,
        user_id: walkIn ? undefined : customer.id || undefined,
        userID: walkIn ? undefined : customer.id || undefined,
        customer: walkIn ? undefined : customer,
        shipping_name: walkIn ? customer.name.trim() || 'Walk-in Customer' : customer.name,
        shipping_phone: walkIn ? customer.phone.trim() || '0000000000' : customer.phone,
        shipping_whatsapp: customer.whatsapp,
        shipping_email: customer.email,
        customer_email: customer.email,
        whatsapp_consent: customer.whatsapp_consent,
        preferred_language: customer.preferred_language,
        shipping_address: walkIn ? 'Store pickup' : customer.address,
        shipping_city: walkIn ? 'Local' : customer.city || 'Local',
        shipping_state: walkIn ? 'N/A' : customer.state || 'N/A',
        shipping_pincode: walkIn ? '000000' : customer.pincode || '000000',
        shipping_address_id: walkIn ? undefined : shippingAddressId || undefined,
        billing_address_id: walkIn ? undefined : billingAddressId || undefined,
        billing_same: 0,
        billing_name: walkIn ? customer.name.trim() || 'Walk-in Customer' : customer.name,
        billing_phone: walkIn ? customer.phone.trim() || '0000000000' : customer.phone,
        billing_address: walkIn
          ? 'Store pickup'
          : (billingAddresses.find((row) => String(row.id) === String(billingAddressId))?.full_address || customer.address),
        billing_city: walkIn
          ? 'Local'
          : (billingAddresses.find((row) => String(row.id) === String(billingAddressId))?.city || customer.city || 'Local'),
        billing_state: walkIn
          ? 'N/A'
          : (billingAddresses.find((row) => String(row.id) === String(billingAddressId))?.state || customer.state || 'N/A'),
        billing_pincode: walkIn
          ? '000000'
          : (billingAddresses.find((row) => String(row.id) === String(billingAddressId))?.pincode || customer.pincode || '000000'),
        items: cart.map((l) => ({
          product_id: l.product_id,
          productID: l.product_id,
          product_name: l.product_name,
          size: l.size,
          color: l.color,
          quantity: l.quantity,
          price: l.price,
          item_discount: l.item_discount,
          barcode: l.barcode,
        })),
        discount: totals.discount,
        coupon_discount: totals.coupon_discount,
        promo_code: promoCode.trim() || undefined,
        tax_amount: totals.tax_amount,
        additional_charges: totals.additional_charges,
        round_off: totals.round_off,
        total: totals.total,
        loyalty_points: walkIn ? 0 : Number(loyaltyPoints) || 0,
        amount_received: Number(amountReceived || totals.total),
        payment_method: splitMode ? 'split' : payMethod,
        payments,
        notes,
      });

      setLastSale(data);
      toast.success(data.duplicate ? 'Already processed' : 'Sale completed');
      if (print) {
        printInvoice({
          invoice: data.invoice,
          orderNumber: data.orderNumber,
          customer: walkIn
            ? { ...emptyCustomer, ...customer, name: customer.name.trim() || 'Walk-in Customer', phone: customer.phone.trim() || '0000000000', address: 'Store pickup' }
            : customer,
          items: cart,
          totals: data.totals || totals,
          payments: data.payments || payments,
          company: {
            name: user?.companyName || 'Rajathra',
            location: [user?.city, user?.state].filter(Boolean).join(', ') || undefined,
          },
          taxPercent: Number(taxPercent) || 0,
          receiptWidth,
        });
      }
      setResumedHoldId(null);
      clearSale(true);
      loadInvoices();
      refreshHolds();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Checkout failed');
    } finally {
      setBusy(false);
    }
  };

  const shareWhatsApp = () => {
    if (!lastSale?.invoice) {
      toast.error('Complete a sale first');
      return;
    }
    const text = encodeURIComponent(
      `Invoice ${lastSale.invoice.invoice_no}\nOrder ${lastSale.orderNumber}\nTotal ${money(lastSale.totals?.total || lastSale.invoice.total)}\nThank you!`
    );
    const phone = String(lastSale.customer?.whatsapp || lastSale.customer?.phone || customer.whatsapp || customer.phone || '').replace(/\D/g, '');
    const local = phone.length > 10 ? phone.slice(-10) : phone;
    window.open(local ? `https://wa.me/91${local}?text=${text}` : `https://wa.me/?text=${text}`, '_blank');
  };

  return (
    <div className={`pos-page ${isFullscreen ? 'is-fullscreen' : ''}`} ref={pageRef}>
      <div className="pos-shell">
        <section className="pos-main">
          <div className="pos-topbar">
            <div className="pos-brand">
              <span className="pos-brand-mark"><CircleDollarSign size={22} /></span>
              <div>
                <h1>POS Billing</h1>
                <p>Total count: <strong>{hits.filter((h) => {
                  const qty = Number(h.available_qty || 0);
                  if (stockFilter === 'in') return qty > 0;
                  if (stockFilter === 'low') return qty > 0 && qty <= 5;
                  return true;
                }).length}</strong></p>
                {activeSession ? (
                  <p className="pos-session-live">{activeSession.session_no} · {activeSession.register_name}</p>
                ) : (
                  <p className="pos-session-live is-missing">No open session. <Link to="/panel/pos/sessions">Open session</Link></p>
                )}
              </div>
            </div>
            <div className="pos-top-actions">
              <label className="panel-list-search">
                <Search size={15} />
                <input
                  value={scan}
                  onChange={(e) => {
                    setScan(e.target.value);
                    searchProducts(e.target.value);
                  }}
                  placeholder="Search"
                />
              </label>
              <StatusFilter
                value={stockFilter}
                onChange={setStockFilter}
                options={[
                  { value: '', label: 'All stock' },
                  { value: 'in', label: 'In stock' },
                  { value: 'low', label: 'Low stock' },
                ]}
              />
              <button type="button" className="pos-chip" onClick={() => { refreshHolds(); setHoldsOpen(true); }}>
                <Pause size={14} /> Held ({holds.length})
              </button>
              <button type="button" className="pos-chip" onClick={() => { setInvQuery(''); loadInvoices(''); setInvOpen(true); }}>
                <Receipt size={14} /> Invoices
              </button>
              <button type="button" className="pos-chip" onClick={() => scanRef.current?.focus()}>
                <Plus size={14} /> Add
              </button>
              <button
                type="button"
                className={`pos-chip ${isFullscreen ? 'is-on' : ''}`}
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit full screen' : 'Full screen'}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                {isFullscreen ? 'Exit Full' : 'Full Screen'}
              </button>
            </div>
          </div>

          <div className="pos-body">
            <div className="pos-scan-block">
              <label className="pos-scan">
                <Search size={18} />
                <input
                  ref={scanRef}
                  value={scan}
                  onChange={(e) => {
                    setScan(e.target.value);
                    searchProducts(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      resolveScan(scan);
                    }
                  }}
                  placeholder="Scan barcode / search name, SKU, code"
                  autoFocus
                />
                <button
                  type="button"
                  className={`pos-scan-cam ${cameraOn ? 'is-on' : ''}`}
                  onClick={() => (cameraOn ? stopCamera() : startCamera())}
                  title="Camera scan"
                >
                  <Camera size={16} />
                </button>
              </label>
              {cameraOn && (
                <div className="pos-camera">
                  <video ref={videoRef} muted playsInline />
                </div>
              )}
            </div>

            <div className="pos-products-head">
              <h2>Available products</h2>
              <span>{searching ? 'Searching…' : `${hits.filter((h) => {
                const qty = Number(h.available_qty || 0);
                if (stockFilter === 'in') return qty > 0;
                if (stockFilter === 'low') return qty > 0 && qty <= 5;
                return true;
              }).length} in stock`}</span>
            </div>

            {!hits.filter((h) => {
              const qty = Number(h.available_qty || 0);
              if (stockFilter === 'in') return qty > 0;
              if (stockFilter === 'low') return qty > 0 && qty <= 5;
              return true;
            }).length ? (
              <div className="pos-empty">
                <strong>Ready to scan</strong>
                Scan a barcode or type a product name to see in-stock items
              </div>
            ) : (
              <div className="pos-grid">
                {hits.filter((h) => {
                  const qty = Number(h.available_qty || 0);
                  if (stockFilter === 'in') return qty > 0;
                  if (stockFilter === 'low') return qty > 0 && qty <= 5;
                  return true;
                }).map((h) => (
                  <button
                    key={`${h.inventory_id || h.variant_id}-${h.product_id}`}
                    type="button"
                    className="pos-product"
                    onClick={() => addToCart(h)}
                  >
                    <div className="pos-product-media">
                      {h.image || h.variant_image ? (
                        <img src={h.image || h.variant_image} alt="" />
                      ) : (
                        <Package size={22} />
                      )}
                    </div>
                    <div className="pos-product-body">
                      <strong>{h.product_name}</strong>
                      <span>{h.color || '—'} / {h.size || '—'} · {h.stock_code || h.barcode || h.sku || '—'}</span>
                      <div className="pos-product-foot">
                        <em>{money(h.sale_price ?? h.variant_price ?? h.mrp)}</em>
                        <span className="pos-stock">Stock {h.available_qty}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="pos-customer">
              <div className="pos-customer-top">
                <h2><User size={16} /> Customer</h2>
                <div className="pos-inline">
                  <button
                    type="button"
                    className="pos-chip"
                    onClick={() => {
                      setWalkIn(false);
                      setCustomer(emptyCustomer);
                      setPurchaseHistory([]);
                    }}
                  >
                    New customer
                  </button>
                  <label className="pos-toggle">
                    <input
                      type="checkbox"
                      checked={walkIn}
                      onChange={(e) => {
                        setWalkIn(e.target.checked);
                        if (e.target.checked) {
                          setCustomer(emptyCustomer);
                          setPurchaseHistory([]);
                          setGroupPricing(null);
                          setMembershipBenefit(null);
                          setDiscountOverride(false);
                          setBillDiscount('0');
                        }
                      }}
                    />
                    Walk-in
                  </label>
                </div>
              </div>
              <label className="span-2">
                Search name / phone / WhatsApp
                <div className="pos-inline">
                  <input
                    className="pos-input"
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        lookupCustomer();
                      }
                    }}
                    placeholder="Name, mobile or WhatsApp"
                  />
                  <button type="button" className="pos-btn" onClick={() => searchCustomers()}>Search</button>
                  <button type="button" className="pos-btn" onClick={lookupCustomer}>Find</button>
                </div>
              </label>
              {customerHits.length > 0 && (
                <div className="pos-customer-hits">
                  {customerHits.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      className="pos-customer-hit"
                      onClick={() => applyCustomer(row)}
                    >
                      <strong>{row.name}</strong>
                      <span>{row.phone || '—'} · {row.whatsapp || 'No WhatsApp'} · {row.email && !String(row.email).endsWith('.local') ? row.email : 'No email'}</span>
                    </button>
                  ))}
                </div>
              )}
              {walkIn ? (
                <div className="pos-form-grid">
                  <label>
                    Phone
                    <input className="pos-input" value={customer.phone} onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))} placeholder="Optional mobile" />
                  </label>
                  <label>
                    WhatsApp
                    <input className="pos-input" value={customer.whatsapp} onChange={(e) => setCustomer((c) => ({ ...c, whatsapp: e.target.value }))} placeholder="Optional WhatsApp" />
                  </label>
                  <label className="span-2">
                    Email
                    <input className="pos-input" value={customer.email} onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))} placeholder="Optional email" />
                  </label>
                  <label className="pos-toggle span-2">
                    <input
                      type="checkbox"
                      checked={customer.whatsapp_consent}
                      onChange={(e) => setCustomer((c) => ({ ...c, whatsapp_consent: e.target.checked }))}
                    />
                    WhatsApp consent
                  </label>
                </div>
              ) : (
                <div className="pos-form-grid">
                  <label className="span-2">
                    Mobile *
                    <input
                      className="pos-input"
                      value={customer.phone}
                      onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                      placeholder="10-digit mobile"
                    />
                  </label>
                  <label className="span-2">
                    Name *
                    <input className="pos-input" value={customer.name} onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value }))} />
                  </label>
                  <label>
                    WhatsApp
                    <input className="pos-input" value={customer.whatsapp} onChange={(e) => setCustomer((c) => ({ ...c, whatsapp: e.target.value }))} />
                  </label>
                  <label>
                    Email
                    <input className="pos-input" value={customer.email} onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))} />
                  </label>
                  <label className="span-2">
                    Address *
                    <input className="pos-input" value={customer.address} onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))} />
                  </label>
                  {billingAddresses.length > 0 && (
                    <label className="span-2">
                      Billing address
                      <select
                        className="pos-input"
                        value={billingAddressId}
                        onChange={(e) => setBillingAddressId(e.target.value)}
                      >
                        <option value="">Select billing address</option>
                        {billingAddresses.map((row) => (
                          <option key={row.id} value={row.id}>{row.title} · {row.full_address}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    City
                    <input className="pos-input" value={customer.city} onChange={(e) => setCustomer((c) => ({ ...c, city: e.target.value }))} />
                  </label>
                  <label>
                    Preferred language
                    <select
                      className="pos-input"
                      value={customer.preferred_language}
                      onChange={(e) => setCustomer((c) => ({ ...c, preferred_language: e.target.value }))}
                    >
                      <option value="en">English</option>
                      <option value="ta">Tamil</option>
                    </select>
                  </label>
                  <label className="pos-toggle">
                    <input
                      type="checkbox"
                      checked={customer.whatsapp_notify}
                      onChange={(e) => setCustomer((c) => ({ ...c, whatsapp_notify: e.target.checked }))}
                    />
                    WhatsApp notifications
                  </label>
                  <label className="pos-toggle">
                    <input
                      type="checkbox"
                      checked={customer.email_notify}
                      onChange={(e) => setCustomer((c) => ({ ...c, email_notify: e.target.checked }))}
                    />
                    Email notifications
                  </label>
                  <label className="pos-toggle span-2">
                    <input
                      type="checkbox"
                      checked={customer.whatsapp_consent}
                      onChange={(e) => setCustomer((c) => ({ ...c, whatsapp_consent: e.target.checked }))}
                    />
                    WhatsApp consent
                  </label>
                </div>
              )}
              {purchaseHistory.length > 0 && (
                <div className="pos-history">
                  <strong>Purchase history</strong>
                  {purchaseHistory.map((row) => (
                    <div key={row.id}>
                      <span>{row.order_number}</span>
                      <span>{money(row.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="pos-checkout">
          <div className="pos-checkout-head">
            <h2>Checkout</h2>
            <p>{cart.length ? `${cart.length} line(s) ready` : 'Add products to begin'}</p>
          </div>

          <div className="pos-cart">
            {!cart.length ? (
              <div className="pos-empty">Cart is empty</div>
            ) : (
              cart.map((l) => (
                <div key={l.key} className="pos-cart-row">
                  {l.image ? <img className="pos-thumb" src={l.image} alt="" /> : <span className="pos-thumb"><Package size={14} /></span>}
                  <div className="pos-cart-meta">
                    <strong>{l.product_name}</strong>
                    <span>{l.color || '—'} / {l.size || '—'} · {l.sku || l.barcode || '—'}</span>
                    <div className="pos-cart-controls">
                      <div className="pos-qty">
                        <button type="button" onClick={() => updateQty(l.key, l.quantity - 1)}><Minus size={12} /></button>
                        <input
                          type="number"
                          min={1}
                          value={l.quantity}
                          onChange={(e) => updateQty(l.key, Number(e.target.value) || 1)}
                        />
                        <button type="button" onClick={() => updateQty(l.key, l.quantity + 1)}><Plus size={12} /></button>
                      </div>
                      <input
                        className="pos-input disc"
                        type="number"
                        min={0}
                        title="Item discount"
                        value={l.item_discount}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((x) =>
                              x.key === l.key ? { ...x, item_discount: Math.max(0, Number(e.target.value) || 0) } : x
                            )
                          )
                        }
                      />
                      <span className="pos-line-total">{money(l.price * l.quantity - l.item_discount)}</span>
                      <button type="button" className="pos-btn danger" style={{ padding: '0.35rem' }} onClick={() => updateQty(l.key, 0)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                    {l.quantity >= l.available_qty && <span className="pos-warn">Max stock reached</span>}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pos-footer">
            <div className="pos-form-grid">
              <label>Bill discount
                <input
                  className="pos-input"
                  type="number"
                  value={billDiscount}
                  readOnly={Boolean(groupPricing?.group || membershipBenefit) && !canEdit}
                  onChange={(e) => {
                    setDiscountOverride(true);
                    setBillDiscount(e.target.value);
                  }}
                />
                {groupPricing?.group && (
                  <small>{groupPricing.group.name} · {groupPricing.group.discount_percent}% group discount</small>
                )}
                {membershipBenefit && (
                  <small>{membershipBenefit.plan_name} · {membershipBenefit.discount_percent}% membership discount</small>
                )}
              </label>
              {!walkIn && (
                <label>Redeem points
                  <input
                    className="pos-input"
                    type="number"
                    min="0"
                    max={loyaltyBalance}
                    value={loyaltyPoints}
                    onChange={(e) => setLoyaltyPoints(e.target.value)}
                  />
                  <small>{loyaltyBalance} points available · ₹{loyaltyValue} per point</small>
                </label>
              )}
              <label>Coupon code
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="pos-input"
                    value={promoCode}
                    onChange={(e) => {
                      setPromoCode(e.target.value.toUpperCase());
                      setAppliedPromoTitle('');
                    }}
                    placeholder="SAVE10"
                  />
                  <button
                    type="button"
                    className="pos-btn ghost"
                    disabled={promoBusy || !cart.length}
                    onClick={async () => {
                      const code = promoCode.trim().toUpperCase();
                      if (!code) {
                        toast.error('Enter a coupon code');
                        return;
                      }
                      setPromoBusy(true);
                      try {
                        const { data } = await billingServices.http.post('/panel/ecommerce/coupons/evaluate', {
                          coupon_code: code,
                          promo_code: code,
                          items: cart.map((l) => ({
                            product_id: l.product_id,
                            quantity: l.quantity,
                            price: l.price,
                          })),
                          subtotal: totals.subtotal,
                          channel: 'pos',
                          user_id: walkIn ? undefined : customer.id || undefined,
                        });
                        setCouponDiscount(String(Number(data.discount_amount) || 0));
                        setPromoCode(code);
                        setAppliedPromoTitle(data.promotion?.title || code);
                        toast.success(data.promotion?.title ? `Applied ${data.promotion.title}` : 'Coupon applied');
                      } catch (e: any) {
                        setAppliedPromoTitle('');
                        toast.error(e.response?.data?.message || 'Invalid coupon');
                      } finally {
                        setPromoBusy(false);
                      }
                    }}
                  >
                    {promoBusy ? '…' : 'Apply'}
                  </button>
                </div>
                {appliedPromoTitle ? <small>{appliedPromoTitle}</small> : null}
              </label>
              <label>Coupon ₹
                <input className="pos-input" type="number" value={couponDiscount} onChange={(e) => setCouponDiscount(e.target.value)} />
              </label>
              <label>GST %
                <input className="pos-input" type="number" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
              </label>
              <label>Charges
                <input className="pos-input" type="number" value={additionalCharges} onChange={(e) => setAdditionalCharges(e.target.value)} />
              </label>
              <label>Round off
                <input className="pos-input" type="number" value={roundOff} onChange={(e) => setRoundOff(e.target.value)} />
              </label>
              <label>Received
                <input className="pos-input" type="number" value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} placeholder={String(totals.total)} />
              </label>
            </div>

            <div className="pos-totals">
              <div><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
              <div><span>Discount</span><span>{money(totals.discount + totals.coupon_discount)}</span></div>
              {totals.loyalty_discount > 0 && <div><span>Loyalty</span><span>{money(totals.loyalty_discount)}</span></div>}
              <div><span>GST</span><span>{money(totals.tax_amount)}</span></div>
              <div><span>Charges</span><span>{money(totals.additional_charges)}</span></div>
              <div className="grand"><span>Grand Total</span><span>{money(totals.total)}</span></div>
              <div><span>Change</span><span>{money(totals.change_amount)}</span></div>
              {totals.outstanding > 0 && <div><span>Outstanding</span><span>{money(totals.outstanding)}</span></div>}
            </div>

            <div className="pos-form-grid">
              <label>Gift card code
                <input className="pos-input" value={giftCode} onChange={(e) => setGiftCode(e.target.value)} placeholder="RAJA-XXXX-2026" />
              </label>
              <label>Redeem amount
                <input className="pos-input" type="number" min="0" step="0.01" value={giftAmount} onChange={(e) => setGiftAmount(e.target.value)} />
              </label>
              <button type="button" className="pos-btn" onClick={lookupGiftCard}>Check gift card</button>
              {giftCard && <small>{giftCard.title} · balance {money(giftCard.balance)} · {giftCard.status}</small>}
            </div>

            <label className="pos-toggle">
              <input type="checkbox" checked={splitMode} onChange={(e) => setSplitMode(e.target.checked)} />
              Split payment
            </label>

            {!splitMode ? (
              <>
                <div className="pos-pay-methods">
                  {PAY_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={payMethod === m.id ? 'is-on' : ''}
                      disabled={m.id === 'credit' && !canEdit}
                      onClick={() => setPayMethod(m.id)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {(payMethod === 'upi' || payMethod === 'card') && (
                  <label className="pos-field">
                    Transaction reference
                    <input className="pos-input" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / Auth code" />
                  </label>
                )}
              </>
            ) : (
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                {splitPays.map((p, idx) => (
                  <div key={idx} className="pos-form-grid">
                    <label>
                      Method
                      <select
                        className="pos-input"
                        value={p.method}
                        onChange={(e) =>
                          setSplitPays((rows) => rows.map((r, i) => (i === idx ? { ...r, method: e.target.value } : r)))
                        }
                      >
                        {PAY_METHODS.map((m) => (
                          <option key={m.id} value={m.id} disabled={m.id === 'credit' && !canEdit}>{m.label}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Amount
                      <input
                        className="pos-input"
                        type="number"
                        value={p.amount}
                        onChange={(e) =>
                          setSplitPays((rows) => rows.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)))
                        }
                      />
                    </label>
                    <label className="span-2">
                      Reference
                      <input
                        className="pos-input"
                        value={p.reference_no}
                        onChange={(e) =>
                          setSplitPays((rows) => rows.map((r, i) => (i === idx ? { ...r, reference_no: e.target.value } : r)))
                        }
                      />
                    </label>
                  </div>
                ))}
                <button
                  type="button"
                  className="pos-btn"
                  onClick={() => setSplitPays((rows) => [...rows, { method: 'upi', amount: '', reference_no: '' }])}
                >
                  <Plus size={14} /> Add tender
                </button>
              </div>
            )}

            <label className="pos-field">
              Notes
              <input className="pos-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>

            <div className="pos-actions">
              <button type="button" className="pos-btn" onClick={holdBill}><Pause size={14} /> Hold</button>
              <button type="button" className="pos-btn danger" onClick={() => clearSale()}><Trash2 size={14} /> Clear</button>
              <button
                type="button"
                className="pos-pay-btn"
                disabled={busy || !canCreate || !activeSession}
                onClick={() => checkout(true)}
              >
                <Printer size={15} />
                {busy ? 'Processing…' : 'Pay & Print'}
              </button>
            </div>
            {lastSale && (
              <div className="pos-sale-card">
                <div className="pos-sale-head">
                  <strong>RAJATHRA</strong>
                  <span>{String(lastSale.payment_status || lastSale.invoice?.status || 'paid').toUpperCase()}</span>
                </div>
                <em>{money(lastSale.totals?.total || lastSale.invoice?.total)}</em>
                <p>Invoice: {lastSale.invoice?.invoice_no}</p>
                <p>Customer: {lastSale.customer?.name || 'Walk-in Customer'}</p>
                <div className="pos-sale-items">
                  {(lastSale.items || []).map((item: any) => (
                    <div key={item.orderItemID || `${item.product_name}-${item.size}-${item.color}`}>
                      <span>{item.product_name} – {item.size || '—'} / {item.color || '—'}</span>
                      <span>{item.quantity}</span>
                      <span>{money(Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0)) * Number(item.quantity || 0))}</span>
                    </div>
                  ))}
                </div>
                <p>Payment Method: {(lastSale.payments || []).map((row: any) => String(row.method || '').toUpperCase()).join(' + ') || '—'}</p>
                <p>Payment Status: {lastSale.payment_status || lastSale.invoice?.status || 'paid'}</p>
                <p>WhatsApp invoice notification: {(lastSale.notifications || []).find((row: any) => row.channel === 'whatsapp')?.status || 'pending'}</p>
                <p>Email invoice PDF: {(lastSale.notifications || []).find((row: any) => row.channel === 'email')?.status || 'pending'}</p>
                <div className="pos-inline">
                  <button
                    type="button"
                    className="pos-btn"
                    onClick={() =>
                      printInvoice({
                        invoice: lastSale.invoice,
                        orderNumber: lastSale.orderNumber,
                        customer: lastSale.customer || emptyCustomer,
                        items: lastSale.items || [],
                        totals: lastSale.totals,
                        payments: lastSale.payments || [],
                        company: { name: user?.companyName || 'Rajathra' },
                        receiptWidth,
                      })
                    }
                  >
                    <Printer size={14} /> Thermal {receiptWidth}
                  </button>
                  <button
                    type="button"
                    className="pos-btn"
                    onClick={() =>
                      printA4Invoice({
                        invoice: lastSale.invoice,
                        orderNumber: lastSale.orderNumber,
                        customer: lastSale.customer || emptyCustomer,
                        items: lastSale.items || [],
                        totals: lastSale.totals,
                        payments: lastSale.payments || [],
                        company: { name: user?.companyName || 'Rajathra' },
                      })
                    }
                  >
                    A4 print
                  </button>
                  <button
                    type="button"
                    className="pos-btn"
                    onClick={() =>
                      downloadInvoice({
                        invoice: lastSale.invoice,
                        orderNumber: lastSale.orderNumber,
                        customer: lastSale.customer || emptyCustomer,
                        items: lastSale.items || [],
                        totals: lastSale.totals,
                        payments: lastSale.payments || [],
                        company: { name: user?.companyName || 'Rajathra' },
                      })
                    }
                  >
                    <Download size={14} /> A4 PDF
                  </button>
                </div>
                <button type="button" className="pos-btn ghost" onClick={shareWhatsApp}>
                  <Share2 size={14} /> Share last invoice on WhatsApp
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {holdsOpen &&
        createPortal(
          <div className={`pos-overlay ${holdsVisible ? 'is-open' : ''}`}>
            <div className="pos-backdrop" onClick={() => setHoldsOpen(false)} />
            <aside className={`pos-offcanvas ${holdsVisible ? 'is-open' : ''}`}>
              <button type="button" className="pos-oc-close" onClick={() => setHoldsOpen(false)}><X size={18} /></button>
              <div className="pos-oc-head">
                <h2>Held Bills</h2>
                <p>Resume a held bill and continue payment on POS Billing</p>
              </div>
              <div className="pos-oc-body">
                {!holds.length ? (
                  <div className="pos-empty">No held bills</div>
                ) : (
                  holds.map((h) => (
                    <div key={h.id} className="pos-hold-row">
                      <div>
                        <strong>{h.hold_no} · {h.item_count} items · {money(h.total_amount)}</strong>
                        <div style={{ color: '#627d98', fontSize: '0.78rem' }}>
                          {new Date(h.saved_at).toLocaleString()} · {h.customer_name} · {h.cashier_name}
                        </div>
                      </div>
                      <button type="button" className="pos-chip is-on" onClick={() => resumeBill(h)}>
                        <Play size={14} /> Resume
                      </button>
                      <button type="button" className="pos-chip" onClick={() => deleteHeld(h)}>Delete</button>
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>,
          document.body
        )}

      {invOpen &&
        createPortal(
          <div className={`pos-overlay ${invVisible ? 'is-open' : ''}`}>
            <div className="pos-backdrop" onClick={() => setInvOpen(false)} />
            <aside className={`pos-offcanvas ${invVisible ? 'is-open' : ''}`}>
              <button type="button" className="pos-oc-close" onClick={() => setInvOpen(false)}><X size={18} /></button>
              <div className="pos-oc-head">
                <h2>Recent Invoices</h2>
                <p>POS and billing invoices</p>
              </div>
              <div className="pos-oc-body">
                <label className="pos-inv-search">
                  <Search size={15} />
                  <input
                    value={invQuery}
                    onChange={(e) => setInvQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        loadInvoices(invQuery);
                      }
                    }}
                    placeholder="Search invoice no / customer"
                  />
                  <button
                    type="button"
                    className="pos-inv-btn"
                    title="Search"
                    onClick={() => loadInvoices(invQuery)}
                  >
                    <RefreshCw size={14} />
                  </button>
                </label>
                {!invoices.length ? (
                  <div className="pos-empty">{invQuery.trim() ? 'No invoices match your search' : 'No invoices yet'}</div>
                ) : (
                  invoices.slice(0, 40).map((inv) => (
                    <div key={String(invoiceKey(inv))} className="pos-inv-row">
                      <div>
                        <strong>{inv.invoice_no}</strong>
                        <div style={{ color: '#627d98', fontSize: '0.78rem' }}>
                          {inv.customer_name} · {inv.status}
                        </div>
                      </div>
                      <div className="pos-inv-actions">
                        <strong>{money(inv.total)}</strong>
                        <button
                          type="button"
                          className="pos-inv-btn"
                          title="Download invoice"
                          disabled={invoiceBusyId === Number(inv.billingID || inv.id)}
                          onClick={() => exportInvoice(inv, 'download')}
                        >
                          <Download size={14} />
                        </button>
                        <button
                          type="button"
                          className="pos-inv-btn"
                          title="Print invoice"
                          disabled={invoiceBusyId === Number(inv.billingID || inv.id)}
                          onClick={() => exportInvoice(inv, 'print')}
                        >
                          <Printer size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}
