import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { NgxSpinnerService } from "ngx-spinner";
import { MessageService } from "primeng/api";
import { ButtonModule } from "primeng/button";
import { CardModule } from "primeng/card";
import { FileUploadModule } from "primeng/fileupload";
import { InputSwitchModule } from "primeng/inputswitch";
import { InputTextModule } from "primeng/inputtext";
import { timer } from "rxjs";
import { SlidersService } from "../../../../../core/services/r-sliders/sliders.service";
import { OnlyNumberDirective } from "../../../../../only-number.directive";

@Component({
  selector: "app-b-slider-add",
  standalone: true,
  imports: [
    ButtonModule,
    FileUploadModule,
    CardModule,
    InputSwitchModule,
    InputTextModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    CommonModule,
    OnlyNumberDirective
  ],
  templateUrl: "./b-slider-add.component.html",
  styleUrl: "./b-slider-add.component.scss",
  providers: [MessageService],
})
export class BSliderAddComponent implements OnInit {
  submitForm!: FormGroup;
  isEditing = false;
  sliderId: string | null = null;
  errorMessage: string = "";
  originalData: any = {};

  private fb = inject(FormBuilder);
  private slidersService = inject(SlidersService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private activatedRoute = inject(ActivatedRoute);

  ngOnInit() {
    this.initializeForm();

    if (this.activatedRoute.snapshot.data["slider"]) {
      this.isEditing = true;
      const response = this.activatedRoute.snapshot.data["slider"];
      const sliderData = response.data || response.slider || response;
      this.sliderId = sliderData.id;
      this.originalData = { ...sliderData };
      this.submitForm.patchValue(sliderData);

      this.makeImageOptional();
    }
  }

  private initializeForm() {
    this.submitForm = this.fb.group({
      image_ar: ["", [Validators.required]],
      image_en: ["", [Validators.required]],
      sort_order: ["", [Validators.required, Validators.min(0)]],
      status: [true, [Validators.required]],
    });
  }

  private makeImageOptional() {
    this.submitForm.get("image_ar")?.clearValidators();
    this.submitForm.get("image_en")?.clearValidators();
    this.submitForm.updateValueAndValidity();
  }

  saveForm() {
    this.submitForm.markAllAsTouched();
    this.errorMessage = "";

    if (this.submitForm.invalid) return;

    const fd = new FormData();
    this.ngxSpinnerService.show("actionsLoader");
    this.messageService.clear();

    if (this.isEditing) {
      const currentSortOrder = this.submitForm.get("sort_order")?.value;
      if (currentSortOrder !== this.originalData.sort_order) {
        fd.append("sort_order", currentSortOrder);
      }

      const currentStatus = this.submitForm.get("status")?.value;
      const originalStatus = Boolean(this.originalData.status);
      if (currentStatus !== originalStatus) {
        fd.append("status", currentStatus ? '1' : '0');
      }
    } else {
      fd.append("sort_order", this.submitForm.get("sort_order")?.value);
      fd.append("status", this.submitForm.get("status")?.value ? '1' : '0');
    }

    // Append images if they are File objects (uploaded via file select)
    const imageAr = this.submitForm.get("image_ar")?.value;
    if (imageAr && typeof imageAr === "object") {
      fd.append("image_ar", imageAr);
    }

    const imageEn = this.submitForm.get("image_en")?.value;
    if (imageEn && typeof imageEn === "object") {
      fd.append("image_en", imageEn);
    }

    if (this.isEditing && this.sliderId) {
      this.slidersService.updateSlider(this.sliderId, fd).subscribe({
        next: () => {
          this.router.navigate(["/dashboard/sliders"]);
          this.messageService.add({ severity: "success", summary: "Updated", detail: "Slider updated successfully" });
          timer(200).subscribe(() => this.ngxSpinnerService.hide("actionsLoader"));
        },
        error: (error: HttpErrorResponse) => {
          this.ngxSpinnerService.hide("actionsLoader");
          if (error.error?.errors?.image_ar) {
            this.errorMessage = error.error.errors.image_ar[0];
          } else {
            this.errorMessage = "An error occurred while updating the slider.";
          }
        },
      });
    } else {
      this.slidersService.addSlider(fd).subscribe({
        next: () => {
          this.router.navigate(["/dashboard/sliders"]);
          this.messageService.add({ severity: "success", summary: "Added", detail: "Slider added successfully" });
          timer(200).subscribe(() => this.ngxSpinnerService.hide("actionsLoader"));
        },
        error: (error: HttpErrorResponse) => {
          this.ngxSpinnerService.hide("actionsLoader");
          if (error.error?.errors?.image_ar) {
            this.errorMessage = error.error.errors.image_ar[0];
          } else {
            this.errorMessage = "An error occurred while adding the slider.";
          }
        },
      });
    }
  }

  onFileSelect(event: any, fieldName: string): void {
    const files = event.files;
    if (files && files.length > 0) {
      const file = files[0];
      this.submitForm.patchValue({ [fieldName]: file });
    }
  }

  clearImage(fieldName: string): void {
    this.submitForm.patchValue({ [fieldName]: "" });
    this.submitForm.get(fieldName)?.setValidators([Validators.required]);
    this.submitForm.get(fieldName)?.updateValueAndValidity();
  }

  getTypeOf(value: any): string {
    return typeof value;
  }
}
