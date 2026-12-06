import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js', 'tests/integration/**/*.test.js'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      // Rendering, input and DOM code needs a real browser; it is exercised by
      // the Playwright scenarios in tests/scenarios instead.
      include: ['src/game/**/*.js', 'src/ui/feedback.js', 'src/ui/feedback-mischief.js', 'src/ui/feedback-litter.js', 'src/ui/notice-layout.js', 'src/ui/toast-queue.js', 'src/ui/coach.js', 'src/ui/settings.js'],
      reporter: ['text-summary', 'html'],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 80 },
    },
  },
});
