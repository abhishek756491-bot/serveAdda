import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const getCategoryIcon = (name = '') => {
  const n = name.toLowerCase();
  if (n.includes('clean') || n.includes('home')) return { icon: '🧹', bg: '#EEF2FF' };
  if (n.includes('ac') || n.includes('cool') || n.includes('appliance')) return { icon: '❄️', bg: '#ECFEFF' };
  if (n.includes('salon') || n.includes('hair') || n.includes('beauty') || n.includes('spa')) return { icon: '✂️', bg: '#FDF2F8' };
  if (n.includes('plumb') || n.includes('water')) return { icon: '🔧', bg: '#EFF6FF' };
  if (n.includes('electr') || n.includes('wire')) return { icon: '⚡', bg: '#FEFCE8' };
  if (n.includes('paint') || n.includes('wall')) return { icon: '🎨', bg: '#FFF7ED' };
  if (n.includes('pest')) return { icon: '🛡️', bg: '#F0FDF4' };
  return { icon: '🏠', bg: '#F3F4F6' };
};

const formatTime = (t = '') => {
  if (!t) return '';
  if (t.includes('T')) return t.split('T')[1].slice(0, 5);
  return t.slice(0, 5);
};

const CustomerDashboard = () => {
  const { user, logout } = useAuth();

  const [view, setView] = useState('explore'); // 'explore' | 'bookings'
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartItem, setCartItem] = useState(null);

  // Slot Modal State
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [address, setAddress] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  const [toast, setToast] = useState({ type: '', text: '' });

  const tenantSlug = localStorage.getItem('tenant_slug') || 'serveAdda';

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [catRes, srvRes, slotRes, bookRes] = await Promise.all([
        api.get('categories/'),
        api.get('services/'),
        api.get('slots/'),
        api.get('bookings/'),
      ]);
      setCategories(catRes.data.results || catRes.data || []);
      setServices(srvRes.data.results || srvRes.data || []);
      setSlots(slotRes.data.results || slotRes.data || []);
      setBookings(bookRes.data.results || bookRes.data || []);
    } catch (err) {
      console.error('Load error:', err);
      setToast({ type: 'error', text: 'Data load nahi ho paya. Dobara login karke try karein.' });
    } finally {
      setLoading(false);
    }
  };

  // Filter services by category & search
  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      const catId = typeof s.category === 'object' ? s.category?.id : s.category;
      const matchCategory = selectedCategory === 'ALL' || String(catId) === String(selectedCategory);
      const matchSearch =
        !searchQuery.trim() ||
        s.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.description?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [services, selectedCategory, searchQuery]);

  // Available slots for selected service (or general tenant slots)
  const availableSlots = useMemo(() => {
    return slots.filter((sl) => {
      const isFree = sl.is_booked === false || sl.is_available === true || (!sl.is_booked && sl.status !== 'BOOKED');
      if (!isFree) return false;
      if (cartItem && sl.service) {
        const slotSrvId = typeof sl.service === 'object' ? sl.service?.id : sl.service;
        return String(slotSrvId) === String(cartItem.id);
      }
      return true;
    });
  }, [slots, cartItem]);

  // Group available slots by date
  const slotsByDate = useMemo(() => {
    const grouped = {};
    availableSlots.forEach((sl) => {
      const d = sl.date || (sl.start_time?.includes('T') ? sl.start_time.split('T')[0] : 'Available');
      if (!grouped[d]) grouped[d] = [];
      grouped[d].push(sl);
    });
    return grouped;
  }, [availableSlots]);

  const dateKeys = Object.keys(slotsByDate);

  const openSlotModal = () => {
    setToast({ type: '', text: '' });
    setSelectedSlot(null);
    setSelectedDate(dateKeys[0] || '');
    setShowSlotModal(true);
  };

  const handleConfirmBooking = async () => {
    if (!cartItem || !selectedSlot) {
      setToast({ type: 'error', text: 'Please ek time slot select karein.' });
      return;
    }
    setBookingLoading(true);
    try {
      await api.post('bookings/', {
        service: cartItem.id,
        slot: selectedSlot.id,
        address: address || 'Customer Saved Address',
      });
      setShowSlotModal(false);
      setCartItem(null);
      setSelectedSlot(null);
      setAddress('');
      setToast({ type: 'success', text: 'Booking confirmed! Aap ise "My Bookings" mein dekh sakte hain.' });
      fetchAllData();
      setView('bookings');
    } catch (err) {
      const errData = err.response?.data;
      setToast({
        type: 'error',
        text: typeof errData === 'object' ? JSON.stringify(errData) : 'Booking fail ho gayi.',
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const getStatusBadge = (status = '') => {
    const s = status.toUpperCase();
    if (s === 'CONFIRMED' || s === 'COMPLETED') return 'bg-success-subtle text-success border border-success-subtle';
    if (s === 'CANCELLED') return 'bg-danger-subtle text-danger border border-danger-subtle';
    return 'bg-warning-subtle text-warning-emphasis border border-warning-subtle';
  };

  return (
    <div style={{ backgroundColor: '#F8F9FA', minHeight: '100vh', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <style>{`
        .uc-cat-card { transition: all 0.18s ease; cursor: pointer; border: 1.5px solid #EFEFEF; border-radius: 12px; }
        .uc-cat-card:hover { transform: translateY(-2px); border-color: #6E42E5; box-shadow: 0 6px 18px rgba(110,66,229,0.08); }
        .uc-cat-active { border-color: #6E42E5 !important; background: #F5F1FF !important; }
        .uc-service-card { border: 1px solid #EAEAEA; border-radius: 14px; transition: box-shadow 0.2s ease; }
        .uc-service-card:hover { box-shadow: 0 8px 24px rgba(0,0,0,0.05); }
        .uc-btn-purple { background: #6E42E5; color: #fff; border: none; font-weight: 600; border-radius: 8px; }
        .uc-btn-purple:hover { background: #5A32C7; color: #fff; }
        .uc-btn-outline-purple { background: #fff; color: #6E42E5; border: 1.5px solid #6E42E5; font-weight: 600; border-radius: 8px; }
        .uc-btn-outline-purple:hover { background: #F5F1FF; color: #6E42E5; }
        .uc-slot-pill { border: 1.5px solid #E2E8F0; border-radius: 10px; background: #fff; padding: 8px 14px; font-weight: 500; cursor: pointer; transition: all 0.15s; }
        .uc-slot-pill:hover { border-color: #6E42E5; }
        .uc-slot-pill.active { background: #6E42E5; color: #fff; border-color: #6E42E5; }
      `}</style>

      {/* TOP NAVBAR (UC STYLE) */}
      <nav className="navbar bg-white border-bottom sticky-top py-2 px-3 px-md-5">
        <div className="container-fluid d-flex align-items-center justify-content-between gap-3">
          {/* Brand */}
          <div className="d-flex align-items-center gap-2" style={{ cursor: 'pointer' }} onClick={() => setView('explore')}>
            <div
              className="d-flex align-items-center justify-content-center fw-bold text-white"
              style={{ width: 36, height: 36, borderRadius: 8, background: '#0F0F0F', fontSize: 15 }}
            >
              SA
            </div>
            <div>
              <div className="fw-bold lh-1" style={{ fontSize: 17, color: '#0F0F0F' }}>serveAdda</div>
              <small className="text-muted text-uppercase" style={{ fontSize: 10, letterSpacing: 0.6 }}>
                {tenantSlug}
              </small>
            </div>
          </div>

          {/* Search Bar */}
          {view === 'explore' && (
            <div className="flex-grow-1 d-none d-md-block" style={{ maxWidth: 420 }}>
              <input
                type="text"
                className="form-control bg-light border-0 rounded-3 px-3 py-2"
                placeholder="🔍  Search for 'AC repair', 'Cleaning', 'Salon'..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}

          {/* Nav Actions */}
          <div className="d-flex align-items-center gap-2">
            <button
              onClick={() => setView('explore')}
              className={`btn btn-sm rounded-3 px-3 ${view === 'explore' ? 'btn-dark' : 'btn-light'}`}
            >
              Services
            </button>
            <button
              onClick={() => setView('bookings')}
              className={`btn btn-sm rounded-3 px-3 ${view === 'bookings' ? 'btn-dark' : 'btn-light'}`}
            >
              My Bookings
              {bookings.length > 0 && <span className="badge bg-primary ms-1">{bookings.length}</span>}
            </button>
            <button onClick={logout} className="btn btn-sm btn-outline-secondary rounded-3 px-3">
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* TOAST MESSAGE */}
      {toast.text && (
        <div className="container mt-3">
          <div className={`alert ${toast.type === 'error' ? 'alert-danger' : 'alert-success'} d-flex justify-content-between align-items-center rounded-3 py-2`}>
            <span>{toast.text}</span>
            <button className="btn-close btn-sm" onClick={() => setToast({ type: '', text: '' })} />
          </div>
        </div>
      )}

      {/* ==================== EXPLORE VIEW ==================== */}
      {view === 'explore' && (
        <div className="container py-4">
          {/* HERO + CATEGORY GRID */}
          <div className="row g-4 align-items-stretch mb-5">
            <div className="col-lg-7">
              <h1 className="fw-bold mb-3" style={{ color: '#0F0F0F', fontSize: '2rem', letterSpacing: '-0.5px' }}>
                Home services at your doorstep
              </h1>

              <div className="bg-white p-4 rounded-4 border">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-semibold text-secondary mb-0">What are you looking for?</h6>
                  {selectedCategory !== 'ALL' && (
                    <button
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      style={{ color: '#6E42E5' }}
                      onClick={() => setSelectedCategory('ALL')}
                    >
                      Show All
                    </button>
                  )}
                </div>

                {loading ? (
                  <p className="text-muted small mb-0">Loading categories...</p>
                ) : (
                  <div className="row g-2">
                    <div className="col-4 col-sm-3">
                      <div
                        onClick={() => setSelectedCategory('ALL')}
                        className={`uc-cat-card p-2 text-center h-100 d-flex flex-column align-items-center justify-content-center ${
                          selectedCategory === 'ALL' ? 'uc-cat-active' : 'bg-white'
                        }`}
                      >
                        <div className="rounded-3 d-flex align-items-center justify-content-center mb-1" style={{ width: 44, height: 44, background: '#F3F4F6', fontSize: 20 }}>
                          ✨
                        </div>
                        <span className="small fw-medium text-dark">All</span>
                      </div>
                    </div>

                    {categories.map((cat) => {
                      const style = getCategoryIcon(cat.name);
                      const isActive = String(selectedCategory) === String(cat.id);
                      return (
                        <div className="col-4 col-sm-3" key={cat.id}>
                          <div
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`uc-cat-card p-2 text-center h-100 d-flex flex-column align-items-center justify-content-center ${
                              isActive ? 'uc-cat-active' : 'bg-white'
                            }`}
                          >
                            <div
                              className="rounded-3 d-flex align-items-center justify-content-center mb-1"
                              style={{ width: 44, height: 44, background: style.bg, fontSize: 20 }}
                            >
                              {style.icon}
                            </div>
                            <span className="small fw-medium text-dark text-truncate w-100">{cat.name}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT HERO PROMO / TRUST CARD */}
            <div className="col-lg-5">
              <div
                className="h-100 rounded-4 p-4 text-white d-flex flex-column justify-content-between"
                style={{ background: 'linear-gradient(135deg, #111827 0%, #312E81 60%, #6E42E5 100%)' }}
              >
                <div>
                  <span className="badge bg-white text-dark rounded-pill px-3 py-1 mb-3">
                    serveAdda Promise
                  </span>
                  <h3 className="fw-bold mb-2">Verified experts. Transparent pricing.</h3>
                  <p className="text-white-50 small">
                    Select any service, pick a convenient time slot, and get doorstep service with zero hidden charges.
                  </p>
                </div>

                <div className="row g-2 pt-3 border-top border-white border-opacity-25 mt-3">
                  <div className="col-4">
                    <div className="fw-bold fs-5">4.8 ★</div>
                    <small className="text-white-50" style={{ fontSize: 11 }}>Service Rating</small>
                  </div>
                  <div className="col-4">
                    <div className="fw-bold fs-5">{services.length}+</div>
                    <small className="text-white-50" style={{ fontSize: 11 }}>Services</small>
                  </div>
                  <div className="col-4">
                    <div className="fw-bold fs-5">100%</div>
                    <small className="text-white-50" style={{ fontSize: 11 }}>Verified Pros</small>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SERVICES LIST + STICKY CART */}
          <div className="row g-4">
            {/* LEFT: SERVICE CARDS */}
            <div className="col-lg-8">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">
                  {selectedCategory === 'ALL'
                    ? 'Popular Services'
                    : categories.find((c) => String(c.id) === String(selectedCategory))?.name || 'Services'}
                </h5>
                <span className="text-muted small">{filteredServices.length} packages</span>
              </div>

              {loading ? (
                <div className="bg-white p-5 rounded-4 text-center text-muted border">Loading services...</div>
              ) : filteredServices.length === 0 ? (
                <div className="bg-white p-5 rounded-4 text-center text-muted border">
                  Is category mein abhi koi service available nahi hai.
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {filteredServices.map((srv) => {
                    const isSelected = cartItem?.id === srv.id;
                    const catObj = categories.find((c) => String(c.id) === String(typeof srv.category === 'object' ? srv.category?.id : srv.category));
                    const iconInfo = getCategoryIcon(catObj?.name || srv.name);

                    return (
                      <div key={srv.id} className="uc-service-card bg-white p-3 p-md-4 d-flex justify-content-between align-items-center gap-3">
                        <div className="flex-grow-1">
                          <div className="d-flex align-items-center gap-2 mb-1">
                            {catObj && (
                              <span className="badge bg-light text-secondary border" style={{ fontSize: 11 }}>
                                {catObj.name}
                              </span>
                            )}
                            <span className="small fw-semibold text-success">★ 4.8</span>
                          </div>

                          <h6 className="fw-bold mb-1" style={{ fontSize: 17, color: '#0F0F0F' }}>
                            {srv.name}
                          </h6>

                          <div className="d-flex align-items-center gap-3 mb-2">
                            <span className="fw-bold" style={{ fontSize: 16 }}>₹{srv.price}</span>
                            {srv.duration && (
                              <span className="text-muted small">• {srv.duration} mins</span>
                            )}
                          </div>

                          {srv.description && (
                            <p className="text-muted small mb-0" style={{ maxWidth: 480 }}>
                              {srv.description}
                            </p>
                          )}
                        </div>

                        {/* Right Action Box */}
                        <div className="text-center" style={{ minWidth: 105 }}>
                          <div
                            className="rounded-3 mx-auto mb-2 d-flex align-items-center justify-content-center"
                            style={{ width: 88, height: 68, background: iconInfo.bg, fontSize: 28 }}
                          >
                            {iconInfo.icon}
                          </div>
                          <button
                            onClick={() => setCartItem(isSelected ? null : srv)}
                            className={`btn btn-sm w-100 ${isSelected ? 'uc-btn-purple' : 'uc-btn-outline-purple'}`}
                          >
                            {isSelected ? 'Added ✓' : 'Add'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT: STICKY CART */}
            <div className="col-lg-4">
              <div className="position-sticky" style={{ top: 84 }}>
                <div className="bg-white rounded-4 border p-4 shadow-sm">
                  <h6 className="fw-bold mb-3">Cart Summary</h6>

                  {!cartItem ? (
                    <div className="text-center py-4 text-muted">
                      <div style={{ fontSize: 36 }} className="mb-2">🛒</div>
                      <p className="small mb-0">No service in your cart yet.</p>
                      <small className="text-secondary">Click <b>Add</b> on any service to book.</small>
                    </div>
                  ) : (
                    <>
                      <div className="d-flex justify-content-between align-items-start pb-3 border-bottom">
                        <div>
                          <div className="fw-semibold text-dark">{cartItem.name}</div>
                          <small className="text-muted">1 Service Package</small>
                        </div>
                        <div className="text-end">
                          <div className="fw-bold">₹{cartItem.price}</div>
                          <button
                            onClick={() => setCartItem(null)}
                            className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                            style={{ fontSize: 12 }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="py-3 border-bottom small">
                        <div className="d-flex justify-content-between mb-1 text-muted">
                          <span>Item Total</span>
                          <span>₹{cartItem.price}</span>
                        </div>
                        <div className="d-flex justify-content-between text-success">
                          <span>Convenience Fee</span>
                          <span>FREE</span>
                        </div>
                      </div>

                      <div className="d-flex justify-content-between align-items-center py-3">
                        <span className="fw-bold">Amount to Pay</span>
                        <span className="fw-bold fs-5">₹{cartItem.price}</span>
                      </div>

                      <button onClick={openSlotModal} className="btn uc-btn-purple w-100 py-2">
                        Select Time Slot →
                      </button>
                    </>
                  )}
                </div>

                {/* UC Trust Box */}
                <div className="bg-white rounded-4 border p-3 mt-3 small text-muted">
                  <div className="fw-semibold text-dark mb-1">🛡️ serveAdda Safe</div>
                  Background-verified professionals • On-time guarantee • Easy rescheduling
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MY BOOKINGS VIEW ==================== */}
      {view === 'bookings' && (
        <div className="container py-4" style={{ maxWidth: 850 }}>
          <div className="d-flex justify-content-between align-items-center mb-4">
            <div>
              <h4 className="fw-bold mb-0">My Bookings</h4>
              <small className="text-muted">Logged in as {user?.email}</small>
            </div>
            <button onClick={() => setView('explore')} className="btn uc-btn-purple btn-sm px-3 py-2">
              + Book New Service
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-white rounded-4 border p-5 text-center">
              <div style={{ fontSize: 40 }} className="mb-2">📅</div>
              <h6 className="fw-bold">No bookings yet</h6>
              <p className="text-muted small mb-3">Explore services and book your first slot.</p>
              <button onClick={() => setView('explore')} className="btn uc-btn-purple btn-sm px-4">
                Browse Services
              </button>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {bookings.map((b) => {
                const srvObj = services.find((s) => String(s.id) === String(typeof b.service === 'object' ? b.service?.id : b.service));
                const slotObj = slots.find((sl) => String(sl.id) === String(typeof b.slot === 'object' ? b.slot?.id : b.slot));

                return (
                  <div key={b.id} className="bg-white rounded-4 border p-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="text-muted small">Booking #{b.id}</span>
                        <span className={`badge rounded-pill ${getStatusBadge(b.status || 'CONFIRMED')}`}>
                          {b.status || 'CONFIRMED'}
                        </span>
                      </div>
                      <h6 className="fw-bold mb-1">
                        {b.service_name || srvObj?.name || `Service #${b.service}`}
                      </h6>
                      <div className="text-muted small">
                        🗓️ {slotObj?.date || b.date || 'Scheduled'} &nbsp;•&nbsp; ⏰ {formatTime(slotObj?.start_time) || 'Slot Confirmed'}
                      </div>
                    </div>

                    <div className="text-end">
                      <div className="fw-bold fs-5">₹{b.total_price || b.amount || srvObj?.price || '—'}</div>
                      <small className="text-muted">Pay after service</small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SLOT PICKER MODAL ==================== */}
      {showSlotModal && cartItem && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ background: 'rgba(15, 15, 15, 0.55)', zIndex: 1050 }}
        >
          <div className="bg-white rounded-4 shadow-lg w-100 p-4" style={{ maxWidth: 520, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="d-flex justify-content-between align-items-center pb-3 border-bottom mb-3">
              <div>
                <h5 className="fw-bold mb-0">Select Date & Time</h5>
                <small className="text-muted">{cartItem.name} • ₹{cartItem.price}</small>
              </div>
              <button className="btn-close" onClick={() => setShowSlotModal(false)} />
            </div>

            {dateKeys.length === 0 ? (
              <div className="alert alert-warning small">
                Abhi koi available time slot nahi hai. Host portal se slots generate karein.
              </div>
            ) : (
              <>
                {/* Date Pills */}
                <label className="form-label fw-semibold small text-secondary">1. Choose Date</label>
                <div className="d-flex flex-wrap gap-2 mb-4">
                  {dateKeys.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d);
                        setSelectedSlot(null);
                      }}
                      className={`uc-slot-pill ${selectedDate === d ? 'active' : ''}`}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                {/* Time Pills */}
                <label className="form-label fw-semibold small text-secondary">2. Choose Start Time</label>
                <div className="d-flex flex-wrap gap-2 mb-4">
                  {(slotsByDate[selectedDate] || []).map((sl) => (
                    <button
                      key={sl.id}
                      type="button"
                      onClick={() => setSelectedSlot(sl)}
                      className={`uc-slot-pill ${selectedSlot?.id === sl.id ? 'active' : ''}`}
                    >
                      {formatTime(sl.start_time)}
                      {sl.end_time ? ` - ${formatTime(sl.end_time)}` : ''}
                    </button>
                  ))}
                </div>

                {/* Address */}
                <label className="form-label fw-semibold small text-secondary">3. Service Address</label>
                <input
                  type="text"
                  className="form-control rounded-3 mb-4"
                  placeholder="House No, Street, Area, City"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />

                <button
                  onClick={handleConfirmBooking}
                  disabled={!selectedSlot || bookingLoading}
                  className="btn uc-btn-purple w-100 py-2"
                >
                  {bookingLoading ? 'Confirming...' : `Confirm Booking • ₹${cartItem.price}`}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerDashboard;