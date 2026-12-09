/** @format */

import { ComponentType } from '@angular/cdk/portal';
import { Observable } from 'rxjs';
import { PipeFunction } from '../pipes/suffix-function.pipe';
import { NgxMatDatasourceRequestColumnType, NgxMatDatasourceRequestOrderDir } from './datasource-service.type';

type Color<Record> = string | ((row: Record) => string | undefined);

type BaseColumn = {
  type?: string;
  columnDef: string;
  header: string;
  property: string;
  projection?: any;

  additionalProperties?: string[];

  minWidth?: number;

  sticky?: boolean;
  hidden?: boolean;

  disabled?: boolean;

  searchable?: boolean;
  searchProperty?: string;
  searchType?: NgxMatDatasourceRequestColumnType;
  searchValue?: any;

  sortable?: boolean;
  sortProperty?: string;
  order?: {
    index: number;
    dir: NgxMatDatasourceRequestOrderDir;
  };

  tooltip?: string;
  align?: 'start' | 'center' | 'end';

  /**
   * Adds one or more values to an export row. It may resolve asynchronous data
   * before the next column or row is processed.
   */
  export?: (exportRow: any, value: any, row: any) => void | Promise<void>;
  searchUpdated?: (value: any) => void;
};

export type DatatableComponentColumn = BaseColumn & {
  cellComponent: ComponentType<any>;
};

export type DatatableContentColumn = BaseColumn & {
  cellContentId: string;
};

export type DatatablePrefixColumn<Record> =
  | { prefix?: string }
  | { prefixContentId?: string }
  | { prefixFunction?: PipeFunction<Record> }
  | { prefixComponent?: ComponentType<any> };

export type DatatableSuffixColumn<Record> =
  | { suffix?: string }
  | { suffixContentId?: string }
  | { suffixFunction?: PipeFunction<Record> }
  | { suffixComponent?: ComponentType<any> };

export type DatatableValueColumn<Record> = BaseColumn & {
  color?: Color<Record>;
  backgroundColor?: Color<Record>;
  transform?: (value: any, row: Record) => any;
} & DatatablePrefixColumn<Record> &
  DatatableSuffixColumn<Record>;

type Column<Record> = DatatableComponentColumn | DatatableContentColumn | DatatableValueColumn<Record>;

type SearchableColumn = {
  searchable: true;
  searchProperty?: string;
};

export type DatatableSearchListOption = {
  value: any;
  name: string;
  group?: string;
  color?: string;
  iconSrc?: 'mat-icon' | 'svg' | string;
  icon?: string;
  iconColor?: string;
};

// TEXT
export type DatatableTextColumn<Record> = Column<Record> & {
  type: 'text';
};
export type DatatableSearchTextColumn<Record> = DatatableTextColumn<Record> &
  SearchableColumn & {
    regex?: boolean;
  };

// NUMBER
export type DatatableNumberColumn<Record> = Column<Record> & {
  type: 'number';
  format?: string;
  locale?: string;
};
export type DatatableSearchNumberColumn<Record> = DatatableNumberColumn<Record> & SearchableColumn & {};

// SELECT
export type DatatableSelectColumn<Record> = Column<Record> & {
  type: 'select';
  isArrayValue?: boolean;
  iconOnly?: boolean;
  options: Observable<DatatableSearchListOption[]> | DatatableSearchListOption[];
};
export type DatatableSearchSelectColumn<Record> = DatatableSelectColumn<Record> &
  SearchableColumn & {
    multiple?: boolean;
    placeholder?: string;
    hasGroup?: boolean;
    /** Fits content by default; 'auto' matches the field; numbers are pixels. */
    panelWidth?: string | number | null;
  };

// AUTOCOMPLETE
export type DatatableAutocompleteColumn<Record> = Column<Record> & {
  type: 'autocomplete';
};
export type DatatableSearchAutocompleteColumn<Record> = DatatableAutocompleteColumn<Record> &
  SearchableColumn & {
    placeholder?: string;
    limit?: number;
    loadOnFocus?: boolean;
    multiple?: boolean;
    hasGroup?: boolean;
    options: (limit: number, skip: number, search: string, filter: any) => Promise<DatatableSearchListOption[]>;
    searchValueOptions?: DatatableSearchListOption[];
    resolveOption?: (value: unknown) => Promise<DatatableSearchListOption | null>;
  };

// CHECKBOX
export type DatatableCheckboxColumn<Record> = Column<Record> & {
  type: 'checkbox';
};
export type DatatableSearchCheckboxColumn<Record> = DatatableCheckboxColumn<Record> & SearchableColumn;

// DATE
export type DatatableDateColumn<Record> = Column<Record> & {
  type: 'date';
  format?: string;
  timezone?: string;
  locale?: string;
  withDuration?: boolean;
  durationRefreshTime?: number;
};
export type DatatableSearchDateColumn<Record> = DatatableDateColumn<Record> &
  SearchableColumn & {
    placeholder?: string;
  };

// DURATION
export type DatatableDurationColumn<Record> = Column<Record> & {
  type: 'duration';
  locale?: string;
  largest?: number;
};
export type DatatableSearchDurationColumn<Record> = DatatableDurationColumn<Record> &
  SearchableColumn & {
    placeholder?: string;
  };

// DEFAULT
export type DatatableDefaultColumn<Record> = Column<Record> & {
  searchable?: false;
};

export type DatatableColumn<Record> =
  | DatatableDefaultColumn<Record>
  | DatatableTextColumn<Record>
  | DatatableSearchTextColumn<Record>
  | DatatableNumberColumn<Record>
  | DatatableSearchNumberColumn<Record>
  | DatatableSelectColumn<Record>
  | DatatableSearchSelectColumn<Record>
  | DatatableAutocompleteColumn<Record>
  | DatatableSearchAutocompleteColumn<Record>
  | DatatableCheckboxColumn<Record>
  | DatatableSearchCheckboxColumn<Record>
  | DatatableDateColumn<Record>
  | DatatableSearchDateColumn<Record>
  | DatatableDurationColumn<Record>
  | DatatableSearchDurationColumn<Record>;
