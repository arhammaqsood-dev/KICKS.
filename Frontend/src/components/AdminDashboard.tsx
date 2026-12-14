import {
  ArrowLeft,
  KeyRound,
  Lock,
  LogOut,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { Order, Product } from '../types/index.ts';
import {
  formatPKDate,
  formatPKR,
  isLegacyCutoutImage,
  resizeImageFileToDataUrl,
  SNEAKER_CATEGORIES,
} from '../utils/format.ts';

interface AdminDashboardProps {
  products: Product[];
  onBackToStore: () => void;
  onProductsChanged: () => void;
}

const IMAGE_PRESETS = [
  { label: 'Jordan 4 Black / White Studio', url: '/src/assets/images/hero_jordan_sneaker_1796912350906.jpg' },
  { label: 'Jordan 4 Pure White Studio', url: '/src/assets/images/jordan_pure_white_1796918460563.jpg' },
  { label: 'Jordan 4 Triple Black Studio', url: '/src/assets/images/jordan_triple_black_1796918460676.jpg' },
  { label: 'Jordan 1 High Varsity Red Studio', url: '/src/assets/images/jordan_1_high_chicago_1796919589388.jpg' },
  { label: 'Air Force 1 Pure White Studio', url: '/src/assets/images/court_pure_white_1796918460072.jpg' },
  { label: 'Dunk Low Black / White Studio', url: '/src/assets/images/sneaker_low_court_1796912352224.jpg' },
  { label: 'Dunk Low Triple Black Studio', url: '/src/assets/images/court_triple_black_1796918462454.jpg' },
  { label: 'Adidas Samba Classic Gum Studio', url: '/src/assets/images/adidas_samba_classic_1796919590153.jpg' },
  { label: 'Adidas Campus 00s Green Studio', url: '/src/assets/images/adidas_campus_suede_1796919633549.jpg' },
  { label: 'New Balance 530 Silver Runner', url: '/src/assets/images/sneaker_tech_runner_1796912352531.jpg' },
  { label: 'New Balance 9060 Cream Studio', url: '/src/assets/images/new_balance_9060_cream_1796919591776.jpg' },
  { label: 'Nike Vomero 5 Olive Studio', url: '/src/assets/images/nike_vomero_olive_runner_1796919592792.jpg' },
  { label: 'ASICS Gel-Kayano 14 Navy Studio', url: '/src/assets/images/asics_gel_kayano_navy_1796919634690.jpg' },
  { label: 'Nike Air Max 90 Infrared Studio', url: '/src/assets/images/nike_air_max_90_1796919635265.jpg' },
  { label: 'Converse Run Star High Studio', url: '/src/assets/images/converse_chuck_high_1796919635805.jpg' },
  { label: 'Salomon XT-6 Trail Studio', url: '/src/assets/images/salomon_trail_xt6_1796919592285.jpg' },
  { label: 'Nike ACG Mountain Fly Studio', url: '/src/assets/images/nike_acg_mountain_trail_1796919635407.jpg' },
  { label: 'Nike Metcon 9 Obsidian Gym', url: '/src/assets/images/nike_metcon_trainer_1796919635956.jpg' },
];

export function AdminDashboard({ products, onBackToStore, onProductsChanged }: AdminDashboardProps) {
  const {
    user,
    token,
    isAuthenticated,
    isAdmin,
    adminLogin,
    claimAdmin,
    loginWithAdminPasscode,
    requestForgotPassword,
    resetPasswordWithToken,
    logout,
  } = useAuth();
  const { toast, showToast } = useStore();

  const [adminStatus, setAdminStatus] = useState<{ hasAdmin: boolean; envPasscodeConfigured: boolean } | null>(null);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Admin forgot password recovery state
  const [showForgotAdmin, setShowForgotAdmin] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetTokenInput, setResetTokenInput] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [sendingReset, setSendingReset] = useState(false);
  const [savingReset, setSavingReset] = useState(false);

  const [tab, setTab] = useState<'inventory' | 'orders'>('inventory');
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Add product form
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('Nike');
  const [newCategory, setNewCategory] = useState('Lifestyle Sneakers');
  const [newPrice, setNewPrice] = useState('22000');
  const [newStock, setNewStock] = useState('25');
  const [newTag, setNewTag] = useState('New In');
  const [newImageUrl, setNewImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    apiRequest<{ hasAdmin: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => setAdminStatus({ hasAdmin: true, envPasscodeConfigured: false }));
  }, []);

  const fetchAdminOrders = useCallback(async () => {
    if (!token || !isAdmin) return;
    setLoadingOrders(true);
    try {
      const res = await apiRequest<{ orders?: Order[]; totalRevenue?: number }>('/api/orders/admin/all', {}, token);
      setOrders(Array.isArray(res?.orders) ? res.orders : []);
      setTotalRevenue(typeof res?.totalRevenue === 'number' ? res.totalRevenue : 0);
    } catch {
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }, [token, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void fetchAdminOrders();
    }
  }, [isAdmin, fetchAdminOrders]);

  const handleAdminSetupOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmittingAuth(true);
    try {
      if (adminStatus?.envPasscodeConfigured) {
        await loginWithAdminPasscode(passcode);
        showToast('Signed in to Protected Admin Portal.');
      } else if (adminStatus && !adminStatus.hasAdmin) {
        await claimAdmin(authName, authEmail, authPassword);
        showToast('Store Admin account claimed.');
      } else {
        await adminLogin(authEmail, authPassword);
        showToast('Signed in as Store Admin.');
      }
      setAuthPassword('');
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSendAdminResetToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetNotice(null);
    setSendingReset(true);
    try {
      const res = await requestForgotPassword(forgotIdentifier);
      setResetNotice(res.message);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not send reset verification token.');
    } finally {
      setSendingReset(false);
    }
  };

  const handleConfirmAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (newAdminPassword !== confirmAdminPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setSavingReset(true);
    try {
      const updatedUser = await resetPasswordWithToken(forgotIdentifier, resetTokenInput, newAdminPassword);
      setShowForgotAdmin(false);
      setResetTokenInput('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      if (updatedUser.role !== 'admin') {
        logout();
        setAuthError('Password updated, but that account does not have Store Admin privileges.');
      } else {
        showToast('Admin password updated and signed in.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not reset admin password.');
    } finally {
      setSavingReset(false);
    }
  };

  const handleSneakerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 720, 0.88);
      setNewImageUrl(dataUrl);
      showToast('Sneaker photo uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not read image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      await apiRequest(
        '/api/products',
        {
          method: 'POST',
          body: JSON.stringify({
            name: newName,
            brand: newBrand,
            category: newCategory,
            price: Number(newPrice),
            stock: Number(newStock),
            tag: newTag,
            imageUrl: newImageUrl,
            colorways: [{ name: 'Standard', hex: '#18181B', accent: '#FFFFFF', imageUrl: newImageUrl }],
            description: newDesc,
            isNewArrival: newTag === 'New In',
            isBestSeller: newTag === 'Best Sellers',
            isLimitedEdition: newTag === 'Limited Edition',
            isFeatured: true,
          }),
        },
        token,
      );
      setNewName('');
      setNewDesc('');
      setShowAddForm(false);
      onProductsChanged();
      showToast('New sneaker added to catalog.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create sneaker.');
    }
  };

  const handleStockAdjust = async (product: Product, nextStock: number) => {
    if (!token || nextStock < 0) return;
    try {
      await apiRequest(
        `/api/products/${product.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ stock: nextStock }),
        },
        token,
      );
      onProductsChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update stock.');
    }
  };

  const handleDeleteProduct = async (productId: number) => {
    if (!token) return;
    try {
      await apiRequest(`/api/products/${productId}`, { method: 'DELETE' }, token);
      onProductsChanged();
      showToast('Product removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete product.');
    }
  };

  const handleOrderStatusChange = async (orderId: number, status: string) => {
    if (!token) return;
    try {
      await apiRequest(
        `/api/orders/${orderId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token,
      );
      await fetchAdminOrders();
      showToast(`Order status updated to ${status}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update order status.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-950 flex flex-col">
      {/* Top Protected Portal Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-neutral-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-950">
              KICKS.
            </span>
            
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAdmin && user && (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{user.email}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    showToast('Admin session locked.');
                  }}
                  className="h-9 px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Lock Session</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onBackToStore}
              className="h-9 px-3.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Store</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {!isAdmin ? (
          <div className="max-w-md mx-auto bg-white border border-neutral-200 rounded-2xl shadow-sm p-6 sm:p-8 mt-4 sm:mt-8">
            <div className="w-11 h-11 rounded-xl bg-neutral-950 text-white flex items-center justify-center mb-5">
              <Lock className="w-5 h-5" />
            </div>

           
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-neutral-950 mt-1">
              {showForgotAdmin
                ? 'Reset Admin Password'
                : adminStatus?.envPasscodeConfigured
                  ? 'Admin Passcode Required'
                  : adminStatus && !adminStatus.hasAdmin
                    ? 'Claim Store Admin'
                    : 'Admin Sign In'}
            </h1>
            <p className="text-sm text-neutral-600 mt-1.5">
              {showForgotAdmin
                ? 'Enter the Store Admin email or Member ID to verify and update the admin password.'
                : adminStatus?.envPasscodeConfigured
                  ? 'Enter your server admin passcode to unlock inventory and order fulfillment.'
                  : adminStatus && !adminStatus.hasAdmin
                    ? 'First-run setup: register the single Store Admin account for KICKS.'
                    : 'Authorized personnel only. Sign in with your Store Admin credentials.'}
            </p>

            {isAuthenticated && !isAdmin && (
              <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                <p>
                  You are currently signed in as customer <span className="font-semibold">{user?.email}</span>, which
                  does not have Store Admin access.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    showToast('Customer session signed out.');
                  }}
                  className="font-semibold underline underline-offset-2 hover:text-amber-950 cursor-pointer"
                >
                  Sign out customer session
                </button>
              </div>
            )}

            {authError && (
              <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {authError}
              </div>
            )}

            {resetNotice && (
              <div className="mt-4 p-3 rounded-lg bg-neutral-100 border border-neutral-200 text-xs text-neutral-800">
                {resetNotice}
              </div>
            )}

            {!showForgotAdmin ? (
              <form onSubmit={handleAdminSetupOrLogin} className="mt-6 space-y-4">
                {adminStatus?.envPasscodeConfigured ? (
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Admin Passcode</label>
                    <input
                      required
                      type="password"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="Enter server passcode"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                ) : (
                  <>
                    {adminStatus && !adminStatus.hasAdmin && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Admin Name</label>
                        <input
                          required
                          type="text"
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Store Owner"
                          className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Admin Email</label>
                      <input
                        required
                        type="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="owner@kicks.store"
                        className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-medium text-neutral-700">
                          {adminStatus && !adminStatus.hasAdmin ? 'Choose Password (min 8 chars)' : 'Password'}
                        </label>
                        {adminStatus?.hasAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowForgotAdmin(true);
                              setAuthError(null);
                              setResetNotice(null);
                            }}
                            className="text-[11px] font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-2 cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <input
                        required
                        type="password"
                        minLength={adminStatus && !adminStatus.hasAdmin ? 8 : 1}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submittingAuth
                    ? 'Verifying...'
                    : adminStatus && !adminStatus.hasAdmin && !adminStatus.envPasscodeConfigured
                      ? 'Claim Admin & Unlock Portal'
                      : 'Unlock Admin Portal'}
                </button>
              </form>
            ) : (
              <div className="mt-6 space-y-4">
                <form onSubmit={handleSendAdminResetToken} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Admin Email or Member ID
                    </label>
                    <div className="flex gap-2">
                      <input
                        required
                        type="text"
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="admin@email.com or #1"
                        className="flex-1 h-10 px-3 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sendingReset}
                        className="h-10 px-3.5 rounded-xl bg-neutral-950 text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                      >
                        {sendingReset ? 'Sending...' : 'Send Token'}
                      </button>
                    </div>
                  </div>
                </form>

                <form onSubmit={handleConfirmAdminPasswordReset} className="space-y-3 pt-3 border-t border-neutral-200">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Verification Token</label>
                    <input
                      required
                      type="text"
                      value={resetTokenInput}
                      onChange={(e) => setResetTokenInput(e.target.value.toUpperCase())}
                      placeholder="e.g. A1B2C3D4"
                      className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm font-mono uppercase focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">New Password</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Confirm New Password</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={confirmAdminPassword}
                      onChange={(e) => setConfirmAdminPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotAdmin(false);
                        setAuthError(null);
                      }}
                      className="h-10 px-4 rounded-xl border border-neutral-300 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={savingReset}
                      className="flex-1 h-10 rounded-xl bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{savingReset ? 'Saving...' : 'Save New Password'}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-xs p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-200">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                  Protected Store Management
                </p>
                <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-neutral-950">
                  KICKS. Admin Console
                </h1>
              </div>
              <p className="text-xs text-neutral-500">
                All inventory &amp; order actions are verified server-side.
              </p>
            </div>

            {/* KPI strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <p className="text-xs text-neutral-500">Total Revenue (PKR)</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-neutral-950 mt-1">
                  {formatPKR(totalRevenue)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <p className="text-xs text-neutral-500">Orders</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-neutral-950 mt-1">{orders.length}</p>
              </div>
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <p className="text-xs text-neutral-500">Catalog SKUs</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-neutral-950 mt-1">
                  {(Array.isArray(products) ? products : []).length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200">
                <p className="text-xs text-neutral-500">Low Stock (&le;10)</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-neutral-950 mt-1">
                  {(Array.isArray(products) ? products : []).filter((p) => p.stock <= 10).length}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab('inventory')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === 'inventory' ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700'
                  }`}
                >
                  Inventory ({(Array.isArray(products) ? products : []).length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === 'orders' ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700'
                  }`}
                >
                  Orders ({orders.length})
                </button>
              </div>

              {tab === 'inventory' && (
                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className="h-9 px-4 rounded-lg bg-neutral-950 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-neutral-800 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddForm ? 'Cancel' : 'Add Sneaker'}</span>
                </button>
              )}
            </div>

            {tab === 'inventory' && (
              <div className="space-y-5">
                {showAddForm && (
                  <form
                    onSubmit={handleCreateProduct}
                    className="p-5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-4"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleSneakerImageUpload}
                      className="hidden"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        required
                        placeholder="Sneaker Name (e.g. Nike Air Max 97)"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                      />
                      <input
                        required
                        placeholder="Brand (e.g. Nike)"
                        value={newBrand}
                        onChange={(e) => setNewBrand(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                      />
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                      >
                        {SNEAKER_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Price (Rs.)"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm font-mono"
                      />
                      <input
                        required
                        type="number"
                        min="0"
                        placeholder="Stock"
                        value={newStock}
                        onChange={(e) => setNewStock(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm font-mono"
                      />
                      <select
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                      >
                        <option>New In</option>
                        <option>Best Sellers</option>
                        <option>Limited Edition</option>
                        <option>Featured</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      <div className="sm:col-span-4 flex items-center gap-3">
                        <div className="relative w-24 h-20 rounded-lg bg-[#F4F4F5] border border-neutral-200 overflow-hidden shrink-0">
                          <img
                            src={newImageUrl}
                            alt="Sneaker preview"
                            className={`w-full h-full ${
                              isLegacyCutoutImage(newImageUrl)
                                ? 'object-contain p-1.5 mix-blend-multiply'
                                : 'object-cover object-center'
                            }`}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="h-9 px-3 rounded-lg bg-neutral-950 text-white text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload Photo</span>
                          </button>
                          <p className="text-[11px] text-neutral-500">Or select studio preset</p>
                        </div>
                      </div>

                      <div className="sm:col-span-8">
                        <select
                          value={newImageUrl.startsWith('data:image/') ? '' : newImageUrl}
                          onChange={(e) => {
                            if (e.target.value) setNewImageUrl(e.target.value);
                          }}
                          className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm"
                        >
                          {newImageUrl.startsWith('data:image/') && (
                            <option value="">Custom Uploaded Image Active</option>
                          )}
                          {IMAGE_PRESETS.map((preset) => (
                            <option key={preset.url} value={preset.url}>
                              Studio Photo: {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        placeholder="Short product description..."
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm sm:col-span-2"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-lg bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                      >
                        Publish Sneaker
                      </button>
                    </div>
                  </form>
                )}

                <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                      <tr>
                        <th className="py-3 px-4 font-medium">Product</th>
                        <th className="py-3 px-4 font-medium">Category</th>
                        <th className="py-3 px-4 font-medium">Price</th>
                        <th className="py-3 px-4 font-medium">Stock</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-neutral-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-9 object-cover rounded-md bg-[#F4F4F5]"
                              />
                              <div>
                                <p className="font-medium text-neutral-950">{p.name}</p>
                                <p className="text-xs text-neutral-500">
                                  {p.brand} · {p.tag}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-neutral-600">{p.category}</td>
                          <td className="py-3 px-4 font-mono tabular-nums font-medium">{formatPKR(p.price)}</td>
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleStockAdjust(p, p.stock - 1)}
                                className="w-6 h-6 rounded border border-neutral-300 text-xs hover:bg-neutral-100 cursor-pointer"
                              >
                                -
                              </button>
                              <span className="w-8 text-center font-mono tabular-nums text-xs font-semibold">
                                {p.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleStockAdjust(p, p.stock + 1)}
                                className="w-6 h-6 rounded border border-neutral-300 text-xs hover:bg-neutral-100 cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(p.id)}
                              aria-label={`Delete ${p.name}`}
                              className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

           {tab === 'orders' && (
  <div className="space-y-3">
    {loadingOrders ? (
      <p className="text-sm text-neutral-500 py-8 text-center">
        Loading store orders...
      </p>
    ) : orders.length === 0 ? (
      <div className="text-center py-12 bg-neutral-50 rounded-xl border border-neutral-200">
        <Package className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
        <p className="text-sm font-medium text-neutral-800">No customer orders yet</p>
      </div>
    ) : (
      orders.map((order) => (
        <div
          key={order.id}
          role="button"
          tabIndex={0}
          onClick={() => setSelectedOrder(order)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSelectedOrder(order);
            }
          }}
          className="p-4 rounded-xl border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:border-neutral-400 hover:bg-neutral-50 transition-colors"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-neutral-950">
                {order.orderNumber}
              </span>
              <span className="text-xs text-neutral-500">
                {order.customerName} · {order.city} · {formatPKDate(order.createdAt)}
              </span>
            </div>
            <p className="text-xs text-neutral-600">
              {order.items.map((i) =>
                `${i.quantity}x ${i.productName} (${i.size})`
              ).join(', ')}
            </p>
            <p className="text-[11px] text-neutral-400">Click to view full order details</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-sm font-bold text-neutral-950">
              {formatPKR(order.totalAmount)}
            </span>
            <select
              value={order.status}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                e.stopPropagation();
                void handleOrderStatusChange(order.id, e.target.value);
              }}
              className="h-9 px-2.5 rounded-lg border border-neutral-300 text-xs font-medium bg-white"
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Preparing Shipment">Preparing Shipment</option>
              <option value="In Transit">In Transit</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      ))
    )}
  </div>
)}
          </div>
        )}
      </main>
      {selectedOrder && (
  <div
    className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    onClick={() => setSelectedOrder(null)}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-title"
      onClick={(e) => e.stopPropagation()}
      className="bg-white w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl"
    >
      <div className="sticky top-0 bg-white border-b border-neutral-200 p-5 flex items-center justify-between z-10">
        <div>
          <p className="text-xs text-neutral-500">Order Details</p>
          <h2 id="order-details-title" className="text-xl font-bold">
            {selectedOrder.orderNumber}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setSelectedOrder(null)}
          className="w-9 h-9 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-xl"
          aria-label="Close order details"
        >
          ×
        </button>
      </div>

      <div className="p-5 space-y-6">
        {/* Customer Information */}
        <section>
          <h3 className="font-semibold text-sm mb-3">Customer Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-neutral-50 rounded-xl p-3">
              <p className="text-xs text-neutral-500">Customer Name</p>
              <p className="text-sm font-medium">{selectedOrder.customerName}</p>
            </div>
            <div className="bg-neutral-50 rounded-xl p-3">
              <p className="text-xs text-neutral-500">Email</p>
              <p className="text-sm font-medium break-all">{selectedOrder.customerEmail}</p>
            </div>
            <div className="bg-neutral-50 rounded-xl p-3">
              <p className="text-xs text-neutral-500">Phone</p>
              <p className="text-sm font-medium">{selectedOrder.customerPhone}</p>
            </div>
            <div className="bg-neutral-50 rounded-xl p-3">
              <p className="text-xs text-neutral-500">Order Date</p>
              <p className="text-sm font-medium">{formatPKDate(selectedOrder.createdAt)}</p>
            </div>
          </div>
        </section>

        {/* Shipping Address */}
        <section>
          <h3 className="font-semibold text-sm mb-3">Shipping Address</h3>
          <div className="bg-neutral-50 rounded-xl p-4 space-y-1">
            <p className="text-sm">{selectedOrder.shippingAddress}</p>
            <p className="text-sm">
              {selectedOrder.city} · {selectedOrder.postalCode}
            </p>
          </div>
        </section>

        {/* Ordered Products */}
        <section>
          <h3 className="font-semibold text-sm mb-3">
            Ordered Products ({selectedOrder.items.length})
          </h3>

          <div className="space-y-3">
            {selectedOrder.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 p-3 rounded-xl border border-neutral-200"
              >
                <img
                  src={item.productImage?.replace(
  /^\/assets\/images\//,
  '/src/assets/images/'
)}
                  alt={item.productName}
                  className="w-16 h-16 rounded-lg object-cover bg-neutral-100"
                />

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{item.productName}</p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Size: {item.size} · Color: {item.colorway}
                  </p>
                  <p className="text-xs text-neutral-500">
                    Quantity: {item.quantity}
                  </p>
                </div>

                <p className="text-sm font-semibold whitespace-nowrap">
                  {formatPKR(item.unitPrice * item.quantity)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Payment and Order Summary */}
        <section>
          <h3 className="font-semibold text-sm mb-3">Payment & Summary</h3>

          <div className="bg-neutral-50 rounded-xl p-4 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Payment Method</span>
              <span className="font-medium uppercase">{selectedOrder.paymentMethod}</span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Subtotal</span>
              <span>{formatPKR(selectedOrder.subtotalAmount)}</span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Discount</span>
              <span>{formatPKR(selectedOrder.discountAmount)}</span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Shipping</span>
              <span>{formatPKR(selectedOrder.shippingAmount)}</span>
            </div>

            {selectedOrder.promoCode && (
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500">Promo Code</span>
                <span>{selectedOrder.promoCode}</span>
              </div>
            )}

            <div className="border-t border-neutral-200 pt-3 flex justify-between">
              <span className="font-bold">Total Amount</span>
              <span className="font-bold text-lg">
                {formatPKR(selectedOrder.totalAmount)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-sm text-neutral-500">Order Status</span>
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-neutral-200">
                {selectedOrder.status}
              </span>
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={() => setSelectedOrder(null)}
          className="w-full h-11 rounded-xl bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800"
        >
          Close Details
        </button>
      </div>
    </div>
  </div>
)}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-neutral-950 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
