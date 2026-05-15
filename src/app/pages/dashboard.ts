import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isPlatformBrowser } from '@angular/common';
import { interval, startWith, switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';

import { ApiService } from '../api.service';
import { ALL_STATUSES, JobStatsResponse, KafkaEventsResponse, QueueLengthResponse } from '../models';
import { NoticeComponent } from '../components/notice';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, NoticeComponent],
  template: `
    <section class="space-y-6">
      <header class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-semibold tracking-tight text-gray-900">Dashboard</h1>
          <p class="mt-1 text-sm text-gray-500">
            Live snapshot of the QueueForge backend — refreshes every 5s.
          </p>
        </div>
        <a
          routerLink="/jobs"
          class="rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500"
        >
          Create / list jobs &rarr;
        </a>
      </header>

      <app-notice [message]="errorMsg()" kind="error" />

      <!-- Top metrics -->
      <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Total jobs</div>
          <div class="mt-1 text-3xl font-semibold text-gray-900">
            {{ stats()?.total ?? '—' }}
          </div>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Redis queue depth</div>
          <div class="mt-1 text-3xl font-semibold text-amber-700">
            {{ queueLen()?.length ?? '—' }}
          </div>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Done</div>
          <div class="mt-1 text-3xl font-semibold text-emerald-700">
            {{ stats()?.byStatus?.['DONE'] ?? 0 }}
          </div>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Failed</div>
          <div class="mt-1 text-3xl font-semibold text-rose-700">
            {{ stats()?.byStatus?.['FAILED'] ?? 0 }}
          </div>
        </div>
      </div>

      <!-- By status / by type -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">By status</h3>
          <dl class="mt-3 grid grid-cols-2 gap-2 text-sm">
            @for (s of allStatuses; track s) {
              <div class="flex items-center justify-between rounded bg-gray-50 px-3 py-2">
                <dt class="font-medium text-gray-700">{{ s }}</dt>
                <dd class="font-mono text-gray-900">{{ stats()?.byStatus?.[s] ?? 0 }}</dd>
              </div>
            }
          </dl>
        </div>

        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">By type</h3>
          @if (typeEntries().length === 0) {
            <p class="mt-3 text-sm text-gray-500">No jobs yet — create one from the Jobs page.</p>
          } @else {
            <dl class="mt-3 grid grid-cols-1 gap-2 text-sm">
              @for (kv of typeEntries(); track kv[0]) {
                <div class="flex items-center justify-between rounded bg-gray-50 px-3 py-2">
                  <dt class="font-mono text-gray-700">{{ kv[0] }}</dt>
                  <dd class="font-mono text-gray-900">{{ kv[1] }}</dd>
                </div>
              }
            </dl>
          }
        </div>
      </div>

      <!-- Recent Kafka events -->
      <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-gray-900">
            Recent Kafka events
            <span class="ml-2 text-xs font-normal text-gray-500">
              topic: {{ events()?.topic ?? 'queueforge.jobs.events' }}
            </span>
          </h3>
          <span class="text-xs text-gray-500">{{ events()?.count ?? 0 }} captured</span>
        </div>
        @if ((events()?.events ?? []).length === 0) {
          <p class="mt-3 text-sm text-gray-500">No events yet. Create a job to publish one.</p>
        } @else {
          <ul class="mt-3 max-h-72 space-y-1 overflow-auto font-mono text-xs">
            @for (e of events()?.events ?? []; track $index) {
              <li class="rounded bg-gray-50 px-2 py-1 text-gray-700">{{ e }}</li>
            }
          </ul>
        }
      </div>
    </section>
  `,
})
export class DashboardComponent {
  private api = inject(ApiService);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  protected readonly allStatuses = ALL_STATUSES;

  stats = signal<JobStatsResponse | null>(null);
  queueLen = signal<QueueLengthResponse | null>(null);
  events = signal<KafkaEventsResponse | null>(null);
  errorMsg = signal<string | null>(null);

  typeEntries = () => Object.entries(this.stats()?.byType ?? {});

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) return;
      interval(5000)
        .pipe(startWith(0), takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.refresh());
    });
  }

  refresh() {
    this.api.stats().subscribe({
      next: (s) => this.stats.set(s),
      error: (e) => this.errorMsg.set('Backend unreachable: ' + (e?.message ?? 'unknown')),
    });
    this.api.queueLength().subscribe({
      next: (q) => this.queueLen.set(q),
      error: () => {},
    });
    this.api.kafkaRecentEvents().subscribe({
      next: (e) => this.events.set(e),
      error: () => {},
    });
  }
}
