/** Neutral light, for the black or white logos and the technologies without a known hue. */
export const NEUTRAL_HUES: readonly [string, string] = ['#e9eaec', '#e9eaec'];

/**
 * Constant TECH_HUES
 *
 * @description
 * Hues of the logos, by catalogue key: the two ends of a gradient, or the same one twice. They light a dark
 * room, so a dark brand colour takes the lighter one of the same brand. A key left out is neutral.
 *
 * @type {Readonly<Record<string, readonly [string, string]>>}
 */
export const TECH_HUES: Readonly<Record<string, readonly [string, string]>> = {
  // Languages
  typescript: ['#3178c6', '#3178c6'],
  javascript: ['#f0db4f', '#f0db4f'],
  php: ['#777bb4', '#777bb4'],
  python: ['#4b8bbe', '#ffd43b'],
  dart: ['#0a9bdc', '#0a9bdc'],
  kotlin: ['#7f52ff', '#e24462'],
  swift: ['#f05138', '#f05138'],
  java: ['#f89820', '#f89820'],
  go: ['#00add8', '#00add8'],
  ruby: ['#cc342d', '#cc342d'],
  cpp: ['#659ad2', '#659ad2'],
  csharp: ['#9b4f96', '#9b4f96'],
  html: ['#e34f26', '#e34f26'],
  css: ['#663399', '#663399'],
  sass: ['#cc6699', '#cc6699'],
  graphql: ['#e10098', '#e10098'],
  // Interfaces
  angular: ['#f0215a', '#a62bea'],
  react: ['#61dafb', '#61dafb'],
  vue: ['#42b883', '#42b883'],
  nuxt: ['#00dc82', '#00dc82'],
  svelte: ['#ff3e00', '#ff3e00'],
  astro: ['#ff5d01', '#bc52ee'],
  ngrx: ['#ba2bd2', '#ba2bd2'],
  rxjs: ['#d81b60', '#d81b60'],
  redux: ['#764abc', '#764abc'],
  storybook: ['#ff4785', '#ff4785'],
  tailwindcss: ['#38bdf8', '#38bdf8'],
  bootstrap: ['#7952b3', '#7952b3'],
  zod: ['#408aff', '#408aff'],
  // Mobile and desktop
  flutter: ['#45b8f0', '#45b8f0'],
  'react-native': ['#61dafb', '#61dafb'],
  android: ['#3ddc84', '#3ddc84'],
  electron: ['#9feaf9', '#9feaf9'],
  tauri: ['#24c8db', '#ffc131'],
  ionic: ['#3880ff', '#3880ff'],
  firebase: ['#ffa000', '#dd2c00'],
  // Services
  nodejs: ['#5fa04e', '#5fa04e'],
  nestjs: ['#e0234e', '#e0234e'],
  laravel: ['#ff2d20', '#ff2d20'],
  django: ['#2ba977', '#2ba977'],
  fastapi: ['#009688', '#009688'],
  spring: ['#6db33f', '#6db33f'],
  dotnet: ['#7a5cf0', '#7a5cf0'],
  // Data
  postgresql: ['#4169e1', '#4169e1'],
  mysql: ['#4f8fb8', '#f29111'],
  mariadb: ['#4e9ab8', '#4e9ab8'],
  mongodb: ['#47a248', '#47a248'],
  redis: ['#ff4438', '#ff4438'],
  sqlite: ['#4ba3d8', '#4ba3d8'],
  supabase: ['#3ecf8e', '#3ecf8e'],
  drizzle: ['#c5f74f', '#c5f74f'],
  prisma: ['#5a67d8', '#5a67d8'],
  // Tools
  docker: ['#2496ed', '#2496ed'],
  kubernetes: ['#326ce5', '#326ce5'],
  nginx: ['#009639', '#009639'],
  git: ['#f05032', '#f05032'],
  gitlab: ['#fc6d26', '#fc6d26'],
  vite: ['#9135ff', '#ffc920'],
  vitest: ['#729b1b', '#fcc72b'],
  jest: ['#c21325', '#c21325'],
  npm: ['#cb3837', '#cb3837'],
  figma: ['#f24e1e', '#a259ff'],
};
