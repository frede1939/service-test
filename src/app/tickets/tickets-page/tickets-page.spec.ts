import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TicketsPage } from './tickets-page';

describe('TicketsPage', () => {
  let fixture: ComponentFixture<TicketsPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TicketsPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
});
