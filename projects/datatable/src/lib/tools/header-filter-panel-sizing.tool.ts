/** @format */

import { afterNextRender, ElementRef, inject, Injector } from "@angular/core";
import type { DatatableFilterPanelBoundary } from "../types/datatable-options.type";

/** Sizes an open header filter against its datatable and the visible viewport. */
export class HeaderFilterPanelSizing {
  private readonly injector = inject(Injector);
  private disconnect?: () => void;

  open(
    control: { panel?: ElementRef<HTMLElement> },
    origin: HTMLElement,
    boundary: DatatableFilterPanelBoundary = "viewport",
  ): void {
    this.close();
    // Both Material controls can emit opened before their panel view query resolves.
    const render = afterNextRender(
      () => {
        if (control.panel) this.observe(control.panel.nativeElement, origin, boundary);
      },
      { injector: this.injector },
    );
    this.disconnect = () => render.destroy();
  }

  private observe(panel: HTMLElement, origin: HTMLElement, boundary: DatatableFilterPanelBoundary): void {
    const document = origin.ownerDocument;
    const viewport = document.defaultView;
    if (!viewport) return;
    const datatable = boundary === "datatable" ? origin.closest("ngx-mat-datatable") : null;

    const update = (): void => {
      const field = origin.getBoundingClientRect();
      const viewportBottom = document.documentElement.clientHeight;
      const bottom = Math.min(
        datatable?.getBoundingClientRect().bottom ?? viewportBottom,
        viewportBottom,
      );
      // Use the unanimated pane to detect Material's above-field fallback.
      const pane = panel.parentElement;
      if (!pane) return;
      const above = pane.getBoundingClientRect().bottom <= field.top;
      const space = above ? field.top : bottom - field.bottom;
      panel.style.maxHeight = `${Math.max(0, space - 8)}px`;
    };
    const onScroll = (event: Event): void => {
      if (event.target instanceof Node && panel.contains(event.target)) return;
      update();
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(origin);
    if (datatable) observer.observe(datatable);
    viewport.addEventListener("resize", update);
    document.addEventListener("scroll", onScroll, true);
    this.disconnect = () => {
      observer.disconnect();
      viewport.removeEventListener("resize", update);
      document.removeEventListener("scroll", onScroll, true);
    };
  }

  close(): void {
    this.disconnect?.();
    this.disconnect = undefined;
  }
}
