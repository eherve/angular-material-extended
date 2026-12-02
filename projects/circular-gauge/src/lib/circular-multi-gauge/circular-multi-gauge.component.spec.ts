/** @format */
import { OverlayContainer } from '@angular/cdk/overlay';
import { Component } from '@angular/core';
import { fakeAsync, flush, TestBed, tick } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CircularMultiGaugeComponent } from './circular-multi-gauge.component';

describe('CircularMultiGaugeComponent', () => {
  it('only dims inactive rings when an opacity is configured', () => {
    const fixture = TestBed.createComponent(CircularMultiGaugeComponent);
    fixture.componentRef.setInput('label', 'Valve positions');
    fixture.componentRef.setInput('rings', [
      { id: 'outside', label: 'Outside valve', progress: 42 },
      { id: 'inside', label: 'Inside valve', progress: 69 },
    ]);
    fixture.detectChanges();

    const [outer, inner] = fixture.nativeElement.querySelectorAll('g') as NodeListOf<SVGElement>;
    outer.focus();
    expect(outer.matches(':focus-visible')).toBeTrue();
    expect(getComputedStyle(inner).opacity).toBe('1');

    fixture.componentRef.setInput('inactiveRingOpacity', 0.35);
    fixture.detectChanges();
    expect(getComputedStyle(outer).opacity).toBe('1');
    expect(getComputedStyle(inner).opacity).toBe('0.35');

    outer.blur();
    expect(getComputedStyle(inner).opacity).toBe('1');

    outer.setAttribute('aria-describedby', 'visible-ring-tooltip');
    expect(getComputedStyle(inner).opacity).toBe('0.35');
    outer.removeAttribute('aria-describedby');
    expect(getComputedStyle(inner).opacity).toBe('1');
  });
  it('keeps every ring focusable and uses its own progress', () => {
    const fixture = TestBed.createComponent(CircularMultiGaugeComponent);
    fixture.componentRef.setInput('label', 'Valve positions');
    fixture.componentRef.setInput('rings', [
      { id: 'outside', label: 'Outside valve', progress: 42 },
      { id: 'closed', label: 'Closed valve', progress: 0 },
      { id: 'missing', label: 'Unavailable valve', progress: null },
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const rings = [...host.querySelectorAll('g[tabindex="0"]')];
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toBe('Valve positions');
    expect(rings.map(ring => ring.getAttribute('aria-label'))).toEqual([
      'Outside valve',
      'Closed valve',
      'Unavailable valve',
    ]);
    const radii = rings.map(ring => Number(ring.querySelector('.track')?.getAttribute('r')));
    expect(radii[0]).toBeGreaterThan(radii[1]);
    expect(radii[1]).toBeGreaterThan(radii[2]);
    expect(rings[0].querySelector('.progress')?.getAttribute('stroke-dasharray')).toBe('42 100');
    expect(rings[1].querySelector('.progress')).toBeNull();
    expect(rings[2].querySelector('.progress')).toBeNull();
  });
});

@Component({
  imports: [CircularMultiGaugeComponent],
  template: `
    <ng-template #detail let-ring>{{ ring.label }} · {{ ring.progress }} %</ng-template>
    <app-circular-multi-gauge label="Valve positions" [rings]="rings" [ringTooltip]="detail" />
  `,
})
class TooltipHost {
  readonly rings = [
    { id: 'outside', label: 'Outside valve', progress: 42 },
    { id: 'inside', label: 'Inside valve', progress: 69 },
  ];
}

describe('CircularMultiGaugeComponent tooltip', () => {
  it('uses the hovered or focused ring as the shared tooltip context', fakeAsync(() => {
    TestBed.configureTestingModule({ providers: [provideNoopAnimations()] });
    const overlay = TestBed.inject(OverlayContainer);
    const fixture = TestBed.createComponent(TooltipHost);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const [outerTrack, innerTrack] = host.querySelectorAll<SVGCircleElement>('.track');
    const outer = outerTrack.parentElement!;
    const inner = innerTrack.parentElement!;

    outer.dispatchEvent(new MouseEvent('mouseenter'));
    tick(150);
    fixture.detectChanges();
    expect(overlay.getContainerElement().querySelector('[role="tooltip"]')?.textContent?.trim())
      .toBe('Outside valve · 42 %');
    outer.dispatchEvent(new MouseEvent('mouseleave'));
    tick(400);
    fixture.detectChanges();

    inner.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    tick(150);
    fixture.detectChanges();
    expect(overlay.getContainerElement().querySelector('[role="tooltip"]')?.textContent?.trim())
      .toBe('Inside valve · 69 %');
    expect(inner.getAttribute('aria-describedby')).toBeTruthy();
    fixture.destroy();
    flush();
  }));
});
