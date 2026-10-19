import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'workout-public.spec.ts',use:{baseURL:'https://tuudo-tuudox.vercel.app',viewport:{width:390,height:844}}});
