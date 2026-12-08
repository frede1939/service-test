import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TicketList } from './ticket-list';
import { Ticket } from '../../services/ticket-service';

describe('TicketList', () => {
  let fixture: ComponentFixture<TicketList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TicketList] }).compileComponents();
    fixture = TestBed.createComponent(TicketList);
  });

  function rows(): NodeListOf<HTMLTableRowElement> {
    return (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
  }

  it('zeigt die übergebenen Tickets an', async () => {
    const tickets: Ticket[] = [
      { id: 1, version: 1, title: 'Drucker defekt', description: null, priority: 2, status: 'OPEN', createdAt: '2026-10-13T08:00:00Z', assignee: null },
      { id: 2, version: 1, title: 'VPN bricht ab', description: null, priority: 1, status: 'DONE', createdAt: '2026-10-14T08:00:00Z', assignee: 'Anna' },
    ];
    fixture.componentRef.setInput('tickets', tickets);
    await fixture.whenStable();

    expect(rows().length).toBe(2);
    expect(rows()[0].textContent).toContain('Drucker defekt');
    expect(rows()[1].textContent).toContain('Anna');
  });

  it('zeigt einen Hinweis bei leerer Liste', async () => {
    fixture.componentRef.setInput('tickets', []);
    await fixture.whenStable();

    expect(rows()[0].textContent).toContain('Keine Tickets vorhanden');
  });
});
