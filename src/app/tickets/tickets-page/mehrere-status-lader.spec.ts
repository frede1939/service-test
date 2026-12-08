import { Observable, firstValueFrom, of } from 'rxjs';
import { ListOptions, Page, Ticket, TicketStatus } from '../../services/ticket-service';
import { MehrereStatusLader, vergleicherFuer } from './mehrere-status-lader';

const ticket = (id: number, status: TicketStatus, extra: Partial<Ticket> = {}): Ticket => ({
  id, version: 1, title: `T${id}`, description: null, priority: 2, status, createdAt: '2026-01-01T00:00:00Z', assignee: null, ...extra,
});

/** Simuliert die API: filtert eine feste Liste nach status und blättert wie der Server. */
function fakeApi(alle: Ticket[]) {
  const aufrufe: ListOptions[] = [];
  const laden = (opts: ListOptions): Observable<Page<Ticket>> => {
    aufrufe.push(opts);
    const treffer = alle.filter((t) => t.status === opts.status).sort(vergleicherFuer(opts.sort));
    const page = opts.page ?? 0;
    const size = opts.size ?? 20;
    return of({ content: treffer.slice(page * size, (page + 1) * size), page, size, totalElements: treffer.length });
  };
  return { laden, aufrufe };
}

describe('MehrereStatusLader', () => {
  // ids 1..10 abwechselnd OPEN / IN_PROGRESS, dazu DONE-Tickets, die nie auftauchen dürfen
  const daten = [
    ...Array.from({ length: 10 }, (_, i) => ticket(i + 1, i % 2 === 0 ? 'OPEN' : 'IN_PROGRESS')),
    ticket(100, 'DONE'),
    ticket(101, 'DONE'),
  ];

  it('fügt die Status-Listen in Server-Reihenfolge zusammen und blättert blockweise', async () => {
    const api = fakeApi(daten);
    const lader = new MehrereStatusLader(api.laden, ['OPEN', 'IN_PROGRESS'], {}, 4);

    let e = await firstValueFrom(lader.mehr());
    expect(e.tickets.map((t) => t.id)).toEqual([1, 2, 3, 4]);
    expect(e.total).toBe(10);
    expect(e.mehrMoeglich).toBe(true);

    e = await firstValueFrom(lader.mehr());
    expect(e.tickets.map((t) => t.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    e = await firstValueFrom(lader.mehr());
    expect(e.tickets.map((t) => t.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(e.mehrMoeglich).toBe(false);
  });

  it('braucht pro Block höchstens eine Anfrage je Status und schickt q und sort mit', async () => {
    const api = fakeApi(daten);
    const lader = new MehrereStatusLader(api.laden, ['OPEN', 'IN_PROGRESS'], { q: 'x', sort: 'id' }, 4);

    await firstValueFrom(lader.mehr());
    expect(api.aufrufe).toEqual([
      { q: 'x', sort: 'id', status: 'OPEN', page: 0, size: 4 },
      { q: 'x', sort: 'id', status: 'IN_PROGRESS', page: 0, size: 4 },
    ]);

    await firstValueFrom(lader.mehr());
    expect(api.aufrufe.length).toBe(4);
  });

  it('hält die gewählte Sortierung ein, auch absteigend', async () => {
    const api = fakeApi([
      ticket(1, 'OPEN', { createdAt: '2026-01-05T00:00:00Z' }),
      ticket(2, 'IN_PROGRESS', { createdAt: '2026-01-09T00:00:00Z' }),
      ticket(3, 'OPEN', { createdAt: '2026-01-07T00:00:00Z' }),
      ticket(4, 'IN_PROGRESS', { createdAt: '2026-01-01T00:00:00Z' }),
    ]);
    const lader = new MehrereStatusLader(api.laden, ['OPEN', 'IN_PROGRESS'], { sort: 'createdAt,desc' }, 10);

    const e = await firstValueFrom(lader.mehr());
    expect(e.tickets.map((t) => t.id)).toEqual([2, 3, 1, 4]);
  });

  it('kommt mit ungleich langen Listen zurecht', async () => {
    const api = fakeApi([ticket(1, 'OPEN'), ...Array.from({ length: 6 }, (_, i) => ticket(i + 2, 'DONE'))]);
    const lader = new MehrereStatusLader(api.laden, ['OPEN', 'DONE'], {}, 3);

    expect((await firstValueFrom(lader.mehr())).tickets.map((t) => t.id)).toEqual([1, 2, 3]);
    expect((await firstValueFrom(lader.mehr())).tickets.map((t) => t.id)).toEqual([1, 2, 3, 4, 5, 6]);
    const e = await firstValueFrom(lader.mehr());
    expect(e.tickets.map((t) => t.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(e.mehrMoeglich).toBe(false);
  });

  it('zeigt ein Ticket nur einmal, wenn es beim Nachladen doppelt kommt', async () => {
    const laden = (opts: ListOptions): Observable<Page<Ticket>> => {
      // 2. Seite von OPEN liefert Ticket 1 noch einmal (z. B. weil inzwischen ein Ticket dazukam)
      const content = opts.status === 'OPEN' ? (opts.page === 0 ? [ticket(1, 'OPEN')] : [ticket(1, 'OPEN'), ticket(3, 'OPEN')]) : [];
      return of({ content, page: opts.page ?? 0, size: 1, totalElements: 3 });
    };
    const lader = new MehrereStatusLader(laden, ['OPEN', 'DONE'], {}, 1);

    await firstValueFrom(lader.mehr());
    const e = await firstValueFrom(lader.mehr());
    expect(e.tickets.map((t) => t.id)).toEqual([1, 3]);
  });
});
