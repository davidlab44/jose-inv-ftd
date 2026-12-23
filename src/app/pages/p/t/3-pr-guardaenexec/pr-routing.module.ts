import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { PrPage } from './pr';

const routes: Routes = [
  {
    path: '',
    component: PrPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PrPageRoutingModule { }
