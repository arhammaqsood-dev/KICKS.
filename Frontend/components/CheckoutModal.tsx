import { Banknote, CheckCircle2, CreditCard, Lock, UserCheck, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { ApiError, apiRequest } from '../services/api.ts';
import type { Order } from '../types/index.ts';
import { formatPKDate, formatPKR } from '../utils/format.ts';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
  onViewProfile: () => void;
}

export function CheckoutModal({ isOpen, onClose, onOrderCreated, onViewProfile }: CheckoutModalProps) {
  const { user, token, isAuthenticated, login, register, requestForgotPassword, resetPasswordWithToken } = useAuth();
  const { items, subtotal, clearCartAfterOrder, showToast } = useStore();

  // Inline auth gate state for guests
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authCity, setAuthCity] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authExistingNotice, setAuthExistingNotice] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetTokenInput, setResetTokenInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Shipping & payment state
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card'>('cod');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Pre-fill checkout fields whenever signed-in user profile loads or updates
  useEffect(() => {
    if (!user) return;
    setCustomerName((prev) => prev || user.name || '');
    setCustomerEmail((prev) => prev || user.email || '');
    setCustomerPhone((prev) => prev || user.phone || '');
    setShippingAddress((prev) => prev || user.defaultAddress || '');
    setCity((prev) => prev || user.city || '');
    setPostalCode((prev) => prev || user.postalCode || '');
  }, [user]);

  if (!isOpen) return null;

  const discount = appliedPromo === 'KICKS10' ? Math.round(subtotal * 0.1) : 0;
  const discounted = Math.max(0, subtotal - discount);
  const shipping = discounted >= 15000 ? 0 : 350;
  const total = Math.round(discounted + shipping);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (code === 'KICKS10') {
      setAppliedPromo('KICKS10');
      setError(null);
      showToast('Promo code KICKS10 applied (10% off).');
    } else {
      setAppliedPromo(null);
      setError('Invalid promo code. Try KICKS10 for 10% off.');
    }
  };

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthExistingNotice(null);
    setAuthLoading(true);
    try {
      const authedUser =
        authMode === 'login'
          ? await login(authEmail, authPassword)
          : await register(authName, authEmail, authPhone, authCity, authPassword);
      setCustomerName(authedUser.name);
      setCustomerEmail(authedUser.email);
      setCustomerPhone(authedUser.phone ?? '');
      setShippingAddress(authedUser.defaultAddress ?? '');
      setCity(authedUser.city ?? '');
      setPostalCode(authedUser.postalCode ?? '');
      setAuthPassword('');
      showToast(`Signed in as ${authedUser.name}. Ready to complete your order.`);
    } catch (err) {
      if (
        authMode === 'register' &&
        err instanceof ApiError &&
        (err.status === 409 || err.code === 'EMAIL_ALREADY_REGISTERED')
      ) {
        setAuthMode('login');
        setAuthPassword('');
        setAuthExistingNotice(
          `${authEmail.trim().toLowerCase()} is already registered in our database. You are already signed up — please log in below.`,
        );
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCheckoutForgotToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetNotice(null);
    setAuthLoading(true);
    try {
      const res = await requestForgotPassword(forgotIdentifier);
      setResetNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset token.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCheckoutResetSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthLoading(true);
    try {
      const authedUser = await resetPasswordWithToken(forgotIdentifier, resetTokenInput, newPasswordInput);
      setCustomerName(authedUser.name);
      setCustomerEmail(authedUser.email);
      setCustomerPhone(authedUser.phone ?? '');
      setShippingAddress(authedUser.defaultAddress ?? '');
      setCity(authedUser.city ?? '');
      setPostalCode(authedUser.postalCode ?? '');
      setResetTokenInput('');
      setNewPasswordInput('');
      setResetNotice(null);
      setAuthMode('login');
      showToast(`Password updated. Signed in as ${authedUser.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify token or save password.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !token) {
      setError('Please sign in first to place your order.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: Order }>(
        '/api/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            city,
            postalCode,
            paymentMethod,
            promoCode: appliedPromo,
            items: items.map((i) => ({
              productId: i.productId,
              size: i.size,
              colorway: i.colorway,
              quantity: i.quantity,
            })),
          }),
        },
        token,
      );
      setConfirmedOrder(res.order);
      clearCartAfterOrder();
      onOrderCreated(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmedOrder(null);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
      onClick={handleClose}
    >
      <div
        className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden my-auto relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-neutral-950">
            {confirmedOrder
              ? 'Order Confirmation'
              : isAuthenticated
                ? 'Express Checkout'
                : 'Sign In to Checkout'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close checkout"
            className="w-9 h-9 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-9 h-9 text-neutral-950 shrink-0 mt-0.5" />
              <div>
                <p className="font-mono tabular-nums text-xs uppercase tracking-wider text-neutral-500">
                  Order #{confirmedOrder.orderNumber} · {confirmedOrder.status}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Placed {formatPKDate(confirmedOrder.createdAt)} (PKT)
                </p>
                <h3 className="font-display text-3xl font-extrabold uppercase text-neutral-950 mt-1">
                  Thank you, {confirmedOrder.customerName}
                </h3>
                <p className="text-sm text-neutral-600 mt-1">
                  Your sneakers are reserved and preparing for dispatch to {confirmedOrder.shippingAddress}, {confirmedOrder.city}.
                </p>
              </div>
            </div>

            <div className="bg-neutral-50 rounded-xl p-5 border border-neutral-200 space-y-3">
              {confirmedOrder.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <img
                      src={item.productImage}
                      alt={item.productName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-10 object-cover rounded-md bg-white"
                    />
                    <div>
                      <p className="font-medium text-neutral-950">{item.productName}</p>
                      <p className="text-xs text-neutral-500">
                        {item.size} · Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-medium">
                    {formatPKR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}

              <div className="pt-3 border-t border-neutral-200 space-y-1 text-sm">
                <div className="flex justify-between text-neutral-600">
                  <span>Payment Method</span>
                  <span className="font-medium text-neutral-900">
                    {confirmedOrder.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : 'Card Payment'}
                  </span>
                </div>
                {confirmedOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-neutral-600">
                    <span>Promo ({confirmedOrder.promoCode})</span>
                    <span className="font-mono tabular-nums">-{formatPKR(confirmedOrder.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-neutral-950 pt-2">
                  <span>Total Paid / Due</span>
                  <span className="font-mono tabular-nums">{formatPKR(confirmedOrder.totalAmount)}</span>
                </div>
              </div>
            </div>

            {!user?.isVerified && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                <p className="font-semibold">Verify Your Account to View Your Orders</p>
                <p className="text-amber-800">
                  Your order is saved. Open your Member Profile and enter your one-time verification code to unlock full order history.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewProfile();
                }}
                className="h-11 rounded-xl border border-neutral-300 text-neutral-950 text-sm font-medium hover:bg-neutral-50 transition-colors cursor-pointer"
              >
                {user?.isVerified ? 'View My Profile & Orders' : 'Verify Account & View Orders'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-11 rounded-xl bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left column: Either Sign-In Gate OR Shipping & Payment */}
            <div className="md:col-span-7 p-6 border-b md:border-b-0 md:border-r border-neutral-200">
              {!isAuthenticated ? (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                    <UserCheck className="w-5 h-5 text-neutral-950 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-neutral-950">Member Sign-In Required</p>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        Sign in or create an account before placing your order so it saves directly to your profile and order history.
                      </p>
                    </div>
                  </div>

                  {authMode !== 'forgot' ? (
                    <>
                      <div className="grid grid-cols-2 p-1 bg-neutral-100 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('login');
                            setError(null);
                            setAuthExistingNotice(null);
                          }}
                          className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            authMode === 'login' ? 'bg-white text-neutral-950 shadow-xs' : 'text-neutral-600'
                          }`}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('register');
                            setError(null);
                            setAuthExistingNotice(null);
                          }}
                          className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            authMode === 'register' ? 'bg-white text-neutral-950 shadow-xs' : 'text-neutral-600'
                          }`}
                        >
                          Create Account
                        </button>
                      </div>

                      {authExistingNotice && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 font-medium">
                          {authExistingNotice}
                        </div>
                      )}

                      {error && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                          {error}
                        </div>
                      )}

                      <form onSubmit={handleInlineAuth} className="space-y-3.5">
                        {authMode === 'register' && (
                          <>
                            <div>
                              <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name *</label>
                              <input
                                required
                                type="text"
                                minLength={2}
                                value={authName}
                                onChange={(e) => setAuthName(e.target.value)}
                                placeholder="Hamza Tariq"
                                className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1">Phone Number *</label>
                                <input
                                  required
                                  type="tel"
                                  minLength={6}
                                  value={authPhone}
                                  onChange={(e) => setAuthPhone(e.target.value)}
                                  placeholder="+92 300 1234567"
                                  className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-neutral-700 mb-1">City *</label>
                                <input
                                  required
                                  type="text"
                                  minLength={2}
                                  value={authCity}
                                  onChange={(e) => setAuthCity(e.target.value)}
                                  placeholder="Lahore"
                                  className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                                />
                              </div>
                            </div>
                          </>
                        )}
                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">Email Address *</label>
                          <input
                            required
                            type="email"
                            value={authEmail}
                            onChange={(e) => setAuthEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-medium text-neutral-700">Password</label>
                            {authMode === 'login' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setForgotIdentifier(authEmail);
                                  setAuthMode('forgot');
                                  setError(null);
                                  setResetNotice(null);
                                }}
                                className="text-[11px] font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-4 cursor-pointer"
                              >
                                Forgot password?
                              </button>
                            )}
                          </div>
                          <input
                            required
                            type="password"
                            minLength={6}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={authLoading}
                          className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                        >
                          {authLoading
                            ? 'Signing in...'
                            : authMode === 'login'
                              ? 'Sign In & Continue to Shipping'
                              : 'Create Account & Continue'}
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="space-y-3.5">
                      {error && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                          {error}
                        </div>
                      )}
                      {resetNotice && (
                        <div className="p-3 rounded-lg bg-neutral-100 border border-neutral-200 text-xs text-neutral-800">
                          {resetNotice}
                        </div>
                      )}
                      <form onSubmit={handleCheckoutForgotToken} className="flex gap-2">
                        <input
                          required
                          type="text"
                          value={forgotIdentifier}
                          onChange={(e) => setForgotIdentifier(e.target.value)}
                          placeholder="Email or Member ID (#1)"
                          className="flex-1 h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={authLoading}
                          className="h-10 px-3.5 rounded-lg bg-neutral-950 text-white text-xs font-medium cursor-pointer shrink-0"
                        >
                          Send Token
                        </button>
                      </form>
                      <form onSubmit={handleCheckoutResetSave} className="space-y-3 pt-2 border-t border-neutral-200">
                        <input
                          required
                          type="text"
                          value={resetTokenInput}
                          onChange={(e) => setResetTokenInput(e.target.value.toUpperCase())}
                          placeholder="Email Verification Token"
                          className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm font-mono uppercase tracking-wider focus:border-neutral-950 focus:outline-none"
                        />
                        <input
                          required
                          type="password"
                          minLength={6}
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          placeholder="New Password (min 6 chars)"
                          className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={authLoading}
                          className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                        >
                          {authLoading ? 'Verifying...' : 'Verify Token & Continue'}
                        </button>
                      </form>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setError(null);
                          setResetNotice(null);
                        }}
                        className="w-full text-center text-xs font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-4 cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <form id="checkout-shipping-form" onSubmit={handleSubmit} className="space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-neutral-200">
                    {user?.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-neutral-200"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-neutral-950 text-white text-xs font-semibold flex items-center justify-center">
                        {user?.name?.trim().slice(0, 2).toUpperCase() ?? 'ME'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-950 truncate">
                        Ordering as {user?.name}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">{user?.email}</p>
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name</label>
                      <input
                        required
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ahmed Khan"
                        className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Email Address</label>
                      <input
                        required
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="ahmed@example.pk"
                        className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Phone Number</label>
                    <input
                      required
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Street Address</label>
                    <input
                      required
                      type="text"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="House 14, Block K, Gulberg II"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">City</label>
                      <input
                        required
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Lahore"
                        className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Postal Code</label>
                      <input
                        required
                        type="text"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="54000"
                        className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-medium text-neutral-700 mb-2">Payment Method</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cod')}
                        className={`p-3 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium cursor-pointer transition-colors ${
                          paymentMethod === 'cod'
                            ? 'border-neutral-950 bg-neutral-50 text-neutral-950'
                            : 'border-neutral-200 text-neutral-600'
                        }`}
                      >
                        <Banknote className="w-4 h-4 shrink-0" />
                        <span>Cash on Delivery</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('card')}
                        className={`p-3 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium cursor-pointer transition-colors ${
                          paymentMethod === 'card'
                            ? 'border-neutral-950 bg-neutral-50 text-neutral-950'
                            : 'border-neutral-200 text-neutral-600'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 shrink-0" />
                        <span>Debit / Credit Card</span>
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Right column: Always visible order summary */}
            <div className="md:col-span-5 p-6 bg-neutral-50 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-neutral-950 mb-3">Order Summary</h3>
                <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between text-xs">
                      <span className="text-neutral-700 truncate pr-2">
                        {item.quantity}x {item.name} ({item.size})
                      </span>
                      <span className="font-mono tabular-nums font-medium text-neutral-950">
                        {formatPKR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 pt-4 border-t border-neutral-200 flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (KICKS10)"
                    className="flex-1 h-9 px-3 rounded-lg border border-neutral-300 bg-white text-xs focus:border-neutral-950 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-3 h-9 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-neutral-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-neutral-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatPKR(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-neutral-900 font-medium">
                      <span>Discount (10%)</span>
                      <span className="font-mono tabular-nums">-{formatPKR(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-600">
                    <span>Delivery (Pakistan)</span>
                    <span className="font-mono tabular-nums">{shipping === 0 ? 'FREE' : formatPKR(shipping)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-neutral-950 pt-2 border-t border-neutral-200">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatPKR(total)}</span>
                  </div>
                </div>
              </div>

              {isAuthenticated ? (
                <button
                  type="submit"
                  form="checkout-shipping-form"
                  disabled={submitting || items.length === 0}
                  className="mt-6 w-full h-12 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>{submitting ? 'Confirming Order...' : `Place Order · ${formatPKR(total)}`}</span>
                </button>
              ) : (
                <div className="mt-6 p-3 rounded-xl bg-white border border-neutral-200 text-center text-xs text-neutral-600">
                  Sign in on the left to complete your order.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
