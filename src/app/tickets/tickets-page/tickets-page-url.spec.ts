import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { By } from '@angular/platform-browser';
import { convertToParamMap, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TicketsPage, filterAusUrl, seiteAusUrl, urlParameter } from './tickets-page';
import { TicketFilter } from '../ticket-filter/ticket-filter';
import { klickeSeite, navigiert, seite } from '../../../testing/test-hilfen';

describe('filterAusUrl', () => {
  it('liest Status, Suche und Sortierung', () => {
    expect(filterAusUrl(convertToParamMap({ status: 'OPEN', sort: 'priority', q: 'drucker' }))).toEqual({
      q: 'drucker',
      status: ['OPEN'],
      sort: 'priority',
    });
  });

  it('bringt mehrere Status in die feste Reihenfolge und ignoriert unbekannte', () => {
    expect(filterAusUrl(convertToParamMap({ status: 'DONE,QUATSCH,OPEN' })).status).toEqual(['OPEN', 'DONE']);
  });

  it('ohne Parameter: kein Filter', () => {
    expect(filterAusUrl(convertToParamMap({}))).toEqual({ q: '', status: [], sort: '' });
  });
});

describe('seiteAusUrl / urlParameter', () => {
  it('zählt Seiten in der URL ab 1, intern ab 0', () => {
    expect(seiteAusUrl(convertToParamMap({ page: '3' }))).toBe(2);
    expect(seiteAusUrl(convertToParamMap({}))).toBe(0);
    expect(seiteAusUrl(convertToParamMap({ page: 'abc' }))).toBe(0);
    expect(seiteAusUrl(convertToParamMap({ page: '-2' }))).toBe(0);
  });

  it('lässt leere Werte und Seite 1 weg', () => {
    expect(urlParameter({ q: '', status: [], sort: '' })).toEqual({ q: null, status: null, sort: null, page: null });
    expect(urlParameter({ q: 'x', status: ['OPEN', 'DONE'], sort: 'priority' }, 2)).toEqual({
      q: 'x',
      status: 'OPEN,DONE',
      sort: 'priority',
      page: 3,
    });
  });
});

describe('TicketsPage mit Filter in der URL', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '', component: TicketsPage }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());


  it('schreibt Filteränderungen und Blättern in die URL', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/', TicketsPage);
    http.expectOne(() => true).flush(seite(0));
    await harness.fixture.whenStable();
    const location = TestBed.inject(Location);

    const filter = harness.fixture.debugElement.query(By.directive(TicketFilter)).componentInstance as TicketFilter;
    filter.werteChange.emit({ q: 'drucker', status: ['OPEN'], sort: 'createdAt,desc' });
    await navigiert();
    expect(location.path()).toBe('?q=drucker&status=OPEN&sort=createdAt,desc');
    http.expectOne((r) => r.params.get('q') === 'drucker').flush(seite(0));
    await harness.fixture.whenStable();

    klickeSeite(harness.routeNativeElement!, '3');
    await navigiert();
    expect(location.path()).toBe('?q=drucker&status=OPEN&sort=createdAt,desc&page=3');
    const req = http.expectOne((r) => r.params.get('page') === '2');
    expect(req.request.params.get('status')).toBe('OPEN');
    req.flush(seite(2));
  });

  it('öffnet eine geteilte URL auf der richtigen Seite', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?status=DONE&page=4', TicketsPage);

    const req = http.expectOne(() => true);
    expect(req.request.params.get('page')).toBe('3');
    expect(req.request.params.get('status')).toBe('DONE');
    req.flush(seite(3));
  });

  it('öffnet /?status=OPEN gefiltert und lädt ohne Filter, wenn der Link auf / zurückführt', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/?status=OPEN&sort=priority', TicketsPage);
    const gefiltert = http.expectOne((r) => r.url.endsWith('/tickets'));
    expect(gefiltert.request.params.get('status')).toBe('OPEN');
    expect(gefiltert.request.params.get('sort')).toBe('priority');
    gefiltert.flush(seite(0, 0));
    await harness.fixture.whenStable();

    const haken = harness.routeNativeElement!.querySelector<HTMLInputElement>('input[type="checkbox"][value="OPEN"]');
    expect(haken?.checked).toBe(true);

    await harness.navigateByUrl('/', TicketsPage);
    const alle = http.expectOne((r) => r.url.endsWith('/tickets'));
    expect(alle.request.params.has('status')).toBe(false);
    alle.flush(seite(0, 0));
  });
});
