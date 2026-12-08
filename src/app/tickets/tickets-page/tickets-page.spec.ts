import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { TicketsPage } from './tickets-page';
import { TicketFilter } from '../ticket-filter/ticket-filter';

describe('TicketsPage', () => {
  let fixture: ComponentFixture<TicketsPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TicketsPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TicketsPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Filter und Seite laufen über die URL: erst die Navigation abwarten, dann kommt die Anfrage. */
  async function navigiert(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r));
    }
  }

  it('lädt die Tickets mit page=0&size=20 und reicht sie an die TicketList weiter', async () => {
    const req = http.expectOne(
      (r) => r.url.endsWith('/tickets') && r.params.get('page') === '0' && r.params.get('size') === '20',
    );
    req.flush({
      content: [
        { id: 1, version: 1, title: 'Drucker defekt', description: null, priority: 2, status: 'OPEN', createdAt: '2026-10-13T08:00:00Z', assignee: null },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.tickets().length).toBe(1);
    expect((fixture.nativeElement as HTMLElement).querySelector('app-ticket-list tbody')?.textContent).toContain('Drucker defekt');
  });

  it('lädt beim Klick auf eine Seitenzahl die gewählte Seite', async () => {
    const leereSeite = (page: number) => ({ content: [], page, size: 20, totalElements: 100 });
    http.expectOne((r) => r.params.get('page') === '0').flush(leereSeite(0));
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const seite3 = [...el.querySelectorAll<HTMLButtonElement>('app-pagination .page')].find(
      (b) => b.textContent?.trim() === '3',
    );
    seite3!.click();
    await navigiert();

    http.expectOne((r) => r.params.get('page') === '2' && r.params.get('size') === '20').flush(leereSeite(2));
    await fixture.whenStable();

    expect(fixture.componentInstance.page()).toBe(2);
    expect(el.querySelector('app-pagination .active')?.textContent?.trim()).toBe('3');
  });

  describe('Suche und Filter', () => {
    const seite = (page: number, totalElements = 100) => ({ content: [], page, size: 20, totalElements });
    const filterKomponente = () => fixture.debugElement.query(By.directive(TicketFilter)).componentInstance as TicketFilter;

    it('lädt mit neuen Filtern wieder ab Seite 1 und schickt q, status und sort mit', async () => {
      http.expectOne((r) => r.params.get('page') === '0').flush(seite(0));
      await fixture.whenStable();

      filterKomponente().werteChange.emit({ q: 'drucker', status: ['DONE'], sort: 'createdAt,desc' });

      await navigiert();

      const req = http.expectOne((r) => r.url.endsWith('/tickets'));
      expect(req.request.params.get('page')).toBe('0');
      expect(req.request.params.get('q')).toBe('drucker');
      expect(req.request.params.get('status')).toBe('DONE');
      expect(req.request.params.get('sort')).toBe('createdAt,desc');
      req.flush(seite(0, 79));
      await fixture.whenStable();

      expect((fixture.nativeElement as HTMLElement).querySelector('.summary')?.textContent).toContain('79 Tickets');
    });

    it('behält die Filter beim Blättern', async () => {
      http.expectOne((r) => r.params.get('page') === '0').flush(seite(0));
      await fixture.whenStable();
      filterKomponente().werteChange.emit({ q: 'drucker', status: [], sort: '' });
      await navigiert();
      http.expectOne((r) => r.params.get('q') === 'drucker').flush(seite(0));
      await fixture.whenStable();

      const seite2 = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-pagination .page')].find(
        (b) => b.textContent?.trim() === '2',
      );
      seite2!.click();
      await navigiert();

      const req = http.expectOne((r) => r.params.get('page') === '1');
      expect(req.request.params.get('q')).toBe('drucker');
      expect(req.request.params.has('status')).toBe(false);
      req.flush(seite(1));
    });

    it('behandelt alle drei Status wie keinen Filter', async () => {
      http.expectOne((r) => r.params.get('page') === '0').flush(seite(0));
      await fixture.whenStable();

      filterKomponente().werteChange.emit({ q: '', status: ['OPEN', 'IN_PROGRESS', 'DONE'], sort: '' });

      await navigiert();

      const req = http.expectOne((r) => r.url.endsWith('/tickets'));
      expect(req.request.params.has('status')).toBe(false);
      req.flush(seite(0));
    });
  });

  describe('Mehrere Status', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const filterKomponente = () => fixture.debugElement.query(By.directive(TicketFilter)).componentInstance as TicketFilter;
    const t = (id: number, status: 'OPEN' | 'IN_PROGRESS') => ({
      id, version: 1, title: `Ticket ${id}`, description: null, priority: 2, status, createdAt: '2026-01-01T00:00:00Z', assignee: null,
    });
    /** Antwort für einen Status: 20 Tickets mit den angegebenen ids. */
    const block = (status: 'OPEN' | 'IN_PROGRESS', ids: number[], page: number, total: number) => ({
      content: ids.map((id) => t(id, status)), page, size: 20, totalElements: total,
    });
    const ungerade = (ab: number) => Array.from({ length: 20 }, (_, i) => ab + 2 * i);

    async function zweiStatusWaehlen(): Promise<void> {
      http.expectOne((r) => !r.params.has('status')).flush({ content: [], page: 0, size: 20, totalElements: 100 });
      await fixture.whenStable();
      filterKomponente().werteChange.emit({ q: 'drucker', status: ['OPEN', 'IN_PROGRESS'], sort: '' });
      await navigiert();
    }

    it('lädt beide Status einzeln, führt sie zusammen und ersetzt die Seitenleiste durch „Mehr laden“', async () => {
      await zweiStatusWaehlen();

      const open = http.expectOne((r) => r.params.get('status') === 'OPEN');
      const inProgress = http.expectOne((r) => r.params.get('status') === 'IN_PROGRESS');
      expect(open.request.params.get('q')).toBe('drucker');
      expect(open.request.params.get('page')).toBe('0');
      open.flush(block('OPEN', ungerade(1), 0, 50)); // ids 1, 3, 5, …
      inProgress.flush(block('IN_PROGRESS', ungerade(2), 0, 30)); // ids 2, 4, 6, …
      await fixture.whenStable();

      expect(fixture.componentInstance.tickets().map((x) => x.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
      expect(el().querySelector('app-pagination')).toBeNull();
      expect(el().querySelector('.mehr')?.textContent).toContain('Mehr laden');
      expect(el().querySelector('.summary')?.textContent).toContain('20 von 80 Tickets');
    });

    it('„Mehr laden“ hängt den nächsten Block an und lädt nur nach, was fehlt', async () => {
      await zweiStatusWaehlen();
      http.expectOne((r) => r.params.get('status') === 'OPEN').flush(block('OPEN', ungerade(1), 0, 50));
      http.expectOne((r) => r.params.get('status') === 'IN_PROGRESS').flush(block('IN_PROGRESS', ungerade(2), 0, 30));
      await fixture.whenStable();

      (el().querySelector('.mehr') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(el().querySelector('.mehr')?.textContent).toContain('Lade');

      // je 10 sind noch im Puffer, also wird von beiden Status die 2. Seite geholt
      http.expectOne((r) => r.params.get('status') === 'OPEN' && r.params.get('page') === '1').flush(block('OPEN', ungerade(41), 1, 50));
      http.expectOne((r) => r.params.get('status') === 'IN_PROGRESS' && r.params.get('page') === '1').flush(block('IN_PROGRESS', ungerade(42), 1, 30));
      await fixture.whenStable();

      expect(fixture.componentInstance.tickets().map((x) => x.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
      expect(el().querySelector('.summary')?.textContent).toContain('40 von 80 Tickets');
    });

    it('zurück zu einem Status bringt die Seitenleiste wieder', async () => {
      await zweiStatusWaehlen();
      http.expectOne((r) => r.params.get('status') === 'OPEN').flush(block('OPEN', ungerade(1), 0, 50));
      http.expectOne((r) => r.params.get('status') === 'IN_PROGRESS').flush(block('IN_PROGRESS', ungerade(2), 0, 30));
      await fixture.whenStable();

      filterKomponente().werteChange.emit({ q: '', status: ['OPEN'], sort: '' });

      await navigiert();
      http.expectOne((r) => r.params.get('status') === 'OPEN' && r.params.get('page') === '0').flush(block('OPEN', ungerade(1), 0, 50));
      await fixture.whenStable();

      expect(el().querySelector('.mehr')).toBeNull();
      expect(el().querySelector('app-pagination nav')).not.toBeNull();
      expect(el().querySelector('.summary')?.textContent).toContain('50 Tickets');
    });
  });

  describe('Robustheit', () => {
    const seite = (page: number, totalElements = 100, size = 20) => ({ content: [], page, size, totalElements });
    const el = () => fixture.nativeElement as HTMLElement;

    function klickeSeite(label: string): void {
      const button = [...el().querySelectorAll<HTMLButtonElement>('app-pagination .page')].find(
        (b) => b.textContent?.trim() === label,
      );
      button!.click();
    }

    async function ersteSeiteLaden(): Promise<void> {
      http.expectOne((r) => r.params.get('page') === '0').flush(seite(0));
      await fixture.whenStable();
    }

    it('bricht die alte Anfrage ab, wenn schnell eine andere Seite gewählt wird', async () => {
      await ersteSeiteLaden();

      klickeSeite('3');

      await navigiert();
      klickeSeite('4');
      await navigiert();

      const alt = http.expectOne((r) => r.params.get('page') === '2');
      const neu = http.expectOne((r) => r.params.get('page') === '3');
      expect(alt.cancelled).toBe(true);

      neu.flush(seite(3));
      await fixture.whenStable();
      expect(fixture.componentInstance.page()).toBe(3);
    });

    it('zeigt eine Fehlermeldung und erholt sich beim nächsten Versuch', async () => {
      await ersteSeiteLaden();

      klickeSeite('4');

      await navigiert();
      http.expectOne((r) => r.params.get('page') === '3').flush(null, { status: 500, statusText: 'Server Error' });
      await fixture.whenStable();
      expect(el().querySelector('.error')?.textContent).toContain('nicht geladen');
      expect(fixture.componentInstance.page()).toBe(0);

      klickeSeite('4');

      await navigiert();
      http.expectOne((r) => r.params.get('page') === '3').flush(seite(3));
      await fixture.whenStable();
      expect(el().querySelector('.error')).toBeNull();
      expect(fixture.componentInstance.page()).toBe(3);
    });

    it('springt auf die letzte gültige Seite, wenn die gewählte nicht mehr existiert', async () => {
      await ersteSeiteLaden();

      klickeSeite('5');

      await navigiert();
      // inzwischen gibt es nur noch 60 Tickets = 3 Seiten
      http.expectOne((r) => r.params.get('page') === '4').flush(seite(4, 60));
      await navigiert();
      http.expectOne((r) => r.params.get('page') === '2').flush(seite(2, 60));
      await fixture.whenStable();

      expect(fixture.componentInstance.page()).toBe(2);
      expect(fixture.componentInstance.totalPages()).toBe(3);
    });

    it('verkraftet size=0 in der Antwort ohne kaputte Seitenleiste', async () => {
      http.expectOne((r) => r.params.get('page') === '0').flush(seite(0, 5, 0));
      await fixture.whenStable();

      expect(fixture.componentInstance.totalPages()).toBe(0);
      expect(el().querySelector('app-pagination nav')).toBeNull();
    });

    it('zeigt die Ticket-Anzahl erst, wenn die erste Antwort da ist', async () => {
      await fixture.whenStable();
      expect(el().querySelector('.summary')).toBeNull();

      await ersteSeiteLaden();
      expect(el().querySelector('.summary')?.textContent).toContain('100 Tickets');
    });
  });
});
