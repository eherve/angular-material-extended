# Circular gauge

Standalone `CircularGaugeComponent` from `@eherve/angular-material-circular-gauge`.

```typescript
import { CircularGaugeComponent } from '@eherve/angular-material-circular-gauge';
```

```html
<app-circular-gauge [progress]="42" text="42" label="Completion" suffix="%" />
```

Required inputs: `text: string`, `label: string`. Optional inputs: `progress: number | string | null` (null), `suffix` (empty), `color` (theme color), `compact` (false), `unavailableLabel` (`Non calculable`). Strings use `parseFloat`; progress is clamped to 0–100, nonfinite values render zero progress. Null progress renders an em dash, hides the suffix and announces the unavailable label. Localize that label in the consuming application.

Public CSS tokens: `--ngx-mat-circular-gauge-color`, `--ngx-mat-circular-gauge-track-color`, `--ngx-mat-circular-gauge-surface-color`, `--ngx-mat-circular-gauge-value-font-size`. Colors fall back to Material system tokens. An explicit `color` input overrides the color token. Default outer/inner dimensions are 148/116px, compact dimensions 85/70px. Value typography defaults to 2.2rem, or 1.2rem in compact mode.

## Concentric gauges

`CircularMultiGaugeComponent` renders a group of concentric rings in the supplied order, from the outside in.

```html
<ng-template #reading let-ring>{{ ring.label }} · {{ ring.progress }} %</ng-template>
<app-circular-multi-gauge label="Valve positions" [rings]="valves" [ringTooltip]="reading" />
```

Each `CircularGaugeRing` has a unique `id`, a `label` for assistive technology, a `progress` between 0 and 100 (or `null` for an unavailable reading), and an optional `color`. Each ring's track remains available to hover or keyboard focus when its progress is zero or unavailable. The optional `ringTooltip` template receives the corresponding ring as its implicit context and uses the Angular Material Extended tooltip. The rings inherit `--ngx-mat-circular-gauge-color` by default, with a translucent track in the same color. The gauge is 148 px wide by default and shrinks to fit its container.

Set `[inactiveRingOpacity]="0.35"` to dim the other rings during hover or keyboard focus. The input accepts values from 0 to 1 and defaults to `null`, which keeps each ring at its original opacity.

Install the published package with `npm install --save-exact @eherve/angular-material-circular-gauge@22.2.1`.
