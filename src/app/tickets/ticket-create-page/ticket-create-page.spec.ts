import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TicketCreatePage } from './ticket-create-page';

@Component({ template: 'Detail' })
class DetailStub {}

describe('TicketCreatePage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'tickets/neu', component: TicketCreatePage },
          { path: 'tickets/:id', component: DetailStub },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/tickets/neu');
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;

  async function eingeben(selector: string, wert: string): Promise<void> {
    const feld = el().querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector)!;
    feld.value = wert;
    feld.dispatchEvent(new Event(feld instanceof HTMLSelectElement ? 'change' : 'input'));
    feld.dispatchEvent(new Event('blur'));
    await harness.fixture.whenStable();
  }

  async function absenden(): Promise<void> {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  }

  it('schickt nichts ab, solange der Titel fehlt, und zeigt den Fehler an', async () => {
    await absenden();

    http.expectNone(() => true);
    expect(el().querySelector('.field-error')?.textContent).toContain('Bitte einen Titel eingeben');
  });

  it('prüft die Mindestlänge des Titels wie die API', async () => {
    await eingeben('[formControlName=title]', 'ab');
    await absenden();

    http.expectNone(() => true);
    expect(el().querySelector('.field-error')?.textContent).toContain('Mindestens 3 Zeichen');
  });

  it('schickt POST /tickets mit allen Feldern und öffnet danach das neue Ticket', async () => {
    await eingeben('[formControlName=title]', '  Drucker defekt  ');
    await eingeben('[formControlName=description]', 'Zieht kein Papier ein.');
    await eingeben('[formControlName=priority]', '0: 1'); // ngValue-Option "High"
    await eingeben('[formControlName=status]', '1: IN_PROGRESS');
    await eingeben('[formControlName=assignee]', 'a.roth');
    await eingeben('[formControlName=labels]', 'hardware, etage-2, ');
    await absenden();

    const req = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/tickets'));
    expect(req.request.body).toEqual({
      title: 'Drucker defekt',
      description: 'Zieht kein Papier ein.',
      priority: 1,
      status: 'IN_PROGRESS',
      assignee: 'a.roth',
      labels: ['hardware', 'etage-2'],
    });
    expect(el().querySelector('button')?.textContent).toContain('Speichere');

    req.flush({ ...req.request.body, id: 10215, version: 1, createdAt: '2026-12-08T10:00:00Z' }, { status: 201, statusText: 'Created' });
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/tickets/10215');
  });

  it('schickt leere optionale Felder als null bzw. leere Liste', async () => {
    await eingeben('[formControlName=title]', 'Nur ein Titel');
    await absenden();

    const req = http.expectOne((r) => r.method === 'POST');
    expect(req.request.body).toEqual({
      title: 'Nur ein Titel',
      description: null,
      priority: 2,
      status: 'OPEN',
      assignee: null,
      labels: [],
    });
    req.flush({ ...req.request.body, id: 1, version: 1, createdAt: '' });
  });

  it('hängt Feldfehler der API (422) an das passende Feld', async () => {
    await eingeben('[formControlName=title]', 'Gültig genug');
    await absenden();

    http.expectOne((r) => r.method === 'POST').flush(
      { status: 422, message: 'Validation failed', errors: [{ field: 'title', code: 'DUPLICATE', message: 'Diesen Titel gibt es schon.' }] },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await harness.fixture.whenStable();

    expect(el().querySelector('.field-error')?.textContent).toContain('Diesen Titel gibt es schon.');
    expect(el().querySelector('.error')).toBeNull();
    expect((el().querySelector('button') as HTMLButtonElement).disabled).toBe(false);
  });

  it('zeigt eine allgemeine Meldung bei anderen Fehlern', async () => {
    await eingeben('[formControlName=title]', 'Gültig genug');
    await absenden();

    http.expectOne((r) => r.method === 'POST').flush(null, { status: 503, statusText: 'Service Unavailable' });
    await harness.fixture.whenStable();

    expect(el().querySelector('.error')?.textContent).toContain('konnte nicht gespeichert werden');
  });
});
