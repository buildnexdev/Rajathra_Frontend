/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Stock Page for the Rajathra website
 * Edit Date: 2026-12-16
*/
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Package,
  Search,
  LayoutGrid,
  Table2,
  X,
  Boxes,
  ArrowDownToLine,
  ArrowUpFromLine,
  SlidersHorizontal,
  ArrowLeftRight,
  History,
  AlertTriangle,
  Warehouse,
  RefreshCw,
  Filter,
  Plus,
  Eye,
  Pencil,
  Trash2,
  Globe,
  ClipboardCheck,
  SlidersVertical,
  BadgeCheck,
} from 'lucide-react';
import { stockServices } from '../../../../redux/stock/stock.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import { Loader } from '../../../../components/ui/Loader';
import TablePagination from '../../../../components/panel/TablePagination';
import { useClientPagination } from '../../../../hooks/useClientPagination';
import PageHeader from '../../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../../utils/datePeriod';
import './stock.scss';

type MoveType = 'in' | 'out' | 'adjust' | 'transfer' | 'purchase' | 'return' | 'damaged' | 'opening' | 'sale';
type PanelMode = 'in' | 'out' | 'adjust' | 'transfer' | 'history' | 'count' | 'levels';

/** Sellable physical excludes damaged. Available = Physical − Reserved. */
const physicalOf = (row: any) =>
  Number(row?.physical_qty ?? (Number(row?.available_qty || 0) + Number(row?.reserved_qty || 0)));

const STATUS_LABEL: Record<string, string> = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  reserved: 'Reserved',
  damaged: 'Damaged',
};

export default function StockInventoryPage({ ecommerce = false }: { ecommerce?: boolean }) {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canEdit = hasRight(rights, user, 'product', 'edit');
  const canCreate = hasRight(rights, user, 'product', 'create');
  const canDelete = hasRight(rights, user, 'product', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    current: 0,
    low: 0,
    out: 0,
    damaged: 0,
    available_units: 0,
    physical_units: 0,
    reserved_units: 0,
    stock_value: 0,
  });
  const [approvals, setApprovals] = useState<any[]>([]);
  const [canApprove, setCanApprove] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'table' | 'grid'>('table');
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const emptyFilters = {
    category_id: '',
    brand: '',
    size: '',
    color: '',
    warehouse_id: '',
    status: '',
  };
  const [draftFilters, setDraftFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [reportType, setReportType] = useState('current');
  const [reportRows, setReportRows] = useState<any[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [lookups, setLookups] = useState<{ brands: string[]; sizes: string[]; colors: string[] }>({
    brands: [],
    sizes: [],
    colors: [],
  });

  const [panelOpen, setPanelOpen] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);
  const [mode, setMode] = useState<PanelMode>('in');
  const [history, setHistory] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    qty: '',
    set_qty: '',
    adjustment_type: 'increase',
    supplier_id: '',
    reference_no: '',
    purchase_price: '',
    movement_date: new Date().toISOString().slice(0, 10),
    warehouse_id: '',
    to_warehouse_id: '',
    reason: '',
    note: '',
    inward_type: 'purchase',
    outward_type: 'consumption',
    counted_qty: '',
    min_stock: '',
    reorder_level: '',
    max_stock: '',
  });

  const [addOpen, setAddOpen] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [available, setAvailable] = useState<any[]>([]);
  const [addQ, setAddQ] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const [addBusy, setAddBusy] = useState(false);
  const [viewRow, setViewRow] = useState<any | null>(null);
  const [editRow, setEditRow] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    description: '',
    sale_price: '',
    publish_online: true,
    is_featured: false,
  });
  const [addMeta, setAddMeta] = useState({
    description: '',
    sale_price: '',
    publish_online: true,
  });

  const load = async (overrides?: {
    q?: string;
    filters?: typeof emptyFilters;
  }) => {
    const nextQ = overrides?.q ?? q;
    const nextFilters = overrides?.filters ?? appliedFilters;
    setLoading(true);
    try {
      const [stock, cats, wh, sup] = await Promise.all([
        stockServices.http.get('/panel/stock/items', {
          params: {
            q: nextQ || undefined,
            category_id: nextFilters.category_id || undefined,
            brand: nextFilters.brand || undefined,
            size: nextFilters.size || undefined,
            color: nextFilters.color || undefined,
            warehouse_id: nextFilters.warehouse_id || undefined,
            status: nextFilters.status || undefined,
            // Ecommerce Stocks lists all shop stock; Website On/Off only controls the storefront.
            publish_online: undefined,
          },
        }),
        stockServices.http.get('/panel/categories'),
        stockServices.http.get('/panel/warehouses'),
        stockServices.http.get('/panel/suppliers').catch(() => ({ data: { items: [] } })),
      ]);
      const nextItems = stock.data.items || [];
      setItems(nextItems);
      if (stock.data.summary) {
        setSummary({
          current: Number(stock.data.summary.current || 0),
          low: Number(stock.data.summary.low || 0),
          out: Number(stock.data.summary.out || 0),
          damaged: Number(stock.data.summary.damaged || 0),
          available_units: Number(stock.data.summary.available_units || 0),
          physical_units: Number(stock.data.summary.physical_units || 0),
          reserved_units: Number(stock.data.summary.reserved_units || 0),
          stock_value: Number(stock.data.summary.stock_value || 0),
        });
      }
      try {
        const approvalsRes = await stockServices.http.get('/panel/stock/adjustments');
        setApprovals(approvalsRes.data.items || []);
        setCanApprove(Boolean(approvalsRes.data.can_approve));
      } catch {
        setApprovals([]);
      }
      setCategories(cats.data.categories || []);
      setWarehouses((wh.data.warehouses || []).filter((w: any) => Number(w.is_active) !== 0));
      setSuppliers((sup.data.items || []).filter((s: any) => Number(s.is_active) === 1));

      const noFilters =
        !nextQ &&
        !nextFilters.category_id &&
        !nextFilters.brand &&
        !nextFilters.size &&
        !nextFilters.color &&
        !nextFilters.warehouse_id &&
        !nextFilters.status;
      if (noFilters || !lookups.brands.length) {
        const brands = new Set<string>();
        const sizes = new Set<string>();
        const colors = new Set<string>();
        nextItems.forEach((i: any) => {
          if (i.brand) brands.add(String(i.brand));
          if (i.size) sizes.add(String(i.size));
          if (i.color) colors.add(String(i.color));
        });
        setLookups({
          brands: Array.from(brands).sort(),
          sizes: Array.from(sizes).sort(),
          colors: Array.from(colors).sort(),
        });
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load stock');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const anyDrawer = panelOpen || filtersOpen || addOpen || Boolean(viewRow) || Boolean(editRow);
    if (anyDrawer) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [panelOpen, filtersOpen, addOpen, viewRow, editRow]);

  useEffect(() => {
    if (panelOpen) requestAnimationFrame(() => setPanelVisible(true));
    else setPanelVisible(false);
  }, [panelOpen]);

  useEffect(() => {
    if (filtersOpen) requestAnimationFrame(() => setFiltersVisible(true));
    else setFiltersVisible(false);
  }, [filtersOpen]);

  useEffect(() => {
    if (addOpen) requestAnimationFrame(() => setAddVisible(true));
    else setAddVisible(false);
  }, [addOpen]);

  const productIdOf = (row: any) => Number(row.product_id || row.productID);

  const groupByProduct = (rows: any[]) => {
    const map = new Map<number, any>();
    rows.forEach((row) => {
      const id = productIdOf(row);
      if (!id) return;
      const current = map.get(id);
      if (!current) {
        map.set(id, { ...row, available_qty: Number(row.available_qty || 0), variant_count: 1 });
        return;
      }
      current.available_qty += Number(row.available_qty || 0);
      current.variant_count += 1;
    });
    return Array.from(map.values());
  };

  const openAdd = async () => {
    if (!canCreate) {
      toast.error('No permission to add website stock');
      return;
    }
    setAddQ('');
    setPicked([]);
    setAddMeta({ description: '', sale_price: '', publish_online: true });
    setAddOpen(true);
    try {
      const { data } = await stockServices.http.get('/panel/stock/items', {
        params: { publish_online: 0 },
      });
      setAvailable(groupByProduct(data.items || []));
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load available stock');
      setAvailable([]);
    }
  };

  const closeAdd = () => setAddOpen(false);

  const addToWebsite = async () => {
    if (!picked.length) {
      toast.error('Select available stock to show on the website');
      return;
    }
    if (!addMeta.publish_online) {
      toast.error('Turn Website On to publish selected stock to ecommerce');
      return;
    }
    const fixedRate = addMeta.sale_price === '' ? null : Number(addMeta.sale_price);
    if (fixedRate != null && (!Number.isFinite(fixedRate) || fixedRate < 0)) {
      toast.error('Enter a valid fixed rate');
      return;
    }
    setAddBusy(true);
    try {
      await stockServices.http.post('/panel/ecommerce/stock', {
        product_ids: picked,
        products: picked.map((id) => ({
          id,
          description: addMeta.description.trim() || undefined,
          sale_price: fixedRate,
          publish_online: true,
        })),
      });
      toast.success('Selected stock is now shown on the website');
      closeAdd();
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not add stock to website');
    } finally {
      setAddBusy(false);
    }
  };

  const openEdit = (row: any) => {
    setEditRow(row);
    setEditForm({
      description: row.description || '',
      sale_price: row.sale_price == null ? '' : String(row.sale_price),
      publish_online: Number(row.publish_online) === 1,
      is_featured: Number(row.is_featured) === 1,
    });
  };

  const saveEdit = async () => {
    if (!editRow) return;
    const fixedRate = editForm.sale_price === '' ? null : Number(editForm.sale_price);
    if (fixedRate != null && (!Number.isFinite(fixedRate) || fixedRate < 0)) {
      toast.error('Enter a valid fixed rate');
      return;
    }
    setAddBusy(true);
    try {
      await stockServices.http.put(`/panel/ecommerce/stock/${productIdOf(editRow)}`, {
        description: editForm.description,
        sale_price: fixedRate,
        publish_online: editForm.publish_online,
        is_featured: editForm.is_featured,
      });
      toast.success(editForm.publish_online ? 'Website stock updated' : 'Hidden from ecommerce page');
      setEditRow(null);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not update website stock');
    } finally {
      setAddBusy(false);
    }
  };

  const toggleWebsiteVisibility = async (row: any, nextOn: boolean) => {
    if (!canEdit) {
      toast.error('No permission to update website stock');
      return;
    }
    try {
      await stockServices.http.put(`/panel/ecommerce/stock/${productIdOf(row)}`, {
        publish_online: nextOn ? 1 : 0,
      });
      toast.success(nextOn ? 'Shown on ecommerce page' : 'Hidden from ecommerce page (still listed here)');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not update website visibility');
    }
  };

  const removeFromWebsite = async (row: any) => {
    if (!canDelete && !canEdit) {
      toast.error('No permission to update website stock');
      return;
    }
    if (!window.confirm(`Turn off ${row.product_name} on the ecommerce page? It stays on this list.`)) return;
    try {
      await stockServices.http.put(`/panel/ecommerce/stock/${productIdOf(row)}`, { publish_online: 0 });
      toast.success('Hidden from ecommerce page (still listed here)');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not update website stock');
    }
  };

  const visibleAvailable = available.filter((row) => {
    const text = `${row.product_name || ''} ${row.product_code || ''} ${row.category_name || ''} ${row.brand || ''}`.toLowerCase();
    return !addQ.trim() || text.includes(addQ.trim().toLowerCase());
  });

  const renderWebsiteActions = (row: any) => (
    <>
      <button type="button" title="View" onClick={() => setViewRow(row)}><Eye size={14} /></button>
      {canEdit && (
        <button type="button" title="Edit description / rate / visibility" onClick={() => openEdit(row)}><Pencil size={14} /></button>
      )}
      {canDelete && (
        <button type="button" title="Turn off ecommerce" onClick={() => removeFromWebsite(row)}><Trash2 size={14} /></button>
      )}
    </>
  );

  const renderWebsiteToggle = (row: any) => {
    const on = Number(row.publish_online) === 1;
    return (
      <button
        type="button"
        className={`stk-switch ${on ? 'is-on' : ''}`}
        role="switch"
        aria-checked={on}
        disabled={!canEdit}
        title={on ? 'On — shown on ecommerce page' : 'Off — hidden from ecommerce page'}
        onClick={() => toggleWebsiteVisibility(row, !on)}
      >
        <span className="stk-switch-knob" />
        <span className="stk-switch-label">{on ? 'On' : 'Off'}</span>
      </button>
    );
  };

  const displayItems = useMemo(() => {
    if (reportType === 'low') return items.filter((row) => row.stock_status === 'low_stock' || row.needs_reorder);
    if (reportType === 'out') return items.filter((row) => Number(row.available_qty || 0) <= 0 || row.stock_status === 'out_of_stock');
    if (reportType === 'damaged') return items.filter((row) => Number(row.damaged_qty || 0) > 0 || row.stock_status === 'damaged');
    if (reportType === 'current' || !reportType || reportType === 'approvals' || reportType === 'valuation' || reportType === 'movement' || reportType === 'warehouse') {
      return items;
    }
    return items;
  }, [items, reportType]);

  const {
    rows: pageRows,
    page: stockPage,
    pageSize: stockPageSize,
    total: stockTotal,
    setPage: setStockPage,
    setPageSize: setStockPageSize,
  } = useClientPagination(displayItems, 15);

  const openFilters = () => {
    setDraftFilters({ ...appliedFilters });
    setFiltersOpen(true);
  };

  const closeFilters = () => setFiltersOpen(false);

  const applyFilters = async () => {
    setAppliedFilters({ ...draftFilters });
    closeFilters();
    await load({ filters: draftFilters });
    toast.success('Filters applied');
  };

  const clearFilters = async () => {
    setDraftFilters({ ...emptyFilters });
    setAppliedFilters({ ...emptyFilters });
    closeFilters();
    await load({ filters: emptyFilters });
    toast.success('Filters cleared');
  };

  const runSearch = async () => {
    await load({ q });
  };

  const openMove = async (row: any, nextMode: typeof mode) => {
    setSelected(row);
    setMode(nextMode);
    setForm({
      qty: '',
      set_qty: '',
      adjustment_type: 'increase',
      supplier_id: '',
      reference_no: '',
      purchase_price: '',
      movement_date: new Date().toISOString().slice(0, 10),
      warehouse_id: String(row.warehouse_id || ''),
      to_warehouse_id: '',
      reason: '',
      note: '',
      inward_type: 'purchase',
      outward_type: 'consumption',
      counted_qty: String(physicalOf(row)),
      min_stock: String(row.min_stock ?? ''),
      reorder_level: String(row.reorder_level ?? row.min_stock ?? ''),
      max_stock: String(row.max_stock ?? ''),
    });
    setPanelOpen(true);
    if (nextMode === 'history') {
      try {
        const { data } = await stockServices.http.get('/panel/stock/history', {
          params: { variant_id: row.variant_id, warehouse_id: row.warehouse_id, limit: 50 },
        });
        setHistory(data.history || []);
      } catch {
        setHistory([]);
      }
    }
  };

  const closePanel = () => {
    setPanelOpen(false);
    setSelected(null);
    setHistory([]);
  };

  const submitMove = async () => {
    if (!selected) return;
    if (!canEdit) {
      toast.error('No permission to update stock');
      return;
    }
    if (mode === 'levels') {
      setBusy(true);
      try {
        await stockServices.http.put('/panel/stock/control', {
          inventory_id: selected.inventory_id,
          min_stock: Number(form.min_stock),
          reorder_level: Number(form.reorder_level),
          max_stock: form.max_stock === '' ? 0 : Number(form.max_stock),
        });
        toast.success('Stock levels saved');
        closePanel();
        load();
      } catch (e: any) {
        toast.error(e.response?.data?.message || 'Could not save stock levels');
      } finally {
        setBusy(false);
      }
      return;
    }
    if (mode === 'count') {
      if (!form.reason.trim()) {
        toast.error('Reason is required');
        return;
      }
      if (!form.reference_no.trim()) {
        toast.error('Reference number is required');
        return;
      }
      if (form.counted_qty === '' || Number(form.counted_qty) < 0) {
        toast.error('Counted physical quantity is required');
        return;
      }
      setBusy(true);
      try {
        const { data } = await stockServices.http.post('/panel/stock/verify', {
          inventory_id: selected.inventory_id,
          counted_qty: Number(form.counted_qty),
          reason: form.reason,
          note: form.note || undefined,
          reference_no: form.reference_no || undefined,
        });
        toast.success(data.message || (data.pending ? 'Verification sent for approval' : 'Physical stock verified'));
        closePanel();
        load();
      } catch (e: any) {
        toast.error(e.response?.data?.message || 'Stock verification failed');
      } finally {
        setBusy(false);
      }
      return;
    }
    if ((mode === 'out' || mode === 'adjust') && !form.reason.trim()) {
      toast.error('Reason is required');
      return;
    }
    if ((mode === 'in' || mode === 'out' || mode === 'transfer') && !form.reference_no.trim()) {
      toast.error('Reference number is required');
      return;
    }
    if (mode === 'transfer' && !form.to_warehouse_id) {
      toast.error('Select destination warehouse');
      return;
    }
    const qtyNum = Number(form.qty) || 0;
    if ((mode === 'in' || mode === 'out' || mode === 'transfer') && qtyNum <= 0) {
      toast.error('Quantity is required');
      return;
    }
    if (mode === 'out' && qtyNum > Number(selected.available_qty || 0)) {
      toast.error('Quantity exceeds available stock');
      return;
    }
    if (mode === 'adjust' && form.set_qty === '' && qtyNum <= 0) {
      toast.error('Adjustment quantity is required');
      return;
    }
    setBusy(true);
    try {
      const type: MoveType =
        mode === 'in'
          ? form.inward_type === 'opening'
            ? 'opening'
            : form.inward_type === 'return'
              ? 'return'
              : 'purchase'
          : mode === 'out'
            ? form.outward_type === 'damage'
              ? 'damaged'
              : form.outward_type === 'sale'
                ? 'sale'
                : 'out'
            : mode === 'transfer'
              ? 'transfer'
              : 'adjust';
      const movementLabel =
        mode === 'in'
          ? form.inward_type === 'opening'
            ? 'Opening stock'
            : form.inward_type === 'return'
              ? 'Return to sellable stock'
              : 'Purchase receipt'
          : mode === 'out'
            ? form.outward_type === 'sale'
              ? 'Sales deduction'
              : form.outward_type === 'damage'
                ? 'Damage / defective'
                : form.outward_type === 'supplier_return'
                  ? 'Supplier return'
                  : 'Internal consumption'
            : mode === 'transfer'
              ? 'Warehouse transfer'
              : 'Stock adjustment';

      const { data } = await stockServices.http.post('/panel/stock/move', {
        product_id: selected.product_id,
        variant_id: selected.variant_id,
        inventory_id: selected.inventory_id,
        type,
        qty: form.qty === '' ? undefined : Number(form.qty),
        set_qty: mode === 'adjust' && form.set_qty !== '' ? Number(form.set_qty) : undefined,
        adjustment_type: mode === 'adjust' ? form.adjustment_type : undefined,
        warehouse_id: form.warehouse_id ? Number(form.warehouse_id) : selected.warehouse_id,
        to_warehouse_id: form.to_warehouse_id ? Number(form.to_warehouse_id) : undefined,
        supplier_id: form.supplier_id ? Number(form.supplier_id) : undefined,
        reference_no: form.reference_no || undefined,
        purchase_price: form.purchase_price === '' ? undefined : Number(form.purchase_price),
        movement_date: form.movement_date || undefined,
        reason: form.reason || movementLabel,
        note: form.note || form.reason || movementLabel,
      });
      toast.success(data.pending ? 'Adjustment sent for approval' : 'Stock updated');
      closePanel();
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Stock update failed');
    } finally {
      setBusy(false);
    }
  };

  const reviewApproval = async (id: number, action: 'approve' | 'reject') => {
    try {
      await stockServices.http.post(`/panel/stock/adjustments/${id}/${action}`);
      toast.success(action === 'approve' ? 'Adjustment approved' : 'Adjustment rejected');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not review adjustment');
    }
  };

  const loadReport = async (type: string) => {
    setReportType(type);
    try {
      const { data } = await stockServices.http.get(`/panel/stock/reports/${type}`);
      const rows = data.rows || [];
      if (!ecommerce) {
        setReportRows(rows);
      } else {
        const onlineIds = new Set(items.map((row) => String(row.productID || row.product_id)));
        setReportRows(rows.filter((row: any) => onlineIds.has(String(row.productID || row.product_id))));
      }
      toast.success(`${type} report loaded (${(data.rows || []).length})`);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Report failed');
    }
  };

  const activeFilterCount = Object.values(appliedFilters).filter(Boolean).length;

  const renderCard = (row: any) => (
    <article key={`${row.inventory_id}-${row.variant_id}`} className="stk-card">
      <div className="stk-card-media">
        {row.image || row.variant_image ? (
          <img src={row.image || row.variant_image} alt="" />
        ) : (
          <Package size={28} />
        )}
      </div>
      <div className="stk-card-body">
        <div className="stk-card-top">
          <h3>{row.product_name}</h3>
          <span className={`stk-badge status-${row.stock_status}`}>
            {STATUS_LABEL[row.stock_status] || row.stock_status}
          </span>
        </div>
        <p>{row.color} · {row.size} · <span className="mono">{row.stock_code}</span></p>
        <div className="stk-card-meta">
          <span><strong>{physicalOf(row)}</strong> physical</span>
          <span>{row.reserved_qty || 0} reserved</span>
          <span><strong className={row.stock_status !== 'in_stock' ? 'is-low' : ''}>{row.available_qty}</strong> avail</span>
          <span>Reorder {row.reorder_level ?? row.min_stock}</span>
          <span>{row.warehouse_name}{row.branch_name ? ` · ${row.branch_name}` : ''}</span>
        </div>
        <p className="stk-card-price">
          MRP ₹{Number(row.mrp || 0).toFixed(0)} · Sell ₹{Number(row.sale_price || row.variant_price || row.mrp || 0).toFixed(0)}
        </p>
        {ecommerce && <div className="stk-card-toggle">{renderWebsiteToggle(row)}</div>}
        <div className="stk-actions">
          {canEdit && (
            <>
              <button type="button" title="Stock In — purchase / receive" onClick={() => openMove(row, 'in')}><ArrowDownToLine size={14} /></button>
              <button type="button" title="Stock Out — manual reduction" onClick={() => openMove(row, 'out')}><ArrowUpFromLine size={14} /></button>
              <button type="button" title="Adjust — correct quantity" onClick={() => openMove(row, 'adjust')}><SlidersHorizontal size={14} /></button>
              <button type="button" title="Transfer — move warehouse" onClick={() => openMove(row, 'transfer')}><ArrowLeftRight size={14} /></button>
              <button type="button" title="Physical count" onClick={() => openMove(row, 'count')}><ClipboardCheck size={14} /></button>
              <button type="button" title="Stock levels" onClick={() => openMove(row, 'levels')}><SlidersVertical size={14} /></button>
            </>
          )}
          <button type="button" title="History" onClick={() => openMove(row, 'history')}><History size={14} /></button>
          {ecommerce && renderWebsiteActions(row)}
        </div>
      </div>
    </article>
  );

  return (
    <div className="stk-page">
      <div className="stk-panel">
        <PageHeader
          title={ecommerce ? 'Ecommerce Stocks' : 'Stock Management'}
          icon={<Boxes size={16} strokeWidth={1.75} />}
          subtitle={
            <>
              Total count: <strong>{displayItems.length}</strong>
              {ecommerce
                ? ` · Website On ${items.filter((r) => Number(r.publish_online) === 1).length} · Off stays on this page`
                : ''}
            </>
          }
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={runSearch}
          searchPlaceholder="Search name / SKU / barcode"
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
          showPrimaryAction={canCreate}
          primaryActionLabel={ecommerce ? 'Add Stock' : 'Stock In'}
          onPrimaryAction={() => {
            if (ecommerce) openAdd();
            else if (items[0]) openMove(items[0], 'in');
          }}
          extraActions={
            <>
              <button type="button" className="panel-page-header-btn" onClick={runSearch} title="Search">
                <RefreshCw size={14} /> Search
              </button>
              <div className="stk-view-toggle">
                <button type="button" className={view === 'table' ? 'is-active' : ''} onClick={() => setView('table')} aria-label="Table view"><Table2 size={16} /></button>
                <button type="button" className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')} aria-label="Grid view"><LayoutGrid size={16} /></button>
              </div>
            </>
          }
        />

        <div className="stk-reports" role="tablist" aria-label="Stock reports">
          <button type="button" className={reportType === 'current' ? 'is-on' : ''} onClick={() => { setReportType('current'); setReportRows([]); }}>
            Current Stock <em>{summary.current}</em>
          </button>
          <button type="button" className={reportType === 'low' ? 'is-on' : ''} onClick={() => { setReportType('low'); setReportRows([]); }}>
            <AlertTriangle size={13} /> Low Stock <em>{summary.low}</em>
          </button>
          <button type="button" className={reportType === 'out' ? 'is-on' : ''} onClick={() => { setReportType('out'); setReportRows([]); }}>
            Out of Stock <em>{summary.out}</em>
          </button>
          <button type="button" className={reportType === 'damaged' ? 'is-on' : ''} onClick={() => { setReportType('damaged'); setReportRows([]); }}>
            Damaged <em>{summary.damaged}</em>
          </button>
          <button type="button" className={reportType === 'movement' ? 'is-on' : ''} onClick={() => loadReport('movement')}>Movements</button>
          <button type="button" className={reportType === 'warehouse' ? 'is-on' : ''} onClick={() => loadReport('warehouse')}><Warehouse size={13} /> Warehouse</button>
          <button type="button" className={reportType === 'valuation' ? 'is-on' : ''} onClick={() => { setReportType('valuation'); setReportRows(items); }}>Valuation</button>
          <button type="button" className={reportType === 'approvals' ? 'is-on' : ''} onClick={() => { setReportType('approvals'); setReportRows(approvals); }}>
            <BadgeCheck size={13} /> Approvals <em>{approvals.filter((row) => row.status === 'pending').length}</em>
          </button>
        </div>

        {reportType === 'approvals' && (
          <div className="stk-approval-box">
            <strong>Stock adjustment approvals</strong>
            {approvals.length === 0 ? <span>No adjustment requests.</span> : approvals.map((row) => (
              <div key={row.id || row.stockAdjustmentID} className="stk-approval-row">
                <div>
                  <strong>{row.product_name}</strong>
                  <p>{row.stock_code} · {row.color} / {row.size} · {row.warehouse_name}</p>
                  <p>{row.adjustment_type} {row.set_qty != null ? `set available ${row.set_qty}` : row.qty} · {row.reason}</p>
                </div>
                <span className={`stk-badge status-${row.status === 'pending' ? 'low_stock' : row.status === 'approved' ? 'in_stock' : 'out_of_stock'}`}>{row.status}</span>
                {canApprove && row.status === 'pending' && (
                  <div className="stk-approval-actions">
                    <button type="button" className="stk-mini-btn" onClick={() => reviewApproval(row.id || row.stockAdjustmentID, 'approve')}>Approve</button>
                    <button type="button" className="stk-mini-btn" onClick={() => reviewApproval(row.id || row.stockAdjustmentID, 'reject')}>Reject</button>
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="stk-mini-btn" onClick={() => { setReportType(''); setReportRows([]); }}>Hide</button>
          </div>
        )}

        {reportType === 'valuation' && (
          <div className="stk-report-box">
            <strong>Stock valuation</strong>
            <span>{items.length} SKUs · physical value ₹{Number(summary.stock_value || 0).toFixed(0)}</span>
            <button type="button" className="stk-mini-btn" onClick={() => { setReportType(''); setReportRows([]); }}>Hide</button>
          </div>
        )}

        {reportType && reportType !== 'approvals' && reportType !== 'valuation' && reportRows.length > 0 && (
          <div className="stk-report-box">
            <strong>{reportType} report</strong>
            <span>{reportRows.length} rows</span>
            <button type="button" className="stk-mini-btn" onClick={() => { setReportType(''); setReportRows([]); }}>Hide</button>
          </div>
        )}

        {loading ? (
          <div className="stk-loading"><Loader /><p>Loading inventory...</p></div>
        ) : items.length === 0 ? (
          <div className="stk-empty">
            {ecommerce
              ? 'No stock rows yet. Create products in Product Management, then use Website On/Off here for the storefront.'
              : 'No stock rows. Create products/variants in Product Management first.'}
          </div>
        ) : displayItems.length === 0 ? (
          <div className="stk-empty">No rows for this tab. Try Current Stock or clear filters.</div>
        ) : (
          <div className="panel-table-shell">
            <div className={`stk-table-wrap ${view === 'table' ? '' : 'is-hidden-desktop'}`}>
              <table className="stk-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="stk-col-code">Code</th>
                    <th className="stk-col-hide-lg">Type</th>
                    <th className="stk-col-hide-md">Category</th>
                    <th className="stk-col-hide-md">Brand</th>
                    <th>Size</th>
                    <th>Colour</th>
                    <th>SKU</th>
                    <th className="stk-col-hide-lg">Barcode</th>
                    <th className="stk-col-hide-md stk-col-mrp">MRP</th>
                    <th>Selling</th>
                    <th>Physical</th>
                    <th>Reserved</th>
                    <th>Available</th>
                    <th className="stk-col-hide-lg">Min</th>
                    <th>Reorder</th>
                    <th className="stk-col-warehouse">Warehouse</th>
                    <th>Branch</th>
                    <th className="stk-col-hide-lg">Incoming</th>
                    <th className="stk-col-hide-lg">Value</th>
                    <th>Status</th>
                    {ecommerce && <th>Website</th>}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={`${row.inventory_id}-${row.variant_id}`}>
                      <td>
                        <div className="stk-name-cell">
                          <span className="stk-thumb">{row.image || row.variant_image ? <img src={row.image || row.variant_image} alt="" /> : <Package size={14} />}</span>
                          <strong title={row.product_name}>{row.product_name}</strong>
                        </div>
                      </td>
                      <td className="mono stk-col-code">{row.product_code}</td>
                      <td className="stk-col-hide-lg">{row.product_type_name || '—'}</td>
                      <td className="stk-col-hide-md">{row.category_name || '—'}</td>
                      <td className="stk-col-hide-md">{row.brand || '—'}</td>
                      <td>{row.size}</td>
                      <td>{row.color}</td>
                      <td className="mono">{row.stock_code}</td>
                      <td className="mono stk-col-hide-lg">{row.barcode}</td>
                      <td className="stk-col-hide-md stk-col-mrp">₹{Number(row.mrp || 0).toFixed(0)}</td>
                      <td>₹{Number(row.sale_price || row.variant_price || row.mrp || 0).toFixed(0)}</td>
                      <td><strong>{physicalOf(row)}</strong></td>
                      <td>{Number(row.reserved_qty || 0)}</td>
                      <td><strong className={row.stock_status !== 'in_stock' ? 'is-low' : ''}>{row.available_qty}</strong></td>
                      <td className="stk-col-hide-lg">{row.min_stock}</td>
                      <td className={row.needs_reorder ? 'is-low' : ''}>{row.reorder_level ?? row.min_stock}</td>
                      <td className="stk-col-warehouse">{row.warehouse_name}</td>
                      <td>{row.branch_name || '—'}</td>
                      <td className="stk-col-hide-lg">{Number(row.incoming_qty || 0)}</td>
                      <td className="stk-col-hide-lg">{Number(row.unit_cost || 0) ? `₹${Number(row.stock_value || 0).toFixed(0)}` : '—'}</td>
                      <td><span className={`stk-badge status-${row.stock_status}`}>{STATUS_LABEL[row.stock_status] || row.stock_status}</span></td>
                      {ecommerce && <td>{renderWebsiteToggle(row)}</td>}
                      <td>
                        <div className="stk-actions">
                          {canEdit && (
                            <>
                              <button type="button" title="Stock In — purchase / receive" onClick={() => openMove(row, 'in')}><ArrowDownToLine size={14} /></button>
                              <button type="button" title="Stock Out — manual reduction" onClick={() => openMove(row, 'out')}><ArrowUpFromLine size={14} /></button>
                              <button type="button" title="Adjust — correct quantity" onClick={() => openMove(row, 'adjust')}><SlidersHorizontal size={14} /></button>
                              <button type="button" title="Transfer — move warehouse" onClick={() => openMove(row, 'transfer')}><ArrowLeftRight size={14} /></button>
                              <button type="button" title="Physical count" onClick={() => openMove(row, 'count')}><ClipboardCheck size={14} /></button>
                              <button type="button" title="Stock levels" onClick={() => openMove(row, 'levels')}><SlidersVertical size={14} /></button>
                            </>
                          )}
                          <button type="button" title="History" onClick={() => openMove(row, 'history')}><History size={14} /></button>
                          {ecommerce && renderWebsiteActions(row)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={`stk-grid ${view === 'grid' ? 'is-shown' : 'is-hidden'}`}>
              {pageRows.map((row) => renderCard(row))}
            </div>
            <TablePagination
              page={stockPage}
              pageSize={stockPageSize}
              total={stockTotal}
              onPageChange={setStockPage}
              onPageSizeChange={setStockPageSize}
            />
          </div>
        )}
      </div>

      {filtersOpen && createPortal(
        <div className={`stk-overlay ${filtersVisible ? 'is-open' : ''}`}>
          <div className="stk-backdrop" onClick={closeFilters} />
          <aside className={`stk-offcanvas stk-filter-offcanvas ${filtersVisible ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label="Stock filters">
            <button type="button" className="stk-close" onClick={closeFilters} aria-label="Close filters"><X size={18} /></button>
            <div className="stk-oc-head">
              <h2>Filters</h2>
              <p>Choose any filters and submit to refresh stock list</p>
            </div>
            <div className="stk-form">
              <div>
                <label>Category</label>
                <select
                  className="stk-input"
                  value={draftFilters.category_id}
                  onChange={(e) => setDraftFilters((f) => ({ ...f, category_id: e.target.value }))}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label>Brand</label>
                <select
                  className="stk-input"
                  value={draftFilters.brand}
                  onChange={(e) => setDraftFilters((f) => ({ ...f, brand: e.target.value }))}
                >
                  <option value="">All brands</option>
                  {lookups.brands.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label>Size</label>
                <select
                  className="stk-input"
                  value={draftFilters.size}
                  onChange={(e) => setDraftFilters((f) => ({ ...f, size: e.target.value }))}
                >
                  <option value="">All sizes</option>
                  {lookups.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label>Colour</label>
                <select
                  className="stk-input"
                  value={draftFilters.color}
                  onChange={(e) => setDraftFilters((f) => ({ ...f, color: e.target.value }))}
                >
                  <option value="">All colours</option>
                  {lookups.colors.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label>Warehouse</label>
                <select
                  className="stk-input"
                  value={draftFilters.warehouse_id}
                  onChange={(e) => setDraftFilters((f) => ({ ...f, warehouse_id: e.target.value }))}
                >
                  <option value="">All warehouses</option>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label>Stock Status</label>
                <select
                  className="stk-input"
                  value={draftFilters.status}
                  onChange={(e) => setDraftFilters((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="">All statuses</option>
                  {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div className="stk-oc-actions">
                <button type="button" className="stk-btn ghost" onClick={clearFilters}>Clear</button>
                <button type="button" className="stk-btn primary" disabled={loading} onClick={applyFilters}>
                  {loading ? 'Loading...' : 'Submit Filters'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {addOpen && createPortal(
        <div className={`stk-overlay ${addVisible ? 'is-open' : ''}`}>
          <div className="stk-backdrop" onClick={closeAdd} />
          <aside className={`stk-offcanvas stk-add-offcanvas ${addVisible ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label="Add website stock">
            <button type="button" className="stk-close" onClick={closeAdd} aria-label="Close"><X size={18} /></button>
            <div className="stk-oc-head">
              <h2>Add available stock</h2>
              <p>Pick shop stock, set description and fixed rate, then turn Website On to show on the ecommerce page.</p>
            </div>
            <label className="stk-search stk-add-search">
              <Search size={16} />
              <input
                value={addQ}
                onChange={(e) => setAddQ(e.target.value)}
                placeholder="Search available stock"
              />
            </label>
            <div className="stk-pick-list">
              {visibleAvailable.length === 0 ? (
                <p className="stk-empty">All available shop stock is already on the website.</p>
              ) : visibleAvailable.map((row) => {
                const id = productIdOf(row);
                const checked = picked.includes(id);
                return (
                  <label key={id} className={`stk-pick-row ${checked ? 'is-on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setPicked((current) => checked ? current.filter((item) => item !== id) : [...current, id])}
                    />
                    <span className="stk-thumb">{row.image ? <img src={row.image} alt="" /> : <Package size={14} />}</span>
                    <span>
                      <strong>{row.product_name}</strong>
                      <small>{row.category_name || 'Stock'} · {row.variant_count} SKU · {row.available_qty} available</small>
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="stk-form stk-add-meta">
              <div>
                <label>Description</label>
                <textarea
                  className="stk-input"
                  rows={3}
                  value={addMeta.description}
                  onChange={(e) => setAddMeta((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Product description for ecommerce"
                />
              </div>
              <div>
                <label>Fixed rate (selling price)</label>
                <input
                  className="stk-input"
                  type="number"
                  min={0}
                  value={addMeta.sale_price}
                  onChange={(e) => setAddMeta((f) => ({ ...f, sale_price: e.target.value }))}
                  placeholder="₹"
                />
              </div>
              <div className="stk-publish-row">
                <span>Website</span>
                <button
                  type="button"
                  className={`stk-switch ${addMeta.publish_online ? 'is-on' : ''}`}
                  role="switch"
                  aria-checked={addMeta.publish_online}
                  onClick={() => setAddMeta((f) => ({ ...f, publish_online: !f.publish_online }))}
                >
                  <span className="stk-switch-knob" />
                  <span className="stk-switch-label">{addMeta.publish_online ? 'On' : 'Off'}</span>
                </button>
                <small>{addMeta.publish_online ? 'Show on ecommerce page' : 'Do not show on ecommerce page'}</small>
              </div>
            </div>
            <div className="stk-oc-actions">
              <button type="button" className="stk-btn ghost" onClick={closeAdd}>Cancel</button>
              <button type="button" className="stk-btn primary" disabled={addBusy || !picked.length || !addMeta.publish_online} onClick={addToWebsite}>
                {addBusy ? 'Adding...' : `Add to website${picked.length ? ` (${picked.length})` : ''}`}
              </button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewRow && createPortal(
        <div className="stk-overlay is-open">
          <div className="stk-backdrop" onClick={() => setViewRow(null)} />
          <aside className="stk-offcanvas is-open" role="dialog" aria-modal="true" aria-label="Website stock details">
            <button type="button" className="stk-close" onClick={() => setViewRow(null)} aria-label="Close"><X size={18} /></button>
            <div className="stk-oc-head">
              <h2>{viewRow.product_name}</h2>
              <p><Globe size={13} /> {Number(viewRow.publish_online) === 1 ? 'Shown on ecommerce page' : 'Hidden from ecommerce page'}</p>
            </div>
            <div className="stk-form">
              <div className="stk-meta-grid">
                <div><label>Code</label><p>{viewRow.product_code || '—'}</p></div>
                <div><label>SKU</label><p className="mono">{viewRow.stock_code || '—'}</p></div>
                <div><label>Category</label><p>{viewRow.category_name || '—'}</p></div>
                <div><label>Physical</label><p>{physicalOf(viewRow)}</p></div>
                <div><label>Reserved</label><p>{Number(viewRow.reserved_qty || 0)}</p></div>
                <div><label>Available</label><p>{viewRow.available_qty}</p></div>
                <div><label>MRP</label><p>₹{Number(viewRow.mrp || 0).toFixed(0)}</p></div>
                <div><label>Fixed rate</label><p>₹{Number(viewRow.sale_price || viewRow.variant_price || viewRow.mrp || 0).toFixed(0)}</p></div>
                <div><label>Size / Colour</label><p>{viewRow.size} / {viewRow.color}</p></div>
                <div><label>Featured</label><p>{Number(viewRow.is_featured) === 1 ? 'Yes' : 'No'}</p></div>
              </div>
              <div>
                <label>Description</label>
                <p className="stk-desc">{viewRow.description || '—'}</p>
              </div>
            <div className="stk-oc-actions">
              <button type="button" className="stk-btn ghost" onClick={() => setViewRow(null)}>Close</button>
              {canEdit && (
                <button type="button" className="stk-btn primary" onClick={() => { setViewRow(null); openEdit(viewRow); }}>Edit</button>
              )}
            </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {editRow && createPortal(
        <div className="stk-overlay is-open">
          <div className="stk-backdrop" onClick={() => setEditRow(null)} />
          <aside className="stk-offcanvas is-open" role="dialog" aria-modal="true" aria-label="Edit website stock">
            <button type="button" className="stk-close" onClick={() => setEditRow(null)} aria-label="Close"><X size={18} /></button>
            <div className="stk-oc-head">
              <h2>Edit website stock</h2>
              <p>{editRow.product_name}. Description, fixed rate and Website On/Off for ecommerce.</p>
            </div>
            <div className="stk-form">
              <div>
                <label>Description</label>
                <textarea
                  className="stk-input"
                  rows={4}
                  value={editForm.description}
                  onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Product description for ecommerce"
                />
              </div>
              <div>
                <label>Fixed rate (selling price)</label>
                <input
                  className="stk-input"
                  type="number"
                  min={0}
                  value={editForm.sale_price}
                  onChange={(e) => setEditForm((f) => ({ ...f, sale_price: e.target.value }))}
                />
              </div>
              <div className="stk-publish-row">
                <span>Website</span>
                <button
                  type="button"
                  className={`stk-switch ${editForm.publish_online ? 'is-on' : ''}`}
                  role="switch"
                  aria-checked={editForm.publish_online}
                  onClick={() => setEditForm((f) => ({ ...f, publish_online: !f.publish_online }))}
                >
                  <span className="stk-switch-knob" />
                  <span className="stk-switch-label">{editForm.publish_online ? 'On' : 'Off'}</span>
                </button>
                <small>{editForm.publish_online ? 'Show on ecommerce page' : 'Hide from ecommerce page'}</small>
              </div>
              <label className="stk-check">
                <input
                  type="checkbox"
                  checked={editForm.is_featured}
                  onChange={(e) => setEditForm((f) => ({ ...f, is_featured: e.target.checked }))}
                />
                Featured on website
              </label>
              <div className="stk-oc-actions">
                <button type="button" className="stk-btn ghost" onClick={() => setEditRow(null)}>Cancel</button>
                <button type="button" className="stk-btn primary" disabled={addBusy} onClick={saveEdit}>
                  {addBusy ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {panelOpen && selected && createPortal(
        <div className={`stk-overlay ${panelVisible ? 'is-open' : ''}`}>
          <div className="stk-backdrop" onClick={closePanel} />
          <aside className={`stk-offcanvas ${panelVisible ? 'is-open' : ''}`}>
            <button type="button" className="stk-close" onClick={closePanel}><X size={18} /></button>
            <div className="stk-oc-head">
              <h2>
                {mode === 'in' && 'Stock In'}
                {mode === 'out' && 'Stock Out'}
                {mode === 'adjust' && 'Stock Adjustment'}
                {mode === 'transfer' && 'Stock Transfer'}
                {mode === 'history' && 'Stock History'}
                {mode === 'count' && 'Physical Stock Verification'}
                {mode === 'levels' && 'Stock Levels'}
              </h2>
              <p>{selected.product_name} · {selected.color} / {selected.size} · {selected.stock_code}</p>
            </div>

            {mode === 'history' ? (
              <div className="stk-history">
                {history.length === 0 ? <p className="stk-empty">No movements yet.</p> : history.map((h) => (
                  <div key={h.id} className="stk-history-row">
                    <div>
                      <strong className="capitalize">{h.movement_type}</strong>
                      <p>
                        {h.qty > 0 ? '+' : ''}{h.qty} ({h.qty_before} → {h.qty_after})
                        {h.reference_no ? ` · ${h.reference_no}` : ''}
                        {h.from_location || h.to_location ? ` · ${h.from_location || '—'} → ${h.to_location || '—'}` : ''}
                        {h.warehouse_name ? ` · ${h.warehouse_name}` : ''}
                        {h.note ? ` · ${h.note}` : ''}
                        {h.created_by_name ? ` · ${h.created_by_name}` : ''}
                      </p>
                    </div>
                    <span>{new Date(h.movement_date || h.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="stk-form">
                <div className="stk-meta-grid">
                  <div><label>Physical</label><p>{physicalOf(selected)}</p></div>
                  <div><label>Reserved</label><p>{Number(selected.reserved_qty || 0)}</p></div>
                  <div><label>Damaged</label><p>{Number(selected.damaged_qty || 0)}</p></div>
                  <div><label>Available</label><p>{selected.available_qty}</p></div>
                  <div><label>Incoming</label><p>{Number(selected.incoming_qty || 0)}</p></div>
                  <div><label>Warehouse</label><p>{selected.warehouse_name}</p></div>
                  <div><label>Branch</label><p>{selected.branch_name || '—'}</p></div>
                  <div><label>SKU</label><p className="mono">{selected.stock_code}</p></div>
                </div>
                <p className="stk-formula">Available = Physical − Reserved · Damaged is tracked separately (not sellable)</p>

                {mode === 'levels' && (
                  <>
                    <div>
                      <label>Minimum Stock</label>
                      <input className="stk-input" type="number" min={0} value={form.min_stock} onChange={(e) => setForm((f) => ({ ...f, min_stock: e.target.value }))} />
                    </div>
                    <div>
                      <label>Reorder Level</label>
                      <input className="stk-input" type="number" min={0} value={form.reorder_level} onChange={(e) => setForm((f) => ({ ...f, reorder_level: e.target.value }))} />
                    </div>
                    <div>
                      <label>Maximum Stock</label>
                      <input className="stk-input" type="number" min={0} value={form.max_stock} onChange={(e) => setForm((f) => ({ ...f, max_stock: e.target.value }))} />
                    </div>
                  </>
                )}

                {mode === 'count' && (
                  <div>
                    <label>Counted Physical Quantity</label>
                    <input className="stk-input" type="number" min={0} value={form.counted_qty} onChange={(e) => setForm((f) => ({ ...f, counted_qty: e.target.value }))} />
                  </div>
                )}

                {(mode === 'in' || mode === 'out' || mode === 'transfer') && (
                  <div>
                    <label>Quantity</label>
                    <input className="stk-input" type="number" min={1} value={form.qty} onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))} />
                  </div>
                )}

                {mode === 'adjust' && (
                  <>
                    <div>
                      <label>Adjustment Type</label>
                      <select className="stk-input" value={form.adjustment_type} onChange={(e) => setForm((f) => ({ ...f, adjustment_type: e.target.value }))}>
                        <option value="increase">Increase</option>
                        <option value="decrease">Decrease</option>
                      </select>
                    </div>
                    <div>
                      <label>Adjustment Quantity</label>
                      <input className="stk-input" type="number" min={1} value={form.qty} onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))} />
                    </div>
                    <div>
                      <label>Or set available quantity</label>
                      <input className="stk-input" type="number" min={0} value={form.set_qty} onChange={(e) => setForm((f) => ({ ...f, set_qty: e.target.value }))} placeholder={`Current ${selected.available_qty}`} />
                    </div>
                  </>
                )}

                {mode === 'in' && (
                  <>
                    <div>
                      <label>Inward Type</label>
                      <select className="stk-input" value={form.inward_type} onChange={(e) => setForm((f) => ({ ...f, inward_type: e.target.value }))}>
                        <option value="opening">Opening Stock</option>
                        <option value="purchase">Purchase Receipt</option>
                        <option value="return">Return to Sellable Stock</option>
                      </select>
                    </div>
                    <div>
                      <label>Supplier</label>
                      <select className="stk-input" value={form.supplier_id} onChange={(e) => setForm((f) => ({ ...f, supplier_id: e.target.value }))}>
                        <option value="">Optional</option>
                        {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label>Purchase / GRN Reference *</label>
                      <input className="stk-input" value={form.reference_no} onChange={(e) => setForm((f) => ({ ...f, reference_no: e.target.value }))} />
                    </div>
                    <div>
                      <label>Purchase Price</label>
                      <input className="stk-input" type="number" value={form.purchase_price} onChange={(e) => setForm((f) => ({ ...f, purchase_price: e.target.value }))} />
                    </div>
                  </>
                )}

                {mode === 'out' && (
                  <>
                    <div>
                      <label>Outward Type</label>
                      <select className="stk-input" value={form.outward_type} onChange={(e) => setForm((f) => ({ ...f, outward_type: e.target.value }))}>
                        <option value="sale">Sales Deduction</option>
                        <option value="damage">Damage / Defective</option>
                        <option value="consumption">Internal Consumption</option>
                        <option value="supplier_return">Supplier Return</option>
                      </select>
                    </div>
                    <div>
                      <label>Reference Number *</label>
                      <input className="stk-input" value={form.reference_no} onChange={(e) => setForm((f) => ({ ...f, reference_no: e.target.value }))} />
                    </div>
                  </>
                )}

                {(mode === 'transfer' || mode === 'count') && (
                  <div>
                    <label>Reference Number *</label>
                    <input className="stk-input" value={form.reference_no} onChange={(e) => setForm((f) => ({ ...f, reference_no: e.target.value }))} />
                  </div>
                )}

                {(mode === 'in' || mode === 'out' || mode === 'adjust' || mode === 'transfer') && (
                  <div>
                    <label>Warehouse</label>
                    <select className="stk-input" value={form.warehouse_id} onChange={(e) => setForm((f) => ({ ...f, warehouse_id: e.target.value }))}>
                      {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                    </select>
                  </div>
                )}

                {mode === 'transfer' && (
                  <div>
                    <label>To Warehouse</label>
                    <select className="stk-input" value={form.to_warehouse_id} onChange={(e) => setForm((f) => ({ ...f, to_warehouse_id: e.target.value }))}>
                      <option value="">Select destination</option>
                      {warehouses.filter((w) => String(w.id) !== String(form.warehouse_id)).map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label>Date</label>
                  <input className="stk-input" type="date" value={form.movement_date} onChange={(e) => setForm((f) => ({ ...f, movement_date: e.target.value }))} />
                </div>

                {(mode === 'out' || mode === 'adjust' || mode === 'count') && (
                  <div>
                    <label>Reason *</label>
                    <input className="stk-input" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Required" />
                  </div>
                )}

                <div>
                  <label>Remarks</label>
                  <textarea className="stk-input" rows={3} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
                </div>

                <div className="stk-oc-actions">
                  <button type="button" className="stk-btn ghost" onClick={closePanel}>Cancel</button>
                  <button type="button" className="stk-btn primary" disabled={busy} onClick={submitMove}>
                    {busy ? 'Saving...' : mode === 'levels' ? 'Save Levels' : mode === 'count' ? 'Verify Count' : 'Apply Movement'}
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
