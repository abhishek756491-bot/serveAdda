import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [tenantSlug, setTenantSlug] = useState(
    localStorage.getItem('tenant_slug') || 'cleanpro'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const cleanSlug = tenantSlug.trim().toLowerCase();
      if (cleanSlug) {
        localStorage.setItem('tenant_slug', cleanSlug);
      }

      const res = await login(email.trim(), password, cleanSlug);
      const role = res?.role || res?.user?.role || localStorage.getItem('role');

      if (role === 'SUPER_ADMIN') navigate('/admin');
      else if (role === 'HOST') navigate('/host');
      else if (role === 'CUSTOMER') navigate('/customer');
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.non_field_errors?.[0] ||
        err?.message ||
        'Login failed. Please check your email, password, or tenant slug.';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-root">
      <style>{`
        .login-root {
          min-height: 100vh;
          background: #F4F6FB;
          font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          position: relative;
          overflow: hidden;
        }

        @keyframes gradFlow {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(22px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatCard {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes shakeError {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }

        .login-shell {
          width: 100%;
          max-width: 1000px;
          background: #fff;
          border-radius: 30px;
          overflow: hidden;
          box-shadow: 0 28px 65px -18px rgba(15, 23, 42, 0.18);
          border: 1px solid rgba(15, 23, 42, 0.06);
          animation: fadeSlideUp 0.5s cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* Left Animated Panel */
        .login-left {
          position: relative;
          background: linear-gradient(-45deg, #0B1120, #1E1B4B, #4338CA, #7E22CE);
          background-size: 300% 300%;
          animation: gradFlow 11s ease infinite;
          color: #fff;
          overflow: hidden;
        }
        .login-orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(60px);
          opacity: 0.38;
          pointer-events: none;
        }
        .login-glass-feature {
          background: rgba(255, 255, 255, 0.11);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 18px;
          padding: 16px;
          animation: floatCard 5.5s ease-in-out infinite;
        }
        .login-brand-icon {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.18);
          border: 1px solid rgba(255, 255, 255, 0.28);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 16px;
          color: #fff;
        }

        /* Inputs */
        .sa-input-group {
          position: relative;
          display: flex;
          align-items: center;
          background: #F8FAFC;
          border: 1.5px solid #E2E8F0;
          border-radius: 14px;
          padding: 4px 14px;
          transition: all 0.2s ease;
        }
        .sa-input-group:focus-within {
          background: #fff;
          border-color: #14B8A6;
          box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.12);
        }
        .sa-input-group input {
          border: none;
          outline: none;
          background: transparent;
          width: 100%;
          padding: 10px 8px;
          font-size: 14.5px;
          color: #0F172A;
        }

        .sa-submit-btn {
          background: linear-gradient(135deg, #0F766E, #0D9488);
          color: #fff;
          border: none;
          border-radius: 14px;
          padding: 13px;
          font-weight: 600;
          font-size: 15px;
          width: 100%;
          box-shadow: 0 12px 24px -8px rgba(99, 102, 241, 0.6);
          transition: all 0.25s ease;
        }
        .sa-submit-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 16px 30px -8px rgba(99, 102, 241, 0.75);
        }
        .sa-submit-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .sa-error-box {
          background: #FEF2F2;
          border: 1px solid #FECACA;
          color: #DC2626;
          border-radius: 14px;
          padding: 12px 14px;
          font-size: 13.5px;
          animation: shakeError 0.35s ease;
        }

        .sa-back-btn {
          border: none;
          background: #F1F5F9;
          color: #475569;
          font-weight: 600;
          font-size: 13px;
          padding: 7px 14px;
          border-radius: 999px;
          transition: all 0.2s ease;
        }
        .sa-back-btn:hover {
          background: #E6F6F3;
          color: #0F766E;
        }
      `}</style>

      <div className="login-shell row g-0">
        {/* LEFT BRAND PANEL */}
        <div className="col-lg-5 login-left p-4 p-md-5 d-flex flex-column justify-content-between">
          <div className="login-orb" style={{ width: 220, height: 220, background: '#38BDF8', top: -70, right: -50 }} />
          <div className="login-orb" style={{ width: 200, height: 200, background: '#C084FC', bottom: -70, left: -40 }} />

          <div className="position-relative">
            <div
              className="d-inline-flex align-items-center gap-3 mb-5"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate('/')}
            >
              <div className="login-brand-icon">SA</div>
              <div>
                <div className="fw-bold fs-5 lh-1">serveAdda</div>
                <small className="text-white-50" style={{ fontSize: 11 }}>Multi-Tenant SaaS</small>
              </div>
            </div>

            <h2 className="fw-bold mb-3" style={{ lineHeight: 1.2, letterSpacing: '-0.5px' }}>
              One login for <br />
              <span style={{ color: '#C4B5FD' }}>every portal.</span>
            </h2>
            <p className="text-white-50 small mb-4">
              Sign in once and we automatically route you to your Customer, Host Agency, or Super Admin dashboard.
            </p>
          </div>

          <div className="position-relative d-flex flex-column gap-3 mt-4">
            <div className="login-glass-feature">
              <div className="d-flex align-items-center gap-3">
                <span style={{ fontSize: 22 }}>⚡</span>
                <div>
                  <div className="fw-semibold small">Smart Role Access</div>
                  <div className="text-white-50" style={{ fontSize: 12 }}>
                    Customer • Host • Super Admin
                  </div>
                </div>
              </div>
            </div>

            <div className="login-glass-feature" style={{ animationDelay: '1.2s' }}>
              <div className="d-flex align-items-center gap-3">
                <span style={{ fontSize: 22 }}>🔐</span>
                <div>
                  <div className="fw-semibold small">JWT & Tenant Isolation</div>
                  <div className="text-white-50" style={{ fontSize: 12 }}>
                    Secure agency-scoped API sessions
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="col-lg-7 p-4 p-md-5 d-flex flex-column justify-content-center">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <button type="button" onClick={() => navigate('/')} className="sa-back-btn">
              ← Back to Home
            </button>
            <span
              className="badge rounded-pill px-3 py-2"
              style={{ background: '#E6F6F3', color: '#0F766E', fontSize: 11 }}
            >
              SECURE SIGN IN
            </span>
          </div>

          <h3 className="fw-bold mb-1" style={{ color: '#0F172A' }}>Welcome back</h3>
          <p className="text-muted small mb-4">
            Enter your agency slug and credentials to continue.
          </p>

          {error && <div className="sa-error-box mb-3">{error}</div>}

          <form onSubmit={handleSubmit}>
            {/* Tenant Slug */}
            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary mb-1">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label small fw-semibold text-secondary mb-0">Password</label>
                  <button
                    type="button"
                    onClick={() => navigate('/forgot-password')}
                    className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                    style={{ fontSize: 12, color: '#0F766E' }}
                  >
                    Forgot Password?
                  </button>
                </div>
                Agency / Tenant Slug
              </label>
              <div className="sa-input-group">
                <span>🏢</span>
                <input
                  type="text"
                  placeholder="e.g., cleanpro"
                  value={tenantSlug}
                  onChange={(e) => setTenantSlug(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary mb-1">
                Email Address
              </label>
              <div className="sa-input-group">
                <span>✉️</span>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="mb-4">
              <label className="form-label small fw-semibold text-secondary mb-1">
                Password
              </label>
              <div className="sa-input-group">
                <span>🔒</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="btn btn-sm border-0 text-muted p-0 px-1"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="sa-submit-btn">
              {loading ? (
                <span>
                  <span className="spinner-border spinner-border-sm me-2" />
                  Signing in...
                </span>
              ) : (
                'Sign In to Portal →'
              )}
            </button>
          </form>
            
            <div className="d-flex justify-content-between align-items-center mt-3 small">
             <button type="button" onClick={() => navigate('/register')} className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold">
               New Customer? Sign Up
             </button>
             <button type="button" onClick={() => navigate('/register?tab=host')} className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold">
               Register as Host Agency →
             </button>
            </div>

          <div className="mt-4 pt-3 border-top text-center">
            <small className="text-muted">
              Role automatically detected on login —{' '}
              <span className="fw-semibold text-dark">Customer</span>,{' '}
              <span className="fw-semibold text-dark">Host</span>, or{' '}
              <span className="fw-semibold text-dark">Super Admin</span>.
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;