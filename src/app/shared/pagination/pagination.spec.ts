import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pagination } from './pagination';

describe('Pagination', () => {
  let fixture: ComponentFixture<Pagination>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Pagination] }).compileComponents();
    fixture = TestBed.createComponent(Pagination);
  });

  async function render(page: number, totalPages: number): Promise<HTMLElement> {
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('totalPages', totalPages);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  /** Liest die Leiste als Text, z. B. "1 … 4 5 6 7 8 … 511". */
  function labels(el: HTMLElement): string {
    return [...el.querySelectorAll('.page, .gap')].map((e) => e.textContent?.trim()).join(' ');
  }

  it('zeigt alle Seiten, wenn es nur wenige sind', async () => {
    expect(labels(await render(0, 5))).toBe('1 2 3 4 5');
  });

  it('kürzt lange Leisten mit … rund um die aktuelle Seite', async () => {
    expect(labels(await render(5, 511))).toBe('1 … 4 5 6 7 8 … 511');
  });

  it('zeigt am Anfang keine Lücke vor der ersten Seite', async () => {
    expect(labels(await render(0, 511))).toBe('1 2 3 … 511');
  });

  it('zeigt eine einzelne fehlende Seite als Zahl statt als …', async () => {
    expect(labels(await render(3, 511))).toBe('1 2 3 4 5 6 … 511');
  });

  it('markiert die aktuelle Seite', async () => {
    const el = await render(2, 5);
    expect(el.querySelector('.active')?.textContent?.trim()).toBe('3');
    expect(el.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('3');
  });

  it('meldet die gewählte Seite 0-basiert', async () => {
    const el = await render(0, 5);
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => emitted.push(p));

    (el.querySelectorAll('.page')[2] as HTMLButtonElement).click();
    (el.querySelector('[aria-label="Nächste Seite"]') as HTMLButtonElement).click();

    expect(emitted).toEqual([2, 1]);
  });

  it('sperrt Zurück auf der ersten und Weiter auf der letzten Seite', async () => {
    let el = await render(0, 5);
    expect((el.querySelector('[aria-label="Vorherige Seite"]') as HTMLButtonElement).disabled).toBe(true);

    el = await render(4, 5);
    expect((el.querySelector('[aria-label="Nächste Seite"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('meldet keine Seite außerhalb des gültigen Bereichs', async () => {
    // z. B. wenn die API page=5 liefert, es aber nur noch 3 Seiten gibt
    const el = await render(5, 3);
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => emitted.push(p));

    (el.querySelector('[aria-label="Vorherige Seite"]') as HTMLButtonElement).click();

    expect(emitted).toEqual([]);
  });

  it('blendet sich bei nur einer Seite aus', async () => {
    expect((await render(0, 1)).querySelector('nav')).toBeNull();
  });
});
