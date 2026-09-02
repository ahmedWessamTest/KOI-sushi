import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { SlidersService } from '../../services/r-sliders/sliders.service';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export const sliderDetailsResolver: ResolveFn<any> = (route, state) => {
  const slidersService = inject(SlidersService);
  const id = route.paramMap.get('id');
  if (id) {
    return slidersService.getSliderById(id).pipe(
      catchError(error => {
        return of(null);
      })
    );
  }
  return of(null);
};
