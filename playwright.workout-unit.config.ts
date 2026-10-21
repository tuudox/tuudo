import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests', testMatch: ['workout-plan.spec.ts', 'exercise-library.spec.ts', 'workout-editor.spec.ts', 'workout-session.spec.ts', 'workout-analysis.spec.ts', 'workout-targets.spec.ts','workout-extended.spec.ts','app-backup.spec.ts','workout-notifications.spec.ts','offshore.spec.ts'] });
