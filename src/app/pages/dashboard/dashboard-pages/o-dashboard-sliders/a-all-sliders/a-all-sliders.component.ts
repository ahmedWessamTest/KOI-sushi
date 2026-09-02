import { NgOptimizedImage } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputSwitchModule } from 'primeng/inputswitch';
import { Table, TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { timer } from 'rxjs';
import { LoadingDataBannerComponent } from '../../../../../shared/components/loading-data-banner/loading-data-banner.component';
import { NoDataFoundBannerComponent } from '../../../../../shared/components/no-data-found-banner/no-data-found-banner.component';
import { ISlider } from '../../../../../core/Interfaces/r-sliders/ISlider';
import { SlidersService } from '../../../../../core/services/r-sliders/sliders.service';
import { ImageModule } from 'primeng/image';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-a-all-sliders',
  standalone: true,
  imports: [
    ButtonModule,
    TableModule,
    FormsModule,
    ToastModule,
    InputSwitchModule,
    LoadingDataBannerComponent,
    NoDataFoundBannerComponent,
    ImageModule,
    RouterLink
  ],
  templateUrl: './a-all-sliders.component.html',
  styleUrl: './a-all-sliders.component.scss',
  providers: [MessageService]
})
export class AAllSlidersComponent implements OnInit {
  sliders: ISlider[] = [];
  filteredSliders: ISlider[] = [];

  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private slidersService = inject(SlidersService);

  ngOnInit(): void {
    this.fetchData();
  }

  fetchData() {
    this.ngxSpinnerService.show('actionsLoader');
    this.slidersService.getAllSliders().subscribe({
      next: (response) => {
        if (response.success) {
          this.sliders = response.sliders;
          this.filteredSliders = [...this.sliders];
        }
        this.ngxSpinnerService.hide('actionsLoader');
      },
      error: () => {
        this.ngxSpinnerService.hide('actionsLoader');
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load sliders',
        });
      },
    });
  }

  toggleSliderStatus(slider: ISlider) {
    this.ngxSpinnerService.show('actionsLoader');
    this.messageService.clear();

    const updatedStatus = !slider.status;
    this.slidersService.toggleSliderStatus(slider.id).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Updated',
          detail: `Slider ${updatedStatus ? 'Enabled' : 'Disabled'} successfully`,
        });
        timer(200).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
        slider.status = updatedStatus;
      },
      error: () => {
        this.ngxSpinnerService.hide('actionsLoader');
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update slider status',
        });
      }
    });
  }


}
