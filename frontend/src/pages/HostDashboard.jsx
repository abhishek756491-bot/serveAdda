import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const formatTime = (t = '') => {
  if (!t) return '';
  if (t.includes('T')) return t.split('T')[1].slice(0, 5);
  return t.slice(0, 5);
};

const HostDashboard = () => {
  const { user, logout } = useAuth();
  const tenantSlug = localStorage.getItem('tenant_slug') || 'cleanpro';

  // Sidebar navigation
  const [activeNav, setActiveNav] = useState('overview');

  // API Data
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quick Add / Edit Service Form
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [srvTitle, setSrvTitle] = useState('');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvCategory, setSrvCategory] = useState('');
  const [srvDuration, setSrvDuration] = useState('60');
  const [srvDesc, setSrvDesc] = useState('');
  const [savingService, setSavingService] = useState(false);

  // Slot Generator Engine Form
  const [openTime, setOpenTime] = useState('09:00');
  const [closeTime, setCloseTime] = useState('19:00');
  const [slotInterval, setSlotInterval] = useState('60');
  const [slotServiceId, setSlotServiceId] = useState('');
  const [generatingSlots, setGeneratingSlots] = useState(false);

  // Action states & toast
  const [updatingBookingId, setUpdatingBookingId] = useState(null);
  const [toast, setToast] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchHostData();
  }, []);

  useEffect(() => {
    if (!toast.text) return;
    const t = setTimeout(() => setToast({ type: '', text: '' }), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchHostData = async () => {
    setLoading(true);
    try {
      const [bRes, sRes, cRes, slRes] = await Promise.all([
        api.get('bookings/'),
        api.get('services/'),
        api.get('categories/'),
        api.get('slots/'),
      ]);
      const bList = bRes.data.results || bRes.data || [];
      const sList = sRes.data.results || sRes.data || [];
      const cList = cRes.data.results || cRes.data || [];
      const slList = slRes.data.results || slRes.data || [];

      setBookings(bList);
      setServices(sList);
      setCategories(cList);
      setSlots(slList);

      if (!srvCategory && cList.length > 0) setSrvCategory(String(cList[0].id));
      if (!slotServiceId && sList.length > 0) setSlotServiceId(String(sList[0].id));
    } catch (err) {
      console.error('Host fetch error:', err);
      setToast({ type: 'error', text: 'Data load nahi ho paya. Backend server aur login check karein.' });
    } finally {
      setLoading(false);
    }
  };

  // KPI Calculations
  const kpis = useMemo(() => {
    const pending = bookings.filter((b) => (b.status || 'PENDING').toUpperCase() === 'PENDING').length;
    const inProgress = bookings.filter((b) =>
      ['IN_PROGRESS', 'IN-PROGRESS'].includes((b.status || '').toUpperCase())
    ).length;

    const revenue = bookings.reduce((sum, b) => {
      const st = (b.status || '').toUpperCase();
      if (['COMPLETED', 'PAID', 'CONFIRMED', 'IN_PROGRESS', 'IN-PROGRESS'].includes(st)) {
        const srvObj = services.find(
          (s) => String(s.id) === String(typeof b.service === 'object' ? b.service?.id : b.service)
        );
        return sum + Number(b.total_price || b.amount || srvObj?.price || 0);
      }
      return sum;
    }, 0);

    return {
      totalOrders: bookings.length,
      pending,
      inProgress,
      revenue,
      activeCatalog: services.length,
    };
  }, [bookings, services]);

  // Booking State Transition (PENDING -> CONFIRMED -> IN_PROGRESS -> COMPLETED / CANCELLED)
  const handleStatusChange = async (bookingId, nextStatus) => {
    setUpdatingBookingId(bookingId);
    try {
      await api.patch(`bookings/${bookingId}/`, { status: nextStatus });
      setToast({
        type: 'success',
        text:
          nextStatus === 'COMPLETED'
            ? `Booking #BK-${bookingId} marked COMPLETED! Customer ke portal mein Razorpay payment unlock ho gaya hai.`
            : `Booking #BK-${bookingId} updated to ${nextStatus}.`,
      });
      await fetchHostData();
    } catch (err) {
      // Fallback if backend expects 'IN-PROGRESS' instead of 'IN_PROGRESS'
      if (nextStatus === 'IN_PROGRESS') {
        try {
          await api.patch(`bookings/${bookingId}/`, { status: 'IN-PROGRESS' });
          setToast({ type: 'success', text: `Booking #BK-${bookingId} started (IN-PROGRESS).` });
          await fetchHostData();
          return;
        } catch (_) {}
      }
      setToast({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'Status update fail ho gaya.'),
      });
    } finally {
      setUpdatingBookingId(null);
    }
  };

  // Save / Edit Service (Tenant Catalog CRUD)
  const handleSaveService = async (e) => {
    e.preventDefault();
    setSavingService(true);
    try {
      const payload = {
        title: srvTitle.trim(),
        base_price: Number(srvPrice),
        category: Number(srvCategory) || srvCategory,
        duration: Number(srvDuration) || 60,
        duration_minutes: Number(srvDuration) || 60,
        description: srvDesc.trim() || 'Verified agency doorstep service with standard warranty.',
      };

      if (editingServiceId) {
        await api.patch(`services/${editingServiceId}/`, payload);
        setToast({ type: 'success', text: `Service "${srvTitle}" updated in catalog!` });
      } else {
        await api.post('services/', payload);
        setToast({ type: 'success', text: `Service "${srvTitle}" published to catalog!` });
      }

      setEditingServiceId(null);
      setSrvTitle('');
      setSrvPrice('');
      setSrvDuration('60');
      setSrvDesc('');
      await fetchHostData();
    } catch (err) {
      setToast({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'Service save nahi ho payi.'),
      });
    } finally {
      setSavingService(false);
    }
  };

  const handleEditServiceClick = (srv) => {
    setEditingServiceId(srv.id);
    setSrvTitle(srv.title || srv.name || '');
    setSrvPrice(String(srv.base_price || srv.price || ''));
    setSrvDuration(String(srv.duration_minutes || srv.duration || '60'));
    setSrvTitle(srv.name || '');
    setSrvPrice(String(srv.price || ''));
    setSrvCategory(String(typeof srv.category === 'object' ? srv.category?.id : srv.category || ''));
    setSrvDuration(String(srv.duration || '60'));
    setSrvDesc(srv.description || '');
    setActiveNav('overview');
    setTimeout(() => {
      document.getElementById('quick-service-form')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleDeleteService = async (id) => {
    try {
      await api.delete(`services/${id}/`);
      setToast({ type: 'success', text: 'Service catalog se delete ho gayi.' });
      await fetchHostData();
    } catch (err) {
      setToast({ type: 'error', text: 'Service delete nahi ho payi.' });
    }
  };

  // Generate Next 7 Days Slots in Database
 // Generate Next 7 Days Slots in Database
  const handleGenerateSlots = async (e) => {
    e.preventDefault();
    setGeneratingSlots(true);

    try {
      const [startH, startM] = openTime.split(':').map(Number);
      const [endH, endM] = closeTime.split(':').map(Number);
      const intervalMin = Number(slotInterval) || 60;

      const startTotal = startH * 60 + startM;
      const endTotal = endH * 60 + endM;

      if (endTotal <= startTotal) {
        setToast({ type: 'error', text: 'Closing time opening time se zyada hona chahiye.' });
        setGeneratingSlots(false);
        return;
      }

      const toHHMMSS = (mins) => {
        const h = String(Math.floor(mins / 60)).padStart(2, '0');
        const m = String(mins % 60).padStart(2, '0');
        return `${h}:${m}:00`;
      };

      const rawSlots = [];
      const today = new Date();

      for (let d = 0; d < 7; d++) {
        const dt = new Date(today);
        dt.setDate(today.getDate() + d);
        const dateStr = dt.toISOString().split('T')[0];

        for (let mins = startTotal; mins + intervalMin <= endTotal; mins += intervalMin) {
          rawSlots.push({
            date: dateStr,
            start: toHHMMSS(mins),
            end: toHHMMSS(mins + intervalMin),
          });
        }
      }

      const batch = rawSlots.slice(0, 21);

      const buildPayload = (s, useISO = false) => {
        const p = {
          slot_date: s.date,
          date: s.date,
          start_time: useISO ? `${s.date}T${s.start}` : s.start,
          end_time: useISO ? `${s.date}T${s.end}` : s.end,
          is_booked: false,
          is_available: true,
        };
        if (slotServiceId) p.service = Number(slotServiceId);
        return p;
      };

      let results = await Promise.allSettled(
        batch.map((s) => api.post('slots/', buildPayload(s, false)))
      );
      let createdCount = results.filter((r) => r.status === 'fulfilled').length;
      let firstErr = results.find((r) => r.status === 'rejected')?.reason?.response?.data;

      // Agar Django DateTime format maang raha ho toh ISO format mein auto-retry
      if (createdCount === 0 && JSON.stringify(firstErr || '').toLowerCase().includes('format')) {
        results = await Promise.allSettled(
          batch.map((s) => api.post('slots/', buildPayload(s, true)))
        );
        createdCount = results.filter((r) => r.status === 'fulfilled').length;
        firstErr = results.find((r) => r.status === 'rejected')?.reason?.response?.data;
      }

      if (createdCount > 0) {
        setToast({ type: 'success', text: `${createdCount} live time slots database mein generate ho gaye!` });
        await fetchHostData();
      } else {
        setToast({
          type: 'error',
          text: firstErr ? JSON.stringify(firstErr) : 'Slots generate nahi ho paye (Network tab check karein).',
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'Slot generation mein error aaya.'),
      });
    } finally {
      setGeneratingSlots(false);
    }
  };

  const getStateBadge = (status = '') => {
    const s = status.toUpperCase();
    if (s === 'COMPLETED' || s === 'PAID')
      return { bg: '#ECFDF5', color: '#059669', border: '#A7F3D0', label: s };
    if (s === 'IN_PROGRESS' || s === 'IN-PROGRESS')
      return { bg: '#EEF2FF', color: '#4F46E5', border: '#C7D2FE', label: 'IN-PROGRESS' };
    if (s === 'CONFIRMED')
      return { bg: '#EFF6FF', color: '#2563EB', border: '#BFDBFE', label: 'CONFIRMED' };
    if (s === 'CANCELLED' || s === 'REJECTED')
      return { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA', label: s };
    return { bg: '#FFFBEB', color: '#D97706', border: '#FDE68A', label: 'PENDING' };
  };

  const sidebarItems = [
    { id: 'overview', label: 'Overview & Live Orders', icon: '⚡' },
    { id: 'catalog', label: 'Service Catalog (CRUD)', icon: '📦' },
    { id: 'slots', label: 'Slot & Working Hours', icon: '🗓️' },
    { id: 'earnings', label: 'Earnings & Invoices', icon: '💰' },
    { id: 'reviews', label: 'Customer Reviews (4.9★)', icon: '⭐' },
    { id: 'billing', label: 'Subscription & Billing', icon: '💳' },
  ];

  const agencyTitle = `${tenantSlug.charAt(0).toUpperCase() + tenantSlug.slice(1)} Services`;

  return (
    <div className="host-shell">
      <style>{`
        .host-shell {
          display: flex;
          min-height: 100vh;
          background: #F4F6FB;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          color: #0F172A;
        }

        @keyframes fadeSlide {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulseGlow {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
          70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }

        /* Dark Sidebar (Exact Figma Screen 3) */
        .host-sidebar {
          width: 270px;
          flex-shrink: 0;
          background: linear-gradient(180deg, #0B1120 0%, #161B33 100%);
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
          .host-shell { flex-direction: column; }
          .host-sidebar { width: 100%; height: auto; position: static; }
        }

        .host-brand-box {
          background: #fff;
          color: #0F172A;
          border-radius: 14px;
          padding: 14px 16px;
          font-weight: 800;
          letter-spacing: 0.8px;
          text-align: center;
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.25);
        }

        .host-nav-btn {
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
          gap: 10px;
          transition: all 0.2s ease;
          margin-bottom: 4px;
        }
        .host-nav-btn:hover {
          background: rgba(255, 255, 255, 0.08);
          color: #fff;
        }
        .host-nav-btn.active {
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          color: #fff;
          box-shadow: 0 8px 20px -6px rgba(99, 102, 241, 0.65);
        }

        /* Main Area */
        .host-main {
          flex-grow: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
        .host-topbar {
          background: rgba(255, 255, 255, 0.88);
          backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(15, 23, 42, 0.07);
          padding: 16px 28px;
          position: sticky;
          top: 0;
          z-index: 1010;
        }

        /* KPI Cards */
        .host-kpi {
          background: #fff;
          border-radius: 20px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          padding: 20px;
          transition: all 0.25s ease;
          animation: fadeSlide 0.4s ease both;
          position: relative;
          overflow: hidden;
        }
        .host-kpi:hover {
          transform: translateY(-4px);
          box-shadow: 0 18px 34px -14px rgba(15, 23, 42, 0.14);
        }
        .host-kpi-accent {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 4px;
        }

        /* Panels */
        .host-panel {
          background: #fff;
          border-radius: 22px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          box-shadow: 0 10px 28px -16px rgba(15, 23, 42, 0.1);
          animation: fadeSlide 0.45s ease both;
        }

        /* Buttons */
        .btn-host-grad {
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          color: #fff;
          border: none;
          border-radius: 11px;
          font-weight: 600;
          padding: 9px 18px;
          box-shadow: 0 8px 18px -6px rgba(99, 102, 241, 0.55);
          transition: all 0.22s ease;
        }
        .btn-host-grad:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px -6px rgba(99, 102, 241, 0.7);
          color: #fff;
        }
        .btn-host-grad:disabled { opacity: 0.6; }

        .btn-host-dark {
          background: #0F172A;
          color: #fff;
          border: none;
          border-radius: 10px;
          font-weight: 600;
          transition: all 0.2s ease;
        }
        .btn-host-dark:hover:not(:disabled) {
          background: #1E293B;
          transform: translateY(-1px);
          color: #fff;
        }

        .live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10B981;
          display: inline-block;
          animation: pulseGlow 2s infinite;
        }

        .host-toast {
          position: fixed;
          bottom: 22px;
          right: 22px;
          z-index: 1090;
          max-width: 440px;
          border-radius: 14px;
          padding: 14px 18px;
          color: #fff;
          box-shadow: 0 18px 36px rgba(0, 0, 0, 0.3);
          animation: fadeSlide 0.25s ease;
        }
      `}</style>

      {/* ==================== LEFT DARK SIDEBAR ==================== */}
      <aside className="host-sidebar">
        <div>
          <div className="host-brand-box mb-3">SERVEADDA HOST</div>

          <div
            className="rounded-3 p-3 mb-4 small"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            <div className="text-secondary" style={{ fontSize: 11 }}>
              TENANT ID: <span className="text-white fw-semibold">{tenantSlug}</span>
            </div>
            <div className="d-flex align-items-center gap-2 mt-1">
              <span className="live-dot" />
              <span className="fw-semibold text-white" style={{ fontSize: 12 }}>
                Plan: PRO TIER (Active)
              </span>
            </div>
          </div>

          <nav>
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id)}
                className={`host-nav-btn ${activeNav === item.id ? 'active' : ''}`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-3 border-top border-secondary border-opacity-25">
          <div className="small text-secondary mb-2 text-truncate">{user?.email}</div>
          <button
            onClick={logout}
            className="btn btn-sm w-100 text-start text-light rounded-3 py-2 px-3"
            style={{ background: 'rgba(239, 68, 68, 0.16)', border: '1px solid rgba(239, 68, 68, 0.35)' }}
          >
            ← Logout Host Session
          </button>
        </div>
      </aside>

      {/* ==================== RIGHT MAIN WORKSPACE ==================== */}
      <div className="host-main">
        {/* TOP HEADER */}
        <header className="host-topbar d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h5 className="fw-bold mb-0">{agencyTitle} — Tenant Operations Console</h5>
            <small className="text-muted">Isolated Multi-Tenant Workspace • Live Sync</small>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              onClick={() => {
                setActiveNav('overview');
                setTimeout(() => document.getElementById('slot-engine-card')?.scrollIntoView({ behavior: 'smooth' }), 80);
              }}
              className="btn btn-sm bg-white border rounded-3 px-3 py-2 fw-semibold"
            >
              + Configure Slots
            </button>
            <button
              onClick={() => {
                setEditingServiceId(null);
                setActiveNav('overview');
                setTimeout(() => document.getElementById('quick-service-form')?.scrollIntoView({ behavior: 'smooth' }), 80);
              }}
              className="btn-host-grad btn-sm"
            >
              + Add New Service
            </button>
          </div>
        </header>

        <div className="p-3 p-lg-4">
          {/* 4 KPI CARDS (EXACT FIGMA ROW) */}
          <div className="row g-3 mb-4">
            <div className="col-sm-6 col-xl-3">
              <div className="host-kpi">
                <div className="host-kpi-accent" style={{ background: 'linear-gradient(90deg, #4F46E5, #818CF8)' }} />
                <div className="small fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: 11 }}>
                  Today&apos;s Assigned Orders
                </div>
                <div className="d-flex align-items-baseline justify-content-between">
                  <span className="fs-2 fw-bold">{String(kpis.totalOrders).padStart(2, '0')}</span>
                  <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis">
                    {kpis.pending} Pending Action
                  </span>
                </div>
              </div>
            </div>

            <div className="col-sm-6 col-xl-3">
              <div className="host-kpi" style={{ animationDelay: '60ms' }}>
                <div className="host-kpi-accent" style={{ background: 'linear-gradient(90deg, #06B6D4, #3B82F6)' }} />
                <div className="small fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: 11 }}>
                  In-Progress Jobs
                </div>
                <div className="d-flex align-items-baseline justify-content-between">
                  <span className="fs-2 fw-bold">{String(kpis.inProgress).padStart(2, '0')}</span>
                  <span className="small text-muted">Technicians On-Site</span>
                </div>
              </div>
            </div>

            <div className="col-sm-6 col-xl-3">
              <div className="host-kpi" style={{ animationDelay: '120ms' }}>
                <div className="host-kpi-accent" style={{ background: 'linear-gradient(90deg, #10B981, #059669)' }} />
                <div className="small fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: 11 }}>
                  Monthly Tenant Revenue
                </div>
                <div className="d-flex align-items-baseline justify-content-between">
                  <span className="fs-2 fw-bold text-success">₹{kpis.revenue.toLocaleString('en-IN')}</span>
                  <span className="small fw-semibold text-success">+18%</span>
                </div>
              </div>
            </div>

            <div className="col-sm-6 col-xl-3">
              <div className="host-kpi" style={{ animationDelay: '180ms' }}>
                <div className="host-kpi-accent" style={{ background: 'linear-gradient(90deg, #8B5CF6, #EC4899)' }} />
                <div className="small fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: 11 }}>
                  Active Catalog Listings
                </div>
                <div className="d-flex align-items-baseline justify-content-between">
                  <span className="fs-2 fw-bold">{kpis.activeCatalog} / 50</span>
                  <span className="small text-muted">Pro Plan Limit</span>
                </div>
              </div>
            </div>
          </div>

          {/* ==================== OVERVIEW & LIVE ORDERS ==================== */}
          {activeNav === 'overview' && (
            <>
              {/* INCOMING CUSTOMER BOOKINGS TABLE */}
              <div className="host-panel p-4 mb-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div>
                    <h6 className="fw-bold text-uppercase mb-0" style={{ letterSpacing: 0.6 }}>
                      Incoming Customer Bookings (Isolated by Tenant_ID)
                    </h6>
                    <small className="text-muted">
                      Job complete karte hi customer ko post-work Razorpay payment link mil jayega
                    </small>
                  </div>
                  <button onClick={fetchHostData} className="btn btn-sm btn-light border rounded-3">
                    ↻ Refresh Live Orders
                  </button>
                </div>

                {loading ? (
                  <p className="text-muted small py-4 text-center mb-0">Loading live bookings...</p>
                ) : bookings.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    <div style={{ fontSize: 36 }} className="mb-2">📋</div>
                    <p className="mb-0 small">Abhi koi customer booking nahi aayi hai.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead style={{ background: '#F8FAFC' }}>
                        <tr className="small text-uppercase text-secondary" style={{ fontSize: 11.5 }}>
                          <th>Booking ID</th>
                          <th>Customer & Address</th>
                          <th>Service Booked</th>
                          <th>Date & Slot</th>
                          <th>Current State</th>
                          <th className="text-end">State Transition Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => {
                          const srvObj = services.find(
                            (s) => String(s.id) === String(typeof b.service === 'object' ? b.service?.id : b.service)
                          );
                          const slotObj = slots.find(
                            (sl) => String(sl.id) === String(typeof b.slot === 'object' ? b.slot?.id : b.slot)
                          );
                          const st = (b.status || 'PENDING').toUpperCase();
                          const badge = getStateBadge(st);
                          const isBusy = updatingBookingId === b.id;

                          return (
                            <tr key={b.id}>
                              <td className="fw-bold">#BK-{b.id}</td>
                              <td>
                                <div className="fw-semibold small">
                                  {b.customer_name || b.customer_email || `Customer #${b.customer || b.user || '1'}`}
                                </div>
                                <small className="text-muted">{b.address || 'Saved Customer Address'}</small>
                              </td>
                              <td>
                                <div className="fw-semibold small">
                                  {b.service_name || srvObj?.name || `Service #${b.service}`}
                                </div>
                                <small className="text-success fw-semibold">
                                  ₹{b.total_price || b.amount || srvObj?.price || '—'}
                                </small>
                              </td>
                              <td className="small text-secondary">
                                <div>{slotObj?.slot_date || slotObj?.date || b.date || 'Scheduled'}</div>
                                <div>{formatTime(slotObj?.start_time) || 'Locked Slot'}</div>
                              </td>
                              <td>
                                <span
                                  className="badge rounded-pill px-3 py-2"
                                  style={{
                                    background: badge.bg,
                                    color: badge.color,
                                    border: `1px solid ${badge.border}`,
                                  }}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="text-end">
                                {st === 'PENDING' && (
                                  <div className="d-inline-flex gap-2">
                                    <button
                                      disabled={isBusy}
                                      onClick={() => handleStatusChange(b.id, 'CONFIRMED')}
                                      className="btn btn-sm btn-host-dark px-3"
                                    >
                                      Accept ✓
                                    </button>
                                    <button
                                      disabled={isBusy}
                                      onClick={() => handleStatusChange(b.id, 'CANCELLED')}
                                      className="btn btn-sm btn-outline-danger rounded-3 px-2"
                                    >
                                      Reject ✕
                                    </button>
                                  </div>
                                )}

                                {st === 'CONFIRMED' && (
                                  <button
                                    disabled={isBusy}
                                    onClick={() => handleStatusChange(b.id, 'IN_PROGRESS')}
                                    className="btn btn-sm btn-host-grad"
                                  >
                                    Start Work (In-Progress)
                                  </button>
                                )}

                                {(st === 'IN_PROGRESS' || st === 'IN-PROGRESS') && (
                                  <button
                                    disabled={isBusy}
                                    onClick={() => handleStatusChange(b.id, 'COMPLETED')}
                                    className="btn btn-sm btn-success fw-semibold rounded-3 px-3"
                                  >
                                    Mark Completed & Bill ✓
                                  </button>
                                )}

                                {(st === 'COMPLETED' || st === 'PAID') && (
                                  <span className="small text-success fw-semibold">
                                    Invoice #INV-{1000 + b.id} • Billed
                                  </span>
                                )}

                                {(st === 'CANCELLED' || st === 'REJECTED') && (
                                  <span className="small text-muted">Closed</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* BOTTOM 2-COLUMN CARDS (EXACT FIGMA SCREEN 3) */}
              <div className="row g-4">
                {/* LEFT: QUICK ADD / EDIT SERVICE */}
                <div className="col-lg-6" id="quick-service-form">
                  <div className="host-panel p-4 h-100">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h6 className="fw-bold text-uppercase mb-0" style={{ letterSpacing: 0.6 }}>
                        {editingServiceId ? 'Edit Service Listing' : 'Quick Add / Edit Service (Tenant Catalog CRUD)'}
                      </h6>
                      {editingServiceId && (
                        <button
                          onClick={() => {
                            setEditingServiceId(null);
                            setSrvTitle('');
                            setSrvPrice('');
                          }}
                          className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleSaveService}>
                      <div className="row g-3 mb-3">
                        <div className="col-md-7">
                          <label className="form-label small fw-semibold">Service Title *</label>
                          <input
                            type="text"
                            className="form-control rounded-3"
                            placeholder="e.g., Water Tank Mechanized Cleaning"
                            value={srvTitle}
                            onChange={(e) => setSrvTitle(e.target.value)}
                            required
                          />
                        </div>
                        <div className="col-md-5">
                          <label className="form-label small fw-semibold">Base Price (₹) *</label>
                          <input
                            type="number"
                            className="form-control rounded-3"
                            placeholder="899"
                            value={srvPrice}
                            onChange={(e) => setSrvPrice(e.target.value)}
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Category *</label>
                          <select
                            className="form-select rounded-3"
                            value={srvCategory}
                            onChange={(e) => setSrvCategory(e.target.value)}
                            required
                          >
                            <option value="">Select Category</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Est. Duration (Mins) *</label>
                          <input
                            type="number"
                            className="form-control rounded-3"
                            placeholder="60"
                            value={srvDuration}
                            onChange={(e) => setSrvDuration(e.target.value)}
                            required
                          />
                        </div>
                        <div className="col-12">
                          <label className="form-label small fw-semibold">Short Description</label>
                          <input
                            type="text"
                            className="form-control rounded-3"
                            placeholder="Eco-safe equipment, certified technician..."
                            value={srvDesc}
                            onChange={(e) => setSrvDesc(e.target.value)}
                          />
                        </div>
                      </div>

                      <button type="submit" disabled={savingService} className="btn-host-grad w-100 py-3">
                        {savingService
                          ? 'Publishing...'
                          : editingServiceId
                          ? 'UPDATE SERVICE IN CATALOG'
                          : 'SAVE & PUBLISH TO TENANT CATALOG'}
                      </button>
                    </form>
                  </div>
                </div>

                {/* RIGHT: AGENCY SLOT GENERATOR ENGINE */}
                <div className="col-lg-6" id="slot-engine-card">
                  <div className="host-panel p-4 h-100 d-flex flex-column justify-content-between">
                    <div>
                      <h6 className="fw-bold text-uppercase mb-1" style={{ letterSpacing: 0.6 }}>
                        Agency Slot Generator Engine
                      </h6>
                      <p className="text-muted small mb-4">
                        Configure operational timings to auto-generate customer booking slots for the next 7 days.
                      </p>

                      <form onSubmit={handleGenerateSlots}>
                        <div className="row g-3 mb-3">
                          <div className="col-md-6">
                            <label className="form-label small fw-semibold">Opening Time</label>
                            <input
                              type="time"
                              className="form-control rounded-3"
                              value={openTime}
                              onChange={(e) => setOpenTime(e.target.value)}
                              required
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label small fw-semibold">Closing Time</label>
                            <input
                              type="time"
                              className="form-control rounded-3"
                              value={closeTime}
                              onChange={(e) => setCloseTime(e.target.value)}
                              required
                            />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label small fw-semibold">Slot Duration Interval</label>
                            <select
                              className="form-select rounded-3"
                              value={slotInterval}
                              onChange={(e) => setSlotInterval(e.target.value)}
                            >
                              <option value="30">30 Minutes</option>
                              <option value="60">60 Minutes</option>
                              <option value="90">90 Minutes</option>
                              <option value="120">120 Minutes</option>
                            </select>
                          </div>
                         <div className="col-md-6">
  <label className="form-label small fw-semibold">Attach to Service (Optional)</label>
  <select
    className="form-select rounded-3"
    value={slotServiceId}
    onChange={(e) => setSlotServiceId(e.target.value)}
  >
    <option value="">All Agency Services</option>
    {services.map((s) => (
      <option key={s.id} value={s.id}>
        {s.title || s.name}
      </option>
    ))}
  </select>
</div>
                        </div>

                        <button
                          type="submit"
                          disabled={generatingSlots}
                          className="btn-host-dark w-100 py-3 mt-2"
                        >
                          {generatingSlots
                            ? 'Generating Live Slots...'
                            : 'GENERATE NEXT 7 DAYS SLOTS IN DATABASE'}
                        </button>
                      </form>
                    </div>

                    <div className="mt-3 pt-3 border-top d-flex justify-content-between small text-muted">
                      <span>Total Slots in DB: <strong className="text-dark">{slots.length}</strong></span>
                      <span>Available: <strong className="text-success">{slots.filter((s) => !s.is_booked).length}</strong></span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== CATALOG TAB ==================== */}
          {activeNav === 'catalog' && (
            <div className="host-panel p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Tenant Service Catalog ({services.length})</h5>
                <button onClick={() => setActiveNav('overview')} className="btn-host-grad btn-sm">
                  + Add New Service
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light small text-uppercase">
                    <tr>
                      <th>ID</th>
                      <th>Service Name</th>
                      <th>Price</th>
                      <th>Duration</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                <tbody>
                    {services.map((s) => (
                      <tr key={s.id}>
                        <td>#{s.id}</td>
                        <td className="fw-semibold">{s.title || s.name}</td>
                        <td className="fw-bold text-success">₹{s.base_price || s.price}</td>
                        <td>{s.duration_minutes || s.duration || 60} mins</td>
                        <td className="text-end">
                          <button
                            onClick={() => handleEditServiceClick(s)}
                            className="btn btn-sm btn-outline-primary rounded-3 me-2"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteService(s.id)}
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
          )}

          {/* ==================== SLOTS TAB ==================== */}
          {activeNav === 'slots' && (
            <div className="host-panel p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Configured Time Slots ({slots.length})</h5>
                <button onClick={() => setActiveNav('overview')} className="btn-host-dark btn-sm px-3 py-2">
                  + Open Slot Generator
                </button>
              </div>
              <div className="d-flex flex-wrap gap-2">
                {slots.map((sl) => (
                  <div
                    key={sl.id}
                    className="p-3 rounded-3 border small"
                    style={{
                      background: sl.is_booked ? '#FEF2F2' : '#ECFDF5',
                      borderColor: sl.is_booked ? '#FECACA' : '#A7F3D0',
                      minWidth: 160,
                    }}
                  >
                    <div className="fw-bold">{sl.slot_date || sl.date || 'Upcoming'}</div>
                    <div>
                      ⏰ {formatTime(sl.start_time)} {sl.end_time ? `- ${formatTime(sl.end_time)}` : ''}
                    </div>
                    <span className={`badge mt-1 ${sl.is_booked ? 'bg-danger' : 'bg-success'}`}>
                      {sl.is_booked ? 'LOCKED / BOOKED' : 'AVAILABLE'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== EARNINGS / REVIEWS / BILLING PLACEHOLDERS ==================== */}
          {activeNav === 'earnings' && (
            <div className="host-panel p-4">
              <h5 className="fw-bold mb-3">Earnings & Razorpay Settlements</h5>
              <div className="p-4 rounded-4 text-white mb-3" style={{ background: 'linear-gradient(135deg, #0F172A, #4F46E5)' }}>
                <small className="text-white-50">Total Completed & Billed Revenue</small>
                <h2 className="fw-bold mb-0">₹{kpis.revenue.toLocaleString('en-IN')}</h2>
              </div>
              <p className="text-muted small mb-0">
                Saare completed bookings ke invoices automatically GST (18%) breakup ke sath settle hote hain.
              </p>
            </div>
          )}

          {activeNav === 'reviews' && (
            <div className="host-panel p-4">
              <h5 className="fw-bold mb-2">Customer Reviews (4.9 ★)</h5>
              <p className="text-muted small mb-0">Verified post-completion customer ratings yahan live sync hoti hain.</p>
            </div>
          )}

          {activeNav === 'billing' && (
            <div className="host-panel p-4">
              <h5 className="fw-bold mb-2">SaaS Subscription & Billing</h5>
              <div className="p-3 rounded-4 border bg-light d-flex justify-content-between align-items-center">
                <div>
                  <div className="fw-bold">PRO ENTERPRISE TIER — ₹999 / Month</div>
                  <small className="text-muted">Unlimited Service Listings • Priority Discovery • Automated GST Invoicing</small>
                </div>
                <span className="badge bg-success px-3 py-2">ACTIVE</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TOAST */}
      {toast.text && (
        <div
          className="host-toast d-flex justify-content-between align-items-center gap-3"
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

export default HostDashboard;