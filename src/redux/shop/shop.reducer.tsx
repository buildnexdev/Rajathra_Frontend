import { ShopActionTypes, ShopState } from './shop.types';

const initialState: ShopState = {
  categories: [],
  featured: [],
  latest: [],
  bestSellers: [],
  storefront: null,
  banners: [],
  products: [],
  product: null,
  images: [],
  related: [],
  reviews: [],
  inWishlist: false,
  loading: false,
  error: null,
};

export default function shopReducer(state = initialState, action: any): ShopState {
  switch (action.type) {
    case ShopActionTypes.FETCH_HOME_REQUEST:
    case ShopActionTypes.FETCH_PRODUCTS_REQUEST:
    case ShopActionTypes.FETCH_PRODUCT_REQUEST:
      return { ...state, loading: true, error: null };
    case ShopActionTypes.FETCH_HOME_SUCCESS:
      return {
        ...state,
        loading: false,
        categories: action.payload.categories || [],
        featured: action.payload.featured || [],
        latest: action.payload.latest || [],
        bestSellers: action.payload.best_sellers || action.payload.bestSellers || [],
        storefront: action.payload.storefront || null,
        banners: action.payload.banners || [],
      };
    case ShopActionTypes.FETCH_PRODUCTS_SUCCESS:
      return { ...state, loading: false, products: action.payload || [] };
    case ShopActionTypes.FETCH_PRODUCT_SUCCESS:
      return {
        ...state,
        loading: false,
        product: action.payload.product,
        images: action.payload.images || [],
        related: action.payload.related || [],
        reviews: action.payload.reviews || [],
        inWishlist: !!action.payload.inWishlist,
      };
    case ShopActionTypes.FETCH_HOME_FAILURE:
    case ShopActionTypes.FETCH_PRODUCTS_FAILURE:
    case ShopActionTypes.FETCH_PRODUCT_FAILURE:
      return { ...state, loading: false, error: action.payload };
    default:
      return state;
  }
}
