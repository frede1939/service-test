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
  const checkbox = (el: HTMLElement, status: string) => el.querySelector<HTMLInputElement>(`input[type=checkbox][value=${status}]`)!;
  const sortierung = (el: HTMLElement) => el.querySelector<HTMLSelectElement>('select')!;

  function tippen(el: HTMLElement, text: string): void {
    suchfeld(el).value = text;
    suchfeld(el).dispatchEvent(new Event('input'));
  }

  function anklicken(box: HTMLInputElement): void {
    box.checked = !box.checked;
    box.dispatchEvent(new Event('change'));
  }

  it('sucht erst nach einer kurzen Tipp-Pause', async () => {
    vi.useFakeTimers();
    const el = await render();

    tippen(el, 'dru');
    tippen(el, 'druck');
    vi.advanceTimersByTime(299);
    expect(gemeldet).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(gemeldet).toEqual([{ q: 'druck', status: [], sort: '' }]);
  });

  it('sucht mit Enter sofort und ohne Leerzeichen am Rand', async () => {
    vi.useFakeTimers();
    const el = await render();

    tippen(el, '  drucker ');
    suchfeld(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(gemeldet).toEqual([{ q: 'drucker', status: [], sort: '' }]);
    vi.runAllTimers();
    expect(gemeldet.length).toBe(1); // der Timer meldet nicht ein zweites Mal
  });

  it('erlaubt mehrere Status und hält sie in fester Reihenfolge', async () => {
    let el = await render();
    anklicken(checkbox(el, 'IN_PROGRESS'));
    expect(gemeldet.at(-1)!.status).toEqual(['IN_PROGRESS']);

    // Elternkomponente übernimmt den neuen Wert
    el = await render(gemeldet.at(-1)!);
    anklicken(checkbox(el, 'OPEN'));
    expect(gemeldet.at(-1)!.status).toEqual(['OPEN', 'IN_PROGRESS']);

    el = await render(gemeldet.at(-1)!);
    expect(checkbox(el, 'OPEN').checked).toBe(true);
    expect(checkbox(el, 'IN_PROGRESS').checked).toBe(true);
    expect(checkbox(el, 'DONE').checked).toBe(false);

    anklicken(checkbox(el, 'OPEN'));
    expect(gemeldet.at(-1)!.status).toEqual(['IN_PROGRESS']);
  });

  it('meldet die Sortierung', async () => {
    const el = await render();

    sortierung(el).value = 'createdAt,desc';
    sortierung(el).dispatchEvent(new Event('change'));

    expect(gemeldet).toEqual([{ q: '', status: [], sort: 'createdAt,desc' }]);
  });

  it('meldet nichts, wenn sich nichts geändert hat', async () => {
    const el = await render({ q: 'drucker', status: [], sort: '' });

    tippen(el, ' drucker ');
    suchfeld(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(gemeldet).toEqual([]);
  });

  it('zeigt Zurücksetzen nur bei aktivem Filter und leert alles', async () => {
    let el = await render();
    expect(el.querySelector('.reset')).toBeNull();

    el = await render({ q: 'drucker', status: ['OPEN'], sort: 'title' });
    expect(suchfeld(el).value).toBe('drucker');
    expect(checkbox(el, 'OPEN').checked).toBe(true);

    (el.querySelector('.reset') as HTMLButtonElement).click();

    expect(gemeldet).toEqual([LEERER_FILTER]);
    expect(suchfeld(el).value).toBe('');
  });
});
