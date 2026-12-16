import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('tenants');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [tenants, setTenants] = useState([]);
  const [plans, setPlans] = useState([]);

  // New Tenant form
  const [tenantName, setTenantName] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');

  // New Plan form
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [tRes, pRes] = await Promise.all([
        api.get('tenants/'),
        api.get('plans/'),
      ]);
      setTenants(tRes.data.results || tRes.data);
      setPlans(pRes.data.results || pRes.data);
    } catch (err) {
      console.error('Admin load error:', err);
    }
  };

  const handleCreateTenant = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('tenants/', {
        name: tenantName,
        slug: tenantSlug.toLowerCase().trim(),
        is_active: true,
      });
      setMsg({ type: 'success', text: `Agency "${tenantName}" onboarded!` });
      setTenantName('');
      setTenantSlug('');
      fetchData();
    } catch (err) {
      setMsg({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'Failed to create agency.'),
      });
    }
  };

  const toggleTenantStatus = async (tenant) => {
    setMsg({ type: '', text: '' });
    try {
      await api.patch(`tenants/${tenant.id}/`, { is_active: !tenant.is_active });
      setMsg({ type: 'success', text: `${tenant.name} status updated.` });
      fetchData();
    } catch (err) {
      setMsg({ type: 'error', text: 'Could not update tenant status.' });
    }
  };

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('plans/', {
        name: planName,
        price: Number(planPrice),
      });
      setMsg({ type: 'success', text: `Plan "${planName}" created!` });
      setPlanName('');
      setPlanPrice('');
      fetchData();
    } catch (err) {
      setMsg({
        type: 'error',
        text: JSON.stringify(err.response?.data || 'Failed to create plan.'),
      });
    }
  };

  const activeTenantsCount = tenants.filter((t) => t.is_active !== false).length;

  return (
    <div>
      {/* Navbar */}
      <nav className="navbar navbar-dark bg-dark px-4">
        <div>
          <span className="navbar-brand fw-bold mb-0">serveAdda — Super Admin</span>
          <span className="badge bg-danger ms-2">SUPER ADMIN</span>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="text-light small">{user?.email}</span>
          <button onClick={logout} className="btn btn-outline-light btn-sm">Logout</button>
        </div>
      </nav>

      <div className="container my-4">
        {/* KPI Cards */}
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Total Agencies (Tenants)</small>
              <h4 className="fw-bold mb-0">{tenants.length}</h4>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Active Agencies</small>
              <h4 className="fw-bold text-success mb-0">{activeTenantsCount}</h4>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Subscription Plans</small>
              <h4 className="fw-bold text-primary mb-0">{plans.length}</h4>
            </div>
          </div>
        </div>

        {msg.text && (
          <div className={`alert ${msg.type === 'error' ? 'alert-danger' : 'alert-success'}`}>
            {msg.text}
          </div>
        )}

        {/* Tabs */}
        <ul className="nav nav-tabs mb-4">
          <li className="nav-item">
            <button
              className={`nav-link ${activeTab === 'tenants' ? 'active fw-bold' : ''}`}
              onClick={() => setActiveTab('tenants')}
            >
              Agencies / Tenants ({tenants.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              className={`nav-link ${activeTab === 'plans' ? 'active fw-bold' : ''}`}
              onClick={() => setActiveTab('plans')}
            >
              Subscription Plans ({plans.length})
            </button>
          </li>
        </ul>

        {/* TAB 1: TENANTS */}
        {activeTab === 'tenants' && (
          <div className="row g-4">
            <div className="col-md-4">
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Onboard New Agency</h5>
                <form onSubmit={handleCreateTenant}>
                  <div className="mb-2">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Agency Name (e.g., QuickFix)"
                      value={tenantName}
                      onChange={(e) => setTenantName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Tenant Slug (e.g., quickfix)"
                      value={tenantSlug}
                      onChange={(e) => setTenantSlug(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm w-100">
                    Create Agency
                  </button>
                </form>
              </div>
            </div>

            <div className="col-md-8">
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Registered Agencies</h5>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Slug</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tenants.map((t) => (
                        <tr key={t.id}>
                          <td>#{t.id}</td>
                          <td className="fw-semibold">{t.name}</td>
                          <td><code>{t.slug || t.subdomain || '-'}</code></td>
                          <td>
                            <span className={`badge ${t.is_active ? 'bg-success' : 'bg-danger'}`}>
                              {t.is_active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td>
                            <button
                              onClick={() => toggleTenantStatus(t)}
                              className={`btn btn-sm ${t.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`}
                            >
                              {t.is_active ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SUBSCRIPTION PLANS */}
        {activeTab === 'plans' && (
          <div className="row g-4">
            <div className="col-md-4">
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Add Subscription Plan</h5>
                <form onSubmit={handleCreatePlan}>
                  <div className="mb-2">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Plan Name (e.g., Pro Monthly)"
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <input
                      type="number"
                      className="form-control"
                      placeholder="Price (₹)"
                      value={planPrice}
                      onChange={(e) => setPlanPrice(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-dark btn-sm w-100">
                    Add Plan
                  </button>
                </form>
              </div>
            </div>

            <div className="col-md-8">
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Active Plans</h5>
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>ID</th>
                      <th>Plan Name</th>
                      <th>Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((p) => (
                      <tr key={p.id}>
                        <td>#{p.id}</td>
                        <td className="fw-semibold">{p.name}</td>
                        <td className="fw-bold text-success">₹{p.price}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;