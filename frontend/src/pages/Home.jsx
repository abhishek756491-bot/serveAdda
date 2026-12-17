import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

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
  if (n.includes('ac') || n.includes('cool') || n.includes('appliance')) return PHOTO_MAP.ac;
  if (n.includes('bath')) return PHOTO_MAP.bathroom;
  if (n.includes('sofa') || n.includes('carpet')) return PHOTO_MAP.sofa;
  if (n.includes('kitchen')) return PHOTO_MAP.kitchen;
  if (n.includes('clean') || n.includes('home')) return PHOTO_MAP.cleaning;
  if (n.includes('electr') || n.includes('switch') || n.includes('wire') || n.includes('fan')) return PHOTO_MAP.electrician;
  if (n.includes('plumb') || n.includes('tap') || n.includes('tank') || n.includes('water')) return PHOTO_MAP.plumber;
  if (n.includes('salon') || n.includes('hair') || n.includes('beauty') || n.includes('spa')) return PHOTO_MAP.salon;
  if (n.includes('carpen') || n.includes('door') || n.includes('furniture') || n.includes('wood')) return PHOTO_MAP.carpentry;
  if (n.includes('paint') || n.includes('wall')) return PHOTO_MAP.painting;
  if (n.includes('pest') || n.includes('termite') || n.includes('cockroach')) return PHOTO_MAP.pest;
  return PHOTO_MAP.cleaning;
};

const REAL_CATEGORIES = [
  { key: 'ac', name: 'AC & Appliance', subtitle: 'Foam-jet, Gas refill', image: PHOTO_MAP.ac },
  { key: 'clean', name: 'Home Cleaning', subtitle: 'Bathroom, Kitchen, Sofa', image: PHOTO_MAP.cleaning },
  { key: 'electr', name: 'Electricians', subtitle: 'Wiring, MCB, Fan', image: PHOTO_MAP.electrician },
  { key: 'plumb', name: 'Plumbers', subtitle: 'Tap, Pipe, Water Tank', image: PHOTO_MAP.plumber },
  { key: 'salon', name: 'Salon & Grooming', subtitle: 'Haircut, Facial, Spa', image: PHOTO_MAP.salon },
  { key: 'carpen', name: 'Carpentry', subtitle: 'Door, Lock, Furniture', image: PHOTO_MAP.carpentry },
  { key: 'paint', name: 'Home Painting', subtitle: 'Interior & Waterproofing', image: PHOTO_MAP.painting },
  { key: 'pest', name: 'Pest Control', subtitle: 'Cockroach, Termite', image: PHOTO_MAP.pest },
];

const DEFAULT_SERVICES = [
  {
    id: 'demo-1',
    title: 'Split AC Master Foam-Jet Servicing',
    categoryKey: 'ac',
    categoryName: 'AC & Appliance',
    price: 599,
    duration: 60,
    rating: '4.9',
    reviews: '2.4k',
    tag: 'Best Seller',
    agency: 'CoolCare AC Masters',
    image: PHOTO_MAP.ac,
    description: 'Indoor unit deep foam-jet wash, outdoor condenser cleaning, drain tray flush, and cooling gas pressure check.',
    includes: ['2x deeper dust removal with foam-jet', 'Zero water mess jacket protection', '30-day serveAdda cooling warranty'],
  },
  {
    id: 'demo-2',
    title: 'Full Home Deep Bathroom & Kitchen Cleaning',
    categoryKey: 'clean',
    categoryName: 'Home Cleaning',
    price: 1499,
    duration: 120,
    rating: '4.9',
    reviews: '3.1k',
    tag: 'Top Rated',
    agency: 'CleanPro Services',
    image: PHOTO_MAP.bathroom,
    description: 'Hard-water stain removal, tile scrubbing, chimney exterior degreasing, and complete sanitization.',
    includes: ['Commercial scrubbing machine and eco-safe solutions', 'Trained 2-member cleaning crew', 'Pay via Razorpay after inspection'],
  },
  {
    id: 'demo-3',
    title: 'Complete Switchboard & MCB Wiring Inspection',
    categoryKey: 'electr',
    categoryName: 'Electricians',
    price: 299,
    duration: 45,
    rating: '4.8',
    reviews: '1.6k',
    tag: 'Express 45m',
    agency: 'Urban Electricians',
    image: PHOTO_MAP.electrician,
    description: 'Short-circuit fault finding, MCB trip repair, switchboard replacement, and full home load balancing.',
    includes: ['Certified and background-verified electrician', 'Transparent spare-part rate card', '30-day workmanship warranty'],
  },
  {
    id: 'demo-4',
    title: 'Tap, Mixer & Overhead Water Tank Cleaning',
    categoryKey: 'plumb',
    categoryName: 'Plumbers',
    price: 449,
    duration: 60,
    rating: '4.8',
    reviews: '1.2k',
    tag: 'Popular',
    agency: 'FlowFix Plumbers',
    image: PHOTO_MAP.plumber,
    description: 'Leaking tap and mixer repair, washbasin blockage removal, or mechanized overhead tank sanitization.',
    includes: ['Zero-leakage pressure testing', 'High-pressure sludge extraction', 'Clean post-work area handover'],
  },
  {
    id: 'demo-5',
    title: 'Sofa & Carpet Dry Vacuum Shampooing',
    categoryKey: 'clean',
    categoryName: 'Home Cleaning',
    price: 699,
    duration: 60,
    rating: '4.9',
    reviews: '1.9k',
    tag: 'Trending',
    agency: 'CleanPro Services',
    image: PHOTO_MAP.sofa,
    description: 'Deep dust-mite vacuum extraction and fabric-safe foam wash for 5-seater sofas and carpets.',
    includes: ['Quick-dry fabric-friendly shampoo', 'Removes tough stains and odour', 'Safe for kids and pets'],
  },
  {
    id: 'demo-6',
    title: 'Salon at Home — Grooming & Glow Package',
    categoryKey: 'salon',
    categoryName: 'Salon & Grooming',
    price: 899,
    duration: 75,
    rating: '4.9',
    reviews: '4.2k',
    tag: 'At-Home Luxury',
    agency: 'Aura Beauty Studio',
    image: PHOTO_MAP.salon,
    description: 'Haircut, cleanup, detan, and relaxing head massage at home using sealed branded single-use kits.',
    includes: ['100% sealed branded products', 'Sanitized tools and disposable towels', 'Experienced salon stylists'],
  },
  {
    id: 'demo-7',
    title: 'Door Lock, Hinge & Modular Drawer Repair',
    categoryKey: 'carpen',
    categoryName: 'Carpentry',
    price: 349,
    duration: 45,
    rating: '4.7',
    reviews: '980',
    tag: 'Quick Fix',
    agency: 'WoodCraft Pros',
    image: PHOTO_MAP.carpentry,
    description: 'Wooden door alignment, smart lock fitting, drawer channel replacement, and wardrobe hinge repair.',
    includes: ['Precision power tools', 'All major lock and channel brands covered', 'No hidden visit charges'],
  },
  {
    id: 'demo-8',
    title: 'Odorless Kitchen Cockroach & Pest Control',
    categoryKey: 'pest',
    categoryName: 'Pest Control',
    price: 799,
    duration: 60,
    rating: '4.8',
    reviews: '1.4k',
    tag: '90-Day Shield',
    agency: 'SafeShield Pest Care',
    image: PHOTO_MAP.pest,
    description: 'Odorless gel baiting and herbal barrier spray for complete pest protection without emptying kitchen cabinets.',
    includes: ['Government-approved safe chemicals', 'No strong smell and zero kitchen mess', 'Free follow-up within warranty'],
  },
];

const Home = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [city, setCity] = useState('Muzaffarpur, Bihar');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [liveServices, setLiveServices] = useState([]);

  // Modals
  const [selectedCategoryModal, setSelectedCategoryModal] = useState(null);
  const [selectedServiceModal, setSelectedServiceModal] = useState(null);
  const [authPromptService, setAuthPromptService] = useState(null);

  useEffect(() => {
    api
      .get('services/')
      .then((res) => {
        const list = res.data?.results || res.data || [];
        if (Array.isArray(list) && list.length > 0) {
          const normalized = list.map((s) => {
            const title = s.title || s.name || 'Home Service';
            const catName = typeof s.category === 'object' ? s.category?.name : '';
            return {
              id: s.id,
              title,
              categoryKey: title.toLowerCase(),
              categoryName: catName || 'Verified Service',
              price: Number(s.base_price || s.price || 499),
              duration: s.duration_minutes || s.duration || 60,
              rating: s.rating || '4.8',
              reviews: 'Verified',
              tag: 'Live Agency',
              agency: s.tenant_name || 'CleanPro Services',
              image: s.image || getServicePhoto(`${catName} ${title}`),
              description:
                s.description ||
                'Verified local agency technician, standard tools, and 30-day service warranty at your doorstep.',
              includes: [
                'Background-verified agency technician',
                'Upfront standard pricing with zero hidden fees',
                'Pay via Razorpay only after job completion',
              ],
              raw: s,
            };
          });
          setLiveServices(normalized);
        }
      })
      .catch(() => {
        // Public visitors view curated real-world services seamlessly
      });
  }, []);

  const catalogServices = useMemo(() => {
    if (liveServices.length >= 6) return liveServices;
    const liveTitles = new Set(liveServices.map((s) => s.title.toLowerCase()));
    return [
      ...liveServices,
      ...DEFAULT_SERVICES.filter((d) => !liveTitles.has(d.title.toLowerCase())),
    ];
  }, [liveServices]);

  // Live dropdown matches (ignores category chip filter so navbar search always finds everything)
  const searchDropdownMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return catalogServices.filter(
      (srv) =>
        srv.title.toLowerCase().includes(q) ||
        srv.categoryName.toLowerCase().includes(q) ||
        srv.description.toLowerCase().includes(q) ||
        srv.agency.toLowerCase().includes(q)
    );
  }, [catalogServices, search]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogServices.filter((srv) => {
      const matchSearch =
        !q ||
        srv.title.toLowerCase().includes(q) ||
        srv.categoryName.toLowerCase().includes(q) ||
        srv.description.toLowerCase().includes(q) ||
        srv.agency.toLowerCase().includes(q);

      const matchCat =
        activeFilter === 'ALL' ||
        srv.categoryKey.includes(activeFilter) ||
        srv.categoryName.toLowerCase().includes(activeFilter) ||
        srv.title.toLowerCase().includes(activeFilter);

      return matchSearch && matchCat;
    });
  }, [catalogServices, search, activeFilter]);

  const userRole = String(user?.role || '').toUpperCase();

  const getDashboardPath = () => {
    if (!userRole) return '/login';
    if (userRole === 'SUPER_ADMIN') return '/admin';
    if (userRole === 'HOST') return '/host';
    return '/customer';
  };

  // Fixed Booking Handler:
  // Only logged-in CUSTOMER goes straight to /customer booking.
  // Guests OR logged-in HOST/SUPER_ADMIN get a clear Customer Sign-In / Switch modal (never redirects to /host).
  const handleBookService = (srv) => {
    setSelectedCategoryModal(null);
    setSelectedServiceModal(null);
    setSearchFocused(false);

    sessionStorage.setItem('pending_booking_service', srv.title);

    if (user && userRole === 'CUSTOMER') {
      navigate('/customer', { state: { preselectService: srv } });
    } else {
      setAuthPromptService(srv);
    }
  };

  const handleSwitchToCustomerLogin = () => {
    if (logout) logout();
    setAuthPromptService(null);
    navigate('/login');
  };

  const handleSwitchToCustomerSignup = () => {
    if (logout) logout();
    setAuthPromptService(null);
    navigate('/register');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveFilter('ALL');
    setSearchFocused(false);
    document.getElementById('all-services-grid')?.scrollIntoView({ behavior: 'smooth' });
  };

  const getServicesForCategory = (cat) => {
    const matches = catalogServices.filter(
      (s) =>
        s.categoryKey.includes(cat.key) ||
        s.categoryName.toLowerCase().includes(cat.key) ||
        s.title.toLowerCase().includes(cat.key)
    );
    return matches.length > 0 ? matches : catalogServices.slice(0, 3);
  };

  const isNonCustomerLoggedIn = Boolean(user && userRole !== 'CUSTOMER');

  return (
    <div className="rw-root">
      <style>{`
        .rw-root {
          min-height: 100vh;
          background: #F6F8FC;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          color: #0F172A;
          overflow-x: hidden;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes popModal {
          from { opacity: 0; transform: scale(0.93) translateY(14px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes pulseLive {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.75); }
          70% { box-shadow: 0 0 0 9px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }

        /* Navbar */
        .rw-nav {
          position: sticky;
          top: 0;
          z-index: 1030;
          background: rgba(255, 255, 255, 0.94);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(15, 23, 42, 0.08);
        }
        .rw-brand {
          background: linear-gradient(135deg, #0F172A, #312E81);
          color: #fff;
          font-weight: 800;
          letter-spacing: 0.7px;
          padding: 9px 16px;
          border-radius: 12px;
          cursor: pointer;
          box-shadow: 0 6px 16px rgba(15, 23, 42, 0.2);
          transition: transform 0.2s ease;
        }
        .rw-brand:hover { transform: translateY(-1px); }

        .rw-pill-input {
          background: #F8FAFC;
          border: 1.5px solid #E2E8F0;
          border-radius: 12px;
          padding: 7px 12px;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s ease;
        }
        .rw-pill-input:focus-within {
          background: #fff;
          border-color: #6366F1;
          box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.12);
        }
        .rw-pill-input select,
        .rw-pill-input input {
          border: none;
          outline: none;
          background: transparent;
          font-size: 14px;
          width: 100%;
          color: #0F172A;
        }

        /* Live Search Dropdown */
        .rw-search-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          left: 0;
          right: 0;
          background: #fff;
          border-radius: 16px;
          border: 1px solid rgba(15, 23, 42, 0.1);
          box-shadow: 0 22px 44px -12px rgba(15, 23, 42, 0.22);
          z-index: 1060;
          max-height: 360px;
          overflow-y: auto;
          animation: popModal 0.18s ease;
        }
        .rw-search-item {
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          cursor: pointer;
          border-bottom: 1px solid #F1F5F9;
          transition: background 0.15s ease;
        }
        .rw-search-item:hover { background: #F8FAFC; }
        .rw-search-item:last-child { border-bottom: none; }

        /* Buttons */
        .rw-btn-grad {
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          padding: 10px 20px;
          box-shadow: 0 10px 22px -6px rgba(99, 102, 241, 0.55);
          transition: all 0.22s ease;
        }
        .rw-btn-grad:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 28px -6px rgba(99, 102, 241, 0.72);
          color: #fff;
        }
        .rw-btn-soft {
          background: #EEF2FF;
          color: #4F46E5;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          padding: 9px 16px;
          transition: all 0.2s ease;
        }
        .rw-btn-soft:hover { background: #E0E7FF; color: #3730A3; }

        /* Hero Section */
        .rw-hero-left {
          background: #fff;
          border-radius: 28px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          box-shadow: 0 16px 40px -18px rgba(15, 23, 42, 0.1);
          animation: fadeUp 0.45s ease;
        }
        .rw-cat-mini {
          background: #F8FAFC;
          border: 1.5px solid transparent;
          border-radius: 16px;
          overflow: hidden;
          cursor: pointer;
          transition: all 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .rw-cat-mini:hover {
          transform: translateY(-5px);
          background: #fff;
          border-color: #6366F1;
          box-shadow: 0 14px 26px -10px rgba(79, 70, 229, 0.28);
        }
        .rw-cat-mini.active {
          border-color: #4F46E5;
          background: #EEF2FF;
        }
        .rw-cat-thumb {
          height: 76px;
          width: 100%;
          object-fit: cover;
          transition: transform 0.35s ease;
        }
        .rw-cat-mini:hover .rw-cat-thumb { transform: scale(1.08); }

        /* Hero Collage */
        .rw-collage-card {
          position: relative;
          border-radius: 22px;
          overflow: hidden;
          cursor: pointer;
          box-shadow: 0 14px 30px -12px rgba(15, 23, 42, 0.25);
        }
        .rw-collage-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.45s ease;
        }
        .rw-collage-card:hover img { transform: scale(1.08); }
        .rw-collage-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(15,23,42,0.05) 35%, rgba(15,23,42,0.82) 100%);
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          padding: 16px;
          color: #fff;
        }

        /* Service Cards */
        .rw-srv-card {
          background: #fff;
          border-radius: 22px;
          border: 1px solid rgba(15, 23, 42, 0.07);
          overflow: hidden;
          cursor: pointer;
          transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          height: 100%;
          display: flex;
          flex-direction: column;
        }
        .rw-srv-card:hover {
          transform: translateY(-6px);
          border-color: rgba(99, 102, 241, 0.35);
          box-shadow: 0 24px 42px -16px rgba(15, 23, 42, 0.16);
        }
        .rw-srv-img-wrap {
          position: relative;
          height: 195px;
          overflow: hidden;
          background: #E2E8F0;
        }
        .rw-srv-img-wrap img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.45s ease;
        }
        .rw-srv-card:hover .rw-srv-img-wrap img { transform: scale(1.07); }

        .rw-filter-chip {
          border: 1.5px solid #E2E8F0;
          background: #fff;
          color: #334155;
          font-weight: 600;
          font-size: 13px;
          padding: 8px 16px;
          border-radius: 999px;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .rw-filter-chip:hover { border-color: #6366F1; color: #4F46E5; }
        .rw-filter-chip.active {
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

        /* Modals */
        .rw-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.65);
          backdrop-filter: blur(7px);
          z-index: 1070;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .rw-modal {
          width: 100%;
          max-width: 620px;
          max-height: 88vh;
          overflow-y: auto;
          background: #fff;
          border-radius: 26px;
          box-shadow: 0 32px 64px rgba(0, 0, 0, 0.38);
          animation: popModal 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
      `}</style>

      {/* ==================== TOP NAVBAR ==================== */}
      <nav className="rw-nav py-2 px-3 px-lg-5">
        <div className="container-fluid d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1">
            <div className="rw-brand" onClick={() => { setActiveFilter('ALL'); setSearch(''); }}>
              SERVEADDA
            </div>

            <div className="rw-pill-input" style={{ minWidth: 175 }}>
              <span>📍</span>
              <select value={city} onChange={(e) => setCity(e.target.value)} style={{ fontWeight: 600 }}>
                <option value="Muzaffarpur, Bihar">Muzaffarpur, Bihar</option>
                <option value="Bhopal, MP">Bhopal, MP</option>
                <option value="Patna, Bihar">Patna, Bihar</option>
                <option value="Indore, MP">Indore, MP</option>
              </select>
            </div>

            {/* LIVE INTERACTIVE SEARCH BAR */}
            <form
              onSubmit={handleSearchSubmit}
              className="position-relative flex-grow-1"
              style={{ maxWidth: 440, minWidth: 220 }}
            >
              <div className="rw-pill-input">
                <span>🔍</span>
                <input
                  type="text"
                  placeholder="Search 'AC service', 'Cleaning', 'Electrician', 'Salon'..."
                  value={search}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setActiveFilter('ALL');
                    setSearchFocused(true);
                  }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="btn btn-sm p-0 border-0 text-muted px-1"
                  >
                    ✕
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn-sm rounded-3 px-2 py-1 fw-semibold"
                  style={{ background: '#EEF2FF', color: '#4F46E5', fontSize: 12 }}
                >
                  Search
                </button>
              </div>

              {/* LIVE SEARCH DROPDOWN RESULTS */}
              {searchFocused && search.trim().length > 0 && (
                <div
                  className="rw-search-dropdown"
                  onMouseDown={(e) => e.preventDefault()}
                >
                  {searchDropdownMatches.length === 0 ? (
                    <div className="p-3 text-center text-muted small">
                      No services found for &ldquo;{search}&rdquo;
                    </div>
                  ) : (
                    <>
                      {searchDropdownMatches.slice(0, 6).map((srv) => (
                        <div
                          key={srv.id}
                          className="rw-search-item"
                          onClick={() => {
                            setSearchFocused(false);
                            setSelectedServiceModal(srv);
                          }}
                        >
                          <div className="d-flex align-items-center gap-3">
                            <img
                              src={srv.image}
                              alt={srv.title}
                              className="rounded-3"
                              style={{ width: 46, height: 46, objectFit: 'cover', flexShrink: 0 }}
                            />
                            <div>
                              <div className="fw-bold small lh-sm">{srv.title}</div>
                              <small className="text-muted" style={{ fontSize: 11.5 }}>
                                {srv.categoryName} • ★ {srv.rating}
                              </small>
                            </div>
                          </div>
                          <div className="text-end flex-shrink-0">
                            <div className="fw-bold small text-primary">₹{srv.price}</div>
                            <span style={{ fontSize: 11, color: '#64748B' }}>View →</span>
                          </div>
                        </div>
                      ))}
                      <div
                        className="p-2 text-center fw-semibold small"
                        style={{ background: '#F8FAFC', color: '#4F46E5', cursor: 'pointer' }}
                        onClick={handleSearchSubmit}
                      >
                        See all {searchDropdownMatches.length} matching services ↓
                      </div>
                    </>
                  )}
                </div>
              )}
            </form>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              onClick={() => navigate('/register?tab=host')}
              className="rw-btn-soft btn-sm d-none d-md-inline-block"
            >
              Register as Host
            </button>

            {user ? (
              <>
                <button
                  onClick={() => navigate(getDashboardPath())}
                  className="rw-btn-grad btn-sm"
                >
                  {userRole === 'HOST'
                    ? 'Host Console →'
                    : userRole === 'SUPER_ADMIN'
                    ? 'Admin Panel →'
                    : 'My Dashboard →'}
                </button>
                <button
                  onClick={logout}
                  className="btn btn-sm btn-outline-dark rounded-3 px-3 py-2 fw-semibold"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => navigate('/register')}
                  className="btn btn-sm btn-outline-dark rounded-3 px-3 py-2 fw-semibold"
                >
                  Sign Up
                </button>
                <button
                  onClick={() => navigate('/login')}
                  className="rw-btn-grad btn-sm"
                >
                  Login
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ==================== HERO SECTION ==================== */}
      <section className="container py-4 py-lg-5" style={{ maxWidth: 1340 }}>
        <div className="row g-4 align-items-stretch">
          <div className="col-lg-6">
            <div className="rw-hero-left p-4 p-md-5 h-100 d-flex flex-column justify-content-between">
              <div>
                <div
                  className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-3 small fw-semibold"
                  style={{ background: '#ECFDF5', color: '#059669' }}
                >
                  <span className="live-dot" />
                  <span>Verified professionals live in {city}</span>
                </div>

                <h1
                  className="fw-bold mb-2"
                  style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.7rem)', letterSpacing: '-0.8px', lineHeight: 1.15 }}
                >
                  Home services at your doorstep.
                </h1>
                <p className="text-muted small mb-4">
                  Choose any verified service with zero advance booking, and pay securely via Razorpay after the job is completed.
                </p>

                <div className="fw-bold small text-uppercase text-secondary mb-3" style={{ letterSpacing: 0.7 }}>
                  What are you looking for?
                </div>

                <div className="row g-2 g-md-3">
                  {REAL_CATEGORIES.map((cat) => (
                    <div className="col-6 col-sm-3" key={cat.key}>
                      <div
                        onClick={() => setSelectedCategoryModal(cat)}
                        className={`rw-cat-mini h-100 ${activeFilter === cat.key ? 'active' : ''}`}
                      >
                        <img src={cat.image} alt={cat.name} className="rw-cat-thumb" loading="lazy" />
                        <div className="p-2 text-center">
                          <div className="fw-bold" style={{ fontSize: 12, lineHeight: 1.25 }}>
                            {cat.name}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="d-flex flex-wrap gap-4 pt-4 mt-4 border-top">
                <div>
                  <div className="fw-bold fs-4">4.9 ★</div>
                  <small className="text-muted">Service Rating</small>
                </div>
                <div className="border-start ps-4">
                  <div className="fw-bold fs-4">50,000+</div>
                  <small className="text-muted">Happy Customers</small>
                </div>
                <div className="border-start ps-4">
                  <div className="fw-bold fs-4 text-primary">₹0</div>
                  <small className="text-muted">Advance Payment</small>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 4-Photo Real Service Collage */}
          <div className="col-lg-6">
            <div className="row g-3 h-100">
              <div className="col-7 d-flex flex-column gap-3">
                <div
                  className="rw-collage-card flex-grow-1"
                  style={{ minHeight: 260 }}
                  onClick={() => setSelectedServiceModal(catalogServices[0])}
                >
                  <img src={PHOTO_MAP.ac} alt="AC Service" />
                  <div className="rw-collage-overlay">
                    <span className="badge bg-warning text-dark align-self-start rounded-pill mb-2">
                      MOST BOOKED
                    </span>
                    <h5 className="fw-bold mb-0">AC Foam-Jet Servicing</h5>
                    <small className="text-white-50">Starting at ₹599 • Book in 30 sec →</small>
                  </div>
                </div>

                <div
                  className="rw-collage-card"
                  style={{ height: 190 }}
                  onClick={() => setSelectedServiceModal(catalogServices[2])}
                >
                  <img src={PHOTO_MAP.electrician} alt="Electrician" />
                  <div className="rw-collage-overlay">
                    <h6 className="fw-bold mb-0">Certified Electricians</h6>
                    <small className="text-white-50">Express 45-min arrival • ₹299 →</small>
                  </div>
                </div>
              </div>

              <div className="col-5 d-flex flex-column gap-3">
                <div
                  className="rw-collage-card"
                  style={{ height: 210 }}
                  onClick={() => setSelectedServiceModal(catalogServices[5])}
                >
                  <img src={PHOTO_MAP.salon} alt="Salon at Home" />
                  <div className="rw-collage-overlay">
                    <h6 className="fw-bold mb-0">Salon at Home</h6>
                    <small className="text-white-50">Branded kits • ₹899 →</small>
                  </div>
                </div>

                <div
                  className="rw-collage-card flex-grow-1"
                  style={{ minHeight: 240 }}
                  onClick={() => setSelectedServiceModal(catalogServices[1])}
                >
                  <img src={PHOTO_MAP.cleaning} alt="Deep Home Cleaning" />
                  <div className="rw-collage-overlay">
                    <span className="badge bg-success align-self-start rounded-pill mb-2">
                      4.9 ★ RATED
                    </span>
                    <h5 className="fw-bold mb-0">Deep Home Cleaning</h5>
                    <small className="text-white-50">Bathroom & Kitchen • ₹1,499 →</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== PAY AFTER WORK PROMO STRIP ==================== */}
      <section className="container mb-5" style={{ maxWidth: 1340 }}>
        <div
          className="rounded-4 p-4 text-white d-flex flex-wrap justify-content-between align-items-center gap-3"
          style={{ background: 'linear-gradient(135deg, #0F172A 0%, #312E81 55%, #6D28D9 100%)' }}
        >
          <div className="d-flex align-items-center gap-3">
            <div
              className="rounded-4 d-flex align-items-center justify-content-center flex-shrink-0"
              style={{ width: 54, height: 54, background: 'rgba(255,255,255,0.14)', fontSize: 26 }}
            >
              🛡️
            </div>
            <div>
              <h5 className="fw-bold mb-1">serveAdda Shield — Pay via Razorpay After Work Completion</h5>
              <small className="text-white-50">
                Lock your preferred time slot now with ₹0 advance. Pay securely via Razorpay UPI or Card once the service is completed.
              </small>
            </div>
          </div>
          <button
            onClick={() => document.getElementById('all-services-grid')?.scrollIntoView({ behavior: 'smooth' })}
            className="btn btn-light fw-bold rounded-3 px-4 py-2"
          >
            Browse All Services ↓
          </button>
        </div>
      </section>

      {/* ==================== ALL CLICKABLE SERVICES CATALOG ==================== */}
      <section id="all-services-grid" className="container pb-5" style={{ maxWidth: 1340 }}>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <span className="badge rounded-pill mb-2 px-3 py-1" style={{ background: '#EEF2FF', color: '#4F46E5' }}>
              LIVE VERIFIED PACKAGES
            </span>
            <h2 className="fw-bold mb-0">
              {search.trim() ? `Search Results for "${search}"` : 'Explore & Book Services'}
            </h2>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              onClick={() => setActiveFilter('ALL')}
              className={`rw-filter-chip ${activeFilter === 'ALL' ? 'active' : ''}`}
            >
              All ({catalogServices.length})
            </button>
            {REAL_CATEGORIES.slice(0, 6).map((c) => (
              <button
                key={c.key}
                onClick={() => setActiveFilter(c.key)}
                className={`rw-filter-chip ${activeFilter === c.key ? 'active' : ''}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {filteredServices.length === 0 ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <h5 className="fw-bold mb-2">No matching services found</h5>
            <p className="text-muted small mb-3">Clear your search query or view all available services.</p>
            <button
              onClick={() => { setSearch(''); setActiveFilter('ALL'); }}
              className="rw-btn-grad btn-sm"
            >
              Show All Services
            </button>
          </div>
        ) : (
          <div className="row g-4">
            {filteredServices.map((srv) => (
              <div className="col-sm-6 col-lg-3" key={srv.id}>
                <div className="rw-srv-card" onClick={() => setSelectedServiceModal(srv)}>
                  <div className="rw-srv-img-wrap">
                    <img src={srv.image} alt={srv.title} loading="lazy" />
                    <span
                      className="badge bg-white text-dark position-absolute top-0 start-0 m-3 rounded-pill shadow-sm"
                      style={{ fontSize: 11 }}
                    >
                      {srv.tag}
                    </span>
                    <span
                      className="badge position-absolute bottom-0 end-0 m-3 rounded-pill"
                      style={{ background: 'rgba(15, 23, 42, 0.82)', fontSize: 11.5 }}
                    >
                      ★ {srv.rating} ({srv.reviews})
                    </span>
                  </div>

                  <div className="p-3 d-flex flex-column flex-grow-1 justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <small className="fw-semibold" style={{ color: '#4F46E5', fontSize: 11.5 }}>
                          {srv.categoryName}
                        </small>
                        <small className="text-muted" style={{ fontSize: 11.5 }}>
                          ⏱ {srv.duration} mins
                        </small>
                      </div>
                      <h6 className="fw-bold mb-1" style={{ lineHeight: 1.35 }}>
                        {srv.title}
                      </h6>
                      <p className="text-muted mb-3" style={{ fontSize: 12.5, lineHeight: 1.45 }}>
                        {srv.description.slice(0, 78)}...
                      </p>
                    </div>

                    <div className="d-flex justify-content-between align-items-center pt-3 border-top">
                      <div>
                        <div className="fw-bold fs-5 lh-1">₹{srv.price}</div>
                        <small className="text-success fw-medium" style={{ fontSize: 10.5 }}>
                          Pay after work
                        </small>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBookService(srv);
                        }}
                        className="rw-btn-grad btn-sm py-2 px-3"
                      >
                        Book Now →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================== PARTNER CTA & FOOTER ==================== */}
      <section className="container pb-5" style={{ maxWidth: 1340 }}>
        <div className="bg-white rounded-5 border p-4 p-md-5 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4 shadow-sm">
          <div>
            <span className="badge rounded-pill mb-2 px-3 py-1" style={{ background: '#FDF2F8', color: '#DB2777' }}>
              FOR SERVICE AGENCIES
            </span>
            <h3 className="fw-bold mb-1">Grow your service agency online</h3>
            <p className="text-muted small mb-0" style={{ maxWidth: 560 }}>
              Register on the serveAdda Host Console, publish your service catalog and live time slots, and receive verified daily bookings.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2 flex-shrink-0">
            <button onClick={() => navigate('/register?tab=host')} className="rw-btn-grad px-4 py-3">
              Register as Host Agency →
            </button>
            <button onClick={() => navigate('/login')} className="btn btn-outline-dark rounded-3 fw-semibold px-4 py-3">
              Existing Host Login
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-white border-top py-4">
        <div className="container d-flex flex-wrap justify-content-between align-items-center gap-3" style={{ maxWidth: 1340 }}>
          <div className="d-flex align-items-center gap-2">
            <div className="rw-brand py-1 px-2" style={{ fontSize: 13 }}>SA</div>
            <span className="fw-bold">serveAdda</span>
            <span className="text-muted small ms-2">© 2026 Multi-Tenant Home Services</span>
          </div>
          <div className="d-flex gap-3 small">
            <button onClick={() => navigate('/register')} className="btn btn-link btn-sm text-muted text-decoration-none p-0">
              Customer Sign Up
            </button>
            <button onClick={() => navigate('/register?tab=host')} className="btn btn-link btn-sm text-muted text-decoration-none p-0">
              Partner Registration
            </button>
            <button onClick={() => navigate('/login')} className="btn btn-link btn-sm text-muted text-decoration-none p-0">
              Login
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== MODAL 1: CATEGORY QUICK-PICKER ==================== */}
      {selectedCategoryModal && (
        <div className="rw-backdrop" onClick={() => setSelectedCategoryModal(null)}>
          <div className="rw-modal" onClick={(e) => e.stopPropagation()}>
            <div className="position-relative" style={{ height: 170 }}>
              <img
                src={selectedCategoryModal.image}
                alt={selectedCategoryModal.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <div
                className="position-absolute d-flex flex-column justify-content-end p-4 text-white"
                style={{ inset: 0, background: 'linear-gradient(180deg, rgba(15,23,42,0.1), rgba(15,23,42,0.85))' }}
              >
                <button
                  onClick={() => setSelectedCategoryModal(null)}
                  className="btn btn-sm bg-white text-dark rounded-circle fw-bold position-absolute top-0 end-0 m-3"
                  style={{ width: 34, height: 34 }}
                >
                  ✕
                </button>
                <h4 className="fw-bold mb-0">{selectedCategoryModal.name}</h4>
                <small className="text-white-50">{selectedCategoryModal.subtitle} • {city}</small>
              </div>
            </div>

            <div className="p-4">
              <div className="d-flex flex-column gap-3">
                {getServicesForCategory(selectedCategoryModal).map((srv) => (
                  <div
                    key={srv.id}
                    className="p-3 rounded-4 border d-flex flex-wrap align-items-center justify-content-between gap-3"
                  >
                    <div className="d-flex align-items-center gap-3 flex-grow-1" style={{ minWidth: 220 }}>
                      <img
                        src={srv.image}
                        alt={srv.title}
                        className="rounded-3"
                        style={{ width: 72, height: 72, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div>
                        <div className="fw-bold small mb-1">{srv.title}</div>
                        <div className="small text-muted mb-1">
                          ★ {srv.rating} • ⏱ {srv.duration} mins
                        </div>
                        <div className="fw-bold text-primary">₹{srv.price}</div>
                      </div>
                    </div>

                    <button onClick={() => handleBookService(srv)} className="rw-btn-grad btn-sm">
                      Book Now →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: FULL SERVICE DETAILS ==================== */}
      {selectedServiceModal && (
        <div className="rw-backdrop" onClick={() => setSelectedServiceModal(null)}>
          <div className="rw-modal" onClick={(e) => e.stopPropagation()}>
            <div className="position-relative" style={{ height: 220 }}>
              <img
                src={selectedServiceModal.image}
                alt={selectedServiceModal.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <button
                onClick={() => setSelectedServiceModal(null)}
                className="btn btn-sm bg-white text-dark rounded-circle fw-bold position-absolute top-0 end-0 m-3 shadow"
                style={{ width: 34, height: 34 }}
              >
                ✕
              </button>
              <span className="badge bg-dark position-absolute bottom-0 start-0 m-3 px-3 py-2 rounded-pill">
                ★ {selectedServiceModal.rating} • {selectedServiceModal.agency}
              </span>
            </div>

            <div className="p-4">
              <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                <h4 className="fw-bold mb-0">{selectedServiceModal.title}</h4>
                <span className="badge bg-success-subtle text-success rounded-pill px-3 py-2 flex-shrink-0">
                  Pay After Work
                </span>
              </div>
              <p className="text-muted small mb-3">{selectedServiceModal.description}</p>

              <div className="p-3 rounded-4 mb-4 small" style={{ background: '#F8FAFC' }}>
                <div className="fw-bold mb-2">What&apos;s included in this package:</div>
                {(selectedServiceModal.includes || []).map((inc) => (
                  <div key={inc} className="mb-1 text-secondary">✓ {inc}</div>
                ))}
              </div>

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 pt-3 border-top">
                <div>
                  <div className="fw-bold fs-3 lh-1">₹{selectedServiceModal.price}</div>
                  <small className="text-muted">⏱ {selectedServiceModal.duration} mins • ₹0 advance</small>
                </div>
                <button
                  onClick={() => handleBookService(selectedServiceModal)}
                  className="rw-btn-grad px-4 py-3"
                >
                  {user && userRole === 'CUSTOMER' ? 'Select Time Slot & Book →' : 'Continue to Book →'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: CUSTOMER AUTH / ROLE-SWITCH GATE ==================== */}
      {authPromptService && (
        <div className="rw-backdrop" onClick={() => setAuthPromptService(null)}>
          <div className="rw-modal p-4" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="badge rounded-pill px-3 py-1" style={{ background: '#EEF2FF', color: '#4F46E5' }}>
                {isNonCustomerLoggedIn ? 'CUSTOMER ACCOUNT REQUIRED' : 'BOOKING STEP 1'}
              </span>
              <button className="btn-close" onClick={() => setAuthPromptService(null)} />
            </div>

            <div className="p-3 rounded-4 border d-flex align-items-center gap-3 mb-4" style={{ background: '#F8FAFC' }}>
              <img
                src={authPromptService.image}
                alt={authPromptService.title}
                className="rounded-3"
                style={{ width: 64, height: 64, objectFit: 'cover' }}
              />
              <div>
                <div className="fw-bold small">{authPromptService.title}</div>
                <div className="fw-bold text-primary">
                  ₹{authPromptService.price}{' '}
                  <span className="text-muted fw-normal small">• Pay after work</span>
                </div>
              </div>
            </div>

            {isNonCustomerLoggedIn ? (
              <>
                <h5 className="fw-bold mb-1">Switch to a Customer account</h5>
                <p className="text-muted small mb-4">
                  You are currently signed in as <strong>{userRole}</strong>. Sign in with a Customer account to book home services.
                </p>

                <div className="d-flex flex-column gap-2">
                  <button
                    onClick={handleSwitchToCustomerLogin}
                    className="rw-btn-grad w-100 py-3"
                  >
                    Switch to Customer Login →
                  </button>
                  <button
                    onClick={handleSwitchToCustomerSignup}
                    className="btn btn-outline-dark rounded-3 fw-bold w-100 py-3"
                  >
                    Create New Customer Account
                  </button>
                  <button
                    onClick={() => {
                      setAuthPromptService(null);
                      navigate(getDashboardPath());
                    }}
                    className="btn btn-link btn-sm text-decoration-none text-muted mt-1"
                  >
                    Stay in my {userRole === 'HOST' ? 'Host Console' : 'Admin Panel'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h5 className="fw-bold mb-1">Sign in to book this service</h5>
                <p className="text-muted small mb-4">
                  Already registered? Sign in to choose your time slot, or create a free Customer account in seconds.
                </p>

                <div className="d-flex flex-column gap-2">
                  <button
                    onClick={() => navigate('/login')}
                    className="rw-btn-grad w-100 py-3"
                  >
                    Already Registered? Sign In →
                  </button>
                  <button
                    onClick={() => navigate('/register')}
                    className="btn btn-outline-dark rounded-3 fw-bold w-100 py-3"
                  >
                    New User? Sign Up Free
                  </button>
                </div>

                <div className="text-center mt-3 pt-3 border-top">
                  <button
                    onClick={() => navigate('/register?tab=host')}
                    className="btn btn-link btn-sm text-decoration-none text-muted"
                  >
                    Run a service agency? <strong className="text-primary">Register as Host →</strong>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;