import type { TechDomain } from '@internal/content-web-ui/lib/tech/models/tech-domain/tech-domain.type';

/**
 * Constant TECH_DOMAINS
 *
 * @description
 * Catalogue keys of each part of an application. A technology left out is a tool.
 *
 * @type {Readonly<Record<Exclude<TechDomain, 'tools'>, readonly string[]>>}
 */
export const TECH_DOMAINS: Readonly<Record<Exclude<TechDomain, 'tools'>, readonly string[]>> = {
  // prettier-ignore
  interface: [
    'typescript', 'javascript', 'html', 'css', 'sass', 'less', 'angular', 'react', 'vue', 'nuxt',
    'nextjs', 'svelte', 'astro', 'solid', 'qwik', 'remix', 'gatsby', 'jquery', 'alpinejs', 'htmx',
    'ngrx', 'rxjs', 'redux', 'pinia', 'mobx', 'xstate', 'tanstack-query', 'angular-material', 'primeng',
    'threejs', 'gsap', 'chartjs', 'leaflet', 'mapbox', 'webgl', 'pwa', 'tailwindcss', 'bootstrap',
    'bulma', 'daisyui', 'mui', 'shadcn-ui', 'radix-ui', 'vuetify', 'quasar', 'electron', 'tauri',
  ],
  // prettier-ignore
  api: [
    'php', 'python', 'java', 'go', 'rust', 'ruby', 'csharp', 'elixir', 'scala', 'graphql', 'nodejs',
    'nestjs', 'express', 'fastify', 'hono', 'deno', 'bun', 'django', 'flask', 'fastapi', 'celery',
    'symfony', 'laravel', 'codeigniter', 'api-platform', 'twig', 'spring', 'spring-boot', 'dotnet',
    'rails', 'trpc', 'apollo', 'socketio', 'rabbitmq', 'kafka', 'keycloak', 'openapi', 'mcp',
  ],
  // prettier-ignore
  database: [
    'sql', 'postgresql', 'mysql', 'mariadb', 'sqlite', 'mongodb', 'redis', 'elasticsearch',
    'opensearch', 'meilisearch', 'supabase', 'firebase', 'pocketbase', 'appwrite', 'clickhouse',
    'duckdb', 'timescaledb', 'neon', 'pglite', 'prisma', 'drizzle', 'typeorm', 'sequelize', 'mongoose',
    'doctrine', 'sqlalchemy',
  ],
  // prettier-ignore
  mobile: [
    'flutter', 'dart', 'riverpod', 'bloc', 'kotlin', 'swift', 'react-native', 'expo', 'android', 'ios',
    'jetpack-compose', 'nativescript', 'ionic', 'capacitor',
  ],
};
