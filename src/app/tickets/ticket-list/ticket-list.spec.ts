import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TicketList } from './ticket-list';
import { Ticket, TicketPriority } from '../../services/ticket-service';

describe('TicketList', () => {
  let fixture: ComponentFixture<TicketList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TicketList],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(TicketList);
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => el().querySelectorAll('tbody tr');
  const ticket = (id: number, priority: TicketPriority = 2, extra: Partial<Ticket> = {}): Ticket => ({
    id, version: 1, title: `Ticket ${id}`, description: null, priority, status: 'OPEN', createdAt: '2026-10-13T08:00:00Z', assignee: null, ...extra,
  });

  it('zeigt die übergebenen Tickets an', async () => {
    fixture.componentRef.setInput('tickets', [
      ticket(1, 2, { title: 'Drucker defekt' }),
      ticket(2, 1, { title: 'VPN bricht ab', status: 'DONE', assignee: 'Anna' }),
    ]);
    await fixture.whenStable();

    expect(rows().length).toBe(2);
    expect(rows()[0].textContent).toContain('Drucker defekt');
    expect(rows()[1].textContent).toContain('Anna');
  });

  it('verlinkt jeden Titel auf die Detailseite', async () => {
    fixture.componentRef.setInput('tickets', [ticket(4211)]);
    await fixture.whenStable();

    expect(el().querySelector('tbody a')?.getAttribute('href')).toBe('/tickets/4211');
  });

  it('zeigt die Priorität als High / Middle / Low mit passender Farbklasse (1 = High)', async () => {
    fixture.componentRef.setInput('tickets', [ticket(1, 1), ticket(2, 2), ticket(3, 3)]);
    await fixture.whenStable();

    const badges = [...el().querySelectorAll('app-priority-badge')];
    expect(badges.map((b) => b.textContent?.trim())).toEqual(['High', 'Middle', 'Low']);
    expect(badges.map((b) => b.className)).toEqual(['high', 'middle', 'low']);
  });

  it('zeigt einen Hinweis bei leerer Liste', async () => {
    fixture.componentRef.setInput('tickets', []);
    await fixture.whenStable();

    expect(rows()[0].textContent).toContain('Keine Tickets vorhanden');
  });
});
