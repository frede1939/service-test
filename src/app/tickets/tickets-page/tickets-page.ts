import { Component, inject, signal } from '@angular/core';
import { TicketList } from '../ticket-list/ticket-list';
import { Pagination } from '../../shared/pagination/pagination';
import { Ticket, TicketService } from '../../services/ticket-service';

/** Schlaue Komponente: holt die Daten und reicht sie an die dummen Komponenten weiter. */
@Component({
  selector: 'app-tickets-page',
  imports: [TicketList, Pagination],
  template: `
    <app-ticket-list [tickets]="tickets()" />
    <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="load($event)" />
    <p class="summary">{{ totalElements() }} Tickets</p>
  `,
  styles: `
    app-pagination {
      display: block;
      margin: 0 auto 1rem;
    }
    .summary {
      text-align: center;
      color: #666;
      font-family: system-ui, sans-serif;
    }
  `,
})
export class TicketsPage {
  private readonly service = inject(TicketService);
  readonly tickets = signal<Ticket[]>([]);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);

  constructor() {
    this.load(0);
  }

  protected load(page: number): void {
    this.service.list({ page }).subscribe((seite) => {
      this.tickets.set(seite.content);
      this.page.set(seite.page);
      this.totalElements.set(seite.totalElements);
      this.totalPages.set(Math.ceil(seite.totalElements / seite.size));
    });
  }
}
