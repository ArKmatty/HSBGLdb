"use client";
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Sun, Moon, X } from 'lucide-react';
import { useState, useCallback, useRef, useEffect, useSyncExternalStore } from 'react';
import { EmptyState } from './EmptyState';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { usePlayerSearch } from '@/lib/usePlayerSearch';
import { useLocale, useTranslations } from '@/lib/locale';
import { addRecent } from '@/lib/recentSearches';
import RecentSearches from './RecentSearches';

// The theme lives on <html data-theme>, set before paint by the script in layout.tsx
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
const readTheme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

export default function SiteNav() {
  const pathname = usePathname();
  const t = useTranslations();
  const locale = useLocale();
  const isHome = pathname === '/' || pathname.startsWith('/region/');

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { suggestions: matches, searching, failed } = usePlayerSearch(query);
  const suggestions = matches.slice(0, 8);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'dark');
  const router = useRouter();
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const trapRef = useFocusTrap(searchOpen);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setQuery('');
  }, []);

  useEffect(() => {
    if (searchOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSearch();
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '');
      if (e.key === '/' && !searchOpen && !typing) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [searchOpen, closeSearch]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  }, [theme]);

  const handleChange = useCallback((value: string) => {
    setQuery(value);
    setActiveSuggestionIndex(-1);
  }, []);

  const openPlayer = (name: string) => {
    addRecent(name);
    closeSearch();
    router.push(`/player/${encodeURIComponent(name)}`);
  };

  const themeLabel = theme === 'dark' ? t.lightMode : t.darkMode;

  return (
    <>
      <nav style={{ position: 'sticky', top: 0, zIndex: 50, background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-dim)' }}>
        <div style={{ maxWidth: 'var(--page-width)', margin: '0 auto', padding: '0 16px', display: 'flex', alignItems: 'center', gap: 8, height: 56 }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }} aria-label="HSBGLdb">
            <Image src="/logo.png" alt="" width={28} height={28} style={{ objectFit: 'contain', borderRadius: 6 }} />
            <span className="brand-name">HSBGLdb</span>
          </Link>

          <div style={{ display: 'flex', gap: 2, marginLeft: 8, marginRight: 'auto' }}>
            <Link className="nav-tab" href="/" aria-current={isHome ? 'page' : undefined}>{t.leaderboard}</Link>
            <Link className="nav-tab" href="/patch-notes" aria-current={pathname.startsWith('/patch-notes') ? 'page' : undefined}>{t.patches}</Link>
            <Link className="nav-tab" href="/mmr" aria-current={pathname === '/mmr' ? 'page' : undefined}>{t.mmr}</Link>
          </div>

          <button className="btn-ghost nav-search" onClick={() => setSearchOpen(true)} aria-label={t.searchPlayers} aria-keyshortcuts="/">
            <Search size={16} aria-hidden="true" />
            <span className="hide-mobile">{t.searchPlayers}</span>
            <kbd className="hide-mobile">/</kbd>
          </button>

          <button className="btn-ghost icon-btn" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </nav>

      {/* Search modal */}
      {searchOpen && (
        <div
          ref={trapRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="search-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            zIndex: 100,
            padding: '72px 16px 16px',
          }}
          onClick={e => { if (e.target === e.currentTarget) closeSearch(); }}
        >
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-dim)',
              borderRadius: 12,
              padding: 20,
              width: '100%',
              maxWidth: 440,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 id="search-modal-title" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                {t.searchPlayers}
              </h3>
              <button type="button" className="btn-clear icon-btn" style={{ border: 'none' }} onClick={closeSearch} aria-label={t.closeSearch}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div
              className="field"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                background: 'var(--bg-elevated)',
                borderRadius: 8,
              }}
            >
              <Search size={16} color="var(--text-muted)" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={e => handleChange(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveSuggestionIndex(prev =>
                      prev < suggestions.length - 1 ? prev + 1 : prev
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveSuggestionIndex(prev => prev > 0 ? prev - 1 : -1);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const selectedIndex = activeSuggestionIndex >= 0 ? activeSuggestionIndex : 0;
                    if (selectedIndex < suggestions.length) openPlayer(suggestions[selectedIndex].accountId);
                  }
                }}
                placeholder={t.enterName}
                aria-label={t.enterName}
                role="combobox"
                aria-expanded={suggestions.length > 0}
                aria-controls="suggestions-listbox"
                aria-haspopup="listbox"
                aria-activedescendant={activeSuggestionIndex >= 0 ? `suggestion-${activeSuggestionIndex}` : undefined}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-primary)',
                  fontSize: 14,
                  fontWeight: 500,
                  fontFamily: 'inherit',
                  outline: 'none',
                }}
              />
            </div>

            {(suggestions.length > 0 || searching) && query.length >= 3 && (
              <div
                id="suggestions-listbox"
                role="listbox"
                aria-label={t.searchPlayers}
                style={{
                  marginTop: 8,
                  maxHeight: 240,
                  overflowY: 'auto',
                  borderRadius: 8,
                  border: '1px solid var(--border-dim)',
                }}
              >
                {searching ? (
                  <div style={{ padding: '12px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                    {t.searching}
                  </div>
                ) : (
                  suggestions.map((player, idx) => (
                    <Link
                      className="suggestion"
                      key={player.accountId}
                      id={`suggestion-${idx}`}
                      role="option"
                      aria-selected={idx === activeSuggestionIndex}
                      href={`/player/${encodeURIComponent(player.accountId)}`}
                      onClick={() => {
                        addRecent(player.accountId);
                        closeSearch();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderBottom: '1px solid var(--border-dim)',
                        color: 'var(--text-secondary)',
                        fontSize: 14,
                        fontWeight: 500,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {player.accountId}
                        </span>
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums', flexShrink: 0, marginLeft: 12 }}>
                        {player.rating.toLocaleString(locale)}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            )}

            {query.length >= 3 && !searching && suggestions.length === 0 && (
              failed
                ? <EmptyState type="error" title={t.searchFailed} description={t.tryLater} />
                : <EmptyState type="no-results" title={t.noResults} description={t.tryOther} />
            )}

            {query.length === 0 && <RecentSearches onSelect={closeSearch} />}
          </div>
        </div>
      )}
    </>
  );
}
