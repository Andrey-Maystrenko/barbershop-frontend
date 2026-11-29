import React, { useState, useEffect } from 'react';
import { serviceService } from '../../services/serviceService';
import { useLanguage } from '../../i18n/LanguageContext';
import { monthKey, weekdayKey } from '../../i18n/translations';
import './Timetable.css';

const Timetable = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [services, setServices] = useState([]);
  const { t, lang, toggleLanguage } = useLanguage();

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // ===== Fetch services for the visible month =====
  useEffect(() => {
    const fetchServices = async () => {
      try {
        const firstDay = `${year}-${String(month + 1).padStart(2, '0')}-01`;
        const lastDayNum = new Date(year, month + 1, 0).getDate();
        const lastDay = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;

        console.log('🔍 Fetching services:', firstDay, '→', lastDay);

        const response = await serviceService.getByDateRange(firstDay, lastDay);

        console.log('✅ Services response:', response);

        if (response.success) {
          setServices(response.data);
          console.log(`📦 Loaded ${response.data.length} services for ${month + 1}/${year}`);
        }
      } catch (err) {
        console.error('❌ Error fetching services:', err);
      }
    };

    fetchServices();
  }, [year, month]);

  // ===== Navigate months =====
  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // ===== Build days array for the grid =====
  const getDaysInMonth = () => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];

    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day);
    }

    return days;
  };

  const days = getDaysInMonth();

  // ===== Week day headers — translated =====
  const weekDays = [0, 1, 2, 3, 4, 5, 6].map((i) => t(weekdayKey(i)));

  // ===== Check if a day is today =====
  const isToday = (day) => {
    if (!day) return false;
    const today = new Date();
    return (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    );
  };

  // ===== Get services for a specific day =====
  const getServicesForDay = (day) => {
    if (!day) return [];

    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return services.filter((service) => {
      const sDate = new Date(service.scheduledDate);
      const sDateStr = `${sDate.getUTCFullYear()}-${String(sDate.getUTCMonth() + 1).padStart(2, '0')}-${String(sDate.getUTCDate()).padStart(2, '0')}`;
      return sDateStr === dateStr;
    });
  };

  // ===== Format time range =====
  const formatTimeRange = (startTime, duration) => {
    if (!startTime || !duration) return '';

    const [hours, minutes] = startTime.split(':').map(Number);
    const startMinutes = hours * 60 + minutes;
    const endMinutes = startMinutes + duration;

    const endHours = Math.floor(endMinutes / 60) % 24;
    const endMins = endMinutes % 60;

    return `${startTime}-${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`;
  };

  // ===== Shorten barber name if too long =====
  const shortenName = (name, maxLength = 15) => {
    if (!name) return '';
    return name.length > maxLength ? name.substring(0, maxLength) + '...' : name;
  };

  // ===== Handle "+" button click =====
  const handleAddService = (day) => {
    if (!day) return;

    const formattedDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const url = `${window.location.origin}/calendar?date=${formattedDate}`;

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ===== Open management pages =====
  const openPage = (path) => {
    const url = `${window.location.origin}${path}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ===== Handle delete button click =====
  const handleDeleteService = async (serviceId, e) => {
    e.stopPropagation();

    if (!window.confirm(t('deleteServiceConfirm'))) {
      return;
    }

    try {
      console.log('🗑️ Deleting service:', serviceId);
      await serviceService.delete(serviceId);
      console.log('✅ Deleted');

      setServices((prev) => prev.filter((s) => s._id !== serviceId));
    } catch (err) {
      console.error('❌ Error deleting service:', err);
      alert(t('deleteServiceFailed'));
    }
  };

  // ===== Handle click on a record =====
  const handleOpenService = (serviceId, e) => {
    e.stopPropagation();

    const url = `${window.location.origin}/service?serviceId=${serviceId}`;

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="timetable-page">
      {/* ===== TOP BAR ===== */}
      <div className="timetable-topbar">
        <div className="topbar-buttons">
          <button
            className="topbar-button materials-button"
            onClick={() => openPage('/materials')}
            title={t('materials')}
          >
            📦 {t('materials')}
          </button>
          <button
            className="topbar-button barbers-button"
            onClick={() => openPage('/barbers')}
            title={t('barbers')}
          >
            💈 {t('barbers')}
          </button>
          <button
            className="topbar-button clients-button"
            onClick={() => openPage('/clients')}
            title={t('clients')}
          >
            👥 {t('clients')}
          </button>
          <button
            className="topbar-button operations-button"
            onClick={() => openPage('/operations')}
            title={t('operations')}
          >
            ➕ {t('operations')}
          </button>
          <button
            className="topbar-button hairstyles-button"
            onClick={() => openPage('/hairstyles')}
            title={t('hairstyles')}
          >
            💇 {t('hairstyles')}
          </button>
          <button
            className="topbar-button services-button"
            onClick={() => openPage('/services')}
            title={t('services')}
          >
            📋 {t('services')}
          </button>

          {/* ===== Language toggle ===== */}
          <button
            className="lang-toggle"
            onClick={toggleLanguage}
            title={t('switchLanguage')}
          >
            {lang === 'en' ? 'RU' : 'EN'}
          </button>
        </div>
      </div>

      {/* ===== HEADER ===== */}
      <div className="timetable-header">
        <button className="nav-button" onClick={goToPreviousMonth} title={t('previousMonth')}>
          ←
        </button>

        <div className="month-title">
          <h1>{t(monthKey(month))} {year}</h1>
          <button className="today-button" onClick={goToToday}>
            {t('today')}
          </button>
        </div>

        <button className="nav-button" onClick={goToNextMonth} title={t('nextMonth')}>
          →
        </button>
      </div>

      {/* ===== WEEK DAY HEADERS ===== */}
      <div className="weekdays">
        {weekDays.map((day, idx) => (
          <div key={idx} className="weekday">
            {day}
          </div>
        ))}
      </div>

      {/* ===== CALENDAR GRID ===== */}
      <div className="calendar-grid">
        {days.map((day, index) => {
          const dayServices = getServicesForDay(day);

          return (
            <div
              key={index}
              className={`day-cell ${!day ? 'empty' : ''} ${isToday(day) ? 'today' : ''}`}
            >
              {day && (
                <>
                  <div className="day-header">
                    <span className="day-number">{day}</span>
                    <button
                      className="add-button"
                      onClick={() => handleAddService(day)}
                      title={t('addService')}
                    >
                      +
                    </button>
                  </div>
                  <div className="day-services">
                    {dayServices.map((service) => (
                      <div
                        key={service._id}
                        className="service-record"
                        onClick={(e) => handleOpenService(service._id, e)}
                        style={{ cursor: 'pointer' }}
                      >
                        <span className="service-time">
                          {formatTimeRange(service.scheduledTime, service.duration)}
                        </span>
                        <span className="service-barber">
                          {shortenName(service.barber?.name || t('unknown'))}
                        </span>
                        <button
                          className="delete-record-button"
                          onClick={(e) => handleDeleteService(service._id, e)}
                          title={t('deleteService')}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Timetable;