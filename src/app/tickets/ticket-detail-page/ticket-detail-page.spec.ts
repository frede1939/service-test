import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TicketDetailPage } from './ticket-detail-page';
import { Ticket } from '../../services/ticket-service';

describe('TicketDetailPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  const ticket: Ticket = {
    id: 4211,
    version: 3,
    title: 'Drucker defekt',
    description: 'Zieht kein Papier ein.',
    priority: 1,
    status: 'IN_PROGRESS',
    createdAt: '2026-10-13T08:00:00Z',
    assignee: 'a.roth',
    labels: ['hardware', 'etage-2'],
    reporter: { id: 7, name: 'C. Moser', email: 'c.moser@firma.ch' },
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'tickets/:id', component: TicketDetailPage }], withComponentInputBinding()),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  const text = () => (harness.routeNativeElement as HTMLElement).textContent ?? '';

  it('lädt das Ticket aus der URL und zeigt alle Angaben', async () => {
    await harness.navigateByUrl('/tickets/4211');
    expect(text()).toContain('Lade Ticket');

    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/tickets/4211')).flush(ticket);
    await harness.fixture.whenStable();

    const t = text();
    expect(t).toContain('#4211');
    expect(t).toContain('Drucker defekt');
    expect(t).toContain('Zieht kein Papier ein.');
    expect(t).toContain('IN_PROGRESS');
    expect(t).toContain('High');
    expect(t).toContain('a.roth');
    expect(t).toContain('C. Moser');
    expect(t).toContain('hardware');
    expect(t).toContain('13.10.2026');
  });

  it('meldet ein unbekanntes Ticket', async () => {
    await harness.navigateByUrl('/tickets/999');
    http.expectOne((r) => r.url.endsWith('/tickets/999')).flush({ status: 404, message: 'Ticket nicht gefunden.' }, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();

    expect(text()).toContain('Ticket #999 gibt es nicht');
  });

  it('meldet andere Ladefehler', async () => {
    await harness.navigateByUrl('/tickets/1');
    http.expectOne((r) => r.url.endsWith('/tickets/1')).flush(null, { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();

    expect(text()).toContain('konnte nicht geladen werden');
  });

  it('lädt neu, wenn auf ein anderes Ticket navigiert wird', async () => {
    await harness.navigateByUrl('/tickets/4211');
    http.expectOne((r) => r.url.endsWith('/tickets/4211')).flush(ticket);
    await harness.fixture.whenStable();

    await harness.navigateByUrl('/tickets/4212');
    http.expectOne((r) => r.url.endsWith('/tickets/4212')).flush({ ...ticket, id: 4212, title: 'VPN bricht ab' });
    await harness.fixture.whenStable();

    expect(text()).toContain('VPN bricht ab');
  });
});
