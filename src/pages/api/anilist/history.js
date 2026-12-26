import { fetchHistory } from '../../../lib/anilist';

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
    const status = error.status === 404 ? 404 : 502;
    const message = status === 404
      ? 'The AniList profile could not be found or its list is not public.'
      : 'Unable to load AniList watch history. Please try again later.';
    return res.status(status).json({ error: message });
  }
}
