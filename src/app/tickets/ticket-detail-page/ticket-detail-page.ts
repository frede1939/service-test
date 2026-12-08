import { Component, computed, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { TicketService } from '../../services/ticket-service';
import { PriorityBadge, StatusBadge } from '../ticket-badges/ticket-badges';

/** Detailseite eines Tickets unter /tickets/:id. Die id kommt über withComponentInputBinding aus der Route. */
@Component({
  selector: 'app-ticket-detail-page',
  imports: [DatePipe, RouterLink, StatusBadge, PriorityBadge],
  templateUrl: './ticket-detail-page.html',
  styleUrl: './ticket-detail-page.css',
})
export class TicketDetailPage {
  private readonly service = inject(TicketService);

  readonly id = input.required<string>();

  /** Lädt neu, sobald sich die id ändert; eine alte Anfrage wird dabei abgebrochen. */
  protected readonly ticket = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.service.byId(Number(id)),
  });

  protected readonly nichtGefunden = computed(() => {
    const fehler = this.ticket.error();
    // resource verpackt Fehler, die kein Error-Objekt sind (wie HttpErrorResponse), in error.cause
    const http = fehler instanceof HttpErrorResponse ? fehler : (fehler?.cause as unknown);
    return http instanceof HttpErrorResponse && http.status === 404;
  });
}
