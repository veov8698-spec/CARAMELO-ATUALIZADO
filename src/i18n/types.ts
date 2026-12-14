export type AppLanguage = 'pt' | 'en' | 'es' | 'ja';

export type NonDefaultLanguage = 'en' | 'es' | 'ja';

export interface LanguageOption {
  id: AppLanguage;
  flag: string;
  nativeLabel: string;
  shortLabel: string;
  intlLocale: string;
  htmlLang: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  {
    id: 'pt',
    flag: '🇧🇷',
    nativeLabel: 'Português (BR)',
    shortLabel: 'PT',
    intlLocale: 'pt-BR',
    htmlLang: 'pt-BR',
  },
  {
    id: 'en',
    flag: '🇺🇸',
    nativeLabel: 'English',
    shortLabel: 'EN',
    intlLocale: 'en-US',
    htmlLang: 'en',
  },
  {
    id: 'es',
    flag: '🇪🇸',
    nativeLabel: 'Español',
    shortLabel: 'ES',
    intlLocale: 'es-ES',
    htmlLang: 'es',
  },
  {
    id: 'ja',
    flag: '🇯🇵',
    nativeLabel: '日本語',
    shortLabel: 'JA',
    intlLocale: 'ja-JP',
    htmlLang: 'ja',
  },
];

export const LANGUAGE_STORAGE_KEY = 'caramelo_language_v1';

export function normalizeAppLanguage(value: unknown): AppLanguage {
  if (value === 'pt' || value === 'en' || value === 'es' || value === 'ja') {
    return value;
  }
  return 'pt';
}

export function getLanguageMeta(lang: AppLanguage): LanguageOption {
  return LANGUAGE_OPTIONS.find((opt) => opt.id === lang) ?? LANGUAGE_OPTIONS[0];
}

let currentLanguage: AppLanguage = (() => {
  if (typeof window === 'undefined') return 'pt';
  try {
    return normalizeAppLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return 'pt';
  }
})();

const listeners = new Set<() => void>();

export function applyDocumentLanguage(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.lang = getLanguageMeta(lang).htmlLang;
  } catch {
    // Ignore non-browser environments
  }
}

export function getLanguage(): AppLanguage {
  return currentLanguage;
}

export function setLanguage(next: AppLanguage): AppLanguage {
  const normalized = normalizeAppLanguage(next);
  if (normalized === currentLanguage) {
    applyDocumentLanguage(normalized);
    return normalized;
  }
  currentLanguage = normalized;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota issues cleanly
    }
  }
  applyDocumentLanguage(normalized);
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Keep notifying other subscribers
    }
  });
  return normalized;
}

export function subscribeLanguage(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
