"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { detectLocaleClient, translations, type Locale, type Translations } from './i18n';

const LocaleContext = createContext<Locale>('en');

function subscribe() {
  return () => {};
}

function getServerSnapshot(): Locale {
  return 'en';
}

/**
 * Detects the user's locale on the client so server components never need
 * headers() (which would force every route to render dynamically).
 * The server-rendered HTML and the hydration render always use 'en', then the
 * detected locale is applied immediately after hydration.
 */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(subscribe, detectLocaleClient, getServerSnapshot);

  useEffect(() => {
    document.documentElement.lang = locale === 'it' ? 'it' : 'en';
  }, [locale]);

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useTranslations(): Translations {
  return translations[useLocale()];
}
