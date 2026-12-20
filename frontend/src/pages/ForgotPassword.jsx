import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: Email | 2: OTP + New Password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOTP = async (e) => {
    e?.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await api.post('auth/forgot-password/', { email: email.trim().toLowerCase() });
      setMessage(res.data?.message || 'OTP sent! Check your email inbox (or Django terminal in dev mode).');
      setStep(2);
      setCooldown(60);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('auth/reset-password/', {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        new_password: newPassword,
      });
      setMessage(res.data?.message || 'Password reset successful!');
      setTimeout(() => navigate('/login'), 1600);
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="d-flex align-items-center justify-content-center p-3"
      style={{ minHeight: '100vh', background: '#F4F6FB', fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}
    >
      <div
        className="bg-white rounded-4 shadow-lg border p-4 p-md-5 w-100"
        style={{ maxWidth: 460 }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="btn btn-sm bg-light rounded-pill px-3 fw-semibold text-secondary"
          >
            ← Back to Sign In
          </button>
          <span className="badge rounded-pill px-3 py-2" style={{ background: '#E6F6F3', color: '#0F766E', fontSize: 11 }}>
            STEP {step} OF 2
          </span>
        </div>

        <h3 className="fw-bold mb-1">Reset your password</h3>
        <p className="text-muted small mb-4">
          {step === 1
            ? 'Enter your registered email to receive a 6-digit verification OTP.'
            : `Enter the 6-digit OTP sent to ${email} and choose a new password.`}
        </p>

        {error && <div className="alert alert-danger rounded-3 small py-2">{error}</div>}
        {message && <div className="alert alert-success rounded-3 small py-2">{message}</div>}

        {step === 1 ? (
          <form onSubmit={handleSendOTP}>
            <div className="mb-4">
              <label className="form-label small fw-semibold text-secondary">Registered Email Address</label>
              <input
                type="email"
                className="form-control rounded-3 py-2"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn w-100 py-2 fw-bold text-white rounded-3"
              style={{ background: 'linear-gradient(135deg, #0F766E, #0D9488)' }}
            >
              {loading ? 'Sending OTP...' : 'Send 6-Digit OTP →'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword}>
            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary">6-Digit OTP</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="form-control rounded-3 py-2 text-center fw-bold fs-5"
                style={{ letterSpacing: 6 }}
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary">New Password</label>
              <div className="position-relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  className="form-control rounded-3 py-2 pe-5"
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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

            <div className="mb-4">
              <label className="form-label small fw-semibold text-secondary">Confirm New Password</label>
              <input
                type="password"
                className="form-control rounded-3 py-2"
                minLength={6}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn w-100 py-2 fw-bold text-white rounded-3 mb-3"
              style={{ background: 'linear-gradient(135deg, #0F766E, #0D9488)' }}
            >
              {loading ? 'Updating Password...' : 'Verify OTP & Reset Password →'}
            </button>

            <div className="text-center">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleSendOTP}
                className="btn btn-link btn-sm text-decoration-none fw-semibold"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword;