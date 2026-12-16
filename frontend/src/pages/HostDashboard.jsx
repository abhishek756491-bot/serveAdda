import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const HostDashboard = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings' | 'catalog' | 'slots'
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Data states
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Category form states
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Service form states
  const [srvName, setSrvName] = useState('');
  const [srvCategory, setSrvCategory] = useState('');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvDuration, setSrvDuration] = useState('60');
  const [srvDesc, setSrvDesc] = useState('');

  // Bulk Slot Generator states
  const [slotService, setSlotService] = useState('');
  const [slotDate, setSlotDate] = useState('');
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('17:00');
  const [slotDuration, setSlotDuration] = useState('60');

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    try {
      const [catRes, srvRes, slotRes, bookRes] = await Promise.all([
        api.get('categories/'),
        api.get('services/'),
        api.get('slots/'),
        api.get('bookings/'),
      ]);
      setCategories(catRes.data.results || catRes.data);
      setServices(srvRes.data.results || srvRes.data);
      setSlots(slotRes.data.results || slotRes.data);
      setBookings(bookRes.data.results || bookRes.data);
    } catch (err) {
      console.error('Error loading host dashboard data:', err);
    }
  };

  // 1. Booking State Machine Transition
  const handleStatusUpdate = async (bookingId, newStatus) => {
    setMsg({ type: '', text: '' });
    try {
      await api.patch(`bookings/${bookingId}/status/`, { status: newStatus });
      setMsg({ type: 'success', text: `Booking #${bookingId} updated to ${newStatus}.` });
      fetchAllData();
    } catch (err) {
      setMsg({
        type: 'error',
        text: err.response?.data?.error || err.response?.data?.detail || 'Invalid state transition.',
      });
    }
  };

  // 2. Create Category
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('categories/', { name: catName, description: catDesc });
      setMsg({ type: 'success', text: `Category "${catName}" created!` });
      setCatName('');
      setCatDesc('');
      fetchAllData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Failed to create category.' });
    }
  };

  // 3. Create Service
  const handleCreateService = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('services/', {
        name: srvName,
        category: Number(srvCategory),
        price: Number(srvPrice),
        duration_minutes: Number(srvDuration),
        description: srvDesc,
        is_active: true,
      });
      setMsg({ type: 'success', text: `Service "${srvName}" added!` });
      setSrvName('');
      setSrvPrice('');
      setSrvDesc('');
      fetchAllData();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Failed to create service.' });
    }
  };

  const handleDeleteService = async (id) => {
    if (!window.confirm('Delete this service?')) return;
    try {
      await api.delete(`services/${id}/`);
      setMsg({ type: 'success', text: 'Service deleted.' });
      fetchAllData();
    } catch (err) {
      setMsg({ type: 'error', text: 'Could not delete service.' });
    }
  };

  // 4. Bulk Slot Generator
  const handleGenerateSlots = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('slots/generate/', {
        service: Number(slotService),
        date: slotDate,
        start_time: slotStart,
        end_time: slotEnd,
        slot_duration: Number(slotDuration),
      });
      setMsg({
        type: 'success',
        text: res.data?.message || 'Time slots generated successfully!',
      });
      fetchAllData();
    } catch (err) {
      setMsg({
        type: 'error',
        text: err.response?.data?.error || err.response?.data?.detail || 'Slot generation failed.',
      });
    }
  };

  // Summary metrics
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;
  const totalRevenue = bookings
    .filter((b) => ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].includes(b.status))
    .reduce((sum, b) => sum + Number(b.total_amount || 0), 0);

  return (
    <div>
      {/* Navbar */}
      <nav className="navbar navbar-dark bg-dark px-4">
        <div>
          <span className="navbar-brand fw-bold mb-0">serveAdda — Host Portal</span>
          <span className="badge bg-warning text-dark ms-2">{user?.tenantId}</span>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="text-light small">{user?.email}</span>
          <button onClick={logout} className="btn btn-outline-light btn-sm">Logout</button>
        </div>
      </nav>

      <div className="container my-4">
        {/* KPI Summary Cards */}
        <div className="row g-3 mb-4">
          <div className="col-md-3">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Total Services</small>
              <h4 className="fw-bold mb-0">{services.length}</h4>
            </div>
          </div>
          <div className="col-md-3">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Total Bookings</small>
              <h4 className="fw-bold mb-0">{bookings.length}</h4>
            </div>
          </div>
          <div className="col-md-3">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Completed Jobs</small>
              <h4 className="fw-bold text-success mb-0">{completedCount}</h4>
            </div>
          </div>
          <div className="col-md-3">
            <div className="card shadow-sm border-0 p-3">
              <small className="text-muted">Confirmed Revenue</small>
              <h4 className="fw-bold text-primary mb-0">₹{totalRevenue}</h4>
            </div>
          </div>
        </div>

        {msg.text && (
          <div className={`alert ${msg.type === 'error' ? 'alert-danger' : 'alert-success'}`}>
            {msg.text}
          </div>
        )}

        {/* Navigation Tabs */}
        <ul className="nav nav-tabs mb-4">
          <li className="nav-item">
            <button
              className={`nav-link ${activeTab === 'bookings' ? 'active fw-bold' : ''}`}
              onClick={() => setActiveTab('bookings')}
            >
              Bookings & State Machine ({bookings.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              className={`nav-link ${activeTab === 'catalog' ? 'active fw-bold' : ''}`}
              onClick={() => setActiveTab('catalog')}
            >
              Categories & Services
            </button>
          </li>
          <li className="nav-item">
            <button
              className={`nav-link ${activeTab === 'slots' ? 'active fw-bold' : ''}`}
              onClick={() => setActiveTab('slots')}
            >
              Bulk Slot Generator ({slots.length})
            </button>
          </li>
        </ul>

        {/* TAB 1: BOOKINGS & STATE MACHINE */}
        {activeTab === 'bookings' && (
          <div className="table-responsive bg-white rounded shadow-sm">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Service</th>
                  <th>Customer</th>
                  <th>Address</th>
                  <th>Amount</th>
                  <th>Current Status</th>
                  <th>Next State Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4 text-muted">No bookings found for this agency.</td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id}>
                      <td>#{b.id}</td>
                      <td>{b.service?.name || `Service #${b.service}`}</td>
                      <td>{b.customer?.email || `User #${b.customer}`}</td>
                      <td>{b.address}</td>
                      <td className="fw-semibold">₹{b.total_amount}</td>
                      <td>
                        <span className="badge bg-secondary">{b.status}</span>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          {b.status === 'PENDING' && (
                            <>
                              <button
                                onClick={() => handleStatusUpdate(b.id, 'CONFIRMED')}
                                className="btn btn-primary btn-sm"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => handleStatusUpdate(b.id, 'CANCELLED')}
                                className="btn btn-outline-danger btn-sm"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {b.status === 'CONFIRMED' && (
                            <>
                              <button
                                onClick={() => handleStatusUpdate(b.id, 'IN_PROGRESS')}
                                className="btn btn-warning btn-sm"
                              >
                                Start Work
                              </button>
                              <button
                                onClick={() => handleStatusUpdate(b.id, 'CANCELLED')}
                                className="btn btn-outline-danger btn-sm"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {b.status === 'IN_PROGRESS' && (
                            <button
                              onClick={() => handleStatusUpdate(b.id, 'COMPLETED')}
                              className="btn btn-success btn-sm"
                            >
                              Mark Completed
                            </button>
                          )}
                          {(b.status === 'COMPLETED' || b.status === 'CANCELLED') && (
                            <span className="text-muted small">Closed</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: CATEGORIES & SERVICES CRUD */}
        {activeTab === 'catalog' && (
          <div className="row g-4">
            {/* Add Category */}
            <div className="col-md-5">
              <div className="card shadow-sm p-3 mb-4">
                <h5 className="fw-bold mb-3">Add Category</h5>
                <form onSubmit={handleCreateCategory}>
                  <div className="mb-2">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Category Name (e.g., Home Cleaning)"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Short description"
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-dark btn-sm w-100">Create Category</button>
                </form>
              </div>

              {/* Add Service */}
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Add New Service</h5>
                <form onSubmit={handleCreateService}>
                  <div className="mb-2">
                    <select
                      className="form-select"
                      value={srvCategory}
                      onChange={(e) => setSrvCategory(e.target.value)}
                      required
                    >
                      <option value="">-- Select Category --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-2">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Service Name (e.g., Deep Kitchen Cleaning)"
                      value={srvName}
                      onChange={(e) => setSrvName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Price (₹)"
                        value={srvPrice}
                        onChange={(e) => setSrvPrice(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <input
                        type="number"
                        className="form-control"
                        placeholder="Duration (mins)"
                        value={srvDuration}
                        onChange={(e) => setSrvDuration(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="mb-3">
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder="Service description"
                      value={srvDesc}
                      onChange={(e) => setSrvDesc(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm w-100">Add Service</button>
                </form>
              </div>
            </div>

            {/* Active Services List */}
            <div className="col-md-7">
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Agency Services ({services.length})</h5>
                <div className="table-responsive">
                  <table className="table table-sm align-middle">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Price</th>
                        <th>Duration</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((s) => (
                        <tr key={s.id}>
                          <td className="fw-semibold">{s.name}</td>
                          <td>₹{s.price}</td>
                          <td>{s.duration_minutes || 60} mins</td>
                          <td>
                            <button
                              onClick={() => handleDeleteService(s.id)}
                              className="btn btn-outline-danger btn-sm"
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
            </div>
          </div>
        )}

        {/* TAB 3: BULK SLOT GENERATOR */}
        {activeTab === 'slots' && (
          <div className="row g-4">
            <div className="col-md-5">
              <div className="card shadow-sm p-4">
                <h5 className="fw-bold mb-3">Generate Time Slots</h5>
                <form onSubmit={handleGenerateSlots}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Select Service</label>
                    <select
                      className="form-select"
                      value={slotService}
                      onChange={(e) => setSlotService(e.target.value)}
                      required
                    >
                      <option value="">-- Choose Service --</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Date</label>
                    <input
                      type="date"
                      className="form-control"
                      value={slotDate}
                      onChange={(e) => setSlotDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label fw-semibold">Start Time</label>
                      <input
                        type="time"
                        className="form-control"
                        value={slotStart}
                        onChange={(e) => setSlotStart(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">End Time</label>
                      <input
                        type="time"
                        className="form-control"
                        value={slotEnd}
                        onChange={(e) => setSlotEnd(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Slot Duration (Minutes)</label>
                    <input
                      type="number"
                      className="form-control"
                      min="15"
                      step="15"
                      value={slotDuration}
                      onChange={(e) => setSlotDuration(e.target.value)}
                      required
                    />
                  </div>

                  <button type="submit" className="btn btn-success w-100 fw-semibold">
                    Generate Slots
                  </button>
                </form>
              </div>
            </div>

            {/* Generated Slots Table */}
            <div className="col-md-7">
              <div className="card shadow-sm p-3">
                <h5 className="fw-bold mb-3">Existing Slots ({slots.length})</h5>
                <div className="table-responsive" style={{ maxHeight: '420px' }}>
                  <table className="table table-sm align-middle">
                    <thead>
                      <tr>
                        <th>Service</th>
                        <th>Date</th>
                        <th>Time Window</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((slot) => (
                        <tr key={slot.id}>
                          <td>Service #{slot.service}</td>
                          <td>{slot.date}</td>
                          <td>{slot.start_time} - {slot.end_time}</td>
                          <td>
                            {slot.is_booked ? (
                              <span className="badge bg-danger">Booked</span>
                            ) : (
                              <span className="badge bg-success">Available</span>
                            )}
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
      </div>
    </div>
  );
};

export default HostDashboard;