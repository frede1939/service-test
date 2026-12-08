import { Component, DestroyRef, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { TicketStatus } from '../../services/ticket-service';

export interface TicketFilterWerte {
  q: string;
  status: TicketStatus | '';
  sort: string;
}

export const LEERER_FILTER: TicketFilterWerte = { q: '', status: '', sort: '' };

/** Wie lange nach dem letzten Tastendruck gesucht wird. */
const SUCH_VERZOEGERUNG_MS = 300;

/**
 * Dumme Komponente: zeigt Suche, Status-Filter und Sortierung an
 * und meldet jede Änderung per werteChange. Laden tut der Aufrufer.
 */
@Component({
  selector: 'app-ticket-filter',
  templateUrl: './ticket-filter.html',
  styleUrl: './ticket-filter.css',
})
export class TicketFilter {
  readonly werte = input.required<TicketFilterWerte>();
  readonly werteChange = output<TicketFilterWerte>();

  protected readonly statusOptionen: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
  protected readonly sortOptionen = [
    { wert: '', label: 'Standard (Nr. aufsteigend)' },
    { wert: 'createdAt,desc', label: 'Neueste zuerst' },
    { wert: 'createdAt', label: 'Älteste zuerst' },
    { wert: 'priority', label: 'Priorität: High zuerst' },
    { wert: 'priority,desc', label: 'Priorität: Low zuerst' },
    { wert: 'title', label: 'Titel A–Z' },
  ];

  protected readonly aktiv = computed(() => {
    const w = this.werte();
    return w.q !== '' || w.status !== '' || w.sort !== '';
  });

  private readonly suchfeld = viewChild.required<ElementRef<HTMLInputElement>>('suchfeld');
  private suchTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.suchTimer));
  }

  /** Beim Tippen: erst nach einer kurzen Pause suchen. */
  protected getippt(): void {
    clearTimeout(this.suchTimer);
    this.suchTimer = setTimeout(() => this.sucheUebernehmen(), SUCH_VERZOEGERUNG_MS);
  }

  /** Enter: sofort suchen. */
  protected sucheUebernehmen(): void {
    clearTimeout(this.suchTimer);
    this.melden({ q: this.suchfeld().nativeElement.value.trim() });
  }

  protected statusGewaehlt(status: string): void {
    this.melden({ status: status as TicketStatus | '' });
  }

  protected sortGewaehlt(sort: string): void {
    this.melden({ sort });
  }

  protected zuruecksetzen(): void {
    clearTimeout(this.suchTimer);
    this.suchfeld().nativeElement.value = '';
    this.melden(LEERER_FILTER);
  }

  private melden(aenderung: Partial<TicketFilterWerte>): void {
    const alt = this.werte();
    const neu = { ...alt, ...aenderung };
    if (neu.q !== alt.q || neu.status !== alt.status || neu.sort !== alt.sort) {
      this.werteChange.emit(neu);
    }
  }
}
