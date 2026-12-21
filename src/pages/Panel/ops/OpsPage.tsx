/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Ops Page component
 * Edit Date: 2026-12-17
*/
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { ClipboardList, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import StatusFilter from '../../../components/panel/StatusFilter';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { OPS_PAGES, type OpsPageConfig } from './opsConfig';
import PurchaseOrderDrawer from './PurchaseOrderDrawer';
import GoodsReceiptDrawer from './GoodsReceiptDrawer';
import { poStatusKey, poStatusLabel } from './purchaseOrder';
import { grnStatusLabel } from './goodsReceipt';
import PurchaseInvoiceDrawer from './PurchaseInvoiceDrawer';
import { invoiceStatusLabel } from './purchaseInvoice';
import PurchaseReturnDrawer from './PurchaseReturnDrawer';
import { returnStatusLabel, returnTypeLabel, settlementLabel } from './purchaseReturn';
import SupplierPaymentDrawer from './SupplierPaymentDrawer';
import { paymentStatusLabel } from './supplierPayment';
import { HISTORY_TYPES, documentPrintHtml, historyDate, historyStatusLabel, historySummary, historyTypeLabel } from './purchaseHistory';
import StockTransferDrawer from './StockTransferDrawer';
import { transferStatusKey, transferStatusLabel } from './stockTransfer';
import StockAdjustmentDrawer from './StockAdjustmentDrawer';
import { adjustmentStatusKey, adjustmentStatusLabel, adjustmentSummary, adjustmentTypeLabel } from './stockAdjustment';
import StockTakingDrawer from './StockTakingDrawer';
import { countTypeLabel, takingStatusKey, takingStatusLabel } from './stockTaking';
import LowStockReorderDrawer from './LowStockReorderDrawer';
import DamagedStockDrawer from './DamagedStockDrawer';
import { damagedStatusKey, damagedStatusLabel } from './damagedStock';
import StockMovementDetail from './StockMovementDetail';
import BarcodePreview from './BarcodePreview';
import { barcodeSvgMarkup } from '../../../utils/barcode';
import { MOVEMENT_TYPES, movementDateTime, movementSummary, movementTone, movementTypeKey, movementTypeLabel, signedQty } from './stockMovement';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import './ops.scss';

type Line = {
  productID: number;
  productVariantID: number;
  warehouseID: number;
  toWarehouseID?: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  warehouse_name: string;
  qty: number;
  rate?: number;
  counted_qty?: number;
  adjustment_type?: 'increase' | 'decrease';
  direction?: 'in' | 'out';
};

const HOLD_KEY = 'pos_held_bills';

function money(value: unknown) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

function heldRows() {
  try {
    const rows = JSON.parse(localStorage.getItem(HOLD_KEY) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export default function OpsPage({ pageKey }: { pageKey: string }) {
  
  const config = OPS_PAGES[pageKey] as OpsPageConfig;
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, config.right, 'create');
  const canEdit = hasRight(rights, user, config.right, 'edit');
  const canDelete = hasRight(rights, user, config.right, 'delete');

  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [liveRows, setLiveRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<{ key: string; label: string }[]>([]);
  const [summary, setSummary] = useState<Record<string, string | number>>({});
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [party, setParty] = useState('');
  const [status, setStatus] = useState(config.statuses?.[0] || 'draft');
  const [amount, setAmount] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [skuQuery, setSkuQuery] = useState('');
  const [skuOptions, setSkuOptions] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [cancelRow, setCancelRow] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [reverseRow, setReverseRow] = useState<any>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [viewOnly, setViewOnly] = useState(false);
  const [historyDoc, setHistoryDoc] = useState<any>(null);
  const [auditDoc, setAuditDoc] = useState<any>(null);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [amountMin, setAmountMin] = useState('');
  const [amountMax, setAmountMax] = useState('');
  const [selectedLowStock, setSelectedLowStock] = useState<string[]>([]);
  const [reorderRows, setReorderRows] = useState<any[] | null>(null);
  const [movementDetail, setMovementDetail] = useState<any>(null);
  const [productFilter, setProductFilter] = useState('');
  const [skuFilter, setSkuFilter] = useState('');
  const [referenceFilter, setReferenceFilter] = useState('');
  const [performedFilter, setPerformedFilter] = useState('');
  const [selectedBarcodes, setSelectedBarcodes] = useState<string[]>([]);
  const [barcodePreview, setBarcodePreview] = useState<any>(null);
  const [barcodeScan, setBarcodeScan] = useState('');
  const [barcodeSymbology, setBarcodeSymbology] = useState('code128');
  const [labelSize, setLabelSize] = useState('50x25');
  const [labelCopies, setLabelCopies] = useState('1');
  const [showLabelPrice, setShowLabelPrice] = useState(true);
  const [printHistory, setPrintHistory] = useState<any[] | null>(null);

  const sourceRows = config?.key === 'damaged_stock' ? items : config?.mode === 'live' ? liveRows : items;
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return sourceRows.filter((row) => {
      const rowStatus = config.key === 'purchase_orders'
        ? poStatusKey(row.status)
        : config.key === 'stock_transfer'
          ? transferStatusKey(row.status)
          : config.key === 'stock_adjustment'
            ? adjustmentStatusKey(row.status)
            : config.key === 'stock_taking'
              ? takingStatusKey(row.status)
              : config.key === 'damaged_stock'
                ? damagedStatusKey(row.status, row.stock_applied)
                : String(row.status || row.payment_status || '').toLowerCase();
      if (statusFilter && rowStatus !== statusFilter.toLowerCase()) return false;
      if (config.key === 'stock_movement') {
        if (typeFilter && movementTypeKey(row) !== typeFilter) return false;
        if (productFilter && String(row.product_name || '') !== productFilter) return false;
        if (skuFilter) {
          const skuNeedle = skuFilter.trim().toLowerCase();
          if (!`${row.sku || ''} ${row.barcode || ''}`.toLowerCase().includes(skuNeedle)) return false;
        }
        if (warehouseFilter && String(row.from_warehouse || '') !== warehouseFilter && String(row.to_warehouse || '') !== warehouseFilter && String(row.warehouse || '') !== warehouseFilter) return false;
        if (referenceFilter && !String(row.reference || '').toLowerCase().includes(referenceFilter.trim().toLowerCase())) return false;
        if (performedFilter && String(row.performed_by || '') !== performedFilter) return false;
        const rowDate = String(row.when || '').slice(0, 10);
        const localDate = row.when ? new Date(row.when) : null;
        const dateKey = localDate && !Number.isNaN(localDate.getTime())
          ? `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`
          : rowDate;
        if (dateFrom && dateKey && dateKey < dateFrom) return false;
        if (dateTo && dateKey && dateKey > dateTo) return false;
        if (!needle) return true;
        return `${row.product_name || ''} ${row.sku || ''} ${row.barcode || ''} ${row.reference || ''} ${row.performed_by || ''} ${row.from_warehouse || ''} ${row.to_warehouse || ''} ${movementTypeLabel(row)}`.toLowerCase().includes(needle);
      }
      if (config.key === 'purchase_history') {
        if (typeFilter && row.page_key !== typeFilter) return false;
        if (supplierFilter && String(row.party_name || '') !== supplierFilter) return false;
        if (branchFilter && String(row.branch_id || '') !== branchFilter) return false;
        if (warehouseFilter && String(row.warehouse_id || '') !== warehouseFilter) return false;
        const rowDate = String(row.document_date || row.created_at || '').slice(0, 10);
        if (dateFrom && rowDate && rowDate < dateFrom) return false;
        if (dateTo && rowDate && rowDate > dateTo) return false;
        const amount = Number(row.amount || 0);
        if (amountMin !== '' && amount < Number(amountMin)) return false;
        if (amountMax !== '' && amount > Number(amountMax)) return false;
        if (!needle) return true;
        return `${row.doc_no || ''} ${row.party_name || ''} ${row.sku_text || ''}`.toLowerCase().includes(needle);
      }
      if (!needle) return true;
      return JSON.stringify(row).toLowerCase().includes(needle);
    });
  }, [q, sourceRows, statusFilter, config.key, typeFilter, supplierFilter, branchFilter, warehouseFilter, dateFrom, dateTo, amountMin, amountMax, productFilter, skuFilter, referenceFilter, performedFilter]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(filtered, 15);
  const movementCards = useMemo(() => movementSummary(liveRows), [liveRows]);
  const movementProducts = useMemo(() => [...new Set(liveRows.map((row) => row.product_name).filter(Boolean))], [liveRows]);
  const movementWarehouses = useMemo(() => [...new Set(liveRows.flatMap((row) => [row.from_warehouse, row.to_warehouse, row.warehouse]).filter(Boolean))], [liveRows]);
  const movementPeople = useMemo(() => [...new Set(liveRows.map((row) => row.performed_by).filter(Boolean))], [liveRows]);
  const historyCards = useMemo(() => historySummary(filtered), [filtered]);
  const adjustmentCards = useMemo(() => adjustmentSummary(filtered), [filtered]);
  const historySuppliers = useMemo(() => [...new Set(liveRows.map((row) => row.party_name).filter(Boolean))], [liveRows]);
  const historyBranches = useMemo(() => {
    const seen = new Map<string, string>();
    liveRows.forEach((row) => {
      if (row.branch_id) seen.set(String(row.branch_id), row.branch_name || `Branch ${row.branch_id}`);
    });
    return [...seen.entries()];
  }, [liveRows]);
  const historyWarehouses = useMemo(() => {
    const seen = new Map<string, string>();
    liveRows.forEach((row) => {
      if (row.warehouse_id) seen.set(String(row.warehouse_id), row.warehouse_name || `Warehouse ${row.warehouse_id}`);
    });
    return [...seen.entries()];
  }, [liveRows]);
  const historyStatuses = useMemo(() => [...new Set(liveRows.map((row) => String(row.status || '')).filter(Boolean))], [liveRows]);

  const load = async () => {
    setLoading(true);
    if (config.mode !== 'live') setSummary({});
    try {
      if (config.heldBills) {
        const holds = heldRows().map((row: any) => ({
          id: row.id,
          saved_at: row.savedAt,
          customer: row.walkIn ? 'Walk-in' : row.customer?.name || 'Customer',
          items: Array.isArray(row.cart) ? row.cart.length : 0,
          notes: row.notes || '',
        }));
        setLiveRows(holds);
        setColumns([
          { key: 'saved_at', label: 'Saved' },
          { key: 'customer', label: 'Customer' },
          { key: 'items', label: 'Items' },
          { key: 'notes', label: 'Notes' },
        ]);
        setSummary({ held: holds.length });
      } else if (config.mode === 'live') {
        const { data } = await apiClient.get(`/panel/ops/${config.key}/live`);
        setLiveRows(data.rows || []);
        setColumns(data.columns || []);
        setSummary(data.summary || {});
        if (config.key === 'damaged_stock') {
          setColumns([
            { key: 'product_name', label: 'Product' },
            { key: 'sku', label: 'SKU' },
            { key: 'variant', label: 'Size / Colour' },
            { key: 'warehouse_name', label: 'Warehouse' },
            { key: 'qty', label: 'Damaged Qty' },
            { key: 'damage_reason', label: 'Reason' },
            { key: 'damage_date', label: 'Date' },
            { key: 'status', label: 'Status' },
          ]);
        }
      }

      if (config.mode !== 'live' || config.key === 'damaged_stock' || config.key === 'day_closing' || config.key === 'reorder') {
        const { data } = await apiClient.get(`/panel/ops/${config.key}`);
        setItems(data.items || []);
        if (config.mode === 'settings' && data.items?.[0]) {
          const item = data.items[0];
          setTitle(item.title || config.title);
          setFields(item.payload || {});
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load this page');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ('');
    setStatusFilter('');
    setTypeFilter('');
    setSupplierFilter('');
    setBranchFilter('');
    setWarehouseFilter('');
    setDateFrom('');
    setDateTo('');
    setAmountMin('');
    setAmountMax('');
    setHistoryDoc(null);
    setAuditDoc(null);
    setOpen(false);
    setSelectedLowStock([]);
    setReorderRows(null);
    setMovementDetail(null);
    setProductFilter('');
    setSkuFilter('');
    setReferenceFilter('');
    setPerformedFilter('');
    setSelectedBarcodes([]);
    setBarcodePreview(null);
    setBarcodeScan('');
    setPrintHistory(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  const openHistoryDocument = (row: any) => {
    setHistoryDoc(row);
    setEditing(row);
    setViewOnly(true);
    setOpen(true);
  };

  const closeHistoryDocument = () => {
    setHistoryDoc(null);
    setOpen(false);
    setEditing(null);
    setViewOnly(false);
  };

  const printHistoryDocument = (row: any, asPdf: boolean) => {
    const popup = window.open('', '_blank', 'width=760,height=860');
    if (!popup) return;
    popup.document.write(documentPrintHtml(row));
    popup.document.close();
    popup.document.title = asPdf ? `${row.doc_no || 'purchase-document'}.pdf` : String(row.doc_no || 'Purchase document');
    popup.focus();
    popup.print();
  };

  const openHistoryAudit = async (row: any) => {
    setAuditDoc(row);
    try {
      const { data } = await apiClient.get(`/panel/ops/purchase-history/${row.id}/audit`);
      setAuditEvents(data.events || []);
    } catch (err: any) {
      setAuditEvents([]);
      toast.error(err?.response?.data?.message || 'Could not load audit history');
    }
  };

  const openForm = (row?: any, readOnly = false) => {
    setViewOnly(readOnly);
    setEditing(row || null);
    setTitle(row?.title || '');
    setParty(row?.party_name || '');
    setStatus(row?.status || config.statuses?.[0] || 'draft');
    setAmount(row?.amount != null ? String(row.amount) : '');
    setFields(row?.payload || {});
    setLines(Array.isArray(row?.payload?.lines) ? row.payload.lines : []);
    setSkuQuery('');
    setSkuOptions([]);
    setOpen(true);
    if (config.mode === 'stock' || config.key === 'damaged_stock') {
      apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || [])).catch(() => setWarehouses([]));
    }
    if (config.key === 'purchase_grn') {
      apiClient.get('/panel/ops/purchase_orders').then(({ data }) => {
        const rows = (data.items || []).filter((row: any) => ['approved', 'partially_received'].includes(poStatusKey(row.status)));
        setPurchaseOrders(rows);
      }).catch(() => setPurchaseOrders([]));
    }
  };

  const choosePurchaseOrder = (id: string) => {
    const po = purchaseOrders.find((row) => String(row.id) === id);
    setFields((prev) => ({ ...prev, purchase_order_id: id, po_no: po?.doc_no || '' }));
    if (!po) {
      setLines([]);
      return;
    }
    setParty(po.party_name || '');
    if (!title.trim()) setTitle(`GRN ${po.doc_no}`);
    const nextLines = (Array.isArray(po.payload?.lines) ? po.payload.lines : [])
      .map((line: any) => {
        const remaining = Math.max(0, Number(line.qty || 0) - Number(line.received_qty || 0));
        return {
          productID: line.productID,
          productVariantID: line.productVariantID,
          warehouseID: line.warehouseID || po.payload?.warehouse_id,
          product_name: line.product_name,
          sku: line.sku,
          size: line.size,
          color: line.color,
          warehouse_name: line.warehouse_name || po.payload?.warehouse_name,
          qty: remaining,
          rate: Number(line.rate || 0),
          remaining_qty: remaining,
        };
      })
      .filter((line: any) => line.qty > 0);
    setLines(nextLines);
  };

  const changeTransferStatus = async (row: any, status: string, reason = '') => {
    try {
      await apiClient.post(`/panel/ops/stock_transfer/${row.id}/status`, {
        status,
        cancel_reason: reason,
        approved_by: user?.name || '',
        dispatched_by: user?.name || '',
      });
      toast.success(status === 'cancelled' ? 'Transfer cancelled' : status === 'in_transit' ? 'Transfer dispatched' : 'Transfer status updated');
      setCancelRow(null);
      setCancelReason('');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update stock transfer');
    }
  };

  const changeAdjustmentStatus = async (row: any, status: string) => {
    try {
      await apiClient.post(`/panel/ops/stock_adjustment/${row.id}/status`, {
        status,
        approved_by: user?.name || '',
        confirmation_date: new Date().toISOString().slice(0, 10),
        adjustment_reason: row.payload?.adjustment_reason || row.payload?.reason || '',
      });
      toast.success(status === 'ledger_updated' ? 'Stock ledger updated' : status === 'approved' ? 'Adjustment approved' : 'Adjustment status updated');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update stock adjustment');
    }
  };

  const changeTakingStatus = async (row: any, status: string) => {
    try {
      await apiClient.post(`/panel/ops/stock_taking/${row.id}/status`, {
        status,
        approved_by: user?.name || '',
        approval_notes: row.payload?.approval_notes || '',
      });
      toast.success(status === 'adjustment_created' ? 'Stock adjustment created' : status === 'approved' ? 'Stock count approved' : 'Stock count updated');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update stock count');
    }
  };

  const changeDamagedStatus = async (row: any, status: string) => {
    try {
      await apiClient.post(`/panel/ops/damaged_stock/${row.id}/status`, { status });
      toast.success(status === 'approved' ? 'Damaged stock approved' : 'Damage report rejected');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update damaged stock');
    }
  };

  const printAdjustment = (row: any) => {
    const popup = window.open('', '_blank', 'width=780,height=860');
    if (!popup) return;
    const lines = Array.isArray(row.payload?.lines) ? row.payload.lines : [];
    popup.document.write(`<html><head><title>${row.doc_no}</title><style>
      body{font-family:sans-serif;padding:24px;color:#091f44}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{border:1px solid #d5deea;padding:6px;text-align:left;font-size:12px}
    </style></head><body>
      <h2>${row.doc_no}</h2>
      <p>${row.title || ''}</p>
      <p>${row.adjustment_date || row.payload?.adjustment_date || ''} · ${row.warehouse_name || row.payload?.warehouse_name || ''} · ${adjustmentTypeLabel(row.adjustment_type || row.payload?.adjustment_type)}</p>
      <p>Reason: ${row.payload?.reason || ''}</p>
      <p>Status: ${adjustmentStatusLabel(row.status)}</p>
      <table><thead><tr><th>Product</th><th>SKU</th><th>System</th><th>Physical</th><th>Difference</th><th>Unit Cost</th><th>Value</th></tr></thead><tbody>
      ${lines.map((line: any) => `<tr><td>${line.product_name || ''}</td><td>${line.sku || ''} ${line.color || ''} / ${line.size || ''}</td><td>${line.system_stock ?? ''}</td><td>${line.physical_count ?? ''}</td><td>${line.difference ?? ''}</td><td>${Number(line.unit_cost || 0).toFixed(2)}</td><td>${Number(line.total_value || 0).toFixed(2)}</td></tr>`).join('')}
      </tbody></table>
      <p>Net adjustment value: ${money(row.amount)}</p>
    </body></html>`);
    popup.document.close();
    popup.print();
  };

  const changePaymentStatus = async (row: any, status: string, reason = '') => {
    try {
      await apiClient.post(`/panel/ops/supplier_payments/${row.id}/status`, { status, cancel_reason: reason });
      toast.success(status === 'cancelled' ? 'Payment cancelled' : status === 'paid' ? 'Payment confirmed' : 'Payment status updated');
      setCancelRow(null);
      setCancelReason('');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update payment');
    }
  };

  const printPayment = (row: any) => {
    const popup = window.open('', '_blank', 'width=720,height=800');
    if (!popup) return;
    const allocations = Array.isArray(row.payload?.allocations) ? row.payload.allocations : [];
    popup.document.write(`<html><head><title>${row.doc_no}</title><style>
      body{font-family:sans-serif;padding:24px;color:#091f44}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{border:1px solid #d5deea;padding:6px;text-align:left;font-size:13px}
    </style></head><body>
      <h1>Supplier Payment ${row.doc_no}</h1>
      <p>${row.title || ''}<br/>Supplier: ${row.party_name || '—'}<br/>Date: ${row.payment_date || row.payload?.payment_date || '—'}<br/>Method: ${row.method || row.payload?.method || '—'}<br/>Account: ${row.payload?.account_name || '—'}<br/>Status: ${paymentStatusLabel(row.status)}<br/>Reference: ${row.payload?.method_ref || row.payload?.reference || '—'}</p>
      <table><thead><tr><th>Invoice</th><th>Invoice Amount</th><th>Outstanding</th><th>Paying Now</th></tr></thead><tbody>
      ${allocations.map((line: any) => `<tr><td>${line.invoice_no || ''}</td><td>${Number(line.invoice_amount || 0).toFixed(2)}</td><td>${Number(line.outstanding || 0).toFixed(2)}</td><td>${Number(line.paying_now || 0).toFixed(2)}</td></tr>`).join('')}
      </tbody></table>
      <p>Total: ₹${Number(row.amount || 0).toFixed(2)}<br/>Allocated: ₹${Number(row.allocated_amount ?? row.payload?.allocated_amount ?? 0).toFixed(2)}<br/>Unallocated: ₹${Number(row.payload?.unallocated_amount || 0).toFixed(2)}</p>
    </body></html>`);
    popup.document.close();
    popup.print();
  };

  const changeReturnStatus = async (row: any, status: string, reason = '') => {
    try {
      await apiClient.post(`/panel/ops/purchase_returns/${row.id}/status`, { status, cancel_reason: reason });
      toast.success(status === 'cancelled' ? 'Return cancelled' : 'Return status updated');
      setCancelRow(null);
      setCancelReason('');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update return');
    }
  };

  const printReturn = (row: any) => {
    const popup = window.open('', '_blank', 'width=720,height=800');
    if (!popup) return;
    const lines = Array.isArray(row.payload?.lines) ? row.payload.lines : [];
    popup.document.write(`<html><head><title>${row.doc_no}</title><style>
      body{font-family:sans-serif;padding:24px;color:#091f44}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{border:1px solid #d5deea;padding:6px;text-align:left;font-size:13px}
    </style></head><body>
      <h1>Purchase Return ${row.doc_no}</h1>
      <p>${row.title || ''}<br/>Supplier: ${row.party_name || '—'}<br/>Date: ${row.return_date || row.payload?.return_date || '—'}<br/>Type: ${returnTypeLabel(row.return_type || row.payload?.return_type)}<br/>Status: ${returnStatusLabel(row.status)}<br/>Settlement: ${settlementLabel(row.settlement_status || row.payload?.settlement_status)}</p>
      <table><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Amount</th></tr></thead><tbody>
      ${lines.map((line: any) => `<tr><td>${line.product_name || ''}</td><td>${line.sku || ''}</td><td>${line.qty || 0}</td><td>${Number(line.line_total || 0).toFixed(2)}</td></tr>`).join('')}
      </tbody></table>
      <p>Total: ₹${Number(row.amount || 0).toFixed(2)}</p>
    </body></html>`);
    popup.document.close();
    popup.print();
  };

  const changePurchaseStatus = async (row: any, status: string, reason = '') => {
    try {
      await apiClient.post(`/panel/ops/purchase_orders/${row.id}/status`, { status, cancel_reason: reason });
      toast.success(status === 'cancelled' ? 'Purchase order cancelled' : 'Status updated');
      setCancelRow(null);
      setCancelReason('');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update status');
    }
  };

  const searchSkus = async (value: string) => {
    setSkuQuery(value);
    if (value.trim().length < 1) {
      setSkuOptions([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: value.trim() }, skipLoading: true } as any);
      setSkuOptions(data.items || []);
    } catch {
      setSkuOptions([]);
    }
  };

  const addLine = (sku: any) => {
    setLines((prev) => [
      ...prev,
      {
        productID: sku.productID,
        productVariantID: sku.productVariantID,
        warehouseID: sku.warehouseID,
        toWarehouseID: warehouses.find((w) => Number(w.id || w.warehouseID) !== Number(sku.warehouseID))?.id,
        product_name: sku.product_name,
        sku: sku.sku,
        size: sku.size,
        color: sku.color,
        warehouse_name: sku.warehouse_name,
        qty: 1,
        rate: Number(sku.sale_price || 0),
        counted_qty: Number(sku.available_qty || 0),
        adjustment_type: 'increase',
        direction: 'in',
      },
    ]);
    setSkuOptions([]);
    setSkuQuery('');
  };

  const save = async () => {
    if (!title.trim() && config.mode !== 'settings') {
      toast.error('Title is required');
      return;
    }
    for (const field of config.fields || []) {
      if (field.required && !String(fields[field.key] || '').trim()) {
        toast.error(`${field.label} is required`);
        return;
      }
    }
    if (config.key === 'purchase_grn' && !fields.purchase_order_id && !fields.po_no) {
      toast.error('Select an approved purchase order');
      return;
    }
    if ((config.mode === 'stock' || config.key === 'damaged_stock') && !lines.length) {
      toast.error('Add at least one size and colour SKU');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...fields, lines };
      const body = {
        title: config.mode === 'settings' ? config.title : title.trim(),
        party_name: party.trim(),
        status,
        amount: amount === '' ? undefined : Number(amount),
        payload,
      };
      if (editing?.id) await apiClient.put(`/panel/ops/${config.key}/${editing.id}`, body);
      else await apiClient.post(`/panel/ops/${config.key}`, body);
      toast.success('Saved');
      setOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const applyStock = async (row: any) => {
    try {
      const { data } = await apiClient.post(`/panel/ops/${config.key}/${row.id}/apply`);
      toast.success(data.message || 'Stock posted');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not post stock');
    }
  };

  const remove = async (row: any) => {
    if (!window.confirm(`Delete ${row.doc_no || row.title}?`)) return;
    try {
      await apiClient.delete(`/panel/ops/${config.key}/${row.id}`);
      toast.success('Deleted');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not delete');
    }
  };

  const exportCsv = async () => {
    const rows = filtered;
    const keys = config.mode === 'live'
      ? columns.map((c) => c.key)
        : config.key === 'purchase_orders'
        ? ['doc_no', 'po_date', 'party_name', 'expected_date', 'item_count', 'qty', 'received_qty', 'grand_total', 'status']
        : config.key === 'purchase_grn'
          ? ['doc_no', 'title', 'party_name', 'status', 'qty', 'amount', 'grn_date', 'po_no', 'warehouse_name', 'accepted_qty', 'rejected_qty']
          : config.key === 'purchase_invoices'
            ? ['doc_no', 'title', 'party_name', 'status', 'qty', 'amount', 'invoice_no', 'invoice_date', 'due_date', 'grn_no', 'balance_amount']
            : config.key === 'purchase_returns'
              ? ['doc_no', 'title', 'return_date', 'party_name', 'status', 'return_type', 'qty', 'amount', 'settlement_status']
              : config.key === 'supplier_payments'
                ? ['doc_no', 'title', 'payment_date', 'party_name', 'method', 'qty', 'amount', 'allocated_amount', 'status']
                : config.key === 'stock_transfer'
                  ? ['doc_no', 'title', 'from_location', 'to_location', 'transfer_date', 'qty', 'amount', 'status']
                  : config.key === 'stock_adjustment'
                    ? ['doc_no', 'adjustment_date', 'product_sku', 'warehouse_name', 'adjustment_type', 'system_qty', 'adjusted_qty', 'final_qty', 'status']
                    : config.key === 'stock_taking'
                      ? ['doc_no', 'count_date', 'branch_name', 'warehouse_name', 'count_type', 'total_skus', 'variance', 'status']
                      : ['doc_no', 'title', 'party_name', 'status', 'qty', 'amount', 'created_at'];
    const header = config.mode === 'live'
      ? columns.map((c) => c.label)
      : config.key === 'purchase_orders'
        ? ['PO Number', 'PO Date', 'Supplier', 'Expected Delivery', 'Total Items', 'Total Qty', 'Received Qty', 'Grand Total', 'Status']
        : config.key === 'purchase_grn'
          ? ['Document', 'Title', 'Supplier', 'Status', 'Qty', 'Amount', 'GRN Date', 'PO Number', 'Warehouse', 'Accepted Qty', 'Rejected Qty']
          : config.key === 'purchase_invoices'
            ? ['Document', 'Title', 'Supplier', 'Status', 'Qty', 'Amount', 'Supplier Invoice', 'Invoice Date', 'Due Date', 'GRN', 'Balance']
            : config.key === 'purchase_returns'
              ? ['Return Number', 'Title', 'Return Date', 'Supplier', 'Status', 'Return Type', 'Quantity', 'Amount', 'Settlement']
              : config.key === 'supplier_payments'
                ? ['Payment Number', 'Title', 'Payment Date', 'Supplier', 'Method', 'Qty', 'Amount', 'Allocated', 'Status']
                : config.key === 'stock_transfer'
                  ? ['Transfer Number', 'Title', 'From Location', 'To Location', 'Transfer Date', 'Total Qty', 'Amount', 'Status']
                  : config.key === 'stock_adjustment'
                    ? ['Adjustment No', 'Date', 'Product / SKU', 'Warehouse', 'Type', 'System Qty', 'Adjusted Qty', 'Final Qty', 'Status']
                    : config.key === 'stock_taking'
                      ? ['Count Number', 'Count Date', 'Branch', 'Warehouse', 'Count Type', 'Total SKUs', 'Variance', 'Status']
                      : ['Document', 'Title', 'Party', 'Status', 'Qty', 'Amount', 'Date'];
    const csv = [header.join(','), ...rows.map((row) => keys.map((key) => {
      const value = config.key === 'stock_movement' && key === 'when'
        ? movementDateTime(row.when)
        : config.key === 'stock_movement' && key === 'type'
          ? movementTypeLabel(row)
          : config.key === 'stock_movement' && key === 'qty'
            ? signedQty(row.qty)
            : row[key];
      return `"${String(value ?? '').replace(/"/g, '""')}"`;
    }).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.key}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    await apiClient.post('/panel/ops/exports', { page_key: config.key, detail: `${rows.length} rows` }).catch(() => null);
  };

  const generateBarcode = async (row: any) => {
    try {
      const { data } = await apiClient.put(`/panel/ops/barcodes/${row.id}`, { symbology: barcodeSymbology });
      const next = { ...row, ...(data.item || {}), barcode: data.barcode, status: 'generated' };
      toast.success(data.existing ? `Existing barcode ${data.barcode}` : `Barcode ${data.barcode}`);
      setBarcodePreview(next);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not generate barcode');
    }
  };

  const generateSelectedBarcodes = async () => {
    const ids = filtered.filter((row) => selectedBarcodes.includes(String(row.id)) && !row.barcode).map((row) => row.id);
    if (!ids.length) return toast.error('Select pending SKUs to generate barcodes');
    try {
      await apiClient.post('/panel/ops/barcodes/generate', { variant_ids: ids, symbology: barcodeSymbology });
      toast.success('Barcodes generated');
      setSelectedBarcodes([]);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not generate barcodes');
    }
  };

  const printBarcodeRows = async (rows: any[], reprint = false) => {
    const ready = rows.filter((row) => row.barcode);
    if (!ready.length) {
      toast.error('Generate barcodes before printing');
      return;
    }
    const copies = Math.max(1, Number(labelCopies) || 1);
    const width = labelSize === '40x30' ? '40mm' : labelSize === '58' ? '58mm' : '50mm';
    const height = labelSize === '40x30' ? '30mm' : labelSize === '58' ? '40mm' : '25mm';
    const labels = ready.flatMap((row) => Array.from({ length: copies }, () => row));
    const popup = window.open('', '_blank', 'width=720,height=800');
    if (!popup) return;
    popup.document.write(`<html><head><title>Barcode labels</title><style>
      @page { margin: 6mm; }
      body{font-family:sans-serif;padding:8px}
      .label{border:1px solid #ddd;border-radius:6px;padding:4px 6px;margin:0 6px 6px 0;display:inline-block;width:${width};min-height:${height};box-sizing:border-box;vertical-align:top}
      strong{display:block;font-size:11px} span,div{color:#334155;font-size:10px}
      svg{width:100%;height:42px}
    </style></head><body>${labels
      .map((row) => `<div class="label"><strong>${row.brand || 'Rajathra'}</strong><div>${row.product_name || ''}</div><span>${row.product_code || ''} · ${row.sku || ''}</span><div>${row.color || ''} · ${row.size || ''}</div><div>MRP ${Number(row.mrp || 0).toFixed(2)}${showLabelPrice ? ` · Price ${Number(row.sale_price || row.mrp || 0).toFixed(2)}` : ''}</div>${barcodeSvgMarkup(String(row.barcode), { format: barcodeSymbology, height: 36, fontSize: 11 })}</div>`)
      .join('')}</body></html>`);
    popup.document.close();
    popup.print();
    await apiClient.post('/panel/ops/barcodes/prints', {
      variant_ids: ready.map((row) => row.id),
      copies,
      label_size: labelSize,
      symbology: barcodeSymbology,
      reprint,
    }).catch(() => null);
    await load();
  };

  const printBarcodes = () => {
    const selected = filtered.filter((row) => selectedBarcodes.includes(String(row.id)));
    printBarcodeRows(selected.length ? selected : filtered);
  };

  const openPrintHistory = async () => {
    try {
      const { data } = await apiClient.get('/panel/ops/barcodes/prints');
      setPrintHistory(data.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load print history');
    }
  };

  const reprintHistory = (item: any) => {
    let ids: number[] = [];
    try { ids = JSON.parse(item.variant_ids || '[]'); } catch { ids = []; }
    const rows = liveRows.filter((row) => ids.includes(Number(row.id)));
    printBarcodeRows(rows, true);
  };

  const applyBarcodeScan = (value: string) => {
    const code = value.trim().toLowerCase();
    if (!code) return;
    const row = liveRows.find((item) => [item.barcode, item.sku, item.product_code].some((part) => String(part || '').toLowerCase() === code));
    if (!row) {
      toast.error('No SKU matched this barcode');
      return;
    }
    setBarcodeScan('');
    if (row.barcode) setBarcodePreview(row);
    else generateBarcode(row);
  };

  if (!config) return <div className="ops-page">Page not found</div>;

  return (
    <div className="ops-page">
      <section className="ops-panel">
        <PageHeader
          title={config.title}
          icon={<ClipboardList size={16} strokeWidth={1.75} />}
          totalCount={sourceRows.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder={
            config.key === 'purchase_history'
              ? 'Document, supplier or SKU'
              : config.key === 'stock_movement'
                ? 'Product, SKU or reference'
                : 'Search'
          }
          filterSlot={
            config.key !== 'purchase_history' && config.key !== 'stock_movement' ? (
              <StatusFilter
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: '', label: 'All status' },
                  ...(config.statuses || []).map((value) => ({
                    value,
                    label:
                      config.key === 'purchase_orders'
                        ? poStatusLabel(value)
                        : config.key === 'purchase_grn'
                          ? grnStatusLabel(value)
                          : config.key === 'purchase_invoices'
                            ? invoiceStatusLabel(value)
                            : config.key === 'purchase_returns'
                              ? returnStatusLabel(value)
                              : config.key === 'supplier_payments'
                                ? paymentStatusLabel(value)
                                : config.key === 'stock_transfer'
                                  ? transferStatusLabel(value)
                                  : config.key === 'stock_adjustment'
                                    ? adjustmentStatusLabel(value)
                                    : config.key === 'stock_taking'
                                      ? takingStatusLabel(value)
                                      : config.key === 'low_stock' || config.key === 'reorder'
                                        ? value === 'out_of_stock'
                                          ? 'Out of Stock'
                                          : 'Low Stock'
                                        : config.key === 'damaged_stock'
                                          ? damagedStatusLabel(value)
                                          : value.replace(/_/g, ' '),
                  })),
                ]}
              />
            ) : null
          }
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
          showPrimaryAction={
            (canCreate && config.mode !== 'live' && config.mode !== 'settings') ||
            ((canCreate || canEdit) && config.key === 'damaged_stock') ||
            (canCreate && (config.key === 'low_stock' || config.key === 'reorder')) ||
            (canCreate && config.key === 'day_closing')
          }
          primaryActionLabel={
            config.key === 'damaged_stock'
              ? 'Mark damaged'
              : config.key === 'low_stock' || config.key === 'reorder'
                ? 'Bulk reorder'
                : config.key === 'day_closing'
                  ? 'Save closing'
                  : config.key === 'stock_transfer'
                    ? 'New Transfer'
                    : 'Add'
          }
          onPrimaryAction={() => {
            if (config.key === 'low_stock' || config.key === 'reorder') {
              const rows = filtered.filter((row) => selectedLowStock.includes(String(row.id)));
              if (!rows.length) return toast.error('Select at least one SKU');
              setReorderRows(rows);
              return;
            }
            openForm();
          }}
          extraActions={
            config.key === 'barcodes' ? (
              <>
                <label className="panel-page-header-search">
                  <input
                    value={barcodeScan}
                    onChange={(e) => setBarcodeScan(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyBarcodeScan(barcodeScan);
                      }
                    }}
                    placeholder="Scan barcode"
                  />
                </label>
                <button type="button" className="panel-page-header-btn" onClick={printBarcodes}>
                  <Printer size={15} /> Print labels
                </button>
                <button type="button" className="panel-page-header-btn" onClick={openPrintHistory}>
                  Print history
                </button>
                {canEdit && (
                  <button type="button" className="panel-page-header-add" onClick={generateSelectedBarcodes}>
                    <Plus size={15} /> Bulk generate
                  </button>
                )}
              </>
            ) : null
          }
        />

        {config.key === 'purchase_history' ? (
          <div className="ops-summary">
            <div className="ops-chip"><span>Total Documents</span><strong>{historyCards.total_documents}</strong></div>
            <div className="ops-chip"><span>Purchase Value</span><strong>{money(historyCards.purchase_value)}</strong></div>
            <div className="ops-chip"><span>Total Received Qty</span><strong>{historyCards.total_received_qty}</strong></div>
            <div className="ops-chip"><span>Supplier Payments</span><strong>{money(historyCards.supplier_payments)}</strong></div>
          </div>
        ) : config.key === 'low_stock' || config.key === 'reorder' ? (
          <div className="ops-summary">
            <div className="ops-chip"><span>Total Low Stock SKUs</span><strong>{filtered.length}</strong></div>
            <div className="ops-chip"><span>Out of Stock</span><strong>{filtered.filter((row) => row.status === 'out_of_stock').length}</strong></div>
            <div className="ops-chip"><span>Low Stock</span><strong>{filtered.filter((row) => row.status === 'low_stock').length}</strong></div>
            <div className="ops-chip"><span>Reorder Units</span><strong>{filtered.reduce((sum, row) => sum + Number(row.suggested_qty ?? row.reorder_qty ?? 0), 0)}</strong></div>
          </div>
        ) : config.key === 'barcodes' ? (
          <div className="ops-summary">
            <div className="ops-chip"><span>Total Barcodes</span><strong>{summary.total_barcodes ?? liveRows.length}</strong></div>
            <div className="ops-chip"><span>Generated</span><strong>{summary.generated ?? liveRows.filter((row) => row.barcode).length}</strong></div>
            <div className="ops-chip"><span>Pending</span><strong>{summary.pending ?? liveRows.filter((row) => !row.barcode).length}</strong></div>
            <div className="ops-chip"><span>Printed Labels</span><strong>{summary.printed_labels ?? 0}</strong></div>
          </div>
        ) : config.key === 'stock_movement' ? (
          <div className="ops-summary">
            <div className="ops-chip"><span>Total Movements</span><strong>{movementCards.total_movements}</strong></div>
            <div className="ops-chip"><span>Stock IN</span><strong>{movementCards.stock_in}</strong></div>
            <div className="ops-chip"><span>Stock OUT</span><strong>{movementCards.stock_out}</strong></div>
            <div className="ops-chip"><span>Adjustments</span><strong>{movementCards.adjustments}</strong></div>
          </div>
        ) : config.key === 'damaged_stock' ? (
          <div className="ops-summary">
            <div className="ops-chip"><span>Total Damaged SKUs</span><strong>{liveRows.length}</strong></div>
            <div className="ops-chip"><span>Total Damaged Units</span><strong>{liveRows.reduce((sum, row) => sum + Number(row.damaged_qty || 0), 0)}</strong></div>
          </div>
        ) : config.key === 'stock_adjustment' ? (
          <div className="ops-summary">
            <div className="ops-chip"><span>Total Adjustments</span><strong>{adjustmentCards.total_adjustments}</strong></div>
            <div className="ops-chip"><span>Stock Increased</span><strong>{adjustmentCards.stock_increased}</strong></div>
            <div className="ops-chip"><span>Stock Decreased</span><strong>{adjustmentCards.stock_decreased}</strong></div>
            <div className="ops-chip"><span>Net Adjustment Value</span><strong>{money(adjustmentCards.net_adjustment_value)}</strong></div>
          </div>
        ) : Object.keys(summary).length > 0 && (
          <div className="ops-summary">
            {Object.entries(summary).map(([key, value]) => (
              <div key={key} className="ops-chip">
                <span>{key.replace(/_/g, ' ')}</span>
                <strong>{typeof value === 'number' && /amount|sales|due|tax|profit|income|expense|payable|inventory|receivable|cash/.test(key) ? money(value) : String(value)}</strong>
              </div>
            ))}
          </div>
        )}

        {config.key === 'barcodes' && (
          <div className="ops-history-filters ops-barcode-filters">
            <label>
              Symbology
              <select value={barcodeSymbology} onChange={(e) => setBarcodeSymbology(e.target.value)}>
                <option value="code128">Code 128</option>
                <option value="ean13">EAN-13</option>
              </select>
            </label>
            <label>
              Label size
              <select value={labelSize} onChange={(e) => setLabelSize(e.target.value)}>
                <option value="50x25">50 x 25 mm</option>
                <option value="40x30">40 x 30 mm</option>
                <option value="58">58 mm</option>
              </select>
            </label>
            <label>
              Copies
              <input type="number" min="1" value={labelCopies} onChange={(e) => setLabelCopies(e.target.value)} />
            </label>
            <label className="ops-check">
              <input type="checkbox" checked={showLabelPrice} onChange={(e) => setShowLabelPrice(e.target.checked)} />
              Show price
            </label>
          </div>
        )}

        {config.key === 'stock_movement' && (
          <div className="ops-history-filters ops-movement-filters">
            <label>
              From
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </label>
            <label>
              To
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </label>
            <label>
              Product
              <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
                <option value="">All products</option>
                {movementProducts.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <label>
              SKU / Barcode
              <input value={skuFilter} onChange={(e) => setSkuFilter(e.target.value)} placeholder="SKU or barcode" />
            </label>
            <label>
              Movement Type
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">All types</option>
                {MOVEMENT_TYPES.filter((item) => !['pos', 'in', 'out', 'cancel', 'opening'].includes(item.key)).map((item) => (
                  <option key={item.key} value={item.key}>{item.label}</option>
                ))}
              </select>
            </label>
            <label>
              Warehouse
              <select value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)}>
                <option value="">All warehouses</option>
                {movementWarehouses.map((name) => <option key={String(name)} value={String(name)}>{name}</option>)}
              </select>
            </label>
            <label>
              Reference
              <input value={referenceFilter} onChange={(e) => setReferenceFilter(e.target.value)} placeholder="Reference" />
            </label>
            <label>
              Performed By
              <select value={performedFilter} onChange={(e) => setPerformedFilter(e.target.value)}>
                <option value="">All users</option>
                {movementPeople.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          </div>
        )}

        {config.key === 'purchase_history' && (
          <div className="ops-history-filters">
            <label>
              Document Type
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">All types</option>
                {HISTORY_TYPES.map((row) => <option key={row.key} value={row.key}>{row.label}</option>)}
              </select>
            </label>
            <label>
              Supplier
              <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
                <option value="">All suppliers</option>
                {historySuppliers.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <label>
              Branch
              <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
                <option value="">All branches</option>
                {historyBranches.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label>
              Warehouse
              <select value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)}>
                <option value="">All warehouses</option>
                {historyWarehouses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label>
              Status
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All status</option>
                {historyStatuses.map((value) => <option key={value} value={value}>{value.replace(/_/g, ' ')}</option>)}
              </select>
            </label>
            <label>
              From
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </label>
            <label>
              To
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </label>
            <label>
              Min Amount
              <input type="number" min="0" value={amountMin} onChange={(e) => setAmountMin(e.target.value)} />
            </label>
            <label>
              Max Amount
              <input type="number" min="0" value={amountMax} onChange={(e) => setAmountMax(e.target.value)} />
            </label>
          </div>
        )}

        {loading ? (
          <Loader />
        ) : config.mode === 'settings' ? (
          <div className="ops-settings">
            {(config.fields || []).map((field) => (
              <label key={field.key}>
                {field.label}
                {field.type === 'textarea' ? (
                  <textarea value={fields[field.key] || ''} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))} />
                ) : field.type === 'select' ? (
                  <select value={fields[field.key] || ''} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))}>
                    <option value="">Select</option>
                    {(field.options || []).map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input type={field.type || 'text'} value={fields[field.key] || ''} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))} />
                )}
              </label>
            ))}
            {canEdit || canCreate ? (
              <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={save}>
                Save settings
              </button>
            ) : null}
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  {(config.key === 'low_stock' || config.key === 'reorder' || config.key === 'barcodes') && (
                    <th>
                      <input
                        type="checkbox"
                        checked={filtered.length > 0 && filtered.every((row) => (config.key === 'barcodes' ? selectedBarcodes : selectedLowStock).includes(String(row.id)))}
                        onChange={(e) => {
                          const ids = e.target.checked ? filtered.map((row) => String(row.id)) : [];
                          if (config.key === 'barcodes') setSelectedBarcodes(ids);
                          else setSelectedLowStock(ids);
                        }}
                        aria-label={config.key === 'barcodes' ? 'Select all barcode SKUs' : 'Select all low stock SKUs'}
                      />
                    </th>
                  )}
                  {(config.mode === 'live' ? columns : config.key === 'purchase_orders' ? [
                    { key: 'doc_no', label: 'PO Number' },
                    { key: 'po_date', label: 'PO Date' },
                    { key: 'party_name', label: 'Supplier' },
                    { key: 'expected_date', label: 'Expected Delivery' },
                    { key: 'item_count', label: 'Total Items' },
                    { key: 'qty', label: 'Total Qty' },
                    { key: 'received_qty', label: 'Received Qty' },
                    { key: 'grand_total', label: 'Grand Total' },
                    { key: 'status', label: 'Status' },
                  ] : config.key === 'purchase_grn' ? [
                    { key: 'doc_no', label: 'Document' },
                    { key: 'title', label: 'Title' },
                    { key: 'party_name', label: 'Supplier' },
                    { key: 'status', label: 'Status' },
                    { key: 'qty', label: 'Qty' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'grn_date', label: 'GRN Date' },
                    { key: 'po_no', label: 'PO Number' },
                    { key: 'warehouse_name', label: 'Warehouse' },
                    { key: 'accepted_qty', label: 'Accepted Qty' },
                    { key: 'rejected_qty', label: 'Rejected Qty' },
                  ] : config.key === 'purchase_invoices' ? [
                    { key: 'doc_no', label: 'Document' },
                    { key: 'title', label: 'Title' },
                    { key: 'party_name', label: 'Supplier' },
                    { key: 'status', label: 'Status' },
                    { key: 'qty', label: 'Qty' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'invoice_no', label: 'Supplier Invoice' },
                    { key: 'invoice_date', label: 'Invoice Date' },
                    { key: 'due_date', label: 'Due Date' },
                    { key: 'grn_no', label: 'GRN' },
                    { key: 'balance_amount', label: 'Balance' },
                  ] : config.key === 'purchase_returns' ? [
                    { key: 'doc_no', label: 'Return Number' },
                    { key: 'title', label: 'Title' },
                    { key: 'return_date', label: 'Return Date' },
                    { key: 'party_name', label: 'Supplier' },
                    { key: 'status', label: 'Status' },
                    { key: 'return_type', label: 'Return Type' },
                    { key: 'qty', label: 'Quantity' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'settlement_status', label: 'Settlement' },
                  ] : config.key === 'stock_transfer' ? [
                    { key: 'doc_no', label: 'Transfer Number' },
                    { key: 'title', label: 'Title' },
                    { key: 'from_location', label: 'From Location' },
                    { key: 'to_location', label: 'To Location' },
                    { key: 'transfer_date', label: 'Transfer Date' },
                    { key: 'qty', label: 'Total Qty' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'status', label: 'Status' },
                  ] : config.key === 'stock_adjustment' ? [
                    { key: 'doc_no', label: 'Adjustment No' },
                    { key: 'adjustment_date', label: 'Date' },
                    { key: 'product_sku', label: 'Product / SKU' },
                    { key: 'warehouse_name', label: 'Warehouse' },
                    { key: 'adjustment_type', label: 'Type' },
                    { key: 'system_qty', label: 'System Qty' },
                    { key: 'adjusted_qty', label: 'Adjusted Qty' },
                    { key: 'final_qty', label: 'Final Qty' },
                    { key: 'status', label: 'Status' },
                  ] : config.key === 'stock_taking' ? [
                    { key: 'doc_no', label: 'Count Number' },
                    { key: 'count_date', label: 'Count Date' },
                    { key: 'branch_name', label: 'Branch' },
                    { key: 'warehouse_name', label: 'Warehouse' },
                    { key: 'count_type', label: 'Count Type' },
                    { key: 'total_skus', label: 'Total SKUs' },
                    { key: 'variance', label: 'Variance' },
                    { key: 'status', label: 'Status' },
                  ] : config.key === 'supplier_payments' ? [
                    { key: 'doc_no', label: 'Payment Number' },
                    { key: 'title', label: 'Title' },
                    { key: 'payment_date', label: 'Payment Date' },
                    { key: 'party_name', label: 'Supplier' },
                    { key: 'method', label: 'Method' },
                    { key: 'qty', label: 'Qty' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'allocated_amount', label: 'Allocated' },
                    { key: 'status', label: 'Status' },
                  ] : [
                    { key: 'doc_no', label: 'Document' },
                    { key: 'title', label: 'Title' },
                    { key: 'party_name', label: config.partyLabel || 'Party' },
                    { key: 'status', label: 'Status' },
                    { key: 'qty', label: 'Qty' },
                    { key: 'amount', label: 'Amount' },
                  ]).map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={config.key === 'purchase_orders' ? 10 : config.key === 'purchase_grn' ? 12 : config.key === 'purchase_invoices' ? 12 : config.key === 'purchase_returns' ? 10 : config.key === 'supplier_payments' ? 10 : config.key === 'stock_transfer' ? 9 : config.key === 'stock_adjustment' ? 10 : config.key === 'stock_taking' ? 9 : 8} className="ops-empty">No records yet</td>
                  </tr>
                )}
                {config.mode !== 'live' &&
                  pageRows.map((row) => {
                    const poStatus = poStatusKey(row.status);
                    const receivedQty = Number(row.received_qty || 0);
                    return (
                    <tr key={row.id}>
                      {config.key === 'purchase_orders' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.po_date || '—'}</td>
                          <td>{row.party_name || '—'}</td>
                          <td>{row.expected_date || '—'}</td>
                          <td>{row.item_count ?? (row.payload?.lines || []).length}</td>
                          <td>{row.qty}</td>
                          <td>{receivedQty}</td>
                          <td>{money(row.grand_total ?? row.amount)}</td>
                          <td><span className="ops-status">{poStatusLabel(row.status)}</span></td>
                        </>
                      ) : config.key === 'purchase_invoices' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.title}</td>
                          <td>{row.party_name || '—'}</td>
                          <td><span className="ops-status">{invoiceStatusLabel(row.status)}</span>{row.invoice_duplicate ? <span className="ops-flag">Invoice flagged</span> : null}</td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                          <td>{row.invoice_no || row.payload?.invoice_no || '—'}</td>
                          <td>{row.invoice_date || '—'}</td>
                          <td>{row.due_date || '—'}</td>
                          <td>{row.grn_no || '—'}</td>
                          <td>{money(row.balance_amount ?? row.payload?.balance_amount ?? row.amount)}</td>
                        </>
                      ) : config.key === 'stock_transfer' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.title}</td>
                          <td>{row.from_location || row.payload?.from_warehouse_name || '—'}</td>
                          <td>{row.to_location || row.payload?.to_warehouse_name || '—'}</td>
                          <td>{row.transfer_date || row.payload?.transfer_date || '—'}</td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                          <td><span className="ops-status">{transferStatusLabel(row.status)}</span></td>
                        </>
                      ) : config.key === 'stock_adjustment' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.adjustment_date || row.payload?.adjustment_date || '—'}</td>
                          <td>{row.product_sku || '—'}</td>
                          <td>{row.warehouse_name || row.payload?.warehouse_name || '—'}</td>
                          <td>{adjustmentTypeLabel(row.adjustment_type || row.payload?.adjustment_type)}</td>
                          <td>{row.system_qty ?? '—'}</td>
                          <td>{row.adjusted_qty ?? row.qty}</td>
                          <td>{row.final_qty ?? '—'}</td>
                          <td><span className="ops-status">{adjustmentStatusLabel(row.status)}</span></td>
                        </>
                      ) : config.key === 'stock_taking' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.count_date || row.payload?.counted_on || '—'}</td>
                          <td>{row.branch_name || row.payload?.branch_name || '—'}</td>
                          <td>{row.warehouse_name || row.payload?.warehouse_name || '—'}</td>
                          <td>{countTypeLabel(row.count_type || row.payload?.count_type)}</td>
                          <td>{row.total_skus ?? '—'}</td>
                          <td>{row.variance ?? row.qty ?? '—'}</td>
                          <td><span className="ops-status">{takingStatusLabel(row.status)}</span></td>
                        </>
                      ) : config.key === 'supplier_payments' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.title || '—'}</td>
                          <td>{row.payment_date || row.payload?.payment_date || row.payload?.paid_on || '—'}</td>
                          <td>{row.party_name || '—'}</td>
                          <td>{row.method || row.payload?.method || '—'}</td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                          <td>{money(row.allocated_amount ?? row.payload?.allocated_amount ?? 0)}</td>
                          <td><span className="ops-status">{paymentStatusLabel(row.status)}</span></td>
                        </>
                      ) : config.key === 'purchase_returns' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.title}</td>
                          <td>{row.return_date || '—'}</td>
                          <td>{row.party_name || '—'}</td>
                          <td><span className="ops-status">{returnStatusLabel(row.status)}</span></td>
                          <td>{returnTypeLabel(row.return_type || row.payload?.return_type)}</td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                          <td>{settlementLabel(row.settlement_status || row.payload?.settlement_status)}</td>
                        </>
                      ) : config.key === 'purchase_grn' ? (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.title}</td>
                          <td>{row.party_name || '—'}</td>
                          <td><span className="ops-status">{grnStatusLabel(row.status)}</span>{row.invoice_duplicate ? <span className="ops-flag">Invoice flagged</span> : null}</td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                          <td>{row.grn_date || '—'}</td>
                          <td>{row.po_no || row.payload?.po_no || '—'}</td>
                          <td>{row.warehouse_name || row.payload?.warehouse_name || '—'}</td>
                          <td>{row.accepted_qty ?? '—'}</td>
                          <td>{row.rejected_qty ?? '—'}</td>
                        </>
                      ) : (
                        <>
                          <td>{row.doc_no}</td>
                          <td>{row.title}</td>
                          <td>{row.party_name || '—'}</td>
                          <td><span className="ops-status">{row.status}</span></td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                        </>
                      )}
                      <td className="ops-actions">
                        {config.key === 'purchase_orders' ? (
                          <>
                            {canEdit && (poStatus === 'draft' || poStatus === 'pending_approval') && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            {canEdit && poStatus === 'draft' && (
                              <button type="button" className="ops-link" onClick={() => changePurchaseStatus(row, 'pending_approval')}>Submit</button>
                            )}
                            {canEdit && poStatus === 'pending_approval' && (
                              <button type="button" className="ops-link" onClick={() => changePurchaseStatus(row, 'approved')}>Approve</button>
                            )}
                            {canEdit && (poStatus === 'draft' || poStatus === 'pending_approval' || (poStatus === 'approved' && receivedQty <= 0)) && (
                              <button type="button" className="ops-link" onClick={() => { setCancelRow(row); setCancelReason(''); }}>Cancel</button>
                            )}
                            {canDelete && (poStatus === 'draft' || poStatus === 'cancelled') && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : config.key === 'purchase_returns' ? (
                          <>
                            <button type="button" className="ops-link" onClick={() => openForm(row, true)}>View</button>
                            {canEdit && ['draft', 'pending_approval', 'confirmed', 'posted'].includes(String(row.status)) && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            <button type="button" className="ops-link" onClick={() => printReturn(row)}>Print</button>
                            {canEdit && row.status === 'draft' && (
                              <button type="button" className="ops-link" onClick={() => changeReturnStatus(row, 'pending_approval')}>Submit</button>
                            )}
                            {canEdit && row.status === 'pending_approval' && (
                              <button type="button" className="ops-link" onClick={() => changeReturnStatus(row, 'approved')}>Approve</button>
                            )}
                            {canEdit && row.status === 'approved' && (
                              <button type="button" className="ops-link" onClick={() => applyStock(row)}>Confirm return</button>
                            )}
                            {canEdit && !['cancelled'].includes(String(row.status)) && (
                              <button type="button" className="ops-link" onClick={() => { setCancelRow(row); setCancelReason(''); }}>Cancel</button>
                            )}
                            {canDelete && ['draft', 'cancelled'].includes(String(row.status)) && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : config.key === 'stock_taking' ? (
                          <>
                            <button type="button" className="ops-link" onClick={() => openForm(row, true)}>View</button>
                            {canEdit && ['draft', 'counting', 'review'].includes(takingStatusKey(row.status)) && (
                              <button type="button" className="ops-link" onClick={() => openForm(row)}>Review</button>
                            )}
                            {canEdit && takingStatusKey(row.status) === 'review' && (
                              <button type="button" className="ops-link" onClick={() => changeTakingStatus(row, 'pending_approval')}>Submit</button>
                            )}
                            {canEdit && takingStatusKey(row.status) === 'pending_approval' && (
                              <button type="button" className="ops-link" onClick={() => changeTakingStatus(row, 'approved')}>Approve</button>
                            )}
                            {canEdit && takingStatusKey(row.status) === 'approved' && (
                              <button type="button" className="ops-link" onClick={() => changeTakingStatus(row, 'adjustment_created')}>Create adjustment</button>
                            )}
                            {canDelete && takingStatusKey(row.status) === 'draft' && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : config.key === 'stock_adjustment' ? (
                          <>
                            <button type="button" className="ops-link" onClick={() => openForm(row, true)}>View</button>
                            {canEdit && ['draft', 'pending_approval'].includes(adjustmentStatusKey(row.status)) && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            <button type="button" className="ops-link" onClick={() => printAdjustment(row)}>Print</button>
                            {canEdit && adjustmentStatusKey(row.status) === 'draft' && (
                              <button type="button" className="ops-link" onClick={() => changeAdjustmentStatus(row, 'pending_approval')}>Submit</button>
                            )}
                            {canEdit && adjustmentStatusKey(row.status) === 'pending_approval' && (
                              <button type="button" className="ops-link" onClick={() => changeAdjustmentStatus(row, 'approved')}>Approve</button>
                            )}
                            {canEdit && adjustmentStatusKey(row.status) === 'approved' && (
                              <button type="button" className="ops-link" onClick={() => openForm(row)}>Update ledger</button>
                            )}
                            {canDelete && adjustmentStatusKey(row.status) === 'draft' && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : config.key === 'stock_transfer' ? (
                          <>
                            <button type="button" className="ops-link" onClick={() => openForm(row, true)}>View</button>
                            {canEdit && ['draft', 'pending_approval'].includes(transferStatusKey(row.status)) && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            {canEdit && transferStatusKey(row.status) === 'draft' && (
                              <button type="button" className="ops-link" onClick={() => changeTransferStatus(row, 'pending_approval')}>Submit</button>
                            )}
                            {canEdit && transferStatusKey(row.status) === 'pending_approval' && (
                              <button type="button" className="ops-link" onClick={() => changeTransferStatus(row, 'approved')}>Approve</button>
                            )}
                            {canEdit && transferStatusKey(row.status) === 'approved' && (
                              <button type="button" className="ops-link" onClick={() => changeTransferStatus(row, 'in_transit')}>Dispatch</button>
                            )}
                            {canEdit && ['in_transit', 'partially_received'].includes(transferStatusKey(row.status)) && (
                              <button type="button" className="ops-link" onClick={() => openForm(row)}>Receive</button>
                            )}
                            {canEdit && !['received', 'rejected', 'cancelled'].includes(transferStatusKey(row.status)) && (
                              <button type="button" className="ops-link" onClick={() => { setCancelRow(row); setCancelReason(''); }}>Cancel</button>
                            )}
                            {canDelete && ['draft', 'cancelled'].includes(transferStatusKey(row.status)) && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : config.key === 'supplier_payments' ? (
                          <>
                            <button type="button" className="ops-link" onClick={() => openForm(row, true)}>View</button>
                            {canEdit && ['draft', 'failed'].includes(String(row.status)) && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            <button type="button" className="ops-link" onClick={() => printPayment(row)}>Print</button>
                            {canEdit && ['draft', 'failed'].includes(String(row.status)) && (
                              <button type="button" className="ops-link" onClick={() => changePaymentStatus(row, 'paid')}>Confirm</button>
                            )}
                            {canEdit && String(row.status) === 'draft' && (
                              <button type="button" className="ops-link" onClick={() => changePaymentStatus(row, 'failed')}>Mark failed</button>
                            )}
                            {canEdit && !['cancelled'].includes(String(row.status)) && (
                              <button type="button" className="ops-link" onClick={() => { setCancelRow(row); setCancelReason(''); }}>Cancel</button>
                            )}
                            {canDelete && ['draft', 'failed', 'cancelled'].includes(String(row.status)) && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : config.key === 'purchase_invoices' ? (
                          <>
                            {canEdit && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            {canEdit && row.status === 'draft' && (
                              <button type="button" className="ops-link" onClick={() => openForm(row)}>Post</button>
                            )}
                            {canDelete && row.status === 'draft' && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        ) : (
                          <>
                            {canEdit && !row.stock_applied && (
                              <button type="button" onClick={() => openForm(row)} aria-label="Edit"><Pencil size={14} /></button>
                            )}
                            {canEdit && config.stockAction && !row.stock_applied && (
                              <button type="button" className="ops-link" onClick={() => applyStock(row)}>{config.stockAction}</button>
                            )}
                            {canEdit && config.key === 'purchase_grn' && row.stock_applied && row.status !== 'reversed' && (
                              <button type="button" className="ops-link" onClick={() => { setReverseRow(row); setReverseReason(''); }}>Reverse</button>
                            )}
                            {canDelete && !row.stock_applied && (
                              <button type="button" onClick={() => remove(row)} aria-label="Delete"><Trash2 size={14} /></button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                {config.mode === 'live' &&
                  pageRows.map((row, index) => (
                    <tr key={row.id || index}>
                      {config.key === 'purchase_history' ? (
                        <>
                          <td><button type="button" className="ops-history-doc" onClick={() => openHistoryDocument(row)}>{row.doc_no || '—'}</button></td>
                          <td>{row.type_label || historyTypeLabel(row.page_key)}</td>
                          <td>{row.title || '—'}</td>
                          <td>{row.party_name || '—'}</td>
                          <td><span className="ops-status">{historyStatusLabel(row.page_key, row.status)}</span></td>
                          <td>{row.qty}</td>
                          <td>{money(row.amount)}</td>
                          <td>{historyDate(row.document_date || row.created_at)}</td>
                        </>
                      ) : (
                        <>
                          {(config.key === 'low_stock' || config.key === 'reorder' || config.key === 'barcodes') && (
                            <td>
                              <input
                                type="checkbox"
                                checked={(config.key === 'barcodes' ? selectedBarcodes : selectedLowStock).includes(String(row.id))}
                                onChange={(e) => {
                                  const setter = config.key === 'barcodes' ? setSelectedBarcodes : setSelectedLowStock;
                                  setter((prev) => e.target.checked ? [...prev, String(row.id)] : prev.filter((id) => id !== String(row.id)));
                                }}
                                aria-label={`Select ${row.product_name}`}
                              />
                            </td>
                          )}
                          {columns.map((col) => (
                            <td key={col.key}>
                              {config.key === 'barcodes' && col.key === 'status' ? (
                                <span className={`ops-status ${row.barcode ? 'is-normal' : 'is-low'}`}>{row.barcode ? 'Generated' : 'Pending'}</span>
                              ) : config.key === 'stock_movement' && col.key === 'when' ? movementDateTime(row.when)
                              : config.key === 'stock_movement' && col.key === 'type' ? (
                                <span className={`ops-status ops-move ${movementTone(row)}`}>{movementTypeLabel(row)}</span>
                              ) : config.key === 'stock_movement' && col.key === 'qty' ? (
                                <span className={Number(row.qty) < 0 ? 'ops-qty is-minus' : Number(row.qty) > 0 ? 'ops-qty is-plus' : 'ops-qty'}>{signedQty(row.qty)}</span>
                              ) : config.key === 'damaged_stock' && col.key === 'status' ? (
                                <span className={`ops-status ${damagedStatusKey(row.status, row.stock_applied) === 'approved' ? 'is-normal' : damagedStatusKey(row.status, row.stock_applied) === 'rejected' ? 'is-out' : 'is-low'}`}>{damagedStatusLabel(row.status, row.stock_applied)}</span>
                              ) : col.key === 'status_label' || ((config.key === 'low_stock' || config.key === 'reorder') && col.key === 'status') ? (
                                <span className={`ops-status ${row.status === 'out_of_stock' ? 'is-out' : row.status === 'low_stock' ? 'is-low' : 'is-normal'}`}>{row.status_label || row.status}</span>
                              ) : row[col.key] == null || row[col.key] === '' ? '—' : String(row[col.key])}
                            </td>
                          ))}
                        </>
                      )}
                      <td className="ops-actions">
                        {config.key === 'stock_movement' && (
                          <button type="button" className="ops-link" onClick={() => setMovementDetail(row)}>View</button>
                        )}
                        {config.key === 'purchase_history' && (
                          <>
                            <button type="button" className="ops-link" onClick={() => openHistoryDocument(row)}>View</button>
                            <button type="button" className="ops-link" onClick={() => printHistoryDocument(row, false)}>Print Document</button>
                            <button type="button" className="ops-link" onClick={() => printHistoryDocument(row, true)}>Download PDF</button>
                            <button type="button" className="ops-link" onClick={() => openHistoryAudit(row)}>View Audit History</button>
                          </>
                        )}
                        {config.key === 'barcodes' && row.barcode && (
                          <>
                            <button type="button" className="ops-link" onClick={() => setBarcodePreview(row)}>Preview</button>
                            <button type="button" className="ops-link" onClick={() => printBarcodeRows([row], true)}>Reprint</button>
                          </>
                        )}
                        {config.key === 'barcodes' && canEdit && !row.barcode && (
                          <button type="button" className="ops-link" onClick={() => generateBarcode(row)}>Generate</button>
                        )}
                        {config.key === 'reorder' && canCreate && (
                          <button type="button" className="ops-link" onClick={() => setReorderRows([row])}>Reorder</button>
                        )}
                        {config.key === 'low_stock' && canCreate && (
                          <button type="button" className="ops-link" onClick={() => setReorderRows([row])}>Reorder</button>
                        )}
                        {config.key === 'damaged_stock' && (
                          <>
                            <button type="button" className="ops-link" onClick={() => openForm(row, true)}>View</button>
                            {canEdit && damagedStatusKey(row.status, row.stock_applied) === 'pending' && (
                              <button type="button" className="ops-link" onClick={() => changeDamagedStatus(row, 'approved')}>Approve</button>
                            )}
                            {canEdit && damagedStatusKey(row.status, row.stock_applied) === 'pending' && (
                              <button type="button" className="ops-link" onClick={() => changeDamagedStatus(row, 'rejected')}>Reject</button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {total > 0 && (
            <TablePagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
          </div>
        )}

        {(config.key === 'day_closing' || config.key === 'reorder') && items.length > 0 && (
          <div className="ops-saved">
            <h2>Saved records</h2>
            <div className="ops-table-wrap">
              <table className="ops-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Qty</th>
                    <th>Amount</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.doc_no}</td>
                      <td>{row.title}</td>
                      <td>{row.status}</td>
                      <td>{row.qty}</td>
                      <td>{money(row.amount)}</td>
                      <td className="ops-actions">
                        {config.key === 'damaged_stock' && canEdit && !row.stock_applied && (
                          <button type="button" className="ops-link" onClick={() => applyStock(row)}>Post damaged</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {open && config.key === 'damaged_stock' && (
        <DamagedStockDrawer
          editing={editing}
          reportedBy={user?.name || 'Current user'}
          canApprove={canEdit}
          viewOnly={viewOnly}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {barcodePreview && (
        <BarcodePreview
          row={barcodePreview}
          symbology={barcodeSymbology}
          showPrice={showLabelPrice}
          onClose={() => setBarcodePreview(null)}
          onPrint={() => printBarcodeRows([barcodePreview])}
        />
      )}

      {printHistory && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setPrintHistory(null)}>
          <aside className="ops-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Print History</h2>
              <button type="button" onClick={() => setPrintHistory(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              {printHistory.length === 0 && <p>No labels printed yet.</p>}
              {printHistory.map((item) => (
                <div className="ops-line" key={item.id}>
                  <strong>{item.label_count} labels · {item.label_size}</strong>
                  <span>{item.symbology} · {item.printed_by || 'User'} · {String(item.created_at || '').slice(0, 16).replace('T', ' ')}</span>
                  <button type="button" className="ops-link" onClick={() => reprintHistory(item)}>Reprint</button>
                </div>
              ))}
            </div>
          </aside>
        </div>,
        document.body
      )}

      {movementDetail && (
        <StockMovementDetail row={movementDetail} onClose={() => setMovementDetail(null)} />
      )}

      {reorderRows && (
        <LowStockReorderDrawer
          rows={reorderRows}
          onClose={() => setReorderRows(null)}
          onSaved={() => {
            setReorderRows(null);
            setSelectedLowStock([]);
            load();
          }}
        />
      )}

      {open && config.key === 'stock_taking' && (
        <StockTakingDrawer
          editing={editing}
          requestedBy={user?.name || 'Current user'}
          canApprove={canEdit}
          viewOnly={viewOnly}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {open && config.key === 'stock_adjustment' && (
        <StockAdjustmentDrawer
          editing={editing}
          requestedBy={user?.name || 'Current user'}
          canApprove={canEdit}
          viewOnly={viewOnly}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {open && config.key === 'stock_transfer' && (
        <StockTransferDrawer
          editing={editing}
          requestedBy={user?.name || 'Current user'}
          viewOnly={viewOnly}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {open && (config.key === 'purchase_grn' || historyDoc?.page_key === 'purchase_grn') && (
        <GoodsReceiptDrawer
          editing={editing}
          receivedBy={user?.name || 'Current user'}
          canAllowOverReceipt={canEdit && !viewOnly}
          viewOnly={viewOnly || Boolean(historyDoc)}
          onClose={() => historyDoc ? closeHistoryDocument() : setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {reverseRow &&
        createPortal(
          <div className="ops-drawer-backdrop" onClick={() => setReverseRow(null)}>
            <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="ops-drawer-head">
                <h2>Reverse {reverseRow.doc_no}</h2>
                <button type="button" onClick={() => setReverseRow(null)} aria-label="Close"><X size={16} /></button>
              </div>
              <div className="ops-drawer-body">
                <label>
                  Reversal reason
                  <textarea value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} placeholder="Why is this posted goods receipt being reversed?" />
                </label>
              </div>
              <div className="ops-drawer-foot">
                <button type="button" className="ops-btn" onClick={() => setReverseRow(null)}>Close</button>
                <button type="button" className="ops-btn ops-btn-primary" onClick={async () => {
                  if (!reverseReason.trim()) return toast.error('Reversal reason is required');
                  try {
                    const { data } = await apiClient.post(`/panel/ops/purchase_grn/${reverseRow.id}/reverse`, { reason: reverseReason.trim() });
                    toast.success(data.message || 'Goods receipt reversed');
                    setReverseRow(null);
                    setReverseReason('');
                    await load();
                  } catch (err: any) {
                    toast.error(err?.response?.data?.message || 'Could not reverse goods receipt');
                  }
                }}>Reverse goods receipt</button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {open && (config.key === 'supplier_payments' || historyDoc?.page_key === 'supplier_payments') && (
        <SupplierPaymentDrawer
          editing={editing}
          viewOnly={viewOnly || Boolean(historyDoc)}
          onClose={() => historyDoc ? closeHistoryDocument() : setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {open && (config.key === 'purchase_returns' || historyDoc?.page_key === 'purchase_returns') && (
        <PurchaseReturnDrawer
          editing={editing}
          viewOnly={viewOnly || Boolean(historyDoc)}
          onClose={() => historyDoc ? closeHistoryDocument() : setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {open && (config.key === 'purchase_invoices' || historyDoc?.page_key === 'purchase_invoices') && (
        <PurchaseInvoiceDrawer
          editing={editing}
          viewOnly={viewOnly || Boolean(historyDoc)}
          onClose={() => historyDoc ? closeHistoryDocument() : setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {open && (config.key === 'purchase_orders' || historyDoc?.page_key === 'purchase_orders') && (
        <PurchaseOrderDrawer
          editing={editing}
          viewOnly={viewOnly || Boolean(historyDoc)}
          onClose={() => historyDoc ? closeHistoryDocument() : setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}

      {auditDoc &&
        createPortal(
          <div className="ops-drawer-backdrop" onClick={() => setAuditDoc(null)}>
            <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="ops-drawer-head">
                <h2>Audit History {auditDoc.doc_no}</h2>
                <button type="button" onClick={() => setAuditDoc(null)} aria-label="Close"><X size={16} /></button>
              </div>
              <div className="ops-drawer-body">
                <p className="ops-po-hint">{historyTypeLabel(auditDoc.page_key)} · {auditDoc.party_name || 'Supplier'} · {historyStatusLabel(auditDoc.page_key, auditDoc.status)}</p>
                {auditEvents.length === 0 && <p className="ops-empty">No audit events recorded for this document yet.</p>}
                {auditEvents.map((event) => (
                  <div key={event.id} className="ops-chip">
                    <span>{historyDate(event.created_at)} · {event.user_name || 'System'}</span>
                    <strong>{String(event.action || 'update').replace(/_/g, ' ')}</strong>
                    <span>{event.detail || event.identifier || '—'}</span>
                  </div>
                ))}
              </div>
              <div className="ops-drawer-foot">
                <button type="button" className="ops-btn" onClick={() => setAuditDoc(null)}>Close</button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {cancelRow &&
        createPortal(
          <div className="ops-drawer-backdrop" onClick={() => setCancelRow(null)}>
            <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="ops-drawer-head">
                <h2>Cancel {cancelRow.doc_no}</h2>
                <button type="button" onClick={() => setCancelRow(null)} aria-label="Close"><X size={16} /></button>
              </div>
              <div className="ops-drawer-body">
                <label>
                  Cancellation reason
                  <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder={config.key === 'stock_transfer' ? 'Why is this stock transfer being cancelled?' : config.key === 'supplier_payments' ? 'Why is this supplier payment being cancelled?' : config.key === 'purchase_returns' ? 'Why is this purchase return being cancelled?' : 'Why is this purchase order being cancelled?'} />
                </label>
              </div>
              <div className="ops-drawer-foot">
                <button type="button" className="ops-btn" onClick={() => setCancelRow(null)}>Close</button>
                <button type="button" className="ops-btn ops-btn-primary" onClick={() => config.key === 'stock_transfer' ? changeTransferStatus(cancelRow, 'cancelled', cancelReason) : config.key === 'supplier_payments' ? changePaymentStatus(cancelRow, 'cancelled', cancelReason) : cancelRow.page_key === 'purchase_returns' || config.key === 'purchase_returns' ? changeReturnStatus(cancelRow, 'cancelled', cancelReason) : changePurchaseStatus(cancelRow, 'cancelled', cancelReason)}>{config.key === 'stock_transfer' ? 'Cancel transfer' : config.key === 'supplier_payments' ? 'Cancel payment' : config.key === 'purchase_returns' ? 'Cancel return' : 'Cancel purchase order'}</button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {open && !historyDoc && config.key !== 'purchase_history' && config.key !== 'purchase_orders' && config.key !== 'purchase_grn' && config.key !== 'purchase_invoices' && config.key !== 'purchase_returns' && config.key !== 'supplier_payments' && config.key !== 'stock_transfer' && config.key !== 'stock_adjustment' && config.key !== 'stock_taking' && config.key !== 'damaged_stock' &&
        createPortal(
          <div className="ops-drawer-backdrop" onClick={() => setOpen(false)}>
            <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="ops-drawer-head">
                <h2>{editing ? 'Edit' : 'Add'} {config.title}</h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close"><X size={16} /></button>
              </div>
              <div className="ops-drawer-body">
                <label>
                  Title
                  <input value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                {config.key === 'purchase_grn' && (
                  <label>
                    Purchase order
                    <select value={fields.purchase_order_id || ''} onChange={(e) => choosePurchaseOrder(e.target.value)}>
                      <option value="">Select approved purchase order</option>
                      {purchaseOrders.map((po) => (
                        <option key={po.id} value={po.id}>{po.doc_no} · {po.party_name || 'Supplier'}</option>
                      ))}
                    </select>
                  </label>
                )}
                {config.partyLabel && (
                  <label>
                    {config.partyLabel}
                    <input value={party} onChange={(e) => setParty(e.target.value)} readOnly={config.key === 'purchase_grn'} />
                  </label>
                )}
                {config.statuses && config.key !== 'purchase_grn' && (
                  <label>
                    Status
                    <select value={status} onChange={(e) => setStatus(e.target.value)}>
                      {config.statuses.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </label>
                )}
                {config.key !== 'purchase_grn' && (
                  <label>
                    Amount
                    <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </label>
                )}
                {(config.fields || []).filter((field) => !(config.key === 'purchase_grn' && field.key === 'po_no')).map((field) => (
                  <label key={field.key}>
                    {field.label}
                    {field.type === 'textarea' ? (
                      <textarea value={fields[field.key] || ''} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))} />
                    ) : field.type === 'select' ? (
                      <select value={fields[field.key] || ''} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))}>
                        <option value="">Select</option>
                        {(field.options || []).map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input type={field.type || 'text'} value={fields[field.key] || ''} onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))} />
                    )}
                  </label>
                ))}

                {(config.mode === 'stock' || config.key === 'damaged_stock') && (
                  <div className="ops-lines">
                    {config.key !== 'purchase_grn' && (
                    <label>
                      Add size / colour SKU
                      <input value={skuQuery} onChange={(e) => searchSkus(e.target.value)} placeholder="Search product, SKU, size or colour" />
                    </label>
                    )}
                    {skuOptions.length > 0 && (
                      <div className="ops-sku-list">
                        {skuOptions.slice(0, 8).map((sku) => (
                          <button type="button" key={`${sku.inventory_id}-${sku.productVariantID}`} onClick={() => addLine(sku)}>
                            <strong>{sku.product_name}</strong>
                            <span>{sku.color} · {sku.size} · {sku.sku} · {sku.warehouse_name} · {sku.available_qty}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {lines.map((line, index) => (
                      <div className="ops-line" key={`${line.productVariantID}-${index}`}>
                        <div>
                          <strong>{line.product_name}</strong>
                          <span>{line.color} · {line.size} · {line.sku}</span>
                        </div>
                        {config.key === 'stock_taking' ? (
                          <input type="number" value={line.counted_qty ?? 0} onChange={(e) => setLines((prev) => prev.map((item, i) => i === index ? { ...item, counted_qty: Number(e.target.value) } : item))} />
                        ) : (
                          <input type="number" min="0" max={(line as any).remaining_qty || undefined} value={line.qty} onChange={(e) => setLines((prev) => prev.map((item, i) => i === index ? { ...item, qty: Number(e.target.value) } : item))} />
                        )}
                        {config.key === 'stock_adjustment' && (
                          <select value={line.adjustment_type || 'increase'} onChange={(e) => setLines((prev) => prev.map((item, i) => i === index ? { ...item, adjustment_type: e.target.value as 'increase' | 'decrease' } : item))}>
                            <option value="increase">Increase</option>
                            <option value="decrease">Decrease</option>
                          </select>
                        )}
                        {config.key === 'exchanges' && (
                          <select value={line.direction || 'in'} onChange={(e) => setLines((prev) => prev.map((item, i) => i === index ? { ...item, direction: e.target.value as 'in' | 'out' } : item))}>
                            <option value="in">Returned in</option>
                            <option value="out">Replacement out</option>
                          </select>
                        )}
                        {config.key === 'stock_transfer' && (
                          <select value={line.toWarehouseID || ''} onChange={(e) => setLines((prev) => prev.map((item, i) => i === index ? { ...item, toWarehouseID: Number(e.target.value) } : item))}>
                            <option value="">To warehouse</option>
                            {warehouses.map((warehouse) => (
                              <option key={warehouse.id || warehouse.warehouseID} value={warehouse.id || warehouse.warehouseID}>
                                {warehouse.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button type="button" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="ops-drawer-foot">
                <button type="button" className="ops-btn" onClick={() => setOpen(false)}>Cancel</button>
                <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={save}>Save</button>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}
