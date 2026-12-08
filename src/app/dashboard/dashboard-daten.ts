import { Observable, firstValueFrom, forkJoin, map } from 'rxjs';
import { ListOptions, Page, Ticket, TicketPriority, TicketStatus } from '../services/ticket-service';

export type Laden = (opts: ListOptions) => Observable<Page<Ticket>>;

export interface StatusZahlen {
  gesamt: number;
  OPEN: number;
  IN_PROGRESS: number;
  DONE: number;
}

export type PrioritaetsZahlen = Record<TicketPriority, number>;

/** Anzahl pro Status: je eine Anfrage mit size=1, die Zahl steht in totalElements. */
export function ladeStatusZahlen(laden: Laden): Observable<StatusZahlen> {
  const anzahl = (status?: TicketStatus) => laden({ size: 1, status }).pipe(map((s) => s.totalElements));
  return forkJoin({
    gesamt: anzahl(),
    OPEN: anzahl('OPEN'),
    IN_PROGRESS: anzahl('IN_PROGRESS'),
    DONE: anzahl('DONE'),
  });
}

/**
 * Anzahl pro Priorität innerhalb eines Status.
 *
 * Die API kann nicht nach Priorität filtern, aber danach sortieren. In der nach Priorität
 * sortierten Liste sucht eine Binärsuche die Stellen, an denen High in Middle und Middle
 * in Low übergeht. Das braucht rund log2(Seiten) Anfragen statt alle Tickets zu laden.
 */
export async function zaehleNachPrioritaet(
  laden: Laden,
  status: TicketStatus,
  total: number,
  seitenGroesse = 100,
): Promise<PrioritaetsZahlen> {
  const seiten = Math.ceil(total / seitenGroesse);
  const cache = new Map<number, Ticket[]>();

  const seite = async (i: number): Promise<Ticket[]> => {
    let inhalt = cache.get(i);
    if (!inhalt) {
      inhalt = (await firstValueFrom(laden({ status, sort: 'priority', size: seitenGroesse, page: i }))).content;
      cache.set(i, inhalt);
    }
    return inhalt;
  };

  /** Position des ersten Tickets mit Priorität > p (oder total, wenn es keins gibt). */
  const ersterIndexGroesser = async (p: number): Promise<number> => {
    let lo = 0;
    let hi = seiten;
    while (lo < hi) {
      const mitte = (lo + hi) >> 1;
      const inhalt = await seite(mitte);
      const letzte = inhalt.at(-1);
      if (letzte && letzte.priority > p) {
        hi = mitte;
      } else {
        lo = mitte + 1;
      }
    }
    if (lo >= seiten) {
      return total;
    }
    const index = (await seite(lo)).findIndex((t) => t.priority > p);
    return index < 0 ? total : lo * seitenGroesse + index;
  };

  // nacheinander, damit die zweite Suche schon geladene Seiten wiederverwendet
  const abMiddle = await ersterIndexGroesser(1);
  const abLow = await ersterIndexGroesser(2);
  return { 1: abMiddle, 2: abLow - abMiddle, 3: total - abLow };
}
