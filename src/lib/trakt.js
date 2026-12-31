import { getCloudflareContext } from '@opennextjs/cloudflare';

const TRAKT_API = 'https://api.trakt.tv';
const TRAKT_PAGE_SIZE = 100;
export const TRAKT_USERNAME = 'knot_png';

export async function getTraktClientId() {
  if (process.env.NODE_ENV === 'production') {
    const secret = getCloudflareContext().env.TRAKT_CLIENT_ID;
    const clientId = await secret?.get();
    if (!clientId) {
      throw new Error('Missing required TRAKT_CLIENT_ID Cloudflare Secrets Store binding.');
    }
    return clientId;
  }

  const clientId = process.env.TRAKT_CLIENT_ID;
  if (!clientId) throw new Error('Missing required environment variable: TRAKT_CLIENT_ID');
  return clientId;
}

export async function fetchHistory() {
  const clientId = await getTraktClientId();
  const history = [];
  let page = 1;
  let pageCount;

  while (pageCount === undefined || page <= pageCount) {
    const response = await fetch(
      `${TRAKT_API}/users/${encodeURIComponent(TRAKT_USERNAME)}/history?limit=${TRAKT_PAGE_SIZE}&page=${page}&extended=full`,
      {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'melchord-portfolio/0.1.0 (+https://www.melchord.com)',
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
    if (!Array.isArray(items)) {
      throw new Error('Trakt returned an unexpected watch-history response.');
    }

    history.push(...items);

    const reportedPageCount = Number(response.headers.get('x-pagination-page-count'));
    if (Number.isInteger(reportedPageCount) && reportedPageCount > 0) {
      pageCount = reportedPageCount;
    } else if (items.length < TRAKT_PAGE_SIZE) {
      break;
    }

    page += 1;
  }

  return history.map((item) => {
    const isEpisode = item.type === 'episode';
    const metadata = isEpisode ? item.show : item.movie;
    const title = metadata?.title;
    const episode = item.episode;
    const detail =
      isEpisode && episode
        ? `Season ${episode.season} - Episode ${episode.number}`
        : item.movie?.year || '';

    return {
      id: item.id,
      title: title || 'Untitled',
      type: isEpisode ? 'Show' : 'Movie',
      detail,
      genres: metadata?.genres || [],
      watchedAt: item.watched_at,
    };
  });
}
