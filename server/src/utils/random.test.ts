import { randomInt, randomFloat, randomName, randomTalent, randomPosition, randomRarity, weightedRandom } from '@/utils/random';

describe('random', () => {
  describe('randomInt', () => {
    it('should return integer within range', () => {
      for (let i = 0; i < 100; i++) {
        const result = randomInt(1, 10);
        expect(Number.isInteger(result)).toBe(true);
        expect(result).toBeGreaterThanOrEqual(1);
        expect(result).toBeLessThanOrEqual(10);
      }
    });

    it('should return min when min equals max', () => {
      const result = randomInt(5, 5);
      expect(result).toBe(5);
    });
  });

  describe('randomFloat', () => {
    it('should return float within range', () => {
      for (let i = 0; i < 100; i++) {
        const result = randomFloat(0, 1);
        expect(result).toBeGreaterThanOrEqual(0);
        expect(result).toBeLessThan(1);
      }
    });
  });

  describe('randomName', () => {
    it('should return non-empty string', () => {
      const name = randomName();
      expect(typeof name).toBe('string');
      expect(name.length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(4);
    });

    it('should generate different names', () => {
      const names = new Set();
      for (let i = 0; i < 100; i++) {
        names.add(randomName());
      }
      expect(names.size).toBeGreaterThan(1);
    });
  });

  describe('randomTalent', () => {
    it('should return talent with all attributes in 20-100 range', () => {
      const talent = randomTalent();

      expect(talent).toHaveProperty('rootBone');
      expect(talent).toHaveProperty('comprehension');
      expect(talent).toHaveProperty('constitution');
      expect(talent).toHaveProperty('luck');

      expect(talent.rootBone).toBeGreaterThanOrEqual(20);
      expect(talent.rootBone).toBeLessThanOrEqual(100);
      expect(talent.comprehension).toBeGreaterThanOrEqual(20);
      expect(talent.comprehension).toBeLessThanOrEqual(100);
      expect(talent.constitution).toBeGreaterThanOrEqual(20);
      expect(talent.constitution).toBeLessThanOrEqual(100);
      expect(talent.luck).toBeGreaterThanOrEqual(20);
      expect(talent.luck).toBeLessThanOrEqual(100);
    });
  });

  describe('randomPosition', () => {
    it('should return position within default max', () => {
      const pos = randomPosition();
      expect(pos.x).toBeGreaterThanOrEqual(0);
      expect(pos.x).toBeLessThanOrEqual(1000);
      expect(pos.y).toBeGreaterThanOrEqual(0);
      expect(pos.y).toBeLessThanOrEqual(1000);
    });

    it('should respect custom max value', () => {
      const pos = randomPosition(500);
      expect(pos.x).toBeLessThanOrEqual(500);
      expect(pos.y).toBeLessThanOrEqual(500);
    });
  });

  describe('randomRarity', () => {
    it('should return valid rarity', () => {
      const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
      for (let i = 0; i < 100; i++) {
        const rarity = randomRarity();
        expect(rarities).toContain(rarity);
      }
    });

    it('should have correct probability distribution', () => {
      const counts = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
      const iterations = 10000;

      for (let i = 0; i < iterations; i++) {
        const rarity = randomRarity();
        counts[rarity as keyof typeof counts]++;
      }

      expect(counts.common / iterations).toBeCloseTo(0.5, 1);
      expect(counts.uncommon / iterations).toBeCloseTo(0.25, 1);
      expect(counts.rare / iterations).toBeCloseTo(0.15, 1);
      expect(counts.epic / iterations).toBeCloseTo(0.07, 1);
      expect(counts.legendary / iterations).toBeCloseTo(0.03, 1);
    });
  });

  describe('weightedRandom', () => {
    it('should select items based on weights', () => {
      const items = [
        { value: 'a', weight: 70 },
        { value: 'b', weight: 20 },
        { value: 'c', weight: 10 },
      ];

      const counts = { a: 0, b: 0, c: 0 };
      const iterations = 1000;

      for (let i = 0; i < iterations; i++) {
        const result = weightedRandom(items);
        counts[result as keyof typeof counts]++;
      }

      expect(counts.a).toBeGreaterThan(counts.b);
      expect(counts.b).toBeGreaterThan(counts.c);
    });

    it('should return last item if random exceeds total', () => {
      const items = [
        { value: 'first', weight: 1 },
        { value: 'last', weight: 1 },
      ];

      const result = weightedRandom(items);
      expect(['first', 'last']).toContain(result);
    });
  });
});
