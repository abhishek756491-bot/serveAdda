import { useEffect, useMemo, useState } from 'react';
import LiveMap from '../components/LiveMap';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/useAuth';
import { POPULAR_SERVICE_CITIES, useServiceLocation } from '../hooks/useServiceLocation';

const PHOTO_MAP = {
  ac: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=900&q=80',
  cleaning: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=80',
  bathroom: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80',
  kitchen: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80',
  sofa: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=900&q=80',
  electrician: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=900&q=80',
  plumber: 'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=900&q=80',
  salon: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80',
  carpentry: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=80',
  painting: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=900&q=80',
  pest: 'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=900&q=80',
};

const getServicePhoto = (text = '') => {
  const n = text.toLowerCase();
  if (/\bac\b/.test(n) || n.includes('cool') || n.includes('appliance')) return PHOTO_MAP.ac;
  if (n.includes('bath')) return PHOTO_MAP.bathroom;
  if (n.includes('sofa') || n.includes('carpet')) return PHOTO_MAP.sofa;
  if (n.includes('kitchen')) return PHOTO_MAP.kitchen;
  if (n.includes('clean') || n.includes('home')) return PHOTO_MAP.cleaning;
  if (n.includes('electr') || n.includes('switch') || n.includes('wire') || n.includes('fan') || n.includes('mcb'))
    return PHOTO_MAP.electrician;
  if (n.includes('plumb') || n.includes('tap') || n.includes('tank') || n.includes('water') || n.includes('pipe'))
    return PHOTO_MAP.plumber;
  if (n.includes('salon') || n.includes('hair') || n.includes('beauty') || n.includes('spa')) return PHOTO_MAP.salon;
  if (n.includes('carpen') || n.includes('door') || n.includes('furniture') || n.includes('wood'))
    return PHOTO_MAP.carpentry;
  if (n.includes('paint') || n.includes('wall')) return PHOTO_MAP.painting;
  if (n.includes('pest') || n.includes('termite') || n.includes('cockroach')) return PHOTO_MAP.pest;
  return PHOTO_MAP.cleaning;
};

const formatTime = (t = '') => {
  if (!t) return '';
  if (t.includes('T')) return t.split('T')[1].slice(0, 5);
  return t.slice(0, 5);
};

const formatDatePill = (dateStr = '') => {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return { day: dateStr, month: '' };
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
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const { city, setCity } = useServiceLocation();
  const locationOptions = useMemo(() => [...new Set([city, ...POPULAR_SERVICE_CITIES])], [city]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedTenantFilter, setSelectedTenantFilter] = useState('ALL');
  const [maxPrice, setMaxPrice] = useState(5000);
  const [onlyTopRated, setOnlyTopRated] = useState(false);
  const [sortBy, setSortBy] = useState('popular');

  // Dynamic Popups
  const [activeCatModal, setActiveCatModal] = useState(null);
  const [detailService, setDetailService] = useState(null);

  // Checkout State
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [customerName, setCustomerName] = useState(user?.username || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Post-Work Razorpay Modal & Persistent Paid IDs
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

  // Customer Reviews Modal State
  const [reviewBooking, setReviewBooking] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [pickupCoords, setPickupCoords] = useState({ lat: 26.1209, lng: 85.3647 });
  const [trackBooking, setTrackBooking] = useState(null);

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

  // Auto-open service checkout if redirected from Home page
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
      const [catRes, srvRes, slotRes, bookRes, payRes, revRes] = await Promise.all([
        api.get('categories/').catch(() => {
          setToast({ type: 'error', text: 'Could not load service categories. Check the API connection.' });
          return { data: [] };
        }),
        api.get('services/').catch(() => {
          setToast({ type: 'error', text: 'Could not load services. Check the API connection.' });
          return { data: [] };
        }),
        api.get('slots/').catch(() => ({ data: [] })),
        api.get('bookings/').catch((err) => {
          const message = err.response?.status === 401
            ? 'Your sign-in expired. Please log in again to view bookings.'
            : 'Bookings could not be loaded. The service catalog is still available.';
          setToast({ type: 'error', text: message });
          return { data: [] };
        }),
        api.get('payments/').catch(() => ({ data: [] })),
        api.get('reviews/').catch(() => ({ data: [] })),
      ]);
      setCategories(catRes.data.results || catRes.data || []);
      setServices(srvRes.data.results || srvRes.data || []);
      setSlots(slotRes.data.results || slotRes.data || []);
      setBookings(bookRes.data.results || bookRes.data || []);
      setReviews(revRes.data.results || revRes.data || []);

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
      console.error('Catalog load error:', err);
      setToast({
        type: 'error',
        text: 'Could not load the service catalog. Check that the API is running and try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewBooking) return;
    setReviewSubmitting(true);
    try {
      await api.post('reviews/', {
        booking_id: reviewBooking.booking.id,
        tenant_slug: tenantSlug,
        service_name: reviewBooking.serviceName,
        customer_name: user?.username || customerName || 'Verified Customer',
        customer_email: user?.email || '',
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setToast({ type: 'success', text: `Thank you! Your ${reviewRating}★ review has been published.` });
      setReviewBooking(null);
      setReviewRating(5);
      setReviewComment('');
      await fetchAllData();
    } catch (err) {
      const msg = err.response?.data?.detail || 'Could not submit review. Please try again.';
      setToast({ type: 'error', text: msg });
    } finally {
      setReviewSubmitting(false);
    }
  };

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

  const filteredServices = useMemo(() => {
    let list = services.filter((srv) => {
      const catId = typeof srv.category === 'object' ? srv.category?.id : srv.category;
      const matchCat = selectedCategory === 'ALL' || String(catId) === String(selectedCategory);

      const srvLabel = srv.title || srv.name || '';
      const matchSearch =
        !searchQuery.trim() ||
        srvLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.description?.toLowerCase().includes(searchQuery.toLowerCase());

      const agencyName = srv.tenant_name || (typeof srv.tenant === 'object' ? srv.tenant?.name : tenantSlug);
      const matchAgency =
        selectedTenantFilter === 'ALL' ||
        agencyName?.toLowerCase() === selectedTenantFilter.toLowerCase();

      const price = Number(srv.base_price || srv.price || 0);
      const matchPrice = price <= Number(maxPrice);

      const rating = Number(srv.rating || 4.8);
      const matchRating = !onlyTopRated || rating >= 4.5;

      return matchCat && matchSearch && matchAgency && matchPrice && matchRating;
    });

    if (sortBy === 'price_low') {
      list = [...list].sort((a, b) => Number(a.base_price || a.price || 0) - Number(b.base_price || b.price || 0));
    }
    if (sortBy === 'price_high') {
      list = [...list].sort((a, b) => Number(b.base_price || b.price || 0) - Number(a.base_price || a.price || 0));
    }
    return list;
  }, [services, selectedCategory, searchQuery, selectedTenantFilter, maxPrice, onlyTopRated, sortBy, tenantSlug]);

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

  // Exclude booked, host-blocked, and expired past slots
  const nowObj = new Date();
  const todayStr = `${nowObj.getFullYear()}-${String(nowObj.getMonth() + 1).padStart(2, '0')}-${String(
    nowObj.getDate()
  ).padStart(2, '0')}`;
  const currentHHMM = `${String(nowObj.getHours()).padStart(2, '0')}:${String(nowObj.getMinutes()).padStart(2, '0')}`;

  const availableSlots = useMemo(() => {
    return slots
      .filter((sl) => {
        if (sl.is_booked === true || sl.is_available === false || sl.status === 'BOOKED') return false;

        const serviceTenant = selectedService?.tenant?.id || selectedService?.tenant;
        const slotTenant = sl.tenant?.id || sl.tenant;
        if (serviceTenant && slotTenant && String(serviceTenant) !== String(slotTenant)) return false;

        const d =
          sl.slot_date ||
          sl.date ||
          (sl.start_time?.includes('T') ? sl.start_time.split('T')[0] : '');
        const startHHMM = formatTime(sl.start_time);

        if (d && d < todayStr) return false;
        if (d === todayStr && startHHMM && startHHMM < currentHHMM) return false;

        if (selectedService && sl.service) {
          const slotSrvId = typeof sl.service === 'object' ? sl.service?.id : sl.service;
          return String(slotSrvId) === String(selectedService.id);
        }
        return true;
      })
      .sort((a, b) => {
        const da = a.slot_date || a.date || '';
        const db = b.slot_date || b.date || '';
        if (da !== db) return da.localeCompare(db);
        return formatTime(a.start_time).localeCompare(formatTime(b.start_time));
      });
  }, [slots, selectedService, todayStr, currentHHMM]);

  const slotsByDate = useMemo(() => {
    const grouped = {};
    availableSlots.forEach((sl) => {
      const d =
        sl.slot_date ||
        sl.date ||
        (sl.start_time?.includes('T') ? sl.start_time.split('T')[0] : 'Upcoming');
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

  const basePrice = Number(selectedService?.base_price || selectedService?.price || 0);
  const gstAmount = +(basePrice * 0.18).toFixed(2);
  const totalPayable = +(basePrice + gstAmount).toFixed(2);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedService || !selectedSlot) {
      setToast({ type: 'error', text: 'Please select an available time slot first.' });
      return;
    }
    setBookingSubmitting(true);
    try {
      const fullAddress = [customerName, customerPhone, serviceAddress, city].filter(Boolean).join(', ');
      const createdRes = await api.post('bookings/', {
        service: selectedService.id,
        slot: selectedSlot.id,
        address: fullAddress || city,
      });
      if (createdRes.data?.id) {
        await api.patch(`bookings/${createdRes.data.id}/location/`, {
          customer_lat: pickupCoords.lat,
          customer_lng: pickupCoords.lng,
        }).catch(() => {});
      }
      setToast({
        type: 'success',
        text: 'Booking request sent. It will show as confirmed after the host accepts it.',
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
        text: typeof msg === 'object' ? JSON.stringify(msg) : 'Booking failed. Please try again.',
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
        theme: { color: '#0F766E' },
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
          background: rgba(255, 255, 255, 0.92);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        }
        .sa-brand-pill {
          background: linear-gradient(135deg, #102A43, #0F766E);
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
        .sa-loc-box { width: 205px; min-width: 0; flex: 0 0 205px; }
        .sa-search-wrap:focus-within {
          background: #fff;
          border-color: #0F766E;
          box-shadow: 0 0 0 4px rgba(15, 118, 110, 0.12);
        }
        .sa-loc-box select, .sa-search-wrap input {
          border: none;
          outline: none;
          background: transparent;
          font-size: 14px;
          width: 100%;
        }
        .sa-loc-box select { min-width: 0; flex: 1; font-weight: 600; cursor: pointer; text-overflow: ellipsis; }

        .sa-hero-card {
          background: linear-gradient(145deg, #fff 0%, #F3FBF9 100%);
          border-radius: 24px;
          border: 1px solid rgba(15, 118, 110, 0.12);
          box-shadow: 0 16px 36px -18px rgba(16, 42, 67, 0.16);
          animation: fadeUp 0.4s ease;
        }
        .sa-cat-tile {
          background: #F8FAFC;
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          overflow: hidden;
          text-align: center;
          cursor: pointer;
          transition: all 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .sa-cat-tile:hover {
          transform: translateY(-5px);
          background: #fff;
          border-color: #14B8A6;
          box-shadow: 0 14px 24px -10px rgba(15, 118, 110, 0.24);
        }
        .sa-cat-tile.active {
          border-color: #0F766E;
          background: #E8F7F4;
          box-shadow: 0 10px 22px -10px rgba(15, 118, 110, 0.28);
        }
        .sa-cat-photo {
          width: 100%;
          height: 72px;
          object-fit: cover;
          display: block;
          transition: transform 0.35s ease;
        }
        .sa-cat-tile:hover .sa-cat-photo { transform: scale(1.08); }

        .sa-promo-banner {
          border-radius: 24px;
          background: linear-gradient(-45deg, #102A43, #0F766E, #0D9488, #38B2AC);
          background-size: 300% 300%;
          animation: gradShift 10s ease infinite;
          color: #fff;
          box-shadow: 0 18px 38px -12px rgba(15, 118, 110, 0.35);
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
          padding: 16px;
          transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          animation: fadeUp 0.4s ease both;
        }
        .sa-srv-row:hover {
          transform: translateY(-4px);
          border-color: rgba(99, 102, 241, 0.35);
          box-shadow: 0 18px 34px -14px rgba(15, 23, 42, 0.14);
        }
        .sa-srv-photo-wrap {
          width: 132px;
          height: 112px;
          border-radius: 16px;
          overflow: hidden;
          flex-shrink: 0;
          background: #E2E8F0;
          position: relative;
        }
        .sa-srv-photo-wrap img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.4s ease;
        }
        .sa-srv-row:hover .sa-srv-photo-wrap img { transform: scale(1.08); }

        .sa-btn-dark {
          background: linear-gradient(135deg, #0F766E, #0D9488);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          padding: 10px 18px;
          box-shadow: 0 8px 18px -6px rgba(15, 118, 110, 0.38);
          transition: all 0.22s ease;
        }
        .sa-btn-dark:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px -6px rgba(15, 118, 110, 0.5);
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
          background: linear-gradient(135deg, #0F766E, #0D9488);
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
          padding: 12px 14px;
          transition: all 0.2s ease;
        }
        .uc-mini-card:hover {
          border-color: #14B8A6;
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
              <select aria-label="Choose service location" value={city} onChange={(e) => setCity(e.target.value)}>
                {locationOptions.map((option) => <option key={option} value={option}>{option}</option>)}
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
              onClick={() => navigate('/')}
              className="btn btn-sm bg-light border rounded-3 px-3 py-2 fw-semibold d-none d-lg-inline-block"
            >
              Home
            </button>
            <button
              onClick={() => navigate('/register?tab=host')}
              className="btn btn-sm fw-semibold rounded-3 px-3 py-2 d-none d-md-inline-block"
              style={{ background: '#E6F6F3', color: '#0F766E' }}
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
                        style={{ color: '#0F766E' }}
                      >
                        Show All Categories ({services.length})
                      </button>
                    )}
                  </div>
                  <p className="text-muted small mb-0">
                    Click any category below to view live services and instant booking slots in {city}
                  </p>
                </div>

                {loading ? (
                  <p className="text-muted small mb-0">Loading live categories...</p>
                ) : categories.length === 0 ? (
                  <div className="rounded-4 border p-4 p-lg-5 text-center" style={{ background: '#F3FBF9' }}>
                    <div className="mb-2" style={{ fontSize: 34 }}>🧰</div>
                    <h5 className="fw-bold mb-2">We’re preparing services in {city}</h5>
                    <p className="text-muted small mb-3">
                      The catalogue is empty right now. Please refresh in a moment or contact your local service partner.
                    </p>
                    <button type="button" onClick={fetchAllData} className="sa-btn-dark btn-sm">
                      Refresh catalogue
                    </button>
                  </div>
                ) : (
                  <div className="row g-2 g-md-3">
                    {categories.map((cat) => {
                      const catPhoto = cat.image || getServicePhoto(cat.name);
                      const count = getServicesByCategory(cat.id).length;
                      const isActive = String(selectedCategory) === String(cat.id);

                      return (
                        <div className="col-4 col-sm-2" key={cat.id}>
                          <div
                            onClick={() => handleCategoryClick(cat)}
                            className={`sa-cat-tile h-100 ${isActive ? 'active' : ''}`}
                          >
                            <img
                              src={catPhoto}
                              alt={cat.name}
                              className="sa-cat-photo"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = PHOTO_MAP.cleaning;
                              }}
                            />
                            <div className="p-2">
                              <div className="fw-bold" style={{ fontSize: 12, lineHeight: 1.25 }}>
                                {cat.name}
                              </div>
                              <small
                                className="fw-semibold"
                                style={{ fontSize: 10.5, color: count > 0 ? '#0F766E' : '#94A3B8' }}
                              >
                                {count} {count === 1 ? 'Service' : 'Services'}
                              </small>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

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
                    Book any verified agency slot now. Once the technician completes your job, pay securely via Razorpay UPI or Card.
                  </p>
                </div>

                <div className="sa-promo-badge-float d-flex align-items-center justify-content-between">
                  <div>
                    <div className="small text-white-50">serveAdda Shield Protection</div>
                    <div className="fw-bold fs-6">30-Day Service Warranty Included</div>
                  </div>
                  <span className="badge bg-success rounded-pill px-3 py-2">VERIFIED</span>
                </div>
              </div>
            </div>
          </div>

          <div className="row g-4" id="services-catalog-section">
            <div className="col-lg-3">
              <div className="sa-filter-panel">
                <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
                  <span className="fw-bold small text-uppercase" style={{ letterSpacing: 0.7 }}>
                    Filters & Agencies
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
                    style={{ color: '#0F766E', fontSize: 12 }}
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
                    <span className="badge rounded-pill" style={{ background: '#E6F6F3', color: '#0F766E' }}>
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
                  <h6 className="fw-bold">No services available in this category yet</h6>
                  <p className="text-muted small mb-3">
                    Click Show All Services to browse the full catalog, or publish new services from the Host Portal.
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
                    const srvTitle = srv.title || srv.name || 'Home Service';
                    const srvPrice = srv.base_price || srv.price || 0;
                    const srvDuration = srv.duration_minutes || srv.duration || 60;
                    const srvPhoto = srv.image || getServicePhoto(`${catObj?.name || ''} ${srvTitle}`);
                    const hostLabel = srv.tenant_name || tenantSlug.toUpperCase();

                    return (
                      <div
                        key={srv.id}
                        style={{ animationDelay: `${idx * 45}ms` }}
                        className="sa-srv-row d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                      >
                        <div className="d-flex align-items-start gap-3 flex-grow-1">
                          <div
                            className="sa-srv-photo-wrap"
                            style={{ cursor: 'pointer' }}
                            onClick={() => setDetailService({ ...srv, resolvedPhoto: srvPhoto })}
                          >
                            <img
                              src={srvPhoto}
                              alt={srvTitle}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = PHOTO_MAP.cleaning;
                              }}
                            />
                            <span
                              className="badge position-absolute bottom-0 start-0 m-2 rounded-pill"
                              style={{ background: 'rgba(15,23,42,0.82)', fontSize: 10.5 }}
                            >
                              ★ {srv.rating || '4.8'}
                            </span>
                          </div>

                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <h5
                                className="fw-bold mb-0"
                                style={{ fontSize: 17.5, cursor: 'pointer' }}
                                onClick={() => setDetailService({ ...srv, resolvedPhoto: srvPhoto })}
                              >
                                {srvTitle}
                              </h5>
                              <span
                                className="badge rounded-pill px-2 py-1"
                                style={{ background: '#E6F6F3', color: '#0F766E', fontSize: 11 }}
                              >
                                Agency: {hostLabel}
                              </span>
                            </div>

                            <p className="text-muted small mb-2">
                              {srv.description ||
                                'Verified agency technician • Eco-safe equipment • 30-day service warranty'}
                            </p>

                            <div className="d-flex flex-wrap align-items-center gap-3 small fw-semibold">
                              <span style={{ color: '#059669' }}>✓ Verified Professional</span>
                              <span className="text-muted">|</span>
                              <span className="text-secondary">⏱ {srvDuration} Mins</span>
                              <button
                                onClick={() => setDetailService({ ...srv, resolvedPhoto: srvPhoto })}
                                className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                                style={{ color: '#0F766E' }}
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
                            <div className="fw-bold fs-4 lh-1">₹{srvPrice}</div>
                            <small className="text-success fw-medium" style={{ fontSize: 11 }}>
                              Pay after work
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

      {/* ==================== CATEGORY QUICK-PICKER MODAL ==================== */}
      {activeCatModal && (
        <div className="uc-modal-backdrop" onClick={() => setActiveCatModal(null)}>
          <div className="uc-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="position-relative" style={{ height: 175 }}>
              <img
                src={activeCatModal.image || getServicePhoto(activeCatModal.name)}
                alt={activeCatModal.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  e.currentTarget.src = PHOTO_MAP.cleaning;
                }}
              />
              <div
                className="position-absolute d-flex flex-column justify-content-end p-4 text-white"
                style={{
                  inset: 0,
                  background: 'linear-gradient(180deg, rgba(15,23,42,0.12) 20%, rgba(15,23,42,0.88) 100%)',
                }}
              >
                <button
                  onClick={() => setActiveCatModal(null)}
                  className="btn btn-sm bg-white text-dark rounded-circle fw-bold position-absolute top-0 end-0 m-3 shadow"
                  style={{ width: 34, height: 34 }}
                >
                  ✕
                </button>
                <h4 className="fw-bold mb-0">{activeCatModal.name}</h4>
                <small className="text-white-50">
                  {getServicesByCategory(activeCatModal.id).length} Verified Packages in {city}
                </small>
              </div>
            </div>

            <div className="p-4">
              {getServicesByCategory(activeCatModal.id).length === 0 ? (
                <div className="text-center py-4 text-muted">
                  <p className="mb-3 small">
                    No services have been added to this category yet. Add services from the Host Portal.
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
                    {getServicesByCategory(activeCatModal.id).map((srv) => {
                      const title = srv.title || srv.name || 'Service';
                      const photo = srv.image || getServicePhoto(`${activeCatModal.name} ${title}`);
                      return (
                        <div
                          key={srv.id}
                          className="uc-mini-card d-flex flex-wrap justify-content-between align-items-center gap-3"
                        >
                          <div className="d-flex align-items-center gap-3 flex-grow-1" style={{ minWidth: 230 }}>
                            <img
                              src={photo}
                              alt={title}
                              className="rounded-3"
                              style={{ width: 68, height: 68, objectFit: 'cover', flexShrink: 0 }}
                              onError={(e) => {
                                e.currentTarget.src = PHOTO_MAP.cleaning;
                              }}
                            />
                            <div>
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <span className="fw-bold small">{title}</span>
                                <span className="small fw-semibold text-success">★ {srv.rating || '4.8'}</span>
                              </div>
                              <div className="small fw-bold text-dark">
                                ₹{srv.base_price || srv.price}{' '}
                                <span className="text-muted fw-normal">
                                  • ⏱ {srv.duration_minutes || srv.duration || 60} mins
                                </span>
                              </div>
                            </div>
                          </div>

                          <button onClick={() => openCheckout(srv)} className="sa-btn-dark btn-sm">
                            Select Slot →
                          </button>
                        </div>
                      );
                    })}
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

      {/* ==================== SERVICE DETAILS MODAL ==================== */}
      {detailService && (
        <div className="uc-modal-backdrop" onClick={() => setDetailService(null)}>
          <div className="uc-modal-box" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="position-relative" style={{ height: 210 }}>
              <img
                src={detailService.resolvedPhoto || detailService.image || getServicePhoto(detailService.title || detailService.name)}
                alt={detailService.title || detailService.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  e.currentTarget.src = PHOTO_MAP.cleaning;
                }}
              />
              <button
                onClick={() => setDetailService(null)}
                className="btn btn-sm bg-white text-dark rounded-circle fw-bold position-absolute top-0 end-0 m-3 shadow"
                style={{ width: 34, height: 34 }}
              >
                ✕
              </button>
              <span className="badge bg-dark position-absolute bottom-0 start-0 m-3 px-3 py-2 rounded-pill">
                ★ {detailService.rating || '4.8'} • Verified Package
              </span>
            </div>

            <div className="p-4">
              <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <h5 className="fw-bold mb-0">{detailService.title || detailService.name}</h5>
                  <small className="text-muted">
                    ⏱ {detailService.duration_minutes || detailService.duration || 60} mins
                  </small>
                </div>
                <span className="badge bg-success-subtle text-success rounded-pill px-3 py-2">
                  Pay After Work
                </span>
              </div>

              <p className="small text-secondary mb-3">
                {detailService.description || 'Standard verified agency service delivered at your doorstep.'}
              </p>

              <div className="p-3 rounded-4 mb-4 small" style={{ background: '#F8FAFC' }}>
                <div className="fw-bold mb-2">What&apos;s Included:</div>
                <div className="mb-1">✓ Background-verified agency professional</div>
                <div className="mb-1">✓ Standard tools & eco-safe consumables</div>
                <div>✓ 30-day serveAdda service warranty & post-work Razorpay billing</div>
              </div>

              <div className="d-flex justify-content-between align-items-center pt-3 border-top">
                <div>
                  <div className="fw-bold fs-4">₹{detailService.base_price || detailService.price}</div>
                  <small className="text-muted">₹0 advance payment required</small>
                </div>
                <button onClick={() => openCheckout(detailService)} className="sa-btn-dark px-4">
                  Book This Service →
                </button>
              </div>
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
                    No upcoming slots available right now. Generate new slots from the Host Console.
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
                    <div className="col-12">
                    <label className="form-label small fw-semibold">Pin Exact Doorstep Location (Real-Time Map)</label>
                    <LiveMap
                      mode="picker"
                      initialLat={pickupCoords.lat}
                      initialLng={pickupCoords.lng}
                      onLocationPick={({ lat, lng, address }) => {
                        setPickupCoords({ lat, lng });
                        if (address) setServiceAddress(address);
                      }}
                    />
                  </div>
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
                <div className="d-flex align-items-center gap-3 mb-3">
                  <img
                    src={selectedService.image || getServicePhoto(selectedService.title || selectedService.name)}
                    alt={selectedService.title || selectedService.name}
                    className="rounded-3"
                    style={{ width: 58, height: 58, objectFit: 'cover', flexShrink: 0 }}
                  />
                  <div>
                    <div className="fw-bold small">{selectedService.title || selectedService.name}</div>
                    <small className="text-muted">Agency: {selectedService.tenant_name || tenantSlug.toUpperCase()}</small>
                  </div>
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
                  <span className="fw-bold fs-4" style={{ color: '#0F766E' }}>₹{totalPayable.toFixed(2)}</span>
                </div>

                <button type="submit" disabled={!selectedSlot || bookingSubmitting} className="sa-btn-dark w-100 py-3">
                  {bookingSubmitting ? 'Locking Slot...' : 'Confirm Booking (Pay Later) →'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MY BOOKINGS + POST-WORK RAZORPAY + REVIEWS ==================== */}
      {view === 'bookings' && (
        <div className="container py-4" style={{ maxWidth: 960 }}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
              <h3 className="fw-bold mb-0">My Bookings & Invoices</h3>
              <small className="text-muted">Razorpay payment unlocks automatically once the service is completed</small>
            </div>
            <button onClick={() => setView('explore')} className="sa-btn-dark">
              + Book New Service
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-white rounded-4 border p-5 text-center">
              <h5 className="fw-bold">No bookings yet</h5>
              <p className="text-muted small mb-3">Book a verified home service with zero advance payment.</p>
              <button onClick={() => setView('explore')} className="sa-btn-dark mt-1">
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
                const itemPrice = Number(b.total_price || b.amount || srvObj?.base_price || srvObj?.price || 599);
                const finalBill = +(itemPrice * 1.18).toFixed(2);
                const bookedName = b.service_name || srvObj?.title || srvObj?.name || `Service #${b.service}`;
                const existingRev = reviews.find((r) => Number(r.booking_id) === Number(b.id));

                return (
                  <div key={b.id} className="bg-white rounded-4 border p-4 shadow-sm">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                      <div className="d-flex align-items-center gap-3">
                        <img
                          src={srvObj?.image || getServicePhoto(bookedName)}
                          alt={bookedName}
                          className="rounded-3 d-none d-sm-block"
                          style={{ width: 68, height: 68, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="fw-bold text-muted small">#BK-{b.id}</span>
                            <span
                              className={`badge rounded-pill px-3 py-1 ${
                                isPaid ? 'bg-success' : isCompleted ? 'bg-primary' : 'bg-light text-dark border'
                              }`}
                            >
                              {isPaid ? 'PAID ✓' : rawStatus}
                            </span>
                          </div>
                          <h5 className="fw-bold mb-1">{bookedName}</h5>
                          <div className="text-muted small">
                            🗓️ {slotObj?.slot_date || slotObj?.date || b.date || 'Scheduled'} • ⏰{' '}
                            {formatTime(slotObj?.start_time) || 'Slot Locked'}
                          </div>
                        </div>
                      </div>

                      <div className="text-md-end">
                        <div className="fw-bold fs-4" style={{ color: '#0F766E' }}>₹{finalBill}</div>
                        <small className="text-muted d-block mb-2">Incl. 18% GST</small>
                        {isPaid ? (
                          <span className="badge bg-success-subtle text-success border px-3 py-2">
                            ✓ Paid via Razorpay
                          </span>
                        ) : isCompleted ? (
                          <button onClick={() => startRazorpayPayment(b, finalBill)} className="sa-btn-razorpay">
                            Pay ₹{finalBill} via Razorpay →
                          </button>
                        ) : (
                          <span className="badge bg-light text-secondary border px-3 py-2">
                            🔒 Payment unlocks after job completion
                          </span>
                        )}

                        {(isCompleted || isPaid) && (
                          <div className="mt-2">
                            {existingRev ? (
                              <span className="badge bg-warning-subtle text-warning-emphasis border px-3 py-2">
                                {'★'.repeat(existingRev.rating)} Rated {existingRev.rating}/5
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewRating(5);
                                  setReviewComment('');
                                  setReviewBooking({ booking: b, serviceName: bookedName });
                                }}
                                className="btn btn-sm btn-outline-primary rounded-3 fw-semibold px-3"
                              >
                                ★ Rate & Review Service
                              </button>
                            )}
                          </div>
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
                              background: i <= step ? '#0F766E' : '#E2E8F0',
                              color: i <= step ? '#fff' : '#64748B',
                            }}
                          >
                            {i <= step ? '✓' : i + 1}
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              color: i <= step ? '#0F172A' : '#94A3B8',
                              fontWeight: i <= step ? 600 : 400,
                            }}
                          >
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

      {/* ==================== CUSTOMER REVIEW MODAL ==================== */}
      {reviewBooking && (
        <div className="uc-modal-backdrop" onClick={() => !reviewSubmitting && setReviewBooking(null)}>
          <div className="uc-modal-box p-4" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start pb-3 border-bottom mb-3">
              <div>
                <span className="badge rounded-pill mb-1" style={{ background: '#FFFBEB', color: '#D97706' }}>
                  VERIFIED SERVICE FEEDBACK
                </span>
                <h5 className="fw-bold mb-0">{reviewBooking.serviceName}</h5>
                <small className="text-muted">Booking #BK-{reviewBooking.booking.id}</small>
              </div>
              <button className="btn-close" onClick={() => !reviewSubmitting && setReviewBooking(null)} />
            </div>

            <form onSubmit={handleSubmitReview}>
              <div className="mb-3 text-center">
                <label className="form-label small fw-semibold d-block text-secondary">
                  Tap to rate your experience
                </label>
                <div className="d-inline-flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="btn border-0 p-1"
                      style={{
                        fontSize: 34,
                        lineHeight: 1,
                        color: star <= reviewRating ? '#F59E0B' : '#CBD5E1',
                      }}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <div className="small fw-bold text-dark mt-1">{reviewRating} out of 5 Stars</div>
              </div>

              <div className="mb-4">
                <label className="form-label small fw-semibold">Write your review</label>
                <textarea
                  rows="3"
                  className="form-control rounded-3"
                  placeholder="Share how the technician performed, punctuality, and service quality..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  required
                />
              </div>

              <button type="submit" disabled={reviewSubmitting} className="sa-btn-dark w-100 py-3">
                {reviewSubmitting ? 'Submitting Review...' : 'Submit Review →'}
              </button>
            </form>
          </div>
        </div>
      )}
       
       {trackBooking && (
        <div className="uc-modal-backdrop" onClick={() => setTrackBooking(null)}>
          <div className="uc-modal-box p-4" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center pb-3 border-bottom mb-3">
              <div>
                <h5 className="fw-bold mb-0">Live Technician Tracking — #BK-{trackBooking.id}</h5>
                <small className="text-muted">{trackBooking.address}</small>
              </div>
              <button className="btn-close" onClick={() => setTrackBooking(null)} />
            </div>
            <LiveMap mode="tracking" role="CUSTOMER" bookingId={trackBooking.id} />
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
