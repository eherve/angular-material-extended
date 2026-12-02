/** @format */
import { ChangeDetectionStrategy, Component, computed, input, type TemplateRef } from '@angular/core';
import { NgxMatTooltipModule } from '@eherve/angular-material-tooltip';

export interface CircularGaugeRing {
  readonly id: string;
  readonly label: string;
  readonly progress: number | null;
  readonly color?: string;
}

@Component({
  selector: 'app-circular-multi-gauge',
  imports: [NgxMatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--ngx-mat-circular-multi-gauge-inactive-opacity]': 'inactiveRingOpacity()',
  },
  templateUrl: './circular-multi-gauge.component.html',
  styleUrl: './circular-multi-gauge.component.scss',
})
export class CircularMultiGaugeComponent<TRing extends CircularGaugeRing> {
  readonly label = input.required<string>();
  readonly rings = input.required<readonly TRing[]>();
  readonly ringTooltip = input<TemplateRef<{ $implicit: TRing }> | null>(null);
  readonly inactiveRingOpacity = input<number | null>(null);

  protected readonly geometry = computed(() => {
    const rings = this.rings();
    const step = 48 / Math.max(1, rings.length);
    const strokeWidth = Math.min(16, step * 0.86);
    return {
      strokeWidth,
      rings: rings.map((ring, index) => ({
        ring,
        radius: 74 - strokeWidth / 2 - index * step,
        progress: ring.progress !== null && Number.isFinite(ring.progress) ?
          Math.max(0, Math.min(100, ring.progress))
        : 0,
      })),
    };
  });
}
