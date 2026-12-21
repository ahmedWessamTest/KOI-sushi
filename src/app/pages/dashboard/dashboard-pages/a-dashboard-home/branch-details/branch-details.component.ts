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
  private homeService = inject(HomeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  activeBranchId: number = 0;
  branchName: string = "";

  Statics!: ISuperAdminResponse;

  @ViewChildren("dateInputs") dateInputs!: QueryList<ElementRef>;

  isDropdownOpen = false;

  selectedRange: any = {
    startDate: dayjs().subtract(7, "day").toDate(),
    endDate: dayjs().toDate(),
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

  getDashboardData(filterParams: any = {}): void {
    this.ngxSpinnerService.show("actionsLoader");
    this.homeService
      .getHomeStatics(filterParams.start, filterParams.end, "", this.activeBranchId)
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
    
    this.homeService
      .getHomeStatics(this.selectedRange.chosenLabel?.split(" - ")[0], this.selectedRange.chosenLabel?.split(" - ")[1],"",this.activeBranchId)
      .subscribe((data) => {
        this.ngxSpinnerService.hide("actionsLoader");
        this.Statics = data;
      });
  }

  onDateSelected(event: any) {
    this.selectedRange = event;
  }
  
  goBack() {
    this.router.navigate(['/dashboard']);
  }
}
