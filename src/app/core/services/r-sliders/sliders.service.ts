import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import { IGetAllSliders } from '../../Interfaces/r-sliders/ISlider';

@Injectable({
  providedIn: 'root'
})
export class SlidersService {
  constructor(private http: HttpClient) { }

  getAllSliders(): Observable<IGetAllSliders> {
    return this.http.get<IGetAllSliders>(`${WEB_SITE_BASE_URL}sliders`);
  }

  toggleSliderStatus(sliderId: number): Observable<any> {
    return this.http.post<any>(`${WEB_SITE_BASE_URL}sliders/${sliderId}/toggle`, {});
  }

  getSliderById(sliderId: string | number): Observable<any> {
    return this.http.get<any>(`${WEB_SITE_BASE_URL}sliders/${sliderId}`);
  }

  addSlider(data: any): Observable<any> {
    return this.http.post<any>(`${WEB_SITE_BASE_URL}sliders`, data);
  }

  updateSlider(sliderId: string | number, data: any): Observable<any> {
    return this.http.post<any>(`${WEB_SITE_BASE_URL}sliders/${sliderId}`, data);
  }
}
