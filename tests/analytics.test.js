import { afterEach, describe, expect, it } from 'vitest';
import { shouldCount, startAnalytics } from '../src/lib/analytics.js';

const beacons = () => document.head.querySelectorAll('script[src*="cloudflareinsights"]');

describe('analytics', () => {
  afterEach(() => beacons().forEach((s) => s.remove()));

  it('counts only with a token, and not the return from signing in', () => {
    expect(shouldCount('', '')).toBe(false);
    expect(shouldCount('tok', '')).toBe(true);
    expect(shouldCount('tok', '?code=abc&state=x')).toBe(false);
    expect(shouldCount('tok', '?error=access_denied')).toBe(false);
  });

  it('loads the beacon with the token, counting page loads only', () => {
    startAnalytics('');
    expect(beacons()).toHaveLength(0);
    startAnalytics('tok');
    expect(beacons()).toHaveLength(1);
    expect(JSON.parse(beacons()[0].dataset.cfBeacon)).toEqual({ token: 'tok', spa: false });
  });
});
