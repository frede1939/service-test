import { Component, computed, input } from '@angular/core';
import { TicketPriority, TicketStatus } from '../../services/ticket-service';

/** Anzeige der Prioritäten: in der API ist 1 die höchste, 3 die tiefste. */
const PRIORITAETEN: Record<TicketPriority, { label: string; css: string }> = {
  1: { label: 'High', css: 'high' },
  2: { label: 'Middle', css: 'middle' },
  3: { label: 'Low', css: 'low' },
};

const BADGE_STYLES = `
  :host {
    display: inline-block;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    font-size: 0.8rem;
    background: #eee;
    white-space: nowrap;
  }
`;

@Component({
  selector: 'app-status-badge',
  template: `{{ status() }}`,
  host: { '[class]': 'status()' },
  styles: [
    BADGE_STYLES,
    `
      :host(.OPEN) { background: #dbeafe; }
      :host(.IN_PROGRESS) { background: #fef3c7; }
      :host(.DONE) { background: #dcfce7; }
    `,
  ],
})
export class StatusBadge {
  readonly status = input.required<TicketStatus>();
}

@Component({
  selector: 'app-priority-badge',
  template: `{{ anzeige().label }}`,
  host: { '[class]': 'anzeige().css' },
  styles: [
    BADGE_STYLES,
    `
      :host { font-weight: 600; }
      :host(.high) { background: #fee2e2; color: #991b1b; }
      :host(.middle) { background: #ffedd5; color: #9a3412; }
      :host(.low) { background: #f1f5f9; color: #475569; }
    `,
  ],
})
export class PriorityBadge {
  readonly priority = input.required<TicketPriority>();

  /** Unbekannte Werte (falls die API je andere liefert) werden als Zahl ohne Farbe angezeigt. */
  protected readonly anzeige = computed(
    () => PRIORITAETEN[this.priority()] ?? { label: String(this.priority()), css: '' },
  );
}
