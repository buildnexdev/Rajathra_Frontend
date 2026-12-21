/**
 * AUTHOR : NANDHAKUMAR
 * DATE : 18-12-2026    
 * DESCRIPTION : All Routes for the application.
 * This file is the main entry point for the application.
 * It handles routing, authentication, and the overall application structure.
 */
import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import ProtectedRoute from '../components/shop/ProtectedRoute';
import PanelLayout from '../components/panel/PanelLayout';
import Login from '../pages/Auth/Login';
import ChangePassword from '../pages/Auth/ChangePassword';
import DashboardPage from '../pages/Panel/dashboard/dashboard';
import StaffPage from '../pages/Panel/userControl/staff/staff';
import StaffFormPage from '../pages/Panel/userControl/staff/staffForm';
import RolesPage from '../pages/Panel/userControl/roles/roles';
import AccessControlPage from '../pages/Panel/userControl/accessControl/accessControl';
import CompaniesPage from '../pages/Panel/userControl/companies/companies';
import PaymentHistoryPage from '../pages/Panel/superAdmin/paymentHistory/paymentHistory';
import InvoiceAgreementPage from '../pages/Panel/superAdmin/invoiceAgreement/invoiceAgreement';
import ManageTicketsPage from '../pages/Panel/superAdmin/manageTickets/manageTickets';
import ProductTypesPage from '../pages/Panel/catalog/productTypes/productTypes';
import CategoriesPage from '../pages/Panel/catalog/categories/categories';
import BrandsPage from '../pages/Panel/catalog/brands/brands';
import MaterialTypesPage from '../pages/Panel/catalog/materialTypes/materialTypes';
import SuppliersPage from '../pages/Panel/catalog/suppliers/suppliers';
import BranchesPage from '../pages/Panel/catalog/branches/branches';
import WarehousesPage from '../pages/Panel/catalog/warehouses/warehouses';
import StockInventoryPage from '../pages/Panel/catalog/stock/stock';
import CatalogProductsPage from '../pages/Panel/catalog/products/products';
import OrdersPage from '../pages/Panel/sales/orders/orders';
import OrderFormPage from '../pages/Panel/sales/orders/orderForm';
import OrderNotificationSettingsPage from '../pages/Panel/sales/orders/notificationSettings';
import OrderTrackingPage from '../pages/Panel/sales/orderTracking/orderTracking';
import BillingPage from '../pages/Panel/sales/billing/billing';
import PosDetailsPage from '../pages/Panel/pos/posDetails';
import PosSessionsPage from '../pages/Panel/pos/posSessions';
import HeldBillsPage from '../pages/Panel/pos/heldBills';
import SalesReturnsPage from '../pages/Panel/pos/salesReturns';
import ExchangesPage from '../pages/Panel/pos/exchanges';
import CashManagementPage from '../pages/Panel/pos/cashManagement';
import EndOfDayPage from '../pages/Panel/pos/endOfDay';
import QuotationsPage from '../pages/Panel/pos/quotations';
import CreditSalesPage from '../pages/Panel/pos/creditSales';
import CustomerGroupsPage from '../pages/Panel/crm/customerGroups';
import CustomerPurchaseHistoryPage from '../pages/Panel/crm/purchaseHistory';
import CustomerAddressesPage from '../pages/Panel/crm/customerAddresses';
import LoyaltyPointsPage from '../pages/Panel/crm/loyaltyPoints';
import LoyaltySettingsPage from '../pages/Panel/crm/loyaltySettings';
import MembershipPlansPage from '../pages/Panel/crm/membershipPlans';
import MembershipsPage from '../pages/Panel/crm/memberships';
import GiftCardsPage from '../pages/Panel/crm/giftCards';
import GiftCardTransactionsPage from '../pages/Panel/crm/giftCardTransactions';
import CustomerFeedbackPage from '../pages/Panel/crm/feedback';
import CustomerOutstandingPage from '../pages/Panel/crm/outstanding';
import PublicFeedbackPage from '../pages/feedback/PublicFeedback';
import PublicQuotationPage from '../pages/quote/PublicQuotation';
import EcommerceDetailsPage from '../pages/Panel/ecommerce/ecommerceDetails';
import WebsiteSettingsPage from '../pages/Panel/ecommerce/websiteSettings';
import BannerManagementPage from '../pages/Panel/ecommerce/banners';
import PromotionsPage from '../pages/Panel/ecommerce/promotions';
import ShippingManagementPage from '../pages/Panel/ecommerce/shipping';
import CouponsPage from '../pages/Panel/ecommerce/coupons';
import DeliveryTrackingPage from '../pages/Panel/ecommerce/delivery';
import ReturnsPage from '../pages/Panel/ecommerce/returns';
import ReviewsPage from '../pages/Panel/ecommerce/reviews';
import ExpenseCategoriesPage from '../pages/Panel/accounts/expenseCategories';
import { ExpenseEntryPage, IncomeEntryPage } from '../pages/Panel/accounts/voucherEntries';
import CashBookPage from '../pages/Panel/accounts/cashBook';
import BankBookPage from '../pages/Panel/accounts/bankBook';
import FinanceDashboardPage from '../pages/Panel/accounts/financeDashboard';
import { PosEntriesPage, EcommerceEntriesPage } from '../pages/Panel/accounts/salesChannelEntries';
import ReconciliationPage from '../pages/Panel/accounts/reconciliation';
import {
  CustomerLedgerPage,
  SupplierLedgerPage,
  TaxSummaryPage,
  ProfitLossPage,
  BalanceSheetPage,
  AccountsPayablePage,
  AccountsReceivablePage,
} from '../pages/Panel/accounts/accountingReports';
import {
  ActivityLogsPage,
  AuditLogsPage,
  LoginHistoryPage,
  FailedLoginsPage,
  ExportHistoryPage,
} from '../pages/Panel/security/securityLogs';
import CustomersPage from '../pages/Panel/sales/customers/customers';
import DropshippingPage from '../pages/Panel/sales/dropshipping/dropshipping';
import ReportRouter from '../pages/Panel/report/_shared/ReportRouter';
import FinanceRedirect from '../pages/Panel/report/_shared/FinanceRedirect';
import OpsPage from '../pages/Panel/ops/OpsPage';
import { OPS_PAGES, OPS_ROUTES } from '../pages/Panel/ops/opsConfig';
import { loadUserRequest, loginSuccess } from '../redux/auth/auth.action';
import { getToken, getUser } from '../common/jwt';
import { authService } from '../redux/auth/auth.services';
import { RootState } from '../redux/store';
import { isPanelUser, isSuperAdminUser } from '../utils/access';
import NotFoundPage from '../pages/Panel/NotFound';
import BrandLoader from '../components/ui/BrandLoader';

/** Dedicated panel pages — do not also render via OpsPage. */
const DEDICATED_OPS_PATHS = new Set([
  'pos/sessions',
  'pos/held-bills',
  'pos/returns',
  'pos/exchange',
  'pos/cash',
  'pos/day-closing',
  'pos/quotations',
  'pos/credit',
  'crm/groups',
  'crm/history',
  'crm/addresses',
  'crm/loyalty',
  'crm/membership',
  'crm/gift-cards',
  'crm/feedback',
  'crm/outstanding',
  'ecommerce/settings',
  'ecommerce/banners',
  'ecommerce/promotions',
  'ecommerce/shipping',
  'ecommerce/coupons',
  'ecommerce/delivery',
  'ecommerce/returns',
  'ecommerce/reviews',
  'ecommerce/seo',
  'accounts/expense-categories',
  'accounts/expenses',
  'accounts/income',
  'accounts/cash-book',
  'accounts/bank-book',
  'accounts/reconciliation',
  'accounts/customer-ledger',
  'accounts/supplier-ledger',
  'accounts/tax',
  'accounts/profit-loss',
  'accounts/balance-sheet',
  'accounts/payable',
  'accounts/receivable',
  'security/activity',
  'security/audit',
  'security/login',
  'security/failed',
  'security/exports',
]);

function safePanelPath(path?: string | null) {
  if (!path || typeof path !== 'string') return null;
  if (!path.startsWith('/panel')) return null;
  if (path.startsWith('/login') || path.startsWith('/change-password')) return null;
  return path;
}

/**
 * HomeRedirect — after login / `/` only. Honors deep-link `state.from` (e.g. reload recover).
 */
function HomeRedirect() {
  const location = useLocation();
  const { isAuthenticated, user } = useSelector((s: RootState) => s.auth);
  const from = safePanelPath((location.state as { from?: string } | null)?.from);

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.mustChangePassword) return <Navigate to="/change-password" replace />;

  if (from) {
    if (isSuperAdminUser(user)) {
      // Super admin may only land on platform pages; otherwise companies home
      const allowed =
        from.startsWith('/panel/companies') ||
        from.startsWith('/panel/payment-history') ||
        from.startsWith('/panel/invoice-agreement') ||
        from.startsWith('/panel/manage-tickets');
      return <Navigate to={allowed ? from : '/panel/companies'} replace />;
    }
    if (isPanelUser(user)) return <Navigate to={from} replace />;
  }

  if (isSuperAdminUser(user)) return <Navigate to="/panel/companies" replace />;
  if (isPanelUser(user)) return <Navigate to="/panel" replace />;
  return <Navigate to="/login" replace />;
}

/**
 * App component
 * The main application component that handles routing and authentication.
 */
export default function App() {
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((s: RootState) => s.auth);
  // Keep current URL while restoring token from localStorage (prevents /panel/staff → dashboard)
  const [booting, setBooting] = useState(() => Boolean(getToken() && getUser()));

  useEffect(() => {
    const token = getToken();
    const user = getUser();
    const rights = authService.getStoredRights();
    if (token && user) {
      dispatch(loginSuccess(user, token, rights));
      dispatch(loadUserRequest());
    }
    setBooting(false);
  }, [dispatch]);

  if (booting) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#eef2f6',
        }}
      >
        <BrandLoader size="lg" label="Restoring session…" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <HomeRedirect /> : <Login />} />
      <Route path="/quote/:token" element={<PublicQuotationPage />} />
      <Route path="/feedback/:token" element={<PublicFeedbackPage />} />
      <Route
        path="/change-password"
        element={isAuthenticated ? <ChangePassword /> : <Navigate to="/login" replace />}
      />
      <Route path="/" element={<HomeRedirect />} />

      <Route
        path="/panel"
        element={
          <ProtectedRoute panelOnly>
            <PanelLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ProtectedRoute panelOnly moduleKey="dashboard"><DashboardPage /></ProtectedRoute>} />
        <Route path="roles" element={<ProtectedRoute panelOnly moduleKey="role"><RolesPage /></ProtectedRoute>} />
        <Route path="access-control" element={<ProtectedRoute panelOnly moduleKey="access_control"><AccessControlPage /></ProtectedRoute>} />
        <Route path="staff" element={<ProtectedRoute panelOnly moduleKey="staff"><StaffPage /></ProtectedRoute>} />
        <Route path="staff/new" element={<ProtectedRoute panelOnly moduleKey="staff" action="create"><StaffFormPage /></ProtectedRoute>} />
        <Route path="staff/:id" element={<ProtectedRoute panelOnly moduleKey="staff"><StaffFormPage /></ProtectedRoute>} />
        <Route path="companies" element={<ProtectedRoute panelOnly moduleKey="company"><CompaniesPage /></ProtectedRoute>} />
        <Route path="payment-history" element={<ProtectedRoute panelOnly moduleKey="payment_history"><PaymentHistoryPage /></ProtectedRoute>} />
        <Route path="invoice-agreement" element={<ProtectedRoute panelOnly moduleKey="invoice_agreement"><InvoiceAgreementPage /></ProtectedRoute>} />
        <Route path="manage-tickets" element={<ProtectedRoute panelOnly moduleKey="manage_ticket"><ManageTicketsPage /></ProtectedRoute>} />
        <Route path="product-types" element={<ProtectedRoute panelOnly moduleKey="product_type"><ProductTypesPage /></ProtectedRoute>} />
        <Route path="categories" element={<ProtectedRoute panelOnly moduleKey="category"><CategoriesPage /></ProtectedRoute>} />
        <Route path="brands" element={<ProtectedRoute panelOnly moduleKey="brand"><BrandsPage /></ProtectedRoute>} />
        <Route path="material-types" element={<ProtectedRoute panelOnly moduleKey="material_type"><MaterialTypesPage /></ProtectedRoute>} />
        <Route path="suppliers" element={<ProtectedRoute panelOnly moduleKey="supplier"><SuppliersPage /></ProtectedRoute>} />
        <Route path="branches" element={<ProtectedRoute panelOnly moduleKey="branch"><BranchesPage /></ProtectedRoute>} />
        <Route path="warehouses" element={<ProtectedRoute panelOnly moduleKey="warehouse"><WarehousesPage /></ProtectedRoute>} />
        <Route path="products" element={<ProtectedRoute panelOnly moduleKey="catalog"><CatalogProductsPage /></ProtectedRoute>} />
        <Route path="stock" element={<ProtectedRoute panelOnly moduleKey="product"><StockInventoryPage /></ProtectedRoute>} />
        <Route path="pos" element={<ProtectedRoute panelOnly moduleKey="pos_details"><PosDetailsPage /></ProtectedRoute>} />
        <Route path="pos/sessions" element={<ProtectedRoute panelOnly moduleKey="pos_sessions"><PosSessionsPage /></ProtectedRoute>} />
        <Route path="pos/held-bills" element={<ProtectedRoute panelOnly moduleKey="pos_held_bills"><HeldBillsPage /></ProtectedRoute>} />
        <Route path="pos/returns" element={<ProtectedRoute panelOnly moduleKey="pos_returns"><SalesReturnsPage /></ProtectedRoute>} />
        <Route path="pos/exchange" element={<ProtectedRoute panelOnly moduleKey="pos_exchange"><ExchangesPage /></ProtectedRoute>} />
        <Route path="pos/cash" element={<ProtectedRoute panelOnly moduleKey="pos_cash"><CashManagementPage /></ProtectedRoute>} />
        <Route path="pos/day-closing" element={<ProtectedRoute panelOnly moduleKey="pos_eod"><EndOfDayPage /></ProtectedRoute>} />
        <Route path="pos/quotations" element={<ProtectedRoute panelOnly moduleKey="pos_quotations"><QuotationsPage /></ProtectedRoute>} />
        <Route path="pos/credit" element={<ProtectedRoute panelOnly moduleKey="pos_credit"><CreditSalesPage /></ProtectedRoute>} />
        <Route path="crm/groups" element={<ProtectedRoute panelOnly moduleKey="crm_groups"><CustomerGroupsPage /></ProtectedRoute>} />
        <Route path="crm/history" element={<ProtectedRoute panelOnly moduleKey="crm_history"><CustomerPurchaseHistoryPage /></ProtectedRoute>} />
        <Route path="crm/addresses" element={<ProtectedRoute panelOnly moduleKey="crm_addresses"><CustomerAddressesPage /></ProtectedRoute>} />
        <Route path="crm/loyalty" element={<ProtectedRoute panelOnly moduleKey="crm_loyalty"><LoyaltyPointsPage /></ProtectedRoute>} />
        <Route path="crm/loyalty-settings" element={<ProtectedRoute panelOnly moduleKey="crm_loyalty_settings"><LoyaltySettingsPage /></ProtectedRoute>} />
        <Route path="crm/membership" element={<ProtectedRoute panelOnly moduleKey="crm_membership"><MembershipsPage /></ProtectedRoute>} />
        <Route path="crm/membership-plans" element={<ProtectedRoute panelOnly moduleKey="crm_membership_plans"><MembershipPlansPage /></ProtectedRoute>} />
        <Route path="crm/gift-cards" element={<ProtectedRoute panelOnly moduleKey="crm_gift_cards"><GiftCardsPage /></ProtectedRoute>} />
        <Route path="crm/gift-card-transactions" element={<ProtectedRoute panelOnly moduleKey="crm_gift_card_tx"><GiftCardTransactionsPage /></ProtectedRoute>} />
        <Route path="crm/feedback" element={<ProtectedRoute panelOnly moduleKey="crm_feedback"><CustomerFeedbackPage /></ProtectedRoute>} />
        <Route path="crm/outstanding" element={<ProtectedRoute panelOnly moduleKey="crm_outstanding"><CustomerOutstandingPage /></ProtectedRoute>} />
        <Route path="ecommerce" element={<ProtectedRoute panelOnly moduleKey="ecom_details"><EcommerceDetailsPage /></ProtectedRoute>} />
        <Route path="ecommerce/orders" element={<ProtectedRoute panelOnly moduleKey="ecom_orders"><OrdersPage lockedSource="online" /></ProtectedRoute>} />
        <Route path="ecommerce/stock" element={<ProtectedRoute panelOnly moduleKey="ecom_stock"><StockInventoryPage ecommerce /></ProtectedRoute>} />
        <Route path="ecommerce/settings" element={<ProtectedRoute panelOnly moduleKey="ecom_settings"><WebsiteSettingsPage /></ProtectedRoute>} />
        <Route path="ecommerce/banners" element={<ProtectedRoute panelOnly moduleKey="ecom_banners"><BannerManagementPage /></ProtectedRoute>} />
        <Route path="ecommerce/promotions" element={<ProtectedRoute panelOnly moduleKey="ecom_promotions"><PromotionsPage /></ProtectedRoute>} />
        <Route path="ecommerce/shipping" element={<ProtectedRoute panelOnly moduleKey="ecom_shipping"><ShippingManagementPage /></ProtectedRoute>} />
        <Route path="ecommerce/coupons" element={<ProtectedRoute panelOnly moduleKey="ecom_coupons"><CouponsPage /></ProtectedRoute>} />
        <Route path="ecommerce/delivery" element={<ProtectedRoute panelOnly moduleKey="ecom_delivery"><DeliveryTrackingPage /></ProtectedRoute>} />
        <Route path="ecommerce/returns" element={<ProtectedRoute panelOnly moduleKey="ecom_returns"><ReturnsPage /></ProtectedRoute>} />
        <Route path="ecommerce/reviews" element={<ProtectedRoute panelOnly moduleKey="ecom_reviews"><ReviewsPage /></ProtectedRoute>} />
        <Route path="accounts/dashboard" element={<ProtectedRoute panelOnly moduleKey="fin_dashboard"><FinanceDashboardPage /></ProtectedRoute>} />
        <Route path="accounts/expense-categories" element={<ProtectedRoute panelOnly moduleKey="fin_expense_categories"><ExpenseCategoriesPage /></ProtectedRoute>} />
        <Route path="accounts/expenses" element={<ProtectedRoute panelOnly moduleKey="fin_expenses"><ExpenseEntryPage /></ProtectedRoute>} />
        <Route path="accounts/income" element={<ProtectedRoute panelOnly moduleKey="fin_income"><IncomeEntryPage /></ProtectedRoute>} />
        <Route path="accounts/pos-entries" element={<ProtectedRoute panelOnly moduleKey="fin_pos_entries"><PosEntriesPage /></ProtectedRoute>} />
        <Route path="accounts/ecommerce-entries" element={<ProtectedRoute panelOnly moduleKey="fin_ecom_entries"><EcommerceEntriesPage /></ProtectedRoute>} />
        <Route path="accounts/cash-book" element={<ProtectedRoute panelOnly moduleKey="fin_cash_book"><CashBookPage /></ProtectedRoute>} />
        <Route path="accounts/bank-book" element={<ProtectedRoute panelOnly moduleKey="fin_bank_book"><BankBookPage /></ProtectedRoute>} />
        <Route path="accounts/reconciliation" element={<ProtectedRoute panelOnly moduleKey="fin_reconciliation"><ReconciliationPage /></ProtectedRoute>} />
        <Route path="accounts/customer-ledger" element={<ProtectedRoute panelOnly moduleKey="fin_customer_ledger"><CustomerLedgerPage /></ProtectedRoute>} />
        <Route path="accounts/supplier-ledger" element={<ProtectedRoute panelOnly moduleKey="fin_supplier_ledger"><SupplierLedgerPage /></ProtectedRoute>} />
        <Route path="accounts/tax" element={<ProtectedRoute panelOnly moduleKey="fin_tax"><TaxSummaryPage /></ProtectedRoute>} />
        <Route path="accounts/profit-loss" element={<ProtectedRoute panelOnly moduleKey="fin_profit_loss"><ProfitLossPage /></ProtectedRoute>} />
        <Route path="accounts/balance-sheet" element={<ProtectedRoute panelOnly moduleKey="fin_balance_sheet"><BalanceSheetPage /></ProtectedRoute>} />
        <Route path="accounts/payable" element={<ProtectedRoute panelOnly moduleKey="fin_payable"><AccountsPayablePage /></ProtectedRoute>} />
        <Route path="accounts/receivable" element={<ProtectedRoute panelOnly moduleKey="fin_receivable"><AccountsReceivablePage /></ProtectedRoute>} />
        <Route path="security/activity" element={<ProtectedRoute panelOnly moduleKey="sec_activity"><ActivityLogsPage /></ProtectedRoute>} />
        <Route path="security/audit" element={<ProtectedRoute panelOnly moduleKey="sec_audit"><AuditLogsPage /></ProtectedRoute>} />
        <Route path="security/login" element={<ProtectedRoute panelOnly moduleKey="sec_login"><LoginHistoryPage /></ProtectedRoute>} />
        <Route path="security/failed" element={<ProtectedRoute panelOnly moduleKey="sec_failed"><FailedLoginsPage /></ProtectedRoute>} />
        <Route path="security/exports" element={<ProtectedRoute panelOnly moduleKey="sec_exports"><ExportHistoryPage /></ProtectedRoute>} />
        <Route path="orders" element={<ProtectedRoute panelOnly moduleKey="order"><OrdersPage /></ProtectedRoute>} />
        <Route path="orders/new" element={<ProtectedRoute panelOnly moduleKey="order" action="create"><OrderFormPage /></ProtectedRoute>} />
        <Route path="orders/:id/edit" element={<ProtectedRoute panelOnly moduleKey="order" action="edit"><OrderFormPage /></ProtectedRoute>} />
        <Route path="order-notifications" element={<ProtectedRoute panelOnly moduleKey="order_notifications"><OrderNotificationSettingsPage /></ProtectedRoute>} />
        <Route path="order-tracking" element={<ProtectedRoute panelOnly moduleKey="order_tracking"><OrderTrackingPage /></ProtectedRoute>} />
        <Route path="customers" element={<ProtectedRoute panelOnly moduleKey="customer"><CustomersPage /></ProtectedRoute>} />
        <Route path="billing" element={<ProtectedRoute panelOnly moduleKey="pos_billing"><BillingPage /></ProtectedRoute>} />
        <Route path="dropshipping" element={<ProtectedRoute panelOnly moduleKey="dropshipping"><DropshippingPage /></ProtectedRoute>} />
        {OPS_ROUTES.filter((route) => !DEDICATED_OPS_PATHS.has(route.path)).map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={
              <ProtectedRoute panelOnly moduleKey={OPS_PAGES[route.page].right}>
                <OpsPage pageKey={route.page} />
              </ProtectedRoute>
            }
          />
        ))}
        <Route path="reports" element={<Navigate to="/panel/reports/sales" replace />} />
        <Route path="reports/:type" element={<ProtectedRoute panelOnly><ReportRouter /></ProtectedRoute>} />
        <Route path="finance" element={<Navigate to="/panel/reports/finance" replace />} />
        <Route path="finance/:type" element={<ProtectedRoute panelOnly><FinanceRedirect /></ProtectedRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
