import { useCallback, useEffect, useMemo, useState } from 'react';
import Layout from '../components/Layout';
import styles from '../styles/Watchlist.module.scss';

const filters = [
  { label: 'All', type: null },
  { label: 'Shows', type: 'Show' },
  { label: 'Movies', type: 'Movie' },
];

function formatWatchedDate(item) {
  if (!item.watchedDate) {
    if (!item.watchedAt) return 'Date unavailable';
    return new Date(item.watchedAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  const [year, month, day] = item.watchedDate.split('-');
  if (!month) return year;

  return new Date(Date.UTC(year, month - 1, day || 1)).toLocaleDateString(undefined, {
    month: 'short',
    ...(day ? { day: 'numeric' } : {}),
    year: 'numeric',
    timeZone: 'UTC',
  });
}

async function loadSource(endpoint, source) {
  try {
    const response = await fetch(endpoint);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Unable to load ${source} history.`);
    if (!Array.isArray(result.items)) throw new Error(`${source} returned an unexpected response.`);

    return { items: result.items.map((item) => ({ ...item, source })), error: null };
  } catch (error) {
    return { items: [], error: `${source}: ${error.message}` };
  }
}

export default function WatchlistPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState('All');
  const [search, setSearch] = useState('');
  const [sourceErrors, setSourceErrors] = useState([]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setSourceErrors([]);
    const results = await Promise.all([
      loadSource('/api/trakt/history', 'Trakt'),
      loadSource('/api/anilist/history', 'AniList'),
    ]);
    setItems(
      results
        .flatMap((result) => result.items)
        .sort((first, second) => new Date(second.watchedAt) - new Date(first.watchedAt)),
    );
    setSourceErrors(results.flatMap((result) => (result.error ? [result.error] : [])));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const selectedFilter = filters.find((filter) => filter.label === selectedType) || filters[0];
  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        const matchesType = selectedFilter.type === null || item.type === selectedFilter.type;
        const matchesSearch = `${item.title} ${item.detail}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesType && matchesSearch;
      }),
    [items, search, selectedFilter, selectedType],
  );

  return (
    <Layout title='Watchlist'>
      <main className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>Watchlist</h1>
          </div>
          {!loading && (
            <div className={styles.summary} aria-label={`${items.length} recent watches`}>
              <span className={styles.summaryNumber}>{items.length}</span>
              <span className={styles.summaryLabel}>recent watches</span>
            </div>
          )}
        </header>

        <p className={styles.notice}>
          Showing public Trakt history and completed anime from AniList. Trakt does not report
          streaming providers, and AniList lists completed titles rather than individual watch
          sessions.
        </p>

        {loading && <p className={styles.status}>Loading watch history...</p>}

        {!loading && sourceErrors.length > 0 && (
          <p className={styles.message} role='alert'>
            {sourceErrors.join(' ')}{' '}
            <button className={styles.retryButton} type='button' onClick={loadHistory}>
              Retry
            </button>
          </p>
        )}

        {!loading && (
          <>
            <section className={styles.toolbar} aria-label='Filter watch history'>
              <div className={styles.filters}>
                {filters.map((filter) => (
                  <button
                    className={`${styles.filter} ${
                      selectedType === filter.label ? styles.activeFilter : ''
                    }`}
                    type='button'
                    key={filter.label}
                    aria-pressed={selectedType === filter.label}
                    onClick={() => setSelectedType(filter.label)}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
              <label className={styles.search}>
                <span className={styles.searchIcon} aria-hidden='true' />
                <span className={styles.visuallyHidden}>Search titles</span>
                <input
                  type='search'
                  placeholder='Search your history'
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </section>

            <section className={styles.feed} aria-label='Recently watched'>
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => (
                  <article className={styles.card} key={item.id}>
                    <div
                      className={`${styles.poster} ${
                        item.type === 'Movie' ? styles.moviePoster : styles.showPoster
                      }`}
                      role='img'
                      aria-label={`${item.title}, ${item.type}`}
                    >
                      <span>{item.title.slice(0, 2).toUpperCase()}</span>
                      <span className={styles.posterType}>{item.type}</span>
                    </div>
                    <div className={styles.cardContent}>
                      <div className={styles.cardTopline}>
                        <span className={styles.type}>{item.type}</span>
                        <time
                          className={styles.watched}
                          dateTime={item.watchedAt || item.watchedDate || undefined}
                        >
                          {formatWatchedDate(item)}
                        </time>
                      </div>
                      <h2>{item.title}</h2>
                      <p className={styles.detail}>{item.detail || ' '}</p>
                      <p className={styles.trackedWith}>
                        {item.source === 'AniList' ? 'Completed on AniList' : 'Tracked with Trakt'}
                      </p>
                    </div>
                  </article>
                ))
              ) : (
                <p className={styles.emptyState}>
                  {items.length === 0
                    ? sourceErrors.length === 2
                      ? 'Watch history could not be loaded. Retry the sources above.'
                      : 'No public watch history is available for these profiles yet.'
                    : 'No watches match your search. Try another title or filter.'}
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </Layout>
  );
}
