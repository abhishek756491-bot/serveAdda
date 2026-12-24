import { useCallback, useEffect, useMemo, useState } from 'react';
import LiveMap from '../components/LiveMap';
import api from '../api/axios';
import { useAuth } from '../context/useAuth';

const SAAS_PLANS = [
  {
    id: 'FREE',
    name: 'Free Trial',
    shortName: 'FREE TIER',
    price: 0,
    durationDays: 14,
    limit: 5,
    badge: 'Getting Started',
    tagline: 'Ideal for solo technicians testing the platform',
    features: [
      'Up to 5 Active Service Listings',
      'Basic 7-Day Slot Generator',
      'Standard Booking State Management',
      '14-Day Free Trial Access',
    ],
  },
  {
    id: 'STARTER',
    name: 'Starter Agency',
    shortName: 'STARTER TIER',
    price: 499,
    durationDays: 30,
    limit: 20,
    badge: 'Popular for Teams',
    tagline: 'Built for growing local home-service agencies',
    features: [
      'Up to 20 Active Service Listings',
      'Automated 18% GST Invoice Generation',
      'Priority Search Placement in City',
      'Razorpay Instant Settlement Tracking',
    ],
  },
  {
    id: 'PRO',
    name: 'Pro Enterprise',
    shortName: 'PRO TIER',
    price: 999,
    durationDays: 30,
    limit: 50,
    badge: 'Best Value',
    tagline: 'Full multi-tenant scale for high-volume agencies',
    features: [
      'Up to 50 Active Service Listings',
      'Featured Top-Agency Discovery Badge',
      'Zero Platform Commission on Bookings',
      'Dedicated 24/7 Priority Partner Support',
    ],
  },
];

const formatTime = (t = '') => {
  if (!t) return '';
  if (t.includes('T')) return t.split('T')[1].slice(0, 5);
  return t.slice(0, 5);
};

const formatDisplayDate = (isoStr) => {
  if (!isoStr) return '—';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getDaysRemaining = (isoStr) => {
  if (!isoStr) return 0;
  const diffMs = new Date(isoStr).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
};

const addDaysISO = (days) => {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString();
};

const pickPositiveNumber = (...values) => {
  for (const v of values) {
    const num = Number(v);
    if (!Number.isNaN(num) && num > 0) return num;
  }
  return 0;
};

const HostDashboard = () => {
  const { user, logout } = useAuth();
  const tenantSlug = localStorage.getItem('tenant_slug') || 'cleanpro';
  const subStorageKey = `sa_tenant_subscription_${tenantSlug}`;

  const [activeNav, setActiveNav] = useState('overview');

  // API Data
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [slots, setSlots] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  // Dynamic SaaS Subscription State (persisted per tenant)
  const [subscription, setSubscription] = useState(() => {
    try {
      const saved = localStorage.getItem(subStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore malformed local subscription data and use the free trial defaults.
    }
    return {
      planId: 'FREE',
      status: 'TRIAL',
      startedAt: new Date().toISOString(),
      expiresAt: addDaysISO(14),
      autoRenew: true,
      invoices: [],
    };
  });

  // Razorpay Subscription Upgrade Modal State
  const [upgradeTargetPlan, setUpgradeTargetPlan] = useState(null);
  const [subPayMethod, setSubPayMethod] = useState('UPI');
  const [subPayProcessing, setSubPayProcessing] = useState(false);
  const [hostTrackBooking, setHostTrackBooking] = useState(null);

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
  // Slot & Working Hours Manager States
  const [selectedSlotDate, setSelectedSlotDate] = useState('UPCOMING');
  const [slotStatusFilter, setSlotStatusFilter] = useState('ALL');
  const [busySlotId, setBusySlotId] = useState(null);
  const [clearingExpired, setClearingExpired] = useState(false);

  // Action states & toast
  const [updatingBookingId, setUpdatingBookingId] = useState(null);
  const [toast, setToast] = useState({ type: '', text: '' });

  const currentPlan = useMemo(
    () => SAAS_PLANS.find((p) => p.id === subscription.planId) || SAAS_PLANS[0],
    [subscription.planId]
  );

  const daysLeft = getDaysRemaining(subscription.expiresAt);
  const isExpired = daysLeft === 0 || subscription.status === 'EXPIRED';
  const effectiveSubStatus = isExpired ? 'EXPIRED' : subscription.status;

  useEffect(() => {
    const refreshOrders = async () => {
      try {
        const [bookingsResponse, reviewsResponse, paymentsResponse] = await Promise.all([
          api.get('bookings/'),
          api.get(`reviews/?tenant=${tenantSlug}`),
          api.get('payments/'),
        ]);
        setBookings(bookingsResponse.data.results || bookingsResponse.data || []);
        setReviews(reviewsResponse.data.results || reviewsResponse.data || []);
        setPayments(paymentsResponse.data.results || paymentsResponse.data || []);
      } catch (error) {
        console.error('Could not refresh host bookings:', error);
      }
    };
    const timer = window.setInterval(refreshOrders, 10000);
    return () => window.clearInterval(timer);
  }, [tenantSlug]);

  useEffect(() => {
    try {
      localStorage.setItem(subStorageKey, JSON.stringify(subscription));
    } catch {
      // The server remains the source of truth if local storage is unavailable.
    }
  }, [subscription, subStorageKey]);

  useEffect(() => {
    if (!toast.text) return;
    const t = setTimeout(() => setToast({ type: '', text: '' }), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchHostData = useCallback(async () => {
    try {
      const [bRes, sRes, cRes, slRes, pRes, rRes, subRes] = await Promise.all([
        api.get('bookings/'),
        api.get('services/'),
        api.get('categories/'),
        api.get('slots/'),
        api.get('payments/').catch(() => ({ data: [] })),
        api.get(`reviews/?tenant=${tenantSlug}`).catch(() => ({ data: [] })),
        api.get(`host/subscription/?tenant=${tenantSlug}`).catch(() => ({ data: null })),
      ]);

      const bList = bRes.data.results || bRes.data || [];
      const sList = sRes.data.results || sRes.data || [];
      const cList = cRes.data.results || cRes.data || [];
      const slList = slRes.data.results || slRes.data || [];
      const pList = pRes.data.results || pRes.data || [];
      const rList = rRes.data.results || rRes.data || [];

      setBookings(bList);
      setServices(sList);
      setCategories(cList);
      setSlots(slList);
      setPayments(pList);
      setReviews(rList);
      if (subRes?.data?.plan) {
        setSubscription({
          planId: subRes.data.plan,
          status: subRes.data.status === 'BLOCKED' ? 'EXPIRED' : subRes.data.status,
          startedAt: subRes.data.started_at,
          expiresAt: subRes.data.expires_at,
          autoRenew: Boolean(subRes.data.auto_renew),
          invoices: subRes.data.invoices || [],
        });
      }

      if (cList.length > 0) setSrvCategory((current) => current || String(cList[0].id));
      if (sList.length > 0) setSlotServiceId((current) => current || String(sList[0].id));
    } catch (err) {
      console.error('Host fetch error:', err);
      setToast({
        type: 'error',
        text: 'Unable to load host data. Please check the backend server and your login session.',
      });
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchHostData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchHostData]);

  // Safe Pricing & Payment Resolver
  const getBookingPricing = useCallback((b) => {
    const srvId = typeof b.service === 'object' ? b.service?.id : b.service || b.service_id;
    const srvObj = services.find((s) => String(s.id) === String(srvId));
    const payObj = payments.find(
      (p) => String(typeof p.booking === 'object' ? p.booking?.id : p.booking) === String(b.id)
        && p.status === 'SUCCESS'
    );

    const isPaid = Boolean(payObj);

    const baseAmount = pickPositiveNumber(
      b.base_price,
      srvObj?.base_price,
      srvObj?.price,
      b.total_price,
      b.amount,
      payObj ? Number(payObj.amount) / 1.18 : 0
    );

    const gstAmount = +(baseAmount * 0.18).toFixed(2);
    const totalWithGst = pickPositiveNumber(
      payObj?.amount,
      b.final_amount,
      +(baseAmount + gstAmount).toFixed(2)
    );

    return {
      srvObj,
      payObj,
      isPaid,
      baseAmount: +baseAmount.toFixed(2),
      gstAmount,
      totalWithGst: +totalWithGst.toFixed(2),
    };
  }, [payments, services]);

  // KPI & Earnings Calculations
  const kpis = useMemo(() => {
    const pending = bookings.filter((b) => (b.status || 'PENDING').toUpperCase() === 'PENDING').length;
    const inProgress = bookings.filter((b) =>
      ['IN_PROGRESS', 'IN-PROGRESS'].includes((b.status || '').toUpperCase())
    ).length;

    let totalRevenue = 0;
    let paidRevenue = 0;
    let pendingRevenue = 0;

    bookings.forEach((b) => {
      const st = (b.status || 'PENDING').toUpperCase();
      if (['CANCELLED', 'REJECTED'].includes(st)) return;

      const { isPaid, totalWithGst } = getBookingPricing(b);

      if (isPaid || ['COMPLETED', 'PAID', 'CONFIRMED', 'IN_PROGRESS', 'IN-PROGRESS'].includes(st)) {
        totalRevenue += totalWithGst;
        if (isPaid) {
          paidRevenue += totalWithGst;
        } else {
          pendingRevenue += totalWithGst;
        }
      }
    });

    return {
      totalOrders: bookings.length,
      pending,
      inProgress,
      revenue: +totalRevenue.toFixed(2),
      paidRevenue: +paidRevenue.toFixed(2),
      pendingRevenue: +pendingRevenue.toFixed(2),
      activeCatalog: services.length,
    };
  }, [bookings, getBookingPricing, services.length]);

  // Subscription Upgrade / Switch Flow
 const handleSelectPlan = async (plan) => {
    if (plan.id === subscription.planId && !isExpired) return;
    setSubPayProcessing(true);
    try {
      const res = await api.post('host/subscription/create-order/', { plan: plan.id });

      if (res.data.mode === 'FREE') {
        const s = res.data.subscription;
        setSubscription({
          planId: s.plan,
          status: s.status,
          startedAt: s.started_at,
          expiresAt: s.expires_at,
          autoRenew: Boolean(s.auto_renew),
          invoices: s.invoices || [],
        });
        setToast({ type: 'success', text: 'Switched to Free Trial plan.' });
        return;
      }

      if (res.data.mode === 'LIVE' && window.Razorpay) {
        const options = {
          key: res.data.razorpay_key_id,
          amount: res.data.amount_paise,
          currency: 'INR',
          order_id: res.data.razorpay_order_id,
          name: 'serveAdda SaaS Billing',
          description: `${res.data.plan_name} (30 Days)`,
          prefill: { email: user?.email || '' },
          theme: { color: '#0F766E' },
          handler: async (rzpResp) => {
            await verifySubscriptionOrder(
              res.data.invoice_id,
              rzpResp.razorpay_order_id,
              rzpResp.razorpay_payment_id,
              rzpResp.razorpay_signature,
              'RAZORPAY'
            );
          },
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        setUpgradeTargetPlan({
          ...plan,
          invoiceId: res.data.invoice_id,
          orderId: res.data.razorpay_order_id,
          baseAmount: res.data.base_amount,
          gstAmount: res.data.gst_amount,
          totalAmount: res.data.total_amount,
        });
      }
    } catch (err) {
      const code = err.response?.status || 'NO_RESPONSE';
      const data = err.response?.data;
      const msg =
        data?.detail ||
        data?.error ||
        (typeof data === 'string' ? data.slice(0, 120) : '') ||
        err.message;
      console.error('Create order error:', code, data || err);
      setToast({
        type: 'error',
        text: `Order Error ${code}: ${msg}`,
      });
    } finally {
      setSubPayProcessing(false);
    }
  };

  const verifySubscriptionOrder = async (invoiceId, orderId, paymentId = '', signature = '', method = 'UPI') => {
    setSubPayProcessing(true);
    try {
      const res = await api.post('host/subscription/verify-payment/', {
        invoice_id: invoiceId,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
        payment_method: method,
      });
      const s = res.data.subscription;
      setSubscription({
        planId: s.plan,
        status: s.status,
        startedAt: s.started_at,
        expiresAt: s.expires_at,
        autoRenew: Boolean(s.auto_renew),
        invoices: s.invoices || [],
      });
      setUpgradeTargetPlan(null);
      setToast({
        type: 'success',
        text: `${res.data.message} Invoice: ${res.data.invoice_number}`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        text: err.response?.data?.detail || 'Payment verification failed.',
      });
    } finally {
      setSubPayProcessing(false);
    }
  };

  const handleToggleAutoRenew = async () => {
    const next = !subscription.autoRenew;
    try {
      const res = await api.patch('host/subscription/', { auto_renew: next });
      setSubscription((prev) => ({ ...prev, autoRenew: Boolean(res.data.auto_renew) }));
      setToast({
        type: 'success',
        text: next ? 'Auto-renewal enabled in database.' : 'Auto-renewal paused.',
      });
    } catch {
      setToast({ type: 'error', text: 'Failed to update auto-renew setting.' });
    }
  };

  const handleDownloadInvoice = async (inv) => {
    try {
      const res = await api.get(`host/subscription/invoices/${inv.id}/pdf/`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.invoice_number || inv.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download PDF GST invoice.' });
    }
  };
  // Booking State Transition
  const handleStatusChange = async (bookingId, nextStatus) => {
    setUpdatingBookingId(bookingId);
    try {
      await api.patch(`bookings/${bookingId}/`, { status: nextStatus });
      setToast({
        type: 'success',
        text:
          nextStatus === 'COMPLETED'
            ? `Booking #BK-${bookingId} marked COMPLETED! Razorpay payment is now unlocked in the customer portal.`
            : `Booking #BK-${bookingId} updated to ${nextStatus}.`,
      });
      await fetchHostData();
    } catch (err) {
      if (nextStatus === 'IN_PROGRESS') {
        try {
          await api.patch(`bookings/${bookingId}/`, { status: 'IN-PROGRESS' });
          setToast({ type: 'success', text: `Booking #BK-${bookingId} started (IN-PROGRESS).` });
          await fetchHostData();
          return;
        } catch {
          // Keep the original API error below if the legacy status alias also fails.
        }
      }
      setToast({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'Failed to update booking status.'),
      });
    } finally {
      setUpdatingBookingId(null);
    }
  };

  // Save / Edit Service (with Plan Limit Enforcement)
  const handleSaveService = async (e) => {
    e.preventDefault();

    if (!editingServiceId && (isExpired || services.length >= currentPlan.limit)) {
      setToast({
        type: 'error',
        text: isExpired
          ? 'Your subscription has expired. Renew your plan in Subscription & Billing to publish new services.'
          : `Your ${currentPlan.name} plan allows up to ${currentPlan.limit} listings (currently ${services.length}). Upgrade your plan to add more.`,
      });
      setActiveNav('billing');
      return;
    }

    setSavingService(true);
    try {
      const payload = {
        title: srvTitle.trim(),
        base_price: Number(srvPrice),
        category: Number(srvCategory) || srvCategory,
        duration: Number(srvDuration) || 60,
        duration_minutes: Number(srvDuration) || 60,
        duration_mins: Number(srvDuration) || 60,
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
        text: JSON.stringify(err.response?.data || 'Failed to save service.'),
      });
    } finally {
      setSavingService(false);
    }
  };

  const handleEditServiceClick = (srv) => {
    setEditingServiceId(srv.id);
    setSrvTitle(srv.title || srv.name || '');
    setSrvPrice(String(srv.base_price || srv.price || ''));
    setSrvCategory(String(typeof srv.category === 'object' ? srv.category?.id : srv.category || ''));
    setSrvDuration(String(srv.duration_minutes || srv.duration || '60'));
    setSrvDesc(srv.description || '');
    setActiveNav('overview');
    setTimeout(() => {
      document.getElementById('quick-service-form')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleDeleteService = async (id) => {
    try {
      await api.delete(`services/${id}/`);
      setToast({ type: 'success', text: 'Service removed from catalog.' });
      await fetchHostData();
    } catch {
      setToast({ type: 'error', text: 'Failed to delete service.' });
    }
  };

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
        setToast({ type: 'error', text: 'Closing time must be later than opening time.' });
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

      if (createdCount === 0 && JSON.stringify(firstErr || '').toLowerCase().includes('format')) {
        results = await Promise.allSettled(
          batch.map((s) => api.post('slots/', buildPayload(s, true)))
        );
        createdCount = results.filter((r) => r.status === 'fulfilled').length;
        firstErr = results.find((r) => r.status === 'rejected')?.reason?.response?.data;
      }

      if (createdCount > 0) {
        setToast({ type: 'success', text: `${createdCount} live time slots generated successfully!` });
        await fetchHostData();
      } else {
        setToast({
          type: 'error',
          text: firstErr
            ? JSON.stringify(firstErr)
            : 'Could not generate slots. Please check existing slots or backend logs.',
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'An error occurred while generating slots.'),
      });
    } finally {
      setGeneratingSlots(false);
    }
  };

  // Local YYYY-MM-DD and HH:MM for accurate expiry detection
  const nowDate = new Date();
  const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(
    nowDate.getDate()
  ).padStart(2, '0')}`;
  const currentHHMM = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;

  // Enrich & chronologically sort all slots
  const enrichedSlots = useMemo(() => {
    return slots
      .map((sl) => {
        const dateKey =
          sl.slot_date ||
          sl.date ||
          (sl.start_time?.includes('T') ? sl.start_time.split('T')[0] : 'Unscheduled');
        const startHHMM = formatTime(sl.start_time) || '00:00';
        const endHHMM = formatTime(sl.end_time) || '';

        const linkedBooking = bookings.find(
          (b) =>
            String(typeof b.slot === 'object' ? b.slot?.id : b.slot) === String(sl.id) &&
            !['CANCELLED', 'REJECTED'].includes((b.status || '').toUpperCase())
        );

        const linkedService = services.find(
          (s) => String(s.id) === String(typeof sl.service === 'object' ? sl.service?.id : sl.service)
        );

        const isPastDate = dateKey !== 'Unscheduled' && dateKey < todayStr;
        const isPastTimeToday = dateKey === todayStr && startHHMM < currentHHMM;
        const isExpiredSlot = isPastDate || isPastTimeToday;

        let slotState = 'AVAILABLE';
        if (linkedBooking) {
          slotState = 'BOOKED';
        } else if (isExpiredSlot) {
          slotState = 'EXPIRED';
        } else if (sl.is_booked || sl.is_available === false) {
          slotState = 'BLOCKED';
        }

        return {
          ...sl,
          dateKey,
          startHHMM,
          endHHMM,
          linkedBooking,
          linkedService,
          isExpiredSlot,
          slotState,
        };
      })
      .sort((a, b) => {
        if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
        return a.startHHMM.localeCompare(b.startHHMM);
      });
  }, [slots, bookings, services, todayStr, currentHHMM]);

  const slotDateGroups = useMemo(() => {
    const map = {};
    enrichedSlots.forEach((sl) => {
      if (!map[sl.dateKey]) map[sl.dateKey] = [];
      map[sl.dateKey].push(sl);
    });
    return map;
  }, [enrichedSlots]);

  const upcomingDateKeys = useMemo(
    () => Object.keys(slotDateGroups).filter((d) => d >= todayStr).sort(),
    [slotDateGroups, todayStr]
  );

  const pastDateKeys = useMemo(
    () => Object.keys(slotDateGroups).filter((d) => d < todayStr).sort(),
    [slotDateGroups, todayStr]
  );

  const expiredUnbookedSlots = useMemo(
    () => enrichedSlots.filter((sl) => sl.slotState === 'EXPIRED'),
    [enrichedSlots]
  );

  const visibleSlots = useMemo(() => {
    let list = enrichedSlots;
    if (selectedSlotDate === 'UPCOMING') {
      list = list.filter((sl) => sl.dateKey >= todayStr);
    } else if (selectedSlotDate === 'PAST') {
      list = list.filter((sl) => sl.dateKey < todayStr);
    } else if (selectedSlotDate !== 'ALL') {
      list = list.filter((sl) => sl.dateKey === selectedSlotDate);
    }

    if (slotStatusFilter !== 'ALL') {
      list = list.filter((sl) => sl.slotState === slotStatusFilter);
    }
    return list;
  }, [enrichedSlots, selectedSlotDate, slotStatusFilter, todayStr]);

  const formatDateTabLabel = (d) => {
    if (d === todayStr) return 'Today';
    const dt = new Date(`${d}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
  };

  const handleToggleSlotBlock = async (sl) => {
    if (sl.linkedBooking) return;
    setBusySlotId(sl.id);
    const nextBooked = !(sl.is_booked || sl.is_available === false);
    try {
      await api.patch(`slots/${sl.id}/`, {
        is_booked: nextBooked,
        is_available: !nextBooked,
      });
      setToast({
        type: 'success',
        text: nextBooked
          ? `Slot ${sl.dateKey} (${sl.startHHMM}) blocked.`
          : `Slot ${sl.dateKey} (${sl.startHHMM}) is now available again.`,
      });
      await fetchHostData();
    } catch {
      setToast({ type: 'error', text: 'Failed to update slot availability.' });
    } finally {
      setBusySlotId(null);
    }
  };

  const handleDeleteSlot = async (sl) => {
    if (sl.linkedBooking) return;
    setBusySlotId(sl.id);
    try {
      await api.delete(`slots/${sl.id}/`);
      setToast({ type: 'success', text: `Slot ${sl.dateKey} (${sl.startHHMM}) deleted.` });
      await fetchHostData();
    } catch {
      setToast({ type: 'error', text: 'Failed to delete slot.' });
    } finally {
      setBusySlotId(null);
    }
  };

  const handleClearExpiredSlots = async () => {
    if (expiredUnbookedSlots.length === 0) return;
    setClearingExpired(true);
    try {
      const results = await Promise.allSettled(
        expiredUnbookedSlots.map((sl) => api.delete(`slots/${sl.id}/`))
      );
      const removed = results.filter((r) => r.status === 'fulfilled').length;
      setToast({
        type: 'success',
        text: `Cleaned up ${removed} expired unbooked slots from the database.`,
      });
      setSelectedSlotDate('UPCOMING');
      await fetchHostData();
    } catch {
      setToast({ type: 'error', text: 'Could not clear expired slots.' });
    } finally {
      setClearingExpired(false);
    }
  };

  const getStateBadge = (status = '', isPaid = false) => {
    const s = status.toUpperCase();
    if (isPaid || s === 'PAID')
      return { bg: '#ECFDF5', color: '#059669', border: '#A7F3D0', label: 'PAID' };
    if (s === 'COMPLETED')
      return { bg: '#ECFDF5', color: '#059669', border: '#A7F3D0', label: 'COMPLETED' };
    if (s === 'IN_PROGRESS' || s === 'IN-PROGRESS')
      return { bg: '#E6F6F3', color: '#0F766E', border: '#C7D2FE', label: 'IN-PROGRESS' };
    if (s === 'CONFIRMED')
      return { bg: '#EFF6FF', color: '#2563EB', border: '#BFDBFE', label: 'CONFIRMED' };
    if (s === 'CANCELLED' || s === 'REJECTED')
      return { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA', label: s };
    return { bg: '#FFFBEB', color: '#D97706', border: '#FDE68A', label: 'PENDING' };
  };

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const sidebarItems = [
    { id: 'overview', label: 'Overview & Live Orders', icon: '⚡' },
    { id: 'catalog', label: 'Service Catalog (CRUD)', icon: '📦' },
    { id: 'slots', label: 'Slot & Working Hours', icon: '🗓️' },
    { id: 'earnings', label: 'Earnings & Invoices', icon: '💰' },
    {
      id: 'reviews',
      label: avgRating ? `Customer Reviews (${avgRating}★)` : 'Customer Reviews',
      icon: '⭐',
    },
    { id: 'billing', label: 'Subscription & Billing', icon: '💳' },
  ];

  const agencyTitle = `${tenantSlug.charAt(0).toUpperCase() + tenantSlug.slice(1)} Services`;
  const billableBookings = bookings.filter(
    (b) => !['CANCELLED', 'REJECTED'].includes((b.status || 'PENDING').toUpperCase())
  );

  const isOverLimit = kpis.activeCatalog >= currentPlan.limit;
  const usagePercent = Math.min(100, Math.round((kpis.activeCatalog / currentPlan.limit) * 100));

  const upgradeBase = Number(upgradeTargetPlan?.price || 0);
  const upgradeGst = +(upgradeBase * 0.18).toFixed(2);
  const upgradeTotal = +(upgradeBase + upgradeGst).toFixed(2);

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
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.94) translateY(12px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }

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
          background: linear-gradient(135deg, #0F766E, #0D9488);
          color: #fff;
          box-shadow: 0 8px 20px -6px rgba(99, 102, 241, 0.65);
        }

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

        .host-panel {
          background: #fff;
          border-radius: 22px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          box-shadow: 0 10px 28px -16px rgba(15, 23, 42, 0.1);
          animation: fadeSlide 0.45s ease both;
        }

        .plan-card {
          background: #fff;
          border: 1.5px solid #E2E8F0;
          border-radius: 20px;
          padding: 22px;
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          transition: all 0.25s ease;
        }
        .plan-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 18px 36px -14px rgba(15, 23, 42, 0.14);
        }
        .plan-card.current {
          border-color: #0F766E;
          background: linear-gradient(180deg, #FAF9FF 0%, #FFFFFF 100%);
          box-shadow: 0 16px 32px -14px rgba(79, 70, 229, 0.25);
        }

        .btn-host-grad {
          background: linear-gradient(135deg, #0F766E, #0D9488);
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

        .btn-rzp {
          background: linear-gradient(135deg, #072654, #2B84EA);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-weight: 700;
          padding: 11px 18px;
          box-shadow: 0 10px 22px -6px rgba(43, 132, 234, 0.55);
          transition: all 0.22s ease;
        }
        .btn-rzp:hover:not(:disabled) {
          transform: translateY(-2px);
          color: #fff;
        }
        .btn-rzp:disabled { opacity: 0.6; }

        .live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10B981;
          display: inline-block;
          animation: pulseGlow 2s infinite;
        }

        .rzp-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.65);
          backdrop-filter: blur(6px);
          z-index: 1080;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .rzp-modal {
          width: 100%;
          max-width: 440px;
          background: #fff;
          border-radius: 24px;
          overflow: hidden;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.35);
          animation: popIn 0.24s ease;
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
            onClick={() => setActiveNav('billing')}
            className="rounded-3 p-3 mb-4 small"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              cursor: 'pointer',
            }}
          >
            <div className="text-secondary" style={{ fontSize: 11 }}>
              TENANT ID: <span className="text-white fw-semibold">{tenantSlug}</span>
            </div>
            <div className="d-flex align-items-center gap-2 mt-1">
              <span
                className="live-dot"
                style={{ background: isExpired ? '#EF4444' : '#10B981' }}
              />
              <span className="fw-semibold text-white" style={{ fontSize: 12 }}>
                {currentPlan.shortName} ({effectiveSubStatus})
              </span>
            </div>
            <div className="text-secondary mt-1" style={{ fontSize: 10.5 }}>
              Valid till: <span className="text-light">{formatDisplayDate(subscription.expiresAt)}</span>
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
          {/* 4 KPI CARDS */}
          <div className="row g-3 mb-4">
            <div className="col-sm-6 col-xl-3">
              <div className="host-kpi">
                <div className="host-kpi-accent" style={{ background: 'linear-gradient(90deg, #0F766E, #818CF8)' }} />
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
                  <span className="fs-2 fw-bold text-success">
                    ₹{kpis.revenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </span>
                  <span className="small fw-semibold text-success">Incl. GST</span>
                </div>
              </div>
            </div>

            <div className="col-sm-6 col-xl-3">
              <div
                className="host-kpi"
                style={{ animationDelay: '180ms', cursor: 'pointer' }}
                onClick={() => setActiveNav('billing')}
              >
                <div
                  className="host-kpi-accent"
                  style={{
                    background: isOverLimit
                      ? 'linear-gradient(90deg, #F59E0B, #EF4444)'
                      : 'linear-gradient(90deg, #8B5CF6, #EC4899)',
                  }}
                />
                <div className="small fw-bold text-secondary text-uppercase mb-2" style={{ fontSize: 11 }}>
                  Active Catalog Listings
                </div>
                <div className="d-flex align-items-baseline justify-content-between">
                  <span className={`fs-2 fw-bold ${isOverLimit ? 'text-danger' : ''}`}>
                    {kpis.activeCatalog} / {currentPlan.limit}
                  </span>
                  <span
                    className={`small fw-semibold ${isOverLimit ? 'text-danger' : 'text-muted'}`}
                  >
                    {isOverLimit ? 'Upgrade ↑' : `${currentPlan.name}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ==================== OVERVIEW & LIVE ORDERS ==================== */}
          {activeNav === 'overview' && (
            <>
              <div className="host-panel p-4 mb-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div>
                    <h6 className="fw-bold text-uppercase mb-0" style={{ letterSpacing: 0.6 }}>
                      Incoming Customer Bookings
                    </h6>
                    <small className="text-muted">
                      Accept the request, start the work, and mark it completed. The customer then pays and can leave a review.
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
                    <p className="mb-0 small">No customer bookings received yet.</p>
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
                          const { srvObj, isPaid, totalWithGst } = getBookingPricing(b);
                          const slotObj = slots.find(
                            (sl) => String(sl.id) === String(typeof b.slot === 'object' ? b.slot?.id : b.slot)
                          );
                          const st = (b.status || 'PENDING').toUpperCase();
                          const badge = getStateBadge(st, isPaid);
                          const isBusy = updatingBookingId === b.id;

                          return (
                            <tr key={b.id}>
                              <td className="fw-bold">#BK-{b.id}</td>
                              <td>
                                <div className="fw-semibold small">
                                  {b.customer_name || b.customer_email || `Customer #${b.customer || b.user || '1'}`}
                                </div>
                                {b.customer_phone && (
                                  <small className="d-block">
                                    <a href={`tel:${b.customer_phone}`} className="text-decoration-none">{b.customer_phone}</a>
                                  </small>
                                )}
                                {b.customer_email && (
                                  <small className="d-block text-muted">{b.customer_email}</small>
                                )}
                                <small className="d-block text-secondary mt-1">{b.address || 'Address not provided'}</small>
                              </td>
                              <td>
                                <div className="fw-semibold small">
                                  {b.service_name || srvObj?.title || srvObj?.name || `Service #${b.service}`}
                                </div>
                                {(b.service_category_name || b.service_duration_mins) && (
                                  <small className="d-block text-muted">
                                    {b.service_category_name || 'Service'}
                                    {b.service_duration_mins ? ` • ${b.service_duration_mins} mins` : ''}
                                  </small>
                                )}
                                {b.service_description && (
                                  <small className="d-block text-muted mt-1" style={{ maxWidth: 260 }}>
                                    {b.service_description}
                                  </small>
                                )}
                                <small className="text-success fw-semibold">
                                  ₹{totalWithGst.toLocaleString('en-IN')}
                                </small>
                              </td>
                              <td className="small text-secondary">
                                <div>{b.slot_date || slotObj?.slot_date || slotObj?.date || b.date || 'Scheduled'}</div>
                                <div>{formatTime(b.slot_start_time || slotObj?.start_time) || 'Locked Slot'}</div>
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
                                 
                                {(st === 'CONFIRMED' || st === 'IN_PROGRESS' || st === 'IN-PROGRESS') && (
                                  <button
                                    type="button"
                                    onClick={() => setHostTrackBooking(b)}
                                    className="btn btn-sm btn-outline-dark rounded-3 ms-2"
                                  >
                                    📍 Live GPS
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

                                {(st === 'COMPLETED' || st === 'PAID' || isPaid) && (
                                  <span className="small text-success fw-semibold">
                                    Invoice #INV-{1000 + b.id} • {isPaid ? 'Paid ✓' : 'Billed'}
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

              {/* BOTTOM 2-COLUMN CARDS */}
              <div className="row g-4">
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

                    {!editingServiceId && isOverLimit && (
                      <div className="alert alert-warning rounded-3 small d-flex justify-content-between align-items-center gap-2 py-2 px-3 mb-3">
                        <span>
                          Plan limit reached ({kpis.activeCatalog}/{currentPlan.limit} listings on {currentPlan.name}).
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveNav('billing')}
                          className="btn btn-sm btn-dark rounded-3 flex-shrink-0"
                        >
                          Upgrade Plan →
                        </button>
                      </div>
                    )}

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
                <h5 className="fw-bold mb-0">
                  Tenant Service Catalog ({services.length} / {currentPlan.limit})
                </h5>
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
          {/* ==================== REAL-WORLD SLOTS & WORKING HOURS TAB ==================== */}
          {activeNav === 'slots' && (
            <div className="d-flex flex-column gap-4">
              {/* 1. INLINE WORKING HOURS & AUTO-GENERATOR BAR */}
              <div className="host-panel p-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div>
                    <h5 className="fw-bold mb-0">Working Hours & Auto-Slot Generator</h5>
                    <small className="text-muted">
                      Set daily operational hours to generate customer-bookable time slots
                    </small>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {expiredUnbookedSlots.length > 0 && (
                      <button
                        type="button"
                        disabled={clearingExpired}
                        onClick={handleClearExpiredSlots}
                        className="btn btn-sm btn-outline-danger rounded-3 fw-semibold px-3"
                      >
                        {clearingExpired
                          ? 'Cleaning...'
                          : `🗑 Clear ${expiredUnbookedSlots.length} Expired Slots`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={fetchHostData}
                      className="btn btn-sm btn-light border rounded-3 fw-semibold"
                    >
                      ↻ Sync Slots
                    </button>
                  </div>
                </div>

                <form onSubmit={handleGenerateSlots} className="row g-2 align-items-end">
                  <div className="col-6 col-md-2">
                    <label className="form-label small fw-semibold mb-1">Opens At</label>
                    <input
                      type="time"
                      className="form-control form-control-sm rounded-3"
                      value={openTime}
                      onChange={(e) => setOpenTime(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-6 col-md-2">
                    <label className="form-label small fw-semibold mb-1">Closes At</label>
                    <input
                      type="time"
                      className="form-control form-control-sm rounded-3"
                      value={closeTime}
                      onChange={(e) => setCloseTime(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-6 col-md-2">
                    <label className="form-label small fw-semibold mb-1">Interval</label>
                    <select
                      className="form-select form-select-sm rounded-3"
                      value={slotInterval}
                      onChange={(e) => setSlotInterval(e.target.value)}
                    >
                      <option value="30">30 Mins</option>
                      <option value="60">60 Mins</option>
                      <option value="90">90 Mins</option>
                      <option value="120">120 Mins</option>
                    </select>
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small fw-semibold mb-1">Service Scope</label>
                    <select
                      className="form-select form-select-sm rounded-3"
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
                  <div className="col-12 col-md-3">
                    <button
                      type="submit"
                      disabled={generatingSlots}
                      className="btn-host-grad btn-sm w-100 py-2"
                    >
                      {generatingSlots ? 'Generating...' : '+ Generate Next 7 Days'}
                    </button>
                  </div>
                </form>
              </div>

              {/* 2. ORGANIZED DATE TABS + STATUS FILTERS + INTERACTIVE SLOT GRID */}
              <div className="host-panel p-4">
                {/* Summary Strip */}
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 pb-3 mb-3 border-bottom">
                  <div className="d-flex flex-wrap gap-2">
                    {[
                      { id: 'ALL', label: `All (${enrichedSlots.length})` },
                      {
                        id: 'AVAILABLE',
                        label: `Available (${enrichedSlots.filter((s) => s.slotState === 'AVAILABLE').length})`,
                      },
                      {
                        id: 'BOOKED',
                        label: `Booked (${enrichedSlots.filter((s) => s.slotState === 'BOOKED').length})`,
                      },
                      {
                        id: 'BLOCKED',
                        label: `Blocked (${enrichedSlots.filter((s) => s.slotState === 'BLOCKED').length})`,
                      },
                      {
                        id: 'EXPIRED',
                        label: `Expired (${expiredUnbookedSlots.length})`,
                      },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSlotStatusFilter(f.id)}
                        className={`btn btn-sm rounded-pill px-3 fw-semibold ${
                          slotStatusFilter === f.id ? 'btn-dark' : 'btn-light border text-secondary'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chronological Date Selector Pills */}
                <div className="d-flex flex-wrap gap-2 mb-4">
                  <button
                    type="button"
                    onClick={() => setSelectedSlotDate('UPCOMING')}
                    className={`btn btn-sm rounded-3 fw-semibold px-3 py-2 ${
                      selectedSlotDate === 'UPCOMING' ? 'btn-host-grad' : 'btn-light border text-dark'
                    }`}
                  >
                    Upcoming ({enrichedSlots.filter((s) => s.dateKey >= todayStr).length})
                  </button>

                  {upcomingDateKeys.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedSlotDate(d)}
                      className={`btn btn-sm rounded-3 fw-semibold px-3 py-2 ${
                        selectedSlotDate === d ? 'btn-host-grad' : 'btn-light border text-dark'
                      }`}
                    >
                      📅 {formatDateTabLabel(d)}{' '}
                      <span className="opacity-75 ms-1">({slotDateGroups[d].length})</span>
                    </button>
                  ))}

                  {pastDateKeys.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSlotDate('PAST')}
                      className={`btn btn-sm rounded-3 fw-semibold px-3 py-2 ${
                        selectedSlotDate === 'PAST' ? 'btn-secondary' : 'btn-outline-secondary'
                      }`}
                    >
                      Past / Expired ({enrichedSlots.filter((s) => s.dateKey < todayStr).length})
                    </button>
                  )}
                </div>

                {/* Grouped & Sorted Slots */}
                {visibleSlots.length === 0 ? (
                  <div className="text-center py-5 text-muted small">
                    <div style={{ fontSize: 36 }} className="mb-2">🗓️</div>
                    No slots match this date or status filter.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-4">
                    {Object.entries(
                      visibleSlots.reduce((acc, sl) => {
                        if (!acc[sl.dateKey]) acc[sl.dateKey] = [];
                        acc[sl.dateKey].push(sl);
                        return acc;
                      }, {})
                    ).map(([dateKey, daySlots]) => (
                      <div key={dateKey}>
                        <div className="d-flex align-items-center gap-2 mb-2">
                          <h6 className="fw-bold mb-0">
                            {formatDateTabLabel(dateKey)}{' '}
                            <span className="text-muted fw-normal small">({dateKey})</span>
                          </h6>
                          <span className="badge bg-light text-secondary border rounded-pill">
                            {daySlots.length} {daySlots.length === 1 ? 'Slot' : 'Slots'}
                          </span>
                        </div>

                        <div className="row g-3">
                          {daySlots.map((sl) => {
                            const isBusy = busySlotId === sl.id;
                            const styleMap = {
                              AVAILABLE: { bg: '#ECFDF5', border: '#A7F3D0', badge: 'bg-success', label: 'AVAILABLE' },
                              BOOKED: { bg: '#FEF2F2', border: '#FECACA', badge: 'bg-danger', label: `BOOKED • #BK-${sl.linkedBooking?.id}` },
                              BLOCKED: { bg: '#FFFBEB', border: '#FDE68A', badge: 'bg-warning text-dark', label: 'BLOCKED BY HOST' },
                              EXPIRED: { bg: '#F1F5F9', border: '#CBD5E1', badge: 'bg-secondary', label: 'EXPIRED' },
                            }[sl.slotState];

                            return (
                              <div className="col-sm-6 col-md-4 col-xl-3" key={sl.id}>
                                <div
                                  className="p-3 rounded-4 border h-100 d-flex flex-column justify-content-between"
                                  style={{
                                    background: styleMap.bg,
                                    borderColor: styleMap.border,
                                    opacity: sl.slotState === 'EXPIRED' ? 0.78 : 1,
                                  }}
                                >
                                  <div>
                                    <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                      <div className="fw-bold" style={{ fontSize: 14 }}>
                                        ⏰ {sl.startHHMM}
                                        {sl.endHHMM ? ` – ${sl.endHHMM}` : ''}
                                      </div>
                                    </div>

                                    <div className="mb-2">
                                      <span className={`badge ${styleMap.badge}`} style={{ fontSize: 10.5 }}>
                                        {styleMap.label}
                                      </span>
                                    </div>

                                    <div className="small text-muted text-truncate mb-2" style={{ fontSize: 11.5 }}>
                                      {sl.linkedService
                                        ? `📦 ${sl.linkedService.title || sl.linkedService.name}`
                                        : '📦 All Agency Services'}
                                    </div>
                                  </div>

                                  {sl.linkedBooking ? (
                                    <div className="pt-2 border-top small fw-semibold text-danger">
                                      Customer Locked ({sl.linkedBooking.status || 'ACTIVE'})
                                    </div>
                                  ) : (
                                    <div className="pt-2 border-top d-flex gap-2">
                                      {sl.slotState !== 'EXPIRED' && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleToggleSlotBlock(sl)}
                                          className="btn btn-sm bg-white border rounded-3 flex-grow-1 fw-semibold"
                                          style={{ fontSize: 11.5 }}
                                        >
                                          {isBusy
                                            ? '...'
                                            : sl.slotState === 'BLOCKED'
                                            ? 'Unblock'
                                            : 'Block'}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleDeleteSlot(sl)}
                                        className="btn btn-sm btn-outline-danger rounded-3 fw-semibold"
                                        style={{ fontSize: 11.5 }}
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== EARNINGS & INVOICES TAB ==================== */}
          {activeNav === 'earnings' && (
            <div className="host-panel p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Earnings & Razorpay Settlements</h5>
                <button onClick={fetchHostData} className="btn btn-sm btn-light border rounded-3">
                  ↻ Refresh Revenue
                </button>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-4">
                  <div className="p-4 rounded-4 text-white h-100" style={{ background: 'linear-gradient(135deg, #0F172A, #0F766E)' }}>
                    <small className="text-white-50">Total Billed & Active Revenue</small>
                    <h2 className="fw-bold mb-0 mt-1">
                      ₹{kpis.revenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </h2>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="p-4 rounded-4 border h-100" style={{ background: '#ECFDF5', borderColor: '#A7F3D0' }}>
                    <small className="text-success fw-semibold">Collected via Razorpay (Paid)</small>
                    <h2 className="fw-bold text-success mb-0 mt-1">
                      ₹{kpis.paidRevenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </h2>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="p-4 rounded-4 border h-100" style={{ background: '#FFFBEB', borderColor: '#FDE68A' }}>
                    <small className="text-warning-emphasis fw-semibold">Pending Customer Payment</small>
                    <h2 className="fw-bold text-warning-emphasis mb-0 mt-1">
                      ₹{kpis.pendingRevenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </h2>
                  </div>
                </div>
              </div>

              <h6 className="fw-bold text-uppercase small text-secondary mb-3">
                Invoice Breakdown (18% GST Included)
              </h6>

              {billableBookings.length === 0 ? (
                <p className="text-muted small mb-0">No billable bookings yet.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light small text-uppercase">
                      <tr>
                        <th>Invoice #</th>
                        <th>Booking</th>
                        <th>Service</th>
                        <th>Base Price</th>
                        <th>GST (18%)</th>
                        <th>Total Bill</th>
                        <th className="text-end">Settlement Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {billableBookings.map((b) => {
                        const { srvObj, isPaid, baseAmount, gstAmount, totalWithGst } = getBookingPricing(b);
                        const st = (b.status || 'PENDING').toUpperCase();
                        return (
                          <tr key={b.id}>
                            <td className="fw-bold">#INV-{1000 + b.id}</td>
                            <td>#BK-{b.id}</td>
                            <td className="fw-semibold">
                              {b.service_name || srvObj?.title || srvObj?.name || `Service #${b.service}`}
                            </td>
                            <td>₹{baseAmount.toFixed(2)}</td>
                            <td className="text-muted">₹{gstAmount.toFixed(2)}</td>
                            <td className="fw-bold text-dark">₹{totalWithGst.toFixed(2)}</td>
                            <td className="text-end">
                              {isPaid ? (
                                <span className="badge bg-success-subtle text-success border px-3 py-2">
                                  ✓ Settled (Razorpay)
                                </span>
                              ) : st === 'COMPLETED' ? (
                                <span className="badge bg-primary-subtle text-primary border px-3 py-2">
                                  Awaiting Customer Pay
                                </span>
                              ) : (
                                <span className="badge bg-light text-secondary border px-3 py-2">
                                  {st}
                                </span>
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
          )}

          {/* ==================== DYNAMIC REVIEWS TAB ==================== */}
          {activeNav === 'reviews' && (
            <div className="d-flex flex-column gap-4">
              <div className="host-panel p-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                  <div>
                    <h5 className="fw-bold mb-0">Verified Customer Reviews</h5>
                    <small className="text-muted">
                      Live ratings submitted by customers after service completion
                    </small>
                  </div>
                  <button onClick={fetchHostData} className="btn btn-sm btn-light border rounded-3">
                    ↻ Refresh Reviews
                  </button>
                </div>

                <div className="row g-4 align-items-center">
                  <div className="col-md-4">
                    <div
                      className="p-4 rounded-4 text-center border h-100"
                      style={{ background: '#FFFBEB', borderColor: '#FDE68A' }}
                    >
                      <div className="display-4 fw-bold text-dark lh-1">
                        {avgRating || '0.0'}
                      </div>
                      <div className="fs-4 my-2" style={{ color: '#F59E0B' }}>
                        {'★'.repeat(Math.round(Number(avgRating || 0)))}
                        <span style={{ color: '#CBD5E1' }}>
                          {'★'.repeat(5 - Math.round(Number(avgRating || 0)))}
                        </span>
                      </div>
                      <div className="small text-muted fw-semibold">
                        Based on {reviews.length} verified {reviews.length === 1 ? 'review' : 'reviews'}
                      </div>
                    </div>
                  </div>

                  <div className="col-md-8">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviews.filter((r) => Number(r.rating) === star).length;
                      const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                      return (
                        <div key={star} className="d-flex align-items-center gap-3 mb-2 small">
                          <span className="fw-bold" style={{ width: 42 }}>{star} ★</span>
                          <div className="progress flex-grow-1 rounded-pill" style={{ height: 10 }}>
                            <div
                              className="progress-bar"
                              style={{ width: `${pct}%`, background: '#F59E0B' }}
                            />
                          </div>
                          <span className="text-muted text-end" style={{ width: 55 }}>
                            {count} ({pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="host-panel p-4">
                <h6 className="fw-bold text-uppercase small text-secondary mb-3">
                  Recent Customer Feedback ({reviews.length})
                </h6>

                {reviews.length === 0 ? (
                  <div className="text-center py-5 text-muted small">
                    <div style={{ fontSize: 36 }} className="mb-2">⭐</div>
                    No reviews submitted yet. Once a customer rates a completed booking, it will appear here live.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {reviews.map((rev) => (
                      <div key={rev.id} className="p-3 rounded-4 border" style={{ background: '#F8FAFC' }}>
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <span className="fw-bold me-2">{rev.customer_name}</span>
                            <span className="badge rounded-pill bg-white text-dark border small">
                              #BK-{rev.booking_id} • {rev.service_name}
                            </span>
                          </div>
                          <div className="text-end">
                            <span className="fw-bold me-2" style={{ color: '#F59E0B' }}>
                              {'★'.repeat(rev.rating)}
                              <span style={{ color: '#CBD5E1' }}>{'★'.repeat(5 - rev.rating)}</span>
                            </span>
                            <small className="text-muted">{formatDisplayDate(rev.created_at)}</small>
                          </div>
                        </div>
                        <p className="mb-0 small text-secondary">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== DYNAMIC SUBSCRIPTION & BILLING TAB ==================== */}
          {activeNav === 'billing' && (
            <div className="d-flex flex-column gap-4">
              {/* CURRENT ACTIVE SUBSCRIPTION BANNER */}
              <div className="host-panel p-4">
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                  <div>
                    <span className="badge rounded-pill mb-2 px-3 py-1" style={{ background: '#E6F6F3', color: '#0F766E' }}>
                      SAAS TENANT SUBSCRIPTION
                    </span>
                    <h4 className="fw-bold mb-1">
                      {currentPlan.name}{' '}
                      <span className="text-muted fw-normal fs-5">
                        — ₹{currentPlan.price.toLocaleString('en-IN')} / {currentPlan.price === 0 ? '14 Days' : 'Month'}
                      </span>
                    </h4>
                    <small className="text-muted">
                      Tenant: <strong>{tenantSlug}</strong> • Activated on {formatDisplayDate(subscription.startedAt)}
                    </small>
                  </div>

                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <span
                      className={`badge rounded-pill px-3 py-2 ${
                        isExpired
                          ? 'bg-danger'
                          : effectiveSubStatus === 'TRIAL'
                          ? 'bg-warning text-dark'
                          : 'bg-success'
                      }`}
                    >
                      {effectiveSubStatus} • {daysLeft} {daysLeft === 1 ? 'Day' : 'Days'} Left
                    </span>

                    {currentPlan.price > 0 && (
                      <button
                        onClick={handleToggleAutoRenew}
                        className="btn btn-sm btn-outline-secondary rounded-3 fw-semibold"
                      >
                        Auto-Renew: {subscription.autoRenew ? 'ON' : 'OFF'}
                      </button>
                    )}
                  </div>
                </div>

                {/* EXPIRY & USAGE PROGRESS ROW */}
                <div className="row g-3">
                  <div className="col-md-4">
                    <div className="p-3 rounded-4 border h-100" style={{ background: '#F8FAFC' }}>
                      <small className="text-muted text-uppercase fw-bold" style={{ fontSize: 10.5 }}>
                        Next Billing / Expiry Date
                      </small>
                      <div className="fw-bold fs-5 mt-1">{formatDisplayDate(subscription.expiresAt)}</div>
                      <small className={daysLeft <= 5 ? 'text-danger fw-semibold' : 'text-success'}>
                        {isExpired
                          ? 'Subscription expired — renew now'
                          : subscription.autoRenew && currentPlan.price > 0
                          ? 'Auto-renews via Razorpay'
                          : 'Manual renewal required'}
                      </small>
                    </div>
                  </div>

                  <div className="col-md-8">
                    <div className="p-3 rounded-4 border h-100" style={{ background: '#F8FAFC' }}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <small className="text-muted text-uppercase fw-bold" style={{ fontSize: 10.5 }}>
                          Catalog Listing Quota Usage
                        </small>
                        <span className={`small fw-bold ${isOverLimit ? 'text-danger' : 'text-primary'}`}>
                          {kpis.activeCatalog} / {currentPlan.limit} Services Used
                        </span>
                      </div>

                      <div className="progress rounded-pill my-2" style={{ height: 10 }}>
                        <div
                          className={`progress-bar ${isOverLimit ? 'bg-danger' : ''}`}
                          style={{
                            width: `${usagePercent}%`,
                            background: isOverLimit ? undefined : 'linear-gradient(90deg, #0F766E, #0D9488)',
                          }}
                        />
                      </div>

                      <small className="text-muted">
                        {isOverLimit
                          ? `You have exceeded or reached the ${currentPlan.name} limit. Upgrade below to unlock more service slots.`
                          : `You can publish ${currentPlan.limit - kpis.activeCatalog} more services on your current tier.`}
                      </small>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 PLAN COMPARISON CARDS (FREE / STARTER / PRO) */}
              <div className="host-panel p-4">
                <div className="mb-4">
                  <h5 className="fw-bold mb-1">Choose or Upgrade Your SaaS Plan</h5>
                  <small className="text-muted">
                    Instant activation via Razorpay UPI, Card, or Netbanking with automated GST invoicing.
                  </small>
                </div>

                <div className="row g-4">
                  {SAAS_PLANS.map((plan) => {
                    const isCurrent = plan.id === subscription.planId && !isExpired;
                    const isUpgrade = plan.price > currentPlan.price;

                    return (
                      <div className="col-lg-4" key={plan.id}>
                        <div className={`plan-card ${isCurrent ? 'current' : ''}`}>
                          <div>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <span
                                className="badge rounded-pill px-3 py-1"
                                style={{
                                  background: isCurrent ? '#0F766E' : '#E6F6F3',
                                  color: isCurrent ? '#fff' : '#0F766E',
                                }}
                              >
                                {isCurrent ? 'CURRENT PLAN' : plan.badge}
                              </span>
                              <small className="text-muted fw-semibold">
                                Up to {plan.limit} Services
                              </small>
                            </div>

                            <h5 className="fw-bold mb-1 mt-2">{plan.name}</h5>
                            <p className="text-muted small mb-3">{plan.tagline}</p>

                            <div className="mb-3 pb-3 border-bottom">
                              <span className="fs-2 fw-bold">₹{plan.price.toLocaleString('en-IN')}</span>
                              <span className="text-muted small">
                                {plan.price === 0 ? ' / 14 days' : ' / month + 18% GST'}
                              </span>
                            </div>

                            <ul className="list-unstyled small mb-4 d-flex flex-column gap-2">
                              {plan.features.map((feat) => (
                                <li key={feat} className="d-flex align-items-start gap-2">
                                  <span className="text-success fw-bold">✓</span>
                                  <span className="text-secondary">{feat}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <button
                            disabled={isCurrent}
                            onClick={() => handleSelectPlan(plan)}
                            className={
                              isCurrent
                                ? 'btn btn-light border fw-bold w-100 py-2 rounded-3 text-success'
                                : plan.price > 0
                                ? 'btn-rzp w-100'
                                : 'btn btn-outline-dark fw-semibold w-100 py-2 rounded-3'
                            }
                          >
                            {isCurrent
                              ? '✓ Active Plan'
                              : plan.price === 0
                              ? 'Switch to Free Trial'
                              : isUpgrade
                              ? `Upgrade to ${plan.name} via Razorpay →`
                              : `Switch to ${plan.name} via Razorpay`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SUBSCRIPTION BILLING HISTORY TABLE */}
              <div className="host-panel p-4">
                <h6 className="fw-bold text-uppercase small text-secondary mb-3">
                  Subscription Billing History & GST Receipts
                </h6>

                {!subscription.invoices || subscription.invoices.length === 0 ? (
                  <div className="p-4 rounded-4 border text-center text-muted small" style={{ background: '#F8FAFC' }}>
                    No paid subscription invoices yet. Upgrade to <strong>Starter</strong> or <strong>Pro Enterprise</strong> to generate your first GST receipt.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead className="table-light small text-uppercase">
                        <tr>
                          <th>Invoice ID</th>
                          <th>Date</th>
                          <th>Plan</th>
                          <th>Payment Method</th>
                          <th>Total (Incl. GST)</th>
                          <th>Valid Until</th>
                          <th className="text-end">Receipt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subscription.invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="fw-bold">{inv.invoice_number}</td>
                            <td className="small text-muted">{formatDisplayDate(inv.created_at)}</td>
                            <td className="fw-semibold">{inv.plan_name}</td>
                            <td className="small">Razorpay • {inv.payment_method}</td>
                            <td className="fw-bold text-success">₹{Number(inv.total_amount).toFixed(2)}</td>
                            <td className="small">{formatDisplayDate(inv.period_end)}</td>
                            <td className="text-end">
                              <button
                                onClick={() => handleDownloadInvoice(inv)}
                                className="btn btn-sm btn-outline-primary rounded-3 fw-semibold"
                              >
                                ↓ Download
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== RAZORPAY SUBSCRIPTION UPGRADE MODAL ==================== */}
      {upgradeTargetPlan && (
        <div
          className="rzp-backdrop"
          onClick={() => !subPayProcessing && setUpgradeTargetPlan(null)}
        >
          <div className="rzp-modal" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 text-white" style={{ background: 'linear-gradient(135deg, #072654, #2B84EA)' }}>
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <span className="badge bg-white text-primary fw-bold mb-2">Razorpay SaaS Checkout</span>
                  <h5 className="fw-bold mb-0">{upgradeTargetPlan.name}</h5>
                  <small className="opacity-75">Tenant: {tenantSlug} • 30-Day Validity</small>
                </div>
                <div className="text-end">
                  <div className="fs-4 fw-bold">₹{upgradeTotal.toFixed(2)}</div>
                  <small className="opacity-75">Incl. 18% GST</small>
                </div>
              </div>
            </div>

            <div className="p-4">
              <div className="p-3 rounded-3 mb-3 small" style={{ background: '#F8FAFC' }}>
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-muted">Plan Price ({upgradeTargetPlan.name})</span>
                  <span className="fw-semibold">₹{upgradeBase.toFixed(2)}</span>
                </div>
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-muted">GST (18%)</span>
                  <span className="fw-semibold">₹{upgradeGst.toFixed(2)}</span>
                </div>
                <div className="d-flex justify-content-between pt-2 mt-2 border-top fw-bold">
                  <span>Total Payable</span>
                  <span className="text-primary">₹{upgradeTotal.toFixed(2)}</span>
                </div>
              </div>

              <div className="d-flex flex-column gap-2 mb-4">
                {[
                  { id: 'UPI', label: 'UPI AutoPay / QR (GPay, PhonePe, Paytm)', icon: '📱' },
                  { id: 'CARD', label: 'Corporate Credit / Debit Card', icon: '💳' },
                  { id: 'NETBANKING', label: 'Netbanking', icon: '🏦' },
                ].map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setSubPayMethod(m.id)}
                    className="p-3 rounded-3 d-flex align-items-center justify-content-between"
                    style={{
                      cursor: 'pointer',
                      border: subPayMethod === m.id ? '2px solid #2B84EA' : '1.5px solid #E2E8F0',
                      background: subPayMethod === m.id ? '#EFF6FF' : '#fff',
                    }}
                  >
                    <span className="small fw-semibold">{m.icon} &nbsp;{m.label}</span>
                    <input type="radio" checked={subPayMethod === m.id} readOnly />
                  </div>
                ))}
              </div>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  disabled={subPayProcessing}
                  onClick={() => setUpgradeTargetPlan(null)}
                  className="btn btn-light border rounded-3 fw-semibold px-3"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={subPayProcessing}
                 onClick={() =>
                          verifySubscriptionOrder(
                            upgradeTargetPlan.invoiceId,
                            upgradeTargetPlan.orderId,
                            '',
                            '',
                            subPayMethod
                          )
                        }
                  className="btn-rzp flex-grow-1"
                >
                  {subPayProcessing ? 'Activating Plan...' : `Pay ₹${upgradeTotal.toFixed(2)} & Activate →`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {hostTrackBooking && (
        <div className="rzp-backdrop" onClick={() => setHostTrackBooking(null)}>
          <div className="rzp-modal p-4" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center pb-3 border-bottom mb-3">
              <div>
                <h5 className="fw-bold mb-0">Share Live Location — #BK-{hostTrackBooking.id}</h5>
                <small className="text-muted">{hostTrackBooking.address}</small>
              </div>
              <button className="btn-close" onClick={() => setHostTrackBooking(null)} />
            </div>
            <LiveMap mode="tracking" role="HOST" bookingId={hostTrackBooking.id} />
          </div>
        </div>
      )}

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
