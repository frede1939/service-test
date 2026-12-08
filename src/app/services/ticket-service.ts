import { Service, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

/** Alle Status in der Reihenfolge, in der sie überall angezeigt werden. */
export const STATUS_REIHENFOLGE: readonly TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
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
  labels?: string[];
  reporter?: Reporter;
}

export interface Reporter {
  id: number;
  name: string;
  email: string;
}

/** Eingabe für POST /tickets: laut API ist nur title Pflicht. */
export type CreateTicketDto = Pick<Ticket, 'title'> &
  Partial<Pick<Ticket, 'description' | 'priority' | 'status' | 'assignee'>> & { labels?: string[] };

/** Fehlerantwort der API, z. B. bei 422: pro Feld ein Eintrag in errors. */
export interface ApiFehler {
  status: number;
  message: string;
  errors?: { field: string; code: string; message: string }[];
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
}

export interface ListOptions {
  page?: number;
  size?: number;
  /** Suche in Titel und Beschreibung (Gross-/Kleinschreibung egal). */
  q?: string;
  /** Die API filtert immer nur nach einem Status. */
  status?: TicketStatus;
  /** Feld (id, title, status, priority, createdAt), absteigend mit ",desc". */
  sort?: string;
}

@Service()
export class TicketService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'https://ticketing-api.atoll.swiss/api/tickets';

  list(opts: ListOptions = {}): Observable<Page<Ticket>> {
    let params = new HttpParams()
      .set('page', opts.page ?? 0)
      .set('size', opts.size ?? 20);
    if (opts.q) {
      params = params.set('q', opts.q);
    }
    if (opts.status) {
      params = params.set('status', opts.status);
    }
    if (opts.sort) {
      params = params.set('sort', opts.sort);
    }
    return this.http.get<Page<Ticket>>(this.baseUrl, { params });
  }

  byId(id: number): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.baseUrl}/${id}`);
  }

  create(dto: CreateTicketDto): Observable<Ticket> {
    return this.http.post<Ticket>(this.baseUrl, dto);
  }
}
