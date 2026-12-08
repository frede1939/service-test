import { firstValueFrom, of } from 'rxjs';
import { ListOptions, Ticket, TicketPriority, TicketStatus } from '../services/ticket-service';
import { ladeStatusZahlen, zaehleNachPrioritaet } from './dashboard-daten';

const ticket = (id: number, status: TicketStatus, priority: TicketPriority): Ticket => ({
  id, version: 1, title: `T${id}`, description: null, priority, status, createdAt: '2026-01-01T00:00:00Z', assignee: null,
});

/** Nachgebaute API: filtert nach status, sortiert nach priority, blättert wie der Server. */
function fakeApi(alle: Ticket[]) {
  const aufrufe: ListOptions[] = [];
  const laden = (opts: ListOptions) => {
    aufrufe.push(opts);
    let treffer = alle.filter((t) => !opts.status || t.status === opts.status);
    if (opts.sort === 'priority') {
      treffer = [...treffer].sort((a, b) => a.priority - b.priority);
    }
    const page = opts.page ?? 0;
    const size = opts.size ?? 20;
    return of({ content: treffer.slice(page * size, (page + 1) * size), page, size, totalElements: treffer.length });
  };
  return { laden, aufrufe };
}

function erzeuge(status: TicketStatus, high: number, middle: number, low: number, abId = 1): Ticket[] {
  const prios: TicketPriority[] = [...Array(high).fill(1), ...Array(middle).fill(2), ...Array(low).fill(3)];
  // gemischt anlegen, damit nur die Sortierung der API die Reihenfolge herstellt
  return prios.map((p, i) => ticket(abId + i, status, p)).sort((a, b) => (a.id * 7919) % 101 - (b.id * 7919) % 101);
}

describe('dashboard-daten', () => {
  it('zählt Tickets pro Status über totalElements', async () => {
    const api = fakeApi([...erzeuge('OPEN', 2, 1, 0), ...erzeuge('DONE', 1, 0, 0, 100)]);

    const zahlen = await firstValueFrom(ladeStatusZahlen(api.laden));

    expect(zahlen).toEqual({ gesamt: 4, OPEN: 3, IN_PROGRESS: 0, DONE: 1 });
    expect(api.aufrufe.every((a) => a.size === 1)).toBe(true);
  });

  it.each([
    [37, 112, 51],
    [0, 50, 0],
    [200, 0, 0],
    [0, 0, 7],
    [100, 100, 100], // Grenzen genau auf Seitengrenzen
  ])('zählt per Binärsuche High=%i, Middle=%i, Low=%i', async (high, middle, low) => {
    const api = fakeApi(erzeuge('OPEN', high, middle, low));
    const total = high + middle + low;

    const zahlen = await zaehleNachPrioritaet(api.laden, 'OPEN', total, 100);

    expect(zahlen).toEqual({ 1: high, 2: middle, 3: low });
  });

  it('braucht deutlich weniger Anfragen als alle Seiten zu laden', async () => {
    const api = fakeApi(erzeuge('OPEN', 900, 2300, 1400));

    await zaehleNachPrioritaet(api.laden, 'OPEN', 4600, 100);

    expect(api.aufrufe.length).toBeLessThanOrEqual(14); // statt 46 Seiten
    expect(api.aufrufe.every((a) => a.status === 'OPEN' && a.sort === 'priority')).toBe(true);
  });

  it('liefert lauter Nullen ohne Anfrage, wenn der Status leer ist', async () => {
    const api = fakeApi([]);

    expect(await zaehleNachPrioritaet(api.laden, 'OPEN', 0)).toEqual({ 1: 0, 2: 0, 3: 0 });
    expect(api.aufrufe.length).toBe(0);
  });
});
