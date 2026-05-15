import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ApiService } from '../api.service';
import { ALL_STATUSES, Job, JobStatus, PageResponse } from '../models';
import { StatusBadgeComponent } from '../components/status-badge';
import { NoticeComponent } from '../components/notice';

@Component({
  selector: 'app-jobs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StatusBadgeComponent, NoticeComponent],
  template: `
    <section class="space-y-6">
      <header>
        <h1 class="text-2xl font-semibold tracking-tight text-gray-900">Jobs</h1>
        <p class="mt-1 text-sm text-gray-500">
          Producer side: create jobs, browse them, drill into one for actions.
        </p>
      </header>

      <!-- Create form -->
      <form
        [formGroup]="createForm"
        (ngSubmit)="create()"
        class="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-[160px_1fr_auto]"
      >
        <div>
          <label class="block text-xs font-medium text-gray-700">Type</label>
          <input
            type="text"
            formControlName="type"
            placeholder="EMAIL"
            class="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700">Payload (JSON string)</label>
          <input
            type="text"
            formControlName="payload"
            placeholder='{"to":"a@x.com"}'
            class="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 font-mono text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
          />
        </div>
        <div class="flex items-end">
          <button
            type="submit"
            [disabled]="createForm.invalid || creating()"
            class="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {{ creating() ? 'Creating…' : 'Create job' }}
          </button>
        </div>
      </form>

      <app-notice [message]="successMsg()" kind="success" />
      <app-notice [message]="errorMsg()" kind="error" />

      <!-- Filters + pagination controls -->
      <div class="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <div>
          <label class="block text-xs font-medium text-gray-700">Status</label>
          <select
            class="mt-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            [value]="filterStatus() ?? ''"
            (change)="setStatus($any($event.target).value || null)"
          >
            <option value="">(any)</option>
            @for (s of allStatuses; track s) {
              <option [value]="s">{{ s }}</option>
            }
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700">Type</label>
          <input
            type="text"
            class="mt-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            placeholder="EMAIL"
            [value]="filterType() ?? ''"
            (change)="setType($any($event.target).value || null)"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700">Page size</label>
          <select
            class="mt-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            [value]="pageSize()"
            (change)="setSize(+$any($event.target).value)"
          >
            <option [value]="10">10</option>
            <option [value]="20">20</option>
            <option [value]="50">50</option>
          </select>
        </div>
        <div class="ml-auto flex items-center gap-2">
          <button
            type="button"
            class="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm hover:bg-gray-50"
            [disabled]="page() === 0"
            (click)="prevPage()"
          >
            ← Prev
          </button>
          <span class="text-sm text-gray-600">
            Page {{ page() + 1 }} / {{ pageData()?.totalPages || 1 }}
          </span>
          <button
            type="button"
            class="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm hover:bg-gray-50"
            [disabled]="!!pageData()?.last"
            (click)="nextPage()"
          >
            Next →
          </button>
          <button
            type="button"
            class="ml-2 rounded-md bg-gray-900 px-2 py-1.5 text-sm text-white hover:bg-gray-700"
            (click)="reload()"
          >
            Refresh
          </button>
        </div>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table class="min-w-full divide-y divide-gray-200 text-sm">
          <thead class="bg-gray-50">
            <tr class="text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
              <th class="px-3 py-2">ID</th>
              <th class="px-3 py-2">Type</th>
              <th class="px-3 py-2">Status</th>
              <th class="px-3 py-2">Retries</th>
              <th class="px-3 py-2">Created</th>
              <th class="px-3 py-2">Updated</th>
              <th class="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            @if (loading()) {
              <tr><td colspan="7" class="px-3 py-6 text-center text-gray-500">Loading…</td></tr>
            } @else if ((pageData()?.content ?? []).length === 0) {
              <tr><td colspan="7" class="px-3 py-6 text-center text-gray-500">No jobs match the current filter.</td></tr>
            } @else {
              @for (j of pageData()?.content ?? []; track j.id) {
                <tr class="hover:bg-gray-50">
                  <td class="px-3 py-2 font-mono">{{ j.id }}</td>
                  <td class="px-3 py-2 font-mono text-gray-700">{{ j.type }}</td>
                  <td class="px-3 py-2"><app-status-badge [status]="j.status" /></td>
                  <td class="px-3 py-2 text-center">{{ j.retryCount }}</td>
                  <td class="px-3 py-2 text-gray-500">{{ j.createdAt }}</td>
                  <td class="px-3 py-2 text-gray-500">{{ j.updatedAt }}</td>
                  <td class="px-3 py-2 text-right">
                    <a
                      [routerLink]="['/jobs', j.id]"
                      class="text-indigo-600 hover:text-indigo-500"
                    >Open</a>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class JobsComponent {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);

  protected readonly allStatuses = ALL_STATUSES;

  filterStatus = signal<JobStatus | null>(null);
  filterType = signal<string | null>(null);
  page = signal(0);
  pageSize = signal(20);

  loading = signal(false);
  creating = signal(false);
  pageData = signal<PageResponse<Job> | null>(null);
  successMsg = signal<string | null>(null);
  errorMsg = signal<string | null>(null);

  readonly createForm = this.fb.nonNullable.group({
    type: ['EMAIL', [Validators.required]],
    payload: ['{"to":"abdul@libertysupply.com"}'],
  });

  readonly currentQuery = computed(() => ({
    status: this.filterStatus(),
    type: this.filterType(),
    page: this.page(),
    size: this.pageSize(),
    sort: 'id,desc' as const,
  }));

  constructor() {
    this.reload();
  }

  reload() {
    this.loading.set(true);
    this.errorMsg.set(null);
    this.api.listJobs(this.currentQuery()).subscribe({
      next: (r) => {
        this.pageData.set(r);
        this.loading.set(false);
      },
      error: (e) => {
        this.errorMsg.set('Failed to load jobs: ' + (e?.error?.message ?? e?.message ?? 'unknown'));
        this.loading.set(false);
      },
    });
  }

  create() {
    if (this.createForm.invalid) return;
    this.creating.set(true);
    this.successMsg.set(null);
    this.errorMsg.set(null);
    const v = this.createForm.getRawValue();
    this.api.createJob({ type: v.type, payload: v.payload }).subscribe({
      next: (j) => {
        this.successMsg.set(`Created job #${j.id}`);
        this.creating.set(false);
        this.reload();
      },
      error: (e) => {
        this.creating.set(false);
        const detail = (e?.error?.details ?? []).join(', ');
        this.errorMsg.set('Create failed: ' + (e?.error?.message ?? e?.message) + (detail ? ' — ' + detail : ''));
      },
    });
  }

  setStatus(s: JobStatus | null) {
    this.filterStatus.set(s);
    this.page.set(0);
    this.reload();
  }
  setType(t: string | null) {
    this.filterType.set(t);
    this.page.set(0);
    this.reload();
  }
  setSize(n: number) {
    this.pageSize.set(n);
    this.page.set(0);
    this.reload();
  }
  prevPage() {
    if (this.page() > 0) {
      this.page.update((p) => p - 1);
      this.reload();
    }
  }
  nextPage() {
    if (!this.pageData()?.last) {
      this.page.update((p) => p + 1);
      this.reload();
    }
  }
}
