export interface ISlider {
  id: number;
  image_ar: string;
  image_en: string;
  status: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  image: string;
}

export interface IGetAllSliders {
  success: boolean;
  sliders: ISlider[];
}
