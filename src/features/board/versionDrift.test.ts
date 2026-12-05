import { describe, expect, it } from 'vitest';

import { hasVersionDrift } from './versionDrift';

describe('hasVersionDrift', () => {
  it('reports no drift while the task still sits at the loaded version', () => {
    expect(hasVersionDrift(4, 4)).toBe(false);
  });

  it('reports drift once someone else has saved the task', () => {
    expect(hasVersionDrift(5, 4)).toBe(true);
  });

  it('ignores a task that is not open or has no version yet', () => {
    expect(hasVersionDrift(undefined, 4)).toBe(false);
    expect(hasVersionDrift(4, null)).toBe(false);
  });
});
