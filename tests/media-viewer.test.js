import { describe, it, expect } from 'vitest';
import { zoomedSize } from '../src/components/MediaGallery.jsx';

describe('zoomedSize', () => {
  const stage = { width: 1000, height: 500 };
  it('fills the width of a tall picture, to scroll up and down', () => {
    expect(zoomedSize({ width: 3000, height: 4000 }, stage)).toEqual({ width: 1000, height: 1333 });
  });
  it('fills the height of a wide picture, to scroll sideways', () => {
    expect(zoomedSize({ width: 4000, height: 1000 }, stage)).toEqual({ width: 2000, height: 500 });
  });
  it('goes no larger than the actual size', () => {
    expect(zoomedSize({ width: 800, height: 1200 }, stage)).toEqual({ width: 800, height: 1200 });
  });
});
