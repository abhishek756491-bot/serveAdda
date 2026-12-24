import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/useAuth';

const formatDate = (iso = '') => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const slugifyText = (val = '') =>
  val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const AdminDashboard = () => {
  const { user, logout } = useAuth();

  const [activeNav, setActiveNav] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [toast, setToast] = useState({ type: '', text: '' });

  // Live Cross-Tenant Platform Data
  const [kpis, setKpis] = useState({
    global_gmv: 0,
    collected_revenue: 0,
    pending_revenue: 0,
    saas_mrr: 0,
    total_tenants: 0,
    active_tenants: 0,
    pending_tenants: 0,
    suspended_tenants: 0,
    total_users: 0,
    total_customers: 0,
    total_hosts: 0,
    total_bookings: 0,
    pending_bookings: 0,
    in_progress_bookings: 0,
    completed_bookings: 0,
    cancelled_bookings: 0,
    total_services: 0,
    total_categories: 0,
    total_reviews: 0,
    avg_rating: 0,
  });
  const [tenants, setTenants] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reviews, setReviews] = useState([]);

  // Search & Filters
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantStatusFilter, setTenantStatusFilter] = useState('ALL');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [reviewStarFilter, setReviewStarFilter] = useState('ALL');

  // Modals & Forms
  const [inspectTenant, setInspectTenant] = useState(null);
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [onboardForm, setOnboardForm] = useState({
    agency_name: '',
    tenant_slug: '',
    city: 'Muzaffarpur, Bihar',
    owner_name: '',
    email: '',
    password: '',
    plan: 'PRO',
  });
  const [onboarding, setOnboarding] = useState(false);

  // Category CRUD Form
  const [editingCatId, setEditingCatId] = useState(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    if (!toast.text) return;
    const t = setTimeout(() => setToast({ type: '', text: '' }), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchPlatformData = useCallback(async () => {
    try {
      const res = await api.get('superadmin/overview/');
      setKpis(res.data.kpis || {});
      setTenants(res.data.tenants || []);
      setUsersList(res.data.users || []);
      setBookings(res.data.bookings || []);
      setCategories(res.data.categories || []);
      setReviews(res.data.reviews || []);
    } catch (err) {
      const msg = err.response?.data?.detail || 'Unable to load Super Admin data. Ensure you are logged in as Super Admin.';
      setToast({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPlatformData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPlatformData]);

  // ==================== TENANT ACTIONS ====================
  const handleTenantAction = async (tenantId, payload, successText) => {
    setBusyKey(`tenant-${tenantId}`);
    try {
      await api.patch(`superadmin/tenants/${tenantId}/`, payload);
      setToast({ type: 'success', text: successText });
      await fetchPlatformData();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.detail || 'Failed to update agency.' });
    } finally {
      setBusyKey('');
    }
  };

  const handleOnboardAgency = async (e) => {
    e.preventDefault();
    setOnboarding(true);
    try {
      await api.post('register/host/', onboardForm);
      setToast({
        type: 'success',
        text: `Agency "${onboardForm.agency_name}" onboarded with slug "${onboardForm.tenant_slug}".`,
      });
      setShowOnboardModal(false);
      setOnboardForm({
        agency_name: '',
        tenant_slug: '',
        city: 'Muzaffarpur, Bihar',
        owner_name: '',
        email: '',
        password: '',
        plan: 'PRO',
      });
      await fetchPlatformData();
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to onboard agency. Check email or slug uniqueness.',
      });
    } finally {
      setOnboarding(false);
    }
  };

  // ==================== USER ACTIONS ====================
  const handleToggleUserActive = async (targetUser) => {
    setBusyKey(`user-${targetUser.id}`);
    try {
      await api.patch(`superadmin/users/${targetUser.id}/`, { is_active: !targetUser.is_active });
      setToast({
        type: 'success',
        text: targetUser.is_active
          ? `User ${targetUser.email} suspended.`
          : `User ${targetUser.email} reactivated.`,
      });
      await fetchPlatformData();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.detail || 'Could not update user status.' });
    } finally {
      setBusyKey('');
    }
  };

  // ==================== BOOKING OVERRIDE ====================
  const handleBookingStatusOverride = async (bookingId, nextStatus) => {
    setBusyKey(`booking-${bookingId}`);
    try {
      await api.patch(`superadmin/bookings/${bookingId}/`, { status: nextStatus });
      setToast({ type: 'success', text: `Booking #BK-${bookingId} overridden to ${nextStatus}.` });
      await fetchPlatformData();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.detail || 'Failed to override booking.' });
    } finally {
      setBusyKey('');
    }
  };

  // ==================== CATEGORY CRUD ====================
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      if (editingCatId) {
        await api.patch(`superadmin/categories/${editingCatId}/`, {
          name: catName.trim(),
          description: catDesc.trim(),
        });
        setToast({ type: 'success', text: `Category "${catName}" updated.` });
      } else {
        await api.post('superadmin/categories/', {
          name: catName.trim(),
          description: catDesc.trim(),
        });
        setToast({ type: 'success', text: `Category "${catName}" added to global catalog.` });
      }
      setEditingCatId(null);
      setCatName('');
      setCatDesc('');
      await fetchPlatformData();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.detail || 'Failed to save category.' });
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    setBusyKey(`cat-${cat.id}`);
    try {
      await api.delete(`superadmin/categories/${cat.id}/`);
      setToast({ type: 'success', text: `Category "${cat.name}" deleted.` });
      await fetchPlatformData();
    } catch {
      setToast({ type: 'error', text: 'Cannot delete category (it may have active linked services).' });
    } finally {
      setBusyKey('');
    }
  };

  // ==================== REVIEW MODERATION ====================
  const handleDeleteReview = async (rev) => {
    setBusyKey(`rev-${rev.id}`);
    try {
      await api.delete(`superadmin/reviews/${rev.id}/`);
      setToast({ type: 'success', text: `Review for #BK-${rev.booking_id} removed.` });
      await fetchPlatformData();
    } catch {
      setToast({ type: 'error', text: 'Failed to remove review.' });
    } finally {
      setBusyKey('');
    }
  };

  // ==================== REAL CSV REPORT EXPORT ====================
  const handleExportCSV = () => {
    const headers = [
      'Booking ID',
      'Tenant Agency',
      'Customer',
      'Service',
      'Slot Date',
      'Status',
      'Base Price (INR)',
      'GST 18% (INR)',
      'Total Bill (INR)',
      'Paid',
    ];
    const rows = bookings.map((b) => [
      `BK-${b.id}`,
      `"${(b.tenant_name || '').replace(/"/g, '""')}"`,
      `"${(b.customer_name || '').replace(/"/g, '""')}"`,
      `"${(b.service_name || '').replace(/"/g, '""')}"`,
      b.slot_date || '',
      b.status || '',
      b.base_price,
      b.gst_amount,
      b.total_amount,
      b.is_paid ? 'YES' : 'NO',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `serveAdda_platform_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast({ type: 'success', text: 'Platform financial & booking ledger exported as CSV.' });
  };

  // ==================== FILTERED LISTS ====================
  const filteredTenants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    return tenants.filter((t) => {
      const matchQ =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        (t.city || '').toLowerCase().includes(q) ||
        (t.owner_email || '').toLowerCase().includes(q);
      const matchS = tenantStatusFilter === 'ALL' || t.status === tenantStatusFilter;
      return matchQ && matchS;
    });
  }, [tenants, tenantSearch, tenantStatusFilter]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchQ =
        !q ||
        `#bk-${b.id}`.includes(q) ||
        String(b.id).includes(q) ||
        (b.customer_name || '').toLowerCase().includes(q) ||
        (b.service_name || '').toLowerCase().includes(q) ||
        (b.tenant_name || '').toLowerCase().includes(q);
      const matchS =
        bookingStatusFilter === 'ALL' ||
        b.status === bookingStatusFilter ||
        b.raw_status === bookingStatusFilter;
      return matchQ && matchS;
    });
  }, [bookings, bookingSearch, bookingStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      const matchQ =
        !q ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.tenant_slug || '').toLowerCase().includes(q);
      const matchR = userRoleFilter === 'ALL' || u.role === userRoleFilter;
      return matchQ && matchR;
    });
  }, [usersList, userSearch, userRoleFilter]);

  const filteredReviews = useMemo(() => {
    if (reviewStarFilter === 'ALL') return reviews;
    return reviews.filter((r) => String(r.rating) === String(reviewStarFilter));
  }, [reviews, reviewStarFilter]);

  const pendingTenantsList = useMemo(() => tenants.filter((t) => t.status === 'PENDING'), [tenants]);
  const topTenantsByGMV = useMemo(
    () => [...tenants].sort((a, b) => Number(b.gmv) - Number(a.gmv)).slice(0, 5),
    [tenants]
  );

  const getStatusPill = (st = '') => {
    const s = st.toUpperCase();
    if (s === 'ACTIVE' || s === 'PAID' || s === 'COMPLETED')
      return { bg: '#ECFDF5', color: '#059669', border: '#A7F3D0' };
    if (s === 'CONFIRMED' || s === 'IN_PROGRESS' || s === 'IN-PROGRESS')
      return { bg: '#E6F6F3', color: '#0F766E', border: '#C7D2FE' };
    if (s === 'PENDING') return { bg: '#FFFBEB', color: '#D97706', border: '#FDE68A' };
    return { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA' };
  };

  const sidebarItems = [
    { id: 'overview', label: 'Executive Overview', icon: '📊' },
    {
      id: 'tenants',
      label: 'Host Agencies (Tenants)',
      icon: '🏢',
      badge: kpis.pending_tenants > 0 ? `${kpis.pending_tenants} New` : null,
    },
    { id: 'bookings', label: 'Global Bookings Ledger', icon: '📋' },
    { id: 'users', label: 'Users & Access Control', icon: '👥' },
    { id: 'categories', label: 'Master Categories', icon: '🗂️' },
    { id: 'finance', label: 'Finance & Moderation', icon: '🛡️' },
  ];

  const totalPipeline = Math.max(1, kpis.total_bookings);
  const pipelineSegments = [
    { label: 'Completed / Paid', count: kpis.completed_bookings, color: '#10B981' },
    { label: 'Active / Confirmed', count: kpis.in_progress_bookings, color: '#0F766E' },
    { label: 'Pending Action', count: kpis.pending_bookings, color: '#F59E0B' },
    { label: 'Cancelled', count: kpis.cancelled_bookings, color: '#EF4444' },
  ];

  return (
    <div className="sa-admin-shell">
      <style>{`
        .sa-admin-shell {
          display: flex;
          min-height: 100vh;
          background: #F3F5FA;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          color: #0F172A;
        }
        @keyframes fadeSlide {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes popModal {
          from { opacity: 0; transform: scale(0.95) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes livePulse {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
          70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }

        .adm-sidebar {
          width: 276px;
          flex-shrink: 0;
          background: linear-gradient(180deg, #070B14 0%, #111827 55%, #1E1B4B 100%);
          color: #E2E8F0;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 22px 16px;
          position: sticky;
          top: 0;
          height: 100vh;
        }
        @media (max-width: 991px) {
          .sa-admin-shell { flex-direction: column; }
          .adm-sidebar { width: 100%; height: auto; position: static; }
        }

        .adm-brand {
          background: linear-gradient(135deg, #FFFFFF, #E6F6F3);
          color: #0F172A;
          border-radius: 14px;
          padding: 13px 16px;
          font-weight: 800;
          letter-spacing: 0.7px;
          text-align: center;
          box-shadow: 0 10px 26px rgba(0, 0, 0, 0.3);
        }

        .adm-nav-btn {
          width: 100%;
          border: none;
          background: transparent;
          color: #94A3B8;
          text-align: left;
          padding: 11px 14px;
          border-radius: 12px;
          font-weight: 600;
          font-size: 13.5px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          transition: all 0.2s ease;
          margin-bottom: 4px;
        }
        .adm-nav-btn:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
        .adm-nav-btn.active {
          background: linear-gradient(135deg, #0F766E, #0D9488);
          color: #fff;
          box-shadow: 0 8px 20px -6px rgba(99, 102, 241, 0.7);
        }

        .adm-main { flex-grow: 1; min-width: 0; display: flex; flex-direction: column; }
        .adm-topbar {
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(15, 23, 42, 0.08);
          padding: 15px 28px;
          position: sticky;
          top: 0;
          z-index: 1010;
        }

        .adm-kpi {
          background: #fff;
          border-radius: 20px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          padding: 18px 20px;
          position: relative;
          overflow: hidden;
          transition: all 0.22s ease;
          animation: fadeSlide 0.35s ease both;
        }
        .adm-kpi:hover {
          transform: translateY(-3px);
          box-shadow: 0 16px 32px -14px rgba(15, 23, 42, 0.14);
        }
        .adm-kpi-bar { position: absolute; top: 0; left: 0; width: 100%; height: 4px; }

        .adm-panel {
          background: #fff;
          border-radius: 22px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          box-shadow: 0 10px 26px -16px rgba(15, 23, 42, 0.1);
          animation: fadeSlide 0.4s ease both;
        }

        .btn-adm-grad {
          background: linear-gradient(135deg, #0F766E, #0D9488);
          color: #fff;
          border: none;
          border-radius: 11px;
          font-weight: 600;
          padding: 9px 16px;
          box-shadow: 0 8px 18px -6px rgba(99, 102, 241, 0.55);
          transition: all 0.2s ease;
        }
        .btn-adm-grad:hover:not(:disabled) { transform: translateY(-1px); color: #fff; }
        .btn-adm-grad:disabled { opacity: 0.6; }

        .live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10B981;
          display: inline-block;
          animation: livePulse 2s infinite;
        }

        .adm-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.65);
          backdrop-filter: blur(6px);
          z-index: 1070;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .adm-modal {
          width: 100%;
          max-width: 600px;
          max-height: 88vh;
          overflow-y: auto;
          background: #fff;
          border-radius: 24px;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.35);
          animation: popModal 0.22s ease;
        }

        .adm-toast {
          position: fixed;
          bottom: 22px;
          right: 22px;
          z-index: 1090;
          max-width: 440px;
          border-radius: 14px;
          padding: 14px 18px;
          color: #fff;
          box-shadow: 0 18px 36px rgba(0, 0, 0, 0.3);
          animation: fadeSlide 0.22s ease;
        }
      `}</style>

      {/* ==================== LEFT EXECUTIVE SIDEBAR ==================== */}
      <aside className="adm-sidebar">
        <div>
          <div className="adm-brand mb-3">
            SERVEADDA <span style={{ color: '#0F766E' }}>CORE</span>
          </div>

          <div
            className="rounded-3 p-3 mb-4 small"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            <div className="text-secondary text-uppercase fw-bold" style={{ fontSize: 10.5, letterSpacing: 0.7 }}>
              Global Platform Control
            </div>
            <div className="d-flex align-items-center gap-2 mt-1">
              <span className="live-dot" />
              <span className="fw-semibold text-white" style={{ fontSize: 12 }}>
                {kpis.active_tenants} Active Agencies Live
              </span>
            </div>
          </div>

          <nav>
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id)}
                className={`adm-nav-btn ${activeNav === item.id ? 'active' : ''}`}
              >
                <span className="d-flex align-items-center gap-2">
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="badge bg-warning text-dark rounded-pill" style={{ fontSize: 10 }}>
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-3 border-top border-secondary border-opacity-25">
          <div className="small text-white fw-semibold text-truncate">Super Admin</div>
          <div className="small text-secondary mb-2 text-truncate">{user?.email || 'admin@serveadda.com'}</div>
          <button
            onClick={logout}
            className="btn btn-sm w-100 text-start text-light rounded-3 py-2 px-3"
            style={{ background: 'rgba(239, 68, 68, 0.16)', border: '1px solid rgba(239, 68, 68, 0.35)' }}
          >
            ← Logout Super Admin
          </button>
        </div>
      </aside>

      {/* ==================== RIGHT MAIN WORKSPACE ==================== */}
      <div className="adm-main">
        <header className="adm-topbar d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h5 className="fw-bold mb-0">serveAdda — Super Admin Command Center</h5>
            <small className="text-muted">Cross-Tenant SaaS Governance, Finance & Real-Time Operations</small>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              onClick={fetchPlatformData}
              className="btn btn-sm bg-white border rounded-3 px-3 py-2 fw-semibold"
            >
              ↻ Refresh Live Data
            </button>
            <button
              onClick={handleExportCSV}
              className="btn btn-sm bg-white border rounded-3 px-3 py-2 fw-semibold"
            >
              ↓ Export CSV Ledger
            </button>
            <button
              onClick={() => setShowOnboardModal(true)}
              className="btn-adm-grad btn-sm"
            >
              + Onboard Agency
            </button>
          </div>
        </header>

        <div className="p-3 p-lg-4">
          {loading ? (
            <div className="adm-panel p-5 text-center text-muted">
              Syncing cross-tenant platform telemetry...
            </div>
          ) : (
            <>
              {/* ==================== 1. EXECUTIVE OVERVIEW ==================== */}
              {activeNav === 'overview' && (
                <div className="d-flex flex-column gap-4">
                  {/* TOP 6 KPI CARDS */}
                  <div className="row g-3">
                    <div className="col-sm-6 col-xl-4">
                      <div className="adm-kpi">
                        <div className="adm-kpi-bar" style={{ background: 'linear-gradient(90deg, #10B981, #059669)' }} />
                        <div className="small fw-bold text-secondary text-uppercase mb-1" style={{ fontSize: 11 }}>
                          Gross Merchandise Value (GMV)
                        </div>
                        <div className="d-flex align-items-baseline justify-content-between">
                          <span className="fs-2 fw-bold text-success">
                            ₹{Number(kpis.global_gmv || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </span>
                          <span className="small text-muted">
                            Collected: ₹{Number(kpis.collected_revenue || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-sm-6 col-xl-4">
                      <div className="adm-kpi">
                        <div className="adm-kpi-bar" style={{ background: 'linear-gradient(90deg, #0F766E, #0D9488)' }} />
                        <div className="small fw-bold text-secondary text-uppercase mb-1" style={{ fontSize: 11 }}>
                          SaaS Monthly Recurring Revenue (MRR)
                        </div>
                        <div className="d-flex align-items-baseline justify-content-between">
                          <span className="fs-2 fw-bold" style={{ color: '#0F766E' }}>
                            ₹{Number(kpis.saas_mrr || 0).toLocaleString('en-IN')}
                          </span>
                          <span className="badge rounded-pill bg-primary-subtle text-primary">
                            {kpis.active_tenants} Active Plans
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-sm-6 col-xl-4">
                      <div className="adm-kpi" style={{ cursor: 'pointer' }} onClick={() => setActiveNav('tenants')}>
                        <div className="adm-kpi-bar" style={{ background: 'linear-gradient(90deg, #06B6D4, #3B82F6)' }} />
                        <div className="small fw-bold text-secondary text-uppercase mb-1" style={{ fontSize: 11 }}>
                          Registered Host Agencies (Tenants)
                        </div>
                        <div className="d-flex align-items-baseline justify-content-between">
                          <span className="fs-2 fw-bold">{kpis.total_tenants}</span>
                          <span className="small">
                            <span className="text-success fw-semibold">{kpis.active_tenants} Active</span> •{' '}
                            <span className="text-warning-emphasis fw-semibold">{kpis.pending_tenants} Pending</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-sm-6 col-xl-4">
                      <div className="adm-kpi" style={{ cursor: 'pointer' }} onClick={() => setActiveNav('bookings')}>
                        <div className="adm-kpi-bar" style={{ background: 'linear-gradient(90deg, #F59E0B, #EA580C)' }} />
                        <div className="small fw-bold text-secondary text-uppercase mb-1" style={{ fontSize: 11 }}>
                          Global Bookings Volume
                        </div>
                        <div className="d-flex align-items-baseline justify-content-between">
                          <span className="fs-2 fw-bold">{kpis.total_bookings}</span>
                          <span className="small text-muted">
                            {kpis.completed_bookings} Completed • {kpis.pending_bookings} Pending
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-sm-6 col-xl-4">
                      <div className="adm-kpi" style={{ cursor: 'pointer' }} onClick={() => setActiveNav('users')}>
                        <div className="adm-kpi-bar" style={{ background: 'linear-gradient(90deg, #EC4899, #8B5CF6)' }} />
                        <div className="small fw-bold text-secondary text-uppercase mb-1" style={{ fontSize: 11 }}>
                          Platform Users & Catalog
                        </div>
                        <div className="d-flex align-items-baseline justify-content-between">
                          <span className="fs-2 fw-bold">{kpis.total_users}</span>
                          <span className="small text-muted">
                            {kpis.total_customers} Customers • {kpis.total_services} Services
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-sm-6 col-xl-4">
                      <div className="adm-kpi" style={{ cursor: 'pointer' }} onClick={() => setActiveNav('finance')}>
                        <div className="adm-kpi-bar" style={{ background: 'linear-gradient(90deg, #EAB308, #F59E0B)' }} />
                        <div className="small fw-bold text-secondary text-uppercase mb-1" style={{ fontSize: 11 }}>
                          Platform Service Quality Score
                        </div>
                        <div className="d-flex align-items-baseline justify-content-between">
                          <span className="fs-2 fw-bold">
                            {kpis.avg_rating || '0.0'} <span style={{ color: '#F59E0B' }}>★</span>
                          </span>
                          <span className="small text-muted">{kpis.total_reviews} Verified Reviews</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* PENDING APPROVALS ALERT QUEUE */}
                  {pendingTenantsList.length > 0 && (
                    <div className="adm-panel p-4 border-warning" style={{ borderColor: '#FDE68A', background: '#FFFBEB' }}>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h6 className="fw-bold text-warning-emphasis mb-0">
                          ⚠️ Pending Host Agency Verification Queue ({pendingTenantsList.length})
                        </h6>
                        <button onClick={() => setActiveNav('tenants')} className="btn btn-sm btn-dark rounded-3">
                          Manage All Agencies →
                        </button>
                      </div>
                      <div className="d-flex flex-column gap-2">
                        {pendingTenantsList.map((t) => (
                          <div
                            key={t.id}
                            className="bg-white p-3 rounded-3 border d-flex flex-wrap justify-content-between align-items-center gap-2"
                          >
                            <div>
                              <span className="fw-bold me-2">{t.name}</span>
                              <span className="badge bg-light text-dark border me-2">slug: {t.slug}</span>
                              <small className="text-muted">{t.city} • {t.owner_email || 'Host Partner'}</small>
                            </div>
                            <div className="d-flex gap-2">
                              <button
                                disabled={busyKey === `tenant-${t.id}`}
                                onClick={() => handleTenantAction(t.id, { status: 'ACTIVE' }, `${t.name} approved and activated!`)}
                                className="btn btn-sm btn-success fw-semibold rounded-3 px-3"
                              >
                                Approve ✓
                              </button>
                              <button
                                disabled={busyKey === `tenant-${t.id}`}
                                onClick={() => handleTenantAction(t.id, { status: 'SUSPENDED' }, `${t.name} rejected/suspended.`)}
                                className="btn btn-sm btn-outline-danger rounded-3 px-3"
                              >
                                Reject ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ANALYTICS ROW: BOOKING PIPELINE + TOP TENANTS LEADERBOARD */}
                  <div className="row g-4">
                    <div className="col-lg-6">
                      <div className="adm-panel p-4 h-100">
                        <h6 className="fw-bold text-uppercase small text-secondary mb-3">
                          Global Booking Lifecycle Distribution
                        </h6>

                        <div className="d-flex rounded-pill overflow-hidden mb-4" style={{ height: 14, background: '#E2E8F0' }}>
                          {pipelineSegments.map((seg) => (
                            <div
                              key={seg.label}
                              style={{
                                width: `${(seg.count / totalPipeline) * 100}%`,
                                background: seg.color,
                                transition: 'width 0.4s ease',
                              }}
                              title={`${seg.label}: ${seg.count}`}
                            />
                          ))}
                        </div>

                        <div className="d-flex flex-column gap-3">
                          {pipelineSegments.map((seg) => {
                            const pct = Math.round((seg.count / totalPipeline) * 100);
                            return (
                              <div key={seg.label} className="d-flex align-items-center justify-content-between small">
                                <div className="d-flex align-items-center gap-2">
                                  <span
                                    className="rounded-circle d-inline-block"
                                    style={{ width: 10, height: 10, background: seg.color }}
                                  />
                                  <span className="fw-semibold text-dark">{seg.label}</span>
                                </div>
                                <div>
                                  <span className="fw-bold me-2">{seg.count}</span>
                                  <span className="text-muted">({pct}%)</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="col-lg-6">
                      <div className="adm-panel p-4 h-100">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <h6 className="fw-bold text-uppercase small text-secondary mb-0">
                            Top Performing Agencies by GMV
                          </h6>
                          <button
                            onClick={() => setActiveNav('tenants')}
                            className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                          >
                            View All →
                          </button>
                        </div>

                        {topTenantsByGMV.length === 0 ? (
                          <p className="text-muted small mb-0">No tenants registered yet.</p>
                        ) : (
                          <div className="d-flex flex-column gap-3">
                            {topTenantsByGMV.map((t, idx) => {
                              const maxGmv = Math.max(1, Number(topTenantsByGMV[0]?.gmv || 1));
                              const barPct = Math.round((Number(t.gmv) / maxGmv) * 100);
                              return (
                                <div key={t.id}>
                                  <div className="d-flex justify-content-between align-items-center small mb-1">
                                    <div>
                                      <span className="fw-bold me-2">#{idx + 1} {t.name}</span>
                                      <span className="badge bg-light text-secondary border" style={{ fontSize: 10 }}>
                                        {t.plan}
                                      </span>
                                    </div>
                                    <span className="fw-bold text-success">
                                      ₹{Number(t.gmv).toLocaleString('en-IN')} ({t.bookings_count} orders)
                                    </span>
                                  </div>
                                  <div className="progress rounded-pill" style={{ height: 7 }}>
                                    <div
                                      className="progress-bar"
                                      style={{
                                        width: `${Math.max(4, barPct)}%`,
                                        background: 'linear-gradient(90deg, #0F766E, #10B981)',
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* RECENT GLOBAL BOOKINGS PREVIEW */}
                  <div className="adm-panel p-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h6 className="fw-bold text-uppercase small text-secondary mb-0">
                        Latest Platform Transactions
                      </h6>
                      <button
                        onClick={() => setActiveNav('bookings')}
                        className="btn btn-sm btn-light border rounded-3 fw-semibold"
                      >
                        Open Full Ledger →
                      </button>
                    </div>
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0 small">
                        <thead className="table-light text-uppercase">
                          <tr>
                            <th>Booking</th>
                            <th>Agency</th>
                            <th>Customer</th>
                            <th>Service</th>
                            <th>Bill (Incl. GST)</th>
                            <th className="text-end">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bookings.slice(0, 6).map((b) => {
                            const pill = getStatusPill(b.status);
                            return (
                              <tr key={b.id}>
                                <td className="fw-bold">#BK-{b.id}</td>
                                <td><span className="badge bg-light text-dark border">{b.tenant_name}</span></td>
                                <td>{b.customer_name}</td>
                                <td className="fw-semibold">{b.service_name}</td>
                                <td className="fw-bold text-success">₹{b.total_amount.toFixed(2)}</td>
                                <td className="text-end">
                                  <span
                                    className="badge rounded-pill px-3 py-1"
                                    style={{ background: pill.bg, color: pill.color, border: `1px solid ${pill.border}` }}
                                  >
                                    {b.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== 2. HOST AGENCIES (TENANTS) ==================== */}
              {activeNav === 'tenants' && (
                <div className="adm-panel p-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                    <div>
                      <h5 className="fw-bold mb-0">Host Agencies & Multi-Tenant Governance ({filteredTenants.length})</h5>
                      <small className="text-muted">Approve new agencies, manage SaaS subscription tiers, or suspend accounts</small>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm rounded-3"
                        style={{ width: 230 }}
                        placeholder="Search agency, slug, city..."
                        value={tenantSearch}
                        onChange={(e) => setTenantSearch(e.target.value)}
                      />
                      <select
                        className="form-select form-select-sm rounded-3"
                        style={{ width: 140 }}
                        value={tenantStatusFilter}
                        onChange={(e) => setTenantStatusFilter(e.target.value)}
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">Active</option>
                        <option value="PENDING">Pending</option>
                        <option value="SUSPENDED">Suspended</option>
                      </select>
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead className="table-light small text-uppercase">
                        <tr>
                          <th>Agency & Slug</th>
                          <th>City & Owner</th>
                          <th>Catalog / Orders</th>
                          <th>Agency GMV</th>
                          <th>SaaS Plan</th>
                          <th>Status</th>
                          <th className="text-end">Governance Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTenants.map((t) => {
                          const pill = getStatusPill(t.status);
                          const isBusy = busyKey === `tenant-${t.id}`;
                          return (
                            <tr key={t.id}>
                              <td>
                                <div className="fw-bold">{t.name}</div>
                                <code className="small text-primary">{t.slug}</code>
                              </td>
                              <td className="small">
                                <div className="fw-semibold">{t.city}</div>
                                <span className="text-muted">{t.owner_email || 'No linked host email'}</span>
                              </td>
                              <td className="small">
                                <div>{t.services_count} Services</div>
                                <span className="text-muted">{t.bookings_count} Bookings</span>
                              </td>
                              <td className="fw-bold text-success">
                                ₹{Number(t.gmv).toLocaleString('en-IN')}
                              </td>
                              <td>
                                <select
                                  disabled={isBusy}
                                  className="form-select form-select-sm rounded-3 fw-semibold"
                                  style={{ width: 115 }}
                                  value={t.plan}
                                  onChange={(e) =>
                                    handleTenantAction(
                                      t.id,
                                      { plan: e.target.value },
                                      `${t.name} plan switched to ${e.target.value}.`
                                    )
                                  }
                                >
                                  <option value="FREE">FREE</option>
                                  <option value="STARTER">STARTER</option>
                                  <option value="PRO">PRO</option>
                                </select>
                              </td>
                              <td>
                                <span
                                  className="badge rounded-pill px-3 py-2"
                                  style={{ background: pill.bg, color: pill.color, border: `1px solid ${pill.border}` }}
                                >
                                  {t.status}
                                </span>
                              </td>
                              <td className="text-end">
                                <div className="d-inline-flex gap-1">
                                  <button
                                    onClick={() => setInspectTenant(t)}
                                    className="btn btn-sm btn-light border rounded-3 fw-semibold"
                                  >
                                    Inspect
                                  </button>
                                  {t.status !== 'ACTIVE' ? (
                                    <button
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleTenantAction(t.id, { status: 'ACTIVE' }, `${t.name} is now ACTIVE.`)
                                      }
                                      className="btn btn-sm btn-success rounded-3 fw-semibold"
                                    >
                                      Approve
                                    </button>
                                  ) : (
                                    <button
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleTenantAction(t.id, { status: 'SUSPENDED' }, `${t.name} suspended.`)
                                      }
                                      className="btn btn-sm btn-outline-danger rounded-3 fw-semibold"
                                    >
                                      Suspend
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ==================== 3. GLOBAL BOOKINGS LEDGER ==================== */}
              {activeNav === 'bookings' && (
                <div className="adm-panel p-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                    <div>
                      <h5 className="fw-bold mb-0">Global Bookings & Dispute Control ({filteredBookings.length})</h5>
                      <small className="text-muted">Monitor every order across all agencies with admin override controls</small>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm rounded-3"
                        style={{ width: 220 }}
                        placeholder="Search #BK, service, customer..."
                        value={bookingSearch}
                        onChange={(e) => setBookingSearch(e.target.value)}
                      />
                      <select
                        className="form-select form-select-sm rounded-3"
                        style={{ width: 150 }}
                        value={bookingStatusFilter}
                        onChange={(e) => setBookingStatusFilter(e.target.value)}
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="PENDING">Pending</option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="IN_PROGRESS">In-Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="PAID">Paid</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 small">
                      <thead className="table-light text-uppercase">
                        <tr>
                          <th>Booking ID</th>
                          <th>Agency</th>
                          <th>Customer</th>
                          <th>Service & Slot</th>
                          <th>Total (Incl. GST)</th>
                          <th>Status</th>
                          <th className="text-end">Admin Override</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBookings.map((b) => {
                          const pill = getStatusPill(b.status);
                          const isBusy = busyKey === `booking-${b.id}`;
                          return (
                            <tr key={b.id}>
                              <td className="fw-bold">#BK-{b.id}</td>
                              <td><span className="badge bg-light text-dark border">{b.tenant_name}</span></td>
                              <td>
                                <div className="fw-semibold">{b.customer_name}</div>
                                <span className="text-muted">{b.customer_email || b.address}</span>
                              </td>
                              <td>
                                <div className="fw-semibold">{b.service_name}</div>
                                <span className="text-muted">{b.slot_date || 'Scheduled'} {b.slot_time}</span>
                              </td>
                              <td className="fw-bold text-success">₹{b.total_amount.toFixed(2)}</td>
                              <td>
                                <span
                                  className="badge rounded-pill px-3 py-2"
                                  style={{ background: pill.bg, color: pill.color, border: `1px solid ${pill.border}` }}
                                >
                                  {b.status}
                                </span>
                              </td>
                              <td className="text-end">
                                <select
                                  disabled={isBusy}
                                  className="form-select form-select-sm d-inline-block rounded-3"
                                  style={{ width: 140 }}
                                  value={b.raw_status}
                                  onChange={(e) => handleBookingStatusOverride(b.id, e.target.value)}
                                >
                                  <option value="PENDING">PENDING</option>
                                  <option value="CONFIRMED">CONFIRMED</option>
                                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                                  <option value="COMPLETED">COMPLETED</option>
                                  <option value="CANCELLED">CANCELLED</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ==================== 4. USERS & ACCESS CONTROL ==================== */}
              {activeNav === 'users' && (
                <div className="adm-panel p-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                    <div>
                      <h5 className="fw-bold mb-0">Platform Users & RBAC Directory ({filteredUsers.length})</h5>
                      <small className="text-muted">Manage Customers, Host Partners, and Super Admin accounts</small>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm rounded-3"
                        style={{ width: 220 }}
                        placeholder="Search name, email, tenant..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                      />
                      <select
                        className="form-select form-select-sm rounded-3"
                        style={{ width: 150 }}
                        value={userRoleFilter}
                        onChange={(e) => setUserRoleFilter(e.target.value)}
                      >
                        <option value="ALL">All Roles</option>
                        <option value="CUSTOMER">Customers</option>
                        <option value="HOST">Host Agencies</option>
                        <option value="SUPER_ADMIN">Super Admins</option>
                      </select>
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 small">
                      <thead className="table-light text-uppercase">
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Assigned Tenant</th>
                          <th>Joined</th>
                          <th>Account Status</th>
                          <th className="text-end">Access Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((u) => {
                          const isBusy = busyKey === `user-${u.id}`;
                          const isSelf = u.email === user?.email;
                          return (
                            <tr key={u.id}>
                              <td>
                                <div className="fw-bold">{u.full_name}</div>
                                <span className="text-muted">{u.email}</span>
                              </td>
                              <td>
                                <span
                                  className={`badge rounded-pill px-3 py-1 ${
                                    u.role === 'SUPER_ADMIN'
                                      ? 'bg-dark'
                                      : u.role === 'HOST'
                                      ? 'bg-primary'
                                      : 'bg-light text-dark border'
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td>{u.tenant_slug ? <code>{u.tenant_slug}</code> : <span className="text-muted">Global</span>}</td>
                              <td className="text-muted">{formatDate(u.date_joined)}</td>
                              <td>
                                <span className={`badge rounded-pill ${u.is_active ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                                  {u.is_active ? 'ACTIVE' : 'SUSPENDED'}
                                </span>
                              </td>
                              <td className="text-end">
                                {isSelf ? (
                                  <span className="text-muted fw-semibold">Current Session</span>
                                ) : (
                                  <button
                                    disabled={isBusy}
                                    onClick={() => handleToggleUserActive(u)}
                                    className={`btn btn-sm rounded-3 fw-semibold ${
                                      u.is_active ? 'btn-outline-danger' : 'btn-success'
                                    }`}
                                  >
                                    {u.is_active ? 'Suspend Access' : 'Activate User'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ==================== 5. MASTER CATEGORIES CRUD ==================== */}
              {activeNav === 'categories' && (
                <div className="row g-4">
                  <div className="col-lg-4">
                    <div className="adm-panel p-4">
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h6 className="fw-bold mb-0">
                          {editingCatId ? 'Edit Service Category' : 'Add Global Category'}
                        </h6>
                        {editingCatId && (
                          <button
                            onClick={() => {
                              setEditingCatId(null);
                              setCatName('');
                              setCatDesc('');
                            }}
                            className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                          >
                            Cancel
                          </button>
                        )}
                      </div>

                      <form onSubmit={handleSaveCategory}>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Category Name *</label>
                          <input
                            type="text"
                            className="form-control rounded-3"
                            placeholder="e.g., RO & Water Purifier"
                            value={catName}
                            onChange={(e) => setCatName(e.target.value)}
                            required
                          />
                        </div>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Description</label>
                          <textarea
                            rows="3"
                            className="form-control rounded-3"
                            placeholder="Short description shown across agencies..."
                            value={catDesc}
                            onChange={(e) => setCatDesc(e.target.value)}
                          />
                        </div>
                        <button type="submit" disabled={savingCat} className="btn-adm-grad w-100 py-2">
                          {savingCat
                            ? 'Saving...'
                            : editingCatId
                            ? 'Update Category'
                            : '+ Publish Global Category'}
                        </button>
                      </form>
                    </div>
                  </div>

                  <div className="col-lg-8">
                    <div className="adm-panel p-4">
                      <h5 className="fw-bold mb-3">Master Service Categories ({categories.length})</h5>
                      <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                          <thead className="table-light small text-uppercase">
                            <tr>
                              <th>ID</th>
                              <th>Category Name</th>
                              <th>Linked Services</th>
                              <th className="text-end">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {categories.map((c) => (
                              <tr key={c.id}>
                                <td className="fw-bold">#{c.id}</td>
                                <td>
                                  <div className="fw-semibold">{c.name}</div>
                                  {c.description && <small className="text-muted">{c.description}</small>}
                                </td>
                                <td>
                                  <span className="badge bg-primary-subtle text-primary rounded-pill px-3">
                                    {c.services_count} Services
                                  </span>
                                </td>
                                <td className="text-end">
                                  <button
                                    onClick={() => {
                                      setEditingCatId(c.id);
                                      setCatName(c.name);
                                      setCatDesc(c.description || '');
                                    }}
                                    className="btn btn-sm btn-outline-primary rounded-3 me-2"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    disabled={busyKey === `cat-${c.id}`}
                                    onClick={() => handleDeleteCategory(c)}
                                    className="btn btn-sm btn-outline-danger rounded-3"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== 6. FINANCE & REVIEWS MODERATION ==================== */}
              {activeNav === 'finance' && (
                <div className="d-flex flex-column gap-4">
                  <div className="adm-panel p-4">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                      <div>
                        <h5 className="fw-bold mb-0">Platform Financial Summary</h5>
                        <small className="text-muted">Aggregated Razorpay bookings & SaaS tenant subscription revenue</small>
                      </div>
                      <button onClick={handleExportCSV} className="btn-adm-grad btn-sm">
                        ↓ Download Full CSV Report
                      </button>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-3">
                        <div className="p-3 rounded-4 text-white h-100" style={{ background: 'linear-gradient(135deg, #0F172A, #0F766E)' }}>
                          <small className="text-white-50">Total Platform GMV</small>
                          <h3 className="fw-bold mb-0 mt-1">₹{Number(kpis.global_gmv || 0).toLocaleString('en-IN')}</h3>
                        </div>
                      </div>
                      <div className="col-md-3">
                        <div className="p-3 rounded-4 border h-100" style={{ background: '#ECFDF5', borderColor: '#A7F3D0' }}>
                          <small className="text-success fw-semibold">Razorpay Settled</small>
                          <h3 className="fw-bold text-success mb-0 mt-1">₹{Number(kpis.collected_revenue || 0).toLocaleString('en-IN')}</h3>
                        </div>
                      </div>
                      <div className="col-md-3">
                        <div className="p-3 rounded-4 border h-100" style={{ background: '#FFFBEB', borderColor: '#FDE68A' }}>
                          <small className="text-warning-emphasis fw-semibold">Pending Settlements</small>
                          <h3 className="fw-bold text-warning-emphasis mb-0 mt-1">₹{Number(kpis.pending_revenue || 0).toLocaleString('en-IN')}</h3>
                        </div>
                      </div>
                      <div className="col-md-3">
                        <div className="p-3 rounded-4 border h-100" style={{ background: '#E6F6F3', borderColor: '#C7D2FE' }}>
                          <small className="text-primary fw-semibold">SaaS Subscriptions MRR</small>
                          <h3 className="fw-bold text-primary mb-0 mt-1">₹{Number(kpis.saas_mrr || 0).toLocaleString('en-IN')}</h3>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="adm-panel p-4">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                      <div>
                        <h5 className="fw-bold mb-0">Customer Reviews Moderation ({filteredReviews.length})</h5>
                        <small className="text-muted">Audit ratings across all agencies and remove spam or policy violations</small>
                      </div>
                      <select
                        className="form-select form-select-sm rounded-3"
                        style={{ width: 150 }}
                        value={reviewStarFilter}
                        onChange={(e) => setReviewStarFilter(e.target.value)}
                      >
                        <option value="ALL">All Ratings</option>
                        <option value="5">5 ★ Only</option>
                        <option value="4">4 ★ Only</option>
                        <option value="3">3 ★ Only</option>
                        <option value="2">2 ★ Only</option>
                        <option value="1">1 ★ Only</option>
                      </select>
                    </div>

                    {filteredReviews.length === 0 ? (
                      <div className="text-center py-4 text-muted small">No customer reviews match this filter.</div>
                    ) : (
                      <div className="d-flex flex-column gap-3">
                        {filteredReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="p-3 rounded-4 border d-flex flex-wrap justify-content-between align-items-start gap-3"
                            style={{ background: '#F8FAFC' }}
                          >
                            <div className="flex-grow-1">
                              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                <span className="fw-bold">{rev.customer_name}</span>
                                <span className="badge bg-white text-dark border">Agency: {rev.tenant_slug}</span>
                                <span className="badge bg-light text-secondary border">
                                  #BK-{rev.booking_id} • {rev.service_name}
                                </span>
                                <span className="fw-bold" style={{ color: '#F59E0B' }}>
                                  {'★'.repeat(rev.rating)}
                                </span>
                              </div>
                              <p className="mb-1 small text-secondary">{rev.comment}</p>
                              <small className="text-muted">{formatDate(rev.created_at)}</small>
                            </div>
                            <button
                              disabled={busyKey === `rev-${rev.id}`}
                              onClick={() => handleDeleteReview(rev)}
                              className="btn btn-sm btn-outline-danger rounded-3 fw-semibold"
                            >
                              Remove Review
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ==================== MODAL: INSPECT TENANT ==================== */}
      {inspectTenant && (
        <div className="adm-backdrop" onClick={() => setInspectTenant(null)}>
          <div className="adm-modal p-4" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start pb-3 border-bottom mb-3">
              <div>
                <span className="badge rounded-pill mb-1" style={{ background: '#E6F6F3', color: '#0F766E' }}>
                  TENANT TELEMETRY
                </span>
                <h5 className="fw-bold mb-0">{inspectTenant.name}</h5>
                <small className="text-muted">
                  Slug: <code>{inspectTenant.slug}</code> • {inspectTenant.city}
                </small>
              </div>
              <button className="btn-close" onClick={() => setInspectTenant(null)} />
            </div>

            <div className="row g-2 mb-4 text-center">
              <div className="col-4">
                <div className="p-3 rounded-3 bg-light border">
                  <div className="fw-bold fs-5">{inspectTenant.services_count}</div>
                  <small className="text-muted">Services</small>
                </div>
              </div>
              <div className="col-4">
                <div className="p-3 rounded-3 bg-light border">
                  <div className="fw-bold fs-5">{inspectTenant.bookings_count}</div>
                  <small className="text-muted">Bookings</small>
                </div>
              </div>
              <div className="col-4">
                <div className="p-3 rounded-3 bg-light border">
                  <div className="fw-bold fs-5 text-success">₹{Number(inspectTenant.gmv).toLocaleString('en-IN')}</div>
                  <small className="text-muted">GMV</small>
                </div>
              </div>
            </div>

            <h6 className="fw-bold small text-uppercase text-secondary mb-2">Recent Bookings for this Agency</h6>
            <div className="d-flex flex-column gap-2 mb-3">
              {bookings.filter((b) => b.tenant_id === inspectTenant.id).length === 0 ? (
                <p className="text-muted small mb-0">No bookings recorded for this agency yet.</p>
              ) : (
                bookings
                  .filter((b) => b.tenant_id === inspectTenant.id)
                  .slice(0, 5)
                  .map((b) => (
                    <div key={b.id} className="p-2 px-3 rounded-3 border d-flex justify-content-between small">
                      <span>
                        <strong>#BK-{b.id}</strong> • {b.service_name}
                      </span>
                      <span className="fw-bold text-success">₹{b.total_amount.toFixed(2)} ({b.status})</span>
                    </div>
                  ))
              )}
            </div>

            <div className="text-end pt-2 border-top">
              <button onClick={() => setInspectTenant(null)} className="btn btn-sm btn-dark rounded-3 px-4">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ONBOARD NEW AGENCY ==================== */}
      {showOnboardModal && (
        <div className="adm-backdrop" onClick={() => !onboarding && setShowOnboardModal(false)}>
          <div className="adm-modal p-4" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center pb-3 border-bottom mb-3">
              <h5 className="fw-bold mb-0">Onboard New Host Agency</h5>
              <button className="btn-close" onClick={() => !onboarding && setShowOnboardModal(false)} />
            </div>

            <form onSubmit={handleOnboardAgency}>
              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Agency Name *</label>
                  <input
                    type="text"
                    className="form-control rounded-3"
                    placeholder="e.g., SparkClean Experts"
                    value={onboardForm.agency_name}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        agency_name: e.target.value,
                        tenant_slug: slugifyText(e.target.value),
                      })
                    }
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Tenant Slug *</label>
                  <input
                    type="text"
                    className="form-control rounded-3"
                    placeholder="sparkclean"
                    value={onboardForm.tenant_slug}
                    onChange={(e) => setOnboardForm({ ...onboardForm, tenant_slug: slugifyText(e.target.value) })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Operating City *</label>
                  <select
                    className="form-select rounded-3"
                    value={onboardForm.city}
                    onChange={(e) => setOnboardForm({ ...onboardForm, city: e.target.value })}
                  >
                    <option value="Muzaffarpur, Bihar">Muzaffarpur, Bihar</option>
                    <option value="Bhopal, MP">Bhopal, MP</option>
                    <option value="Patna, Bihar">Patna, Bihar</option>
                    <option value="Indore, MP">Indore, MP</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Subscription Plan</label>
                  <select
                    className="form-select rounded-3"
                    value={onboardForm.plan}
                    onChange={(e) => setOnboardForm({ ...onboardForm, plan: e.target.value })}
                  >
                    <option value="FREE">Free Trial</option>
                    <option value="STARTER">Starter (₹499/mo)</option>
                    <option value="PRO">Pro Enterprise (₹999/mo)</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Owner Name *</label>
                  <input
                    type="text"
                    className="form-control rounded-3"
                    value={onboardForm.owner_name}
                    onChange={(e) => setOnboardForm({ ...onboardForm, owner_name: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Owner Email *</label>
                  <input
                    type="email"
                    className="form-control rounded-3"
                    value={onboardForm.email}
                    onChange={(e) => setOnboardForm({ ...onboardForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Temporary Password *</label>
                  <input
                    type="password"
                    className="form-control rounded-3"
                    minLength={6}
                    value={onboardForm.password}
                    onChange={(e) => setOnboardForm({ ...onboardForm, password: e.target.value })}
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={onboarding} className="btn-adm-grad w-100 py-2">
                {onboarding ? 'Onboarding Agency...' : 'Create Tenant & Host Account →'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast.text && (
        <div
          className="adm-toast d-flex justify-content-between align-items-center gap-3"
          style={{ background: toast.type === 'error' ? '#DC2626' : '#0F172A' }}
        >
          <span className="small fw-medium">{toast.text}</span>
          <button className="btn btn-sm text-white border-0 p-0" onClick={() => setToast({ type: '', text: '' })}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
