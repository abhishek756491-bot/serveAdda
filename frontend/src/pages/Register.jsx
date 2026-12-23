import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';

const slugifyText = (val = '') =>
  val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const Register = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState(searchParams.get('tab') === 'host' ? 'host' : 'customer');

  // Common & Customer fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [customerSlug, setCustomerSlug] = useState('');
  const [agencies, setAgencies] = useState([]);
  const [agenciesLoading, setAgenciesLoading] = useState(true);

  // Host / Agency fields
  const [agencyName, setAgencyName] = useState('');
  const [hostSlug, setHostSlug] = useState('');
  const [city, setCity] = useState('Muzaffarpur, Bihar');
  const [plan, setPlan] = useState('FREE');

  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (searchParams.get('tab') === 'host') setMode('host');
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    api.get('agencies/')
      .then(({ data }) => {
        if (!active) return;
        const availableAgencies = Array.isArray(data) ? data : data?.results || [];
        setAgencies(availableAgencies);
        setCustomerSlug((currentSlug) =>
          availableAgencies.some((agency) => agency.tenant_slug === currentSlug)
            ? currentSlug
            : availableAgencies[0]?.tenant_slug || ''
        );
      })
      .catch(() => {
        if (active) setAgencies([]);
      })
      .finally(() => {
        if (active) setAgenciesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const handleAgencyChange = (val) => {
    setAgencyName(val);
    setHostSlug(slugifyText(val));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (mode === 'customer') {
        const res = await api.post('register/customer/', {
          full_name: fullName,
          phone,
          email,
          password,
          tenant_slug: customerSlug,
        });
        localStorage.setItem('tenant_slug', customerSlug);
        setSuccessMsg(res.data?.message || 'Customer account created successfully! Redirecting to sign in...');
      } else {
        const res = await api.post('register/host/', {
          agency_name: agencyName,
          tenant_slug: hostSlug,
          city,
          owner_name: fullName || agencyName,
          phone,
          email,
          password,
          plan,
        });
        localStorage.setItem('tenant_slug', res.data?.tenant_slug || hostSlug);
        setSuccessMsg(res.data?.message || 'Host Agency registered successfully! Redirecting to sign in...');
      }

      setTimeout(() => {
        navigate('/login');
      }, 1500);
    } catch (err) {
      const data = err.response?.data;
      const msg =
        data?.detail ||
        (typeof data === 'object' ? JSON.stringify(data) : '') ||
        'Registration failed. Please check your details and try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="reg-root">
      <style>{`
        .reg-root {
          min-height: 100vh;
          background: #F4F6FB;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        @keyframes gradFlow {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .reg-shell {
          width: 100%;
          max-width: 1060px;
          background: #fff;
          border-radius: 30px;
          overflow: hidden;
          box-shadow: 0 28px 65px -18px rgba(15, 23, 42, 0.18);
          border: 1px solid rgba(15, 23, 42, 0.06);
          animation: fadeSlideUp 0.45s ease;
        }
        .reg-left {
          background: linear-gradient(-45deg, #0B1120, #1E1B4B, #4338CA, #7E22CE);
          background-size: 300% 300%;
          animation: gradFlow 11s ease infinite;
          color: #fff;
          position: relative;
        }
        .reg-tab-bar {
          background: #F1F5F9;
          padding: 5px;
          border-radius: 14px;
          display: flex;
          gap: 6px;
        }
        .reg-tab-btn {
          flex: 1;
          border: none;
          background: transparent;
          padding: 10px 14px;
          border-radius: 10px;
          font-weight: 700;
          font-size: 13.5px;
          color: #475569;
          transition: all 0.2s ease;
        }
        .reg-tab-btn.active {
          background: #fff;
          color: #0F766E;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
        }
        .reg-input {
          background: #F8FAFC;
          border: 1.5px solid #E2E8F0;
          border-radius: 12px;
          padding: 10px 14px;
          font-size: 14px;
          width: 100%;
          outline: none;
          transition: all 0.2s ease;
        }
        .reg-input:focus {
          background: #fff;
          border-color: #14B8A6;
          box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.12);
        }
        .reg-submit {
          background: linear-gradient(135deg, #0F766E, #0D9488);
          color: #fff;
          border: none;
          border-radius: 14px;
          padding: 13px;
          font-weight: 700;
          width: 100%;
          box-shadow: 0 12px 24px -8px rgba(99, 102, 241, 0.6);
          transition: all 0.22s ease;
        }
        .reg-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 16px 30px -8px rgba(99, 102, 241, 0.75);
        }
        .reg-submit:disabled { opacity: 0.65; }
      `}</style>

      <div className="reg-shell row g-0">
        {/* LEFT PANEL */}
        <div className="col-lg-5 reg-left p-4 p-md-5 d-flex flex-column justify-content-between">
          <div>
            <div
              className="d-inline-flex align-items-center gap-2 mb-5"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate('/')}
            >
              <div
                className="rounded-3 d-flex align-items-center justify-content-center fw-bold"
                style={{ width: 42, height: 42, background: 'rgba(255,255,255,0.18)' }}
              >
                SA
              </div>
              <span className="fw-bold fs-5">serveAdda</span>
            </div>

            <h2 className="fw-bold mb-3" style={{ lineHeight: 1.2 }}>
              {mode === 'customer' ? (
                <>
                  Book verified experts <br />
                  <span style={{ color: '#C4B5FD' }}>in 30 seconds.</span>
                </>
              ) : (
                <>
                  Launch your agency <br />
                  <span style={{ color: '#C4B5FD' }}>on serveAdda SaaS.</span>
                </>
              )}
            </h2>
            <p className="text-white-50 small">
              {mode === 'customer'
                ? 'Enjoy zero-advance bookings, real-time slot locking, and secure Razorpay payments only after your job is completed.'
                : 'Create your own isolated multi-tenant workspace to publish services, manage live time slots, and track GST settlements.'}
            </p>
          </div>

          <div
            className="mt-4 p-3 rounded-4"
            style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.18)' }}
          >
            <div className="fw-semibold small mb-1">
              {mode === 'customer' ? '👤 Customer Journey' : '🏢 Host Agency Journey'}
            </div>
            <div className="text-white-50" style={{ fontSize: 12 }}>
              {mode === 'customer'
                ? 'Sign Up → Sign In → Pick Service & Slot → Pay After Work via Razorpay'
                : 'Register Agency → Get Tenant Slug → Access Host Console → Publish Services & Slots'}
            </div>
          </div>
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="col-lg-7 p-4 p-md-5">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn btn-sm bg-light rounded-pill px-3 fw-semibold text-secondary"
            >
              ← Home
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="btn btn-link btn-sm text-decoration-none fw-bold"
              style={{ color: '#0F766E' }}
            >
              Already have an account? Sign In →
            </button>
          </div>

          {/* MODE SWITCHER TABS */}
          <div className="reg-tab-bar mb-4">
            <button
              type="button"
              onClick={() => {
                setMode('customer');
                setError('');
              }}
              className={`reg-tab-btn ${mode === 'customer' ? 'active' : ''}`}
            >
              👤 Customer Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('host');
                setError('');
              }}
              className={`reg-tab-btn ${mode === 'host' ? 'active' : ''}`}
            >
              🏢 Register as Host (Agency)
            </button>
          </div>

          {error && <div className="alert alert-danger rounded-3 small py-2">{error}</div>}
          {successMsg && <div className="alert alert-success rounded-3 small py-2">{successMsg}</div>}

          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              {mode === 'host' && (
                <>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">Agency / Business Name *</label>
                    <input
                      type="text"
                      className="reg-input"
                      placeholder="e.g., CoolCare AC Masters"
                      value={agencyName}
                      onChange={(e) => handleAgencyChange(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">Unique Tenant Slug *</label>
                    <input
                      type="text"
                      className="reg-input"
                      placeholder="e.g., coolcare"
                      value={hostSlug}
                      onChange={(e) => setHostSlug(slugifyText(e.target.value))}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">Operating City *</label>
                    <select className="reg-input" value={city} onChange={(e) => setCity(e.target.value)}>
                      <option value="Muzaffarpur, Bihar">Muzaffarpur, Bihar</option>
                      <option value="Patna, Bihar">Patna, Bihar</option>
                      <option value="Bhopal, MP">Bhopal, MP</option>
                      <option value="Indore, MP">Indore, MP</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">SaaS Subscription Tier</label>
                    <select className="reg-input" value={plan} onChange={(e) => setPlan(e.target.value)}>
                      <option value="FREE">Free Trial (₹0 / 14 Days)</option>
                      <option value="STARTER">Starter Agency (₹499 / mo)</option>
                      <option value="PRO">Pro Enterprise (₹999 / mo)</option>
                    </select>
                  </div>
                </>
              )}

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  {mode === 'host' ? 'Owner Full Name *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  className="reg-input"
                  placeholder="e.g., Rahul Verma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">Mobile Number</label>
                <input
                  type="tel"
                  className="reg-input"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              {mode === 'customer' && (
                <div className="col-12">
                  <label className="form-label small fw-semibold text-secondary mb-1">Choose a service agency</label>
                  <select
                    className="reg-input"
                    value={customerSlug}
                    onChange={(e) => setCustomerSlug(e.target.value)}
                    required
                    disabled={agenciesLoading || agencies.length === 0}
                  >
                    <option value="">
                      {agenciesLoading ? 'Loading agencies…' : 'No agencies with available services yet'}
                    </option>
                    {agencies.map((agency) => (
                      <option key={agency.tenant_slug} value={agency.tenant_slug}>
                        {agency.agency_name} — {agency.city}
                      </option>
                    ))}
                  </select>
                  {!agenciesLoading && agencies.length === 0 && (
                    <div className="form-text text-danger">
                      Customer sign-up will be available when an active agency publishes services.
                    </div>
                  )}
                </div>
              )}

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">Email Address *</label>
                <input
                  type="email"
                  className="reg-input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">Create Password *</label>
                <div className="position-relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="reg-input pe-5"
                    placeholder="Min 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="btn btn-sm border-0 position-absolute top-50 end-0 translate-middle-y me-1"
                  >
                    {showPass ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || (mode === 'customer' && (agenciesLoading || !customerSlug))}
              className="reg-submit mt-4"
            >
              {loading
                ? 'Creating Account...'
                : mode === 'customer'
                ? 'Create Customer Account →'
                : 'Register Host Agency →'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;
