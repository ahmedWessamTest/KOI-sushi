import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const superAdminGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const userJson = localStorage.getItem('user');

  if (userJson) {
    try {
      const user = JSON.parse(userJson);
      if (user.role === 'super-admin') {
        return true;
      } else {
        if (user.branch_id) {
          router.navigate(['/dashboard/branch-details', user.branch_id]);
        } else {
          router.navigate(['/login']);
        }
        return false;
      }
    } catch (e) {
      router.navigate(['/login']);
      return false;
    }
  }

  router.navigate(['/login']);
  return false;
};
