import { CommonModule } from "@angular/common";
import { Component, ElementRef, inject, OnInit, QueryList, ViewChildren } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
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
import { ISuperAdminResponse } from "../../../../../core/Interfaces/m-home/IHomeStatics";
import { HomeService } from "../../../../../core/services/m-home-statics/home.service";
import { ChartsComponent } from "../charts/charts.component";
import { HourlyAnalyticsComponent } from "../hourly-analytics/hourly-analytics.component";

dayjs.extend(isBetween);
dayjs.extend(customParseFormat);

@Component({
  selector: "app-branch-details",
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
  templateUrl: "./branch-details.component.html",
  styleUrl: "./branch-details.component.scss",
})
export class BranchDetailsComponent implements OnInit {
  private ngxSpinnerService = inject(NgxSpinnerService);
  private homeService = inject(HomeService)
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  activeBranchId: number = 0;
  branchName: string = "";
  isAdmin: boolean = false;
  Statics!: ISuperAdminResponse;

  @ViewChildren("dateInputs") dateInputs!: QueryList<ElementRef>;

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

  ngOnInit(): void {
    this.checkAdmin()
    this.route.paramMap.subscribe((params) => {
      const id = params.get("id");
      if (id) {
        this.activeBranchId = +id;
        this.getDashboardData();
      } else {
        this.router.navigate(['/dashboard']);
      }
    });
  }
  checkAdmin() {
    if (JSON.parse(localStorage.getItem('user')!).role === 'super-admin')
      this.isAdmin = true;
  }
  getDashboardData(filterParams: any = {}): void {
    const today = dayjs().format("YYYY-MM-DD");
    const start = filterParams.start ?? today;
    const end = filterParams.end ?? today;
    this.ngxSpinnerService.show("actionsLoader");
    this.homeService
      .getHomeStatics(start, end, "", this.activeBranchId)
      .pipe(finalize(() => this.ngxSpinnerService.hide("actionsLoader")))
      .subscribe((data) => {
        this.Statics = data;

        // Find branch name from the branches array to display it
        if (data.branches) {
          const branch = data.branches.find((b: any) => b.id === this.activeBranchId);
          if (branch) {
            this.branchName = branch.title_en;
          }
        }
      });
  }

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
      .getHomeStatics(firstDate, secondDate, "", this.activeBranchId)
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
      .getHomeStatics(undefined, undefined, "", this.activeBranchId)
      .pipe(finalize(() => this.ngxSpinnerService.hide("actionsLoader")))
      .subscribe((data) => {
        this.Statics = data;
        if (data.branches) {
          const branch = data.branches.find((b: any) => b.id === this.activeBranchId);
          if (branch) {
            this.branchName = branch.title_en;
          }
        }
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
    this.getDashboardData();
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

  goBack() {
    this.router.navigate(['/dashboard']);
  }
}
