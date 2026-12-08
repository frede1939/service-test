import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type TicketPriority = 1 | 2 | 3;

export interface Ticket {
  id: number;
  version: number;
  title: string;
  description: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  assignee: string | null;
}

export type CreateTicketDto = Pick<Ticket, 'title' | 'description' | 'priority' | 'status'>;

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
}

export interface ListOptions {
  page?: number;
  size?: number;
  q?: string;
}

@Service()
export class TicketService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/tickets';
}
