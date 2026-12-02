/** @format */

import { CommonModule } from "@angular/common";
import {
  AfterViewInit,
  ChangeDetectorRef,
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
} from "@angular/material/autocomplete";
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { IntersectionObserverModule } from "ngx-intersection-observer";
import {
  BehaviorSubject,
  catchError,
  debounceTime,
  defer,
  filter,
  finalize,
  map,
  of,
  startWith,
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
  @ViewChild("input") input!: ElementRef<HTMLInputElement>;
  @ViewChild(MatAutocomplete) auto!: MatAutocomplete;
  control!: FormControl<any>;
  selectControl = new FormControl();

  onChange: (value: any) => void = () => {};

  onTouched: () => void = () => {};

  private filter$ = new BehaviorSubject<string | undefined>(undefined);
  private nextPage$ = new Subject<void>();
  readonly panelBoundary = input<DatatableFilterPanelBoundary>();
  protected readonly panelSizing = new HeaderFilterPanelSizing();

  datatableIntl = inject(NgxMatDatatableIntl);

  private injector = inject(Injector);
  private changeDetectorRef = inject(ChangeDetectorRef);

  private subsink = new Subscription();
  private viewInitialized = false;
  private resolutionVersion = 0;
  private selectedOption?: DatatableSearchListOption;

  writeValue(value: { value: any; name?: string }): void {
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
    void this.resolveSelectedOption();
    this.changeDetectorRef.detectChanges();
  }

  ngOnDestroy(): void {
    this.panelSizing.close();
    this.viewInitialized = false;
    this.resolutionVersion++;
    this.subsink.unsubscribe();
  }

  loadMore(intersect: boolean): void {
    if (!intersect) return;
    this.nextPage$.next();
  }

  focus(): void {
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
    this.resolutionVersion++;
    const search = this.input.nativeElement.value;
    this.filter$.next(search);
  }

  displayWith = (value: any): string => {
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
          debounceTime(300),
          switchMap((search: string) => {
            this.auto.panel;
            this.options = [];
            this.groups = [];
            let skip = 0;
            return this.nextPage$.pipe(
              startWith(skip),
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
