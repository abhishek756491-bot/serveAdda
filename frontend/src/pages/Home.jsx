import { useEffect, useMemo, useState } from 'react';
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
  if (n.includes('electr') || n.includes('switch') || n.includes('wire') || n.includes('fan')) return PHOTO_MAP.electrician;
  if (n.includes('plumb') || n.includes('tap') || n.includes('tank') || n.includes('water')) return PHOTO_MAP.plumber;
  if (n.includes('salon') || n.includes('hair') || n.includes('beauty') || n.includes('spa')) return PHOTO_MAP.salon;
  if (n.includes('carpen') || n.includes('door') || n.includes('furniture') || n.includes('wood')) return PHOTO_MAP.carpentry;
  if (n.includes('paint') || n.includes('wall')) return PHOTO_MAP.painting;
  if (n.includes('pest') || n.includes('termite') || n.includes('cockroach')) return PHOTO_MAP.pest;
  return PHOTO_MAP.cleaning;
};

const getCategoryKey = (text = '') => {
  const value = text.toLowerCase();
  if (/\bac\b/.test(value) || value.includes('appliance') || value.includes('cool')) return 'ac';
  if (value.includes('clean') || value.includes('bath') || value.includes('kitchen') || value.includes('sofa')) return 'clean';
  if (value.includes('electr') || value.includes('wiring') || value.includes('switch') || value.includes('mcb')) return 'electr';
  if (value.includes('plumb') || value.includes('tap') || value.includes('pipe') || value.includes('water')) return 'plumb';
  if (value.includes('salon') || value.includes('groom') || value.includes('hair') || value.includes('beauty')) return 'salon';
  if (value.includes('carpen') || value.includes('wood') || value.includes('furniture') || value.includes('lock')) return 'carpen';
  if (value.includes('paint') || value.includes('wall')) return 'paint';
  if (value.includes('pest') || value.includes('termite') || value.includes('cockroach')) return 'pest';
  return 'other';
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

  const { city, setCity, locating, locationMessage, detectLocation } = useServiceLocation();
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [liveServices, setLiveServices] = useState([]);

  // Modals
  const [selectedCategoryModal, setSelectedCategoryModal] = useState(null);
  const [selectedServiceModal, setSelectedServiceModal] = useState(null);
  const [authPromptService, setAuthPromptService] = useState(null);

  const locationOptions = useMemo(() => [...new Set([city, ...POPULAR_SERVICE_CITIES].filter(Boolean))], [city]);
  const filteredLocationOptions = useMemo(
    () => locationOptions.filter((option) => option.toLowerCase().includes(locationSearch.trim().toLowerCase())),
    [locationOptions, locationSearch]
  );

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
              categoryKey: getCategoryKey(`${catName} ${title}`),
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
        srv.categoryKey === activeFilter;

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
    return catalogServices.filter((service) => service.categoryKey === cat.key);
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
          background: linear-gradient(135deg, #0F172A, #164E63);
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
          border-color: #14B8A6;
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
          background: linear-gradient(135deg, #0F766E, #0D9488);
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
          background: #E6F6F3;
          color: #0F766E;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          padding: 9px 16px;
          transition: all 0.2s ease;
        }
        .rw-btn-soft:hover { background: #BDEEE8; color: #115E59; }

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
          border-color: #14B8A6;
          box-shadow: 0 14px 26px -10px rgba(79, 70, 229, 0.28);
        }
        .rw-cat-mini.active {
          border-color: #0F766E;
          background: #E6F6F3;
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
        .rw-filter-chip:hover { border-color: #14B8A6; color: #0F766E; }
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

        .rw-nav .container-fluid { max-width: 1440px; }
        .rw-hero-shell .btn-success, .rw-nav-search .btn-success { border-color: #0f766e; background: #0f766e; }
        .rw-hero-shell .btn-success:hover, .rw-nav-search .btn-success:hover { border-color: #115e59; background: #115e59; }
        .rw-nav-location { min-height: 44px; padding: 5px 10px 5px 12px; border: 1px solid #e3eaf0; border-radius: 14px; background: #f8fafc; }
        .rw-nav-location select { max-width: 170px; }
        .rw-location-picker { position: relative; flex: 0 0 auto; }
        .rw-location-trigger { display: flex; min-width: 218px; max-width: 260px; min-height: 46px; align-items: center; gap: 10px; padding: 6px 12px; border: 1px solid #e2eaf0; border-radius: 14px; color: #142235; background: #fff; box-shadow: 0 3px 10px rgba(15,23,42,.035); text-align: left; }
        .rw-location-pin { display: grid; width: 34px; height: 34px; flex: 0 0 34px; place-items: center; border-radius: 11px; color: #0f766e; background: #e8f7f3; }
        .rw-location-copy { min-width: 0; flex: 1; }
        .rw-location-copy small { display: block; color: #7b8b9a; font-size: 10px; line-height: 1.15; }
        .rw-location-copy strong { display: block; overflow: hidden; font-size: 12px; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
        .rw-location-chevron { color: #64748b; font-size: 12px; }
        .rw-location-menu { position: absolute; z-index: 1065; top: calc(100% + 9px); left: 0; width: 320px; max-width: calc(100vw - 24px); padding: 10px; border: 1px solid #e4ebef; border-radius: 18px; background: #fff; box-shadow: 0 18px 48px rgba(15,23,42,.18); }
        .rw-location-detect { display: flex; width: 100%; align-items: center; gap: 10px; padding: 11px; border: 1px solid #ccece4; border-radius: 13px; color: #0f766e; background: #f0faf7; text-align: left; }
        .rw-location-detect:hover { background: #e4f7f1; }
        .rw-location-list { max-height: 235px; overflow-y: auto; }
        .rw-location-option { display: flex; width: 100%; align-items: center; gap: 10px; padding: 10px; border: 0; border-radius: 10px; color: #26384a; background: #fff; text-align: left; }
        .rw-location-option:hover, .rw-location-option.active { color: #0f766e; background: #f0faf7; }
        .rw-location-message { padding: 7px 3px 2px; color: #738294; font-size: 11px; line-height: 1.4; }
        .rw-nav-search { flex-basis: 260px; }
        .rw-nav-search .rw-pill-input { min-height: 44px; padding: 5px 9px 5px 13px; }
        .rw-nav-search input { min-width: 0; }
        .rw-nav-actions { flex-shrink: 0; }
        .rw-hero-shell { border: 1px solid #e5ecee; background: linear-gradient(120deg, #f0faf7 0%, #fff 58%, #eff8fb 100%); box-shadow: 0 22px 55px -38px rgba(15, 42, 58, .36); }
        .rw-hero-copy { padding: clamp(24px, 4vw, 54px); }
        .rw-hero-copy h1 { max-width: 680px; color: #102a43; font-size: clamp(2.15rem, 4.5vw, 4.25rem); letter-spacing: -.055em; line-height: 1.02; }
        .rw-hero-copy p { max-width: 600px; color: #63758a; font-size: clamp(1rem, 1.4vw, 1.15rem); line-height: 1.65; }
        .rw-hero-photo { position: relative; min-height: 100%; padding: 14px; }
        .rw-hero-photo > img { display: block; width: 100%; height: 100%; min-height: 450px; max-height: 590px; object-fit: cover; border-radius: 22px; }
        .rw-hero-photo::after { position: absolute; inset: 14px; content: ''; border-radius: 22px; background: linear-gradient(180deg, rgba(15,23,42,0) 50%, rgba(15,23,42,.44)); pointer-events: none; }
        .rw-hero-float { position: absolute; z-index: 1; right: 28px; bottom: 29px; left: 28px; display: flex; align-items: center; gap: 12px; max-width: 360px; padding: 13px 15px; border: 1px solid rgba(255,255,255,.76); border-radius: 17px; background: rgba(255,255,255,.94); box-shadow: 0 14px 35px rgba(15,23,42,.17); backdrop-filter: blur(12px); }
        .rw-hero-float-icon { display: grid; width: 42px; height: 42px; flex: 0 0 42px; place-items: center; border-radius: 14px; color: #0f766e; background: #e7f7f3; font-size: 20px; }
        .rw-category-section { padding: 30px 0 8px; }
        .rw-category-tile { display: flex; width: 100%; height: 100%; flex-direction: column; overflow: hidden; padding: 0; border: 1px solid #e7edf0; border-radius: 18px; color: #142235; background: #fff; text-align: left; box-shadow: 0 6px 18px rgba(15,23,42,.035); transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease; }
        .rw-category-tile:hover, .rw-category-tile:focus-visible { transform: translateY(-3px); border-color: #9ad8cb; box-shadow: 0 13px 26px rgba(15,118,110,.11); }
        .rw-category-tile img { width: 100%; height: 132px; object-fit: cover; }
        .rw-category-tile span { display: flex; min-height: 47px; align-items: center; justify-content: space-between; gap: 4px; padding: 9px 12px; font-size: 13px; font-weight: 700; }
        .rw-category-tile span i { color: #0f766e; font-size: 17px; font-style: normal; }
        .rw-shield { border: 1px solid rgba(15,118,110,.16); background: linear-gradient(110deg, #102a43, #0f766e 72%, #147e87) !important; box-shadow: 0 15px 34px rgba(15,118,110,.14); }
        .rw-srv-img-wrap { height: 185px; }
        .rw-filter-scroll { display: flex; max-width: 100%; gap: 8px; overflow-x: auto; padding: 2px 2px 7px; scrollbar-width: thin; }
        .rw-filter-chip { flex: 0 0 auto; }
        .rw-srv-card:focus-within { outline: 3px solid rgba(13,148,136,.2); outline-offset: 2px; }

        @media (max-width: 991.98px) {
          .rw-nav-search { order: 3; flex: 1 0 100%; max-width: none !important; }
          .rw-nav-actions { margin-left: auto; }
          .rw-hero-photo > img { min-height: 350px; max-height: 440px; }
          .rw-hero-photo { padding-top: 0; }
          .rw-hero-photo::after { top: 0; }
        }
        @media (max-width: 575.98px) {
          .rw-location-picker { flex: 1 1 auto; min-width: 0; }
          .rw-location-trigger { width: 100%; min-width: 0; max-width: none; }
          .rw-nav-actions { width: 100%; justify-content: flex-end; }
          .rw-nav-actions > button { flex: 1 1 0; }
          .rw-hero-copy { padding: 25px 20px 22px; }
          .rw-hero-photo { padding: 0 12px 12px; }
          .rw-hero-photo > img { height: 255px; min-height: 255px; border-radius: 18px; }
          .rw-hero-photo::after { inset: 0 12px 12px; border-radius: 18px; }
          .rw-hero-float { right: 22px; bottom: 25px; left: 22px; padding: 10px 12px; }
          .rw-category-section { padding-top: 24px; }
          .rw-category-tile img { height: 105px; }
          .rw-category-tile span { min-height: 44px; padding: 8px 9px; font-size: 12px; }
          .rw-shield { padding: 20px !important; }
          .rw-srv-img-wrap { height: 155px; }
          .rw-modal { border-radius: 20px; }
        }
      `}</style>

      {/* ==================== TOP NAVBAR ==================== */}
      <nav className="rw-nav py-2">
        <div className="container-fluid px-3 px-xl-4 d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className="rw-brand border-0"
            onClick={() => { setActiveFilter('ALL'); setSearch(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          >SERVEADDA</button>

          <div
            className="rw-location-picker"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setLocationPickerOpen(false);
            }}
          >
            <button
              type="button"
              className="rw-location-trigger"
              aria-expanded={locationPickerOpen}
              aria-controls="rw-location-menu"
              onClick={() => setLocationPickerOpen((open) => !open)}
            >
              <span className="rw-location-pin" aria-hidden="true">📍</span>
              <span className="rw-location-copy"><small>Service location</small><strong>{locating ? 'Finding your location…' : city}</strong></span>
              <span className="rw-location-chevron" aria-hidden="true">⌄</span>
            </button>
            {locationPickerOpen && (
              <div className="rw-location-menu" id="rw-location-menu">
                <button
                  type="button"
                  className="rw-location-detect"
                  disabled={locating}
                  onClick={() => { setLocationPickerOpen(false); setLocationSearch(''); detectLocation(); }}
                >
                  <span className="rw-location-pin" aria-hidden="true">⌖</span>
                  <span><strong className="d-block small">{locating ? 'Finding your location…' : 'Use my current location'}</strong><small className="text-secondary">Detect city from your device</small></span>
                </button>
                <label className="form-label small fw-semibold text-secondary mt-3 mb-1" htmlFor="rw-location-search">Choose a city</label>
                <input
                  id="rw-location-search"
                  className="form-control form-control-sm rounded-3 mb-2"
                  type="search"
                  placeholder="Search city…"
                  value={locationSearch}
                  onChange={(event) => setLocationSearch(event.target.value)}
                />
                <div className="rw-location-list" role="listbox" aria-label="Available cities">
                  {filteredLocationOptions.length ? filteredLocationOptions.map((option) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={city === option}
                      key={option}
                      className={`rw-location-option${city === option ? ' active' : ''}`}
                      onClick={() => {
                        setCity(option);
                        setLocationPickerOpen(false);
                        setLocationSearch('');
                      }}
                    >
                      <span aria-hidden="true">📍</span><span className="flex-grow-1">{option}</span>{city === option && <span aria-hidden="true">✓</span>}
                    </button>
                  )) : <div className="py-3 text-center small text-secondary">No city found. Try another name.</div>}
                </div>
                {locationMessage && <div className="rw-location-message" role="status">{locationMessage}</div>}
              </div>
            )}
          </div>

          {/* LIVE INTERACTIVE SEARCH BAR */}
          <form onSubmit={handleSearchSubmit} className="rw-nav-search position-relative flex-grow-1">
            <div className="rw-pill-input">
              <span aria-hidden="true">🔍</span>
              <input
                type="search"
                aria-label="Search home services"
                placeholder="Search AC repair, cleaning, electrician…"
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => { setSearch(e.target.value); setActiveFilter('ALL'); setSearchFocused(true); }}
              />
              {search && <button type="button" onClick={() => setSearch('')} className="btn btn-sm border-0 text-secondary px-2" aria-label="Clear search">✕</button>}
              <button type="submit" className="btn btn-success btn-sm rounded-3 fw-semibold px-3">Search</button>
            </div>

            {searchFocused && search.trim().length > 0 && (
              <div className="rw-search-dropdown" onMouseDown={(e) => e.preventDefault()}>
                {searchDropdownMatches.length === 0 ? (
                  <div className="p-3 text-center text-muted small">No services found for &ldquo;{search}&rdquo;</div>
                ) : (
                  <>
                    {searchDropdownMatches.slice(0, 6).map((srv) => (
                      <button key={srv.id} type="button" className="rw-search-item w-100 border-0 bg-white text-start" onClick={() => { setSearchFocused(false); setSelectedServiceModal(srv); }}>
                        <span className="d-flex align-items-center gap-3">
                          <img src={srv.image} alt="" className="rounded-3" style={{ width: 46, height: 46, objectFit: 'cover', flexShrink: 0 }} />
                          <span><span className="d-block fw-bold small lh-sm">{srv.title}</span><small className="text-muted">{srv.categoryName} • ★ {srv.rating}</small></span>
                        </span>
                        <span className="text-end flex-shrink-0"><span className="d-block fw-bold small text-success">₹{srv.price}</span><small className="text-muted">View →</small></span>
                      </button>
                    ))}
                    <button type="button" className="w-100 border-0 p-2 fw-semibold small" style={{ background: '#F8FAFC', color: '#0F766E' }} onClick={handleSearchSubmit}>
                      See all {searchDropdownMatches.length} matching services ↓
                    </button>
                  </>
                )}
              </div>
            )}
          </form>

          <div className="rw-nav-actions d-flex align-items-center gap-2">
            <button
              onClick={() => navigate('/register?tab=host')}
              className="rw-btn-soft btn-sm d-none d-lg-inline-block"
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
          {locationMessage && <small className="w-100 text-muted ms-1" role="status">{locationMessage}</small>}
        </div>
      </nav>

      {/* ==================== HERO SECTION ==================== */}
      <main>
        <section className="container-xl px-3 px-lg-4 py-4 py-lg-5">
          <div className="rw-hero-shell rounded-5 overflow-hidden">
            <div className="row g-0 align-items-stretch">
              <div className="col-lg-7 d-flex align-items-center">
                <div className="rw-hero-copy w-100">
                  <div className="d-inline-flex align-items-center gap-2 rounded-pill border px-3 py-2 mb-4 small fw-semibold" style={{ color: '#0f766e', background: '#effaf7', borderColor: '#d7f1e9' }}>
                    <span className="live-dot" /> Verified professionals near {city}
                  </div>
                  <h1 className="fw-bold mb-3">A better home starts with the right help.</h1>
                  <p className="mb-4">Book trusted local professionals for cleaning, repairs and everyday home care. Choose a time that works for you and pay after the service.</p>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
                    <button type="button" className="btn btn-success btn-lg rounded-3 px-4 fw-bold shadow-sm" onClick={() => document.getElementById('all-services-grid')?.scrollIntoView({ behavior: 'smooth' })}>
                      Explore services <span className="ms-2" aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="btn btn-outline-dark btn-lg rounded-3 px-4 fw-semibold" onClick={() => navigate(user ? getDashboardPath() : '/login')}>
                      {user ? 'My bookings' : 'Sign in'}
                    </button>
                  </div>
                  <div className="d-flex flex-wrap gap-3 gap-md-4 pt-3 border-top">
                    <div className="d-flex align-items-center gap-2"><span className="fs-5" aria-hidden="true">✓</span><span className="small fw-semibold">Verified pros</span></div>
                    <div className="d-flex align-items-center gap-2"><span className="fs-5" aria-hidden="true">₹</span><span className="small fw-semibold">No advance payment</span></div>
                    <div className="d-flex align-items-center gap-2"><span className="fs-5" aria-hidden="true">★</span><span className="small fw-semibold">Rated 4.9 by customers</span></div>
                  </div>
                </div>
              </div>
              <div className="col-lg-5">
                <div className="rw-hero-photo">
                  <img src={PHOTO_MAP.cleaning} alt="Professional providing home cleaning service" />
                  <div className="rw-hero-float">
                    <div className="rw-hero-float-icon" aria-hidden="true">✓</div>
                    <div className="flex-grow-1">
                      <strong className="d-block small">A professional you can trust</strong>
                      <span className="text-secondary small">Clear pricing · Convenient booking</span>
                    </div>
                    <span className="badge rounded-pill text-bg-success">4.9 ★</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container-xl px-3 px-lg-4 rw-category-section">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3 mb-md-4">
            <div>
              <span className="text-uppercase fw-bold small" style={{ color: '#0f766e', letterSpacing: '.1em' }}>Find your service</span>
              <h2 className="h3 fw-bold mt-1 mb-0">What do you need help with?</h2>
            </div>
            <span className="text-secondary small">Explore popular home services</span>
          </div>
          <div className="row g-3">
            {REAL_CATEGORIES.map((cat) => (
              <div className="col-6 col-sm-3 col-lg-3 col-xl-3" key={cat.key}>
                <button type="button" onClick={() => setSelectedCategoryModal(cat)} className="rw-category-tile">
                  <img src={cat.image} alt="" loading="lazy" />
                  <span>{cat.name}<i aria-hidden="true">→</i></span>
                </button>
              </div>
            ))}
          </div>
        </section>
      {/* ==================== PAY AFTER WORK PROMO STRIP ==================== */}
      <section className="container mb-5" style={{ maxWidth: 1340 }}>
        <div
          className="rw-shield rounded-4 p-4 text-white d-flex flex-wrap justify-content-between align-items-center gap-3"
          style={{ background: 'linear-gradient(135deg, #0F172A 0%, #164E63 55%, #6D28D9 100%)' }}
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
            <span className="badge rounded-pill mb-2 px-3 py-1" style={{ background: '#E6F6F3', color: '#0F766E' }}>
              LIVE VERIFIED PACKAGES
            </span>
            <h2 className="fw-bold mb-0">
              {search.trim() ? `Search Results for "${search}"` : 'Explore & Book Services'}
            </h2>
          </div>

          <div className="rw-filter-scroll">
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
              <div className="col-sm-6 col-lg-4 col-xl-3" key={srv.id}>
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
                        <small className="fw-semibold" style={{ color: '#0F766E', fontSize: 11.5 }}>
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
      </main>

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
                {getServicesForCategory(selectedCategoryModal).length === 0 ? (
                  <div className="rounded-4 border p-4 text-center" style={{ background: '#F6FAFA' }}>
                    <h6 className="fw-bold mb-1">No {selectedCategoryModal.name.toLowerCase()} services yet</h6>
                    <p className="text-muted small mb-0">We’ll show this category when a local provider lists a service.</p>
                  </div>
                ) : getServicesForCategory(selectedCategoryModal).map((srv) => (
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
              <span className="badge rounded-pill px-3 py-1" style={{ background: '#E6F6F3', color: '#0F766E' }}>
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
