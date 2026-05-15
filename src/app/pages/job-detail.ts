import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiService } from '../api.service';
import { ALL_STATUSES, Job, JobStatus } from '../models';
import { StatusBadgeComponent } from '../components/status-badge';
import { NoticeComponent } from '../components/notice';

@Component({
  selector: 'app-job-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, StatusBadgeComponent, NoticeComponent],
  template: `
    <section class="space-y-6">
      <a routerLink="/jobs" class="text-sm text-indigo-600 hover:text-indigo-500">&larr; Back to jobs</a>

      <app-notice [message]="errorMsg()" kind="error" />
      <app-notice [message]="successMsg()" kind="success" />

      @if (loading()) {
        <p class="text-sm text-gray-500">Loading…</p>
      } @else if (job()) {
        <header class="flex items-start justify-between gap-3">
          <div>
            <h1 class="text-2xl font-semibold tracking-tight text-gray-900">
              Job #{{ job()!.id }}
            </h1>
            <p class="mt-1 text-sm text-gray-500 font-mono">type: {{ job()!.type }}</p>
          </div>
          <app-status-badge [status]="job()!.status" />
        </header>

        <!-- Info card -->
        <dl class="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 text-sm shadow-sm md:grid-cols-2">
          <div>
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Retry count</dt>
            <dd class="mt-1 text-gray-900">{{ job()!.retryCount }}</dd>
          </div>
          <div>
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Created at</dt>
            <dd class="mt-1 text-gray-900 font-mono">{{ job()!.createdAt }}</dd>
          </div>
          <div>
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Updated at</dt>
            <dd class="mt-1 text-gray-900 font-mono">{{ job()!.updatedAt }}</dd>
          </div>
          <div class="md:col-span-2">
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Payload</dt>
            <dd class="mt-1 whitespace-pre-wrap rounded bg-gray-50 p-2 font-mono text-xs text-gray-800">{{ job()!.payload || '(empty)' }}</dd>
          </div>
        </dl>

        <!-- Actions -->
        <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-900">Actions</h3>

          <!-- Status PATCH (worker simulator) -->
          <div class="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-700">Set status</label>
              <select
                class="mt-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                [value]="targetStatus()"
                (change)="targetStatus.set($any($event.target).value)"
              >
                @for (s of allStatuses; track s) {
                  <option [value]="s">{{ s }}</option>
                }
              </select>
            </div>
            <button
              type="button"
              [disabled]="busy()"
              (click)="patchStatus()"
              class="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >Patch status</button>

            <span class="mx-2 hidden h-8 w-px bg-gray-200 md:inline-block"></span>

            <button
              type="button"
              [disabled]="busy() || !canCancel()"
              (click)="cancel()"
              class="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-50"
            >Cancel</button>

            <button
              type="button"
              [disabled]="busy() || !canRetry()"
              (click)="retry()"
              class="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >Retry</button>

            <button
              type="button"
              [disabled]="busy()"
              (click)="del()"
              class="ml-auto rounded-md bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
            >Delete</button>
          </div>

          <p class="mt-3 text-xs text-gray-500">
            Tip: until the Worker Service exists, "Patch status" simulates the worker:
            QUEUED → PROCESSING → DONE (or FAILED, then Retry).
          </p>
        </div>
      }
    </section>
  `,
})
export class JobDetailComponent {
  private api = inject(ApiService);
  private router = inject(Router);

  protected readonly allStatuses = ALL_STATUSES;

  // Bound from the route param via withComponentInputBinding()
  id = input.required<string>();

  job = signal<Job | null>(null);
  loading = signal(true);
  busy = signal(false);
  successMsg = signal<string | null>(null);
  errorMsg = signal<string | null>(null);
  targetStatus = signal<JobStatus>('PROCESSING');

  canCancel = computed(() => {
    const s = this.job()?.status;
    return s === 'QUEUED' || s === 'PROCESSING';
  });
  canRetry = computed(() => this.job()?.status === 'FAILED');

  constructor() {
    queueMicrotask(() => this.load());
  }

  private numericId(): number {
    return Number(this.id());
  }

  load() {
    this.loading.set(true);
    this.api.getJob(this.numericId()).subscribe({
      next: (j) => {
        this.job.set(j);
        this.loading.set(false);
      },
      error: (e) => {
        this.errorMsg.set('Load failed: ' + (e?.error?.message ?? e?.message ?? 'unknown'));
        this.loading.set(false);
      },
    });
  }

  patchStatus() {
    this.run(() => this.api.updateStatus(this.numericId(), this.targetStatus()), 'status updated');
  }
  cancel() {
    this.run(() => this.api.cancel(this.numericId()), 'cancelled');
  }
  retry() {
    this.run(() => this.api.retry(this.numericId()), 'retried');
  }
  del() {
    this.busy.set(true);
    this.api.delete(this.numericId()).subscribe({
      next: () => this.router.navigate(['/jobs']),
      error: (e) => {
        this.busy.set(false);
        this.errorMsg.set('Delete failed: ' + (e?.error?.message ?? e?.message));
      },
    });
  }

  private run(call: () => ReturnType<typeof this.api.cancel>, label: string) {
    this.busy.set(true);
    this.successMsg.set(null);
    this.errorMsg.set(null);
    call().subscribe({
      next: (j) => {
        this.job.set(j);
        this.successMsg.set(`Job ${label}.`);
        this.busy.set(false);
      },
      error: (e) => {
        this.busy.set(false);
        this.errorMsg.set(`${label} failed: ` + (e?.error?.message ?? e?.message));
      },
    });
  }
}
