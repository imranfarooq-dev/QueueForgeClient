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
import { interval, startWith } from 'rxjs';

import { ApiService } from '../api.service';
import {
  KafkaEventsResponse,
  KafkaTopicsResponse,
  QueueLengthResponse,
  QueuePeekResponse,
} from '../models';

@Component({
  selector: 'app-admin',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    <section class="space-y-6">
      <header>
        <h1 class="text-2xl font-semibold tracking-tight text-gray-900">Admin / Visualization</h1>
        <p class="mt-1 text-sm text-gray-500">
          Live view into Redis (server, keys, queue list) and Kafka (topics, recent events).
          Auto-refreshing every 5s.
        </p>
      </header>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <!-- Redis info -->
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">Redis info</h3>
          @if (redisInfo()) {
            <dl class="mt-3 grid grid-cols-2 gap-2 text-sm">
              @for (kv of infoEntries(); track kv[0]) {
                <div class="flex items-center justify-between rounded bg-gray-50 px-3 py-2">
                  <dt class="font-mono text-gray-700">{{ kv[0] }}</dt>
                  <dd class="font-mono text-gray-900">{{ kv[1] }}</dd>
                </div>
              }
            </dl>
          } @else {
            <p class="mt-3 text-sm text-gray-500">No data yet.</p>
          }
        </div>

        <!-- Redis keys -->
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">
            Redis keys
            <span class="ml-2 text-xs font-normal text-gray-500">pattern: queueforge:*</span>
          </h3>
          @if (keys().length === 0) {
            <p class="mt-3 text-sm text-gray-500">No keys.</p>
          } @else {
            <ul class="mt-3 space-y-1 font-mono text-xs">
              @for (k of keys(); track k) {
                <li class="rounded bg-gray-50 px-2 py-1 text-gray-700">{{ k }}</li>
              }
            </ul>
          }
        </div>

        <!-- Queue peek -->
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:col-span-2">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-semibold text-gray-900">
              Redis queue
              <span class="ml-2 text-xs font-normal text-gray-500">
                key: {{ queue()?.key ?? 'queueforge:jobs' }}
              </span>
            </h3>
            <span class="text-sm text-gray-700">
              length: <span class="font-mono">{{ queueLen()?.length ?? '—' }}</span>
            </span>
          </div>
          @if ((queue()?.items ?? []).length === 0) {
            <p class="mt-3 text-sm text-gray-500">Queue is empty.</p>
          } @else {
            <div class="mt-3 flex flex-wrap gap-2">
              @for (id of queue()?.items ?? []; track $index) {
                <span class="rounded-md bg-amber-50 px-2 py-1 font-mono text-xs text-amber-800 ring-1 ring-amber-200">
                  job #{{ id }}
                </span>
              }
            </div>
          }
        </div>

        <!-- Kafka topics -->
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">Kafka topics</h3>
          @if (topics()?.error) {
            <p class="mt-3 text-sm text-rose-700">{{ topics()!.error }}</p>
          } @else {
            <ul class="mt-3 space-y-1 font-mono text-xs">
              @for (t of topics()?.topics ?? []; track t) {
                <li class="rounded bg-gray-50 px-2 py-1 text-gray-700">{{ t }}</li>
              }
            </ul>
          }
        </div>

        <!-- Kafka events -->
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">
            Recent Kafka events
            <span class="ml-2 text-xs font-normal text-gray-500">
              count: {{ events()?.count ?? 0 }}
            </span>
          </h3>
          <ul class="mt-3 max-h-64 space-y-1 overflow-auto font-mono text-xs">
            @for (e of events()?.events ?? []; track $index) {
              <li class="rounded bg-gray-50 px-2 py-1 text-gray-700">{{ e }}</li>
            } @empty {
              <li class="text-sm text-gray-500">No events yet.</li>
            }
          </ul>
        </div>
      </div>
    </section>
  `,
})
export class AdminComponent {
  private api = inject(ApiService);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  redisInfo = signal<Record<string, unknown> | null>(null);
  keys = signal<string[]>([]);
  queue = signal<QueuePeekResponse | null>(null);
  queueLen = signal<QueueLengthResponse | null>(null);
  topics = signal<KafkaTopicsResponse | null>(null);
  events = signal<KafkaEventsResponse | null>(null);

  infoEntries = () => Object.entries(this.redisInfo() ?? {});

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) return;
      interval(5000)
        .pipe(startWith(0), takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.refresh());
    });
  }

  refresh() {
    this.api.redisInfo().subscribe({ next: (v) => this.redisInfo.set(v), error: () => {} });
    this.api.redisKeys().subscribe({ next: (v) => this.keys.set(v), error: () => {} });
    this.api.queuePeek().subscribe({ next: (v) => this.queue.set(v), error: () => {} });
    this.api.queueLength().subscribe({ next: (v) => this.queueLen.set(v), error: () => {} });
    this.api.kafkaTopics().subscribe({ next: (v) => this.topics.set(v), error: () => {} });
    this.api.kafkaRecentEvents().subscribe({ next: (v) => this.events.set(v), error: () => {} });
  }
}
