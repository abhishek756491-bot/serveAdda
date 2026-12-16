import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  { name: 'AC & Appliances', icon: '❄️', count: '14 Services', grad: 'linear-gradient(135deg, #06B6D4, #3B82F6)', soft: '#ECFEFF' },
  { name: 'Deep Cleaning', icon: '✨', count: '18 Services', grad: 'linear-gradient(135deg, #6366F1, #8B5CF6)', soft: '#EEF2FF' },
  { name: 'Salon & Grooming', icon: '💇', count: '22 Services', grad: 'linear-gradient(135deg, #EC4899, #F43F5E)', soft: '#FDF2F8' },
  { name: 'Electrician', icon: '⚡', count: '16 Services', grad: 'linear-gradient(135deg, #F59E0B, #EA580C)', soft: '#FFFBEB' },
  { name: 'Plumbing', icon: '🔧', count: '12 Services', grad: 'linear-gradient(135deg, #2563EB, #0EA5E9)', soft: '#EFF6FF' },
  { name: 'Home Painting', icon: '🎨', count: '9 Services', grad: 'linear-gradient(135deg, #F97316, #EF4444)', soft: '#FFF7ED' },
  { name: 'Pest Control', icon: '🛡️', count: '7 Services', grad: 'linear-gradient(135deg, #10B981, #059669)', soft: '#ECFDF5' },
  { name: 'Carpentry', icon: '🪚', count: '11 Services', grad: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', soft: '#F5F3FF' },
];

const FEATURED_SERVICES = [
  { title: 'Split AC Foam-Jet Service', tag: 'Best Seller', rating: '4.9', reviews: '2.4k', price: 599, time: '45 mins', icon: '❄️', bg: 'linear-gradient(135deg, #0EA5E9, #2563EB)' },
  { title: 'Full Home Deep Cleaning', tag: 'Top Rated', rating: '4.8', reviews: '1.9k', price: 2499, time: '3 hrs', icon: '✨', bg: 'linear-gradient(135deg, #6366F1, #9333EA)' },
  { title: 'Bathroom Intense Cleaning', tag: 'Quick Book', rating: '4.9', reviews: '3.1k', price: 449, time: '50 mins', icon: '🚿', bg: 'linear-gradient(135deg, #10B981, #0D9488)' },
  { title: 'Switchboard & Wiring Repair', tag: 'Express', rating: '4.8', reviews: '1.2k', price: 299, time: '30 mins', icon: '⚡', bg: 'linear-gradient(135deg, #F59E0B, #EA580C)' },
];

const Home = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [search, setSearch] = useState('');

  const getDashboardPath = () => {
    if (!user?.role) return '/login';
    if (user.role === 'SUPER_ADMIN') return '/admin';
    if (user.role === 'HOST') return '/host';
    return '/customer';
  };

  const handleBookClick = () => {
    if (user) {
      navigate(getDashboardPath());
    } else {
      navigate('/login');
    }
  };

  const filteredCategories = CATEGORIES.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="home-root">
      <style>{`
        .home-root {
          min-height: 100vh;
          background: #F6F8FC;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          color: #0F172A;
          overflow-x: hidden;
        }

        @keyframes gradMove {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(22px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatY {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes floatYReverse {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(8px); }
        }
        @keyframes pulseRing {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.75); }
          70% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }

        /* Navbar */
        .home-nav {
          position: sticky;
          top: 0;
          z-index: 1030;
          background: rgba(255, 255, 255, 0.82);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        }
        .brand-badge {
          width: 42px;
          height: 42px;
          border-radius: 13px;
          background: linear-gradient(135deg, #4F46E5, #9333EA);
          color: #fff;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 8px 20px rgba(99, 102, 241, 0.35);
          transition: transform 0.25s ease;
        }
        .brand-badge:hover { transform: rotate(-6deg) scale(1.06); }

        .nav-link-clean {
          color: #475569;
          font-weight: 600;
          font-size: 14px;
          text-decoration: none;
          transition: color 0.2s;
        }
        .nav-link-clean:hover { color: #4F46E5; }

        /* Buttons */
        .btn-sa-primary {
          background: linear-gradient(135deg, #4F46E5, #7C3AED);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          padding: 10px 22px;
          box-shadow: 0 10px 22px -6px rgba(99, 102, 241, 0.55);
          transition: all 0.25s ease;
        }
        .btn-sa-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 28px -6px rgba(99, 102, 241, 0.7);
          color: #fff;
        }
        .btn-sa-ghost {
          background: #EEF2FF;
          color: #4F46E5;
          border: 1.5px solid transparent;
          border-radius: 12px;
          font-weight: 600;
          padding: 9px 18px;
          transition: all 0.2s ease;
        }
        .btn-sa-ghost:hover {
          background: #E0E7FF;
          color: #3730A3;
        }

        /* Hero */
        .hero-box {
          position: relative;
          border-radius: 32px;
          background: linear-gradient(-45deg, #0B1120, #1E1B4B, #3730A3, #6D28D9);
          background-size: 300% 300%;
          animation: gradMove 12s ease infinite;
          color: #fff;
          overflow: hidden;
          box-shadow: 0 28px 60px -18px rgba(30, 27, 75, 0.5);
        }
        .hero-orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(70px);
          opacity: 0.35;
          pointer-events: none;
        }
        .live-dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #10B981;
          display: inline-block;
          animation: pulseRing 2s infinite;
        }
        .hero-search {
          background: rgba(255, 255, 255, 0.96);
          border-radius: 18px;
          padding: 8px 10px 8px 20px;
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.25);
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .hero-search:focus-within {
          transform: translateY(-2px);
          box-shadow: 0 20px 44px rgba(99, 102, 241, 0.45);
        }
        .hero-search input {
          border: none;
          outline: none;
          background: transparent;
          width: 100%;
          font-size: 15px;
          color: #0F172A;
        }

        .glass-tile {
          background: rgba(255, 255, 255, 0.11);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 22px;
          padding: 20px;
        }
        .float-1 { animation: floatY 5.5s ease-in-out infinite; }
        .float-2 { animation: floatYReverse 6.2s ease-in-out infinite; }

        /* Category Cards */
        .cat-card {
          background: #fff;
          border-radius: 22px;
          border: 1px solid rgba(15, 23, 42, 0.06);
          padding: 22px 18px;
          cursor: pointer;
          transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          animation: fadeUp 0.55s ease both;
        }
        .cat-card:hover {
          transform: translateY(-7px);
          border-color: #818CF8;
          box-shadow: 0 20px 36px -14px rgba(79, 70, 229, 0.25);
        }
        .cat-icon-wrap {
          width: 54px;
          height: 54px;
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 26px;
          margin-bottom: 14px;
          transition: transform 0.3s ease;
        }
        .cat-card:hover .cat-icon-wrap { transform: scale(1.1) rotate(-4deg); }

        /* Featured Service Cards */
        .srv-card {
          background: #fff;
          border-radius: 24px;
          border: 1px solid rgba(15, 23, 42, 0.06);
          overflow: hidden;
          transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
          height: 100%;
        }
        .srv-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 24px 40px -16px rgba(15, 23, 42, 0.14);
        }
        .srv-banner {
          height: 120px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 46px;
          position: relative;
        }

        /* Step Card */
        .step-card {
          background: #fff;
          border-radius: 22px;
          padding: 28px;
          border: 1px solid rgba(15, 23, 42, 0.06);
          transition: transform 0.25s ease;
        }
        .step-card:hover { transform: translateY(-4px); }
        .step-num {
          width: 40px;
          height: 40px;
          border-radius: 12px;
          background: #EEF2FF;
          color: #4F46E5;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
        }
      `}</style>

      {/* NAVBAR */}
      <nav className="home-nav py-3 px-3 px-md-5">
        <div className="container-fluid d-flex align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
            <div className="brand-badge">SA</div>
            <div>
              <div className="fw-bold lh-1" style={{ fontSize: 20, letterSpacing: '-0.4px' }}>serveAdda</div>
              <small className="text-muted" style={{ fontSize: 11 }}>Smart Home Services</small>
            </div>
          </div>

          <div className="d-none d-md-flex align-items-center gap-4">
            <a href="#categories" className="nav-link-clean">Categories</a>
            <a href="#popular" className="nav-link-clean">Most Booked</a>
            <a href="#how-it-works" className="nav-link-clean">How it Works</a>
            <a href="#partner" className="nav-link-clean">Partner with Us</a>
          </div>

          <div className="d-flex align-items-center gap-2">
            {user ? (
              <>
                <button onClick={() => navigate(getDashboardPath())} className="btn-sa-primary btn-sm">
                  Go to Dashboard →
                </button>
                <button onClick={logout} className="btn btn-sm btn-outline-secondary rounded-3 px-3 py-2">
                  Logout
                </button>
              </>
            ) : (
              <>
                <button onClick={() => navigate('/login')} className="btn-sa-ghost d-none d-sm-inline-block">
                  Partner Login
                </button>
                <button onClick={() => navigate('/login')} className="btn-sa-primary">
                  Login
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO SECTION */}
      <div className="container py-4 py-md-5">
        <div className="hero-box p-4 p-md-5">
          <div className="hero-orb" style={{ width: 320, height: 320, background: '#38BDF8', top: -100, right: -60 }} />
          <div className="hero-orb" style={{ width: 260, height: 260, background: '#C084FC', bottom: -90, left: '30%' }} />

          <div className="row align-items-center g-5 position-relative">
            <div className="col-lg-7">
              <div
                className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-4"
                style={{ background: 'rgba(255,255,255,0.12)', fontSize: 13 }}
              >
                <span className="live-dot" />
                <span>Verified experts ready in your city</span>
              </div>

              <h1
                className="fw-bold mb-3"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.3rem)', lineHeight: 1.1, letterSpacing: '-1px' }}
              >
                Home services, <br />
                <span style={{ color: '#C4B5FD' }}>reimagined for speed.</span>
              </h1>

              <p className="text-white-50 mb-4" style={{ maxWidth: 520, fontSize: 16 }}>
                Book AC repair, deep cleaning, salon, and electrical experts in under 30 seconds — transparent pricing, real-time slots, zero hassle.
              </p>

              {/* Search Bar */}
              <div className="hero-search d-flex align-items-center gap-2 mb-4" style={{ maxWidth: 520 }}>
                <span style={{ fontSize: 18 }}>🔍</span>
                <input
                  type="text"
                  placeholder="What service do you need today? (e.g., AC, Cleaning)"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button onClick={handleBookClick} className="btn-sa-primary py-2 px-3 flex-shrink-0">
                  Explore
                </button>
              </div>

              {/* Trust Strip */}
              <div className="d-flex flex-wrap gap-4 pt-2">
                <div>
                  <div className="fw-bold fs-4">4.9 ★</div>
                  <small className="text-white-50">Average Rating</small>
                </div>
                <div className="border-start border-white border-opacity-25 ps-4">
                  <div className="fw-bold fs-4">50k+</div>
                  <small className="text-white-50">Bookings Completed</small>
                </div>
                <div className="border-start border-white border-opacity-25 ps-4">
                  <div className="fw-bold fs-4">100%</div>
                  <small className="text-white-50">Verified Agencies</small>
                </div>
              </div>
            </div>

            {/* Right Floating Visual Cards */}
            <div className="col-lg-5 d-none d-lg-block">
              <div className="d-flex flex-column gap-3">
                <div className="glass-tile float-1">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <span className="badge bg-success bg-opacity-75 rounded-pill px-3 py-1">Instant Slot</span>
                    <span className="small text-white-50">Today • 11:00 AM</span>
                  </div>
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-4 d-flex align-items-center justify-content-center"
                      style={{ width: 54, height: 54, background: 'rgba(255,255,255,0.16)', fontSize: 26 }}
                    >
                      ❄️
                    </div>
                    <div>
                      <div className="fw-bold fs-6">Split AC Foam-Jet Service</div>
                      <small className="text-white-50">45 mins • Verified Technician</small>
                    </div>
                  </div>
                </div>

                <div className="glass-tile float-2 ms-4">
                  <div className="d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-4 d-flex align-items-center justify-content-center"
                        style={{ width: 48, height: 48, background: 'rgba(16,185,129,0.22)', fontSize: 22 }}
                      >
                        🛡️
                      </div>
                      <div>
                        <div className="fw-bold">serveAdda Shield</div>
                        <small className="text-white-50">30-day service warranty included</small>
                      </div>
                    </div>
                    <span className="fw-bold text-info">FREE</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CATEGORIES GRID */}
      <section id="categories" className="container py-5">
        <div className="d-flex flex-wrap justify-content-between align-items-end mb-4">
          <div>
            <span className="badge rounded-pill mb-2" style={{ background: '#EEF2FF', color: '#4F46E5' }}>
              CATEGORIES
            </span>
            <h2 className="fw-bold mb-0">What are you looking for?</h2>
          </div>
          <button onClick={handleBookClick} className="btn btn-link text-decoration-none fw-semibold" style={{ color: '#4F46E5' }}>
            View all packages →
          </button>
        </div>

        <div className="row g-3 g-md-4">
          {filteredCategories.map((cat, idx) => (
            <div className="col-6 col-md-4 col-lg-3" key={cat.name}>
              <div
                onClick={handleBookClick}
                className="cat-card h-100"
                style={{ animationDelay: `${idx * 60}ms` }}
              >
                <div className="cat-icon-wrap" style={{ background: cat.grad }}>
                  <span>{cat.icon}</span>
                </div>
                <h6 className="fw-bold mb-1">{cat.name}</h6>
                <small className="text-muted">{cat.count}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* MOST BOOKED SERVICES */}
      <section id="popular" className="container py-5">
        <div className="mb-4">
          <span className="badge rounded-pill mb-2" style={{ background: '#FDF2F8', color: '#DB2777' }}>
            TRENDING NOW
          </span>
          <h2 className="fw-bold mb-0">Most Booked Services</h2>
        </div>

        <div className="row g-4">
          {FEATURED_SERVICES.map((srv) => (
            <div className="col-sm-6 col-lg-3" key={srv.title}>
              <div className="srv-card d-flex flex-column">
                <div className="srv-banner" style={{ background: srv.bg }}>
                  <span
                    className="badge bg-white text-dark position-absolute top-0 start-0 m-3 rounded-pill"
                    style={{ fontSize: 11 }}
                  >
                    {srv.tag}
                  </span>
                  <span style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.25))' }}>{srv.icon}</span>
                </div>
                <div className="p-3 d-flex flex-column flex-grow-1 justify-content-between">
                  <div>
                    <div className="small fw-semibold mb-1" style={{ color: '#059669' }}>
                      ★ {srv.rating} <span className="text-muted fw-normal">({srv.reviews})</span>
                    </div>
                    <h6 className="fw-bold mb-1">{srv.title}</h6>
                    <small className="text-muted">⏱ {srv.time}</small>
                  </div>
                  <div className="d-flex justify-content-between align-items-center pt-3 mt-3 border-top">
                    <span className="fw-bold fs-5">₹{srv.price}</span>
                    <button onClick={handleBookClick} className="btn-sa-ghost btn-sm py-1 px-3">
                      Book →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="container py-5">
        <div className="text-center mb-5">
          <span className="badge rounded-pill mb-2" style={{ background: '#ECFDF5', color: '#059669' }}>
            SIMPLE 3-STEP FLOW
          </span>
          <h2 className="fw-bold">How serveAdda Works</h2>
        </div>

        <div className="row g-4">
          <div className="col-md-4">
            <div className="step-card h-100">
              <div className="step-num">1</div>
              <h5 className="fw-bold">Pick Your Service</h5>
              <p className="text-muted small mb-0">
                Browse verified agency packages with transparent upfront pricing and zero hidden charges.
              </p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="step-card h-100">
              <div className="step-num">2</div>
              <h5 className="fw-bold">Choose a Time Slot</h5>
              <p className="text-muted small mb-0">
                Select any live date and time slot that matches your schedule in just two clicks.
              </p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="step-card h-100">
              <div className="step-num">3</div>
              <h5 className="fw-bold">Relax at Home</h5>
              <p className="text-muted small mb-0">
                A background-verified expert arrives on time and completes the job with warranty cover.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PARTNER / MULTI-TENANT CTA */}
      <section id="partner" className="container py-5">
        <div
          className="rounded-5 p-4 p-md-5 text-white d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4"
          style={{ background: 'linear-gradient(135deg, #0F172A 0%, #312E81 100%)' }}
        >
          <div>
            <span className="badge bg-white text-dark rounded-pill px-3 py-1 mb-3">
              Multi-Tenant SaaS Platform
            </span>
            <h2 className="fw-bold mb-2">Run a home-service agency?</h2>
            <p className="text-white-50 mb-0" style={{ maxWidth: 560 }}>
              Launch your own branded service portal on serveAdda — manage services, bulk time slots, and customer bookings from one Host Dashboard.
            </p>
          </div>
          <div className="d-flex gap-3 flex-shrink-0">
            <button onClick={() => navigate('/login')} className="btn btn-light fw-bold rounded-3 px-4 py-3">
              Open Host Portal →
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-top py-4 mt-4">
        <div className="container d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-2">
            <div className="brand-badge" style={{ width: 32, height: 32, fontSize: 13 }}>SA</div>
            <span className="fw-bold">serveAdda</span>
            <span className="text-muted small ms-2">© 2026 All rights reserved.</span>
          </div>
          <div className="d-flex gap-3 small">
            <button onClick={() => navigate('/login')} className="btn btn-link btn-sm text-muted text-decoration-none p-0">
              Customer Login
            </button>
            <button onClick={() => navigate('/login')} className="btn btn-link btn-sm text-muted text-decoration-none p-0">
              Partner Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;