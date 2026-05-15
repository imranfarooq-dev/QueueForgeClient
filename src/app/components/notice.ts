import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message()) {
      <div [class]="classes()">{{ message() }}</div>
    }
  `,
})
export class NoticeComponent {
  message = input<string | null>(null);
  kind = input<'info' | 'success' | 'error'>('info');

  classes = computed(() => {
    const base = 'rounded-md p-3 text-sm border';
    const map = {
      info: 'bg-sky-50 text-sky-800 border-sky-200',
      success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      error: 'bg-rose-50 text-rose-800 border-rose-200',
    } as const;
    return `${base} ${map[this.kind()]}`;
  });
}
