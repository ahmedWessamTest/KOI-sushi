import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { ChangeDetectorRef, Component } from "@angular/core";
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { NgxSpinnerModule } from "ngx-spinner";
import { ToastrService } from "ngx-toastr";
import { ButtonModule } from "primeng/button";
import { CheckboxModule } from "primeng/checkbox";
import { InputTextModule } from "primeng/inputtext";
import { PasswordModule } from "primeng/password";
import { finalize } from "rxjs";
import { DashboardFooterComponent } from "../../../pages/dashboard/dashboard-footer/dashboard-footer.component";
import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    ButtonModule,
    CheckboxModule,
    InputTextModule,
    FormsModule,
    ReactiveFormsModule,
    PasswordModule,
    DashboardFooterComponent,
  ],
  templateUrl: "./login.component.html",
  styleUrl: "./login.component.scss",
})
export class LoginComponent {
  userData: FormGroup;

  isErrorMessage: boolean = false;
  errorMessage: string = "wrong username or password !";

  isLoading: boolean = false;

  constructor(
    private authService: AuthService,
    private _Router: Router,
    private _ToastrService: ToastrService,
    private _cdr: ChangeDetectorRef
  ) {
    this.userData = new FormGroup({
      email: new FormControl("", [Validators.required]),
      password: new FormControl("", [Validators.required]),
      rememberMe: new FormControl(false),
    });
  }

  ngOnInit() {
    // Check if email is stored in localStorage
    const savedEmail = localStorage.getItem("savedEmail");
    if (savedEmail) {
      this.userData.controls["email"].setValue(savedEmail);
      this.userData.controls["rememberMe"].setValue(true);
      this.userData.updateValueAndValidity();
    }
  }

  onSignInFormSubmitClick() {
    this.isErrorMessage = false;

    if (this.userData.invalid || this.isLoading) {
      this.userData.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const { email, password, rememberMe } = this.userData.value;

    // Handle "Remember Me" functionality
    if (rememberMe) {
      localStorage.setItem("savedEmail", email);
    } else {
      localStorage.removeItem("savedEmail");
    }

    const userData = {
      email: email,
      password: password,
    };

    this.authService
      .login(userData)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this._cdr.detectChanges();
        })
      )
      .subscribe({
        next: (response: any) => {
          if (response.en_error) {
            this.errorMessage = response.en_error;
            this.isErrorMessage = true;
            this._ToastrService.error(this.errorMessage, "Login Failed");
            return;
          }
          if (response.admin) {
            this._ToastrService.success("Successfully logged in");
            localStorage.setItem("user", JSON.stringify({ ...response.admin, access_token: response.access_token }));
            this._Router.navigate(["/dashboard"]);
          }
        },
        error: (error: HttpErrorResponse) => {
          console.error(error);
          if (error.status === 401) {
            this.errorMessage =
              error.error?.en_error ||
              error.error?.message ||
              error.error?.error ||
              "Invalid username or password.";
          } else {
            this.errorMessage =
              error.error?.en_error ||
              error.error?.message ||
              "Something went wrong. Please try again.";
          }
          this.isErrorMessage = true;
          this._ToastrService.error(this.errorMessage, "Login Failed");
          this._cdr.detectChanges();
        },
      });
  }
}
