/** @format */

import { CommonModule } from "@angular/common";
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  forwardRef,
  inject,
  input,
  Injector,
  Input,
  OnDestroy,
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
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIconModule } from "@angular/material/icon";
import { MatSelectModule } from "@angular/material/select";
import { Subscription } from "rxjs";
import { IsArrayPipe } from "../../pipes/is-array.pipe";
import { NgxMatDatatableIntl } from "../../datatable.intl";
import { SafeHtmlPipe } from "../../pipes/safe-html.pipe";
import { SelectOptionPipe } from "../../pipes/select-option.pipe";
import type { DatatableFilterPanelBoundary } from "../../types/datatable-options.type";
import { HeaderFilterPanelSizing } from "../../tools/header-filter-panel-sizing.tool";
import {
  DatatableSearchListOption,
  DatatableSearchSelectColumn,
} from "../../types/datatable-column.type";
import { SelectOptionsCacheService } from "../../select-options-cache.service";

@Component({
  selector: "lib-header-select-filter",
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    ReactiveFormsModule,
    SelectOptionPipe,
    SafeHtmlPipe,
    IsArrayPipe,
  ],
  templateUrl: "./header-select-filter.component.html",
  styleUrl: "./header-select-filter.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      multi: true,
      useExisting: forwardRef(() => HeaderSelectFilterComponent),
    },
  ],
})
export class HeaderSelectFilterComponent<Record>
  implements AfterViewInit, OnDestroy, ControlValueAccessor
{
  @Input()
  column!: DatatableSearchSelectColumn<Record>;

  options: DatatableSearchListOption[] = [];
  groups: { name: string; options: DatatableSearchListOption[] }[] = [];

  control!: FormControl<any>;
  selectControl = new FormControl();

  onChange: (value: any) => void = () => {};

  onTouched: () => void = () => {};

  readonly panelBoundary = input<DatatableFilterPanelBoundary>();
  protected readonly panelSizing = new HeaderFilterPanelSizing();

  datatableIntl = inject(NgxMatDatatableIntl);

  private injector = inject(Injector);
  private changeDetectorRef = inject(ChangeDetectorRef);
  private selectOptionsCache = inject(SelectOptionsCacheService);

  private subsink = new Subscription();

  writeValue(controlValue: any): void {
    if (controlValue?.value !== this.selectControl.value) {
      const value = controlValue?.value;
      if (
        !this.isEmptyValue(value) &&
        !Array.isArray(value) &&
        this.column.multiple
      ) {
        this.selectControl.setValue([value], { emitEvent: false });
      } else this.selectControl.setValue(value, { emitEvent: false });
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
        if (this.isEmptyValue(value)) this.onChange(undefined);
        else
          this.onChange({
            value,
            operator: this.column.multiple ? "$in" : undefined,
            regex: false,
          });
      }),
    );
    if (Array.isArray(this.column.options))
      this.buildOptions(this.column.options);
    else
      this.subsink.add(
        this.selectOptionsCache
          .resolve(this.column.options)
          .subscribe((data) => {
            this.buildOptions(data);
          }),
      );
    this.changeDetectorRef.detectChanges();
  }

  ngOnDestroy(): void {
    this.panelSizing.close();
    this.subsink.unsubscribe();
  }

  private buildOptions(data: DatatableSearchListOption[]): void {
    this.options = [...data];
    this.groups = [];
    this.options.forEach((d) => {
      const name = d.group ?? "";
      const group = this.groups.find((g) => g.name === name);
      if (!group) this.groups.push({ name, options: [d] });
      else group.options.push(d);
    });
    this.changeDetectorRef.markForCheck();
  }

  private isEmptyValue(value: any): boolean {
    return (
      value === null ||
      value === undefined ||
      value === "" ||
      (Array.isArray(value) && !value.length)
    );
  }
}
