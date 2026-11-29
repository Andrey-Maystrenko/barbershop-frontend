import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ServiceProvider } from './context/ServiceContext';
import { LanguageProvider } from './i18n/LanguageContext';
import Calendar from './pages/Calendar/Calendar';
import Barber from './pages/Barber/Barber';
import Service from './pages/Service/Service';
import Timetable from './pages/Timetable/Timetable';  // ← ADD
import Materials from './pages/Materials/Materials';   // ← ADD
import Barbers from './pages/Barbers/Barbers';
import Clients from './pages/Clients/Clients';
import Operations from './pages/Operations/Operations';
import Hairstyles from './pages/Hairstyles/Hairstyles';
import Services from './pages/Services/Services';
import './App.css';

function App() {
  return (
    <LanguageProvider>
      <Router>
        <ServiceProvider>
          <div className="app">
            <main className="main-content">
              <Routes>
                <Route path="/" element={<Navigate to="/timetable" />} />   {/* ← CHANGE */}
                <Route path="/timetable" element={<Timetable />} />          {/* ← ADD */}
                {/* <Route path="/" element={<Navigate to="/calendar" />} /> */}
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/barber" element={<Barber />} />
                <Route path="/service" element={<Service />} />
                <Route path="/materials" element={<Materials />} />   {/* ← ADD */}
                <Route path="/barbers" element={<Barbers />} />
                <Route path="/clients" element={<Clients />} />
                <Route path="/operations" element={<Operations />} />
                <Route path="/hairstyles" element={<Hairstyles />} />
                <Route path="/services" element={<Services />} />
              </Routes>
            </main>
          </div>
        </ServiceProvider>
      </Router>
    </LanguageProvider >
  );
}

export default App;