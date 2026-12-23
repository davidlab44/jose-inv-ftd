import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { QaPage } from './qa';

const routes: Routes = [
  {
    path: '',
    component: QaPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class QaPageRoutingModule { }
