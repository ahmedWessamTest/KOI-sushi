import { CommonModule } from "@angular/common";
import { Component, ElementRef, inject, QueryList, ViewChildren } from "@angular/core";
import { Router } from "@angular/router";
import { FormsModule } from "@angular/forms";
import dayjs, { Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import isBetween from "dayjs/plugin/isBetween";
import { NgxDaterangepickerMd } from "ngx-daterangepicker-material";
import { NgxSpinnerService } from "ngx-spinner";
import { CardModule } from "primeng/card";
import { DropdownModule } from "primeng/dropdown";
import { MultiSelectModule } from "primeng/multiselect";
import { PanelModule } from "primeng/panel";
import { TableModule } from "primeng/table";
import { finalize } from "rxjs";
import { ISuperAdminResponse } from "../../../../core/Interfaces/m-home/IHomeStatics";
import { HomeService } from "../../../../core/services/m-home-statics/home.service";
import { ChartsComponent } from "./charts/charts.component";
import { HourlyAnalyticsComponent } from "./hourly-analytics/hourly-analytics.component";

dayjs.extend(isBetween);
dayjs.extend(customParseFormat);

@Component({
  selector: "app-a-dashboard-home",
  standalone: true,
  imports: [
    CardModule,
    PanelModule,
    MultiSelectModule,
    DropdownModule,
    TableModule,
    CommonModule,
    FormsModule,
    NgxDaterangepickerMd,
    ChartsComponent,
    HourlyAnalyticsComponent,
  ],
  templateUrl: "./a-dashboard-home.component.html",
  styleUrl: "./a-dashboard-home.component.scss",
})
export class ADashboardHomeComponent {
  private ngxSpinnerService = inject(NgxSpinnerService);
  private router = inject(Router);

  @ViewChildren("dateInputs") dateInputs!: QueryList<ElementRef>;

  name: string = "";

  private homeService = inject(HomeService);

  isAdmin = false;

  Statics!: ISuperAdminResponse;
  allBranches: any
  selectedBranch: string = "all";

  ngOnInit(): void {
    this.getDashboardData();
    if (JSON.parse(localStorage.getItem("user")!).role === "super-admin") this.isAdmin = true;
    this.name = JSON.parse(localStorage.getItem("user")!).name;


  }

  getDashboardData(firstDate?: string, secondDate?: string): void {
    const today = dayjs().format("YYYY-MM-DD");
    const start = firstDate ?? today;
    const end = secondDate ?? today;
    this.homeService
      .getHomeStatics(start, end)
      .pipe(finalize(() => { }))
      .subscribe((data) => {
        this.Statics = data;
        this.allBranches = data.branches;
      });
  }

  isDropdownOpen = false;
  isDateFiltered = false;
  activeDateRangeLabel = "";
  activeViewMode: "today" | "all" | "custom" = "today";

  selectedRange: any = {
    startDate: dayjs(),
    endDate: dayjs(),
  };

  datePresets: any = {
    Today: [dayjs().format("YYYY-MM-DD"), dayjs().format("YYYY-MM-DD")],
    Yesterday: [dayjs().subtract(1, "day").format("YYYY-MM-DD"), dayjs().subtract(1, "day").format("YYYY-MM-DD")],
    "Last 7 Days": [dayjs().subtract(7, "day").format("YYYY-MM-DD"), dayjs().format("YYYY-MM-DD")],
    "Last 30 Days": [dayjs().subtract(30, "day").format("YYYY-MM-DD"), dayjs().format("YYYY-MM-DD")],
    "This Month": [dayjs().startOf("month").format("YYYY-MM-DD"), dayjs().endOf("month").format("YYYY-MM-DD")],
    "Last Month": [
      dayjs().subtract(1, "month").startOf("month").format("YYYY-MM-DD"),
      dayjs().subtract(1, "month").endOf("month").format("YYYY-MM-DD"),
    ],
    "Custom Range": null,
  };

  // datePresetsKeys = Object.keys(this.datePresets);
  selected!: { start: Dayjs; end: Dayjs };

  toggleDropdown() {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  applyFilter() {
    this.isDropdownOpen = false; // Close dropdown after applying
    this.ngxSpinnerService.show("actionsLoader");

    const labelParts = this.selectedRange?.chosenLabel?.split(" - ");
    const firstDate =
      labelParts?.[0] ||
      (this.selectedRange?.startDate ? dayjs(this.selectedRange.startDate).format("YYYY-MM-DD") : undefined);
    const secondDate =
      labelParts?.[1] ||
      (this.selectedRange?.endDate ? dayjs(this.selectedRange.endDate).format("YYYY-MM-DD") : undefined);

    this.homeService
      .getHomeStatics(firstDate, secondDate)
      .pipe(finalize(() => this.ngxSpinnerService.hide("actionsLoader")))
      .subscribe((data) => {
        this.Statics = data;
        this.isDateFiltered = true;
        this.activeViewMode = "custom";
        this.activeDateRangeLabel = this.formatDateRangeLabel(firstDate, secondDate);
      });
  }

  setViewMode(mode: "today" | "all") {
    if (mode === "today") {
      if (this.activeViewMode === "today") return;
      this.resetFilter();
      return;
    }

    if (this.activeViewMode === "all") return;
    this.isDropdownOpen = false;
    this.isDateFiltered = false;
    this.activeViewMode = "all";
    this.activeDateRangeLabel = "";
    this.ngxSpinnerService.show("actionsLoader");

    this.homeService
      .getHomeStatics()
      .pipe(finalize(() => this.ngxSpinnerService.hide("actionsLoader")))
      .subscribe((data) => {
        this.Statics = data;
        this.allBranches = data.branches;
      });
  }

  resetFilter() {
    this.isDropdownOpen = false;
    this.isDateFiltered = false;
    this.activeViewMode = "today";
    this.activeDateRangeLabel = "";
    this.selectedRange = {
      startDate: dayjs(),
      endDate: dayjs(),
    };
    this.ngxSpinnerService.show("actionsLoader");

    const today = dayjs().format("YYYY-MM-DD");
    this.homeService
      .getHomeStatics(today, today)
      .pipe(finalize(() => this.ngxSpinnerService.hide("actionsLoader")))
      .subscribe((data) => {
        this.Statics = data;
        this.allBranches = data.branches;
      });
  }

  private formatDateRangeLabel(firstDate?: string, secondDate?: string): string {
    if (firstDate && secondDate) {
      const start = dayjs(firstDate);
      const end = dayjs(secondDate);
      if (start.isValid() && end.isValid()) {
        return start.isSame(end, "day")
          ? start.format("MMM D, YYYY")
          : `${start.format("MMM D, YYYY")} – ${end.format("MMM D, YYYY")}`;
      }
      return firstDate === secondDate ? firstDate : `${firstDate} – ${secondDate}`;
    }
    return this.selectedRange?.chosenLabel || "Filtered Range";
  }

  onDateSelected(event: any) {
    this.selectedRange = event;
  }

  navigateToBranch(id: number) {
    this.router.navigate(['/dashboard/branch-details', id]);
  }
}
