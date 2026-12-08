import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TicketsPage } from './tickets-page';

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

    http.expectOne((r) => r.params.get('page') === '2' && r.params.get('size') === '20').flush(leereSeite(2));
    await fixture.whenStable();

    expect(fixture.componentInstance.page()).toBe(2);
    expect(el.querySelector('app-pagination .active')?.textContent?.trim()).toBe('3');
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
      klickeSeite('4');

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
      http.expectOne((r) => r.params.get('page') === '3').flush(null, { status: 500, statusText: 'Server Error' });
      await fixture.whenStable();
      expect(el().querySelector('.error')?.textContent).toContain('nicht geladen');
      expect(fixture.componentInstance.page()).toBe(0);

      klickeSeite('4');
      http.expectOne((r) => r.params.get('page') === '3').flush(seite(3));
      await fixture.whenStable();
      expect(el().querySelector('.error')).toBeNull();
      expect(fixture.componentInstance.page()).toBe(3);
    });

    it('springt auf die letzte gültige Seite, wenn die gewählte nicht mehr existiert', async () => {
      await ersteSeiteLaden();

      klickeSeite('5');
      // inzwischen gibt es nur noch 60 Tickets = 3 Seiten
      http.expectOne((r) => r.params.get('page') === '4').flush(seite(4, 60));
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
