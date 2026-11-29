import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations } from './translations';

const LanguageContext = createContext();

// ===== Detect browser language =====
const detectBrowserLanguage = () => {
    const stored = localStorage.getItem('language');
    if (stored === 'en' || stored === 'ru') {
        return stored;
    }

    const browserLang = (navigator.language || navigator.userLanguage || 'en').toLowerCase();
    if (browserLang.startsWith('ru')) {
        return 'ru';
    }
    return 'en';
};

export const LanguageProvider = ({ children }) => {
    const [lang, setLang] = useState(detectBrowserLanguage);

    useEffect(() => {
        localStorage.setItem('language', lang);
    }, [lang]);

    const t = (key) => {
        return translations[lang]?.[key] ?? translations.en[key] ?? key;
    };

    const toggleLanguage = () => {
        setLang((prev) => (prev === 'en' ? 'ru' : 'en'));
    };

    return (
        <LanguageContext.Provider value={{ lang, setLang, t, toggleLanguage }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};