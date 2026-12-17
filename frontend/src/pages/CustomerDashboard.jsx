import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const VISUAL_MAP = [
  { match: ['ac', 'cool', 'appliance'], icon: '❄️', grad: 'linear-gradient(135deg, #06B6D4, #2563EB)', soft: '#ECFEFF' },
  { match: ['clean', 'bath', 'kitchen', 'sofa', 'home'], icon: '✨', grad: 'linear-gradient(135deg, #6366F1, #8B5CF6)', soft: '#EEF2FF' },
  { match: ['electr', 'wire', 'switch', 'fan', 'mcb'], icon: '⚡', grad: 'linear-gradient(135deg, #F59E0B, #EA580C)', soft: '#FFFBEB' },
  { match: ['plumb', 'pipe', 'tap', 'water', 'tank'], icon: '🔧', grad: 'linear-gradient(135deg, #3B82F6, #0EA5E9)', soft: '#EFF6FF' },
  { match: ['carpen', 'wood', 'door', 'furniture'], icon: '🪚', grad: 'linear-gradient(135deg, #D97706, #B45309)', soft: '#FEF3C7' },
  { match: ['pest', 'termite', 'cockroach'], icon: '🛡️', grad: 'linear-gradient(135deg, #10B981, #059669)', soft: '#ECFDF5' },
  { match: ['salon', 'hair', 'beauty', 'spa'], icon: '💇', grad: 'linear-gradient(135deg, #EC4899, #F43F5E)', soft: '#FDF2F8' },
];

const getVisualForText = (text = '') => {
  const n = text.toLowerCase();
  const found = VISUAL_MAP.find((v) => v.match.some((k) => n.includes(k)));
  return found || VISUAL_MAP[1];
};

const formatTime = (t = '') => {
  if (!t) return '';
  if (t.includes('T')) return t.split('T')[1].slice(0, 5);
  return t.slice(0, 5);
};

const formatDatePill = (dateStr = '') => {
  const dt = new Date(dateStr);
  if (isNaN(dt.getTime())) return { day: dateStr, month: '' };
  return {
    day: dt.getDate().toString().padStart(2, '0'),
    month: dt.toLocaleString('en-IN', { month: 'short' }).toUpperCase(),
  };
};

const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

const CustomerDashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [view, setView] = useState('explore'); // 'explore' | 'checkout' | 'bookings'

  // Live API Data
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [city, setCity] = useState('Muzaffarpur, Bihar');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedTenantFilter, setSelectedTenantFilter] = useState('ALL');
  const [maxPrice, setMaxPrice] = useState(5000);
  const [onlyTopRated, setOnlyTopRated] = useState(false);
  const [sortBy, setSortBy] = useState('popular');

  // Urban Company style Dynamic Popups
  const [activeCatModal, setActiveCatModal] = useState(null); // opens when clicking a category tile
  const [detailService, setDetailService] = useState(null); // opens on "View Details"

  // Checkout State
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [customerName, setCustomerName] = useState(user?.username || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Post-Work Razorpay Modal
  const [payBooking, setPayBooking] = useState(null);
  const [payMethod, setPayMethod] = useState('UPI');
  const [payProcessing, setPayProcessing] = useState(false);
  const [paidIds, setPaidIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('sa_paid_bookings') || '[]');
    } catch {
      return [];
    }
  });

  const [toast, setToast] = useState({ type: '', text: '' });
  const tenantSlug = localStorage.getItem('tenant_slug') || 'cleanpro';

  useEffect(() => {
    fetchAllData();
  }, []);

  useEffect(() => {
    if (!toast.text) return;
    const t = setTimeout(() => setToast({ type: '', text: '' }), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const pendingTitle = sessionStorage.getItem('pending_booking_service');
    if (pendingTitle && services.length > 0) {
      sessionStorage.removeItem('pending_booking_service');
      const matched = services.find((s) =>
        (s.title || s.name || '').toLowerCase().includes(pendingTitle.toLowerCase().slice(0, 12))
      );
      if (matched) {
        openCheckout(matched);
      } else {
        setSearchQuery(pendingTitle.split(' ')[0]);
      }
    }
  }, [services]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [catRes, srvRes, slotRes, bookRes, payRes] = await Promise.all([
        api.get('categories/'),
        api.get('services/'),
        api.get('slots/'),
        api.get('bookings/'),
        api.get('payments/').catch(() => ({ data: [] })),
      ]);
      setCategories(catRes.data.results || catRes.data || []);
      setServices(srvRes.data.results || srvRes.data || []);
      setSlots(slotRes.data.results || slotRes.data || []);
      setBookings(bookRes.data.results || bookRes.data || []);

      const payList = payRes.data.results || payRes.data || [];
      const dbPaidIds = payList
        .map((p) => (typeof p.booking === 'object' ? p.booking?.id : p.booking))
        .filter(Boolean);
      if (dbPaidIds.length > 0) {
        setPaidIds((prev) => {
          const merged = Array.from(new Set([...prev, ...dbPaidIds]));
          localStorage.setItem('sa_paid_bookings', JSON.stringify(merged));
          return merged;
        });
      }
    } catch (err) {
      console.error('API load error:', err);
      setToast({ type: 'error', text: 'Data load nahi ho paya. Login check karein.' });
    } finally {
      setLoading(false);
    }
  };

  // Helper: get services belonging to a specific DB category
  const getServicesByCategory = (catId) => {
    return services.filter((srv) => {
      const sCatId = typeof srv.category === 'object' ? srv.category?.id : srv.category;
      return String(sCatId) === String(catId);
    });
  };

  const agencyOptions = useMemo(() => {
    const set = new Set();
    services.forEach((s) => {
      const tName = s.tenant_name || (typeof s.tenant === 'object' ? s.tenant?.name : '') || tenantSlug;
      if (tName) set.add(tName);
    });
    if (set.size === 0) set.add('CleanPro Services');
    return Array.from(set);
  }, [services, tenantSlug]);

  // Filtered Services for main list
  const filteredServices = useMemo(() => {
    let list = services.filter((srv) => {
      const catId = typeof srv.category === 'object' ? srv.category?.id : srv.category;
      const matchCat = selectedCategory === 'ALL' || String(catId) === String(selectedCategory);

      const matchSearch =
        !searchQuery.trim() ||
        srv.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.description?.toLowerCase().includes(searchQuery.toLowerCase());

      const agencyName = srv.tenant_name || (typeof srv.tenant === 'object' ? srv.tenant?.name : tenantSlug);
      const matchAgency =
        selectedTenantFilter === 'ALL' ||
        agencyName?.toLowerCase() === selectedTenantFilter.toLowerCase();

      const price = Number(srv.price || 0);
      const matchPrice = price <= Number(maxPrice);

      const rating = Number(srv.rating || 4.8);
      const matchRating = !onlyTopRated || rating >= 4.5;

      return matchCat && matchSearch && matchAgency && matchPrice && matchRating;
    });

    if (sortBy === 'price_low') list = [...list].sort((a, b) => Number(a.price) - Number(b.price));
    if (sortBy === 'price_high') list = [...list].sort((a, b) => Number(b.price) - Number(a.price));
    return list;
  }, [services, selectedCategory, searchQuery, selectedTenantFilter, maxPrice, onlyTopRated, sortBy, tenantSlug]);

  // Dynamic click on a Category Card (Urban Company style popup + filter)
  const handleCategoryClick = (cat) => {
    setSelectedCategory(cat.id);
    setActiveCatModal(cat);
  };

  const scrollToServicesList = () => {
    setActiveCatModal(null);
    setTimeout(() => {
      document.getElementById('services-catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  // Slots for Checkout
  const availableSlots = useMemo(() => {
    return slots.filter((sl) => {
      const isFree =
        sl.is_booked === false ||
        sl.is_available === true ||
        (!sl.is_booked && sl.status !== 'BOOKED');
      if (!isFree) return false;
      if (selectedService && sl.service) {
        const slotSrvId = typeof sl.service === 'object' ? sl.service?.id : sl.service;
        return String(slotSrvId) === String(selectedService.id);
      }
      return true;
    });
  }, [slots, selectedService]);

  const slotsByDate = useMemo(() => {
    const grouped = {};
    availableSlots.forEach((sl) => {
      const d = sl.slot_date || sl.date || (sl.start_time?.includes('T') ? sl.start_time.split('T')[0] : 'Upcoming');
      if (!grouped[d]) grouped[d] = [];
      grouped[d].push(sl);
    });
    return grouped;
  }, [availableSlots]);

  const dateKeys = Object.keys(slotsByDate);

  const openCheckout = (srv) => {
    setActiveCatModal(null);
    setDetailService(null);
    setSelectedService(srv);
    setSelectedSlot(null);
    setSelectedDate('');
    setView('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (view === 'checkout' && dateKeys.length > 0 && !selectedDate) {
      setSelectedDate(dateKeys[0]);
    }
  }, [view, dateKeys, selectedDate]);

  const basePrice = Number(selectedService?.price || 0);
  const gstAmount = +(basePrice * 0.18).toFixed(2);
  const totalPayable = +(basePrice + gstAmount).toFixed(2);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedService || !selectedSlot) {
      setToast({ type: 'error', text: 'Pehle koi live time slot select karein.' });
      return;
    }
    setBookingSubmitting(true);
    try {
      const fullAddress = [customerName, customerPhone, serviceAddress, city].filter(Boolean).join(', ');
      await api.post('bookings/', {
        service: selectedService.id,
        slot: selectedSlot.id,
        address: fullAddress || city,
      });
      setToast({
        type: 'success',
        text: 'Booking confirm ho gayi! Kaam complete hone ke baad My Bookings se Razorpay payment karein.',
      });
      setSelectedService(null);
      setSelectedSlot(null);
      setServiceAddress('');
      await fetchAllData();
      setView('bookings');
    } catch (err) {
      const msg = err.response?.data;
      setToast({
        type: 'error',
        text: typeof msg === 'object' ? JSON.stringify(msg) : 'Booking fail ho gayi.',
      });
    } finally {
      setBookingSubmitting(false);
    }
  };

  const startRazorpayPayment = (booking, amount) => {
    if (RAZORPAY_KEY_ID && window.Razorpay) {
      const options = {
        key: RAZORPAY_KEY_ID,
        amount: Math.round(Number(amount) * 100),
        currency: 'INR',
        name: 'serveAdda',
        description: `Post-Service Payment — Booking #${booking.id}`,
        prefill: { email: user?.email || '', contact: customerPhone || '9999999999' },
        theme: { color: '#4F46E5' },
        handler: async (response) => {
          await recordPaymentOnBackend(booking, amount, 'RAZORPAY', response.razorpay_payment_id);
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } else {
      setPayBooking({ booking, amount });
    }
  };

  const recordPaymentOnBackend = async (booking, amount, method = 'UPI', txnId = `pay_${Date.now()}`) => {
    setPayProcessing(true);
    try {
      await api.post('payments/', {
        booking: booking.id,
        amount: Number(amount),
        payment_method: method,
        transaction_id: txnId,
        status: 'COMPLETED',
      });
    } catch (_) {
      try {
        await api.post('payments/', { booking: booking.id, amount: Number(amount) });
      } catch (e) {
        console.warn('Payment record fallback:', e);
      }
    }

    try {
      await api.patch(`bookings/${booking.id}/`, {
        status: 'PAID',
        payment_status: 'PAID',
        is_paid: true,
      });
    } catch (_) {}

    setPaidIds((prev) => {
      const updated = Array.from(new Set([...prev, booking.id]));
      localStorage.setItem('sa_paid_bookings', JSON.stringify(updated));
      return updated;
    });

    setPayProcessing(false);
    setPayBooking(null);
    setToast({ type: 'success', text: `₹${amount} Razorpay payment successful! Receipt: ${txnId}` });
    fetchAllData();
  };

  const getStepIndex = (status = '') => {
    const s = status.toUpperCase();
    if (s.includes('PAID')) return 4;
    if (s.includes('COMPLET')) return 3;
    if (s.includes('PROGRESS')) return 2;
    if (s.includes('CONFIRM')) return 1;
    return 0;
  };

  const activeCategoryName =
    selectedCategory === 'ALL'
      ? null
      : categories.find((c) => String(c.id) === String(selectedCategory))?.name;

  return (
    <div className="sa-app">
      <style>{`
        .sa-app {
          min-height: 100vh;
          background: #F4F6FB;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          color: #0F172A;
        }
        @keyframes gradShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-7px); }
        }
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.93) translateY(14px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes pulseLive {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
          70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }

        .sa-navbar {
          position: sticky;
          top: 0;
          z-index: 1030;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        }
        .sa-brand-pill {
          background: linear-gradient(135deg, #0F172A, #312E81);
          color: #fff;
          font-weight: 800;
          letter-spacing: 0.8px;
          padding: 10px 18px;
          border-radius: 12px;
          cursor: pointer;
          box-shadow: 0 6px 16px rgba(15, 23, 42, 0.22);
          transition: transform 0.2s ease;
        }
        .sa-brand-pill:hover { transform: translateY(-1px); }

        .sa-loc-box, .sa-search-wrap {
          background: #F8FAFC;
          border: 1.5px solid #E2E8F0;
          border-radius: 12px;
          padding: 7px 12px;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s ease;
        }
        .sa-search-wrap:focus-within {
          background: #fff;
          border-color: #6366F1;
          box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.12);
        }
        .sa-loc-box select, .sa-search-wrap input {
          border: none;
          outline: none;
          background: transparent;
          font-size: 14px;
          width: 100%;
        }
        .sa-loc-box select { font-weight: 600; cursor: pointer; }

        .sa-hero-card {
          background: #fff;
          border-radius: 24px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          box-shadow: 0 12px 30px -14px rgba(15, 23, 42, 0.08);
          animation: fadeUp 0.4s ease;
        }
        .sa-cat-tile {
          background: #fff;
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          padding: 14px 8px;
          text-align: center;
          cursor: pointer;
          transition: all 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .sa-cat-tile:hover {
          transform: translateY(-5px);
          border-color: #6366F1;
          box-shadow: 0 14px 24px -10px rgba(99, 102, 241, 0.28);
        }
        .sa-cat-tile.active {
          border-color: #4F46E5;
          background: #EEF2FF;
          box-shadow: 0 10px 22px -10px rgba(79, 70, 229, 0.35);
        }
        .sa-cat-icon {
          width: 48px;
          height: 48px;
          border-radius: 14px;
          margin: 0 auto 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 22px;
          transition: transform 0.25s ease;
        }
        .sa-cat-tile:hover .sa-cat-icon { transform: scale(1.1) rotate(-4deg); }

        .sa-promo-banner {
          border-radius: 24px;
          background: linear-gradient(-45deg, #0F172A, #312E81, #4F46E5, #7C3AED);
          background-size: 300% 300%;
          animation: gradShift 10s ease infinite;
          color: #fff;
          box-shadow: 0 18px 38px -12px rgba(79, 70, 229, 0.45);
        }
        .sa-promo-badge-float {
          background: rgba(255, 255, 255, 0.14);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.22);
          border-radius: 16px;
          padding: 12px 14px;
          animation: floatSlow 4.5s ease-in-out infinite;
        }

        .sa-filter-panel {
          background: #fff;
          border-radius: 22px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          padding: 22px;
          position: sticky;
          top: 90px;
          box-shadow: 0 10px 24px -14px rgba(15, 23, 42, 0.08);
        }

        .sa-srv-row {
          background: #fff;
          border-radius: 20px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          padding: 18px;
          transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          animation: fadeUp 0.4s ease both;
        }
        .sa-srv-row:hover {
          transform: translateY(-4px);
          border-color: rgba(99, 102, 241, 0.35);
          box-shadow: 0 18px 34px -14px rgba(15, 23, 42, 0.14);
        }
        .sa-srv-thumb {
          width: 108px;
          height: 108px;
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 38px;
          flex-shrink: 0;
          transition: transform 0.3s ease;
        }
        .sa-srv-row:hover .sa-srv-thumb { transform: scale(1.05) rotate(-2deg); }

        .sa-btn-dark {
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          padding: 10px 18px;
          box-shadow: 0 8px 18px -6px rgba(99, 102, 241, 0.55);
          transition: all 0.22s ease;
        }
        .sa-btn-dark:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px -6px rgba(99, 102, 241, 0.75);
          color: #fff;
        }
        .sa-btn-dark:disabled { opacity: 0.55; }

        .sa-btn-razorpay {
          background: linear-gradient(135deg, #072654, #2B84EA);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-weight: 700;
          padding: 10px 20px;
          box-shadow: 0 10px 22px -6px rgba(43, 132, 234, 0.55);
          transition: all 0.25s ease;
        }
        .sa-btn-razorpay:hover { transform: translateY(-2px); color: #fff; }

        .sa-date-card {
          min-width: 78px;
          border-radius: 14px;
          border: 1.5px solid #E2E8F0;
          background: #fff;
          padding: 12px 10px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .sa-date-card.active {
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          color: #fff;
          border-color: transparent;
          box-shadow: 0 10px 20px -6px rgba(99, 102, 241, 0.6);
        }
        .sa-slot-btn {
          border-radius: 12px;
          border: 1.5px solid #E2E8F0;
          background: #fff;
          padding: 10px 14px;
          font-weight: 600;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .sa-slot-btn.active {
          background: #0F172A;
          color: #fff;
          border-color: #0F172A;
        }

        .live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10B981;
          display: inline-block;
          animation: pulseLive 2s infinite;
        }

        /* Urban Company style Modal Backdrop */
        .uc-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.62);
          backdrop-filter: blur(6px);
          z-index: 1060;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .uc-modal-box {
          width: 100%;
          max-width: 640px;
          max-height: 86vh;
          overflow-y: auto;
          background: #fff;
          border-radius: 26px;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.35);
          animation: popIn 0.26s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .uc-mini-card {
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          padding: 14px 16px;
          transition: all 0.2s ease;
        }
        .uc-mini-card:hover {
          border-color: #6366F1;
          background: #FAF9FF;
          transform: translateY(-2px);
        }

        .sa-toast {
          position: fixed;
          bottom: 22px;
          right: 22px;
          z-index: 1090;
          max-width: 420px;
          border-radius: 14px;
          padding: 14px 18px;
          color: #fff;
          box-shadow: 0 18px 36px rgba(0, 0, 0, 0.3);
          animation: popIn 0.25s ease;
        }
      `}</style>

      {/* ==================== TOP NAVBAR ==================== */}
      <nav className="sa-navbar py-2 px-3 px-lg-4">
        <div className="container-fluid d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1">
            <div className="sa-brand-pill" onClick={() => setView('explore')}>
              SERVEADDA
            </div>

            <div className="sa-loc-box">
              <span>📍</span>
              <select value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="Muzaffarpur, Bihar">Muzaffarpur, Bihar</option>
                <option value="Bhopal, MP">Bhopal, MP</option>
                <option value="Patna, Bihar">Patna, Bihar</option>
                <option value="Indore, MP">Indore, MP</option>
              </select>
            </div>

            <div className="sa-search-wrap flex-grow-1" style={{ maxWidth: 420, minWidth: 200 }}>
              <span>🔍</span>
              <input
                type="text"
                placeholder="Search for AC service, electrician, plumber, cleaning..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (view !== 'explore') setView('explore');
                }}
              />
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              onClick={() => navigate('/register?tab=host')}
              className="btn btn-sm fw-semibold rounded-3 px-3 py-2 d-none d-md-inline-block"
              style={{ background: '#EEF2FF', color: '#4F46E5' }}
            >
              Register as Host
            </button>
            <button
              onClick={() => setView('bookings')}
              className={`btn btn-sm fw-semibold rounded-3 px-3 py-2 ${
                view === 'bookings' ? 'btn-dark' : 'btn-outline-secondary'
              }`}
            >
              My Bookings
              {bookings.length > 0 && <span className="badge bg-primary ms-1">{bookings.length}</span>}
            </button>
            <button onClick={logout} className="btn btn-sm btn-dark fw-semibold rounded-3 px-3 py-2">
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* ==================== SCREEN 1: DYNAMIC EXPLORE ==================== */}
      {view === 'explore' && (
        <div className="container-fluid px-3 px-lg-4 py-4" style={{ maxWidth: 1400 }}>
          {/* HERO ROW: Dynamic Categories + Promo Banner */}
          <div className="row g-4 mb-4 align-items-stretch">
            <div className="col-lg-8">
              <div className="sa-hero-card p-4 h-100 d-flex flex-column justify-content-between">
                <div className="mb-3">
                  <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <h2 className="fw-bold mb-1" style={{ letterSpacing: '-0.5px' }}>
                      Verified Home Services on Demand
                    </h2>
                    {selectedCategory !== 'ALL' && (
                      <button
                        onClick={() => setSelectedCategory('ALL')}
                        className="btn btn-link btn-sm text-decoration-none fw-semibold p-0"
                        style={{ color: '#4F46E5' }}
                      >
                        Show All Categories ({services.length})
                      </button>
                    )}
                  </div>
                  <p className="text-muted small mb-0">
                    Click any category below to view live services & instant booking slots in {city}
                  </p>
                </div>

                {/* 100% DYNAMIC CATEGORY TILES FROM DATABASE */}
                {loading ? (
                  <p className="text-muted small mb-0">Loading live categories...</p>
                ) : categories.length === 0 ? (
                  <div className="alert alert-light border small mb-0">
                    Database mein categories nahi mili. <code>python seed_demo.py</code> run karein.
                  </div>
                ) : (
                  <div className="row g-2 g-md-3">
                    {categories.map((cat) => {
                      const vis = getVisualForText(cat.name);
                      const count = getServicesByCategory(cat.id).length;
                      const isActive = String(selectedCategory) === String(cat.id);

                      return (
                        <div className="col-4 col-sm-2" key={cat.id}>
                          <div
                            onClick={() => handleCategoryClick(cat)}
                            className={`sa-cat-tile h-100 ${isActive ? 'active' : ''}`}
                          >
                            <div className="sa-cat-icon" style={{ background: vis.grad }}>
                              <span>{vis.icon}</span>
                            </div>
                            <div className="fw-bold" style={{ fontSize: 12.5, lineHeight: 1.25 }}>
                              {cat.name}
                            </div>
                            <small
                              className="fw-semibold"
                              style={{ fontSize: 10.5, color: count > 0 ? '#4F46E5' : '#94A3B8' }}
                            >
                              {count} {count === 1 ? 'Service' : 'Services'}
                            </small>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT PROMO BANNER */}
            <div className="col-lg-4">
              <div className="sa-promo-banner p-4 h-100 d-flex flex-column justify-content-between">
                <div>
                  <span className="badge bg-warning text-dark rounded-pill px-3 py-1 fw-bold mb-3">
                    PAY AFTER WORK • RAZORPAY
                  </span>
                  <h4 className="fw-bold mb-2">
                    Zero Advance Booking. <br />
                    <span style={{ color: '#C4B5FD' }}>Pay only when satisfied.</span>
                  </h4>
                  <p className="text-white-50 small mb-3">
                    Book any verified agency slot now. Once the technician completes your job, pay securely via Razorpay UPI / Card.
                  </p>
                </div>

                <div className="sa-promo-badge-float d-flex align-items-center justify-content-between">
                  <div>
                    <div className="small text-white-50">Instant Cashback Code</div>
                    <div className="fw-bold fs-6">SERVE100 • Flat ₹100 Off</div>
                  </div>
                  <span style={{ fontSize: 28 }}>🎉</span>
                </div>
              </div>
            </div>
          </div>

          {/* MAIN BODY: Left Filters + Right Available Services */}
          <div className="row g-4" id="services-catalog-section">
            <div className="col-lg-3">
              <div className="sa-filter-panel">
                <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
                  <span className="fw-bold small text-uppercase" style={{ letterSpacing: 0.7 }}>
                    Filters & Tenants
                  </span>
                  <button
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setSelectedTenantFilter('ALL');
                      setMaxPrice(5000);
                      setOnlyTopRated(false);
                      setSearchQuery('');
                    }}
                    className="btn btn-link btn-sm p-0 text-decoration-none"
                    style={{ color: '#4F46E5', fontSize: 12 }}
                  >
                    Reset
                  </button>
                </div>

                <div className="mb-4">
                  <div className="fw-semibold small text-secondary mb-2">
                    Filter by Host Agency (Tenant)
                  </div>
                  <div className="form-check mb-2">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="tenantFilter"
                      id="t_all"
                      checked={selectedTenantFilter === 'ALL'}
                      onChange={() => setSelectedTenantFilter('ALL')}
                    />
                    <label className="form-check-label small fw-medium" htmlFor="t_all">
                      All Verified Agencies ({services.length})
                    </label>
                  </div>
                  {agencyOptions.map((ag) => (
                    <div className="form-check mb-2" key={ag}>
                      <input
                        className="form-check-input"
                        type="radio"
                        name="tenantFilter"
                        id={`t_${ag}`}
                        checked={selectedTenantFilter === ag}
                        onChange={() => setSelectedTenantFilter(ag)}
                      />
                      <label className="form-check-label small" htmlFor={`t_${ag}`}>
                        {ag}
                      </label>
                    </div>
                  ))}
                </div>

                <div className="mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="fw-semibold small text-secondary">Price Range (INR)</span>
                    <span className="badge rounded-pill" style={{ background: '#EEF2FF', color: '#4F46E5' }}>
                      Up to ₹{maxPrice}
                    </span>
                  </div>
                  <input
                    type="range"
                    className="form-range"
                    min="100"
                    max="5000"
                    step="100"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                  />
                  <div className="d-flex justify-content-between text-muted" style={{ fontSize: 11 }}>
                    <span>₹100</span>
                    <span>₹5,000</span>
                  </div>
                </div>

                <div>
                  <div className="fw-semibold small text-secondary mb-2">Customer Rating</div>
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="rating45"
                      checked={onlyTopRated}
                      onChange={(e) => setOnlyTopRated(e.target.checked)}
                    />
                    <label className="form-check-label small fw-medium" htmlFor="rating45">
                      4.5 ★ & Above
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: LIVE SERVICES LIST */}
            <div className="col-lg-9">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <h5 className="fw-bold mb-0">
                    {activeCategoryName ? `${activeCategoryName} Services` : 'Available Services'}{' '}
                    <span className="text-muted fw-normal fs-6">
                      (Showing {filteredServices.length} of {services.length} Services)
                    </span>
                  </h5>
                  {activeCategoryName && (
                    <button
                      onClick={() => setSelectedCategory('ALL')}
                      className="badge bg-dark border-0 rounded-pill px-3 py-2"
                      style={{ cursor: 'pointer' }}
                    >
                      {activeCategoryName} ✕
                    </button>
                  )}
                </div>

                <select
                  className="form-select form-select-sm rounded-3"
                  style={{ width: 200 }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="popular">Sort By: Popularity</option>
                  <option value="price_low">Price: Low to High</option>
                  <option value="price_high">Price: High to Low</option>
                </select>
              </div>

              {loading ? (
                <div className="bg-white rounded-4 p-5 text-center border text-muted">
                  Loading verified agency services...
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="bg-white rounded-4 p-5 text-center border">
                  <div style={{ fontSize: 40 }} className="mb-2">🔎</div>
                  <h6 className="fw-bold">Is category mein abhi koi service nahi hai</h6>
                  <p className="text-muted small mb-3">
                    Saari categories dekhne ke liye Show All par click karein ya Host Portal se services add karein.
                  </p>
                  <button onClick={() => setSelectedCategory('ALL')} className="sa-btn-dark btn-sm">
                    Show All Services
                  </button>
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {filteredServices.map((srv, idx) => {
                    const catObj = categories.find(
                      (c) => String(c.id) === String(typeof srv.category === 'object' ? srv.category?.id : srv.category)
                    );
                    const vis = getVisualForText(catObj?.name || srv.name);
                    const hostLabel = srv.tenant_name || tenantSlug.toUpperCase();

                    return (
                      <div
                        key={srv.id}
                        style={{ animationDelay: `${idx * 50}ms` }}
                        className="sa-srv-row d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                      >
                        <div className="d-flex align-items-start gap-3 flex-grow-1">
                          <div className="sa-srv-thumb" style={{ background: vis.grad }}>
                            <span>{vis.icon}</span>
                          </div>

                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <h5 className="fw-bold mb-0" style={{ fontSize: 18 }}>
                                {srv.name}
                              </h5>
                              <span
                                className="badge rounded-pill px-2 py-1"
                                style={{ background: '#EEF2FF', color: '#4F46E5', fontSize: 11 }}
                              >
                                Host: {hostLabel}
                              </span>
                            </div>

                            <p className="text-muted small mb-2">
                              {srv.description ||
                                '• Verified agency technician • Eco-safe equipment • 30-day service warranty'}
                            </p>

                            <div className="d-flex flex-wrap align-items-center gap-3 small fw-semibold">
                              <span style={{ color: '#059669' }}>★ {srv.rating || '4.8'} (Verified)</span>
                              <span className="text-muted">|</span>
                              <span className="text-secondary">⏱ {srv.duration || 60} Mins</span>
                              <button
                                onClick={() => setDetailService(srv)}
                                className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                                style={{ color: '#4F46E5' }}
                              >
                                View Details →
                              </button>
                            </div>
                          </div>
                        </div>

                        <div
                          className="d-flex flex-row flex-md-column align-items-center align-items-md-end justify-content-between gap-2 ps-md-3"
                          style={{ minWidth: 165 }}
                        >
                          <div className="text-md-end">
                            <div className="fw-bold fs-4 lh-1">₹{srv.price}</div>
                            <small className="text-muted" style={{ fontSize: 11 }}>
                              Fixed Standard Price
                            </small>
                          </div>

                          <button onClick={() => openCheckout(srv)} className="sa-btn-dark">
                            Select Slot →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== URBAN COMPANY STYLE CATEGORY QUICK-PICKER MODAL ==================== */}
      {activeCatModal && (
        <div className="uc-modal-backdrop" onClick={() => setActiveCatModal(null)}>
          <div className="uc-modal-box" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div
              className="p-4 text-white d-flex justify-content-between align-items-center"
              style={{ background: getVisualForText(activeCatModal.name).grad }}
            >
              <div className="d-flex align-items-center gap-3">
                <div
                  className="rounded-4 d-flex align-items-center justify-content-center"
                  style={{ width: 52, height: 52, background: 'rgba(255,255,255,0.2)', fontSize: 26 }}
                >
                  {getVisualForText(activeCatModal.name).icon}
                </div>
                <div>
                  <h4 className="fw-bold mb-0">{activeCatModal.name}</h4>
                  <small className="opacity-75">
                    {getServicesByCategory(activeCatModal.id).length} Verified Packages in {city}
                  </small>
                </div>
              </div>
              <button
                onClick={() => setActiveCatModal(null)}
                className="btn btn-sm bg-white text-dark rounded-circle fw-bold"
                style={{ width: 32, height: 32 }}
              >
                ✕
              </button>
            </div>

            {/* Dynamic Sub-Services Inside This Category */}
            <div className="p-4">
              {getServicesByCategory(activeCatModal.id).length === 0 ? (
                <div className="text-center py-4 text-muted">
                  <p className="mb-3 small">
                    Is category mein abhi koi service added nahi hai. Host Portal se service add karein.
                  </p>
                  <button
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setActiveCatModal(null);
                    }}
                    className="sa-btn-dark btn-sm"
                  >
                    Browse All Services
                  </button>
                </div>
              ) : (
                <>
                  <div className="d-flex flex-column gap-3 mb-4">
                    {getServicesByCategory(activeCatModal.id).map((srv) => (
                      <div
                        key={srv.id}
                        className="uc-mini-card d-flex flex-wrap justify-content-between align-items-center gap-3"
                      >
                        <div className="flex-grow-1" style={{ minWidth: 220 }}>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="fw-bold">{srv.name}</span>
                            <span className="small fw-semibold text-success">★ 4.8</span>
                          </div>
                          <p className="text-muted small mb-1">
                            {srv.description || 'Verified doorstep service with 30-day warranty.'}
                          </p>
                          <div className="small fw-bold text-dark">
                            ₹{srv.price} <span className="text-muted fw-normal">• ⏱ {srv.duration || 60} mins</span>
                          </div>
                        </div>

                        <button onClick={() => openCheckout(srv)} className="sa-btn-dark btn-sm">
                          Select Slot →
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="d-flex justify-content-between align-items-center pt-3 border-top">
                    <span className="small text-muted">🛡️ Zero advance • Pay via Razorpay after work</span>
                    <button onClick={scrollToServicesList} className="btn btn-sm btn-outline-dark rounded-3 fw-semibold">
                      View Full Page ↓
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SERVICE DETAILS MODAL ("VIEW DETAILS") ==================== */}
      {detailService && (
        <div className="uc-modal-backdrop" onClick={() => setDetailService(null)}>
          <div className="uc-modal-box p-4" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start pb-3 border-bottom mb-3">
              <div>
                <span className="badge rounded-pill mb-2" style={{ background: '#EEF2FF', color: '#4F46E5' }}>
                  Verified Package
                </span>
                <h5 className="fw-bold mb-0">{detailService.name}</h5>
                <small className="text-muted">⏱ {detailService.duration || 60} mins • ★ 4.8 Rated</small>
              </div>
              <button className="btn-close" onClick={() => setDetailService(null)} />
            </div>

            <p className="small text-secondary mb-3">
              {detailService.description || 'Standard verified agency service at your doorstep.'}
            </p>

            <div className="p-3 rounded-4 mb-4 small" style={{ background: '#F8FAFC' }}>
              <div className="fw-bold mb-2">What&apos;s Included:</div>
              <div className="mb-1">✓ Background-verified agency professional</div>
              <div className="mb-1">✓ Standard tools & eco-safe consumables</div>
              <div>✓ 30-day serveAdda service warranty & post-work Razorpay billing</div>
            </div>

            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="fw-bold fs-4">₹{detailService.price}</div>
                <small className="text-muted">Pay after work completion</small>
              </div>
              <button onClick={() => openCheckout(detailService)} className="sa-btn-dark px-4">
                Book This Service →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 2: SECURE BOOKING CHECKOUT ==================== */}
      {view === 'checkout' && selectedService && (
        <div className="container py-4" style={{ maxWidth: 1150 }}>
          <div className="d-flex align-items-center gap-3 mb-4">
            <button
              onClick={() => setView('explore')}
              className="btn btn-sm bg-white border rounded-3 px-3 py-2 fw-semibold"
            >
              ← Back to Catalog
            </button>
            <span className="text-muted">|</span>
            <h5 className="fw-bold mb-0">Secure Booking Checkout</h5>
          </div>

          <form onSubmit={handleConfirmBooking} className="row g-4">
            <div className="col-lg-8">
              <div className="bg-white rounded-4 border p-4 mb-4 shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <span className="fw-bold small text-uppercase text-secondary" style={{ letterSpacing: 0.7 }}>
                    1. Select Service Date
                  </span>
                  <span className="small text-success fw-semibold d-flex align-items-center gap-1">
                    <span className="live-dot" /> Live Slots Available
                  </span>
                </div>

                {dateKeys.length === 0 ? (
                  <div className="alert alert-warning rounded-3 small mb-0">
                    Abhi koi available slot nahi hai. Host Console se slots generate karein ya <code>python seed_demo.py</code> chalayein.
                  </div>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {dateKeys.map((d) => {
                      const fmt = formatDatePill(d);
                      const isActive = selectedDate === d;
                      return (
                        <div
                          key={d}
                          onClick={() => {
                            setSelectedDate(d);
                            setSelectedSlot(null);
                          }}
                          className={`sa-date-card ${isActive ? 'active' : ''}`}
                        >
                          <div className="fs-5 fw-bold lh-1">{fmt.day}</div>
                          <small className={isActive ? 'text-white-50' : 'text-muted'}>{fmt.month || d}</small>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {dateKeys.length > 0 && (
                <div className="bg-white rounded-4 border p-4 mb-4 shadow-sm">
                  <span className="fw-bold small text-uppercase text-secondary d-block mb-3" style={{ letterSpacing: 0.7 }}>
                    2. Select Time Slot (Live Lock Status)
                  </span>
                  <div className="d-flex flex-wrap gap-2">
                    {(slotsByDate[selectedDate] || []).map((sl) => (
                      <button
                        key={sl.id}
                        type="button"
                        onClick={() => setSelectedSlot(sl)}
                        className={`sa-slot-btn ${selectedSlot?.id === sl.id ? 'active' : ''}`}
                      >
                        ⏰ {formatTime(sl.start_time)}
                        {sl.end_time ? ` - ${formatTime(sl.end_time)}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-4 border p-4 mb-4 shadow-sm">
                <span className="fw-bold small text-uppercase text-secondary d-block mb-3" style={{ letterSpacing: 0.7 }}>
                  3. Service Address & Contact
                </span>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Full Name</label>
                    <input
                      type="text"
                      className="form-control rounded-3"
                      placeholder="e.g., Rahul Verma"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Mobile Number</label>
                    <input
                      type="tel"
                      className="form-control rounded-3"
                      placeholder="+91 98765 43210"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">House / Flat No, Colony & Landmark</label>
                    <input
                      type="text"
                      className="form-control rounded-3"
                      placeholder={`Flat 202, Station Road, ${city}`}
                      value={serviceAddress}
                      onChange={(e) => setServiceAddress(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-4">
              <div className="bg-white rounded-4 border p-4 shadow-sm position-sticky" style={{ top: 90 }}>
                <h6 className="fw-bold text-uppercase small text-secondary pb-3 border-bottom mb-3">
                  Booking Summary
                </h6>
                <div className="mb-3">
                  <div className="fw-bold fs-6">{selectedService.name}</div>
                  <small className="text-muted">Agency: {selectedService.tenant_name || tenantSlug.toUpperCase()}</small>
                </div>

                <div className="p-3 rounded-3 mb-3 small" style={{ background: '#F8FAFC' }}>
                  <div className="d-flex justify-content-between mb-1">
                    <span className="text-muted">Date</span>
                    <span className="fw-semibold">{selectedDate || 'Not selected'}</span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span className="text-muted">Time Slot</span>
                    <span className="fw-semibold">{selectedSlot ? formatTime(selectedSlot.start_time) : 'Pick a slot'}</span>
                  </div>
                </div>

                <div className="small pb-3 border-bottom">
                  <div className="d-flex justify-content-between mb-2 text-muted">
                    <span>Service Charge</span>
                    <span className="text-dark fw-semibold">₹{basePrice.toFixed(2)}</span>
                  </div>
                  <div className="d-flex justify-content-between mb-2 text-muted">
                    <span>GST (18%)</span>
                    <span className="text-dark fw-semibold">₹{gstAmount.toFixed(2)}</span>
                  </div>
                  <div className="d-flex justify-content-between text-success fw-semibold">
                    <span>Payable Right Now</span>
                    <span>₹0.00</span>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center py-3">
                  <div>
                    <div className="fw-bold">Total Payable Amount</div>
                    <small className="text-muted" style={{ fontSize: 11 }}>Due after job completion</small>
                  </div>
                  <span className="fw-bold fs-4" style={{ color: '#4F46E5' }}>₹{totalPayable.toFixed(2)}</span>
                </div>

                <button type="submit" disabled={!selectedSlot || bookingSubmitting} className="sa-btn-dark w-100 py-3">
                  {bookingSubmitting ? 'Locking Slot...' : 'Confirm Booking (Pay Later) →'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MY BOOKINGS + POST-WORK RAZORPAY ==================== */}
      {view === 'bookings' && (
        <div className="container py-4" style={{ maxWidth: 960 }}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
              <h3 className="fw-bold mb-0">My Bookings & Invoices</h3>
              <small className="text-muted">Kaam complete hone par Razorpay se payment unlock hoga</small>
            </div>
            <button onClick={() => setView('explore')} className="sa-btn-dark">
              + Book New Service
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-white rounded-4 border p-5 text-center">
              <div style={{ fontSize: 44 }} className="mb-2">📅</div>
              <h5 className="fw-bold">Abhi koi booking nahi hai</h5>
              <button onClick={() => setView('explore')} className="sa-btn-dark mt-2">
                Explore Services
              </button>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {bookings.map((b) => {
                const srvObj = services.find(
                  (s) => String(s.id) === String(typeof b.service === 'object' ? b.service?.id : b.service)
                );
                const slotObj = slots.find(
                  (sl) => String(sl.id) === String(typeof b.slot === 'object' ? b.slot?.id : b.slot)
                );
                const rawStatus = (b.status || 'PENDING').toUpperCase();
                const isPaid =
                    paidIds.includes(b.id) ||
                    b.is_paid ||
                    rawStatus === 'PAID' ||
                    ['PAID', 'SUCCESS'].includes(String(b.payment_status || '').toUpperCase());
                const isCompleted = rawStatus === 'COMPLETED';
                const step = isPaid ? 4 : getStepIndex(rawStatus);
                const itemPrice = Number(b.total_price || b.amount || srvObj?.price || 599);
                const finalBill = +(itemPrice * 1.18).toFixed(2);

                return (
                  <div key={b.id} className="bg-white rounded-4 border p-4 shadow-sm">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                      <div>
                        <div className="d-flex align-items-center gap-2 mb-1">
                          <span className="fw-bold text-muted small">#BK-{b.id}</span>
                          <span className={`badge rounded-pill px-3 py-1 ${isPaid ? 'bg-success' : isCompleted ? 'bg-primary' : 'bg-light text-dark border'}`}>
                            {isPaid ? 'PAID ✓' : rawStatus}
                          </span>
                        </div>
                        <h5 className="fw-bold mb-1">{b.service_name || srvObj?.name || `Service #${b.service}`}</h5>
                        <div className="text-muted small">
                          🗓️ {slotObj?.date || b.date || 'Scheduled'} • ⏰ {formatTime(slotObj?.start_time) || 'Slot Locked'}
                        </div>
                      </div>

                      <div className="text-md-end">
                        <div className="fw-bold fs-4" style={{ color: '#4F46E5' }}>₹{finalBill}</div>
                        <small className="text-muted d-block mb-2">Incl. 18% GST</small>
                        {isPaid ? (
                          <span className="badge bg-success-subtle text-success border px-3 py-2">✓ Paid via Razorpay</span>
                        ) : isCompleted ? (
                          <button onClick={() => startRazorpayPayment(b, finalBill)} className="sa-btn-razorpay">
                            Pay ₹{finalBill} via Razorpay →
                          </button>
                        ) : (
                          <span className="badge bg-light text-secondary border px-3 py-2">
                            🔒 Pay unlocks after job completion
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-top d-flex justify-content-between text-center small">
                      {['Booked', 'Confirmed', 'Work Started', 'Completed', 'Paid'].map((lbl, i) => (
                        <div key={lbl} className="flex-fill">
                          <div
                            className="mx-auto mb-1 rounded-circle d-flex align-items-center justify-content-center fw-bold"
                            style={{
                              width: 24,
                              height: 24,
                              fontSize: 11,
                              background: i <= step ? '#4F46E5' : '#E2E8F0',
                              color: i <= step ? '#fff' : '#64748B',
                            }}
                          >
                            {i <= step ? '✓' : i + 1}
                          </div>
                          <span style={{ fontSize: 11, color: i <= step ? '#0F172A' : '#94A3B8', fontWeight: i <= step ? 600 : 400 }}>
                            {lbl}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== RAZORPAY TEST CHECKOUT MODAL ==================== */}
      {payBooking && (
        <div className="uc-modal-backdrop" onClick={() => !payProcessing && setPayBooking(null)}>
          <div className="uc-modal-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="p-4 text-white" style={{ background: 'linear-gradient(135deg, #072654, #2B84EA)' }}>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <span className="badge bg-white text-primary fw-bold mb-2">Razorpay Secure</span>
                  <h5 className="fw-bold mb-0">serveAdda Payment</h5>
                  <small className="opacity-75">Booking #BK-{payBooking.booking.id}</small>
                </div>
                <div className="text-end">
                  <div className="fs-4 fw-bold">₹{payBooking.amount}</div>
                  <small className="opacity-75">Test Mode</small>
                </div>
              </div>
            </div>
            <div className="p-4">
              <div className="d-flex flex-column gap-2 mb-4">
                {[
                  { id: 'UPI', label: 'UPI / QR (PhonePe, GPay, Paytm)', icon: '📱' },
                  { id: 'CARD', label: 'Credit / Debit Card', icon: '💳' },
                  { id: 'NETBANKING', label: 'Netbanking', icon: '🏦' },
                ].map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setPayMethod(m.id)}
                    className="p-3 rounded-3 d-flex align-items-center justify-content-between"
                    style={{
                      cursor: 'pointer',
                      border: payMethod === m.id ? '2px solid #2B84EA' : '1.5px solid #E2E8F0',
                      background: payMethod === m.id ? '#EFF6FF' : '#fff',
                    }}
                  >
                    <span className="small fw-semibold">{m.icon} &nbsp;{m.label}</span>
                    <input type="radio" checked={payMethod === m.id} readOnly />
                  </div>
                ))}
              </div>
              <button
                disabled={payProcessing}
                onClick={() => recordPaymentOnBackend(payBooking.booking, payBooking.amount, payMethod)}
                className="sa-btn-razorpay w-100 py-3"
              >
                {payProcessing ? 'Verifying Payment...' : `Pay ₹${payBooking.amount} Now`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast.text && (
        <div
          className="sa-toast d-flex justify-content-between align-items-center gap-3"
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

export default CustomerDashboard;