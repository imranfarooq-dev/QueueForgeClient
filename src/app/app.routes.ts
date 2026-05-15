import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard · QueueForge',
    loadComponent: () => import('./pages/dashboard').then((m) => m.DashboardComponent),
  },
  {
    path: 'jobs',
    title: 'Jobs · QueueForge',
    loadComponent: () => import('./pages/jobs').then((m) => m.JobsComponent),
  },
  {
    path: 'jobs/:id',
    title: 'Job · QueueForge',
    loadComponent: () => import('./pages/job-detail').then((m) => m.JobDetailComponent),
  },
  {
    path: 'admin',
    title: 'Admin · QueueForge',
    loadComponent: () => import('./pages/admin').then((m) => m.AdminComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
