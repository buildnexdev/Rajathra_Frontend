import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchCartRequest, clearCart } from '../../redux/cart/cart.action';
import { RootState } from '../../redux/store';
import { ordersServices } from '../../redux/orders/orders.services';
import { Loader } from '../../components/ui/Loader';
import apiClient from '../../services/apiClient';

const schema = Yup.object({
  shipping_name: Yup.string().required('Name is required'),
  shipping_phone: Yup.string().required('Phone is required'),
  shipping_address: Yup.string().required('Address is required'),
  shipping_city: Yup.string().required('City is required'),
  shipping_state: Yup.string().required('State is required'),
  shipping_pincode: Yup.string().required('Pincode is required'),
  payment_method: Yup.string().required(),
  notes: Yup.string(),
});

export default function CheckoutPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { items, subtotal, shipping, total, loading } = useSelector((s: RootState) => s.cart);
  const user = useSelector((s: RootState) => s.auth.user);
  const [promoCode, setPromoCode] = useState(() => String((location.state as any)?.promo_code || '').toUpperCase());
  const [promoBusy, setPromoBusy] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    title?: string;
    discount_amount: number;
    free_shipping?: boolean;
  } | null>(null);
  const [autoTried, setAutoTried] = useState(false);
  const [shipQuote, setShipQuote] = useState<any>(null);
  const [shipBusy, setShipBusy] = useState(false);
  const [selectedMethodId, setSelectedMethodId] = useState<number | null>(null);
  const [quoteKey, setQuoteKey] = useState('');

  useEffect(() => {
    dispatch(fetchCartRequest());
  }, [dispatch]);

  const liveShipping = useMemo(() => {
    if (appliedPromo?.free_shipping) return 0;
    if (shipQuote?.selected) return Number(shipQuote.selected.fee) || 0;
    return shipping;
  }, [appliedPromo, shipQuote, shipping]);

  const summary = useMemo(() => {
    const discount = Number(appliedPromo?.discount_amount) || 0;
    const payable = Math.max(0, Number((subtotal + liveShipping - discount).toFixed(2)));
    return { discount, shipping: liveShipping, total: payable };
  }, [appliedPromo, liveShipping, subtotal]);

  const requestQuote = async (vals: {
    shipping_pincode?: string;
    shipping_city?: string;
    shipping_state?: string;
    payment_method?: string;
  }, methodId?: number | null) => {
    const pin = String(vals.shipping_pincode || '').trim();
    if (pin.length < 4) {
      setShipQuote(null);
      return;
    }
    const key = `${pin}|${vals.shipping_city || ''}|${vals.shipping_state || ''}|${vals.payment_method || ''}|${methodId || ''}|${subtotal}`;
    if (key === quoteKey && shipQuote) return;
    setShipBusy(true);
    try {
      const { data } = await apiClient.post('/shipping/quote', {
        subtotal,
        pincode: pin,
        city: vals.shipping_city,
        state: vals.shipping_state,
        payment_method: vals.payment_method,
        shipping_method_id: methodId || undefined,
      });
      setShipQuote(data);
      setQuoteKey(key);
      if (data.selected?.id != null) setSelectedMethodId(Number(data.selected.id));
      if (data.serviceable === false) {
        toast.error(data.message || 'Not serviceable for this pincode');
      }
    } catch (e: any) {
      setShipQuote(null);
      toast.error(e.response?.data?.message || 'Could not calculate shipping');
    } finally {
      setShipBusy(false);
    }
  };

  const applyPromo = async (codeOverride?: string, silent = false, shippingFee = liveShipping) => {
    const code = String(codeOverride || promoCode).trim().toUpperCase();
    if (!code) {
      if (!silent) toast.error('Enter a promo code');
      return;
    }
    setPromoBusy(true);
    try {
      const { data } = await apiClient.post('/promotions/evaluate', {
        promo_code: code,
        items: items.map((item: any) => ({
          product_id: item.productID || item.product_id,
          quantity: item.quantity,
          price: item.unitPrice ?? item.price,
          brand: item.brand,
          category_id: item.categoryID || item.category_id,
        })),
        subtotal,
        shipping_fee: shippingFee,
        channel: 'online',
      });
      setAppliedPromo({
        code,
        title: data.promotion?.title,
        discount_amount: Number(data.discount_amount) || 0,
        free_shipping: !!data.free_shipping,
      });
      setPromoCode(code);
      if (!silent) toast.success(data.promotion?.title ? `Applied ${data.promotion.title}` : 'Promo applied');
    } catch (e: any) {
      setAppliedPromo(null);
      if (!silent) toast.error(e.response?.data?.message || 'Invalid promo code');
    } finally {
      setPromoBusy(false);
    }
  };

  useEffect(() => {
    if (autoTried || !items.length || !promoCode) return;
    setAutoTried(true);
    applyPromo(promoCode, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, promoCode, autoTried]);

  if (loading && !items.length) return <Loader />;
  if (!items.length) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p>Your cart is empty.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="font-display text-4xl">Checkout</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <Formik
          initialValues={{
            shipping_name: user?.name || '',
            shipping_phone: user?.phone || '',
            shipping_address: user?.address || '',
            shipping_city: user?.city || '',
            shipping_state: user?.state || '',
            shipping_pincode: user?.pincode || '',
            payment_method: 'cod',
            notes: '',
            gift_card_code: '',
            gift_card_redeem: '',
            gift_card_amount: '',
            gift_card_title: 'Birthday Gift Card',
            gift_card_recipient: '',
            gift_card_email: '',
            gift_card_whatsapp: '',
          }}
          validationSchema={schema}
          onSubmit={async (values, { setSubmitting }) => {
            try {
              if (shipQuote && shipQuote.serviceable === false) {
                toast.error(shipQuote.message || 'Delivery is not available for this pincode');
                setSubmitting(false);
                return;
              }
              const data = await ordersServices.placeOrder({
                ...values,
                shipping_method_id: selectedMethodId || undefined,
                promo_code: appliedPromo?.code || promoCode.trim().toUpperCase() || undefined,
                coupon_code: appliedPromo?.code || promoCode.trim().toUpperCase() || undefined,
              });
              dispatch(clearCart());
              toast.success('Order placed successfully');
              navigate(`/orders/${data.orderId}`);
            } catch (e: any) {
              toast.error(e.response?.data?.message || 'Checkout failed');
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {({ isSubmitting, values, setFieldValue }) => (
            <Form className="space-y-4 rounded-2xl bg-white p-6 ring-1 ring-stone-200">
              <QuoteSync
                values={values}
                onQuote={(vals) => requestQuote(vals, selectedMethodId)}
              />
              <h2 className="text-lg font-semibold">Shipping Details</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm">Full Name</label>
                  <Field name="shipping_name" className="input" />
                  <ErrorMessage name="shipping_name" component="p" className="mt-1 text-sm text-red-600" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Phone</label>
                  <Field name="shipping_phone" className="input" />
                  <ErrorMessage name="shipping_phone" component="p" className="mt-1 text-sm text-red-600" />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm">Address</label>
                  <Field as="textarea" name="shipping_address" rows={3} className="input" />
                  <ErrorMessage name="shipping_address" component="p" className="mt-1 text-sm text-red-600" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">City</label>
                  <Field
                    name="shipping_city"
                    className="input"
                    onBlur={() => requestQuote(values, selectedMethodId)}
                  />
                  <ErrorMessage name="shipping_city" component="p" className="mt-1 text-sm text-red-600" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">State</label>
                  <Field
                    name="shipping_state"
                    className="input"
                    onBlur={() => requestQuote(values, selectedMethodId)}
                  />
                  <ErrorMessage name="shipping_state" component="p" className="mt-1 text-sm text-red-600" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Pincode</label>
                  <Field
                    name="shipping_pincode"
                    className="input"
                    onBlur={() => requestQuote(values, selectedMethodId)}
                  />
                  <ErrorMessage name="shipping_pincode" component="p" className="mt-1 text-sm text-red-600" />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm">Notes</label>
                  <Field as="textarea" name="notes" rows={2} className="input" />
                </div>
                {(shipQuote?.methods || []).length > 0 && (
                  <div className="md:col-span-2 space-y-2">
                    <p className="text-sm font-medium">Shipping method</p>
                    {shipQuote.methods.map((method: any) => (
                      <label key={String(method.id ?? method.name)} className="flex items-start gap-2 rounded-xl border border-stone-200 p-3 text-sm">
                        <input
                          type="radio"
                          name="shipping_method_pick"
                          checked={Number(selectedMethodId || 0) === Number(method.id || 0) || (!selectedMethodId && method.id == null && shipQuote.selected?.name === method.name)}
                          onChange={() => {
                            setSelectedMethodId(method.id != null ? Number(method.id) : null);
                            requestQuote(values, method.id != null ? Number(method.id) : null);
                          }}
                        />
                        <span>
                          <strong>{method.name}</strong>
                          <span className="ml-2">{method.fee === 0 ? 'Free' : `₹${Number(method.fee).toFixed(0)}`}</span>
                          <div className="text-xs text-slate-500">
                            {method.min_days}–{method.max_days} days
                            {method.estimated_from ? ` · ETA ${method.estimated_from} to ${method.estimated_to}` : ''}
                          </div>
                        </span>
                      </label>
                    ))}
                    {shipBusy && <p className="text-xs text-slate-500">Updating shipping…</p>}
                    {shipQuote.serviceable === false && (
                      <p className="text-sm text-red-600">{shipQuote.message}</p>
                    )}
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-sm">Gift card code</label>
                  <Field name="gift_card_code" className="input" placeholder="RAJA-XXXX-2026" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Redeem amount</label>
                  <Field name="gift_card_redeem" type="number" className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Buy gift card amount</label>
                  <Field name="gift_card_amount" type="number" className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Gift card title</label>
                  <Field name="gift_card_title" className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Recipient name</label>
                  <Field name="gift_card_recipient" className="input" />
                </div>
                <div>
                  <label className="mb-1 block text-sm">Recipient email</label>
                  <Field name="gift_card_email" className="input" />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm">Recipient WhatsApp</label>
                  <Field name="gift_card_whatsapp" className="input" />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Field
                      type="radio"
                      name="payment_method"
                      value="cod"
                      onClick={() => {
                        setFieldValue('payment_method', 'cod');
                        setTimeout(() => requestQuote({ ...values, payment_method: 'cod' }, selectedMethodId), 0);
                      }}
                    />{' '}
                    Cash on Delivery
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Field
                      type="radio"
                      name="payment_method"
                      value="online"
                      onClick={() => {
                        setFieldValue('payment_method', 'online');
                        setTimeout(() => requestQuote({ ...values, payment_method: 'online' }, selectedMethodId), 0);
                      }}
                    />{' '}
                    Online (Demo Paid)
                  </label>
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting || shipQuote?.serviceable === false}
              >
                {isSubmitting ? 'Placing order...' : 'Place Order'}
              </button>
            </Form>
          )}
        </Formik>

        <aside className="h-fit rounded-2xl bg-white p-5 ring-1 ring-stone-200">
          <h2 className="text-lg font-semibold">Order Summary</h2>
          <div className="mt-4 space-y-2 text-sm">
            {items.map((item: any) => (
              <div key={item.id} className="flex justify-between gap-3">
                <span>{item.name} × {item.quantity}</span>
                <strong>₹{Number(item.lineTotal).toFixed(0)}</strong>
              </div>
            ))}
            <div className="flex justify-between border-t pt-2"><span>Subtotal</span><strong>₹{subtotal.toFixed(0)}</strong></div>
            <div className="flex justify-between">
              <span>Shipping{shipQuote?.selected?.name ? ` · ${shipQuote.selected.name}` : ''}</span>
              <strong>{summary.shipping === 0 ? 'Free' : `₹${summary.shipping}`}</strong>
            </div>
            {shipQuote?.selected?.estimated_from && (
              <div className="text-xs text-slate-500">
                ETA {shipQuote.selected.estimated_from} to {shipQuote.selected.estimated_to}
              </div>
            )}
            {summary.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Promo{appliedPromo?.code ? ` (${appliedPromo.code})` : ''}</span>
                <strong>-₹{summary.discount.toFixed(0)}</strong>
              </div>
            )}
            <div className="flex justify-between text-base"><span>Total</span><strong>₹{summary.total.toFixed(0)}</strong></div>
          </div>
          <div className="mt-4 space-y-2 border-t pt-4">
            <label className="mb-1 block text-sm font-medium">Coupon / promo code</label>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={promoCode}
                onChange={(e) => {
                  setPromoCode(e.target.value.toUpperCase());
                  if (appliedPromo) setAppliedPromo(null);
                }}
                placeholder="SAVE10"
              />
              <button type="button" className="btn btn-outline" disabled={promoBusy} onClick={() => applyPromo()}>
                {promoBusy ? '…' : appliedPromo ? 'Re-apply' : 'Apply'}
              </button>
            </div>
            {appliedPromo && (
              <p className="text-xs text-emerald-700">
                {appliedPromo.title || appliedPromo.code} applied
                <button
                  type="button"
                  className="ml-2 underline"
                  onClick={() => {
                    setAppliedPromo(null);
                    setPromoCode('');
                  }}
                >
                  Remove
                </button>
              </p>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500">Cart baseline ₹{total.toFixed(0)} before address-based shipping/promo.</p>
        </aside>
      </div>
    </div>
  );
}

function QuoteSync({
  values,
  onQuote,
}: {
  values: any;
  onQuote: (vals: any) => void;
}) {
  useEffect(() => {
    const pin = String(values.shipping_pincode || '').trim();
    if (pin.length < 4) return;
    const t = setTimeout(() => onQuote(values), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.shipping_pincode, values.shipping_city, values.shipping_state, values.payment_method]);
  return null;
}
