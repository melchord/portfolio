import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import Layout from '../components/Layout';
import styles from '../styles/Watchlist.module.scss';

const FILTERS = [
  { label: 'All', type: null },
  { label: 'Shows', type: 'Show' },
  { label: 'Movies', type: 'Movie' },
];

// Bump the query version when response fields change to bypass older CDN-cached payloads.
const HISTORY_SOURCES = [
  { endpoint: '/api/trakt/history?v=2', label: 'Trakt' },
  { endpoint: '/api/anilist/history?v=2', label: 'AniList' },
];

const RECENT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const historyItemPropType = PropTypes.shape({
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  title: PropTypes.string.isRequired,
  type: PropTypes.oneOf(['Show', 'Movie']).isRequired,
  detail: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  genres: PropTypes.arrayOf(PropTypes.string),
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

function formatGenreName(genre) {
  return genre ? genre[0].toLocaleUpperCase() + genre.slice(1) : genre;
}

function getItemDateRange(item) {
  if (item.watchedDate) {
    const [year, month, day] = item.watchedDate.split('-').map(Number);
    if (!year || (month && (month < 1 || month > 12)) || (day && (day < 1 || day > 31))) {
      return null;
    }

    const start = Date.UTC(year, month ? month - 1 : 0, day || 1);
    const end = day
      ? start
      : month
        ? Date.UTC(year, month, 0)
        : Date.UTC(year + 1, 0, 0);
    return { start, end };
  }

  const timestamp = Date.parse(item.watchedAt);
  return Number.isFinite(timestamp) ? { start: timestamp, end: timestamp } : null;
}

function matchesDateRange(item, fromDate, toDate) {
  if (!fromDate && !toDate) return true;

  const itemRange = getItemDateRange(item);
  if (!itemRange) return false;

  const rangeStart = fromDate ? Date.parse(`${fromDate}T00:00:00Z`) : -Infinity;
  const rangeEnd = toDate ? Date.parse(`${toDate}T23:59:59.999Z`) : Infinity;
  return itemRange.end >= rangeStart && itemRange.start <= rangeEnd;
}

async function loadSource(endpoint, source) {
  try {
    const response = await fetch(endpoint);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Unable to load ${source} history.`);
    if (!Array.isArray(result.items)) throw new Error(`${source} returned an unexpected response.`);

    const snapshotDate = result.generatedAt
      ? new Date(result.generatedAt).toLocaleDateString()
      : null;
    const error = result.fallback
      ? `${source} live API is unavailable; showing saved history${snapshotDate ? ` from ${snapshotDate}` : ''}.`
      : null;
    return { items: result.items.map((item) => ({ ...item, source })), error };
  } catch (error) {
    // Keep a failed feed from hiding results returned by the other source.
    return { items: [], error: `${source}: ${error.message}` };
  }
}

function FilterControls({
  selectedFilterLabel,
  onFilterChange,
  genres,
  selectedGenre,
  onGenreChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  search,
  onSearchChange,
}) {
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
      <label className={styles.visuallyHidden} htmlFor='watchlist-genre'>
        Filter by genre
      </label>
      <select
        className={styles.genreFilter}
        id='watchlist-genre'
        value={selectedGenre}
        onChange={(event) => onGenreChange(event.target.value)}
      >
        <option value=''>All genres</option>
        {genres.map((genre) => (
          <option value={genre} key={genre}>
            {formatGenreName(genre)}
          </option>
        ))}
      </select>
      <div className={styles.dateFilters}>
        <label className={styles.dateFilter}>
          <span>From</span>
          <input
            className={styles.dateInput}
            type='date'
            value={fromDate}
            max={toDate || undefined}
            onChange={(event) => onFromDateChange(event.target.value)}
          />
        </label>
        <label className={styles.dateFilter}>
          <span>To</span>
          <input
            className={styles.dateInput}
            type='date'
            value={toDate}
            min={fromDate || undefined}
            onChange={(event) => onToDateChange(event.target.value)}
          />
        </label>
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
  genres: PropTypes.arrayOf(PropTypes.string).isRequired,
  selectedGenre: PropTypes.string.isRequired,
  onGenreChange: PropTypes.func.isRequired,
  fromDate: PropTypes.string.isRequired,
  onFromDateChange: PropTypes.func.isRequired,
  toDate: PropTypes.string.isRequired,
  onToDateChange: PropTypes.func.isRequired,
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
        {item.genres?.length > 0 && (
          <p className={styles.genres}>{item.genres.map(formatGenreName).join(' · ')}</p>
        )}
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
  const [selectedGenre, setSelectedGenre] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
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
  const genres = useMemo(() => {
    const genresByName = new Map();
    items.flatMap((item) => item.genres || []).forEach((genre) => {
      const key = genre.toLowerCase();
      if (!genresByName.has(key)) genresByName.set(key, genre);
    });
    return [...genresByName.values()].sort((first, second) => first.localeCompare(second));
  }, [items]);
  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        const matchesType = activeFilter.type === null || item.type === activeFilter.type;
        const matchesGenre = !selectedGenre
          || item.genres?.some((genre) => genre.toLowerCase() === selectedGenre.toLowerCase());
        const matchesDates = matchesDateRange(item, fromDate, toDate);
        const matchesSearch = `${item.title} ${item.detail} ${(item.genres || []).join(' ')}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesType && matchesGenre && matchesDates && matchesSearch;
      }),
    [activeFilter, fromDate, items, search, selectedGenre, toDate],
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
              genres={genres}
              selectedGenre={selectedGenre}
              onGenreChange={setSelectedGenre}
              fromDate={fromDate}
              onFromDateChange={setFromDate}
              toDate={toDate}
              onToDateChange={setToDate}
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
