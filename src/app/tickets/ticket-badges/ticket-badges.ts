import { Component, computed, input } from '@angular/core';
import { TicketPriority, TicketStatus } from '../../services/ticket-service';

/** Anzeige der Prioritäten: in der API ist 1 die höchste, 3 die tiefste. */
const PRIORITAETEN: Record<TicketPriority, { label: string; css: string }> = {
  1: { label: 'High', css: 'high' },
  2: { label: 'Middle', css: 'middle' },
  3: { label: 'Low', css: 'low' },
};

// Kleine, kantige Kennzeichen mit dünnem Rahmen
const BADGE_STYLES = `
  :host {
    display: inline-block;
    padding: 0.05rem 0.4rem;
    border: 1px solid #c4c4c4;
    border-radius: var(--radius, 2px);
    background: #fff;
    font-size: 0.75rem;
    font-weight: 500;
    letter-spacing: 0.02em;
    line-height: 1.5;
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
      :host(.OPEN) { border-color: #3b82c4; color: #1f5f99; background: #eef5fb; }
      :host(.IN_PROGRESS) { border-color: #e0a100; color: #8a5a00; background: #fff8e6; }
      :host(.DONE) { border-color: #2f9e5a; color: #1d6b3b; background: #effaf3; }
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
      :host { font-weight: 700; }
      :host(.high) { border-color: var(--rot, #c0262d); background: var(--rot, #c0262d); color: #fff; }
      :host(.middle) { border-color: #e07a00; color: #a35400; background: #fff4e8; }
      :host(.low) { border-color: #c4c4c4; color: #5c5c5c; background: #fff; }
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
