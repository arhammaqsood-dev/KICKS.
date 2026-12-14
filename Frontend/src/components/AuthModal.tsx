import {
  Camera,
  CheckCircle2,
  Edit3,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { ApiError, apiRequest } from '../services/api.ts';
import type { Order } from '../types/index.ts';
import { formatPKDate, formatPKR, resizeImageFileToDataUrl } from '../utils/format.ts';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'overview' | 'edit' | 'orders' | 'security';
  onClose: () => void;
  onOpenAdmin: () => void;
}

const SIZES = ['PK 6', 'PK 7', 'PK 7.5', 'PK 8', 'PK 8.5', 'PK 9', 'PK 9.5', 'PK 10', 'PK 11'];

export function AuthModal({ isOpen, initialTab = 'overview', onClose, onOpenAdmin }: AuthModalProps) {
  const {
    user,
    token,
    tokenExpiresAt,
    isAuthenticated,
    isAdmin,
    login,
    register,
    updateProfile,
    requestAccountVerification,
    confirmAccountVerification,
    requestAuthenticatedPasswordReset,
    requestForgotPassword,
    resetPasswordWithToken,
    logout,
  } = useAuth();
  const { wishlistIds, showToast } = useStore();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [existingUserNotice, setExistingUserNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Account verification state (required before viewing orders)
  const [verifyCodeMsg, setVerifyCodeMsg] = useState<string | null>(null);
  const [previewVerifyCode, setPreviewVerifyCode] = useState<string | null>(null);
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [sendingVerifyCode, setSendingVerifyCode] = useState(false);
  const [confirmingVerifyCode, setConfirmingVerifyCode] = useState(false);

  // Live 1-hour JWT countdown label
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Forgot / Reset Password state
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetCodeSentMsg, setResetCodeSentMsg] = useState<string | null>(null);
  const [previewResetToken, setPreviewResetToken] = useState<string | null>(null);
  const [resetTokenInput, setResetTokenInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [sendingResetToken, setSendingResetToken] = useState(false);
  const [savingNewPassword, setSavingNewPassword] = useState(false);
  const [passwordSavedNotice, setPasswordSavedNotice] = useState<string | null>(null);

  // Logged-in member hub tabs
  const [activeTab, setActiveTab] = useState<'overview' | 'edit' | 'orders' | 'security'>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Editable profile fields (all required)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editName, setEditName] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editPostalCode, setEditPostalCode] = useState('');
  const [editSize, setEditSize] = useState('PK 9');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !tokenExpiresAt) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [isOpen, tokenExpiresAt]);

  useEffect(() => {
    if (user) {
      setEditName(user.name ?? '');
      setEditAvatarUrl(user.avatarUrl ?? '');
      setEditBio(user.bio ?? '');
      setEditPhone(user.phone ?? '');
      setEditAddress(user.defaultAddress ?? '');
      setEditCity(user.city ?? '');
      setEditPostalCode(user.postalCode ?? '');
      setEditSize(user.preferredSize && user.preferredSize.startsWith('PK ') ? user.preferredSize : 'PK 9');
    }
  }, [user]);

  useEffect(() => {
    if (!isOpen || !isAuthenticated || !token || !user || user.id === 0 || !user.isVerified) {
      if (!user?.isVerified) {
        setOrders([]);
      }
      return;
    }
    let cancelled = false;
    setLoadingOrders(true);
    apiRequest<{ orders: Order[] }>('/api/orders', {}, token)
      .then((res) => {
        if (!cancelled) setOrders(Array.isArray(res?.orders) ? res.orders : []);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated, token, user?.id, user?.isVerified]);

  if (!isOpen) return null;

  const jwtMinutesLeft = tokenExpiresAt ? Math.max(0, Math.ceil((tokenExpiresAt - nowMs) / 60_000)) : null;

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setExistingUserNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const loggedIn = await login(email, password);
        showToast(`Signed in as ${loggedIn.name}.`);
        setActiveTab('overview');
      } else {
        const created = await register(name, email, phone, city, password);
        showToast(`Account created for ${created.name}. Verify your account to unlock orders.`);
        setActiveTab('overview');
      }
      setPassword('');
    } catch (err) {
      if (
        mode === 'register' &&
        err instanceof ApiError &&
        (err.status === 409 || err.code === 'EMAIL_ALREADY_REGISTERED')
      ) {
        setMode('login');
        setPassword('');
        setExistingUserNotice(
          `${email.trim().toLowerCase()} is already registered in our database. You are already signed up — please log in below.`,
        );
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestVerifyCode = async () => {
    setError(null);
    setSendingVerifyCode(true);
    try {
      const res = await requestAccountVerification();
      setVerifyCodeMsg(res.message);
      setPreviewVerifyCode(res.previewCode ?? null);
      showToast('Verification code ready.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification code.');
    } finally {
      setSendingVerifyCode(false);
    }
  };

  const handleConfirmVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmingVerifyCode(true);
    try {
      await confirmAccountVerification(verifyCodeInput);
      setVerifyCodeInput('');
      setVerifyCodeMsg(null);
      setPreviewVerifyCode(null);
      showToast('Account verified. Your orders are now unlocked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setConfirmingVerifyCode(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 360, 0.88);
      setEditAvatarUrl(dataUrl);
      if (activeTab !== 'edit') {
        setActiveTab('edit');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingProfile(true);
    try {
      await updateProfile({
        name: editName,
        avatarUrl: editAvatarUrl,
        bio: editBio,
        phone: editPhone,
        defaultAddress: editAddress,
        city: editCity,
        postalCode: editPostalCode,
        preferredSize: editSize,
      });
      showToast('Profile saved. Fresh 1-hour JWT session issued.');
      setActiveTab('overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestMemberResetToken = async () => {
    setError(null);
    setPasswordSavedNotice(null);
    setSendingResetToken(true);
    try {
      const res = await requestAuthenticatedPasswordReset();
      setResetCodeSentMsg(res.message);
      setPreviewResetToken(res.previewToken ?? null);
      showToast('Verification token ready.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification token.');
    } finally {
      setSendingResetToken(false);
    }
  };

  const handleRequestGuestResetToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPasswordSavedNotice(null);
    setSendingResetToken(true);
    try {
      const res = await requestForgotPassword(forgotIdentifier);
      setResetCodeSentMsg(res.message);
      setPreviewResetToken(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request password reset.');
    } finally {
      setSendingResetToken(false);
    }
  };

  const handleVerifyAndSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPasswordSavedNotice(null);
    if (newPasswordInput !== confirmPasswordInput) {
      setError('New password and confirmation do not match.');
      return;
    }
    const targetIdentifier = isAuthenticated && user ? user.email : forgotIdentifier;
    setSavingNewPassword(true);
    try {
      const updatedUser = await resetPasswordWithToken(targetIdentifier, resetTokenInput, newPasswordInput);
      setResetTokenInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setPreviewResetToken(null);
      setResetCodeSentMsg(null);
      setPasswordSavedNotice('Your new password has been verified and saved in the database.');
      showToast(`Password updated for ${updatedUser.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify token or save password.');
    } finally {
      setSavingNewPassword(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Member Profile"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-neutral-950" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-neutral-950">
              {isAuthenticated
                ? 'Member Profile'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Reset Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-9 h-9 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isAuthenticated && user ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Hidden file input for profile picture upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />

            {/* Profile Hero Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-neutral-50 p-5 rounded-2xl border border-neutral-200">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  {(activeTab === 'edit' ? editAvatarUrl : user.avatarUrl) ? (
                    <img
                      src={activeTab === 'edit' ? editAvatarUrl : user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover border-2 border-white shadow-sm"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-neutral-950 text-white font-display text-2xl font-bold flex items-center justify-center border-2 border-white shadow-sm">
                      {user.name.trim().slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  {user.id > 0 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Change profile photo"
                      aria-label="Change profile photo"
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 border-2 border-white flex items-center justify-center cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-lg font-bold text-neutral-950 truncate">{user.name}</p>
                    {user.id > 0 && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-neutral-700">
                        ID #{user.id}
                      </span>
                    )}
                    {user.id > 0 && (
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                          user.isVerified
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        {user.isVerified ? 'Verified' : 'Unverified'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                  <p className="text-xs text-neutral-600 mt-1 line-clamp-2">
                    {user.bio ? user.bio : 'Complete your required profile details to refresh your 1-hour JWT.'}
                  </p>
                  {jwtMinutesLeft !== null && (
                    <p className="font-mono tabular-nums text-[11px] text-neutral-500 mt-1">
                      1h JWT active · {jwtMinutesLeft}m remaining
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  logout();
                  showToast('Signed out.');
                }}
                className="h-9 px-3.5 rounded-lg border border-neutral-300 text-xs font-medium text-neutral-700 hover:bg-white inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="w-full h-11 rounded-xl bg-neutral-950 text-white text-sm font-medium hover:bg-neutral-800 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Open Store Admin Console</span>
              </button>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('overview');
                  setError(null);
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  activeTab === 'overview' ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                Overview
              </button>
              {user.id > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('edit');
                    setError(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    activeTab === 'edit' ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('orders');
                  setError(null);
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  activeTab === 'orders' ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Orders ({orders.length})</span>
              </button>
              {user.id > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('security');
                    setError(null);
                    setPasswordSavedNotice(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    activeTab === 'security' ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Password Reset</span>
                </button>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            {/* Tab 1: Overview */}
            {activeTab === 'overview' && (
              <div className="space-y-4">
                {user.id > 0 && !user.isVerified && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-amber-950">Verify Your Account to View Orders</p>
                      <p className="text-xs text-amber-800">
                        Confirm your one-time verification code to unlock your order history.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="h-9 px-3.5 rounded-lg bg-neutral-950 text-white text-xs font-medium hover:bg-neutral-800 shrink-0 cursor-pointer"
                    >
                      Verify Now
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                    <p className="text-[11px] text-neutral-500">Orders Placed</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-neutral-950 mt-0.5">
                      {user.isVerified || user.id === 0 ? orders.length : 'Locked'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                    <p className="text-[11px] text-neutral-500">Saved Wishlist</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-neutral-950 mt-0.5">
                      {wishlistIds.length}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                    <p className="text-[11px] text-neutral-500">Preferred Size</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-neutral-950 mt-0.5">
                      {user.preferredSize || 'PK 9'}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-neutral-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-950">Saved Delivery Details</span>
                    {user.id > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('edit')}
                        className="text-neutral-600 hover:text-neutral-950 underline underline-offset-4 cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-neutral-600">
                    <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>{user.phone || 'No phone number added yet'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-neutral-600">
                    <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>
                      {user.defaultAddress
                        ? `${user.defaultAddress}${user.city ? `, ${user.city}` : ''}${user.postalCode ? ` ${user.postalCode}` : ''}`
                        : user.city || 'No default shipping address saved yet'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Edit Profile */}
            {activeTab === 'edit' && user.id > 0 && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-neutral-950">Profile Picture</p>
                    <p className="text-[11px] text-neutral-500">Upload a JPG, PNG, or WebP photo from your device.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-9 px-3.5 rounded-lg bg-neutral-950 text-white text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Upload Photo</span>
                    </button>
                    {editAvatarUrl && (
                      <button
                        type="button"
                        onClick={() => setEditAvatarUrl('')}
                        aria-label="Remove profile picture"
                        className="h-9 px-3 rounded-lg border border-neutral-300 text-xs text-neutral-600 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
                  All profile fields below are required. Saving your edits creates a fresh 1-hour JWT session token.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name *</label>
                    <input
                      required
                      minLength={2}
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Preferred Size (PK) *</label>
                    <select
                      required
                      value={editSize}
                      onChange={(e) => setEditSize(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm font-mono focus:border-neutral-950 focus:outline-none"
                    >
                      {SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Bio *</label>
                  <textarea
                    required
                    minLength={2}
                    rows={2}
                    maxLength={300}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Sneaker collector, runner, or streetwear enthusiast..."
                    className="w-full p-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Phone Number *</label>
                    <input
                      required
                      minLength={6}
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Default Street Address *</label>
                    <input
                      required
                      minLength={5}
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="House 14, Block K, Gulberg II"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">City *</label>
                    <input
                      required
                      minLength={2}
                      type="text"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      placeholder="Lahore"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Postal Code *</label>
                    <input
                      required
                      minLength={3}
                      type="text"
                      value={editPostalCode}
                      onChange={(e) => setEditPostalCode(e.target.value)}
                      placeholder="54000"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                >
                  {savingProfile ? 'Saving & Issuing 1h JWT...' : 'Save Profile & Refresh 1h JWT'}
                </button>
              </form>
            )}

            {/* Tab 3: Order History (Verification Required) */}
            {activeTab === 'orders' && (
              <div>
                {user.id > 0 && !user.isVerified ? (
                  <div className="p-5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-4">
                    <div>
                      <p className="text-sm font-semibold text-neutral-950">Verify Your Account to View Orders</p>
                      <p className="text-xs text-neutral-600 mt-1">
                        For account safety, verify <span className="font-semibold text-neutral-950">{user.email}</span> with a one-time code before viewing your saved orders.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={sendingVerifyCode}
                      onClick={() => void handleRequestVerifyCode()}
                      className="h-10 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{sendingVerifyCode ? 'Generating Code...' : 'Send Verification Code'}</span>
                    </button>

                    {verifyCodeMsg && (
                      <div className="p-3 rounded-lg bg-white border border-neutral-200 text-xs text-neutral-700 space-y-2">
                        <p>{verifyCodeMsg}</p>
                        {previewVerifyCode && (
                          <div className="flex items-center justify-between gap-2 bg-neutral-100 rounded-md px-3 py-2">
                            <span className="font-mono text-sm font-bold tracking-widest text-neutral-950">
                              {previewVerifyCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => setVerifyCodeInput(previewVerifyCode)}
                              className="text-xs font-semibold text-neutral-950 underline underline-offset-4 cursor-pointer"
                            >
                              Fill Code
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <form onSubmit={handleConfirmVerifyCode} className="space-y-3 pt-2 border-t border-neutral-200">
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">
                          Verification Code *
                        </label>
                        <input
                          required
                          type="text"
                          value={verifyCodeInput}
                          onChange={(e) => setVerifyCodeInput(e.target.value.toUpperCase())}
                          placeholder="Enter 8-character verification code"
                          className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm font-mono uppercase tracking-wider focus:border-neutral-950 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={confirmingVerifyCode}
                        className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                      >
                        {confirmingVerifyCode ? 'Verifying...' : 'Verify Account & View Orders'}
                      </button>
                    </form>
                  </div>
                ) : loadingOrders ? (
                  <p className="text-xs text-neutral-500 py-6 text-center">Loading your orders...</p>
                ) : orders.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-8 text-center bg-neutral-50 rounded-xl px-4">
                    No orders placed yet. Your purchases will appear here with tracking details.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {orders.map((order) => (
                      <div key={order.id} className="p-4 rounded-xl border border-neutral-200 text-xs space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono tabular-nums font-bold text-neutral-950 block">
                              {order.orderNumber}
                            </span>
                            <span className="text-[11px] text-neutral-500">
                              {formatPKDate(order.createdAt)}
                            </span>
                          </div>
                          <span className="font-medium text-neutral-900 bg-neutral-100 px-2.5 py-0.5 rounded-md">
                            {order.status}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {order.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={item.productImage}
                                  alt={item.productName}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-8 object-cover rounded bg-[#F4F4F5] shrink-0"
                                />
                                <span className="text-neutral-700 truncate">
                                  {item.quantity}x {item.productName} ({item.size})
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-neutral-800 shrink-0">
                                {formatPKR(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-neutral-500">
                          <span>
                            {order.city} · {order.paymentMethod.toUpperCase()}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-neutral-950">
                            Total {formatPKR(order.totalAmount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Email Token Password Reset (Logged-in Member) */}
            {activeTab === 'security' && user.id > 0 && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-neutral-950">
                        Verify Email &amp; Reset Password
                      </p>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        Account guided by Member ID <span className="font-mono font-semibold text-neutral-950">#{user.id}</span> and registered email <span className="font-semibold text-neutral-950">{user.email}</span>. Request a one-time email verification token to save a new password.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={sendingResetToken}
                    onClick={() => void handleRequestMemberResetToken()}
                    className="h-10 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>
                      {sendingResetToken ? 'Sending Token...' : 'Send Verification Token to My Email'}
                    </span>
                  </button>

                  {resetCodeSentMsg && (
                    <div className="p-3 rounded-lg bg-white border border-neutral-200 text-xs text-neutral-700 space-y-2">
                      <p>{resetCodeSentMsg}</p>
                      {previewResetToken && (
                        <div className="flex items-center justify-between gap-2 bg-neutral-100 rounded-md px-3 py-2">
                          <span className="font-mono text-sm font-bold tracking-widest text-neutral-950">
                            {previewResetToken}
                          </span>
                          <button
                            type="button"
                            onClick={() => setResetTokenInput(previewResetToken)}
                            className="text-xs font-semibold text-neutral-950 underline underline-offset-4 cursor-pointer"
                          >
                            Fill Token
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {passwordSavedNotice && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{passwordSavedNotice}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyAndSavePassword} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Email Verification Token
                    </label>
                    <input
                      required
                      type="text"
                      value={resetTokenInput}
                      onChange={(e) => setResetTokenInput(e.target.value.toUpperCase())}
                      placeholder="Enter 8-character token (e.g. A1B2C3D4)"
                      className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm font-mono uppercase tracking-wider focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        New Password
                      </label>
                      <input
                        required
                        type="password"
                        minLength={6}
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        required
                        type="password"
                        minLength={6}
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingNewPassword}
                    className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                  >
                    {savingNewPassword ? 'Verifying & Saving...' : 'Verify Token & Save New Password'}
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 space-y-5 overflow-y-auto">
            {mode !== 'forgot' ? (
              <>
                <div className="grid grid-cols-2 p-1 bg-neutral-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setExistingUserNotice(null);
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'login' ? 'bg-white text-neutral-950 shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                      setExistingUserNotice(null);
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'register' ? 'bg-white text-neutral-950 shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {existingUserNotice && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 font-medium">
                    {existingUserNotice}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmitAuth} className="space-y-4">
                  {mode === 'register' && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name *</label>
                        <input
                          required
                          minLength={2}
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Hamza Tariq"
                          className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">Phone Number *</label>
                          <input
                            required
                            minLength={6}
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+92 300 1234567"
                            className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-700 mb-1">City *</label>
                          <input
                            required
                            minLength={2}
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="Lahore"
                            className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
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
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-neutral-700">Password *</label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgotIdentifier(email);
                            setMode('forgot');
                            setError(null);
                            setResetCodeSentMsg(null);
                            setPasswordSavedNotice(null);
                          }}
                          className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-4 cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                  >
                    {loading
                      ? 'Please wait...'
                      : mode === 'login'
                        ? 'Sign In (1h JWT)'
                        : 'Create Member Account (1h JWT)'}
                  </button>
                </form>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 leading-relaxed">
                  Enter your registered <span className="font-semibold text-neutral-950">Email</span> or <span className="font-semibold text-neutral-950">Member ID</span> (e.g. #1) to receive an email verification token and set a new password.
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {error}
                  </div>
                )}

                {resetCodeSentMsg && (
                  <div className="p-3 rounded-lg bg-neutral-100 border border-neutral-200 text-xs text-neutral-800">
                    {resetCodeSentMsg}
                  </div>
                )}

                <form onSubmit={handleRequestGuestResetToken} className="flex gap-2">
                  <input
                    required
                    type="text"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="Email or Member ID (e.g. #1)"
                    className="flex-1 h-10 px-3 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingResetToken}
                    className="h-10 px-4 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-xs font-medium cursor-pointer shrink-0"
                  >
                    {sendingResetToken ? 'Sending...' : 'Send Token'}
                  </button>
                </form>

                <form onSubmit={handleVerifyAndSavePassword} className="space-y-3 pt-2 border-t border-neutral-200">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Verification Token from Email
                    </label>
                    <input
                      required
                      type="text"
                      value={resetTokenInput}
                      onChange={(e) => setResetTokenInput(e.target.value.toUpperCase())}
                      placeholder="8-character token"
                      className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm font-mono uppercase tracking-wider focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">New Password</label>
                      <input
                        required
                        type="password"
                        minLength={6}
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Confirm Password</label>
                      <input
                        required
                        type="password"
                        minLength={6}
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        placeholder="Confirm password"
                        className="w-full h-10 px-3 rounded-xl border border-neutral-300 text-sm focus:border-neutral-950 focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingNewPassword}
                    className="w-full h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 text-sm font-medium transition-colors cursor-pointer"
                  >
                    {savingNewPassword ? 'Verifying & Saving...' : 'Verify Token & Save Password'}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setResetCodeSentMsg(null);
                  }}
                  className="w-full text-center text-xs font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-4 cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
