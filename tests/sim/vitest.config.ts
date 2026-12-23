import { defineConfig } from 'vitest/config';

// İlerleme benzetimi: `npx vitest run --config tests/sim/vitest.config.ts` (günlük birim testlerine girmez).
export default defineConfig({ test: { include: ['tests/sim/**/*.sim.ts'], testTimeout: 180_000 } });
