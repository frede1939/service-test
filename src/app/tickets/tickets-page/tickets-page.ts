import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, map, switchMap } from 'rxjs';
import { TicketList } from '../ticket-list/ticket-list';
import { Pagination } from '../../shared/pagination/pagination';
import { Page, Ticket, TicketService, TicketStatus } from '../../services/ticket-service';
import { LEERER_FILTER, TicketFilter, TicketFilterWerte } from '../ticket-filter/ticket-filter';
import { MehrErgebnis, MehrereStatusLader } from './mehrere-status-lader';

/** Anzahl Seiten einer API-Antwort; 0, falls die API eine unbrauchbare size liefert. */
function seitenAnzahl(seite: Page<unknown>): number {
  return seite.size > 0 ? Math.ceil(seite.totalElements / seite.size) : 0;
}

/** Alle drei Status gewählt heisst dasselbe wie keiner: kein Filter. */
function effektiveStatus(status: TicketStatus[]): TicketStatus[] {
  return status.length === 3 ? [] : status;
}

/**
 * Was gerade angezeigt wird:
 * - seiten: die API filtert selbst (kein oder ein Status), normale Seitenleiste
 * - mehr: mehrere Status, im Browser zusammengeführt, mit „Mehr laden“
 */
type Ansicht = { art: 'seiten'; seite: Page<Ticket> } | { art: 'mehr'; ergebnis: MehrErgebnis };

/** Schlaue Komponente: holt die Daten und reicht sie an die dummen Komponenten weiter. */
@Component({
  selector: 'app-tickets-page',
  imports: [TicketList, Pagination, TicketFilter],
  template: `
    <aside class="seitenspalte">
      <app-ticket-filter [werte]="filter()" (werteChange)="filtern($event)" />
    </aside>

    <section class="hauptspalte">
      <header class="titelzeile">
        <h1>Tickets</h1>
        @if (ansicht(); as a) {
          <p class="summary">
            @if (a.art === 'mehr') {
              {{ tickets().length }} von {{ total() }} Tickets
            } @else {
              {{ total() }} Tickets
            }
          </p>
        }
      </header>

      @if (fehler()) {
        <p class="error" role="alert">Die Tickets konnten nicht geladen werden.</p>
      }
      <app-ticket-list [tickets]="tickets()" />
      @if (ansicht()?.art === 'mehr') {
        @if (mehrMoeglich()) {
          <button type="button" class="btn btn-sekundaer mehr" (click)="mehrLaden()" [disabled]="laedt()">
            {{ laedt() ? 'Lade …' : 'Mehr laden' }}
          </button>
        }
      } @else {
        <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="load($event)" />
      }
    </section>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 240px minmax(0, 1fr);
      gap: 2.5rem;
      align-items: start;
    }
    @media (max-width: 800px) {
      :host {
        grid-template-columns: minmax(0, 1fr);
        gap: 1.5rem;
      }
    }
    .hauptspalte {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .titelzeile {
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
    }
    h1 {
      font-size: 1.25rem;
      font-weight: 700;
    }
    .summary {
      margin: 0;
      color: var(--text-gedaempft);
    }
    .mehr {
      align-self: center;
      min-width: 12rem;
    }
    .error {
      margin: 0;
      padding: 0.75rem 1rem;
      border-left: 3px solid var(--rot);
      background: #fdf1f1;
      color: var(--rot);
    }
  `,
})
export class TicketsPage {
  private readonly service = inject(TicketService);
  /** Jede Anfrage (Seite, Filter, Mehr laden) läuft hier durch; eine neue bricht die laufende ab. */
  private readonly anfragen = new Subject<() => Observable<Ansicht>>();
  private lader: MehrereStatusLader | null = null;

  protected readonly ansicht = signal<Ansicht | null>(null);
  readonly fehler = signal(false);
  protected readonly laedt = signal(false);
  readonly filter = signal<TicketFilterWerte>(LEERER_FILTER);

  readonly tickets = computed(() => {
    const a = this.ansicht();
    return !a ? [] : a.art === 'seiten' ? a.seite.content : a.ergebnis.tickets;
  });
  readonly total = computed(() => {
    const a = this.ansicht();
    return !a ? 0 : a.art === 'seiten' ? a.seite.totalElements : a.ergebnis.total;
  });
  readonly page = computed(() => {
    const a = this.ansicht();
    return a?.art === 'seiten' ? a.seite.page : 0;
  });
  readonly totalPages = computed(() => {
    const a = this.ansicht();
    return a?.art === 'seiten' ? seitenAnzahl(a.seite) : 0;
  });
  protected readonly mehrMoeglich = computed(() => {
    const a = this.ansicht();
    return a?.art === 'mehr' && a.ergebnis.mehrMoeglich;
  });

  constructor() {
    this.anfragen
      .pipe(
        switchMap((anfrage) =>
          anfrage().pipe(
            catchError(() => {
              this.fehler.set(true);
              this.laedt.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((ansicht) => {
        this.laedt.set(false);
        if (ansicht.art === 'seiten') {
          const letzte = seitenAnzahl(ansicht.seite) - 1;
          if (ansicht.seite.page > letzte && letzte >= 0) {
            // Seite gibt es nicht mehr (z. B. Tickets gelöscht): auf die letzte gültige Seite springen
            this.load(letzte);
            return;
          }
        }
        this.ansicht.set(ansicht);
      });

    this.load(0);
  }

  /** Lädt eine Seite, wenn die API selbst filtern kann (kein oder ein Status). */
  protected load(page: number): void {
    const { q, sort } = this.filter();
    const [status] = effektiveStatus(this.filter().status);
    this.starten(() => this.service.list({ page, q, sort, status }).pipe(map((seite) => ({ art: 'seiten', seite }) as const)));
  }

  /** Hängt bei mehreren Status den nächsten Block an. */
  protected mehrLaden(): void {
    const lader = this.lader;
    if (lader) {
      this.starten(() => lader.mehr().pipe(map((ergebnis) => ({ art: 'mehr', ergebnis }) as const)));
    }
  }

  /** Neue Filter gelten ab Seite 1 bzw. ab dem ersten Block. */
  protected filtern(werte: TicketFilterWerte): void {
    this.filter.set(werte);
    const status = effektiveStatus(werte.status);
    if (status.length >= 2) {
      this.lader = new MehrereStatusLader((opts) => this.service.list(opts), status, { q: werte.q, sort: werte.sort });
      this.mehrLaden();
    } else {
      this.lader = null;
      this.load(0);
    }
  }

  private starten(anfrage: () => Observable<Ansicht>): void {
    this.fehler.set(false);
    this.laedt.set(true);
    this.anfragen.next(anfrage);
  }
}
