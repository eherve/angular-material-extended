import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, NgControl } from "@angular/forms";
import { MatAutocompleteTrigger } from "@angular/material/autocomplete";
import { MatFormField } from "@angular/material/form-field";
import { MatSelect } from "@angular/material/select";
import { By } from "@angular/platform-browser";
import { provideNoopAnimations } from "@angular/platform-browser/animations";

import { HeaderAutocompleteFilterComponent } from "./header-autocomplete-filter/header-autocomplete-filter.component";
import { HeaderSelectFilterComponent } from "./header-select-filter/header-select-filter.component";

type FilterComponent =
  | HeaderSelectFilterComponent<unknown>
  | HeaderAutocompleteFilterComponent<unknown>;

for (const type of ["select", "autocomplete"] as const) {
  describe(`${type} header filter panel sizing`, () => {
    let fixture: ComponentFixture<FilterComponent>;
    let grid: HTMLElement;
    let field: HTMLElement;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [HeaderSelectFilterComponent, HeaderAutocompleteFilterComponent],
        providers: [
          { provide: NgControl, useValue: { control: new FormControl() } },
          provideNoopAnimations(),
        ],
      }).compileComponents();

      grid = document.createElement("ngx-mat-datatable");
      grid.style.cssText =
        "position:fixed;top:24px;left:24px;width:320px;height:500px;display:block";
      document.body.appendChild(grid);
      if (type === "select") {
        const selectFixture = TestBed.createComponent(
          HeaderSelectFilterComponent<unknown>,
        );
        selectFixture.componentInstance.column = {
          type: "select",
          columnDef: "name",
          header: "Name",
          property: "name",
          searchable: true,
          options: [],
        };
        fixture = selectFixture;
      } else {
        const autocompleteFixture = TestBed.createComponent(
          HeaderAutocompleteFilterComponent<unknown>,
        );
        autocompleteFixture.componentInstance.column = {
          type: "autocomplete",
          columnDef: "name",
          header: "Name",
          property: "name",
          searchable: true,
          options: async () => [],
        };
        fixture = autocompleteFixture;
      }
      grid.appendChild(fixture.nativeElement);
      fixture.detectChanges();
      await fixture.whenStable();
      field = fixture.debugElement.query(By.directive(MatFormField)).injector.get(MatFormField)
        .getConnectedOverlayOrigin().nativeElement;
    });

    afterEach(() => {
      fixture.destroy();
      grid.remove();
    });

    async function openPanel(optionCount: number): Promise<HTMLElement> {
      const options = Array.from({ length: optionCount }, (_, index) => ({
        value: index,
        name: `Option ${index}`,
      }));
      fixture.componentInstance.options = options;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      if (type === "select")
        fixture.debugElement
          .query(By.directive(MatSelect))
          .injector.get(MatSelect)
          .trigger.nativeElement.click();
      else
        fixture.debugElement
          .query(By.directive(MatAutocompleteTrigger))
          .injector.get(MatAutocompleteTrigger)
          .openPanel();
      // Let Material emit opened before the next change detection, as on a user click.
      await Promise.resolve();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      return type === "select"
        ? fixture.debugElement
            .query(By.directive(MatSelect))
            .injector.get(MatSelect).panel.nativeElement
        : (
            fixture.componentInstance as HeaderAutocompleteFilterComponent<unknown>
          ).auto.panel.nativeElement;
    }

    function availableHeight(): number {
      return Math.max(
        0,
        Math.min(
          grid.getBoundingClientRect().bottom,
          document.documentElement.clientHeight,
        ) -
          field.getBoundingClientRect().bottom -
          8,
      );
    }

    it("keeps a short option list at its natural height without scrolling", async () => {
      const panel = await openPanel(2);

      expect(panel.getBoundingClientRect().height).toBeGreaterThan(0);
      expect(panel.getBoundingClientRect().height).toBeLessThan(availableHeight());
      expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight + 1);
      expect(panel.style.height).toBe("");
    });

    it("shows all options without scrolling when they fit beyond the default panel height", async () => {
      grid.style.height = "100vh";
      const panel = await openPanel(7);

      expect(panel.clientHeight).toBeGreaterThan(275);
      expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight + 1);
      expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        document.documentElement.clientHeight - 8,
      );
    });

    it("uses the datagrid bottom with an 8px gap for a long option list", async () => {
      fixture.componentRef.setInput("panelBoundary", "datatable");
      grid.style.height = "320px";
      const panel = await openPanel(30);
      const height = availableHeight();

      expect(parseFloat(getComputedStyle(panel).maxHeight)).toBeCloseTo(height, 0);
      expect(panel.getBoundingClientRect().height).toBeCloseTo(height, 0);
      expect(panel.getBoundingClientRect().bottom).toBeCloseTo(
        grid.getBoundingClientRect().bottom - 8, 0,
      );
      expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
      expect(getComputedStyle(panel).overflowY).toBe("auto");
    });

    it("uses the viewport bottom when the datagrid extends below the screen", async () => {
      fixture.componentRef.setInput("panelBoundary", "datatable");
      grid.style.height = `${document.documentElement.clientHeight + 500}px`;
      const panel = await openPanel(60);

      expect(panel.getBoundingClientRect().bottom).toBeCloseTo(
        document.documentElement.clientHeight - 8, 0,
      );
      expect(parseFloat(getComputedStyle(panel).maxHeight)).toBeCloseTo(
        availableHeight(),
        0,
      );
      expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
    });

    it("uses the viewport by default even when the datagrid is shorter", async () => {
      grid.style.height = "260px";
      const panel = await openPanel(60);

      expect(panel.getBoundingClientRect().bottom).toBeCloseTo(
        document.documentElement.clientHeight - 8, 0,
      );
      expect(panel.getBoundingClientRect().bottom).toBeGreaterThan(grid.getBoundingClientRect().bottom);
    });

    it("recomputes the datagrid limit after resizing while open", async () => {
      fixture.componentRef.setInput("panelBoundary", "datatable");
      const panel = await openPanel(30);
      const originalHeight = parseFloat(getComputedStyle(panel).maxHeight);
      grid.style.height = "260px";

      window.dispatchEvent(new Event("resize"));
      await fixture.whenStable();

      expect(parseFloat(getComputedStyle(panel).maxHeight)).toBeCloseTo(
        availableHeight(),
        0,
      );
      expect(parseFloat(getComputedStyle(panel).maxHeight)).toBeLessThan(
        originalHeight,
      );
    });
  });
}
