export default function mergeHistoryItems(liveItems, fallbackItems) {
  const itemsById = new Map();

  fallbackItems.forEach((item) => itemsById.set(String(item.id), item));
  liveItems.forEach((item) => itemsById.set(String(item.id), item));

  return [...itemsById.values()];
}
