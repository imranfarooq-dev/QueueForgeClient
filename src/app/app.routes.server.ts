import { RenderMode, ServerRoute } from '@angular/ssr';

// SSR config: render data-heavy pages on each request so we don't try to
// pre-render against a backend that may not be running at build time.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'dashboard', renderMode: RenderMode.Server },
  { path: 'jobs', renderMode: RenderMode.Server },
  { path: 'jobs/:id', renderMode: RenderMode.Server },
  { path: 'admin', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server },
];
