const ANILIST_API = 'https://graphql.anilist.co';
export const ANILIST_USERNAME = 'knotPng';

const HISTORY_QUERY = `
  query ($name: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        hasNextPage
      }
      mediaList(userName: $name, type: ANIME, status: COMPLETED) {
        id
        completedAt {
          year
          month
          day
        }
        media {
          id
          format
          episodes
          genres
          title {
            romaji
            english
            native
          }
        }
      }
    }
  }
`;

const ANILIST_PAGE_SIZE = 50;

function getCompletedDate(completedAt) {
  if (!completedAt?.year) return null;

  // Keep partial AniList dates partial rather than implying an exact completion day.
  const parts = [completedAt.year];
  if (completedAt.month) parts.push(completedAt.month);
  if (completedAt.day) parts.push(completedAt.day);

  return parts.join('-');
}

export async function fetchHistory() {
  // AniList can repeat the same entry across multiple custom lists.
  const entriesById = new Map();
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const response = await fetch(ANILIST_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: HISTORY_QUERY,
        variables: { name: ANILIST_USERNAME, page, perPage: ANILIST_PAGE_SIZE },
      }),
    });
    const result = await response.json();

    if (result.errors?.some((error) => error.message === 'User not found')) {
      const error = new Error(`AniList profile ${ANILIST_USERNAME} could not be found.`);
      error.status = 404;
      throw error;
    }

    if (!response.ok) {
      const error = new Error(`AniList history request failed with status ${response.status}.`);
      error.status = response.status;
      throw error;
    }

    if (result.errors?.length) {
      throw new Error(`AniList history request failed: ${result.errors[0].message}`);
    }

    const pageData = result.data?.Page;
    if (!Array.isArray(pageData?.mediaList) || typeof pageData.pageInfo?.hasNextPage !== 'boolean') {
      throw new Error('AniList returned an unexpected watch-history response.');
    }

    pageData.mediaList.forEach((entry) => {
      if (!entriesById.has(entry.id)) entriesById.set(entry.id, entry);
    });

    hasNextPage = pageData.pageInfo.hasNextPage;
    page += 1;
  }

  return [...entriesById.values()].map((entry) => {
    const media = entry.media;
    const title = media.title.english || media.title.romaji || media.title.native;
    const date = getCompletedDate(entry.completedAt);
    const hasFullDate = entry.completedAt?.year && entry.completedAt.month && entry.completedAt.day;

    return {
      id: `anilist-${entry.id}`,
      title: title || 'Untitled',
      type: media.format === 'MOVIE' ? 'Movie' : 'Show',
      detail: media.format === 'MOVIE'
        ? ''
        : media.episodes
          ? `${media.episodes} episodes`
          : 'Completed anime',
      genres: media.genres || [],
      watchedAt: hasFullDate
        ? new Date(Date.UTC(entry.completedAt.year, entry.completedAt.month - 1, entry.completedAt.day))
          .toISOString()
        : null,
      watchedDate: date,
    };
  });
}
