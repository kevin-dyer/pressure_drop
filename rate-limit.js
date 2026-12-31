const minute = 60 * 1000;
const day = 24 * 60 * minute;

// Counts are per server instance, which is why deployment is limited to one instance.
function createLimiter({ perMinute, perDay, now = Date.now }) {
  const clients = new Map();
  let total = 0;
  let totalReset = 0;
  return (client) => {
    const time = now();
    if (time >= totalReset) {
      total = 0;
      totalReset = time + day;
    }
    let entry = clients.get(client);
    if (!entry || time >= entry.reset) {
      if (clients.size >= 10000) clients.clear();
      entry = { count: 0, reset: time + minute };
      clients.set(client, entry);
    }
    if (entry.count >= perMinute || total >= perDay) return false;
    entry.count += 1;
    total += 1;
    return true;
  };
}

module.exports = { createLimiter };
