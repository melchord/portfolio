const TRAKT_API = 'https://api.trakt.tv';
export const TRAKT_USERNAME = 'knot_png';

export function getTraktClientId() {
  const clientId = process.env.TRAKT_CLIENT_ID;
  if (!clientId) throw new Error('Missing required environment variable: TRAKT_CLIENT_ID');
  return clientId;
}

export async function fetchHistory() {
  const clientId = getTraktClientId();
  const response = await fetch(
    `${TRAKT_API}/users/${encodeURIComponent(TRAKT_USERNAME)}/history?limit=100&page=1`,
    {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': clientId,
      },
    },
  );

  if (!response.ok) {
    const error = new Error(`Trakt history request failed with status ${response.status}.`);
    error.status = response.status;
    throw error;
  }

  const items = await response.json();
  if (!Array.isArray(items)) throw new Error('Trakt returned an unexpected watch-history response.');

  return items.map((item) => {
    const isEpisode = item.type === 'episode';
    const title = isEpisode ? item.show?.title : item.movie?.title;
    const episode = item.episode;
    const detail = isEpisode && episode
      ? `Season ${episode.season} - Episode ${episode.number}`
      : item.movie?.year || '';

    return {
      id: item.id,
      title: title || 'Untitled',
      type: isEpisode ? 'Show' : 'Movie',
      detail,
      watchedAt: item.watched_at,
    };
  });
}
