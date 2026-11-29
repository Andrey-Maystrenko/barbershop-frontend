import React, { useState, useEffect, useRef } from 'react';
import { serviceService } from '../../services/serviceService';
import { barberService } from '../../services/barberService';
import { clientService } from '../../services/clientService';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import './Services.css';

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const formatLocalDate = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const formatTimeRange = (startTime, duration) => {
    if (!startTime || !duration) return '';
    const [hours, minutes] = startTime.split(':').map(Number);
    const startMinutes = hours * 60 + minutes;
    const endMinutes = startMinutes + duration;
    const endHours = Math.floor(endMinutes / 60) % 24;
    const endMins = endMinutes % 60;
    return `${startTime}-${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`;
};

const formatDateShort = (isoDate) => {
    const d = new Date(isoDate);
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = MONTH_NAMES[d.getUTCMonth()].slice(0, 3);
    return `${day} ${month}`;
};

const Services = () => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [services, setServices] = useState([]);
    const [barbers, setBarbers] = useState([]);
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Filters
    const [filterBarber, setFilterBarber] = useState('all');
    const [filterClient, setFilterClient] = useState('all');

    const hasFetchedLists = useRef(false);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // ===== Load barbers + clients (once) =====
    useEffect(() => {
        if (hasFetchedLists.current) return;
        hasFetchedLists.current = true;

        const fetchLists = async () => {
            try {
                const [barbersRes, clientsRes] = await Promise.all([
                    barberService.getAll(),
                    clientService.getAll(),
                ]);
                if (barbersRes.success) setBarbers(barbersRes.data);
                if (clientsRes.success) setClients(clientsRes.data);
            } catch (err) {
                console.error('❌ Error loading barbers/clients:', err);
            }
        };

        fetchLists();
    }, []);

    // ===== Load services for visible month =====
    useEffect(() => {
        const fetchServices = async () => {
            try {
                setLoading(true);
                setError('');

                const firstDay = `${year}-${String(month + 1).padStart(2, '0')}-01`;
                const lastDayNum = new Date(year, month + 1, 0).getDate();
                const lastDay = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;

                console.log('🔍 Fetching services:', firstDay, '→', lastDay);
                const res = await serviceService.getByDateRange(firstDay, lastDay);

                if (res.success) {
                    setServices(res.data);
                } else {
                    setError(res.message || 'Failed to load services');
                }
            } catch (err) {
                setError(err.response?.data?.message || 'Error loading services');
            } finally {
                setLoading(false);
            }
        };

        fetchServices();
    }, [year, month]);

    // ===== Filtered list =====
    const filteredServices = services.filter((s) => {
        if (filterBarber !== 'all' && s.barber?._id !== filterBarber) return false;
        if (filterClient !== 'all' && s.client?._id !== filterClient) return false;
        return true;
    });

    // ===== Stats =====
    const totalRevenue = filteredServices.reduce(
        (sum, s) => sum + (s.pricing?.totalPrice || 0),
        0
    );
    const totalMaterials = filteredServices.reduce(
        (sum, s) => sum + (s.costs?.materials || 0),
        0
    );

    // ===== Handlers =====
    const goToPreviousMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const goToNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
    const goToToday = () => setCurrentDate(new Date());

    const openServiceEdit = (serviceId) => {
        const url = `${window.location.origin}/service?serviceId=${serviceId}`;
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // ===== Render =====
    if (loading) {
        return (
            <div className="services-page">
                <h1>📋 Services Management</h1>
                <Loader message="Loading services..." />
            </div>
        );
    }

    return (
        <div className="services-page">
            <div className="services-header">
                <h1>📋 Services Management</h1>
                <button className="close-button" onClick={() => window.close()} title="Close">
                    ✕
                </button>
            </div>

            {error && <div className="notice notice-error">{error}</div>}

            {/* ===== Month navigation ===== */}
            <div className="month-nav">
                <button className="nav-button" onClick={goToPreviousMonth} title="Previous month">
                    ←
                </button>
                <div className="month-title">
                    <h2>{MONTH_NAMES[month]} {year}</h2>
                    <button className="today-button" onClick={goToToday}>Today</button>
                </div>
                <button className="nav-button" onClick={goToNextMonth} title="Next month">
                    →
                </button>
            </div>

            {/* ===== Filters ===== */}
            <div className="filters-row">
                <div className="filter-group">
                    <label>Barber</label>
                    <select value={filterBarber} onChange={(e) => setFilterBarber(e.target.value)}>
                        <option value="all">All Barbers</option>
                        {barbers.map((b) => (
                            <option key={b._id} value={b._id}>
                                {b.firstName} {b.lastName}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="filter-group">
                    <label>Client</label>
                    <select value={filterClient} onChange={(e) => setFilterClient(e.target.value)}>
                        <option value="all">All Clients</option>
                        {clients.map((c) => (
                            <option key={c._id} value={c._id}>
                                {c.firstName} {c.lastName}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* ===== Summary ===== */}
            <div className="summary-bar">
                <span className="summary-item">
                    <strong>{filteredServices.length}</strong> services
                </span>
                <span className="summary-item">
                    Revenue: <strong>${totalRevenue.toFixed(2)}</strong>
                </span>
                <span className="summary-item">
                    Materials: <strong>${totalMaterials.toFixed(2)}</strong>
                </span>
            </div>

            {/* ===== Services list ===== */}
            <Card title={`📋 Services (${filteredServices.length})`}>
                {filteredServices.length === 0 ? (
                    <p className="empty-text">No services found for this month.</p>
                ) : (
                    <div className="list-of-services">
                        {filteredServices.map((service) => (
                            <div
                                key={service._id}
                                className="service-row"
                                onClick={() => openServiceEdit(service._id)}
                            >
                                <div className="service-row-main">
                                    <div className="service-row-date">
                                        {formatDateShort(service.scheduledDate)}
                                    </div>
                                    <div className="service-row-time">
                                        {formatTimeRange(service.scheduledTime, service.duration)}
                                    </div>
                                    <div className="service-row-people">
                                        <span className="barber-name">{service.barber?.name || 'Unknown'}</span>
                                        <span className="arrow">→</span>
                                        <span className="client-name">{service.client?.name || 'Unknown'}</span>
                                    </div>
                                    <div className="service-row-hairstyle">
                                        {service.hairstyle?.name || '—'}
                                    </div>
                                    <div className="service-row-price">
                                        ${(service.pricing?.totalPrice || 0).toFixed(2)}
                                    </div>
                                    <span className={`service-status status-${service.status}`}>
                                        {service.status}
                                    </span>
                                </div>
                                <div className="service-row-number">
                                    {service.serviceNumber}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
};

export default Services;