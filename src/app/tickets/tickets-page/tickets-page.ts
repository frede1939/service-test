import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { TicketList } from '../ticket-list/ticket-list';
import { Pagination } from '../../shared/pagination/pagination';
import { ListOptions, Page, Ticket, TicketService } from '../../services/ticket-service';
import { LEERER_FILTER, TicketFilter, TicketFilterWerte } from '../ticket-filter/ticket-filter';

/** Anzahl Seiten einer API-Antwort; 0, falls die API eine unbrauchbare size liefert. */
function seitenAnzahl(seite: Page<unknown>): number {
  return seite.size > 0 ? Math.ceil(seite.totalElements / seite.size) : 0;
}

/** Schlaue Komponente: holt die Daten und reicht sie an die dummen Komponenten weiter. */
@Component({
  selector: 'app-tickets-page',
  imports: [TicketList, Pagination, RouterLink, TicketFilter],
  template: `
    <div class="toolbar">
      <app-ticket-filter class="filter" [werte]="filter()" (werteChange)="filtern($event)" />
      <a routerLink="/tickets/neu" class="new">+ Neues Ticket</a>
    </div>
    @if (fehler()) {
      <p class="error" role="alert">Die Tickets konnten nicht geladen werden.</p>
    }
    <app-ticket-list [tickets]="tickets()" />
    <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="load($event)" />
    @if (seite(); as s) {
      <p class="summary">{{ s.totalElements }} Tickets</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 960px;
      margin: 2rem auto;
      padding: 0 1rem;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 0.5rem 1rem;
    }
    .filter {
      flex: 1 1 32rem;
    }
    .new {
      white-space: nowrap;
      padding: 0.5rem 1rem;
      border-radius: 6px;
      background: #2563eb;
      color: #fff;
      text-decoration: none;
    }
    .new:hover {
      background: #1d4ed8;
    }
    .summary {
      margin: 0;
      text-align: center;
      color: #666;
    }
    .error {
      margin: 0;
      color: #b91c1c;
    }
  `,
})
export class TicketsPage {
  private readonly service = inject(TicketService);
  private readonly anfragen = new Subject<ListOptions>();

  /** Die zuletzt geladene Seite, so wie die API sie liefert. Alles andere wird daraus abgeleitet. */
  protected readonly seite = signal<Page<Ticket> | null>(null);
  readonly fehler = signal(false);
  readonly filter = signal<TicketFilterWerte>(LEERER_FILTER);

  readonly tickets = computed(() => this.seite()?.content ?? []);
  readonly page = computed(() => this.seite()?.page ?? 0);
  readonly totalPages = computed(() => {
    const s = this.seite();
    return s ? seitenAnzahl(s) : 0;
  });

  constructor() {
    this.anfragen
      .pipe(
        // Neue Anfrage (Seite oder Filter) bricht die laufende ab: die letzte Wahl gewinnt
        switchMap((opts) =>
          this.service.list(opts).pipe(
            catchError(() => {
              this.fehler.set(true);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((seite) => {
        const letzte = seitenAnzahl(seite) - 1;
        if (seite.page > letzte && letzte >= 0) {
          // Seite gibt es nicht mehr (z. B. Tickets gelöscht): auf die letzte gültige Seite springen
          this.load(letzte);
          return;
        }
        this.seite.set(seite);
      });

    this.load(0);
  }

  /** Lädt die gewünschte Seite mit den aktuellen Filtern. */
  protected load(page: number): void {
    const { q, status, sort } = this.filter();
    this.fehler.set(false);
    this.anfragen.next({ page, q, status: status || undefined, sort });
  }

  /** Neue Filter gelten ab Seite 1. */
  protected filtern(werte: TicketFilterWerte): void {
    this.filter.set(werte);
    this.load(0);
  }
}
