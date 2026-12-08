import { Component, inject, signal } from '@angular/core';
import { TicketList } from '../ticket-list/ticket-list';
import { Ticket, TicketService } from '../../services/ticket-service';

/** Schlaue Komponente: holt die Daten und reicht sie an die dumme TicketList weiter. */
@Component({
  selector: 'app-tickets-page',
  imports: [TicketList],
  template: `<app-ticket-list [tickets]="tickets()" />`,
})
export class TicketsPage {
  private readonly service = inject(TicketService);
  readonly tickets = signal<Ticket[]>([]);

  constructor() {
    this.service.list().subscribe((seite) => this.tickets.set(seite.content));
  }
}
