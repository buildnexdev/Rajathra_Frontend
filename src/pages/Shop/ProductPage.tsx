import { Formik, Form, Field } from 'formik';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchProductRequest } from '../../redux/shop/shop.action';
import { addToCartRequest } from '../../redux/cart/cart.action';
import { RootState } from '../../redux/store';
import ProductCard from '../../components/shop/ProductCard';
import { Loader } from '../../components/ui/Loader';
import { shopService } from '../../redux/shop/shop.services';
import apiClient from '../../services/apiClient';

export default function ProductPage() {
  const { slug = '' } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { product, images, related, reviews, loading, inWishlist } = useSelector((s: RootState) => s.shop);
  const { isAuthenticated, user } = useSelector((s: RootState) => s.auth);
  const [promos, setPromos] = useState<any[]>([]);
  const [reviewForm, setReviewForm] = useState({ order_id: '', order_item_id: '', rating: '5', title: '', description: '' });
  const [reviewBusy, setReviewBusy] = useState(false);

  useEffect(() => {
    if (slug) dispatch(fetchProductRequest(slug));
  }, [dispatch, slug]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await apiClient.get('/promotions', { skipLoading: true } as any);
        if (alive) setPromos(data.items || []);
      } catch {
        if (alive) setPromos([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading || !product) return <Loader />;

  const price = product.effective_price ?? (product.sale_price != null ? Number(product.sale_price) : Number(product.price));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <img
            src={(images[0] && images[0].image_url) || product.image || 'https://placehold.co/600x750'}
            alt={product.name}
            className="w-full rounded-2xl object-cover"
          />
        </div>
        <div>
          <p className="text-sm uppercase tracking-wide text-slate-500">{product.category_name} · {product.brand}</p>
          <h1 className="mt-2 font-display text-4xl">{product.name}</h1>
          <div className="mt-4 flex items-center gap-3">
            <strong className="text-2xl">₹{Number(price).toFixed(0)}</strong>
            {product.sale_price && <span className="text-slate-400 line-through">₹{Number(product.price).toFixed(0)}</span>}
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {Number(product.review_count || 0) ? `${Number(product.average_rating || 0).toFixed(2)} / 5 · ${product.review_count} reviews` : 'No reviews yet'}
          </p>
          <p className="mt-4 text-slate-600">{product.description}</p>
          <ul className="mt-4 space-y-1 text-sm text-slate-600">
            <li>SKU: {product.sku}</li>
            <li>Fabric: {product.fabric || '—'}</li>
            <li>Stock: {product.stock}</li>
          </ul>
          {promos.length > 0 && (
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-100">
              <p className="font-medium">Available promotions</p>
              <ul className="mt-2 space-y-1">
                {promos.slice(0, 4).map((row) => (
                  <li key={row.id}>
                    {row.title}
                    {row.promo_code ? ` · code ${row.promo_code}` : ''}
                    {row.promotion_type === 'percentage' && row.discount_percent
                      ? ` · ${row.discount_percent}% off`
                      : ''}
                    {row.promotion_type === 'flat' && row.discount_amount
                      ? ` · ₹${Number(row.discount_amount).toFixed(0)} off`
                      : ''}
                    {row.promotion_type === 'free_shipping' ? ' · Free shipping' : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product.stock > 0 ? (
            <Formik
              initialValues={{
                product_id: product.id,
                size: product.sizes?.[0] || 'M',
                color: product.colors?.[0] || 'Black',
                quantity: 1,
              }}
              onSubmit={(values) => {
                if (!isAuthenticated) {
                  toast.error('Please login to add items');
                  navigate('/login', { state: { from: `/product/${slug}` } });
                  return;
                }
                dispatch(addToCartRequest(values));
              }}
            >
              {({ values, setFieldValue }) => (
                <Form className="mt-6 space-y-4">
                  <div>
                    <p className="mb-2 text-sm font-medium">Size</p>
                    <div className="flex flex-wrap gap-2">
                      {(product.sizes || []).map((size: string) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setFieldValue('size', size)}
                          className={`rounded-lg border px-3 py-1.5 text-sm ${values.size === size ? 'border-slate-900 bg-slate-900 text-white' : 'border-stone-300 bg-white'}`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium">Color</p>
                    <div className="flex flex-wrap gap-2">
                      {(product.colors || []).map((color: string) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setFieldValue('color', color)}
                          className={`rounded-lg border px-3 py-1.5 text-sm ${values.color === color ? 'border-slate-900 bg-slate-900 text-white' : 'border-stone-300 bg-white'}`}
                        >
                          {color}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Field name="quantity" type="number" min="1" max={product.stock} className="input max-w-[120px]" />
                  <button type="submit" className="btn btn-primary">Add to Cart</button>
                </Form>
              )}
            </Formik>
          ) : (
            <p className="mt-6 font-medium text-red-600">Out of stock</p>
          )}

          {isAuthenticated && (
            <button
              type="button"
              className="btn btn-outline mt-3"
              onClick={async () => {
                try {
                  const data = await shopService.toggleWishlist(product.id);
                  toast.success(data.message);
                  dispatch(fetchProductRequest(slug));
                } catch (e: any) {
                  toast.error(e.response?.data?.message || 'Wishlist update failed');
                }
              }}
            >
              {inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            </button>
          )}
        </div>
      </div>

      <section className="mt-16">
        <h2 className="mb-2 font-display text-3xl">Customer reviews</h2>
        <p className="mb-6 text-sm text-slate-600">
          {Number(product.review_count || 0)
            ? `${Number(product.average_rating || 0).toFixed(2)} / 5 · ${product.review_count} approved review${Number(product.review_count) === 1 ? '' : 's'}`
            : 'No approved reviews yet'}
        </p>
        <div className="space-y-4">
          {(reviews || []).length === 0 ? (
            <p className="text-slate-500">Be the first to review this product after a verified purchase.</p>
          ) : (
            reviews.map((review: any) => (
              <article key={review.id} className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
                <p className="font-medium">
                  {review.customer_name} · {review.rating} / 5
                  {review.verified_purchase ? ' · Verified purchase' : ''}
                </p>
                {review.title ? <p className="mt-1 font-medium text-slate-800">{review.title}</p> : null}
                <p className="mt-2 text-slate-600">{review.message || review.description}</p>
                {review.image_url ? (
                  <img src={review.image_url} alt="" className="mt-3 max-h-48 rounded-xl object-cover" />
                ) : null}
                {review.admin_reply ? (
                  <p className="mt-3 rounded-xl bg-stone-50 p-3 text-sm text-slate-700">
                    <span className="font-medium">Rajathra reply:</span> {review.admin_reply}
                  </p>
                ) : null}
              </article>
            ))
          )}
        </div>

        {isAuthenticated && (
          <form
            className="mt-8 space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-200"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reviewForm.order_id) {
                toast.error('Enter your order number ID');
                return;
              }
              setReviewBusy(true);
              try {
                await apiClient.post('/products/reviews', {
                  order_id: Number(reviewForm.order_id),
                  order_item_id: reviewForm.order_item_id ? Number(reviewForm.order_item_id) : undefined,
                  product_id: product.id,
                  rating: Number(reviewForm.rating),
                  title: reviewForm.title,
                  description: reviewForm.description,
                });
                toast.success('Review submitted for moderation');
                setReviewForm({ order_id: '', order_item_id: '', rating: '5', title: '', description: '' });
                dispatch(fetchProductRequest(slug));
              } catch (err: any) {
                toast.error(err.response?.data?.message || 'Could not submit review');
              } finally {
                setReviewBusy(false);
              }
            }}
          >
            <h3 className="font-display text-xl">Write a review</h3>
            <p className="text-sm text-slate-500">
              Signed in as {user?.name || 'customer'}. Only verified purchasers can submit a review for this product.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                Order ID
                <input
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
                  value={reviewForm.order_id}
                  onChange={(e) => setReviewForm((f) => ({ ...f, order_id: e.target.value }))}
                  required
                />
              </label>
              <label className="text-sm">
                Order item ID (optional)
                <input
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
                  value={reviewForm.order_item_id}
                  onChange={(e) => setReviewForm((f) => ({ ...f, order_item_id: e.target.value }))}
                />
              </label>
              <label className="text-sm">
                Rating
                <select
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm((f) => ({ ...f, rating: e.target.value }))}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} stars</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Title
                <input
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                />
              </label>
            </div>
            <label className="block text-sm">
              Review
              <textarea
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
                rows={3}
                value={reviewForm.description}
                onChange={(e) => setReviewForm((f) => ({ ...f, description: e.target.value }))}
                required
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={reviewBusy}>
              {reviewBusy ? 'Submitting…' : 'Submit review'}
            </button>
          </form>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 font-display text-3xl">Related Products</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p: any) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
      <Link to="/shop" className="mt-8 inline-block text-sm text-amber-800">← Back to shop</Link>
    </div>
  );
}
