import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpRequest } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DashboardPage } from './dashboard-page';
import { Ticket, TicketPriority, TicketStatus } from '../services/ticket-service';

describe('DashboardPage', () => {
  let fixture: ComponentFixture<DashboardPage>;
  let http: HttpTestingController;

  const ticket = (id: number, status: TicketStatus, priority: TicketPriority, createdAt = '2025-05-01T08:00:00Z'): Ticket => ({
    id, version: 1, title: `Ticket ${id}`, description: null, priority, status, createdAt, assignee: null,
  });

  /** Bestand: OPEN 6 (High 2, Middle 3, Low 1), IN_PROGRESS 3 (High 1, Low 2), DONE 1. */
  const bestand: Ticket[] = [
    ticket(1, 'OPEN', 1), ticket(2, 'OPEN', 1), ticket(3, 'OPEN', 2), ticket(4, 'OPEN', 2), ticket(5, 'OPEN', 2), ticket(6, 'OPEN', 3),
    ticket(7, 'IN_PROGRESS', 1), ticket(8, 'IN_PROGRESS', 3), ticket(9, 'IN_PROGRESS', 3),
    ticket(10, 'DONE', 2, '2026-12-01T10:00:00Z'),
  ];

  /** Lässt Effekte und Promises laufen, damit die Komponente ihre nächsten Anfragen abschickt. */
  async function weiterlaufen(): Promise<void> {
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
  }

  /**
   * Beantwortet alle offenen Anfragen wie die echte API, bis keine mehr kommen.
   * (Nicht vorher auf whenStable warten: das wartet selbst auf die offenen Anfragen.)
   */
  async function apiBeantworten(): Promise<void> {
    for (let runde = 0; runde < 50; runde++) {
      await weiterlaufen();
      const offen: TestRequest[] = http.match(() => true);
      if (offen.length === 0) {
        if (fixture.isStable()) {
          await fixture.whenStable();
          return;
        }
        continue; // es läuft noch etwas (z. B. die Prioritätssuche startet gleich)
      }
      for (const req of offen) {
        req.flush(antwort(req.request));
      }
    }
    throw new Error('Die Komponente hört nicht auf, Anfragen zu schicken');
  }

  function antwort(req: HttpRequest<unknown>) {
    const p = req.params;
    let treffer = bestand.filter((t) => !p.get('status') || t.status === p.get('status'));
    const sort = p.get('sort');
    if (sort === 'priority') treffer = [...treffer].sort((a, b) => a.priority - b.priority);
    if (sort === 'createdAt') treffer = [...treffer].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (sort === 'createdAt,desc') treffer = [...treffer].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const page = Number(p.get('page') ?? 0);
    const size = Number(p.get('size') ?? 20);
    return { content: treffer.slice(page * size, (page + 1) * size), page, size, totalElements: treffer.length };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(DashboardPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const kpi = (name: string) => el().querySelector(`[data-kpi="${name}"]`)?.textContent?.trim();

  it('zeigt die Anzahl pro Status und gesamt', async () => {
    await apiBeantworten();

    expect(kpi('OPEN')).toBe('6');
    expect(kpi('IN_PROGRESS')).toBe('3');
    expect(kpi('DONE')).toBe('1');
    expect(kpi('gesamt')).toBe('10');
  });

  it('verlinkt jede Kachel auf die passend gefilterte Ticketliste', async () => {
    await apiBeantworten();

    const ziel = (name: string) => el().querySelector(`[data-kpi="${name}"]`)?.closest('a')?.getAttribute('href');
    expect(ziel('OPEN')).toBe('/?status=OPEN');
    expect(ziel('IN_PROGRESS')).toBe('/?status=IN_PROGRESS');
    expect(ziel('DONE')).toBe('/?status=DONE');
    expect(ziel('gesamt')).toBe('/');
    expect(ziel('dringend')).toBe('/?status=OPEN&sort=priority');
  });

  it('zählt dringende offene Tickets (OPEN mit High)', async () => {
    await apiBeantworten();

    expect(kpi('dringend')).toBe('2');
  });

  it('zeigt Statusverteilung und Erledigungsquote', async () => {
    await apiBeantworten();

    const bloecke = [...el().querySelectorAll('.segmentbalken .block')];
    expect(bloecke.map((b) => b.querySelector('.block-text')?.textContent?.trim())).toEqual(['60 %', '30 %', '10 %']);
    expect(el().querySelector('.meter')?.getAttribute('aria-valuenow')).toBe('10');
  });

  it('zeigt unerledigte Tickets nach Priorität, aufgeteilt nach Status', async () => {
    await apiBeantworten();

    const zeilen = [...el().querySelectorAll('.balkenzeile')];
    expect(zeilen.map((z) => z.querySelector('.balken-name')?.textContent?.trim())).toEqual(['High', 'Middle', 'Low']);
    expect(zeilen.map((z) => z.querySelector('.balken-wert')?.textContent?.trim())).toEqual(['3', '3', '3']);
    expect(zeilen[0].getAttribute('aria-label')).toContain('2 OPEN und 1 IN_PROGRESS');
  });

  it('listet die ältesten offenen und die neuesten Tickets', async () => {
    await apiBeantworten();

    const listen = el().querySelectorAll('.ticketliste');
    expect(listen[0].querySelectorAll('li').length).toBe(5);
    expect(listen[0].textContent).not.toContain('Ticket 10'); // DONE gehört nicht zu den offenen
    expect(listen[1].querySelector('li a')?.textContent).toContain('Ticket 10'); // neuestes zuerst
  });

  it('zeigt die Kennzahlen, auch wenn die Prioritätssuche scheitert', async () => {
    for (let runde = 0; runde < 50; runde++) {
      await weiterlaufen();
      const offen = http.match(() => true);
      if (offen.length === 0 && fixture.isStable()) break;
      for (const req of offen) {
        if (req.request.params.get('sort') === 'priority') {
          req.flush(null, { status: 500, statusText: 'Server Error' });
        } else if (!req.cancelled) {
          req.flush(antwort(req.request));
        }
      }
    }
    await fixture.whenStable();

    expect(kpi('OPEN')).toBe('6');
    expect(kpi('dringend')).toBe('–');
    expect(el().textContent).toContain('Die Prioritäten konnten nicht berechnet werden');
  });

  it('zeigt eine Fehlermeldung, wenn die Kennzahlen nicht laden', async () => {
    await weiterlaufen();
    for (const req of http.match(() => true)) {
      // der erste Fehler bricht die übrigen Kennzahl-Anfragen ab (forkJoin)
      if (!req.cancelled) {
        req.flush(null, { status: 503, statusText: 'Service Unavailable' });
      }
    }
    await fixture.whenStable();

    expect(el().querySelector('.error')?.textContent).toContain('Kennzahlen konnten nicht geladen');
  });
});
