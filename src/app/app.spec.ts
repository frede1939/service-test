import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('zeigt Marke und „Neues Ticket“ in der Kopfzeile', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const kopf = (fixture.nativeElement as HTMLElement).querySelector('header')!;

    expect(kopf.querySelector('.marke')?.textContent).toContain('Ticketdesk');
    expect(kopf.querySelector('.marke')?.getAttribute('href')).toBe('/');
    expect(kopf.querySelector('a[href="/tickets/neu"]')?.textContent).toContain('Neues Ticket');
    expect(kopf.querySelector('a[href="/dashboard"]')?.textContent).toContain('Dashboard');
  });
});
