import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Ticket } from '../../services/ticket-service';
import { PriorityBadge, StatusBadge } from '../ticket-badges/ticket-badges';

/** Dumme Komponente: zeigt nur an, was sie über das Input bekommt. Kein Service, kein HTTP. */
@Component({
  imports: [DatePipe, RouterLink, StatusBadge, PriorityBadge],
  selector: 'app-ticket-list',
  styleUrl: './ticket-list.css',
  templateUrl: './ticket-list.html',
})
export class TicketList {
  readonly tickets = input.required<Ticket[]>();
}
