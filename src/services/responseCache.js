// In-memory cache for common AI responses
const cache = new Map();
const CACHE_TTL = 3600000; // 1 hour

// Common queries that can be cached
const CACHEABLE_PATTERNS = [
  /what.*menu/i,
  /show.*menu/i,
  /menu.*kya/i,
  /hello/i,
  /assalam/i,
  /help/i,
  /price/i,
  /cost/i,
  /kitne/i,
  /available/i
];

export function getCachedResponse(message) {
  const key = message.toLowerCase().trim();
  const cached = cache.get(key);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log('Cache hit for:', message);
    return cached.response;
  }

  return null;
}

export function setCachedResponse(message, response) {
  // Only cache if it matches cacheable patterns
  const isCacheable = CACHEABLE_PATTERNS.some(pattern => pattern.test(message));

  if (isCacheable && response.length < 500) {
    const key = message.toLowerCase().trim();
    cache.set(key, {
      response,
      timestamp: Date.now()
    });
    console.log('Cached response for:', message);
  }
}

export function clearCache() {
  cache.clear();
  console.log('Cache cleared');
}

// Auto-cleanup old cache entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of cache.entries()) {
    if (now - value.timestamp > CACHE_TTL) {
      cache.delete(key);
    }
  }
}, 600000);
