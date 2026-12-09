import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Building2,
  Layers,
  FileText,
  Briefcase,
  MessageSquare,
  Check,
  X,
  AlertTriangle,
  RotateCcw,
  Search,
  ExternalLink,
  CheckCircle2,
  Lock,
  Activity,
  Database,
  LogIn,
  UserCheck,
  Ban,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { VerificationBadge, ComplianceScoreBadge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { FactoryReviewModal } from '../components/admin/FactoryReviewModal';
import { getCertificationExpiryInfo } from '../lib/factoryConstants';
import {
  AccountStatus,
  BuyerRequest,
  Factory,
  Job,
  Supplier,
  UserProfile,
  UserRole,
  VerificationStatus,
} from '../types';
import { formatCurrency, formatDate } from '../lib/utils';

type AdminTab = 'overview' | 'factories' | 'suppliers' | 'users' | 'marketplace' | 'audit';

type VerificationTarget =
  | { kind: 'factory'; item: Factory }
  | { kind: 'supplier'; item: Supplier };

const DEFAULT_AUDIT_NOTES: Record<VerificationStatus, string> = {
  verified: 'Reviewed compliance documentation and profile credentials. Verified valid.',
  needs_correction: 'Please re-upload clearer documentation with valid registration and expiry dates.',
  rejected: 'Does not meet LinkRMG verification criteria at this time.',
  pending: 'Moved back to pending desk review.',
  draft: 'Moved back to factory draft status.',
  submitted: 'Marked as submitted for compliance queue.',
  under_review: 'Assigned to active LinkRMG compliance desk review.',
};

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  admin: 'bg-rmg-900 text-lime-accent',
  factory: 'bg-emerald-100 text-emerald-800',
  buyer: 'bg-sky-100 text-sky-800',
  supplier: 'bg-amber-100 text-amber-800',
  professional: 'bg-purple-100 text-purple-800',
};

const ACCOUNT_STATUS_STYLES: Record<AccountStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const AdminPage: React.FC = () => {
  const { currentUser, profiles, role, login, updateUserProfile } = useAuth();
  const {
    factories,
    suppliers,
    buyerRequests,
    quotations,
    jobs,
    applications,
    inquiries,
    auditLogs,
    isDbConnected,
    updateFactoryVerification,
    verifyCertification,
    verifyFactoryDocument,
    updateSupplierVerification,
    updateRfqStatus,
    updateJobStatus,
    appendAuditLog,
    resetToInitialData,
  } = useData();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Admin gate sign-in state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Filters
  const [factorySearch, setFactorySearch] = useState('');
  const [factoryStatusFilter, setFactoryStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierStatusFilter, setSupplierStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | AccountStatus>('all');
  const [marketplaceSection, setMarketplaceSection] = useState<'rfqs' | 'jobs' | 'inquiries'>('rfqs');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState<string>('all');

  // Verification modal state
  const [verificationTarget, setVerificationTarget] = useState<VerificationTarget | null>(null);
  const [targetStatus, setTargetStatus] = useState<VerificationStatus>('verified');
  const [auditNote, setAuditNote] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [reviewFactoryId, setReviewFactoryId] = useState<string | null>(null);

  const reviewFactory = useMemo(
    () => (reviewFactoryId ? factories.find((f) => f.id === reviewFactoryId) || null : null),
    [reviewFactoryId, factories]
  );

  const showBanner = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 3500);
  };

  // Derived metrics
  const pendingFactories = useMemo(
    () =>
      factories.filter(
        (f) =>
          f.verificationStatus === 'pending' ||
          f.verificationStatus === 'submitted' ||
          f.verificationStatus === 'under_review'
      ),
    [factories]
  );
  const verifiedFactoriesCount = useMemo(
    () => factories.filter((f) => f.verificationStatus === 'verified').length,
    [factories]
  );
  const pendingSuppliers = useMemo(
    () => suppliers.filter((s) => s.verificationStatus === 'pending'),
    [suppliers]
  );
  const verifiedSuppliersCount = useMemo(
    () => suppliers.filter((s) => s.verificationStatus === 'verified').length,
    [suppliers]
  );
  const suspendedUsersCount = useMemo(
    () => profiles.filter((p) => p.accountStatus === 'suspended').length,
    [profiles]
  );
  const totalPendingVerifications = pendingFactories.length + pendingSuppliers.length;

  // Filtered lists
  const filteredFactories = useMemo(() => {
    const q = factorySearch.trim().toLowerCase();
    return factories.filter((f) => {
      const matchesStatus = factoryStatusFilter === 'all' || f.verificationStatus === factoryStatusFilter;
      const matchesQuery =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.district.toLowerCase().includes(q) ||
        (f.industrialArea || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [factories, factorySearch, factoryStatusFilter]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    return suppliers.filter((s) => {
      const matchesStatus = supplierStatusFilter === 'all' || s.verificationStatus === supplierStatusFilter;
      const matchesQuery =
        !q ||
        s.companyName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [suppliers, supplierSearch, supplierStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return profiles.filter((u) => {
      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      const matchesStatus = userStatusFilter === 'all' || u.accountStatus === userStatusFilter;
      const matchesQuery =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.companyName || '').toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [profiles, userSearch, userRoleFilter, userStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const matchesEntity = auditEntityFilter === 'all' || log.entityType === auditEntityFilter;
      const matchesQuery =
        !q ||
        log.action.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q);
      return matchesEntity && matchesQuery;
    });
  }, [auditLogs, auditSearch, auditEntityFilter]);

  // Handlers
  const openVerificationModal = (target: VerificationTarget, status: VerificationStatus) => {
    setVerificationTarget(target);
    setTargetStatus(status);
    setAuditNote(DEFAULT_AUDIT_NOTES[status]);
  };

  const handleConfirmVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationTarget) return;

    if (verificationTarget.kind === 'factory') {
      updateFactoryVerification(verificationTarget.item.id, targetStatus, auditNote);
      showBanner('success', `Factory "${verificationTarget.item.name}" marked as ${targetStatus}.`);
    } else {
      updateSupplierVerification(verificationTarget.item.id, targetStatus, auditNote);
      showBanner('success', `Supplier "${verificationTarget.item.companyName}" marked as ${targetStatus}.`);
    }

    setVerificationTarget(null);
    setAuditNote('');
  };

  const handleUserUpdate = async (
    user: UserProfile,
    updates: { role?: UserRole; accountStatus?: AccountStatus }
  ) => {
    if (currentUser?.id === user.id) {
      if (updates.accountStatus && updates.accountStatus !== 'active') {
        showBanner('error', 'You cannot suspend or deactivate your own active admin account.');
        return;
      }
      if (updates.role && updates.role !== 'admin') {
        showBanner('error', 'You cannot remove admin privileges from your own active session.');
        return;
      }
    }

    setUpdatingUserId(user.id);
    const res = await updateUserProfile(user.id, updates);
    setUpdatingUserId(null);

    if (!res.ok) {
      showBanner('error', res.error || 'Failed to update user account.');
      return;
    }
    if (res.auditLog) {
      appendAuditLog(res.auditLog);
    }
    showBanner('success', `Updated account settings for ${user.fullName}.`);
  };

  const handleRfqStatusChange = (rfq: BuyerRequest, status: BuyerRequest['status']) => {
    updateRfqStatus(rfq.id, status);
    showBanner('success', `RFQ "${rfq.productType}" updated to ${status}.`);
  };

  const handleJobStatusChange = (job: Job, status: Job['status']) => {
    updateJobStatus(job.id, status);
    showBanner('success', `Job "${job.title}" updated to ${status}.`);
  };

  const handleResetData = () => {
    if (window.confirm('Reset all factories, suppliers, RFQs, jobs, and audit logs to the default sample dataset?')) {
      resetToInitialData();
      showBanner('success', 'Database refreshed with default LinkRMG seed dataset.');
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    const result = await login(loginEmail, loginPassword);
    setLoginLoading(false);
    if (!result.ok) {
      setLoginError(result.error || 'Unable to sign in.');
      return;
    }
    if (result.user && result.user.role !== 'admin') {
      setLoginError('This account does not have administrator privileges.');
    }
  };

  // Role gate: require admin role to access governance tools
  if (!currentUser || role !== 'admin') {
    return (
      <div className="bg-surface-muted min-h-screen py-14 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-gray-200 shadow-sm p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rmg-900 text-lime-accent flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-rmg-700">
                Restricted Area
              </span>
              <h1 className="text-xl font-extrabold text-gray-900">
                Admin Console Access Required
              </h1>
            </div>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed">
            {currentUser
              ? `You are currently signed in as ${currentUser.fullName} (${role.toUpperCase()}). Sign in with an authorized administrator account to manage verifications, users, and marketplace governance.`
              : 'Please sign in with an authorized LinkRMG administrator account to access governance, user management, and verification tools.'}
          </p>

          <form onSubmit={handleAdminLogin} className="space-y-3 text-xs">
            {loginError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {loginError}
              </div>
            )}
            <div>
              <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter authorized admin email"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rmg-800"
              />
            </div>
            <div>
              <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rmg-800"
              />
            </div>
            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-rmg-900 hover:bg-rmg-800 text-white font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{loginLoading ? 'Verifying...' : 'Sign In as Admin'}</span>
            </button>
          </form>

          <div className="text-center text-xs text-gray-500">
            <Link to="/" className="font-semibold text-rmg-800 hover:underline">
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'factories', label: 'Factories', icon: Building2, badge: pendingFactories.length || undefined },
    { id: 'suppliers', label: 'Suppliers', icon: Layers, badge: pendingSuppliers.length || undefined },
    { id: 'users', label: 'Users & Roles', icon: Users, badge: profiles.length },
    { id: 'marketplace', label: 'Marketplace', icon: FileText },
    { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
  ];

  const modalEntityName =
    verificationTarget?.kind === 'factory'
      ? verificationTarget.item.name
      : verificationTarget?.item.companyName;

  return (
    <div className="bg-surface-muted min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Admin Header */}
        <div className="bg-rmg-900 text-white rounded-3xl p-6 sm:p-8 shadow-sm border border-rmg-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-lime-accent text-rmg-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs bg-rmg-800 text-lime-accent font-bold px-2.5 py-0.5 rounded-full uppercase">
                  Platform Admin Console
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                    isDbConnected ? 'bg-emerald-900/70 text-emerald-300' : 'bg-amber-900/70 text-amber-200'
                  }`}
                >
                  <Database className="w-3 h-3" />
                  {isDbConnected ? 'SQLite Live Sync' : 'Local Cache Mode'}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold text-white mt-1.5">
                LinkRMG Governance & Operations Center
              </h1>
              <p className="text-xs text-rmg-200 mt-0.5">
                Signed in as {currentUser.fullName} ({currentUser.email}) • {totalPendingVerifications} verification items awaiting review
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleResetData}
              className="px-4 py-2.5 bg-rmg-800 hover:bg-rmg-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 border border-rmg-700 transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-lime-accent" />
              <span>Reset Seed Dataset</span>
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {banner && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
              banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl border border-gray-200 p-2 shadow-sm flex flex-wrap gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                  isActive
                    ? 'bg-rmg-900 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-lime-accent' : 'text-gray-400'}`} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isActive ? 'bg-rmg-800 text-lime-accent' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Registered Users
                </span>
                <div className="text-2xl font-black text-gray-900 mt-1">{profiles.length}</div>
                <span className="text-xs text-gray-500 font-medium">
                  {suspendedUsersCount} suspended
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Factories
                </span>
                <div className="text-2xl font-black text-gray-900 mt-1">{factories.length}</div>
                <span className="text-xs text-emerald-700 font-semibold">
                  {verifiedFactoriesCount} verified
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Suppliers
                </span>
                <div className="text-2xl font-black text-gray-900 mt-1">{suppliers.length}</div>
                <span className="text-xs text-emerald-700 font-semibold">
                  {verifiedSuppliersCount} verified
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Pending Audits
                </span>
                <div className="text-2xl font-black text-amber-600 mt-1">
                  {totalPendingVerifications}
                </div>
                <span className="text-xs text-gray-500 font-medium">
                  {pendingFactories.length}F / {pendingSuppliers.length}S
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Buyer RFQs
                </span>
                <div className="text-2xl font-black text-gray-900 mt-1">{buyerRequests.length}</div>
                <span className="text-xs text-gray-500 font-medium">
                  {quotations.length} quotations
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Jobs & Inquiries
                </span>
                <div className="text-2xl font-black text-gray-900 mt-1">
                  {jobs.length + inquiries.length}
                </div>
                <span className="text-xs text-gray-500 font-medium">
                  {jobs.length} jobs • {inquiries.length} threads
                </span>
              </div>
            </div>

            {/* Action Queues + Recent Audit */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pending Verification Queue */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Pending Verification Queue</h2>
                    <p className="text-xs text-gray-500">
                      Factories and suppliers waiting for compliance review.
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full">
                    {totalPendingVerifications} pending
                  </span>
                </div>

                {totalPendingVerifications === 0 ? (
                  <div className="p-6 text-center bg-surface-muted rounded-xl text-xs text-gray-500">
                    All factories and suppliers have been reviewed.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 text-xs">
                    {pendingFactories.map((fac) => (
                      <div key={fac.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-gray-900">{fac.name}</div>
                          <div className="text-gray-500">
                            Factory • {fac.district} • {fac.certifications.length} certs
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openVerificationModal({ kind: 'factory', item: fac }, 'verified')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                          >
                            Verify
                          </button>
                          <button
                            onClick={() => setActiveTab('factories')}
                            className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                    {pendingSuppliers.map((sup) => (
                      <div key={sup.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-gray-900">{sup.companyName}</div>
                          <div className="text-gray-500">
                            Supplier • {sup.category} • {sup.district}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openVerificationModal({ kind: 'supplier', item: sup }, 'verified')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                          >
                            Verify
                          </button>
                          <button
                            onClick={() => setActiveTab('suppliers')}
                            className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Audit Activity */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Recent Governance Activity</h2>
                    <p className="text-xs text-gray-500">Latest logged actions across the platform.</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('audit')}
                    className="text-xs font-bold text-rmg-800 hover:underline"
                  >
                    View all →
                  </button>
                </div>

                <div className="divide-y divide-gray-100 text-xs">
                  {auditLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-gray-900">{log.action}</div>
                        <div className="text-gray-500 line-clamp-1">{log.details}</div>
                      </div>
                      <span className="text-[11px] text-gray-400 shrink-0">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                  ))}
                  {auditLogs.length === 0 && (
                    <div className="p-6 text-center text-gray-500">No audit logs recorded yet.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FACTORIES VERIFICATION */}
        {activeTab === 'factories' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-emerald-700" />
                  <span>Factory Verification & Compliance Queue</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Review uploaded certifications, workforce data, and audit scores before granting verified status.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={factorySearch}
                    onChange={(e) => setFactorySearch(e.target.value)}
                    placeholder="Search factory or district..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rmg-800"
                  />
                </div>
                <select
                  value={factoryStatusFilter}
                  onChange={(e) => setFactoryStatusFilter(e.target.value as 'all' | VerificationStatus)}
                  className="px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="under_review">Under Review</option>
                  <option value="pending">Pending</option>
                  <option value="needs_correction">Changes Requested</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="p-3 font-bold text-gray-700">Factory & Location</th>
                    <th className="p-3 font-bold text-gray-700">Audit Score</th>
                    <th className="p-3 font-bold text-gray-700">Certifications</th>
                    <th className="p-3 font-bold text-gray-700">Status</th>
                    <th className="p-3 font-bold text-gray-700 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredFactories.map((fac) => (
                    <tr key={fac.id} className="hover:bg-gray-50">
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <strong className="text-gray-900 font-bold text-sm">{fac.name}</strong>
                          <Link
                            to={`/factories/${fac.slug}`}
                            className="text-rmg-700 hover:text-rmg-900"
                            title="Open factory profile"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                        <span className="text-gray-500">
                          {fac.district} • {fac.totalWorkers.toLocaleString()} workers •{' '}
                          {fac.manufacturingTypes.join(', ')}
                        </span>
                      </td>
                      <td className="p-3">
                        <ComplianceScoreBadge score={fac.complianceScore} />
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {fac.certifications.length > 0 ? (
                            fac.certifications.map((c) => {
                              const exp = getCertificationExpiryInfo(c.expiryDate);
                              const isAlert = exp.status === 'Expired' || exp.status === 'Expiring Soon';
                              return (
                                <span
                                  key={c.id}
                                  className={`text-[10px] px-2 py-0.5 rounded font-medium border ${
                                    isAlert
                                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                                      : c.verificationStatus === 'verified'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-gray-100 text-gray-800 border-gray-200'
                                  }`}
                                >
                                  {c.certificationName || c.certificationType}
                                  {isAlert ? ` (${exp.status})` : ''}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-gray-400">None submitted</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <VerificationBadge status={fac.verificationStatus} size="sm" />
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setReviewFactoryId(fac.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rmg-900 hover:bg-rmg-800 text-white font-bold"
                          >
                            Review Docs
                          </button>
                          {fac.verificationStatus !== 'verified' && (
                            <button
                              onClick={() => openVerificationModal({ kind: 'factory', item: fac }, 'verified')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1 shadow-sm"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>
                          )}
                          {fac.verificationStatus !== 'needs_correction' && (
                            <button
                              onClick={() =>
                                openVerificationModal({ kind: 'factory', item: fac }, 'needs_correction')
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-sky-100 text-sky-800 hover:bg-sky-200 font-bold flex items-center gap-1"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Correction</span>
                            </button>
                          )}
                          {fac.verificationStatus !== 'rejected' && (
                            <button
                              onClick={() => openVerificationModal({ kind: 'factory', item: fac }, 'rejected')}
                              className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-rose-600 hover:bg-rose-50 font-bold"
                              title="Reject profile"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredFactories.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">
                        No factories match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: SUPPLIERS VERIFICATION */}
        {activeTab === 'suppliers' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-700" />
                  <span>Supplier & Mill Verification Queue</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Verify fabric mills, trims & accessories suppliers, and testing laboratories.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    placeholder="Search supplier or category..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rmg-800"
                  />
                </div>
                <select
                  value={supplierStatusFilter}
                  onChange={(e) => setSupplierStatusFilter(e.target.value as 'all' | VerificationStatus)}
                  className="px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="verified">Verified</option>
                  <option value="needs_correction">Needs Correction</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="p-3 font-bold text-gray-700">Supplier Company</th>
                    <th className="p-3 font-bold text-gray-700">Category & Catalog</th>
                    <th className="p-3 font-bold text-gray-700">Contact</th>
                    <th className="p-3 font-bold text-gray-700">Status</th>
                    <th className="p-3 font-bold text-gray-700 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredSuppliers.map((sup) => (
                    <tr key={sup.id} className="hover:bg-gray-50">
                      <td className="p-3">
                        <strong className="text-gray-900 font-bold text-sm block">{sup.companyName}</strong>
                        <span className="text-gray-500">{sup.district}, Bangladesh</span>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-gray-800">{sup.category}</div>
                        <span className="text-gray-500">{sup.products.length} catalog items</span>
                      </td>
                      <td className="p-3 text-gray-600">
                        <div>{sup.contactEmail}</div>
                        <div className="text-gray-400">{sup.contactPhone}</div>
                      </td>
                      <td className="p-3">
                        <VerificationBadge status={sup.verificationStatus} size="sm" />
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {sup.verificationStatus !== 'verified' && (
                            <button
                              onClick={() => openVerificationModal({ kind: 'supplier', item: sup }, 'verified')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1 shadow-sm"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>
                          )}
                          {sup.verificationStatus !== 'needs_correction' && (
                            <button
                              onClick={() =>
                                openVerificationModal({ kind: 'supplier', item: sup }, 'needs_correction')
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-sky-100 text-sky-800 hover:bg-sky-200 font-bold flex items-center gap-1"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Correction</span>
                            </button>
                          )}
                          {sup.verificationStatus !== 'rejected' && (
                            <button
                              onClick={() => openVerificationModal({ kind: 'supplier', item: sup }, 'rejected')}
                              className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-rose-600 hover:bg-rose-50 font-bold"
                              title="Reject supplier"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredSuppliers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">
                        No suppliers match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: USERS & ROLES */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-700" />
                  <span>User Accounts & Role Governance</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Manage registered user roles, activate pending profiles, or suspend accounts.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, company..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rmg-800"
                  />
                </div>
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as 'all' | UserRole)}
                  className="px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                >
                  <option value="all">All Roles</option>
                  <option value="buyer">Buyer</option>
                  <option value="factory">Factory</option>
                  <option value="supplier">Supplier</option>
                  <option value="professional">Professional</option>
                  <option value="admin">Admin</option>
                </select>
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value as 'all' | AccountStatus)}
                  className="px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="p-3 font-bold text-gray-700">User & Company</th>
                    <th className="p-3 font-bold text-gray-700">Role</th>
                    <th className="p-3 font-bold text-gray-700">Account Status</th>
                    <th className="p-3 font-bold text-gray-700">Joined</th>
                    <th className="p-3 font-bold text-gray-700 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredUsers.map((user) => {
                    const isSelf = user.id === currentUser.id;
                    const isBusy = updatingUserId === user.id;
                    return (
                      <tr key={user.id} className="hover:bg-gray-50">
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <strong className="text-gray-900 font-bold text-sm">{user.fullName}</strong>
                            {isSelf && (
                              <span className="text-[10px] bg-rmg-100 text-rmg-800 font-bold px-2 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-gray-500">{user.email}</div>
                          {user.companyName && (
                            <div className="text-gray-400 text-[11px]">{user.companyName}</div>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                ROLE_BADGE_STYLES[user.role]
                              }`}
                            >
                              {user.role}
                            </span>
                            <select
                              disabled={isSelf || isBusy}
                              value={user.role}
                              onChange={(e) =>
                                handleUserUpdate(user, { role: e.target.value as UserRole })
                              }
                              className="px-2 py-1 rounded-lg border border-gray-200 bg-white text-xs disabled:opacity-50"
                              aria-label={`Change role for ${user.fullName}`}
                            >
                              <option value="buyer">buyer</option>
                              <option value="factory">factory</option>
                              <option value="supplier">supplier</option>
                              <option value="professional">professional</option>
                              <option value="admin">admin</option>
                            </select>
                          </div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${
                              ACCOUNT_STATUS_STYLES[user.accountStatus]
                            }`}
                          >
                            {user.accountStatus}
                          </span>
                        </td>
                        <td className="p-3 text-gray-500">{formatDate(user.createdAt)}</td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {user.accountStatus !== 'active' && (
                              <button
                                disabled={isBusy}
                                onClick={() => handleUserUpdate(user, { accountStatus: 'active' })}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1 disabled:opacity-50"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </button>
                            )}
                            {user.accountStatus !== 'suspended' && (
                              <button
                                disabled={isSelf || isBusy}
                                onClick={() => handleUserUpdate(user, { accountStatus: 'suspended' })}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold flex items-center gap-1 disabled:opacity-40"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Suspend</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">
                        No users match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: MARKETPLACE OVERSIGHT */}
        {activeTab === 'marketplace' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Marketplace & Content Oversight</h2>
                <p className="text-xs text-gray-500">
                  Moderate active buyer RFQs, RMG job postings, and inspect B2B inquiries.
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-surface-muted p-1 rounded-xl text-xs">
                <button
                  onClick={() => setMarketplaceSection('rfqs')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 ${
                    marketplaceSection === 'rfqs'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>RFQs ({buyerRequests.length})</span>
                </button>
                <button
                  onClick={() => setMarketplaceSection('jobs')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 ${
                    marketplaceSection === 'jobs'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Jobs ({jobs.length})</span>
                </button>
                <button
                  onClick={() => setMarketplaceSection('inquiries')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 ${
                    marketplaceSection === 'inquiries'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Inquiries ({inquiries.length})</span>
                </button>
              </div>
            </div>

            {marketplaceSection === 'rfqs' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="p-3 font-bold text-gray-700">Buyer & Product</th>
                      <th className="p-3 font-bold text-gray-700">Volume & Target</th>
                      <th className="p-3 font-bold text-gray-700">Destination</th>
                      <th className="p-3 font-bold text-gray-700">Quotes</th>
                      <th className="p-3 font-bold text-gray-700 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {buyerRequests.map((rfq) => (
                      <tr key={rfq.id} className="hover:bg-gray-50">
                        <td className="p-3">
                          <strong className="text-gray-900 font-bold block">{rfq.productType}</strong>
                          <span className="text-gray-500">
                            {rfq.buyerCompany} ({rfq.buyerName})
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-gray-900">
                            {rfq.quantity.toLocaleString()} {rfq.unit}
                          </div>
                          {rfq.targetPrice && (
                            <span className="text-gray-500">
                              Target {formatCurrency(rfq.targetPrice, rfq.currency)}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-gray-600">
                          <div>{rfq.destinationMarket}</div>
                          <div className="text-gray-400">Due {formatDate(rfq.deliveryDate)}</div>
                        </td>
                        <td className="p-3 font-semibold text-gray-700">
                          {rfq.quotationCount || 0} quotes
                        </td>
                        <td className="p-3 text-right">
                          <select
                            value={rfq.status}
                            onChange={(e) =>
                              handleRfqStatusChange(rfq, e.target.value as BuyerRequest['status'])
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold"
                          >
                            <option value="open">open</option>
                            <option value="under_review">under_review</option>
                            <option value="awarded">awarded</option>
                            <option value="closed">closed</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {marketplaceSection === 'jobs' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="p-3 font-bold text-gray-700">Role & Company</th>
                      <th className="p-3 font-bold text-gray-700">Department & Location</th>
                      <th className="p-3 font-bold text-gray-700">Applications</th>
                      <th className="p-3 font-bold text-gray-700">Deadline</th>
                      <th className="p-3 font-bold text-gray-700 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {jobs.map((job) => {
                      const appCount = applications.filter((a) => a.jobId === job.id).length;
                      return (
                        <tr key={job.id} className="hover:bg-gray-50">
                          <td className="p-3">
                            <strong className="text-gray-900 font-bold block">{job.title}</strong>
                            <span className="text-gray-500">{job.companyName}</span>
                          </td>
                          <td className="p-3 text-gray-600">
                            <div>{job.department}</div>
                            <div className="text-gray-400">{job.location}</div>
                          </td>
                          <td className="p-3 font-semibold text-gray-700">{appCount}</td>
                          <td className="p-3 text-gray-500">{formatDate(job.deadline)}</td>
                          <td className="p-3 text-right">
                            <select
                              value={job.status}
                              onChange={(e) =>
                                handleJobStatusChange(job, e.target.value as Job['status'])
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold"
                            >
                              <option value="active">active</option>
                              <option value="closed">closed</option>
                              <option value="draft">draft</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {marketplaceSection === 'inquiries' && (
              <div className="divide-y divide-gray-100 text-xs">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-gray-900">{inq.subject}</div>
                      <div className="text-gray-500">
                        From: {inq.senderName} ({inq.senderCompany || inq.senderEmail}) →{' '}
                        {inq.factoryName || inq.supplierName || inq.recipientId}
                      </div>
                      <p className="text-gray-600 mt-1 line-clamp-2">{inq.message}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-semibold capitalize">
                        {inq.status.replace('_', ' ')}
                      </span>
                      <div className="text-[11px] text-gray-400">{formatDate(inq.createdAt)}</div>
                    </div>
                  </div>
                ))}
                {inquiries.length === 0 && (
                  <div className="p-8 text-center text-gray-500">No inquiries recorded.</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Platform Security & Audit Logs</h2>
                <p className="text-xs text-gray-500">
                  Immutable record of administrative verifications, user updates, and marketplace actions.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Search logs..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rmg-800"
                  />
                </div>
                <select
                  value={auditEntityFilter}
                  onChange={(e) => setAuditEntityFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                >
                  <option value="all">All Entities</option>
                  <option value="factory">Factory</option>
                  <option value="certification">Certification</option>
                  <option value="document">Document</option>
                  <option value="supplier">Supplier</option>
                  <option value="user">User</option>
                  <option value="rfq">RFQ</option>
                  <option value="job">Job</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-gray-100 text-xs">
              {filteredAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">{log.action}</span>
                      <span className="text-[10px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded uppercase font-semibold">
                        {log.entityType}
                      </span>
                    </div>
                    <p className="text-gray-600 mt-0.5">{log.details}</p>
                  </div>

                  <div className="text-right shrink-0 text-gray-400 text-[11px]">
                    <div>By: {log.actorName}</div>
                    <div>{formatDate(log.createdAt)}</div>
                  </div>
                </div>
              ))}
              {filteredAuditLogs.length === 0 && (
                <div className="p-8 text-center text-gray-500">No matching audit logs found.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Detailed Factory Document & Certification Review Modal */}
      <FactoryReviewModal
        factory={reviewFactory}
        onClose={() => setReviewFactoryId(null)}
        onVerifyFactory={(factoryId, status, remarks) => {
          updateFactoryVerification(factoryId, status, remarks);
          showBanner('success', `Factory status updated to ${status.replace('_', ' ')}.`);
        }}
        onVerifyCertification={async (factoryId, certId, status, remarks) => {
          await verifyCertification(factoryId, certId, status, remarks);
          showBanner('success', `Certification marked as ${status.replace('_', ' ')}.`);
        }}
        onVerifyDocument={async (factoryId, docId, status, remarks) => {
          await verifyFactoryDocument(factoryId, docId, status, remarks);
          showBanner('success', `Document marked as ${status.replace('_', ' ')}.`);
        }}
      />

      {/* Shared Verification Action Modal */}
      <Modal
        isOpen={!!verificationTarget}
        onClose={() => setVerificationTarget(null)}
        title={`Set Status: ${targetStatus.toUpperCase()} for ${modalEntityName || ''}`}
        description="Recorded in the permanent audit log. An automated notification will be sent to the profile owner."
        maxWidth="md"
      >
        <form onSubmit={handleConfirmVerification} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-gray-700 uppercase tracking-wider mb-1">
              Audit Notes & Reason for Decision
            </label>
            <textarea
              required
              rows={4}
              value={auditNote}
              onChange={(e) => setAuditNote(e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-200 text-xs leading-relaxed"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setVerificationTarget(null)}
              className="px-4 py-2 rounded-xl font-semibold text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl font-bold bg-rmg-900 text-white hover:bg-rmg-800 text-xs shadow-sm"
            >
              Confirm Status Update
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
