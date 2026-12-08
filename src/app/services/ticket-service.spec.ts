import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TicketService } from './ticket-service';

describe('TicketService', () => {
  let service: TicketService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TicketService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify()); // kein ungeprüfter Request darf übrig bleiben

  it('ruft GET /tickets mit page=0&size=20 als Default auf', () => {
    service.list().subscribe();

    const req = http.expectOne(
      (r) =>
        r.url.endsWith('/tickets') &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], page: 0, size: 20, totalElements: 0 });
  });

  it('schickt q mit, wenn gesetzt', () => {
    service.list({ q: 'drucker' }).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/tickets'));
    expect(req.request.params.get('q')).toBe('drucker');
    req.flush({ content: [], page: 0, size: 20, totalElements: 0 });
  });

  it('schickt q nicht mit, wenn leer', () => {
    service.list({ q: '' }).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/tickets'));
    expect(req.request.params.has('q')).toBe(false);
    req.flush({ content: [], page: 0, size: 20, totalElements: 0 });
  });

  it('schickt status und sort mit, wenn gesetzt', () => {
    service.list({ status: 'DONE', sort: 'createdAt,desc' }).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/tickets'));
    expect(req.request.params.get('status')).toBe('DONE');
    expect(req.request.params.get('sort')).toBe('createdAt,desc');
    req.flush({ content: [], page: 0, size: 20, totalElements: 0 });
  });

  it('schickt status und sort nicht mit, wenn nicht gesetzt', () => {
    service.list({ status: undefined, sort: '' }).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/tickets'));
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('sort')).toBe(false);
    req.flush({ content: [], page: 0, size: 20, totalElements: 0 });
  });

  it('ruft GET /tickets/4211 auf', () => {
    service.byId(4211).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/tickets/4211'));
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 4211,
      version: 1,
      title: 'Drucker defekt',
      description: null,
      priority: 2,
      status: 'OPEN',
      createdAt: '2026-10-13T08:00:00Z',
      assignee: null,
    });
  });

  it('schickt POST /tickets mit dem Body', () => {
    const neu = { title: 'Drucker defekt', description: null, priority: 2 as const, status: 'OPEN' as const };
    service.create(neu).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/tickets') && r.method === 'POST');
    expect(req.request.body).toEqual(neu);
    req.flush({ ...neu, id: 1, version: 1, createdAt: '2026-10-13T08:00:00Z', assignee: null });
  });
});
