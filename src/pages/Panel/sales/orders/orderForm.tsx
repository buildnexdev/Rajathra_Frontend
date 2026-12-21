/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Edit Date: 2026-12-17
 * Description: Order form page for the admin panel
 */
import { Formik, Form, Field, FieldArray } from 'formik';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import {
  ShoppingCart,
  MapPin,
  CreditCard,
  Save,
  Plus,
  Package,
  Truck,
  Ban,
  ArrowLeft,
  X,
} from 'lucide-react';
import { orderPanelServices } from '../../../../redux/orderPanel/orderPanel.services';
import { Loader } from '../../../../components/ui/Loader';
import './orders.scss';

const ORDER_STATUSES = [
  'pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered',
  'cancelled', 'return_requested', 'returned', 'refund_pending', 'refunded',
] as const;
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refund_pending', 'refunded'] as const;
const PAYMENT_METHODS = ['cod', 'online', 'cash', 'upi', 'card', 'credit', 'split', 'gift_card'] as const;
const ORDER_SOURCES = ['online', 'pos', 'admin'] as const;
const REFUND_STATUSES = ['none', 'pending', 'completed', 'failed'] as const;

type OrderItemForm = {
  product_id: string;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  quantity: string;
  price: string;
  item_discount: string;
  stock: string;
  image: string;
  variant_id: string;
  variantKey: string;
};

function money(value: unknown) {
  return `₹${Number(value || 0).toFixed(0)}`;
}

function formatDate(value: unknown) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function labelStatus(s: string) {
  return String(s || '').replace(/_/g, ' ');
}

function emptyItem(): OrderItemForm {
  return {
    product_id: '',
    product_name: '',
    sku: '',
    size: '',
    color: '',
    quantity: '1',
    price: '',
    item_discount: '0',
    stock: '',
    image: '',
    variant_id: '',
    variantKey: '',
  };
}

function calcTotal(values: {
  items?: OrderItemForm[];
  discount?: string | number;
  coupon_discount?: string | number;
  tax_amount?: string | number;
  shipping_fee?: string | number;
  subtotal?: number;
}) {
  const subtotal =
    values.subtotal != null
      ? Number(values.subtotal) || 0
      : (values.items || []).reduce(
          (sum, item) =>
            sum +
            Math.max(0, (Number(item.price) || 0) - (Number(item.item_discount) || 0)) * (Number(item.quantity) || 0),
          0
        );
  const discount = Number(values.discount) || 0;
  const coupon = Number(values.coupon_discount) || 0;
  const tax = Number(values.tax_amount) || 0;
  const ship = Number(values.shipping_fee) || 0;
  return Math.max(0, subtotal - discount - coupon + tax + ship);
}

function GroupDiscountSync({
  values,
  setFieldValue,
  percent,
  enabled,
  override,
}: {
  values: any;
  setFieldValue: (field: string, value: any) => void;
  percent: number;
  enabled: boolean;
  override: boolean;
}) {
  useEffect(() => {
    if (!enabled || override) return;
    const subtotal = (values.items || []).reduce((sum: number, item: OrderItemForm) => {
      const stock = Number(item.stock || 0);
      const qty = Number(item.quantity) || 0;
      if (!item.product_id || stock <= 0 || qty < 1 || qty > stock) return sum;
      return sum + Math.max(0, (Number(item.price) || 0) - (Number(item.item_discount) || 0)) * qty;
    }, 0);
    const next = Number((subtotal * percent / 100).toFixed(2)).toString();
    if (String(values.discount) !== next) setFieldValue('discount', next);
  }, [values.items, values.discount, percent, enabled, override, setFieldValue]);
  return null;
}

export default function OrderFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canOverrideDiscount = hasRight(rights, user, 'order', 'edit');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [groupPricing, setGroupPricing] = useState<any>(null);
  const [membershipBenefit, setMembershipBenefit] = useState<any>(null);
  const [giftCardCode, setGiftCardCode] = useState('');
  const [giftCardRedeem, setGiftCardRedeem] = useState('0');
  const [giftCardAmount, setGiftCardAmount] = useState('0');
  const [giftCardTitle, setGiftCardTitle] = useState('Birthday Gift Card');
  const [giftCardRecipient, setGiftCardRecipient] = useState('');
  const [giftCardEmail, setGiftCardEmail] = useState('');
  const [giftCardWhatsapp, setGiftCardWhatsapp] = useState('');
  const [discountOverride, setDiscountOverride] = useState(false);
  const [orderMeta, setOrderMeta] = useState<any | null>(null);
  const [existingItems, setExistingItems] = useState<any[]>([]);
  const [itemQuery, setItemQuery] = useState('');
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);

  const loadSavedAddresses = async (userId: string) => {
    if (!userId) {
      setSavedAddresses([]);
      return null;
    }
    try {
      const { data } = await orderPanelServices.http.get(`/panel/customer-addresses/customer/${userId}`);
      setSavedAddresses(data.addresses || []);
      return data;
    } catch {
      setSavedAddresses([]);
      return null;
    }
  };

  const applySavedAddress = (address: any, setFieldValue: (field: string, value: any) => void, kind: 'shipping' | 'billing') => {
    if (!address) return;
    const line = address.full_address || address.address_line1 || '';
    if (kind === 'shipping') {
      setFieldValue('shipping_address_id', String(address.id));
      setFieldValue('shipping_address', line);
      setFieldValue('shipping_city', address.city || '');
      setFieldValue('shipping_state', address.state || '');
      setFieldValue('shipping_pincode', address.pincode || '');
      setFieldValue('shipping_country', address.country || 'India');
      if (address.contact_person) setFieldValue('shipping_name', address.contact_person);
      if (address.phone) setFieldValue('shipping_phone', address.phone);
      if (address.whatsapp) setFieldValue('shipping_whatsapp', address.whatsapp);
    } else {
      setFieldValue('billing_address_id', String(address.id));
      setFieldValue('billing_address', line);
      setFieldValue('billing_city', address.city || '');
      setFieldValue('billing_state', address.state || '');
      setFieldValue('billing_pincode', address.pincode || '');
      setFieldValue('billing_country', address.country || 'India');
      setFieldValue('billing_name', address.contact_person || '');
      setFieldValue('billing_phone', address.phone || '');
    }
  };

  const [initial, setInitial] = useState({
    customer_type: 'walkin',
    user_id: '',
    order_source: 'admin',
    shipping_name: '',
    shipping_phone: '',
    shipping_whatsapp: '',
    shipping_email: '',
    whatsapp_consent: false,
    preferred_language: 'en',
    shipping_address_id: '',
    shipping_address: '',
    shipping_city: '',
    shipping_state: '',
    shipping_pincode: '',
    shipping_country: 'India',
    address_type: 'home',
    billing_same: true,
    billing_name: '',
    billing_phone: '',
    billing_address_id: '',
    billing_address: '',
    billing_city: '',
    billing_state: '',
    billing_pincode: '',
    billing_country: 'India',
    transaction_id: '',
    paid_amount: '0',
    notes: '',
    shipping_fee: '0',
    discount: '0',
    coupon_discount: '0',
    tax_amount: '0',
    status: 'pending',
    payment_method: 'cod',
    payment_status: 'pending',
    courier: '',
    tracking_number: '',
    tracking_url: '',
    expected_delivery_date: '',
    shipped_at: '',
    delivered_at: '',
    cancellation_reason: '',
    return_reason: '',
    refund_amount: '',
    refund_method: '',
    refund_status: 'none',
    is_active: true,
    inspection_done: false,
    items: [emptyItem()] as OrderItemForm[],
  });

  const allProductOptions = useMemo(() => {
    const rows: Array<{
      key: string;
      product_id: number;
      product_name: string;
      sku: string;
      size: string;
      color: string;
      price: number;
      stock: number;
      image: string;
      variant_id: string;
      label: string;
    }> = [];
    products.forEach((p) => {
      const variants = Array.isArray(p.variants) ? p.variants : [];
      const push = (v: any | null) => {
        const size = v?.size || '';
        const color = v?.color || '';
        const price = Number(v?.price ?? p.sale_price ?? p.price) || 0;
        const sku = String(v?.sku || v?.stock_code || v?.barcode || p.sku || '');
        const stock = Number(v?.available_qty ?? v?.stock ?? p.total_stock ?? 0) || 0;
        const label = `${p.name} · ${sku || 'SKU'} · ${color || '—'} / ${size || '—'} · ₹${price} · Stock ${stock}`;
        rows.push({
          key: `${p.id}-${color}-${size}-${v?.id || v?.productVariantID || 'base'}`,
          product_id: p.id,
          product_name: p.name,
          sku,
          size,
          color,
          price,
          stock,
          image: p.image || v?.image_url || '',
          variant_id: String(v?.id || v?.productVariantID || ''),
          label,
        });
      };
      if (variants.length) variants.forEach((v: any) => push(v));
      else push(null);
    });
    return rows;
  }, [products]);

  const productOptions = useMemo(() => {
    const term = itemQuery.trim().toLowerCase();
    if (!term) return allProductOptions;
    return allProductOptions.filter((row) =>
      `${row.product_name} ${row.sku} ${row.label}`.toLowerCase().includes(term)
    );
  }, [allProductOptions, itemQuery]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [prod, cust] = await Promise.all([
          orderPanelServices.http.get('/panel/products').catch(() => ({ data: { products: [] } })),
          orderPanelServices.http.get('/panel/customers').catch(() => ({ data: { customers: [] } })),
        ]);
        if (!alive) return;
        setProducts(prod.data.products || []);
        setCustomers(
          (cust.data.customers || []).filter(
            (customer: any) => customer.phone !== '0000000000' && customer.email !== 'walkin@buildnexkadai.local'
          )
        );

        if (isEdit && id) {
          setLoading(true);
          const { data } = await orderPanelServices.http.get(`/panel/orders/${id}`);
          if (!alive) return;
          const order = data.order;
          const items = data.items || [];
          setOrderMeta(order);
          setExistingItems(items);
          if (order?.user_id) loadSavedAddresses(String(order.user_id));
          setInitial({
            customer_type: order?.customer_type || (order?.user_id ? 'existing' : 'walkin'),
            user_id: order?.user_id ? String(order.user_id) : '',
            order_source: order?.order_source || 'admin',
            shipping_name: order?.shipping_name || '',
            shipping_phone: order?.shipping_phone || '',
            shipping_whatsapp: order?.shipping_whatsapp || order?.customer_whatsapp || '',
            shipping_email: [order?.shipping_email, order?.customer_email].find((value) => value && !String(value).endsWith('.local')) || '',
            whatsapp_consent: !!Number(order?.whatsapp_consent || order?.customer_whatsapp_consent),
            preferred_language: order?.preferred_language || order?.customer_language || 'en',
            shipping_address_id: order?.shippingAddressID ? String(order.shippingAddressID) : '',
            shipping_address: order?.shipping_address || '',
            shipping_city: order?.shipping_city || '',
            shipping_state: order?.shipping_state || '',
            shipping_pincode: order?.shipping_pincode || '',
            shipping_country: order?.shipping_country || 'India',
            address_type: order?.address_type || 'home',
            billing_same: order?.billing_same == null ? true : !!Number(order.billing_same),
            billing_name: order?.billing_name || '',
            billing_phone: order?.billing_phone || '',
            billing_address_id: order?.billingAddressID ? String(order.billingAddressID) : '',
            billing_address: order?.billing_address || '',
            billing_city: order?.billing_city || '',
            billing_state: order?.billing_state || '',
            billing_pincode: order?.billing_pincode || '',
            billing_country: order?.billing_country || 'India',
            transaction_id: order?.transaction_id || '',
            paid_amount: String(order?.paid_amount ?? '0'),
            notes: order?.notes || '',
            shipping_fee: String(order?.shipping_fee ?? '0'),
            discount: String(order?.discount ?? '0'),
            coupon_discount: String(order?.coupon_discount ?? '0'),
            tax_amount: String(order?.tax_amount ?? '0'),
            status: order?.status || 'pending',
            payment_method: order?.payment_method || 'cod',
            payment_status: order?.payment_status || 'pending',
            courier: order?.courier || '',
            tracking_number: order?.tracking_number || '',
            tracking_url: order?.tracking_url || '',
            expected_delivery_date: order?.expected_delivery_date
              ? String(order.expected_delivery_date).slice(0, 10)
              : '',
            shipped_at: order?.shipped_at ? String(order.shipped_at).slice(0, 16) : '',
            delivered_at: order?.delivered_at ? String(order.delivered_at).slice(0, 16) : '',
            cancellation_reason: order?.cancellation_reason || '',
            return_reason: order?.return_reason || '',
            refund_amount: order?.refund_amount != null ? String(order.refund_amount) : '',
            refund_method: order?.refund_method || '',
            refund_status: order?.refund_status || 'none',
            is_active: order ? !!Number(order.is_active) : true,
            inspection_done: false,
            items: items.length
              ? items.map((item: any) => ({
                  product_id: String(item.product_id || ''),
                  product_name: item.product_name || '',
                  sku: item.sku || '',
                  size: item.size || '',
                  color: item.color || '',
                  quantity: String(item.quantity || 1),
                  price: String(item.price || ''),
                  item_discount: String(item.item_discount || 0),
                  stock: '',
                  image: item.image || '',
                  variant_id: '',
                  variantKey: `${item.product_id}-${item.color || ''}-${item.size || ''}`,
                }))
              : [emptyItem()],
          });
        }
      } catch (e: any) {
        toast.error(e.response?.data?.message || 'Failed to load order form');
        if (isEdit) navigate('/panel/orders');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, isEdit, navigate]);

  if (loading) {
    return (
      <div className="ord-page">
        <div className="ord-loading"><Loader /><p>Loading order form...</p></div>
      </div>
    );
  }

  return (
    <div className="ord-page">
      <div className="ord-panel ord-form-page">
        <div className="ord-toolbar">
          <div className="ord-hero">
            <span className="ord-hero-icon"><ShoppingCart size={22} /></span>
            <div>
              <h1>{isEdit ? `Update ${orderMeta?.order_number || ''}` : 'Add Order'}</h1>
              <p>
                Total count: <strong>{isEdit ? existingItems.length : 1}</strong>
              </p>
            </div>
          </div>
          <div className="ord-toolbar-actions">
            <Link to="/panel/orders" className="ord-mini-btn">
              <ArrowLeft size={15} /> Back to Orders
            </Link>
          </div>
        </div>

        <Formik
          enableReinitialize
          initialValues={initial}
          onSubmit={async (values) => {
            setSaving(true);
            try {
              if (isEdit && id) {
                await orderPanelServices.http.put(`/panel/orders/${id}`, {
                  shipping_name: values.shipping_name,
                  shipping_phone: values.shipping_phone,
                  shipping_whatsapp: values.shipping_whatsapp,
                  shipping_email: values.shipping_email,
                  whatsapp_consent: values.whatsapp_consent,
                  preferred_language: values.preferred_language,
                  shipping_address_id: values.shipping_address_id ? Number(values.shipping_address_id) : null,
                  shipping_address: values.shipping_address,
                  shipping_city: values.shipping_city,
                  shipping_state: values.shipping_state,
                  shipping_pincode: values.shipping_pincode,
                  shipping_country: values.shipping_country,
                  address_type: values.address_type,
                  billing_same: values.billing_same,
                  billing_name: values.billing_same ? values.shipping_name : values.billing_name,
                  billing_phone: values.billing_same ? values.shipping_phone : values.billing_phone,
                  billing_address_id: values.billing_same
                    ? (values.billing_address_id || values.shipping_address_id ? Number(values.billing_address_id || values.shipping_address_id) : null)
                    : (values.billing_address_id ? Number(values.billing_address_id) : null),
                  billing_address: values.billing_same ? values.shipping_address : values.billing_address,
                  billing_city: values.billing_same ? values.shipping_city : values.billing_city,
                  billing_state: values.billing_same ? values.shipping_state : values.billing_state,
                  billing_pincode: values.billing_same ? values.shipping_pincode : values.billing_pincode,
                  billing_country: values.billing_same ? values.shipping_country : values.billing_country,
                  transaction_id: values.transaction_id,
                  paid_amount: Number(values.paid_amount) || 0,
                  notes: values.notes,
                  shipping_fee: Number(values.shipping_fee) || 0,
                  discount: Number(values.discount) || 0,
                  coupon_discount: Number(values.coupon_discount) || 0,
                  tax_amount: Number(values.tax_amount) || 0,
                  status: values.status,
                  payment_method: values.payment_method,
                  payment_status: values.payment_status,
                  order_source: values.order_source,
                  courier: values.courier,
                  tracking_number: values.tracking_number,
                  tracking_url: values.tracking_url,
                  expected_delivery_date: values.expected_delivery_date || null,
                  shipped_at: values.shipped_at || null,
                  delivered_at: values.delivered_at || null,
                  cancellation_reason: values.cancellation_reason,
                  return_reason: values.return_reason,
                  refund_amount: values.refund_amount !== '' ? Number(values.refund_amount) : null,
                  refund_method: values.refund_method,
                  refund_status: values.refund_status,
                  is_active: values.is_active,
                  inspection_done: values.inspection_done,
                });
                toast.success('Order updated');
              } else {
                const lineItems = (values.items || [])
                  .filter((item) => item.product_id && item.product_name)
                  .map((item) => ({
                    product_id: Number(item.product_id),
                    variant_id: item.variant_id ? Number(item.variant_id) : null,
                    product_name: item.product_name,
                    sku: item.sku || null,
                    size: item.size || null,
                    color: item.color || null,
                    quantity: Number(item.quantity) || 1,
                    price: Number(item.price) || 0,
                    item_discount: Number(item.item_discount) || 0,
                  }));
                if (!lineItems.length) {
                  toast.error('Add at least one product item');
                  setSaving(false);
                  return;
                }
                const invalidStock = (values.items || []).find((item) => {
                  if (!item.product_id) return false;
                  const stock = Number(item.stock || 0);
                  const qty = Number(item.quantity) || 0;
                  return stock <= 0 || qty < 1 || qty > stock;
                });
                if (invalidStock) {
                  const stock = Number(invalidStock.stock || 0);
                  toast.error(
                    stock <= 0
                      ? `${invalidStock.product_name} is out of stock`
                      : `${invalidStock.product_name} quantity must be between 1 and ${stock}`
                  );
                  setSaving(false);
                  return;
                }
                if (values.customer_type === 'existing' && !values.user_id) {
                  toast.error('Select an existing customer');
                  setSaving(false);
                  return;
                }
                await orderPanelServices.http.post('/panel/orders', {
                  customer_type: values.customer_type,
                  user_id: values.customer_type === 'existing' && values.user_id ? Number(values.user_id) : null,
                  order_source: values.order_source || 'admin',
                  shipping_name: values.shipping_name,
                  shipping_phone: values.shipping_phone,
                  shipping_whatsapp: values.shipping_whatsapp,
                  shipping_email: values.shipping_email,
                  whatsapp_consent: values.whatsapp_consent,
                  preferred_language: values.preferred_language,
                  shipping_address_id: values.shipping_address_id ? Number(values.shipping_address_id) : null,
                  shipping_address: values.shipping_address,
                  shipping_city: values.shipping_city,
                  shipping_state: values.shipping_state,
                  shipping_pincode: values.shipping_pincode,
                  shipping_country: values.shipping_country,
                  address_type: values.address_type,
                  billing_same: values.billing_same,
                  billing_name: values.billing_same ? values.shipping_name : values.billing_name,
                  billing_phone: values.billing_same ? values.shipping_phone : values.billing_phone,
                  billing_address_id: values.billing_same
                    ? (values.billing_address_id || values.shipping_address_id ? Number(values.billing_address_id || values.shipping_address_id) : null)
                    : (values.billing_address_id ? Number(values.billing_address_id) : null),
                  billing_address: values.billing_same ? values.shipping_address : values.billing_address,
                  billing_city: values.billing_same ? values.shipping_city : values.billing_city,
                  billing_state: values.billing_same ? values.shipping_state : values.billing_state,
                  billing_pincode: values.billing_same ? values.shipping_pincode : values.billing_pincode,
                  billing_country: values.billing_same ? values.shipping_country : values.billing_country,
                  transaction_id: values.transaction_id,
                  paid_amount: Number(values.paid_amount) || 0,
                  notes: values.notes,
                  shipping_fee: Number(values.shipping_fee) || 0,
                  discount: Number(values.discount) || 0,
                  coupon_discount: Number(values.coupon_discount) || 0,
                  tax_amount: Number(values.tax_amount) || 0,
                  payment_method: values.payment_method,
                  gift_card_code: giftCardCode,
                  gift_card_redeem: Number(giftCardRedeem) || 0,
                  gift_card_amount: Number(giftCardAmount) || 0,
                  gift_card_title: giftCardTitle,
                  gift_card_recipient: giftCardRecipient || values.shipping_name,
                  gift_card_email: giftCardEmail || values.shipping_email,
                  gift_card_whatsapp: giftCardWhatsapp || values.shipping_whatsapp || values.shipping_phone,
                  payment_status: values.payment_status,
                  is_active: values.is_active,
                  courier: values.courier,
                  tracking_number: values.tracking_number,
                  tracking_url: values.tracking_url,
                  expected_delivery_date: values.expected_delivery_date || null,
                  items: lineItems,
                });
                toast.success('Order created');
              }
              navigate('/panel/orders');
            } catch (e: any) {
              toast.error(e.response?.data?.message || 'Could not save order');
            } finally {
              setSaving(false);
            }
          }}
        >
          {({ values, setFieldValue }) => {
            const subtotal = isEdit
              ? Number(orderMeta?.subtotal) || 0
              : (values.items || []).reduce((sum, item) => {
                  const stock = Number(item.stock || 0);
                  const qty = Number(item.quantity) || 0;
                  if (!item.product_id || stock <= 0 || qty < 1 || qty > stock) return sum;
                  return sum + Math.max(0, (Number(item.price) || 0) - (Number(item.item_discount) || 0)) * qty;
                }, 0);
            const total = calcTotal({ ...values, subtotal }) + (isEdit ? 0 : Number(giftCardAmount) || 0);
            return (
              <Form className="ord-form-page-body">
                <GroupDiscountSync
                  values={values}
                  setFieldValue={setFieldValue}
                  percent={Number(groupPricing?.group?.discount_percent || 0) + Number(membershipBenefit?.discount_percent || 0)}
                  enabled={!isEdit && values.customer_type === 'existing' && Boolean(groupPricing?.group || membershipBenefit)}
                  override={discountOverride}
                />
                <section className="ord-card">
                  <div className="ord-card-head"><MapPin size={16} /><h3>Customer & shipping</h3></div>
                  <div className="ord-form-grid">
                    {!isEdit && (
                      <label>
                        <span>Customer type</span>
                        <Field
                          as="select"
                          name="customer_type"
                          className="ord-input"
                          onChange={(e: any) => {
                            setFieldValue('customer_type', e.target.value);
                            if (e.target.value !== 'existing') {
                              setFieldValue('user_id', '');
                              setGroupPricing(null);
                              setDiscountOverride(false);
                            }
                          }}
                        >
                          <option value="existing">Existing</option>
                          <option value="new">New</option>
                          <option value="walkin">Walk-in</option>
                        </Field>
                      </label>
                    )}
                    {!isEdit && values.customer_type === 'existing' && (
                      <label>
                        <span>Customer</span>
                        <Field
                          as="select"
                          name="user_id"
                          className="ord-input"
                          onChange={(e: any) => {
                            const id = e.target.value;
                            setFieldValue('user_id', id);
                            const customer = customers.find((c) => String(c.id) === String(id));
                            if (!customer) return;
                            setFieldValue('shipping_name', customer.name || '');
                            setFieldValue('shipping_phone', customer.phone || '');
                            setFieldValue('shipping_whatsapp', customer.whatsapp || '');
                            setFieldValue('shipping_email', customer.email && !String(customer.email).endsWith('.local') ? customer.email : '');
                            setFieldValue('whatsapp_consent', !!Number(customer.whatsapp_consent));
                            setFieldValue('preferred_language', customer.preferred_language === 'ta' ? 'ta' : 'en');
                            setFieldValue('shipping_address', customer.address || '');
                            setFieldValue('shipping_city', customer.city || '');
                            setFieldValue('shipping_state', customer.state || '');
                            setFieldValue('shipping_pincode', customer.pincode || '');
                            loadSavedAddresses(id).then((data) => {
                              applySavedAddress(data?.shipping, setFieldValue, 'shipping');
                              applySavedAddress(data?.billing, setFieldValue, 'billing');
                            });
                            setDiscountOverride(false);
                            orderPanelServices.http
                              .get('/panel/customer-groups/pricing', { params: { user_id: customer.id } })
                              .then(({ data }) => setGroupPricing(data))
                              .catch(() => setGroupPricing(null));
                            orderPanelServices.http
                              .get(`/panel/memberships/customer/${customer.id}`)
                              .then(({ data }) => setMembershipBenefit(data.membership || null))
                              .catch(() => setMembershipBenefit(null));
                          }}
                        >
                          <option value="">Select customer</option>
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>{c.name} ({c.phone || c.email})</option>
                          ))}
                        </Field>
                      </label>
                    )}
                    <label>
                      <span>Order source</span>
                      <Field as="select" name="order_source" className="ord-input">
                        {ORDER_SOURCES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </Field>
                    </label>
                    {isEdit && (
                      <label>
                        <span>Order date</span>
                        <input className="ord-input" disabled value={formatDate(orderMeta?.created_at)} />
                      </label>
                    )}
                    <label>
                      <span>Shipping name</span>
                      <Field name="shipping_name" className="ord-input" />
                    </label>
                    <label>
                      <span>Phone</span>
                      <Field name="shipping_phone" className="ord-input" />
                    </label>
                    <label>
                      <span>WhatsApp</span>
                      <Field name="shipping_whatsapp" className="ord-input" readOnly={values.customer_type === 'existing'} />
                    </label>
                    <label>
                      <span>Email</span>
                      <Field name="shipping_email" type="email" className="ord-input" readOnly={values.customer_type === 'existing'} />
                    </label>
                    <label>
                      <span>Preferred language</span>
                      <Field as="select" name="preferred_language" className="ord-input" disabled={values.customer_type === 'existing'}>
                        <option value="en">English</option>
                        <option value="ta">Tamil</option>
                      </Field>
                    </label>
                    <label className="ord-check" style={{ alignSelf: 'end' }}>
                      <Field type="checkbox" name="whatsapp_consent" disabled={values.customer_type === 'existing'} />
                      <span>WhatsApp consent</span>
                    </label>
                    <label>
                      <span>Address type</span>
                      <Field as="select" name="address_type" className="ord-input">
                        <option value="home">Home</option>
                        <option value="office">Office</option>
                      </Field>
                    </label>
                    {savedAddresses.length > 0 && (
                      <label className="ord-span-2">
                        <span>Shipping address</span>
                        <select
                          className="ord-input"
                          value={values.shipping_address_id}
                          onChange={(e) => {
                            const address = savedAddresses.find((row) => String(row.id) === e.target.value);
                            applySavedAddress(address, setFieldValue, 'shipping');
                          }}
                        >
                          <option value="">Select shipping address</option>
                          {savedAddresses.filter((row) => row.address_type !== 'billing').map((row) => (
                            <option key={row.id} value={row.id}>{row.title} · {row.full_address}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="ord-span-2">
                      <span>Address</span>
                      <Field name="shipping_address" className="ord-input" />
                    </label>
                    <label>
                      <span>City</span>
                      <Field name="shipping_city" className="ord-input" />
                    </label>
                    <label>
                      <span>State</span>
                      <Field name="shipping_state" className="ord-input" />
                    </label>
                    <label>
                      <span>Pincode</span>
                      <Field name="shipping_pincode" className="ord-input" />
                    </label>
                    <label>
                      <span>Country</span>
                      <Field name="shipping_country" className="ord-input" />
                    </label>
                    <label className="ord-check" style={{ alignSelf: 'end' }}>
                      <Field type="checkbox" name="billing_same" />
                      <span>Billing address same as shipping</span>
                    </label>
                    {!values.billing_same && (
                      <>
                        <label>
                          <span>Billing name</span>
                          <Field name="billing_name" className="ord-input" />
                        </label>
                        <label>
                          <span>Billing phone</span>
                          <Field name="billing_phone" className="ord-input" />
                        </label>
                        {savedAddresses.length > 0 && (
                          <label className="ord-span-2">
                            <span>Billing address</span>
                            <select
                              className="ord-input"
                              value={values.billing_address_id}
                              onChange={(e) => {
                                const address = savedAddresses.find((row) => String(row.id) === e.target.value);
                                applySavedAddress(address, setFieldValue, 'billing');
                              }}
                            >
                              <option value="">Select billing address</option>
                              {savedAddresses.filter((row) => row.address_type !== 'shipping').map((row) => (
                                <option key={row.id} value={row.id}>{row.title} · {row.full_address}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label className="ord-span-2">
                          <span>Billing address</span>
                          <Field name="billing_address" className="ord-input" />
                        </label>
                        <label>
                          <span>Billing city</span>
                          <Field name="billing_city" className="ord-input" />
                        </label>
                        <label>
                          <span>Billing state</span>
                          <Field name="billing_state" className="ord-input" />
                        </label>
                        <label>
                          <span>Billing pincode</span>
                          <Field name="billing_pincode" className="ord-input" />
                        </label>
                        <label>
                          <span>Billing country</span>
                          <Field name="billing_country" className="ord-input" />
                        </label>
                      </>
                    )}
                    <label className="ord-span-2">
                      <span>Notes</span>
                      <Field name="notes" className="ord-input" />
                    </label>
                  </div>
                </section>

                <section className="ord-card">
                  <div className="ord-card-head"><Truck size={16} /><h3>Shipping & delivery</h3></div>
                  <div className="ord-form-grid">
                    <label>
                      <span>Shipping partner</span>
                      <Field name="courier" className="ord-input" placeholder="Delhivery / BlueDart" />
                    </label>
                    <label>
                      <span>Shipping status</span>
                      <input
                        className="ord-input"
                        disabled
                        value={isEdit ? String(orderMeta?.fulfillment_status || 'unfulfilled').replace(/_/g, ' ') : 'unfulfilled'}
                      />
                    </label>
                    <label>
                      <span>Tracking number</span>
                      <Field name="tracking_number" className="ord-input" />
                    </label>
                    <label className="ord-span-2">
                      <span>Tracking URL</span>
                      <Field name="tracking_url" className="ord-input" />
                    </label>
                    <label>
                      <span>Expected delivery</span>
                      <Field name="expected_delivery_date" type="date" className="ord-input" />
                    </label>
                    <label>
                      <span>Shipped date</span>
                      <Field name="shipped_at" type="datetime-local" className="ord-input" />
                    </label>
                    <label>
                      <span>Delivered date</span>
                      <Field name="delivered_at" type="datetime-local" className="ord-input" />
                    </label>
                  </div>
                </section>

                <section className="ord-card">
                  <div className="ord-card-head"><CreditCard size={16} /><h3>Status, payment & totals</h3></div>
                  <div className="ord-form-grid">
                    {!isEdit && (
                      <label>
                        <span>Order status</span>
                        <input className="ord-input" disabled value="Pending" />
                      </label>
                    )}
                    {isEdit && (
                      <label>
                        <span>Order status</span>
                        <Field as="select" name="status" className="ord-input">
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>{labelStatus(s)}</option>
                          ))}
                        </Field>
                      </label>
                    )}
                    <label>
                      <span>Payment method</span>
                      <Field as="select" name="payment_method" className="ord-input">
                        {PAYMENT_METHODS.map((s) => (
                          <option key={s} value={s}>{s.toUpperCase()}</option>
                        ))}
                      </Field>
                    </label>
                    <label>
                      <span>Payment status</span>
                      <Field as="select" name="payment_status" className="ord-input">
                        {PAYMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>{labelStatus(s)}</option>
                        ))}
                      </Field>
                    </label>
                    <label className="ord-check" style={{ alignSelf: 'end' }}>
                      <Field type="checkbox" name="is_active" />
                      <span>Is Active</span>
                    </label>
                    <label>
                      <span>Transaction ID</span>
                      <Field name="transaction_id" className="ord-input" />
                    </label>
                    <label>
                      <span>Paid amount</span>
                      <Field name="paid_amount" type="number" className="ord-input" />
                    </label>
                    <label>
                      <span>Balance amount</span>
                      <input className="ord-input" disabled value={money(Math.max(0, total - (Number(values.paid_amount) || 0)))} />
                    </label>
                    <label>
                      <span>Refund amount</span>
                      <Field name="refund_amount" type="number" className="ord-input" disabled={!isEdit} />
                    </label>
                    <label>
                      <span>Discount</span>
                      <Field name="discount">
                        {({ field }: any) => (
                          <input
                            {...field}
                            type="number"
                            className="ord-input"
                            readOnly={!isEdit && Boolean(groupPricing?.group || membershipBenefit) && !canOverrideDiscount}
                            onChange={(e) => {
                              setDiscountOverride(true);
                              setFieldValue('discount', e.target.value);
                            }}
                          />
                        )}
                      </Field>
                      {groupPricing?.group && (
                        <small>{groupPricing.group.name} applies {groupPricing.group.discount_percent}% automatically</small>
                      )}
                      {membershipBenefit && (
                        <small>{membershipBenefit.plan_name} applies {membershipBenefit.discount_percent}% membership discount</small>
                      )}
                    </label>
                    <label>
                      <span>Coupon discount</span>
                      <Field name="coupon_discount" type="number" className="ord-input" />
                    </label>
                    <label>
                      <span>GST / Tax</span>
                      <Field name="tax_amount" type="number" className="ord-input" />
                    </label>
                    <label>
                      <span>Shipping fee</span>
                      <Field name="shipping_fee" type="number" className="ord-input" />
                    </label>
                  </div>
                  <div className="ord-form-totals">
                    <span>Subtotal {money(subtotal)}</span>
                    <strong>Grand Total {money(total)}</strong>
                  </div>
                  <p className="ord-total-note">Grand total is calculated as Subtotal − Discount − Coupon + GST + Shipping.</p>
                  {!isEdit && (
                    <div className="ord-form-grid">
                      <label>
                        <span>Gift card code</span>
                        <input className="ord-input" value={giftCardCode} onChange={(e) => setGiftCardCode(e.target.value)} placeholder="RAJA-XXXX-2026" />
                      </label>
                      <label>
                        <span>Gift card redeem (₹)</span>
                        <input className="ord-input" type="number" min="0" step="0.01" value={giftCardRedeem} onChange={(e) => setGiftCardRedeem(e.target.value)} />
                      </label>
                      <label>
                        <span>Buy gift card (₹)</span>
                        <input className="ord-input" type="number" min="0" step="0.01" value={giftCardAmount} onChange={(e) => setGiftCardAmount(e.target.value)} />
                      </label>
                      <label>
                        <span>Gift card title</span>
                        <input className="ord-input" value={giftCardTitle} onChange={(e) => setGiftCardTitle(e.target.value)} />
                      </label>
                      <label>
                        <span>Gift recipient</span>
                        <input className="ord-input" value={giftCardRecipient} onChange={(e) => setGiftCardRecipient(e.target.value)} placeholder={values.shipping_name} />
                      </label>
                      <label>
                        <span>Recipient email</span>
                        <input className="ord-input" value={giftCardEmail} onChange={(e) => setGiftCardEmail(e.target.value)} />
                      </label>
                      <label>
                        <span>Recipient WhatsApp</span>
                        <input className="ord-input" value={giftCardWhatsapp} onChange={(e) => setGiftCardWhatsapp(e.target.value)} />
                      </label>
                    </div>
                  )}
                </section>

                {isEdit && (
                  <section className="ord-card">
                    <div className="ord-card-head"><Ban size={16} /><h3>Cancellation & return</h3></div>
                    <div className="ord-form-grid">
                      <label className="ord-span-2">
                        <span>Cancellation reason</span>
                        <Field name="cancellation_reason" className="ord-input" />
                      </label>
                      <label className="ord-span-2">
                        <span>Return reason</span>
                        <Field name="return_reason" className="ord-input" />
                      </label>
                      <label>
                        <span>Refund amount</span>
                        <Field name="refund_amount" type="number" className="ord-input" />
                      </label>
                      <label>
                        <span>Refund method</span>
                        <Field name="refund_method" className="ord-input" placeholder="UPI / Bank / COD reverse" />
                      </label>
                      <label>
                        <span>Refund status</span>
                        <Field as="select" name="refund_status" className="ord-input">
                          {REFUND_STATUSES.map((s) => (
                            <option key={s} value={s}>{labelStatus(s)}</option>
                          ))}
                        </Field>
                      </label>
                      <label className="ord-check" style={{ alignSelf: 'end' }}>
                        <Field type="checkbox" name="inspection_done" />
                        <span>Inspection done (restock)</span>
                      </label>
                    </div>
                  </section>
                )}

                {!isEdit && (
                  <section className="ord-card">
                    <div className="ord-card-head">
                      <Package size={16} />
                      <h3>Order items</h3>
                      <button
                        type="button"
                        className="ord-mini-btn"
                        style={{ marginLeft: 'auto' }}
                        onClick={() => setFieldValue('items', [...values.items, emptyItem()])}
                      >
                        <Plus size={14} /> Add item
                      </button>
                    </div>
                    <input
                      className="ord-input"
                      value={itemQuery}
                      onChange={(e) => setItemQuery(e.target.value)}
                      placeholder="Search product name or SKU"
                      style={{ marginBottom: '0.65rem' }}
                    />
                    <FieldArray name="items">
                      {({ remove }) => (
                        <div className="ord-items-table-wrap">
                          <table className="ord-items-table">
                            <thead>
                              <tr>
                                <th />
                                <th>Product / variant</th>
                                <th>SKU</th>
                                <th>Size</th>
                                <th>Colour</th>
                                <th>Stock</th>
                                <th>Qty</th>
                                <th>Price</th>
                                <th>Discount</th>
                                <th>Total</th>
                                <th />
                              </tr>
                            </thead>
                            <tbody>
                              {values.items.map((item, index) => {
                                const stock = Number(item.stock || 0);
                                const qty = Number(item.quantity) || 0;
                                const outOfStock = Boolean(item.product_id) && stock <= 0;
                                const qtyInvalid = Boolean(item.product_id) && (outOfStock || qty < 1 || qty > stock);
                                const lineTotal =
                                  outOfStock || qtyInvalid
                                    ? 0
                                    : Math.max(0, (Number(item.price) || 0) - (Number(item.item_discount) || 0)) * qty;
                                const rowOptions = productOptions.some((p) => p.key === item.variantKey)
                                  ? productOptions
                                  : [
                                      ...productOptions,
                                      ...allProductOptions.filter((p) => p.key === item.variantKey),
                                    ];
                                return (
                                  <tr key={index} className={qtyInvalid ? 'is-invalid' : ''}>
                                    <td>
                                      {item.image ? <img className="ord-item-thumb" src={item.image} alt="" /> : <span className="ord-item-thumb" />}
                                    </td>
                                    <td>
                                      <select
                                        className="ord-input"
                                        value={item.variantKey}
                                        onChange={(e) => {
                                          const opt = allProductOptions.find((p) => p.key === e.target.value);
                                          if (!opt) {
                                            setFieldValue(`items.${index}`, emptyItem());
                                            return;
                                          }
                                          setFieldValue(`items.${index}`, {
                                            product_id: String(opt.product_id),
                                            product_name: opt.product_name,
                                            sku: opt.sku,
                                            size: opt.size,
                                            color: opt.color,
                                            quantity: opt.stock > 0 ? '1' : '0',
                                            price: String(opt.price),
                                            item_discount: item.item_discount || '0',
                                            stock: String(opt.stock),
                                            image: opt.image,
                                            variant_id: opt.variant_id,
                                            variantKey: opt.key,
                                          });
                                        }}
                                      >
                                        <option value="">Select product / variant</option>
                                        {rowOptions.map((p) => (
                                          <option key={p.key} value={p.key} disabled={p.stock <= 0}>
                                            {p.stock <= 0 ? `${p.label} · Out of stock` : p.label}
                                          </option>
                                        ))}
                                      </select>
                                      {outOfStock && <small className="ord-item-error">Out of stock. Choose another size or colour.</small>}
                                      {!outOfStock && qtyInvalid && (
                                        <small className="ord-item-error">Quantity must be between 1 and {stock}.</small>
                                      )}
                                    </td>
                                    <td><input className="ord-input" value={item.sku || '—'} disabled title={item.sku || ''} /></td>
                                    <td><input className="ord-input" value={item.size || '—'} disabled /></td>
                                    <td><input className="ord-input" value={item.color || '—'} disabled /></td>
                                    <td>
                                      <span className={`ord-stock-pill ${stock > 0 ? 'is-ok' : item.product_id ? 'is-out' : ''}`}>
                                        {item.stock === '' ? '—' : stock}
                                      </span>
                                    </td>
                                    <td>
                                      <Field name={`items.${index}.quantity`}>
                                        {({ field }: any) => (
                                          <input
                                            {...field}
                                            type="number"
                                            min={stock > 0 ? 1 : 0}
                                            max={stock > 0 ? stock : 0}
                                            disabled={!item.product_id || stock <= 0}
                                            className="ord-input qty"
                                            onChange={(e) => {
                                              const next = e.target.value;
                                              if (next === '') {
                                                setFieldValue(`items.${index}.quantity`, '');
                                                return;
                                              }
                                              const numeric = Math.max(0, Number(next) || 0);
                                              const capped = stock > 0 ? Math.min(numeric, stock) : 0;
                                              setFieldValue(`items.${index}.quantity`, String(capped));
                                            }}
                                          />
                                        )}
                                      </Field>
                                    </td>
                                    <td><input className="ord-input price" value={item.price || ''} disabled /></td>
                                    <td>
                                      <Field
                                        name={`items.${index}.item_discount`}
                                        type="number"
                                        min="0"
                                        max={item.price || undefined}
                                        className="ord-input"
                                        disabled={!item.product_id}
                                      />
                                    </td>
                                    <td><strong>{money(lineTotal)}</strong></td>
                                    <td>
                                      {values.items.length > 1 ? (
                                        <button type="button" className="icon-action delete" onClick={() => remove(index)}>
                                          <X size={14} />
                                        </button>
                                      ) : null}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </FieldArray>
                  </section>
                )}

                {isEdit && (
                  <section className="ord-card">
                    <div className="ord-card-head"><Package size={16} /><h3>Items summary</h3></div>
                    <div className="ord-items">
                      {existingItems.map((item) => (
                        <div key={item.id} className="ord-item-row">
                          <div>
                            <strong>{item.product_name}</strong>
                            <span>{item.sku || '—'} · {item.color || '—'} · {item.size || '—'} · Qty {item.quantity}</span>
                          </div>
                          <strong>{money(Math.max(0, Number(item.price) - Number(item.item_discount || 0)) * Number(item.quantity))}</strong>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div className="ord-form-page-actions">
                  <Link to="/panel/orders" className="ord-mini-btn">Cancel</Link>
                  <button type="submit" className="ord-btn-primary" disabled={saving}>
                    <Save size={15} /> {saving ? 'Saving…' : isEdit ? 'Update Order' : 'Create Order'}
                  </button>
                </div>
              </Form>
            );
          }}
        </Formik>
      </div>
    </div>
  );
}
