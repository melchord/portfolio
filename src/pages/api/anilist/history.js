import { fetchHistory } from '../../../lib/anilist';
import fallbackHistory from '../../../data/anilist-history.json';

export default async function history(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const items = await fetchHistory();
    res.setHeader('Cache-Control', 'public, s-maxage=18000, stale-while-revalidate=3600');
    return res.status(200).json({ items });
  } catch (error) {
    console.error('Unable to load AniList watch history:', error);
    if (fallbackHistory.items.length > 0) {
      console.warn(`Serving AniList fallback snapshot generated at ${fallbackHistory.generatedAt}.`);
      return res.status(200).json({
        items: fallbackHistory.items,
        fallback: true,
        generatedAt: fallbackHistory.generatedAt,
      });
    }

    const status = error.status === 404 ? 404 : 502;
    const message = status === 404
      ? 'The AniList profile could not be found or its list is not public.'
      : 'Unable to load AniList watch history. Please try again later.';
    return res.status(status).json({ error: message });
  }
}
