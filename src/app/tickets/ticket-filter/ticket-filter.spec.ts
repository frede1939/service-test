import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LEERER_FILTER, TicketFilter, TicketFilterWerte } from './ticket-filter';

describe('TicketFilter', () => {
  let fixture: ComponentFixture<TicketFilter>;
  let gemeldet: TicketFilterWerte[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TicketFilter] }).compileComponents();
    fixture = TestBed.createComponent(TicketFilter);
    gemeldet = [];
    fixture.componentInstance.werteChange.subscribe((w) => gemeldet.push(w));
  });

  afterEach(() => vi.useRealTimers());

  async function render(werte: TicketFilterWerte = LEERER_FILTER): Promise<HTMLElement> {
    fixture.componentRef.setInput('werte', werte);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const suchfeld = (el: HTMLElement) => el.querySelector<HTMLInputElement>('input[type=search]')!;
  const selects = (el: HTMLElement) => el.querySelectorAll<HTMLSelectElement>('select');

  function tippen(el: HTMLElement, text: string): void {
    suchfeld(el).value = text;
    suchfeld(el).dispatchEvent(new Event('input'));
  }

  it('sucht erst nach einer kurzen Tipp-Pause', async () => {
    vi.useFakeTimers();
    const el = await render();

    tippen(el, 'dru');
    tippen(el, 'druck');
    vi.advanceTimersByTime(299);
    expect(gemeldet).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(gemeldet).toEqual([{ q: 'druck', status: '', sort: '' }]);
  });

  it('sucht mit Enter sofort und ohne Leerzeichen am Rand', async () => {
    vi.useFakeTimers();
    const el = await render();

    tippen(el, '  drucker ');
    suchfeld(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(gemeldet).toEqual([{ q: 'drucker', status: '', sort: '' }]);
    vi.runAllTimers();
    expect(gemeldet.length).toBe(1); // der Timer meldet nicht ein zweites Mal
  });

  it('meldet Status und Sortierung', async () => {
    const el = await render();

    selects(el)[0].value = 'DONE';
    selects(el)[0].dispatchEvent(new Event('change'));
    selects(el)[1].value = 'createdAt,desc';
    selects(el)[1].dispatchEvent(new Event('change'));

    expect(gemeldet).toEqual([
      { q: '', status: 'DONE', sort: '' },
      { q: '', status: '', sort: 'createdAt,desc' }, // werte-Input ist im Test unverändert
    ]);
  });

  it('meldet nichts, wenn sich nichts geändert hat', async () => {
    const el = await render({ q: 'drucker', status: '', sort: '' });

    tippen(el, ' drucker ');
    suchfeld(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(gemeldet).toEqual([]);
  });

  it('zeigt Zurücksetzen nur bei aktivem Filter und leert alles', async () => {
    let el = await render();
    expect(el.querySelector('.reset')).toBeNull();

    el = await render({ q: 'drucker', status: 'OPEN', sort: 'title' });
    expect(suchfeld(el).value).toBe('drucker');
    expect(selects(el)[0].value).toBe('OPEN');

    (el.querySelector('.reset') as HTMLButtonElement).click();

    expect(gemeldet).toEqual([LEERER_FILTER]);
    expect(suchfeld(el).value).toBe('');
  });
});
