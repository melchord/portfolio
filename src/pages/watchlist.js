import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import Layout from '../components/Layout';
import styles from '../styles/Watchlist.module.scss';

const FILTERS = [
  { label: 'All', type: null },
  { label: 'Shows', type: 'Show' },
  { label: 'Movies', type: 'Movie' },
];

const HISTORY_SOURCES = [
  { endpoint: '/api/trakt/history', label: 'Trakt' },
  { endpoint: '/api/anilist/history', label: 'AniList' },
];

const RECENT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const historyItemPropType = PropTypes.shape({
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  title: PropTypes.string.isRequired,
  type: PropTypes.oneOf(['Show', 'Movie']).isRequired,
  detail: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  watchedAt: PropTypes.string,
  watchedDate: PropTypes.string,
  source: PropTypes.oneOf(['AniList', 'Trakt']).isRequired,
});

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
    // Keep a failed feed from hiding results returned by the other source.
    return { items: [], error: `${source}: ${error.message}` };
  }
}

function FilterControls({ selectedFilterLabel, onFilterChange, search, onSearchChange }) {
  return (
    <section className={styles.toolbar} aria-label='Filter watch history'>
      <div className={styles.filters}>
        {FILTERS.map((filter) => (
          <button
            className={`${styles.filter} ${
              selectedFilterLabel === filter.label ? styles.activeFilter : ''
            }`}
            type='button'
            key={filter.label}
            aria-pressed={selectedFilterLabel === filter.label}
            onClick={() => onFilterChange(filter.label)}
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
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>
    </section>
  );
}

FilterControls.propTypes = {
  selectedFilterLabel: PropTypes.string.isRequired,
  onFilterChange: PropTypes.func.isRequired,
  search: PropTypes.string.isRequired,
  onSearchChange: PropTypes.func.isRequired,
};

function HistoryCard({ item }) {
  const posterClass = item.type === 'Movie' ? styles.moviePoster : styles.showPoster;
  const sourceLabel = item.source === 'AniList' ? 'Completed on AniList' : 'Tracked with Trakt';

  return (
    <article className={styles.card}>
      <div
        className={`${styles.poster} ${posterClass}`}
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
        <p className={styles.trackedWith}>{sourceLabel}</p>
      </div>
    </article>
  );
}

HistoryCard.propTypes = {
  item: historyItemPropType.isRequired,
};

function getEmptyStateMessage(totalItems, sourceErrorCount) {
  if (totalItems > 0) return 'No watches match your search. Try another title or filter.';
  if (sourceErrorCount === HISTORY_SOURCES.length) {
    return 'Watch history could not be loaded. Retry the sources above.';
  }
  return 'No public watch history is available for these profiles yet.';
}

function getRecentWatchCount(items, now = Date.now()) {
  const cutoff = now - RECENT_WINDOW_MS;
  return items.filter((item) => {
    if (!item.watchedAt) return false;

    const watchedAt = Date.parse(item.watchedAt);
    return Number.isFinite(watchedAt) && watchedAt >= cutoff && watchedAt <= now;
  }).length;
}

function HistoryFeed({ items, totalItems, sourceErrorCount }) {
  return (
    <section className={styles.feed} aria-label='Watch history'>
      {items.length > 0 ? (
        items.map((item) => <HistoryCard key={item.id} item={item} />)
      ) : (
        <p className={styles.emptyState}>
          {getEmptyStateMessage(totalItems, sourceErrorCount)}
        </p>
      )}
    </section>
  );
}

HistoryFeed.propTypes = {
  items: PropTypes.arrayOf(historyItemPropType).isRequired,
  totalItems: PropTypes.number.isRequired,
  sourceErrorCount: PropTypes.number.isRequired,
};

export default function WatchlistPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilterLabel, setSelectedFilterLabel] = useState('All');
  const [search, setSearch] = useState('');
  const [sourceErrors, setSourceErrors] = useState([]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setSourceErrors([]);

    // The feeds remain independent so either service can still populate the page.
    const results = await Promise.all(
      HISTORY_SOURCES.map(({ endpoint, label }) => loadSource(endpoint, label)),
    );
    const loadedItems = results
      .flatMap((result) => result.items)
      .sort((first, second) => new Date(second.watchedAt) - new Date(first.watchedAt));

    setItems(loadedItems);
    setSourceErrors(results.flatMap((result) => (result.error ? [result.error] : [])));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const activeFilter = FILTERS.find((filter) => filter.label === selectedFilterLabel) || FILTERS[0];
  const recentWatchCount = getRecentWatchCount(items);
  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        const matchesType = activeFilter.type === null || item.type === activeFilter.type;
        const matchesSearch = `${item.title} ${item.detail}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesType && matchesSearch;
      }),
    [activeFilter, items, search],
  );

  return (
    <Layout title='Watchlist'>
      <main className={styles.container}>
        <header className={styles.header}>
          <h1>Watchlist</h1>
          {!loading && (
            <div
              className={styles.summary}
              aria-label={`${recentWatchCount} recent watches in the past 30 days`}
            >
              <span className={styles.summaryNumber}>{recentWatchCount}</span>
              <span className={styles.summaryLabel}>recent watches</span>
            </div>
          )}
        </header>

        <p className={styles.notice}>
          Showing public Trakt history and completed anime from AniList. Trakt does not report
          streaming providers, and AniList lists completed titles rather than individual watch
          sessions. The recent-watches count covers the past 30 days and excludes entries without
          a precise date.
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
            <FilterControls
              selectedFilterLabel={selectedFilterLabel}
              onFilterChange={setSelectedFilterLabel}
              search={search}
              onSearchChange={setSearch}
            />
            <HistoryFeed
              items={filteredItems}
              totalItems={items.length}
              sourceErrorCount={sourceErrors.length}
            />
          </>
        )}
      </main>
    </Layout>
  );
}
