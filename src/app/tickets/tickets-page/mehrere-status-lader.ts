import { Observable, forkJoin, map, of } from 'rxjs';
import { ListOptions, Page, Ticket, TicketStatus } from '../../services/ticket-service';

export interface MehrErgebnis {
  /** Alle bisher geladenen Tickets in der richtigen Reihenfolge. */
  tickets: Ticket[];
  /** Gesamtzahl über alle gewählten Status. */
  total: number;
  mehrMoeglich: boolean;
}

interface Quelle {
  status: TicketStatus;
  /** Schon geladen, aber noch nicht angezeigt (in Server-Reihenfolge). */
  puffer: Ticket[];
  naechsteSeite: number;
  geladen: number;
  /** null, solange noch nichts geladen wurde. */
  total: number | null;
}

/**
 * Die API filtert nur nach einem Status. Für mehrere Status lädt diese Klasse jeden
 * Status einzeln und fügt die Listen in derselben Sortierung zusammen wie der Server.
 *
 * Jeder Aufruf von mehr() liefert den nächsten Block. Dafür braucht er höchstens eine
 * Anfrage pro Status: Hat jeder Puffer einen vollen Block (oder ist sein Status ausgeschöpft),
 * steht das nächste Ticket in jedem Fall schon in einem der Puffer.
 */
export class MehrereStatusLader {
  private readonly quellen: Quelle[];
  private readonly vergleich: (a: Ticket, b: Ticket) => number;
  private angezeigt: Ticket[] = [];
  private readonly angezeigtIds = new Set<number>();

  constructor(
    private readonly laden: (opts: ListOptions) => Observable<Page<Ticket>>,
    statusListe: TicketStatus[],
    private readonly basis: Pick<ListOptions, 'q' | 'sort'>,
    private readonly blockGroesse = 20,
  ) {
    this.quellen = statusListe.map((status) => ({ status, puffer: [], naechsteSeite: 0, geladen: 0, total: null }));
    this.vergleich = vergleicherFuer(basis.sort);
  }

  /** Lädt den nächsten Block. Der Zustand ändert sich erst, wenn alle Anfragen da sind (abbrechen ist also gefahrlos). */
  mehr(): Observable<MehrErgebnis> {
    const abrufe = this.quellen
      .filter((q) => q.puffer.length < this.blockGroesse && !ausgeschoepft(q))
      .map((q) =>
        this.laden({ ...this.basis, status: q.status, page: q.naechsteSeite, size: this.blockGroesse }).pipe(
          map((seite) => ({ q, seite })),
        ),
      );

    return (abrufe.length > 0 ? forkJoin(abrufe) : of([])).pipe(
      map((ergebnisse) => {
        for (const { q, seite } of ergebnisse) {
          q.puffer.push(...seite.content);
          q.naechsteSeite++;
          q.geladen += seite.content.length;
          // leere Seite: Status ist ausgeschöpft, auch wenn totalElements anderes behauptet
          q.total = seite.content.length === 0 ? q.geladen : seite.totalElements;
        }
        this.naechstenBlockUebernehmen();
        return this.ergebnis();
      }),
    );
  }

  private naechstenBlockUebernehmen(): void {
    let uebernommen = 0;
    while (uebernommen < this.blockGroesse) {
      // Ein leerer Puffer bei nicht ausgeschöpftem Status: das nächste Ticket ist noch unbekannt
      if (this.quellen.some((q) => q.puffer.length === 0 && !ausgeschoepft(q))) {
        break;
      }
      const kandidaten = this.quellen.filter((q) => q.puffer.length > 0);
      if (kandidaten.length === 0) {
        break;
      }
      const naechste = kandidaten.reduce((min, q) => (this.vergleich(q.puffer[0], min.puffer[0]) < 0 ? q : min));
      const ticket = naechste.puffer.shift()!;
      // Kommt beim Nachladen ein Ticket doppelt (Daten haben sich verschoben), nur einmal zeigen
      if (!this.angezeigtIds.has(ticket.id)) {
        this.angezeigtIds.add(ticket.id);
        this.angezeigt = [...this.angezeigt, ticket];
        uebernommen++;
      }
    }
  }

  private ergebnis(): MehrErgebnis {
    const total = this.quellen.reduce((summe, q) => summe + (q.total ?? 0), 0);
    const mehrMoeglich = this.quellen.some((q) => q.puffer.length > 0 || !ausgeschoepft(q));
    return { tickets: this.angezeigt, total, mehrMoeglich };
  }
}

function ausgeschoepft(q: Quelle): boolean {
  return q.total !== null && q.geladen >= q.total;
}

/** Vergleicht zwei Tickets so, wie der Server mit dem sort-Parameter sortiert (Standard: id aufsteigend). */
export function vergleicherFuer(sort: string | undefined): (a: Ticket, b: Ticket) => number {
  const [feld, richtung] = (sort || 'id').split(',') as [keyof Ticket, string | undefined];
  const faktor = richtung === 'desc' ? -1 : 1;
  return (a, b) => {
    const x = a[feld];
    const y = b[feld];
    if (typeof x === 'number' && typeof y === 'number') {
      return faktor * (x - y);
    }
    return faktor * String(x ?? '').localeCompare(String(y ?? ''), 'de');
  };
}
