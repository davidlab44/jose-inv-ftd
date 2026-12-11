import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';

import { ProjectResourcesComponent } from './project-resources.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule.forChild([
      {
        path: '',
        component: ProjectResourcesComponent
      }
    ])
  ],
  declarations: [
    ProjectResourcesComponent
  ],
  exports: [
    ProjectResourcesComponent
  ]
})
export class ProjectResourcesModule {}



/*import { NgModule } from '@angular/core';*/
/*import { CommonModule } from '@angular/common';*/
/*import { IonicModule } from '@ionic/angular';*/
/*import { ProjectResourcesComponent } from './project-resources.component';*/

/*@NgModule({*/
  /*imports: [CommonModule, IonicModule],*/
  /*declarations: [ProjectResourcesComponent],*/
  /*exports: [ProjectResourcesComponent]*/
/*})*/
/*export class ProjectResourcesModule {}*/
