/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Products Page for the Rajathra website
 * Edit Date: 2026-12-16
*/
import { Formik, Form, Field, FieldArray } from 'formik';
import * as Yup from 'yup';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Package,
  Plus,
  Search,
  LayoutGrid,
  Table2,
  Pencil,
  Trash2,
  X,
  Hash,
  IndianRupee,
  Save,
  Image as ImageIcon,
  Tag,
  Star,
  Type,
  FolderTree,
  Tags,
  Percent,
  Palette,
  Ruler,
  Shirt,
  Users,
  Upload,
  Camera,
  FileText,
  Eye,
  RefreshCw,
  Globe,
  Layers,
  ShoppingBag,
  Download,
  Copy,
  ChevronLeft,
  ChevronRight,
  Printer,
  Tag as TagIcon,
  Filter,
} from 'lucide-react';
import { catalogServices } from '../../../../redux/catalog/catalog.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import { Loader } from '../../../../components/ui/Loader';
import TablePagination from '../../../../components/panel/TablePagination';
import {
  buildPriceTagRows,
  downloadPriceTagsHtml,
  printPriceTags,
} from '../../../../utils/priceTag';
import { downloadBarcodePng, safeBarcodeFileName } from '../../../../utils/barcode';
import PageHeader from '../../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../../utils/datePeriod';
import './products.scss';

function splitMaterialNames(value: unknown) {
  return String(value || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

function joinMaterialNames(names: string[]) {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(name);
  }
  return unique.join(', ');
}

const schema = Yup.object({
  name: Yup.string().trim().required('Product name is required'),
  sku: Yup.string().trim().required('Product code is required'),
  category_id: Yup.mixed()
    .test('required', 'Category is required', (v) => v !== '' && v !== null && v !== undefined)
    .required('Category is required'),
  product_type_id: Yup.mixed()
    .test('required', 'Product type is required', (v) => v !== '' && v !== null && v !== undefined)
    .required('Product type is required'),
  gender: Yup.string().required('Gender is required'),
  brand: Yup.string().trim().required('Brand is required'),
  slug: Yup.string().trim().required('Product slug is required'),
  price: Yup.number()
    .transform((value, original) => (original === '' || original == null ? undefined : value))
    .typeError('MRP is required')
    .required('MRP is required')
    .min(0, 'MRP must be 0 or more'),
  sale_price: Yup.number()
    .transform((value, original) => (original === '' || original == null ? undefined : value))
    .typeError('Selling price is required')
    .required('Selling price is required')
    .test('lte-mrp', 'Selling price cannot exceed MRP', function (value) {
      if (value == null) return true;
      const mrp = Number(this.parent.price);
      if (!Number.isFinite(mrp)) return true;
      return Number(value) <= mrp;
    })
    .test('gte-min', 'Selling price cannot be below the minimum selling price', function (value) {
      if (value == null) return true;
      const min = this.parent.min_selling_price;
      if (min === '' || min == null) return true;
      return Number(value) >= Number(min);
    }),
});

const COLOR_OPTIONS = [
  'Black', 'White', 'Red', 'Blue', 'Navy', 'Green', 'Yellow', 'Pink', 'Grey', 'Beige', 'Brown', 'Maroon', 'Olive', 'Purple',
];
const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '28', '30', '32', '34', '36', '38', '40', '42', '44', '46', 'One Size'];
const PATTERN_OPTIONS = ['Solid', 'Striped', 'Checked', 'Printed', 'Embroidered', 'Floral'];
const FIT_OPTIONS = ['Regular', 'Slim', 'Relaxed', 'Oversized', 'Tailored'];
const SLEEVE_OPTIONS = ['Full Sleeve', 'Half Sleeve', 'Short Sleeve', 'Sleeveless', '3/4 Sleeve'];
const NECK_OPTIONS = ['Round Neck', 'V-Neck', 'Collar', 'Mandarin', 'Hooded', 'Boat Neck'];
const OCCASION_OPTIONS = ['Casual', 'Formal', 'Party', 'Festive', 'Sports', 'Ethnic'];
const SEASON_OPTIONS = ['All Season', 'Summer', 'Winter', 'Monsoon', 'Spring'];

const SECTIONS = [
  { key: 'basic', label: 'Basic Information', icon: Type },
  { key: 'attributes', label: 'Product Attributes', icon: Shirt },
  { key: 'variants', label: 'Size & Colour', icon: Palette },
  { key: 'pricing', label: 'Pricing & Tax', icon: IndianRupee },
  { key: 'images', label: 'Product Images', icon: ImageIcon },
  { key: 'store', label: 'Online Store', icon: Globe },
] as const;

type SectionKey = (typeof SECTIONS)[number]['key'];

const FIELD_SECTION: Record<string, SectionKey> = {
  name: 'basic',
  sku: 'basic',
  category_id: 'basic',
  product_type_id: 'basic',
  gender: 'basic',
  brand: 'basic',
  slug: 'basic',
  price: 'pricing',
  sale_price: 'pricing',
  min_selling_price: 'pricing',
  discount_value: 'pricing',
  hsn_code: 'pricing',
  gst_rate: 'pricing',
};

type CatalogVariant = {
  key: string;
  id?: number | null;
  color: string;
  size: string;
  stock_code: string;
  barcode: string;
  image_url: string;
  is_active: boolean;
  price_override: string;
  sale_override: string;
};

type GalleryImage = {
  url: string;
  alt: string;
};

const RECOMMENDED_IMAGE = 800;
const MIN_IMAGE = 400;
const GST_OPTIONS = ['0', '5', '12', '18', '28'];

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generateProductCode() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `PRD-${stamp}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function colorCode(color: string) {
  const map: Record<string, string> = {
    Black: 'BLK', White: 'WHT', Red: 'RED', Blue: 'BLU', Navy: 'NVY', Green: 'GRN',
    Yellow: 'YLW', Pink: 'PNK', Grey: 'GRY', Beige: 'BGE', Brown: 'BRN', Maroon: 'MRN',
    Olive: 'OLV', Purple: 'PRP',
  };
  if (map[color]) return map[color];
  return (color || 'CLR').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'CLR';
}

function makeVariantKey() {
  return `cv-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
}

function buildVariantSku(productCode: string, color: string, size: string) {
  return `${productCode || 'PRD'}-${colorCode(color)}-${(size || 'OS').replace(/\s+/g, '').toUpperCase()}`;
}

function createVariant(partial?: Partial<CatalogVariant>, productCode?: string): CatalogVariant {
  const color = partial?.color || 'Black';
  const size = partial?.size || 'M';
  const code = partial?.stock_code || buildVariantSku(productCode || generateProductCode(), color, size);
  return {
    key: partial?.key || makeVariantKey(),
    id: partial?.id ?? null,
    color,
    size,
    stock_code: code,
    barcode: partial?.barcode || code,
    image_url: partial?.image_url || '',
    is_active: partial?.is_active !== false,
    price_override: partial?.price_override || '',
    sale_override: partial?.sale_override || '',
  };
}

function variantOverrideValue(value: unknown, productValue: unknown) {
  if (value == null || value === '') return '';
  const numeric = Number(value);
  const productNumeric = productValue == null || productValue === '' ? NaN : Number(productValue);
  if (Number.isFinite(numeric) && Number.isFinite(productNumeric) && numeric === productNumeric) return '';
  return String(value);
}

function variantsFromProduct(item: any): CatalogVariant[] {
  if (!Array.isArray(item?.variants) || !item.variants.length) return [];
  return item.variants.map((v: any) =>
    createVariant({
      key: `db-${v.id}`,
      id: v.id,
      color: v.color,
      size: v.size,
      stock_code: v.stock_code || v.sku,
      barcode: v.barcode || v.stock_code,
      image_url: v.image_url || '',
      is_active: v.is_active !== 0 && v.is_active !== false,
      price_override: variantOverrideValue(v.price, item?.price),
      sale_override: variantOverrideValue(v.sale_price, item?.sale_price ?? item?.price),
    })
  );
}

function calcSalePrice(
  mrp: string | number,
  discountType: string,
  discountValue: string | number
) {
  const price = Number(mrp) || 0;
  const discount = Number(discountValue) || 0;
  if (!price || discount <= 0) return price || '';
  if (discountType === 'fixed') return Number(Math.max(0, price - discount).toFixed(2));
  return Number((price - (price * discount) / 100).toFixed(2));
}

function priceTagProductFromForm(values: any, companyName?: string | null) {
  const mrp = values.price === '' || values.price == null ? null : Number(values.price);
  const sale =
    values.sale_price === '' || values.sale_price == null
      ? mrp
      : Number(values.sale_price);
  return {
    name: values.name || 'Product',
    brand: companyName || values.brand || 'Rajathra',
    sku: values.sku,
    barcode: values.sku,
    stock_code: values.sku,
    price: mrp,
    sale_price: sale,
    variants: (values.variants || [])
      .filter((v: CatalogVariant) => v.size && v.color)
      .map((v: CatalogVariant) => ({
        size: v.size,
        color: v.color,
        stock_code: v.stock_code,
        barcode: v.barcode || v.stock_code,
        price: v.price_override === '' || v.price_override == null ? mrp : Number(v.price_override),
        sale_price: v.sale_override === '' || v.sale_override == null ? sale : Number(v.sale_override),
      })),
  };
}

function priceTagProductFromRecord(product: any, companyName?: string | null) {
  const mrp = product?.price === '' || product?.price == null ? null : Number(product.price);
  const sale =
    product?.sale_price === '' || product?.sale_price == null
      ? mrp
      : Number(product.sale_price);
  return {
    name: product?.name || 'Product',
    brand: companyName || product?.brand || 'Rajathra',
    sku: product?.sku,
    barcode: product?.barcode || product?.sku,
    stock_code: product?.stock_code || product?.sku,
    price: mrp,
    sale_price: sale,
    variants: (product?.variants || [])
      .filter((v: any) => v?.size && v?.color)
      .map((v: any) => ({
        size: v.size,
        color: v.color,
        stock_code: v.stock_code || v.sku,
        barcode: v.barcode || v.stock_code || v.sku,
        price: v.price != null && v.price !== '' ? Number(v.price) : mrp,
        sale_price: v.sale_price != null && v.sale_price !== '' ? Number(v.sale_price) : sale,
      })),
  };
}

function isAccessoryLabel(value?: string) {
  return String(value || '').toLowerCase().includes('accessor');
}

function showGarmentAttrs(categoryName?: string, typeName?: string) {
  if (isAccessoryLabel(categoryName) || isAccessoryLabel(typeName)) return false;
  return true;
}

function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image dimensions'));
    };
    img.src = url;
  });
}

export default function CatalogProductsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'catalog', 'create');
  const canEdit = hasRight(rights, user, 'catalog', 'edit');
  const canDelete = hasRight(rights, user, 'catalog', 'delete');
  const canAddCategory =
    hasRight(rights, user, 'category', 'create') || hasRight(rights, user, 'catalog', 'create');
  const canAddBrand =
    hasRight(rights, user, 'brand', 'create') || hasRight(rights, user, 'catalog', 'create');
  const canAddProductType =
    hasRight(rights, user, 'product_type', 'create') || hasRight(rights, user, 'catalog', 'create');
  const canAddMaterialType =
    hasRight(rights, user, 'material_type', 'create') || hasRight(rights, user, 'catalog', 'create');
  const priceTagBrand = useMemo(
    () => ({
      name: user?.companyName || undefined,
      logoUrl: user?.companyLogo || undefined,
      website: user?.companyWebsite || undefined,
    }),
    [user?.companyName, user?.companyLogo, user?.companyWebsite]
  );

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [brandOptions, setBrandOptions] = useState<any[]>([]);
  const [materialTypeOptions, setMaterialTypeOptions] = useState<any[]>([]);
  const [types, setTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'table' | 'grid'>('table');
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterBrand, setFilterBrand] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [draftFilters, setDraftFilters] = useState({
    category: '',
    brand: '',
    type: '',
    status: '',
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [formOpen, setFormOpen] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const [section, setSection] = useState<SectionKey>('basic');
  const [uploading, setUploading] = useState(false);
  const [draftCode, setDraftCode] = useState(() => generateProductCode());
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [slugTouched, setSlugTouched] = useState(false);
  const [formInstanceKey, setFormInstanceKey] = useState(0);
  const [categoryQuickOpen, setCategoryQuickOpen] = useState(false);
  const [categoryQuickName, setCategoryQuickName] = useState('');
  const [categoryQuickSaving, setCategoryQuickSaving] = useState(false);
  const categorySelectSetter = useRef<((field: string, value: any) => void) | null>(null);
  const [brandQuickOpen, setBrandQuickOpen] = useState(false);
  const [brandQuickName, setBrandQuickName] = useState('');
  const [brandQuickSaving, setBrandQuickSaving] = useState(false);
  const brandSelectSetter = useRef<((field: string, value: any) => void) | null>(null);
  const [typeQuickOpen, setTypeQuickOpen] = useState(false);
  const [typeQuickName, setTypeQuickName] = useState('');
  const [typeQuickSaving, setTypeQuickSaving] = useState(false);
  const typeSelectSetter = useRef<((field: string, value: any) => void) | null>(null);
  const [materialTypeQuickOpen, setMaterialTypeQuickOpen] = useState(false);
  const [materialTypeQuickName, setMaterialTypeQuickName] = useState('');
  const [materialTypeQuickSaving, setMaterialTypeQuickSaving] = useState(false);
  const materialTypeSelectSetter = useRef<((field: string, value: any) => void) | null>(null);
  const materialTypeCurrentFabric = useRef('');
  const [seedVariants, setSeedVariants] = useState<CatalogVariant[]>(() => {
    const code = generateProductCode();
    return [
      createVariant({ color: 'Black', size: 'M' }, code),
      createVariant({ color: 'White', size: 'M' }, code),
    ];
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const variantUploadTarget = useRef<{
    index: number;
    setFieldValue: (f: string, v: any) => void;
  } | null>(null);
  const formValuesRef = useRef<{ variants: CatalogVariant[] }>({ variants: [] });
  const variantFileRef = useRef<HTMLInputElement>(null);

  const brands = useMemo(() => {
    const fromMaster = brandOptions.map((b) => String(b.name || '')).filter(Boolean);
    const fromProducts = products.map((p) => String(p.brand || '')).filter(Boolean);
    return Array.from(new Set([...fromMaster, ...fromProducts])).sort();
  }, [brandOptions, products]);

  const activeBrands = useMemo(() => {
    return brandOptions
      .filter((b) => Number(b.is_active) !== 0)
      .map((b) => String(b.name || ''))
      .filter(Boolean)
      .sort();
  }, [brandOptions]);

  const load = async () => {
    setLoading(true);
    try {
      const [p, c, b, mt, t] = await Promise.all([
        catalogServices.http.get('/panel/products'),
        catalogServices.http.get('/panel/categories'),
        catalogServices.http.get('/panel/brands'),
        catalogServices.http.get('/panel/material-types'),
        catalogServices.http.get('/panel/product-types'),
      ]);
      setProducts(p.data.products || []);
      setCategories(c.data.categories || []);
      setBrandOptions(b.data.brands || []);
      setMaterialTypeOptions(mt.data.materialTypes || []);
      setTypes(t.data.items || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openQuickCategory = (setFieldValue: (field: string, value: any) => void) => {
    categorySelectSetter.current = setFieldValue;
    setCategoryQuickName('');
    setCategoryQuickOpen(true);
  };

  const saveQuickCategory = async () => {
    const name = categoryQuickName.trim();
    if (!name) {
      toast.error('Category name is required');
      return;
    }
    const productTypeId = Number((formValuesRef.current as any)?.product_type_id);
    if (!productTypeId) {
      toast.error('Select a product type first');
      return;
    }
    setCategoryQuickSaving(true);
    try {
      const { data } = await catalogServices.http.post('/panel/categories', {
        name,
        product_type_id: productTypeId,
        is_active: 1,
      });
      const newId = data?.id ?? data?.data?.id;
      const { data: list } = await catalogServices.http.get('/panel/categories');
      setCategories(list.categories || []);
      if (newId && categorySelectSetter.current) {
        categorySelectSetter.current('category_id', String(newId));
      }
      toast.success('Category added');
      setCategoryQuickOpen(false);
      setCategoryQuickName('');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not add category');
    } finally {
      setCategoryQuickSaving(false);
    }
  };

  const openQuickBrand = (setFieldValue: (field: string, value: any) => void) => {
    brandSelectSetter.current = setFieldValue;
    setBrandQuickName('');
    setBrandQuickOpen(true);
  };

  const saveQuickBrand = async () => {
    const name = brandQuickName.trim();
    if (!name) {
      toast.error('Brand name is required');
      return;
    }
    setBrandQuickSaving(true);
    try {
      const { data } = await catalogServices.http.post('/panel/brands', { name });
      const newName = data?.name ?? data?.data?.name ?? name;
      const { data: list } = await catalogServices.http.get('/panel/brands');
      setBrandOptions(list.brands || []);
      if (brandSelectSetter.current) {
        brandSelectSetter.current('brand', String(newName));
      }
      toast.success('Brand added');
      setBrandQuickOpen(false);
      setBrandQuickName('');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not add brand');
    } finally {
      setBrandQuickSaving(false);
    }
  };

  const openQuickProductType = (setFieldValue: (field: string, value: any) => void) => {
    typeSelectSetter.current = setFieldValue;
    setTypeQuickName('');
    setTypeQuickOpen(true);
  };

  const saveQuickProductType = async () => {
    const name = typeQuickName.trim();
    if (!name) {
      toast.error('Product type name is required');
      return;
    }
    setTypeQuickSaving(true);
    try {
      const { data } = await catalogServices.http.post('/panel/product-types', { name });
      const newId = data?.id ?? data?.data?.id;
      const { data: list } = await catalogServices.http.get('/panel/product-types');
      setTypes(list.items || []);
      if (newId && typeSelectSetter.current) {
        typeSelectSetter.current('product_type_id', String(newId));
      }
      toast.success('Product type added');
      setTypeQuickOpen(false);
      setTypeQuickName('');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not add product type');
    } finally {
      setTypeQuickSaving(false);
    }
  };

  const materialTypeNames = useMemo(() => {
    return materialTypeOptions
      .filter((m) => Number(m.is_active) !== 0)
      .map((m) => String(m.name || '').trim())
      .filter(Boolean)
      .sort();
  }, [materialTypeOptions]);

  const openQuickMaterialType = (setFieldValue: (field: string, value: any) => void, fabric?: string) => {
    materialTypeSelectSetter.current = setFieldValue;
    materialTypeCurrentFabric.current = String(fabric || '');
    setMaterialTypeQuickName('');
    setMaterialTypeQuickOpen(true);
  };

  const saveQuickMaterialType = async () => {
    const name = materialTypeQuickName.trim();
    if (!name) {
      toast.error('Material type name is required');
      return;
    }
    setMaterialTypeQuickSaving(true);
    try {
      const { data } = await catalogServices.http.post('/panel/material-types', { name });
      const newName = data?.name ?? data?.data?.name ?? name;
      const { data: list } = await catalogServices.http.get('/panel/material-types');
      setMaterialTypeOptions(list.materialTypes || []);
      if (materialTypeSelectSetter.current) {
        const next = joinMaterialNames([
          ...splitMaterialNames(materialTypeCurrentFabric.current),
          String(newName),
        ]);
        materialTypeSelectSetter.current('fabric', next);
        materialTypeCurrentFabric.current = next;
      }
      toast.success('Material type added');
      setMaterialTypeQuickOpen(false);
      setMaterialTypeQuickName('');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not add material type');
    } finally {
      setMaterialTypeQuickSaving(false);
    }
  };

  useEffect(() => {
    if (formOpen) {
      requestAnimationFrame(() => setFormVisible(true));
      document.body.style.overflow = 'hidden';
    } else {
      setFormVisible(false);
      if (!filtersOpen) document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [formOpen, filtersOpen]);

  useEffect(() => {
    if (filtersOpen) {
      requestAnimationFrame(() => setFiltersVisible(true));
      document.body.style.overflow = 'hidden';
    } else {
      setFiltersVisible(false);
      if (!formOpen) document.body.style.overflow = '';
    }
  }, [filtersOpen, formOpen]);

  const activeFilterCount = [filterCategory, filterBrand, filterType, filterStatus].filter(Boolean).length;

  const openFilters = () => {
    setDraftFilters({
      category: filterCategory,
      brand: filterBrand,
      type: filterType,
      status: filterStatus,
    });
    setFiltersOpen(true);
  };

  const closeFilters = () => setFiltersOpen(false);

  const applyFilters = () => {
    setFilterCategory(draftFilters.category);
    setFilterBrand(draftFilters.brand);
    setFilterType(draftFilters.type);
    setFilterStatus(draftFilters.status);
    setPage(1);
    closeFilters();
  };

  const clearFilters = () => {
    setDraftFilters({ category: '', brand: '', type: '', status: '' });
    setFilterCategory('');
    setFilterBrand('');
    setFilterType('');
    setFilterStatus('');
    setPage(1);
    closeFilters();
  };

  const filtered = products.filter((p) => {
    const term = q.trim().toLowerCase();
    if (term) {
      const hay = `${p.name} ${p.sku} ${p.brand} ${p.category_name} ${p.product_type_name}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    if (filterCategory && String(p.category_id) !== String(filterCategory)) return false;
    if (filterBrand && String(p.brand || '') !== filterBrand) return false;
    if (filterType && String(p.product_type_id) !== String(filterType)) return false;
    if (filterStatus === 'active' && !p.is_active) return false;
    if (filterStatus === 'inactive' && p.is_active) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [q, filterCategory, filterBrand, filterType, filterStatus, pageSize]);

  const openCreate = () => {
    const code = generateProductCode();
    setEditing(null);
    setDraftCode(code);
    const accessoryDefault = isAccessoryLabel(types[0]?.name);
    setSeedVariants([
      createVariant({ color: 'Black', size: accessoryDefault ? 'One Size' : 'M' }, code),
      createVariant({ color: 'White', size: accessoryDefault ? 'One Size' : 'M' }, code),
    ]);
    setGallery([]);
    setSlugTouched(false);
    setSection('basic');
    setFormInstanceKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEdit = async (item: any) => {
    setSection('basic');
    try {
      const { data } = await catalogServices.http.get(`/panel/products/${item.id}`);
      const product = data.product || item;
      const images = data.images || [];
      setEditing({
        ...product,
        id: product.id ?? product.productID ?? item.id,
        category_id: product.category_id ?? product.categoryID ?? item.category_id,
        product_type_id: product.product_type_id ?? product.productTypeID ?? item.product_type_id,
        image: product.image || images.find((i: any) => i.is_primary)?.image_url || item.image,
        image_alt: product.image_alt || images.find((i: any) => i.is_primary)?.alt_text || '',
        category_name: item.category_name || product.category_name,
        product_type_name: item.product_type_name || product.product_type_name,
      });
      setSlugTouched(true);
      setGallery(
        images
          .filter((i: any) => !i.is_primary)
          .map((i: any) => ({ url: i.image_url, alt: i.alt_text || '' }))
          .filter((item: GalleryImage) => item.url)
      );
    } catch {
      setEditing(item);
      setGallery([]);
    }
    setFormInstanceKey((k) => k + 1);
    setFormOpen(true);
  };

  const openView = async (item: any) => {
    try {
      const { data } = await catalogServices.http.get(`/panel/products/${item.id}`);
      setViewing({
        ...(data.product || item),
        images: data.images || [],
        category_name: item.category_name || data.product?.category_name,
        product_type_name: item.product_type_name || data.product?.product_type_name,
        total_stock: data.product?.total_stock ?? item.total_stock,
      });
    } catch {
      setViewing(item);
    }
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setGallery([]);
  };

  const downloadMappedPriceTags = async (item: any, mode: 'download' | 'print' = 'download') => {
    if (!item?.id) {
      toast.error('Product not found');
      return;
    }
    try {
      let product = item;
      const alreadyMapped =
        Array.isArray(item.variants) &&
        item.variants.some((v: any) => String(v?.size || '').trim() && String(v?.color || '').trim());
      if (!alreadyMapped) {
        const { data } = await catalogServices.http.get(`/panel/products/${item.id}`);
        product = data.product || item;
      }
      const tagItem = priceTagProductFromRecord(product, user?.companyName);
      if (!tagItem.variants?.length) {
        toast.error('No size/colour variants mapped for this product');
        return;
      }
      const rows = buildPriceTagRows(tagItem);
      if (!rows.length) {
        toast.error('No size/colour variants mapped for this product');
        return;
      }
      if (mode === 'print') {
        if (!printPriceTags(tagItem, rows, priceTagBrand)) {
          toast.error('Allow popups to print price tags');
          return;
        }
        toast.success(`Printing ${rows.length} price tag${rows.length > 1 ? 's' : ''}`);
        return;
      }
      downloadPriceTagsHtml(tagItem, rows, product.sku || product.name, priceTagBrand);
      toast.success(`Downloaded ${rows.length} price tag${rows.length > 1 ? 's' : ''}`);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not load product for price tags');
    }
  };

  const downloadProductBarcodes = async (item: any) => {
    if (!item?.id) {
      toast.error('Product not found');
      return;
    }
    try {
      let product = item;
      if (!Array.isArray(item.variants) || !item.variants.length) {
        const { data } = await catalogServices.http.get(`/panel/products/${item.id}`);
        product = data.product || item;
      }
      const codes = (product.variants || [])
        .map((variant: any) => ({
          code: String(variant.barcode || variant.stock_code || '').trim(),
          color: variant.color,
          size: variant.size,
        }))
        .filter((variant: any) => variant.code);
      if (!codes.length) {
        const fallback = String(product.barcode || product.sku || '').trim();
        if (!fallback) {
          toast.error('No barcode found for this product');
          return;
        }
        await downloadBarcodePng(fallback, safeBarcodeFileName([product.name, fallback]));
        toast.success('Barcode downloaded');
        return;
      }
      for (const variant of codes) {
        await downloadBarcodePng(
          variant.code,
          safeBarcodeFileName([product.name || product.sku, variant.color, variant.size, variant.code])
        );
      }
      toast.success(`Downloaded ${codes.length} barcode${codes.length > 1 ? 's' : ''}`);
    } catch (e: any) {
      toast.error(e.response?.data?.message || e.message || 'Could not download barcode');
    }
  };

  const onDelete = async (item: any) => {
    if (!confirm(`Delete product "${item.name}"?`)) return;
    try {
      await catalogServices.http.delete(`/panel/products/${item.id}`);
      toast.success('Product deleted');
      load();
    } catch (e: any) {
      const msg = e.response?.data?.message || 'Delete failed';
      toast.error(msg);
      if (String(msg).toLowerCase().includes('inactive')) {
        const setInactive = confirm('Set this product to Inactive instead?');
        if (setInactive) {
          try {
            await catalogServices.http.put(`/panel/products/${item.id}`, {
              ...item,
              catalog_mode: true,
              is_active: false,
              name: item.name,
              sku: item.sku,
              category_id: item.category_id ?? item.categoryID,
              product_type_id: item.product_type_id ?? item.productTypeID,
              brand: item.brand,
              sale_price: item.sale_price ?? item.price,
              hsn_code: item.hsn_code,
              gst_rate: item.gst_rate,
              price: item.price,
              variants: (item.variants || []).map((v: any) => ({
                size: v.size,
                color: v.color,
                stock_code: v.stock_code,
                barcode: v.barcode,
                image_url: v.image_url,
                is_active: v.is_active !== 0,
              })),
            });
            toast.success('Product set to Inactive');
            load();
          } catch (err: any) {
            toast.error(err.response?.data?.message || 'Could not set inactive');
          }
        }
      }
    }
  };

  const exportCsv = () => {
    const headers = [
      'S.No', 'Product Name', 'Product Code', 'Category', 'Brand', 'Product Type', 'MRP', 'Sale Price', 'Variants', 'Total Stock', 'Status',
    ];
    const lines = [headers.join(',')];
    filtered.forEach((p, index) => {
      const cols = [
        index + 1,
        `"${String(p.name || '').replace(/"/g, '""')}"`,
        p.sku || '',
        `"${String(p.category_name || '').replace(/"/g, '""')}"`,
        `"${String(p.brand || '').replace(/"/g, '""')}"`,
        `"${String(p.product_type_name || '').replace(/"/g, '""')}"`,
        Number(p.price || 0).toFixed(2),
        Number(p.sale_price || p.price || 0).toFixed(2),
        Number(p.variant_count || p.variants?.length || 0),
        Number(p.total_stock || 0),
        p.is_active ? 'Active' : 'Inactive',
      ];
      lines.push(cols.join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Product list exported');
  };

  const duplicateProduct = async (item: any) => {
    try {
      const { data } = await catalogServices.http.get(`/panel/products/${item.id}`);
      const product = data.product || item;
      const images = data.images || [];
      const code = generateProductCode();
      const variants = (product.variants || []).map((v: any) => {
        const stock_code = buildVariantSku(code, v.color, v.size);
        return {
          size: v.size,
          color: v.color,
          stock_code,
          barcode: stock_code,
          image_url: v.image_url || null,
          is_active: v.is_active !== 0 && v.is_active !== false,
          price: v.price ?? null,
          sale_price: v.sale_price ?? null,
          discount: product.discount_percent || 0,
        };
      });
      await catalogServices.http.post('/panel/products', {
        catalog_mode: true,
        name: `${product.name} (Copy)`,
        slug: slugify(`${product.name} copy ${Date.now()}`),
        sku: code,
        stock_code: code,
        barcode: code,
        category_id: product.category_id ?? product.categoryID,
        subcategory: product.subcategory || null,
        product_type_id: product.product_type_id ?? product.productTypeID ?? null,
        brand: product.brand || 'Rajathra',
        gender: product.gender || 'unisex',
        description: product.description || '',
        fabric: product.fabric || null,
        material: product.material || null,
        pattern: product.pattern || null,
        fit_type: product.fit_type || null,
        sleeve_type: product.sleeve_type || null,
        neck_type: product.neck_type || null,
        occasion: product.occasion || null,
        season: product.season || null,
        country_of_origin: product.country_of_origin || null,
        fabric_composition: product.fabric_composition || null,
        care_instructions: product.care_instructions || null,
        purchase_price: product.purchase_price ?? null,
        price: Number(product.price) || 0,
        sale_price: product.sale_price ?? product.price ?? null,
        min_selling_price: product.min_selling_price ?? null,
        discount_type: product.discount_type || 'percent',
        discount_value: product.discount_value ?? product.discount_percent ?? 0,
        discount_percent: product.discount_percent || 0,
        hsn_code: product.hsn_code || null,
        gst_rate: product.gst_rate || 0,
        tax_inclusive: product.tax_inclusive !== 0,
        image_url: product.image || images.find((i: any) => i.is_primary)?.image_url || null,
        image_alt: product.image_alt || images.find((i: any) => i.is_primary)?.alt_text || null,
        gallery_images: images
          .filter((i: any) => !i.is_primary)
          .map((i: any, index: number) => ({
            image_url: i.image_url,
            alt_text: i.alt_text || '',
            sort_order: i.sort_order ?? index + 1,
          })),
        publish_online: !!product.publish_online && Boolean(product.hsn_code),
        is_featured: false,
        is_new_arrival: !!product.is_new_arrival,
        is_best_seller: false,
        visibility: product.visibility || 'public',
        is_active: true,
        seo_title: product.seo_title || null,
        seo_description: product.seo_description || null,
        seo_keywords: product.seo_keywords || null,
        display_order: product.display_order ?? 0,
        variants,
      });
      toast.success('Product duplicated');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Duplicate failed');
    }
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file');
      return null;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5MB');
      return null;
    }
    try {
      const size = await readImageSize(file);
      if (size.width < MIN_IMAGE || size.height < MIN_IMAGE) {
        toast.error(`Image must be at least ${MIN_IMAGE}×${MIN_IMAGE}px`);
        return null;
      }
      if (size.width < RECOMMENDED_IMAGE || size.height < RECOMMENDED_IMAGE) {
        toast(`Recommended image size is ${RECOMMENDED_IMAGE}×${RECOMMENDED_IMAGE}px or larger`);
      }
    } catch {
      toast.error('Could not validate image dimensions');
      return null;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await catalogServices.http.post('/panel/upload/product-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = data?.data?.url || data?.url;
      if (!url) throw new Error('Upload failed');
      toast.success('Image uploaded');
      return url;
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Image upload failed');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const initialValues = useMemo(() => {
    const initialVariants = editing ? variantsFromProduct(editing) : seedVariants;
    return {
      name: editing?.name || '',
      sku: editing?.sku || (editing ? '' : draftCode),
      slug: editing?.slug || '',
      category_id: String(editing?.category_id || editing?.categoryID || categories[0]?.id || ''),
      subcategory: editing?.subcategory || '',
      product_type_id: String(editing?.product_type_id || editing?.productTypeID || types[0]?.id || ''),
      brand: editing?.brand || (activeBrands.includes('Rajathra') || !brandOptions.some((b) => String(b.name || '').toLowerCase() === 'rajathra') ? 'Rajathra' : activeBrands[0] || ''),
      gender: editing?.gender || 'unisex',
      description: editing?.description || '',
      fabric: editing?.fabric || '',
      fabric_composition: editing?.fabric_composition || '',
      material: editing?.material || '',
      pattern: editing?.pattern || '',
      fit_type: editing?.fit_type || '',
      sleeve_type: editing?.sleeve_type || '',
      neck_type: editing?.neck_type || '',
      occasion: editing?.occasion || '',
      season: editing?.season || '',
      country_of_origin: editing?.country_of_origin || 'India',
      care_instructions: editing?.care_instructions || '',
      variants: initialVariants,
      purchase_price: editing?.purchase_price ?? '',
      price: editing?.price ?? '',
      sale_price: editing ? (editing.sale_price ?? editing.price ?? '') : '',
      min_selling_price: editing?.min_selling_price ?? '',
      discount_type: editing?.discount_type || 'percent',
      discount_value: editing?.discount_value ?? editing?.discount_percent ?? '',
      hsn_code: editing?.hsn_code || '',
      gst_rate:
        editing && editing.gst_rate != null && editing.gst_rate !== ''
          ? String(Number(editing.gst_rate))
          : '',
      tax_inclusive: editing ? editing.tax_inclusive !== 0 && editing.tax_inclusive !== false : true,
      image_url: editing?.image || editing?.image_url || '',
      image_alt: editing?.image_alt || '',
      publish_online: editing ? editing.publish_online !== 0 && editing.publish_online !== false : true,
      is_featured: editing ? !!editing.is_featured : false,
      is_new_arrival: editing ? !!editing.is_new_arrival : false,
      is_best_seller: editing ? !!editing.is_best_seller : false,
      visibility: editing?.visibility || 'public',
      is_active: editing ? !!editing.is_active : true,
      seo_title: editing?.seo_title || '',
      seo_description: editing?.seo_description || '',
      seo_keywords: editing?.seo_keywords || '',
      display_order: editing?.display_order ?? 0,
    };
  }, [editing, seedVariants, draftCode, categories, types, formInstanceKey, activeBrands, brandOptions]);

  return (
    <div className="cat-page">
      <div className="cat-panel">
        <PageHeader
          title="Product Management"
          icon={<ShoppingBag size={16} strokeWidth={1.75} />}
          totalCount={products.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Search product"
          showFilter
          filterCount={activeFilterCount}
          onFilter={openFilters}
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          showExport
          onExport={exportCsv}
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Product"
          onPrimaryAction={openCreate}
          extraActions={
            <div className="cat-view-toggle" role="group" aria-label="View mode">
              <button type="button" className={view === 'table' ? 'is-active' : ''} onClick={() => setView('table')} title="List view">
                <Table2 size={16} />
              </button>
              <button type="button" className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')} title="Grid view">
                <LayoutGrid size={16} />
              </button>
            </div>
          }
        />

        {loading ? (
          <div className="cat-loading"><Loader size="lg" label="Loading products…" /></div>
        ) : view === 'table' ? (
          <div className="panel-table-shell">
          <div className="cat-table-wrap">
            <table className="cat-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Image</th>
                  <th>Product Name</th>
                  <th>Product Code</th>
                  <th>Category</th>
                  <th>Brand</th>
                  <th>Product Type</th>
                  <th>MRP</th>
                  <th>Sale Price</th>
                  <th>Variants</th>
                  <th>Total Stock</th>
                  <th>Rating</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.length === 0 ? (
                  <tr><td colSpan={14} className="cat-empty">No products found.</td></tr>
                ) : (
                  paged.map((p, index) => {
                    const variantCount = Number(p.variant_count || p.variants?.length || 0);
                    const sizeCount = String(p.sizes || '').split(',').filter(Boolean).length;
                    const colorCount = String(p.colors || '').split(',').filter(Boolean).length;
                    return (
                      <tr key={p.id}>
                        <td>{(currentPage - 1) * pageSize + index + 1}</td>
                        <td>
                          <span className="cat-thumb">
                            {p.image ? <img src={p.image} alt={p.name} /> : <Package size={16} />}
                          </span>
                        </td>
                        <td><strong>{p.name}</strong></td>
                        <td><span className="cat-code">{p.sku}</span></td>
                        <td>{p.category_name || '—'}</td>
                        <td>{p.brand || '—'}</td>
                        <td>{p.product_type_name || '—'}</td>
                        <td>₹{Number(p.price || 0).toFixed(0)}</td>
                        <td>₹{Number(p.sale_price || p.price || 0).toFixed(0)}</td>
                        <td>
                          <span className="cat-variant-pill">
                            {variantCount || sizeCount * colorCount || 0}
                            <em>{colorCount || 0}C · {sizeCount || 0}S</em>
                          </span>
                        </td>
                        <td>
                          <span className="cat-stock">
                            {Number(p.total_stock || 0)}
                            {p.low_stock ? <em className="cat-badge is-low">Low stock</em> : null}
                          </span>
                        </td>
                        <td>{Number(p.review_count || 0) ? `${Number(p.average_rating || 0).toFixed(2)} · ${p.review_count}` : '—'}</td>
                        <td>
                          <span className={`cat-badge ${p.is_active ? 'is-on' : 'is-off'}`}>
                            {p.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          <div className="cat-actions">
                            <button type="button" className="icon-action" title="View" onClick={() => openView(p)}><Eye size={15} /></button>
                            {canEdit && (
                              <button type="button" className="icon-action edit" title="Edit" onClick={() => openEdit(p)}><Pencil size={15} /></button>
                            )}
                            <button
                              type="button"
                              className="icon-action download"
                              title="Download Barcode"
                              onClick={() => downloadProductBarcodes(p)}
                            >
                              <Download size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-action print"
                              title="Print Price Tag"
                              onClick={() => downloadMappedPriceTags(p, 'print')}
                            >
                              <Printer size={15} />
                            </button>
                            {canCreate && (
                              <button type="button" className="icon-action" title="Duplicate" onClick={() => duplicateProduct(p)}><Copy size={15} /></button>
                            )}
                            {canDelete && (
                              <button type="button" className="icon-action delete" title="Delete" onClick={() => onDelete(p)}><Trash2 size={15} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <TablePagination
              page={currentPage}
              pageSize={pageSize}
              total={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </div>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="cat-grid">
            {paged.length === 0 ? (
              <div className="cat-empty">No products found.</div>
            ) : (
              paged.map((p) => (
                <article key={p.id} className="cat-card">
                  <div className="cat-card-media">
                    {p.image ? <img src={p.image} alt={p.name} /> : <div className="cat-card-placeholder"><Package size={28} /></div>}
                    {!!p.is_featured && <span className="cat-featured"><Star size={12} /> Featured</span>}
                  </div>
                  <div className="cat-card-body">
                    <h3>{p.name}</h3>
                    <p className="cat-code">{p.sku}</p>
                    <p className="cat-card-meta">{p.category_name || '—'} · {p.brand || '—'}</p>
                    <p className="cat-card-meta">
                      Stock {Number(p.total_stock || 0)}
                      {p.low_stock ? ' · Low stock' : ''}
                    </p>
                    <div className="cat-card-foot">
                      <strong>₹{Number(p.sale_price || p.price || 0).toFixed(0)}</strong>
                      <div className="cat-actions">
                        <button type="button" className="icon-action" title="View" onClick={() => openView(p)}><Eye size={15} /></button>
                        {canEdit && <button type="button" className="icon-action edit" title="Edit" onClick={() => openEdit(p)}><Pencil size={15} /></button>}
                        <button type="button" className="icon-action download" title="Download Barcode" onClick={() => downloadProductBarcodes(p)}><Download size={15} /></button>
                        <button type="button" className="icon-action print" title="Print Price Tag" onClick={() => downloadMappedPriceTags(p, 'print')}><Printer size={15} /></button>
                        {canCreate && <button type="button" className="icon-action" title="Duplicate" onClick={() => duplicateProduct(p)}><Copy size={15} /></button>}
                        {canDelete && <button type="button" className="icon-action delete" title="Delete" onClick={() => onDelete(p)}><Trash2 size={15} /></button>}
                      </div>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
          <TablePagination
            page={currentPage}
            pageSize={pageSize}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
          </div>
        )}
      </div>

      {viewing &&
        createPortal(
          <div className="cat-view-overlay">
            <div className="cat-view-backdrop" onClick={() => setViewing(null)} />
            <div className="cat-view-card" role="dialog" aria-modal="true">
              <button type="button" className="cat-oc-close" onClick={() => setViewing(null)} aria-label="Close"><X size={18} /></button>
              <div className="cat-view-head">
                <span className="cat-thumb lg">{viewing.image ? <img src={viewing.image} alt="" /> : <Package size={20} />}</span>
                <div>
                  <h2>{viewing.name}</h2>
                  <p>{viewing.sku} · {viewing.category_name || '—'} · {viewing.brand || '—'}</p>
                </div>
              </div>
              <div className="cat-view-grid">
                <div><label>MRP</label><p>₹{Number(viewing.price || 0).toFixed(2)}</p></div>
                <div><label>Sale Price</label><p>₹{Number(viewing.sale_price || viewing.price || 0).toFixed(2)}</p></div>
                <div><label>Type</label><p>{viewing.product_type_name || '—'}</p></div>
                <div><label>Gender</label><p className="capitalize">{viewing.gender || '—'}</p></div>
                <div><label>Status</label><p>{viewing.is_active ? 'Active' : 'Inactive'}</p></div>
                <div><label>Online</label><p>{viewing.publish_online ? 'Published' : 'Unpublished'}</p></div>
                <div><label>Slug</label><p>{viewing.slug || '—'}</p></div>
                <div><label>Total Stock</label><p>{Number(viewing.total_stock || 0)}{viewing.low_stock ? ' · Low stock' : ''}</p></div>
                <div><label>Min Selling Price</label><p>{viewing.min_selling_price == null || viewing.min_selling_price === '' ? '—' : `₹${Number(viewing.min_selling_price).toFixed(2)}`}</p></div>
              </div>
              {!!viewing.description && <p className="cat-view-desc">{viewing.description}</p>}
              <div className="cat-view-actions">
                {canEdit && (
                  <button type="button" className="cat-btn primary" onClick={() => { setViewing(null); openEdit(viewing); }}>
                    <Pencil size={15} /> Edit Product
                  </button>
                )}
                <button type="button" className="cat-btn ghost" onClick={() => downloadProductBarcodes(viewing)}>
                  <Download size={15} /> Download Barcode
                </button>
                <button type="button" className="cat-btn ghost" onClick={() => downloadMappedPriceTags(viewing, 'print')}>
                  <Printer size={15} /> Print Price Tag
                </button>
                <button type="button" className="cat-btn ghost" onClick={() => setViewing(null)}>Close</button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {filtersOpen &&
        createPortal(
          <div className={`cat-overlay ${filtersVisible ? 'is-open' : ''}`}>
            <div className="cat-backdrop" onClick={closeFilters} />
            <aside
              className={`cat-offcanvas cat-filter-offcanvas ${filtersVisible ? 'is-open' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-label="Product filters"
            >
              <button type="button" className="cat-oc-close" onClick={closeFilters} aria-label="Close filters">
                <X size={18} />
              </button>
              <div className="cat-oc-head">
                <span className="cat-oc-icon"><Filter size={18} /></span>
                <div>
                  <h2>Filters</h2>
                  <p>Category, brand, product type and status</p>
                </div>
              </div>
              <div className="cat-filter-form">
                <label>
                  Category
                  <select
                    className="cat-input"
                    value={draftFilters.category}
                    onChange={(e) => setDraftFilters((current) => ({ ...current, category: e.target.value }))}
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Brand
                  <select
                    className="cat-input"
                    value={draftFilters.brand}
                    onChange={(e) => setDraftFilters((current) => ({ ...current, brand: e.target.value }))}
                  >
                    <option value="">All brands</option>
                    {brands.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Product Type
                  <select
                    className="cat-input"
                    value={draftFilters.type}
                    onChange={(e) => setDraftFilters((current) => ({ ...current, type: e.target.value }))}
                  >
                    <option value="">All product types</option>
                    {types.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Status
                  <select
                    className="cat-input"
                    value={draftFilters.status}
                    onChange={(e) => setDraftFilters((current) => ({ ...current, status: e.target.value }))}
                  >
                    <option value="">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
              </div>
              <div className="cat-oc-actions">
                <button type="button" className="cat-btn ghost" onClick={clearFilters}>Clear</button>
                <button type="button" className="cat-btn primary" onClick={applyFilters}>Apply Filters</button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {formOpen &&
        createPortal(
          <div className={`cat-overlay ${formVisible ? 'is-open' : ''}`}>
            <div className="cat-backdrop" onClick={closeForm} />
            <aside className={`cat-offcanvas ${formVisible ? 'is-open' : ''}`} role="dialog" aria-modal="true">
              <button type="button" className="cat-oc-close" onClick={closeForm} aria-label="Close"><X size={18} /></button>
              <div className="cat-oc-head">
                <span className="cat-oc-icon"><Package size={20} /></span>
                <div>
                  <h2>{editing ? 'Edit Product' : 'Add Product'}</h2>
                  <p>6 sections · inventory qty managed in Stock</p>
                </div>
              </div>

              <Formik
                key={formInstanceKey}
                enableReinitialize={false}
                initialValues={initialValues}
                validationSchema={schema}
                onSubmit={async (values, { setSubmitting }) => {
                  try {
                    const sale =
                      values.sale_price === '' || values.sale_price == null
                        ? calcSalePrice(values.price, values.discount_type, values.discount_value)
                        : Number(values.sale_price);
                    const variants = (values.variants || [])
                      .filter((v: CatalogVariant) => v.size && v.color && v.stock_code)
                      .map((v: CatalogVariant) => ({
                        size: v.size,
                        color: v.color,
                        stock_code: v.stock_code,
                        barcode: v.barcode || v.stock_code,
                        image_url: v.image_url || null,
                        is_active: v.is_active !== false,
                        price: v.price_override === '' || v.price_override == null ? null : Number(v.price_override),
                        sale_price: v.sale_override === '' || v.sale_override == null ? null : Number(v.sale_override),
                        discount:
                          values.discount_type === 'percent'
                            ? Number(values.discount_value) || 0
                            : 0,
                      }));

                    if (!values.name?.trim()) {
                      toast.error('Product name is required');
                      setSection('basic');
                      setSubmitting(false);
                      return;
                    }
                    if (!values.category_id || !values.product_type_id) {
                      toast.error('Category and Product Type are required');
                      setSection('basic');
                      setSubmitting(false);
                      return;
                    }
                    if (!String(values.brand || '').trim()) {
                      toast.error('Brand is required');
                      setSection('basic');
                      setSubmitting(false);
                      return;
                    }
                    const selectedBrand = brandOptions.find(
                      (b) => String(b.name || '').trim().toLowerCase() === String(values.brand || '').trim().toLowerCase()
                    );
                    const keepingExistingBrand =
                      Boolean(editing) &&
                      String(editing?.brand || '').trim().toLowerCase() === String(values.brand || '').trim().toLowerCase();
                    if (selectedBrand && Number(selectedBrand.is_active) === 0 && !keepingExistingBrand) {
                      toast.error('Inactive brands cannot be selected for new products');
                      setSection('basic');
                      setSubmitting(false);
                      return;
                    }
                    const selectedMaterials = splitMaterialNames(values.fabric);
                    const previousMaterials = splitMaterialNames(editing?.fabric).map((name) => name.toLowerCase());
                    const inactiveMaterial = selectedMaterials.find((materialName) => {
                      const master = materialTypeOptions.find(
                        (m) => String(m.name || '').trim().toLowerCase() === materialName.toLowerCase()
                      );
                      if (!master || Number(master.is_active) !== 0) return false;
                      return !(editing && previousMaterials.includes(materialName.toLowerCase()));
                    });
                    if (inactiveMaterial) {
                      toast.error('Inactive materials cannot be selected for new products');
                      setSection('attributes');
                      setSubmitting(false);
                      return;
                    }
                    if (values.price === '' || values.price == null || Number.isNaN(Number(values.price))) {
                      toast.error('MRP is required');
                      setSection('pricing');
                      setSubmitting(false);
                      return;
                    }
                    if (values.sale_price === '' || values.sale_price == null || Number.isNaN(Number(values.sale_price))) {
                      toast.error('Selling price is required');
                      setSection('pricing');
                      setSubmitting(false);
                      return;
                    }
                    if (Number(values.sale_price) > Number(values.price)) {
                      toast.error('Selling price cannot exceed MRP');
                      setSection('pricing');
                      setSubmitting(false);
                      return;
                    }
                    if (
                      values.min_selling_price !== '' &&
                      values.min_selling_price != null &&
                      Number(values.sale_price) < Number(values.min_selling_price)
                    ) {
                      toast.error('Selling price cannot be below the minimum selling price');
                      setSection('pricing');
                      setSubmitting(false);
                      return;
                    }
                    const publishOnline = !!values.publish_online;
                    if (publishOnline || (values.gst_rate !== '' && values.gst_rate != null)) {
                      if (values.gst_rate === '' || values.gst_rate == null) {
                        toast.error('GST rate is required for this product');
                        setSection('pricing');
                        setSubmitting(false);
                        return;
                      }
                      if (!GST_OPTIONS.includes(String(Number(values.gst_rate)))) {
                        toast.error('GST rate must match the tax configuration');
                        setSection('pricing');
                        setSubmitting(false);
                        return;
                      }
                    }
                    if (publishOnline || Number(values.gst_rate) > 0) {
                      if (!/^[0-9]{4,8}$/.test(String(values.hsn_code || '').trim())) {
                        toast.error('HSN code is required and must be 4 to 8 digits');
                        setSection('pricing');
                        setSubmitting(false);
                        return;
                      }
                    } else if (values.hsn_code && !/^[0-9]{4,8}$/.test(String(values.hsn_code).trim())) {
                      toast.error('HSN code must be 4 to 8 digits');
                      setSection('pricing');
                      setSubmitting(false);
                      return;
                    }
                    const skuSeen = new Set<string>();
                    const comboSeen = new Set<string>();
                    for (const variant of variants) {
                      const sku = String(variant.stock_code || '').trim().toLowerCase();
                      const combo = `${String(variant.color).toLowerCase()}::${String(variant.size).toLowerCase()}`;
                      if (comboSeen.has(combo)) {
                        toast.error(`Duplicate colour and size: ${variant.color} / ${variant.size}`);
                        setSection('variants');
                        setSubmitting(false);
                        return;
                      }
                      comboSeen.add(combo);
                      if (skuSeen.has(sku)) {
                        toast.error(`Duplicate variant SKU: ${variant.stock_code}`);
                        setSection('variants');
                        setSubmitting(false);
                        return;
                      }
                      skuSeen.add(sku);
                    }
                    if (!variants.length) {
                      toast.error('Add at least one colour/size variant');
                      setSection('variants');
                      setSubmitting(false);
                      return;
                    }

                    const payload = {
                      catalog_mode: true,
                      name: values.name,
                      slug: slugify(values.slug || values.name),
                      sku: values.sku,
                      stock_code: values.sku,
                      barcode: values.sku,
                      category_id: Number(values.category_id),
                      subcategory: values.subcategory || null,
                      product_type_id: values.product_type_id ? Number(values.product_type_id) : null,
                      brand: values.brand || 'Rajathra',
                      gender: values.gender,
                      description: values.description || '',
                      fabric: joinMaterialNames(splitMaterialNames(values.fabric)) || null,
                      fabric_composition: values.fabric_composition || null,
                      material: values.material || null,
                      pattern: values.pattern || null,
                      fit_type: values.fit_type || null,
                      sleeve_type: values.sleeve_type || null,
                      neck_type: values.neck_type || null,
                      occasion: values.occasion || null,
                      season: values.season || null,
                      country_of_origin: values.country_of_origin || null,
                      care_instructions: values.care_instructions || null,
                      purchase_price:
                        values.purchase_price === '' || values.purchase_price == null
                          ? null
                          : Number(values.purchase_price),
                      price: Number(values.price),
                      sale_price: sale === '' ? null : Number(sale),
                      min_selling_price:
                        values.min_selling_price === '' || values.min_selling_price == null
                          ? null
                          : Number(values.min_selling_price),
                      discount_type: values.discount_type,
                      discount_value: Number(values.discount_value) || 0,
                      discount_percent:
                        values.discount_type === 'percent' ? Number(values.discount_value) || 0 : 0,
                      hsn_code: values.hsn_code || null,
                      gst_rate: values.gst_rate === '' ? 0 : Number(values.gst_rate),
                      tax_inclusive: !!values.tax_inclusive,
                      image_url: values.image_url || null,
                      image_alt: values.image_alt || null,
                      gallery_images: gallery.map((image, index) => ({
                        image_url: image.url,
                        alt_text: image.alt || null,
                        sort_order: index + 1,
                      })),
                      publish_online: !!values.publish_online,
                      is_featured: !!values.is_featured,
                      is_new_arrival: !!values.is_new_arrival,
                      is_best_seller: !!values.is_best_seller,
                      visibility: values.visibility,
                      is_active: !!values.is_active,
                      seo_title: values.seo_title || null,
                      seo_description: values.seo_description || null,
                      seo_keywords: values.seo_keywords || null,
                      display_order: values.display_order === '' || values.display_order == null ? 0 : Number(values.display_order) || 0,
                      variants,
                    };
                    if (editing) await catalogServices.http.put(`/panel/products/${editing.id}`, payload);
                    else await catalogServices.http.post('/panel/products', payload);
                    toast.success(editing ? 'Product updated' : 'Product created');
                    closeForm();
                    load();
                  } catch (e: any) {
                    toast.error(e.response?.data?.message || 'Save failed');
                  } finally {
                    setSubmitting(false);
                  }
                }}
              >
                {({ values, setFieldValue, errors, touched, isSubmitting, validateForm, setTouched, submitForm }) => {
                  formValuesRef.current = values;
                  const categoryName = categories.find((c) => String(c.id) === String(values.category_id))?.name;
                  const typeName = types.find((t) => String(t.id) === String(values.product_type_id))?.name;
                  const garmentAttrs = showGarmentAttrs(categoryName, typeName);
                  const accessoryProduct = isAccessoryLabel(categoryName) || isAccessoryLabel(typeName);

                  const handleSaveClick = async () => {
                    const formErrors = await validateForm();
                    const keys = Object.keys(formErrors || {});
                    if (keys.length) {
                      const touchMap: Record<string, boolean> = {};
                      keys.forEach((k) => {
                        touchMap[k] = true;
                      });
                      setTouched(touchMap as any, true);
                      const firstKey = keys[0];
                      const targetSection = FIELD_SECTION[firstKey] || 'basic';
                      setSection(targetSection);
                      toast.error(String((formErrors as any)[firstKey] || 'Please fill required fields'));
                      return;
                    }

                    const incomplete = (values.variants || []).filter(
                      (v: CatalogVariant) => !v.color || !v.size || !v.stock_code
                    );
                    if ((values.variants || []).length === 0) {
                      setSection('variants');
                      toast.error('Add at least one colour/size variant');
                      return;
                    }
                    if (incomplete.length) {
                      setSection('variants');
                      toast.error('Each variant needs colour, size and SKU');
                      return;
                    }

                    await submitForm();
                  };

                  return (
                    <Form className="cat-oc-body">
                      <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadImage(file);
                        if (url) setFieldValue('image_url', url);
                        e.target.value = '';
                      }} />
                      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadImage(file);
                        if (url) setFieldValue('image_url', url);
                        e.target.value = '';
                      }} />
                      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadImage(file);
                        if (url) setGallery((prev) => [...prev, { url, alt: values.name || '' }]);
                        e.target.value = '';
                      }} />
                      <input ref={variantFileRef} type="file" accept="image/*" hidden onChange={async (e) => {
                        const file = e.target.files?.[0];
                        const target = variantUploadTarget.current;
                        if (!file || !target) return;
                        const url = await uploadImage(file);
                        if (url) {
                          const current = formValuesRef.current.variants || [];
                          const next = current.map((v, i) =>
                            i === target.index ? { ...v, image_url: url } : v
                          );
                          target.setFieldValue('variants', next);
                        }
                        e.target.value = '';
                      }} />

                      <nav className="cat-sections">
                        {SECTIONS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              className={`cat-section-btn ${section === item.key ? 'is-active' : ''}`}
                              onClick={() => setSection(item.key)}
                            >
                              <Icon size={15} />
                              {item.label}
                            </button>
                          );
                        })}
                      </nav>

                      <div className="cat-form-scroll">
                        {section === 'basic' && (
                          <section className="cat-form-section">
                            <div className="cat-section-head">
                              <h3>Section 1 · Basic Information</h3>
                              <p>Core product identity for the catalog</p>
                            </div>
                            <div className="cat-form-grid">
                              <div>
                                <label><Type size={14} /> Product Name *</label>
                                <Field
                                  name="name"
                                  className="cat-input"
                                  placeholder="Product name"
                                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                    const name = e.target.value;
                                    setFieldValue('name', name);
                                    if (!slugTouched) setFieldValue('slug', slugify(name));
                                  }}
                                />
                                {touched.name && errors.name && <p className="cat-error">{String(errors.name)}</p>}
                              </div>
                              <div>
                                <label><Hash size={14} /> Product Code *</label>
                                <div className="cat-code-row">
                                  <Field name="sku" className="cat-input" readOnly />
                                  <button
                                    type="button"
                                    className="cat-mini-btn"
                                    onClick={() => {
                                      const code = generateProductCode();
                                      setFieldValue('sku', code);
                                      setDraftCode(code);
                                      const next = (values.variants || []).map((v: CatalogVariant) => {
                                        const stock_code = buildVariantSku(code, v.color, v.size);
                                        return { ...v, stock_code, barcode: stock_code };
                                      });
                                      setFieldValue('variants', next);
                                    }}
                                  >
                                    <RefreshCw size={14} /> Auto
                                  </button>
                                </div>
                              </div>
                              <div>
                                <label><Tags size={14} /> Product Type *</label>
                                <div className="cat-category-row">
                                  <Field
                                    as="select"
                                    name="product_type_id"
                                    className="cat-input"
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                      const val = e.target.value;
                                      if (val === '__add_product_type__') {
                                        e.target.value = String(values.product_type_id || '');
                                        openQuickProductType(setFieldValue);
                                        return;
                                      }
                                      setFieldValue('product_type_id', val);
                                      const selectedCategory = categories.find(
                                        (c) => String(c.id) === String(values.category_id)
                                      );
                                      const categoryType = String(
                                        selectedCategory?.product_type_id || selectedCategory?.productTypeID || ''
                                      );
                                      if (selectedCategory && categoryType && categoryType !== String(val)) {
                                        setFieldValue('category_id', '');
                                      }
                                      const nextType = types.find((t) => String(t.id) === String(val));
                                      if (!editing && isAccessoryLabel(nextType?.name)) {
                                        const nextVariants = (values.variants || []).map((variant: CatalogVariant) => {
                                          const size = !variant.size || variant.size === 'M' ? 'One Size' : variant.size;
                                          const stock_code = buildVariantSku(values.sku || draftCode, variant.color || 'Black', size);
                                          return { ...variant, color: variant.color || 'Black', size, stock_code, barcode: stock_code };
                                        });
                                        setFieldValue('variants', nextVariants);
                                      }
                                    }}
                                  >
                                    <option value="">Select type</option>
                                    {types.map((t) => (
                                      <option key={t.id} value={t.id}>{t.name}</option>
                                    ))}
                                    {canAddProductType ? (
                                      <option value="__add_product_type__">+ Add product type…</option>
                                    ) : null}
                                  </Field>
                                  {canAddProductType ? (
                                    <button
                                      type="button"
                                      className="cat-category-add"
                                      title="Add product type"
                                      onClick={() => openQuickProductType(setFieldValue)}
                                    >
                                      <Plus size={15} />
                                    </button>
                                  ) : null}
                                </div>
                                {touched.product_type_id && errors.product_type_id && (
                                  <p className="cat-error">{String(errors.product_type_id)}</p>
                                )}
                              </div>
                              <div>
                                <label><FolderTree size={14} /> Category *</label>
                                <div className="cat-category-row">
                                  <Field
                                    as="select"
                                    name="category_id"
                                    className="cat-input"
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                      const val = e.target.value;
                                      if (val === '__add_category__') {
                                        e.target.value = String(values.category_id || '');
                                        openQuickCategory(setFieldValue);
                                        return;
                                      }
                                      setFieldValue('category_id', val);
                                      const nextCategory = categories.find((c) => String(c.id) === String(val));
                                      const nextType = types.find((t) => String(t.id) === String(values.product_type_id));
                                      if (
                                        !editing &&
                                        (isAccessoryLabel(nextCategory?.name) || isAccessoryLabel(nextType?.name))
                                      ) {
                                        const nextVariants = (values.variants || []).map((variant: CatalogVariant) => {
                                          const size = !variant.size || variant.size === 'M' ? 'One Size' : variant.size;
                                          const stock_code = buildVariantSku(values.sku || draftCode, variant.color || 'Black', size);
                                          return { ...variant, color: variant.color || 'Black', size, stock_code, barcode: stock_code };
                                        });
                                        setFieldValue('variants', nextVariants);
                                      }
                                    }}
                                  >
                                    <option value="">Select category</option>
                                    {categories
                                      .filter((c) => {
                                        const selected = String(c.id) === String(values.category_id);
                                        if (!selected && Number(c.is_active) === 0) return false;
                                        const typeId = String(c.product_type_id || c.productTypeID || '');
                                        if (!values.product_type_id) return true;
                                        const matching = categories.some(
                                          (item) =>
                                            String(item.product_type_id || item.productTypeID || '') === String(values.product_type_id)
                                        );
                                        if (!matching) return true;
                                        return selected || typeId === String(values.product_type_id);
                                      })
                                      .map((c) => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                      ))}
                                    {canAddCategory ? (
                                      <option value="__add_category__">+ Add category…</option>
                                    ) : null}
                                  </Field>
                                  {canAddCategory ? (
                                    <button
                                      type="button"
                                      className="cat-category-add"
                                      title="Add category"
                                      onClick={() => openQuickCategory(setFieldValue)}
                                    >
                                      <Plus size={15} />
                                    </button>
                                  ) : null}
                                </div>
                                {touched.category_id && errors.category_id && (
                                  <p className="cat-error">{String(errors.category_id)}</p>
                                )}
                              </div>
                              <div>
                                <label><Layers size={14} /> Subcategory</label>
                                <Field name="subcategory" className="cat-input" placeholder="Optional" />
                              </div>
                              <div>
                                <label><Tag size={14} /> Brand *</label>
                                <div className="cat-category-row">
                                  <Field
                                    as="select"
                                    name="brand"
                                    className="cat-input"
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                      const val = e.target.value;
                                      if (val === '__add_brand__') {
                                        e.target.value = String(values.brand || '');
                                        openQuickBrand(setFieldValue);
                                        return;
                                      }
                                      setFieldValue('brand', val);
                                    }}
                                  >
                                    <option value="">Select brand</option>
                                    {activeBrands.map((b) => (
                                      <option key={b} value={b}>{b}</option>
                                    ))}
                                    {values.brand &&
                                    !activeBrands.includes(String(values.brand)) &&
                                    (editing ||
                                      !brandOptions.some(
                                        (b) =>
                                          String(b.name || '').trim().toLowerCase() ===
                                            String(values.brand).trim().toLowerCase() &&
                                          Number(b.is_active) === 0
                                      )) ? (
                                      <option value={values.brand}>{values.brand}</option>
                                    ) : null}
                                    {canAddBrand ? (
                                      <option value="__add_brand__">+ Add brand…</option>
                                    ) : null}
                                  </Field>
                                  {canAddBrand ? (
                                    <button
                                      type="button"
                                      className="cat-category-add"
                                      title="Add brand"
                                      onClick={() => openQuickBrand(setFieldValue)}
                                    >
                                      <Plus size={15} />
                                    </button>
                                  ) : null}
                                </div>
                                {touched.brand && errors.brand && <p className="cat-error">{String(errors.brand)}</p>}
                              </div>
                              <div>
                                <label>Product Slug</label>
                                <Field
                                  name="slug"
                                  className="cat-input"
                                  placeholder="auto-generated"
                                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                    setSlugTouched(true);
                                    setFieldValue('slug', slugify(e.target.value));
                                  }}
                                />
                                {touched.slug && errors.slug && <p className="cat-error">{String(errors.slug)}</p>}
                              </div>
                              <div>
                                <label><Users size={14} /> Gender *</label>
                                <Field as="select" name="gender" className="cat-input">
                                  <option value="unisex">Unisex</option>
                                  <option value="men">Men</option>
                                  <option value="women">Women</option>
                                  <option value="kids">Kids</option>
                                </Field>
                              </div>
                              <div className="span-all">
                                <label><FileText size={14} /> Description</label>
                                <Field as="textarea" name="description" rows={3} className="cat-input" placeholder="Optional product description" />
                              </div>
                            </div>
                          </section>
                        )}

                        {section === 'attributes' && (
                          <section className="cat-form-section">
                            <div className="cat-section-head">
                              <h3>Section 2 · Product Attributes</h3>
                              <p>{garmentAttrs ? 'Garment attributes for this category' : 'Limited attributes for accessories'}</p>
                            </div>
                            <div className="cat-form-grid">
                              <div>
                                <label>Material Type</label>
                                <div className="cat-category-row cat-material-row">
                                  <div className="cat-material-list">
                                    {(() => {
                                      const selectedMaterials = splitMaterialNames(values.fabric);
                                      const selectedKeys = selectedMaterials.map((name) => name.toLowerCase());
                                      const extras = selectedMaterials.filter((name) => {
                                        if (materialTypeNames.some((active) => active.toLowerCase() === name.toLowerCase())) {
                                          return false;
                                        }
                                        const master = materialTypeOptions.find(
                                          (m) => String(m.name || '').trim().toLowerCase() === name.toLowerCase()
                                        );
                                        if (!master) return true;
                                        return Boolean(editing) && Number(master.is_active) === 0;
                                      });
                                      const choices = [...materialTypeNames, ...extras];
                                      if (!choices.length) {
                                        return <span className="cat-material-empty">No active materials</span>;
                                      }
                                      return choices.map((name) => {
                                        const checked = selectedKeys.includes(name.toLowerCase());
                                        const inactive =
                                          materialTypeOptions.some(
                                            (m) =>
                                              String(m.name || '').trim().toLowerCase() === name.toLowerCase() &&
                                              Number(m.is_active) === 0
                                          );
                                        return (
                                          <label key={name} className={inactive ? 'is-inactive' : ''}>
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() => {
                                                const next = checked
                                                  ? selectedMaterials.filter((item) => item.toLowerCase() !== name.toLowerCase())
                                                  : [...selectedMaterials, name];
                                                setFieldValue('fabric', joinMaterialNames(next));
                                              }}
                                            />
                                            {name}
                                            {inactive ? ' (Inactive)' : ''}
                                          </label>
                                        );
                                      });
                                    })()}
                                  </div>
                                  {canAddMaterialType ? (
                                    <button
                                      type="button"
                                      className="cat-category-add"
                                      title="Add material type"
                                      onClick={() => openQuickMaterialType(setFieldValue, values.fabric)}
                                    >
                                      <Plus size={15} />
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                              <div>
                                <label>Material Desc</label>
                                <Field
                                  name="material"
                                  className="cat-input"
                                  placeholder="e.g. 100% Cotton, soft finish"
                                />
                              </div>
                              <div>
                                <label>Fabric Composition</label>
                                <Field
                                  name="fabric_composition"
                                  className="cat-input"
                                  placeholder="e.g. 60% Cotton, 40% Polyester"
                                />
                              </div>
                              {garmentAttrs && (
                                <>
                                  <div>
                                    <label>Pattern</label>
                                    <Field as="select" name="pattern" className="cat-input">
                                      <option value="">Select</option>
                                      {PATTERN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                    </Field>
                                  </div>
                                  <div>
                                    <label>Fit Type</label>
                                    <Field as="select" name="fit_type" className="cat-input">
                                      <option value="">Select</option>
                                      {FIT_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                    </Field>
                                  </div>
                                  <div>
                                    <label>Sleeve Type</label>
                                    <Field as="select" name="sleeve_type" className="cat-input">
                                      <option value="">Select</option>
                                      {SLEEVE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                    </Field>
                                  </div>
                                  <div>
                                    <label>Neck Type</label>
                                    <Field as="select" name="neck_type" className="cat-input">
                                      <option value="">Select</option>
                                      {NECK_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                    </Field>
                                  </div>
                                </>
                              )}
                              <div>
                                <label>Occasion</label>
                                <Field as="select" name="occasion" className="cat-input">
                                  <option value="">Select</option>
                                  {OCCASION_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                </Field>
                              </div>
                              <div>
                                <label>Season</label>
                                <Field as="select" name="season" className="cat-input">
                                  <option value="">Select</option>
                                  {SEASON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                </Field>
                              </div>
                              <div>
                                <label>Country of Origin</label>
                                <Field name="country_of_origin" className="cat-input" placeholder="India" />
                              </div>
                              <div className="span-all">
                                <label>Care Instructions</label>
                                <Field
                                  as="textarea"
                                  name="care_instructions"
                                  rows={2}
                                  className="cat-input"
                                  placeholder="Optional wash and care notes"
                                />
                              </div>
                            </div>
                          </section>
                        )}

                        {section === 'variants' && (
                          <section className="cat-form-section">
                            <div className="cat-section-head row">
                              <div>
                                <h3>Section 3 · Size & Colour Variants</h3>
                                <p>Each colour × size needs a unique SKU · stock qty is in Stock module</p>
                              </div>
                              <div className="cat-price-tag-actions">
                                {accessoryProduct ? (
                                  <button
                                    type="button"
                                    className="cat-mini-btn"
                                    onClick={() => {
                                      const color = values.variants?.[0]?.color || 'Black';
                                      setFieldValue('variants', [
                                        createVariant({ color, size: 'One Size' }, values.sku || draftCode),
                                      ]);
                                    }}
                                  >
                                    Use One Size
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="cat-mini-btn"
                                  onClick={() => {
                                    const next = [
                                      ...(values.variants || []),
                                      createVariant(
                                        { color: '', size: accessoryProduct ? 'One Size' : '' },
                                        values.sku || draftCode
                                      ),
                                    ];
                                    setFieldValue('variants', next);
                                  }}
                                >
                                  <Plus size={14} /> Add Variant
                                </button>
                              </div>
                            </div>
                            <FieldArray name="variants">
                              {({ remove }) => (
                                <div className="cat-variant-list">
                                  {(values.variants || []).map((variant: CatalogVariant, index: number) => (
                                    <div key={variant.key} className="cat-variant-row">
                                      <div>
                                        <label><Palette size={12} /> Colour</label>
                                        <select
                                          className="cat-input"
                                          value={variant.color}
                                          onChange={(e) => {
                                            const color = e.target.value;
                                            const stock_code = buildVariantSku(values.sku || draftCode, color, variant.size);
                                            const next = [...values.variants];
                                            next[index] = { ...variant, color, stock_code, barcode: stock_code };
                                            setFieldValue('variants', next);
                                          }}
                                        >
                                          <option value="">Select</option>
                                          {(COLOR_OPTIONS.includes(variant.color) || !variant.color
                                            ? COLOR_OPTIONS
                                            : [variant.color, ...COLOR_OPTIONS]
                                          ).map((c) => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                      </div>
                                      <div>
                                        <label><Ruler size={12} /> Size</label>
                                        <select
                                          className="cat-input"
                                          value={variant.size}
                                          onChange={(e) => {
                                            const size = e.target.value;
                                            const stock_code = buildVariantSku(values.sku || draftCode, variant.color, size);
                                            const next = [...values.variants];
                                            next[index] = { ...variant, size, stock_code, barcode: stock_code };
                                            setFieldValue('variants', next);
                                          }}
                                        >
                                          <option value="">Select</option>
                                          {(SIZE_OPTIONS.includes(variant.size) || !variant.size
                                            ? SIZE_OPTIONS
                                            : [variant.size, ...SIZE_OPTIONS]
                                          ).map((s) => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                      </div>
                                      <div>
                                        <label>Variant SKU</label>
                                        <input className="cat-input" value={variant.stock_code} readOnly />
                                      </div>
                                      <div className="cat-variant-barcode">
                                        <label>Barcode</label>
                                        <div className="cat-barcode-row">
                                          <input
                                            className="cat-input"
                                            value={variant.barcode}
                                            onChange={(e) => {
                                              const next = [...values.variants];
                                              next[index] = { ...variant, barcode: e.target.value };
                                              setFieldValue('variants', next);
                                            }}
                                          />
                                          <button
                                            type="button"
                                            className="cat-mini-btn cat-barcode-download"
                                            title="Download this variant barcode"
                                            disabled={!String(variant.barcode || variant.stock_code || '').trim()}
                                            onClick={async () => {
                                              const code = String(variant.barcode || variant.stock_code || '').trim();
                                              if (!code) {
                                                toast.error('Barcode is empty');
                                                return;
                                              }
                                              try {
                                                await downloadBarcodePng(
                                                  code,
                                                  safeBarcodeFileName([
                                                    values.name || values.sku,
                                                    variant.color,
                                                    variant.size,
                                                    code,
                                                  ])
                                                );
                                                toast.success(`Barcode downloaded · ${variant.color || ''} ${variant.size || ''}`.trim());
                                              } catch (e: any) {
                                                toast.error(e?.message || 'Could not download barcode');
                                              }
                                            }}
                                          >
                                            <Download size={13} /> Download
                                          </button>
                                        </div>
                                      </div>
                                      <div>
                                        <label>Status</label>
                                        <select
                                          className="cat-input"
                                          value={variant.is_active ? '1' : '0'}
                                          onChange={(e) => {
                                            const next = [...values.variants];
                                            next[index] = { ...variant, is_active: e.target.value === '1' };
                                            setFieldValue('variants', next);
                                          }}
                                        >
                                          <option value="1">Active</option>
                                          <option value="0">Inactive</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label>MRP Override</label>
                                        <input
                                          className="cat-input"
                                          type="number"
                                          placeholder="Use product MRP"
                                          value={variant.price_override}
                                          onChange={(e) => {
                                            const next = [...values.variants];
                                            next[index] = { ...variant, price_override: e.target.value };
                                            setFieldValue('variants', next);
                                          }}
                                        />
                                      </div>
                                      <div>
                                        <label>Selling Override</label>
                                        <input
                                          className="cat-input"
                                          type="number"
                                          placeholder="Use selling price"
                                          value={variant.sale_override}
                                          onChange={(e) => {
                                            const next = [...values.variants];
                                            next[index] = { ...variant, sale_override: e.target.value };
                                            setFieldValue('variants', next);
                                          }}
                                        />
                                      </div>
                                      <div className="cat-variant-image">
                                        <label>Variant Image</label>
                                        <div className="cat-variant-image-row">
                                          <span className={`cat-thumb ${variant.image_url ? 'has-image' : ''}`}>
                                            {variant.image_url ? (
                                              <img src={variant.image_url} alt="" />
                                            ) : (
                                              <ImageIcon size={14} />
                                            )}
                                          </span>
                                          <button
                                            type="button"
                                            className="cat-mini-btn"
                                            disabled={uploading}
                                            onClick={() => {
                                              variantUploadTarget.current = { index, setFieldValue };
                                              variantFileRef.current?.click();
                                            }}
                                          >
                                            <Upload size={13} /> {variant.image_url ? 'Replace' : 'Upload'}
                                          </button>
                                          {variant.image_url && (
                                            <button
                                              type="button"
                                              className="cat-mini-btn ghost"
                                              title="Clear image"
                                              onClick={() => {
                                                const next = values.variants.map((v, i) =>
                                                  i === index ? { ...v, image_url: '' } : v
                                                );
                                                setFieldValue('variants', next);
                                              }}
                                            >
                                              <X size={13} />
                                            </button>
                                          )}
                                          {values.variants.length > 1 && (
                                            <button type="button" className="cat-mini-btn danger" title="Remove variant" onClick={() => remove(index)}>
                                              <Trash2 size={13} />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </FieldArray>
                          </section>
                        )}

                        {section === 'pricing' && (
                          <section className="cat-form-section">
                            <div className="cat-section-head">
                              <h3>Section 4 · Pricing & Tax</h3>
                              <p>Catalog pricing only · purchase receipts stay in Purchase / GRN</p>
                            </div>
                            <div className="cat-price-tag-row">
                              <div className="cat-price-tag-copy">
                                <TagIcon size={16} />
                                <div>
                                  <strong>Price tags</strong>
                                  <p>Download or print tags for all colour/size variants with MRP & selling price</p>
                                </div>
                              </div>
                              <div className="cat-price-tag-actions">
                                <button
                                  type="button"
                                  className="cat-mini-btn"
                                  onClick={() => {
                                    if (!values.name?.trim()) {
                                      toast.error('Enter product name first');
                                      return;
                                    }
                                    if (values.price === '' || values.price == null) {
                                      toast.error('Enter MRP first');
                                      return;
                                    }
                                    const item = priceTagProductFromForm(values, user?.companyName);
                                    const rows = buildPriceTagRows(item);
                                    if (!rows.length) {
                                      toast.error('Add at least one size/colour variant');
                                      return;
                                    }
                                    downloadPriceTagsHtml(item, rows, values.sku || values.name, priceTagBrand);
                                    toast.success(`Downloaded ${rows.length} price tag${rows.length > 1 ? 's' : ''}`);
                                  }}
                                >
                                  <Download size={14} /> Download Price Tag
                                </button>
                                <button
                                  type="button"
                                  className="cat-mini-btn"
                                  onClick={() => {
                                    if (!values.name?.trim()) {
                                      toast.error('Enter product name first');
                                      return;
                                    }
                                    if (values.price === '' || values.price == null) {
                                      toast.error('Enter MRP first');
                                      return;
                                    }
                                    const item = priceTagProductFromForm(values, user?.companyName);
                                    const rows = buildPriceTagRows(item);
                                    if (!rows.length) {
                                      toast.error('Add at least one size/colour variant');
                                      return;
                                    }
                                    if (!printPriceTags(item, rows, priceTagBrand)) {
                                      toast.error('Allow popups to print price tags');
                                      return;
                                    }
                                    toast.success('Price tag print opened');
                                  }}
                                >
                                  <Printer size={14} /> Print
                                </button>
                              </div>
                            </div>
                            <div className="cat-form-grid">
                              <div>
                                <label>Purchase Price</label>
                                <Field name="purchase_price" type="number" className="cat-input" placeholder="Optional cost reference" />
                              </div>
                              <div>
                                <label>MRP *</label>
                                <Field
                                  name="price"
                                  type="number"
                                  className="cat-input"
                                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                    const price = e.target.value;
                                    setFieldValue('price', price);
                                    setFieldValue(
                                      'sale_price',
                                      calcSalePrice(price, values.discount_type, values.discount_value)
                                    );
                                  }}
                                />
                                {touched.price && errors.price && <p className="cat-error">{String(errors.price)}</p>}
                              </div>
                              <div>
                                <label>Discount Type</label>
                                <Field
                                  as="select"
                                  name="discount_type"
                                  className="cat-input"
                                  onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                    const discount_type = e.target.value;
                                    setFieldValue('discount_type', discount_type);
                                    setFieldValue(
                                      'sale_price',
                                      calcSalePrice(values.price, discount_type, values.discount_value)
                                    );
                                  }}
                                >
                                  <option value="percent">Percent</option>
                                  <option value="fixed">Fixed</option>
                                </Field>
                              </div>
                              <div>
                                <label>Discount Value</label>
                                <Field
                                  name="discount_value"
                                  type="number"
                                  className="cat-input"
                                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                    const discount_value = e.target.value;
                                    setFieldValue('discount_value', discount_value);
                                    setFieldValue(
                                      'sale_price',
                                      calcSalePrice(values.price, values.discount_type, discount_value)
                                    );
                                  }}
                                />
                              </div>
                              <div>
                                <label>Selling Price *</label>
                                <Field name="sale_price" type="number" className="cat-input" />
                                {touched.sale_price && errors.sale_price && <p className="cat-error">{String(errors.sale_price)}</p>}
                              </div>
                              <div>
                                <label>Minimum Selling Price</label>
                                <Field name="min_selling_price" type="number" className="cat-input" placeholder="Optional floor price" />
                              </div>
                              <div>
                                <label>HSN Code{values.publish_online ? ' *' : ''}</label>
                                <Field name="hsn_code" className="cat-input" placeholder="e.g. 6109" />
                              </div>
                              <div>
                                <label><Percent size={14} /> GST Rate %{values.publish_online ? ' *' : ''}</label>
                                <Field as="select" name="gst_rate" className="cat-input">
                                  <option value="">Select GST rate</option>
                                  {GST_OPTIONS.map((rate) => (
                                    <option key={rate} value={rate}>{rate}%</option>
                                  ))}
                                </Field>
                              </div>
                              <div>
                                <label>Tax Mode</label>
                                <Field as="select" name="tax_inclusive" className="cat-input"
                                  value={values.tax_inclusive ? '1' : '0'}
                                  onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                    setFieldValue('tax_inclusive', e.target.value === '1')
                                  }
                                >
                                  <option value="1">Tax Inclusive</option>
                                  <option value="0">Tax Exclusive</option>
                                </Field>
                              </div>
                            </div>
                          </section>
                        )}

                        {section === 'images' && (
                          <section className="cat-form-section">
                            <div className="cat-section-head">
                              <h3>Section 5 · Product Images</h3>
                              <p>Recommended {RECOMMENDED_IMAGE}×{RECOMMENDED_IMAGE}px · minimum {MIN_IMAGE}×{MIN_IMAGE}px</p>
                            </div>
                            <div className="cat-image-box">
                              <div className="cat-image-preview">
                                {values.image_url ? <img src={values.image_url} alt={values.image_alt || values.name || 'Main'} /> : (
                                  <div className="cat-image-empty"><ImageIcon size={28} /><span>Main product image</span></div>
                                )}
                                {uploading && <div className="cat-uploading">Uploading...</div>}
                              </div>
                              <div className="cat-image-actions">
                                <button type="button" className="cat-mini-btn" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload</button>
                                <button type="button" className="cat-mini-btn" onClick={() => cameraRef.current?.click()}><Camera size={14} /> Camera</button>
                                <button type="button" className="cat-mini-btn danger" onClick={() => setFieldValue('image_url', '')}><Trash2 size={14} /> Remove</button>
                              </div>
                              <Field name="image_url" className="cat-input" placeholder="Or paste main image URL" />
                              <Field name="image_alt" className="cat-input" placeholder="Main image alt text" />
                            </div>

                            <div className="cat-gallery">
                              <div className="cat-section-head row">
                                <h4>Gallery Images</h4>
                                <button type="button" className="cat-mini-btn" onClick={() => galleryRef.current?.click()}>
                                  <Plus size={14} /> Add Gallery Image
                                </button>
                              </div>
                              <div className="cat-gallery-grid">
                                {gallery.length === 0 && <p className="cat-hint">No gallery images yet.</p>}
                                {gallery.map((image, index) => (
                                  <div key={`${image.url}-${index}`} className="cat-gallery-card">
                                    <div className="cat-gallery-item">
                                      <img src={image.url} alt={image.alt || values.name || ''} />
                                      <button type="button" onClick={() => setGallery((prev) => prev.filter((_, i) => i !== index))}>
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                    <input
                                      className="cat-input"
                                      value={image.alt}
                                      placeholder="Alt text"
                                      onChange={(e) => {
                                        const alt = e.target.value;
                                        setGallery((prev) => prev.map((item, i) => (i === index ? { ...item, alt } : item)));
                                      }}
                                    />
                                    <div className="cat-gallery-order">
                                      <button
                                        type="button"
                                        className="cat-mini-btn"
                                        disabled={index === 0}
                                        onClick={() =>
                                          setGallery((prev) => {
                                            const next = [...prev];
                                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                            return next;
                                          })
                                        }
                                      >
                                        <ChevronLeft size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className="cat-mini-btn"
                                        disabled={index === gallery.length - 1}
                                        onClick={() =>
                                          setGallery((prev) => {
                                            const next = [...prev];
                                            [next[index + 1], next[index]] = [next[index], next[index + 1]];
                                            return next;
                                          })
                                        }
                                      >
                                        <ChevronRight size={13} />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </section>
                        )}

                        {section === 'store' && (
                          <section className="cat-form-section">
                            <div className="cat-section-head">
                              <h3>Section 6 · Online Store Settings</h3>
                              <p>Visibility and SEO for the shopfront</p>
                            </div>
                            <div className="cat-checks">
                              <label><input type="checkbox" checked={!!values.publish_online} onChange={(e) => setFieldValue('publish_online', e.target.checked)} /> Publish Online</label>
                              <label><input type="checkbox" checked={!!values.is_featured} onChange={(e) => setFieldValue('is_featured', e.target.checked)} /> Featured Product</label>
                              <label><input type="checkbox" checked={!!values.is_new_arrival} onChange={(e) => setFieldValue('is_new_arrival', e.target.checked)} /> New Arrival</label>
                              <label><input type="checkbox" checked={!!values.is_best_seller} onChange={(e) => setFieldValue('is_best_seller', e.target.checked)} /> Best Seller</label>
                              <label><input type="checkbox" checked={!!values.is_active} onChange={(e) => setFieldValue('is_active', e.target.checked)} /> Active</label>
                            </div>
                            <div className="cat-form-grid">
                              <div>
                                <label>Product Visibility</label>
                                <Field as="select" name="visibility" className="cat-input">
                                  <option value="public">Public</option>
                                  <option value="hidden">Hidden</option>
                                  <option value="scheduled">Scheduled</option>
                                </Field>
                              </div>
                              <div>
                                <label>SEO Title</label>
                                <Field name="seo_title" className="cat-input" placeholder="Optional SEO title" />
                              </div>
                              <div>
                                <label>SEO URL Slug</label>
                                <input className="cat-input" value={values.slug || slugify(values.name)} readOnly />
                              </div>
                              <div>
                                <label>Online Display Order</label>
                                <Field name="display_order" type="number" className="cat-input" placeholder="0" />
                              </div>
                              <div className="span-all">
                                <label>SEO Description</label>
                                <Field as="textarea" name="seo_description" rows={3} className="cat-input" placeholder="Optional SEO description" />
                              </div>
                              <div className="span-all">
                                <label>Meta Keywords</label>
                                <Field name="seo_keywords" className="cat-input" placeholder="Optional keywords, comma separated" />
                              </div>
                            </div>
                          </section>
                        )}
                      </div>

                      <div className="cat-oc-actions">
                        <button type="button" className="cat-btn ghost" onClick={closeForm}>Cancel</button>
                        <div className="cat-oc-nav">
                          {section !== 'basic' && (
                            <button
                              type="button"
                              className="cat-btn ghost"
                              onClick={() => {
                                const idx = SECTIONS.findIndex((s) => s.key === section);
                                if (idx > 0) setSection(SECTIONS[idx - 1].key);
                              }}
                            >
                              Previous
                            </button>
                          )}
                          {section !== 'store' ? (
                            <button
                              type="button"
                              className="cat-btn primary"
                              onClick={() => {
                                const idx = SECTIONS.findIndex((s) => s.key === section);
                                if (idx < SECTIONS.length - 1) setSection(SECTIONS[idx + 1].key);
                              }}
                            >
                              Next
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="cat-btn primary"
                              disabled={isSubmitting}
                              onClick={handleSaveClick}
                            >
                              {isSubmitting ? 'Saving...' : <><Save size={15} /> {editing ? 'Update Product' : 'Save Product'}</>}
                            </button>
                          )}
                        </div>
                      </div>
                    </Form>
                  );
                }}
              </Formik>
            </aside>
          </div>,
          document.body
        )}

      {categoryQuickOpen &&
        createPortal(
          <div className="cat-quick-overlay">
            <div className="cat-quick-backdrop" onClick={() => !categoryQuickSaving && setCategoryQuickOpen(false)} />
            <div className="cat-quick-modal" role="dialog" aria-modal="true" aria-label="Add category">
              <h3><FolderTree size={16} /> Add Category</h3>
              <p>Creates a category for this product dropdown.</p>
              <label>Category name *</label>
              <input
                className="cat-input"
                value={categoryQuickName}
                onChange={(e) => setCategoryQuickName(e.target.value)}
                placeholder="e.g. Accessories"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    saveQuickCategory();
                  }
                }}
              />
              <div className="cat-quick-actions">
                <button
                  type="button"
                  className="cat-btn ghost"
                  disabled={categoryQuickSaving}
                  onClick={() => setCategoryQuickOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cat-btn primary"
                  disabled={categoryQuickSaving}
                  onClick={saveQuickCategory}
                >
                  {categoryQuickSaving ? 'Saving…' : <><Plus size={15} /> Add</>}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {brandQuickOpen &&
        createPortal(
          <div className="cat-quick-overlay">
            <div className="cat-quick-backdrop" onClick={() => !brandQuickSaving && setBrandQuickOpen(false)} />
            <div className="cat-quick-modal" role="dialog" aria-modal="true" aria-label="Add brand">
              <h3><Tag size={16} /> Add Brand</h3>
              <p>Creates a brand for this product dropdown.</p>
              <label>Brand name *</label>
              <input
                className="cat-input"
                value={brandQuickName}
                onChange={(e) => setBrandQuickName(e.target.value)}
                placeholder="e.g. Rajathra"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    saveQuickBrand();
                  }
                }}
              />
              <div className="cat-quick-actions">
                <button
                  type="button"
                  className="cat-btn ghost"
                  disabled={brandQuickSaving}
                  onClick={() => setBrandQuickOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cat-btn primary"
                  disabled={brandQuickSaving}
                  onClick={saveQuickBrand}
                >
                  {brandQuickSaving ? 'Saving…' : <><Plus size={15} /> Add</>}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {typeQuickOpen &&
        createPortal(
          <div className="cat-quick-overlay">
            <div className="cat-quick-backdrop" onClick={() => !typeQuickSaving && setTypeQuickOpen(false)} />
            <div className="cat-quick-modal" role="dialog" aria-modal="true" aria-label="Add product type">
              <h3><Tags size={16} /> Add Product Type</h3>
              <p>Creates a product type for this product dropdown.</p>
              <label>Product type name *</label>
              <input
                className="cat-input"
                value={typeQuickName}
                onChange={(e) => setTypeQuickName(e.target.value)}
                placeholder="e.g. Accessories"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    saveQuickProductType();
                  }
                }}
              />
              <div className="cat-quick-actions">
                <button
                  type="button"
                  className="cat-btn ghost"
                  disabled={typeQuickSaving}
                  onClick={() => setTypeQuickOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cat-btn primary"
                  disabled={typeQuickSaving}
                  onClick={saveQuickProductType}
                >
                  {typeQuickSaving ? 'Saving…' : <><Plus size={15} /> Add</>}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {materialTypeQuickOpen &&
        createPortal(
          <div className="cat-quick-overlay">
            <div
              className="cat-quick-backdrop"
              onClick={() => !materialTypeQuickSaving && setMaterialTypeQuickOpen(false)}
            />
            <div className="cat-quick-modal" role="dialog" aria-modal="true" aria-label="Add material type">
              <h3><Shirt size={16} /> Add Material Type</h3>
              <p>Creates a material type and adds it to this product.</p>
              <label>Material type name *</label>
              <input
                className="cat-input"
                value={materialTypeQuickName}
                onChange={(e) => setMaterialTypeQuickName(e.target.value)}
                placeholder="e.g. Cotton"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    saveQuickMaterialType();
                  }
                }}
              />
              <div className="cat-quick-actions">
                <button
                  type="button"
                  className="cat-btn ghost"
                  disabled={materialTypeQuickSaving}
                  onClick={() => setMaterialTypeQuickOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="cat-btn primary"
                  disabled={materialTypeQuickSaving}
                  onClick={saveQuickMaterialType}
                >
                  {materialTypeQuickSaving ? 'Saving…' : <><Plus size={15} /> Add</>}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
