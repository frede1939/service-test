import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { TicketList } from '../ticket-list/ticket-list';
import { Pagination } from '../../shared/pagination/pagination';
import { Page, Ticket, TicketService } from '../../services/ticket-service';

/** Anzahl Seiten einer API-Antwort; 0, falls die API eine unbrauchbare size liefert. */
function seitenAnzahl(seite: Page<unknown>): number {
  return seite.size > 0 ? Math.ceil(seite.totalElements / seite.size) : 0;
}

/** Schlaue Komponente: holt die Daten und reicht sie an die dummen Komponenten weiter. */
@Component({
  selector: 'app-tickets-page',
  imports: [TicketList, Pagination, RouterLink],
  template: `
    <div class="toolbar">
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
      justify-content: flex-end;
    }
    .new {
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
  private readonly seitenWunsch = new Subject<number>();

  /** Die zuletzt geladene Seite, so wie die API sie liefert. Alles andere wird daraus abgeleitet. */
  protected readonly seite = signal<Page<Ticket> | null>(null);
  readonly fehler = signal(false);

  readonly tickets = computed(() => this.seite()?.content ?? []);
  readonly page = computed(() => this.seite()?.page ?? 0);
  readonly totalPages = computed(() => {
    const s = this.seite();
    return s ? seitenAnzahl(s) : 0;
  });

  constructor() {
    this.seitenWunsch
      .pipe(
        // Neuer Seitenwunsch bricht die noch laufende Anfrage ab: die zuletzt gewählte Seite gewinnt
        switchMap((page) =>
          this.service.list({ page }).pipe(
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

  protected load(page: number): void {
    this.fehler.set(false);
    this.seitenWunsch.next(page);
  }
}
