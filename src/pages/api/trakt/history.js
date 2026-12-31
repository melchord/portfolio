import { fetchHistory } from '../../../lib/trakt';
import mergeHistoryItems from '../../../lib/mergeHistoryItems';
import fallbackHistory from '../../../data/trakt-history.json';

export default async function history(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const liveItems = await fetchHistory();
    const items = mergeHistoryItems(liveItems, fallbackHistory.items);
    const usedFallback = items.length > liveItems.length;
    res.setHeader('Cache-Control', 'public, s-maxage=18000, stale-while-revalidate=3600');
    if (usedFallback) {
      console.warn(`Merged Trakt fallback snapshot generated at ${fallbackHistory.generatedAt}.`);
      return res.status(200).json({
        items,
        fallback: true,
        generatedAt: fallbackHistory.generatedAt,
      });
    }
    return res.status(200).json({ items });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`Unable to load Trakt watch history: ${errorMessage}`, error);
    if (fallbackHistory.items.length > 0) {
      console.warn(`Serving Trakt fallback snapshot generated at ${fallbackHistory.generatedAt}.`);
      return res.status(200).json({
        items: fallbackHistory.items,
        fallback: true,
        generatedAt: fallbackHistory.generatedAt,
      });
    }

    const status = [401, 403, 404].includes(error.status) ? error.status : 502;
    const messages = {
      401: 'Trakt did not allow access to this profile. Make sure its watch history is public.',
      403: 'Trakt did not allow access to this profile. Make sure its watch history is public.',
      404: 'The Trakt profile or its public watch history could not be found.',
    };
    const message = messages[status]
      || 'Unable to load Trakt watch history. Check the server configuration and try again.';
    return res.status(status).json({ error: message });
  }
}
