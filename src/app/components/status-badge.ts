import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { JobStatus } from '../models';

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="classes()">{{ status() }}</span>`,
})
export class StatusBadgeComponent {
  status = input.required<JobStatus>();

  classes = computed(() => {
    const base =
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset';
    const palette: Record<JobStatus, string> = {
      QUEUED: 'bg-amber-50 text-amber-800 ring-amber-200',
      PROCESSING: 'bg-blue-50 text-blue-800 ring-blue-200',
      DONE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
      FAILED: 'bg-rose-50 text-rose-800 ring-rose-200',
      CANCELLED: 'bg-gray-100 text-gray-700 ring-gray-300',
    };
    return `${base} ${palette[this.status()]}`;
  });
}
