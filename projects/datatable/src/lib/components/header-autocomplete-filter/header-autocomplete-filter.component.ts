/** @format */

import { CommonModule } from "@angular/common";
import {
  AfterViewInit,
  afterNextRender,
  ChangeDetectorRef,
  computed,
  Component,
  ElementRef,
  forwardRef,
  inject,
  input,
  Injector,
  Input,
  OnDestroy,
  signal,
  ViewChild,
  ChangeDetectionStrategy,
} from "@angular/core";
import {
  ControlValueAccessor,
  FormControl,
  FormsModule,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
  UntypedFormControl,
} from "@angular/forms";
import {
  MatAutocomplete,
  MatAutocompleteModule,
  MatAutocompleteTrigger,
} from "@angular/material/autocomplete";
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatDividerModule } from "@angular/material/divider";
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { IntersectionObserverModule } from "ngx-intersection-observer";
import {
  BehaviorSubject,
  catchError,
  concat,
  defer,
  filter,
  finalize,
  map,
  of,
  timer,
  Subject,
  Subscription,
  switchMap,
} from "rxjs";
import { NgxMatDatatableIntl } from "../../datatable.intl";
import { SafeHtmlPipe } from "../../pipes/safe-html.pipe";
import type { DatatableFilterPanelBoundary } from "../../types/datatable-options.type";
import { HeaderFilterPanelSizing } from "../../tools/header-filter-panel-sizing.tool";
import { stripHtml } from "../../tools/strip-html.tool";
import {
  DatatableSearchAutocompleteColumn,
  DatatableSearchListOption,
} from "../../types/datatable-column.type";

@Component({
  selector: "lib-header-autocomplete-filter",
  imports: [
    CommonModule,
    FormsModule,
    IntersectionObserverModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatDividerModule,
    MatInputModule,
    MatProgressBarModule,
    ReactiveFormsModule,
    SafeHtmlPipe,
  ],
  templateUrl: "./header-autocomplete-filter.component.html",
  styleUrl: "./header-autocomplete-filter.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      multi: true,
      useExisting: forwardRef(() => HeaderAutocompleteFilterComponent),
    },
  ],
})
export class HeaderAutocompleteFilterComponent<Record>
  implements AfterViewInit, OnDestroy, ControlValueAccessor
{
  @Input()
  column!: DatatableSearchAutocompleteColumn<Record>;

  options: DatatableSearchListOption[] = [];
  groups: { name: string; options: DatatableSearchListOption[] }[] = [];
  hasMore = false;
  readonly searching = signal(false);
  readonly selectedOptions = signal<DatatableSearchListOption[]>([]);
  readonly multipleQuery = signal<string | null>(null);
  readonly selectionSummary = computed(() =>
    this.selectedOptions()
      .map((option) => stripHtml(option.name))
      .join(", "),
  );
  @ViewChild("input") input!: ElementRef<HTMLInputElement>;
  @ViewChild(MatAutocompleteTrigger) private trigger!: MatAutocompleteTrigger;
  @ViewChild(MatAutocomplete) auto!: MatAutocomplete;
  control!: FormControl<any>;
  selectControl = new FormControl();

  onChange: (value: any) => void = () => {};

  onTouched: () => void = () => {};

  private filter$ = new BehaviorSubject<string | undefined>(undefined);
  private nextPage$ = new Subject<void>();
  readonly panelBoundary = input<DatatableFilterPanelBoundary>();
  private panelListeners?: AbortController;
  private readonly panelSizing = new HeaderFilterPanelSizing();

  datatableIntl = inject(NgxMatDatatableIntl);

  private injector = inject(Injector);
  private changeDetectorRef = inject(ChangeDetectorRef);

  private subsink = new Subscription();
  private viewInitialized = false;
  private resolutionVersion = 0;
  private selectedOption?: DatatableSearchListOption;

  writeValue(value: { value: any; name?: string }): void {
    if (this.column.multiple) {
      const values = Array.isArray(value?.value)
        ? value.value
        : this.isEmptyValue(value?.value)
          ? []
          : [value.value];
      const knownOptions = [
        ...this.selectedOptions(),
        ...this.options,
        ...(this.column.searchValueOptions ?? []),
      ];
      this.selectedOptions.set(
        [...new Set<unknown>(values)].map(
          (id) =>
            knownOptions.find((option) => option.value === id) ?? {
              value: id,
              name: String(id),
            },
        ),
      );
      if (this.viewInitialized) void this.resolveMultipleOptions();
      return;
    }
    if (value?.value !== this.selectControl.value) {
      this.selectedOption =
        this.options.find((option) => option.value === value?.value) ??
        (value?.name ? { value: value.value, name: value.name } : undefined);
      this.selectControl.setValue(value?.value, { emitEvent: false });
      if (this.viewInitialized) void this.resolveSelectedOption();
    }
    this.changeDetectorRef.markForCheck();
  }

  setDisabledState(isDisabled: boolean): void {
    if (isDisabled) this.selectControl.disable({ emitEvent: false });
    else this.selectControl.enable({ emitEvent: false });
    this.changeDetectorRef.markForCheck();
  }

  registerOnChange(onChange: (value: any) => void): void {
    this.onChange = onChange;
  }

  registerOnTouched(onTouched: () => void): void {
    this.onTouched = onTouched;
  }

  async ngAfterViewInit(): Promise<void> {
    const ngControl: NgControl | null = this.injector.get(NgControl, null);
    if (!ngControl)
      throw new Error(
        `${this.constructor.name} missing control [column:${this.column.columnDef}]`,
      );
    this.control = ngControl.control as UntypedFormControl;
    this.subsink.add(
      this.selectControl.valueChanges.subscribe((value: any) => {
        if (this.column.multiple) return;
        this.resolutionVersion++;
        this.selectedOption =
          this.options.find((option) => option.value === value) ??
          this.selectedOption;
        if (value === undefined) {
          if (this.control.value !== undefined) this.onChange(undefined);
        } else if (
          value === null &&
          !this.options.find((o) => o.value === null)
        ) {
          if (this.control.value !== undefined) this.onChange(undefined);
        } else if (this.control.value?.value !== value)
          this.onChange({ value, regex: false });
      }),
    );
    this.buildOptions();
    this.viewInitialized = true;
    if (this.column.multiple) void this.resolveMultipleOptions();
    else void this.resolveSelectedOption();
    this.changeDetectorRef.detectChanges();
  }

  ngOnDestroy(): void {
    this.closePanel();
    this.viewInitialized = false;
    this.resolutionVersion++;
    this.subsink.unsubscribe();
  }

  loadMore(intersect: boolean): void {
    if (!intersect) return;
    this.nextPage$.next();
  }

  focus(): void {
    if (this.column.multiple) {
      this.multipleQuery.set("");
      if (this.column.loadOnFocus || this.filter$.value) this.filter$.next("");
      return;
    }
    if (
      this.column.loadOnFocus &&
      this.isEmptyValue(this.selectControl.value)
    ) {
      const search = this.input.nativeElement.value;
      if (!search.length || this.filter$.value !== search)
        this.filter$.next(search);
    }
  }

  filter(): void {
    if (!this.column.multiple) this.resolutionVersion++;
    const search = this.input.nativeElement.value;
    if (this.column.multiple) this.multipleQuery.set(search);
    this.filter$.next(search);
  }

  openPanel(origin: HTMLElement): void {
    this.closePanel();
    this.panelSizing.open(this.auto, origin, this.panelBoundary());
    if (!this.column.multiple) return;
    const listeners = new AbortController();
    this.panelListeners = listeners;
    const eventOptions = { capture: true, signal: listeners.signal };
    // MatAutocomplete emits opened before its panel view is available.
    afterNextRender(
      () => {
        if (listeners.signal.aborted) return;
        const panel: HTMLElement = this.auto.panel.nativeElement;
        const optionFor = (event: MouseEvent) => {
          const element =
            event.target instanceof Element
              ? event.target.closest('[role="option"]')
              : null;
          return (
            element &&
            this.auto.options.find(
              (option) => option.id === element.id && !option.disabled,
            )
          );
        };
        panel.addEventListener(
          "mousedown",
          (event) => {
            if (event.button === 0 && optionFor(event)) event.preventDefault();
          },
          eventOptions,
        );
        panel.addEventListener(
          "click",
          (event) => {
            const option = optionFor(event);
            if (!option) return;
            // Handle the toggle before Material commits a single value and closes the overlay.
            event.stopPropagation();
            this.selectOption(option.value);
          },
          eventOptions,
        );
        this.input.nativeElement.addEventListener(
          "keydown",
          (event) => {
            const option = this.trigger.activeOption;
            if (
              event.key !== "Enter" ||
              event.isComposing ||
              !option ||
              option.disabled ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey
            )
              return;
            event.preventDefault();
            event.stopImmediatePropagation();
            this.selectOption(option.value);
          },
          eventOptions,
        );
      },
      { injector: this.injector },
    );
  }

  closePanel(): void {
    this.panelListeners?.abort();
    this.panelSizing.close();
  }

  selectOption(value: unknown): void {
    if (!this.column.multiple || this.selectControl.disabled) return;
    if (this.optionIsSelected(value)) {
      this.selectedOptions.update((options) =>
        options.filter((item) => item.value !== value),
      );
    } else {
      const option = this.options.find((item) => item.value === value);
      if (!option) return;
      this.selectedOptions.update((options) => [...options, option]);
    }
    this.emitMultipleSelection();
  }

  optionIsSelected(value: unknown): boolean {
    return this.selectedOptions().some((option) => option.value === value);
  }

  private emitMultipleSelection(): void {
    const value = this.selectedOptions().map((option) => option.value);
    this.onChange(
      value.length ? { value, operator: "$in", regex: false } : undefined,
    );
  }

  private async resolveMultipleOptions(): Promise<void> {
    const version = ++this.resolutionVersion;
    const resolveOption = this.column.resolveOption;
    if (!resolveOption) return;

    await Promise.all(
      this.selectedOptions().map(async (selected) => {
        try {
          const option = await resolveOption(selected.value);
          if (
            !option ||
            option.value !== selected.value ||
            version !== this.resolutionVersion
          )
            return;
          this.selectedOptions.update((options) =>
            options.map((current) => (current === selected ? option : current)),
          );
        } catch {
          // Keep the selected value when its label is unavailable.
        }
      }),
    );
  }

  displayWith = (value: any): string => {
    if (this.column.multiple) return "";
    const option =
      this.options.find((option) => option.value === value) ??
      (this.selectedOption?.value === value ? this.selectedOption : undefined);
    return stripHtml(option?.name ?? (this.column?.resolveOption ? "" : value));
  };

  private async resolveSelectedOption(): Promise<void> {
    const version = ++this.resolutionVersion;
    const value = this.selectControl.value;
    if (this.isEmptyValue(value)) return;

    const known =
      this.options.find((option) => option.value === value) ??
      (this.selectedOption?.value === value ? this.selectedOption : undefined);
    if (known) {
      this.applyResolvedOption(known);
      return;
    }
    if (!this.column.resolveOption) return;

    try {
      const option = await this.column.resolveOption(value);
      if (
        !this.viewInitialized ||
        version !== this.resolutionVersion ||
        this.selectControl.value !== value ||
        !option ||
        option.value !== value
      )
        return;
      this.applyResolvedOption(option);
    } catch {
      // Keep the restored filter value when its display option is unavailable.
    }
  }

  private applyResolvedOption(option: DatatableSearchListOption): void {
    this.selectedOption = option;
    this.addOption(option);
    this.selectControl.setValue(option.value, { emitEvent: false });
    this.changeDetectorRef.markForCheck();
  }

  private addOption(option: DatatableSearchListOption): void {
    if (!this.options.some((existing) => existing.value === option.value))
      this.options.push(option);
    const name = option.group ?? "";
    const group = this.groups.find((group) => group.name === name);
    if (!group) this.groups.push({ name, options: [option] });
    else if (!group.options.some((existing) => existing.value === option.value))
      group.options.push(option);
  }

  private getGlobalSearchValue(): any {
    if (!this.control.parent) return null;
    let parent = this.control.parent;
    while (parent.parent) parent = parent.parent;
    return parent.value;
  }

  private buildOptions(): void {
    this.options =
      this.column.searchValue !== undefined
        ? (this.column.searchValueOptions ?? [])
        : [];
    this.subsink.add(
      this.filter$
        .pipe(
          filter((value) => typeof value === "string"),
          switchMap((search: string) => {
            this.options = [];
            this.groups = [];
            this.hasMore = false;
            this.searching.set(true);
            let skip = 0;
            return concat(timer(search.length ? 300 : 0), this.nextPage$).pipe(
              switchMap(() =>
                defer(() => {
                  this.searching.set(true);
                  return this.column.options(
                    this.column.limit || 10,
                    skip,
                    search,
                    this.getGlobalSearchValue(),
                  );
                }).pipe(
                  catchError(() => {
                    this.hasMore = false;
                    return of(null);
                  }),
                  finalize(() => this.searching.set(false)),
                ),
              ),
              filter((data): data is DatatableSearchListOption[] =>
                Array.isArray(data),
              ),
              map((data) => {
                data.forEach((option) => this.addOption(option));
                skip += this.column.limit || 10;
                this.hasMore = data.length === (this.column.limit || 10);
              }),
            );
          }),
        )
        .subscribe(),
    );
  }

  private isEmptyValue(value: any): boolean {
    return value === null || value === undefined || value === "";
  }
}
