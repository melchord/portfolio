import { useCallback, useEffect, useMemo, useState } from 'react';
import Layout from '../components/Layout';
import styles from '../styles/Watchlist.module.scss';

const filters = ['All', 'Shows', 'Movies'];

export default function WatchlistPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState('All');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');

  const loadHistory = useCallback(() => {
    setLoading(true);
    setMessage('');
    fetch('/api/trakt/history')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to load Trakt history.');
        setItems(result.items);
      })
      .catch((error) => {
        setMessage(error.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        const matchesType = selectedType === 'All' || item.type === selectedType.slice(0, -1);
        const matchesSearch = `${item.title} ${item.detail}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesType && matchesSearch;
      }),
    [items, search, selectedType],
  );

  return (
    <Layout title='Watchlist'>
      <main className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>Watchlist</h1>
          </div>
          {!loading && !message && (
            <div className={styles.summary} aria-label={`${items.length} recent watches`}>
              <span className={styles.summaryNumber}>{items.length}</span>
              <span className={styles.summaryLabel}>recent watches</span>
            </div>
          )}
        </header>

        <p className={styles.notice}>
          Showing public Trakt history. Trakt history does not identify which streaming service a
          title was watched on.
        </p>

        {loading && <p className={styles.status}>Loading Trakt history...</p>}

        {!loading && message && (
          <p className={styles.message} role='alert'>
            {message}{' '}
            <button className={styles.retryButton} type='button' onClick={loadHistory}>
              Try again
            </button>
          </p>
        )}

        {!loading && !message && (
          <>
            <section className={styles.toolbar} aria-label='Filter watch history'>
              <div className={styles.filters}>
                {filters.map((filter) => (
                  <button
                    className={`${styles.filter} ${
                      selectedType === filter ? styles.activeFilter : ''
                    }`}
                    type='button'
                    key={filter}
                    aria-pressed={selectedType === filter}
                    onClick={() => setSelectedType(filter)}
                  >
                    {filter}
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
                        <time className={styles.watched} dateTime={item.watchedAt}>
                          {new Date(item.watchedAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </time>
                      </div>
                      <h2>{item.title}</h2>
                      <p className={styles.detail}>{item.detail || ' '}</p>
                      <p className={styles.trackedWith}>Tracked with Trakt</p>
                    </div>
                  </article>
                ))
              ) : (
                <p className={styles.emptyState}>
                  {items.length === 0
                    ? 'No public watch history is available for this profile yet.'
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
