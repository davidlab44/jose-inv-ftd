import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TabsPage } from './tabs-page';
import { SchedulePage } from '../schedule/schedule';
import { ScnbrcdPage } from '../scnbrcd/scnbrcd';

const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'schedule',
        children: [
          {
            path: '',
            component: SchedulePage,
          },
        ]
      },
      {
        path: 'map',
        children: [
          {
            path: '',
            loadChildren: () => import('../map/map.module').then(m => m.MapModule)
          }
        ]
      },
      {
        path: 'scnbrcd',
        children: [
          {
            path: '',
            loadChildren: () => import('../scnbrcd/scnbrcd.module').then(m => m.ScnbrcdModule)
          }
        ]
      },
      {
        path: 'readprd',
        children: [
          {
            path: '',
            loadChildren: () => import('../readprd/readprd.module').then(m => m.ReadprdModule)
          }
        ]
      },
      {
        path: 'readren',
        children: [
          {
            path: '',
            loadChildren: () => import('../readren/readren.module').then(m => m.ReadrenModule)
          }
        ]
      },
      {
        path: 'prodrex',
        children: [
          {
            path: '',
            loadChildren: () => import('../prodrex/prodrex.module').then(m => m.ProdrexModule)
          }
        ]
      },
      {
        path: 'glpprices',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/price/price.module').then(m => m.PriceModule)
          }
        ]
      },     
      {
        path: 'replenishment-allocated',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/alloc/alloc.module').then(m => m.AllocModule)
          }
        ]
      },
      {
        path: 'asset-supply-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/supply/post/post.module').then(m => m.AssetSupplyPostModule)
          }
        ]
      },
      {
        path: 'ats-ats-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../ats/ats/getall/getall.module').then(m =>m.GetallModule )
          }
        ]   
      },
      {
        path: 'rpl-geo-get',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/geo/get/getall.module').then(m =>m.GetallModule)
          }
        ]   
      },
      {
        path: 'rpl-lctn-get',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/lctn/get/getall.module').then(m =>m.GetallModule)
          }
        ]   
      },
      {
        path: 'ats-ats-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../ats/ats/post/post.module').then(m =>m.AssetSupplyPostModule )
          }
        ]
      },
      {
        path: 'ats-ats-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../ats/ats/patch/post.module').then(m =>m.AssetSupplyPostModule )
          }
        ]
      },
      {
        path: 'ats-src-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../ats/src/getall/getall.module').then(m =>m.GetallModule )
          }
        ]   
      },
      {
        path: 'ats-src-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../ats/src/post/post.module').then(m =>m.AssetSupplyPostModule )
          }
        ]
      },
      {
        path: 'sgc-in-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../mnt/in/post/post.module').then(m =>m.AssetSupplyPostModule)
          }
        ]
      },
      {
        path: 'sgc-in-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../mnt/in/getall/getall.module').then(m =>m.GetallModule)
          }
        ]
      },
      /*{*/
        /*path: 'mnt-drag-getall',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/drag/getall/getall.module').then(m =>m.GetallModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-stg-getall',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/stg/getall/getall.module').then(m =>m.GetallModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-stg-post',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/stg/post/post.module').then(m =>m.AssetSupplyPostModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-patch',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/t/patch/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-ini',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren:()=>import('../mnt/t/ini/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-end',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren:()=>import('../mnt/t/end/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-boss-getall',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren:()=>import('../mnt/boss/getall/getall.module').then(m =>m.GetallModule)*/
          /*}*/
        /*]*/
       /*}, */   
/*     {*/
        /*path: 'mnt-boss-post',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren:()=>import('../mnt/boss/post/post.module').then(m =>m.AssetSupplyPostModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-ws-ws',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren:()=>import('../mnt/ws/ws/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-ws-own',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren:()=>import('../mnt/ws/own/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-exec',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/t/exec/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-jse',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/t/jse/patch.module').then(m =>m.PatchModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-getall',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/t/getall/getall.module').then(m =>m.GetallModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-t-post',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/t/post/post.module').then(m =>m.AssetSupplyPostModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-mnt-getall',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/mnt/getall/getall.module').then(m =>m.GetallModule)*/
          /*}*/
        /*]*/
      /*},*/
      /*{*/
        /*path: 'mnt-mnt-post',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../mnt/mnt/post/post.module').then(m =>m.AssetSupplyPostModule)*/
          /*}*/
        /*]*/
      /*},*/
      {
        path: 'asset-stock-categ',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/stock/categ/readprd.module').then(m =>m.ReadprdModule )
          }
        ]
      },
      {
        path: 'asset-stock-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/stock/post/post.module').then(m => m.AssetSupplyPostModule)
          }
        ]
      },
      {
        path: 'asset-supply-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/supply/patch/patch.module').then(m => m.AssetSupplyPatchModule)
          }
        ]
      },
      {
        path: 'asset-supply-out',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/supply/out/out.module').then(m => m.AssetSupplyOutModule)
          }
        ]
      },
      { 
        path: 'asset-supply-readprdct',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/supply/readprdct/readprdct.module').then(m => m.AssetSupplyReadprdctModule)
          }
        ]
      },
      { 
        path: 'asset-supply-reorder',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/supply/reorder/reorder.module').then(m => m.AssetSupplyReorderModule)
          }
        ]
      },
      {
        path: 'replenishment-withdrawn-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/withdrawn/getall/getall.module').then(m => m.GetallModule)
          }
        ]
      },
     {
        path: 'replenishment-twin-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/twin/getall/getall.module').then(m => m.GetallModule)
          }
        ]
      },
      {
        path: 'replenishment-vendor-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/vendor/patch/patch.module').then(m => m.PatchModule)
          }
        ]
      },
      {
        path: 'replenishment-scale-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/scale/patch/patch.module').then(m => m.PatchModule)
          }
        ]
      },
      {
        path: 'replenishment-in-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/in/patch/patch.module').then(m => m.PatchModule)
          }
        ]
      },
      {
        path: 'replenishment-in-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/in/post/post.module').then(m => m.PostModule)
          }
        ]
      },
      {
        path: 'replenishment-out-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/out/patch/patch.module').then(m => m.PatchModule)
          }
        ]
      },
      {
        path: 'replenishment-get-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../replenishment/get/getall/getall.module').then(m => m.GetallModule)
          }
        ]
      },

      {
        path: 'prch-in-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../prch/in/post/post.module').then(m => m.AssetSupplyPostModule)
          }
        ]
      },


      {
        path: 'cert-main-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../cert/main/getall/getall.module').then(m => m.GetallModule)
          }
        ]
      },

      {
        path: 'cert-main-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../cert/main/post/post.module').then(m => m.AssetSupplyPostModule)
          }
        ]
      },

      {
        path: 'prch-main-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../prch/main/getall/getall.module').then(m => m.GetallModule)
          }
        ]
      },

      {
        path: 'prch-main-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../prch/main/post/post.module').then(m => m.AssetSupplyPostModule)
          }
        ]
      },

      {
        path: 'asset-supply-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../asset/supply/post/post.module').then(m => m.AssetSupplyPostModule)
          }
        ]
      },
      {
        path: 'rpl-bulk-sail',
        children: [
          {
            path: '',
            loadChildren:()=>import('../replenishment/sail/sail/shipout-bulk.module').then(m=>m.ShipoutBulkModule)
          }
        ]
      },
      {
        path: 'tank-tank-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../tank/tank/post/tank.module').then(m => m.TankPageModule)
          }
        ]
      },
/*      {*/
        /*path: 'p-c-getall',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../p/c/getall/getall.module').then(m =>m.GetallModule)*/
          /*}*/
        /*]   */
      /*},*/
      {
        path: 'p-c-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/c/post/post.module').then(m =>m.AssetSupplyPostModule )
          }
        ]   
      },
/*      {*/
        /*path: 'p-exc-get',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../p/exc/get/get.module').then(m =>m.GetModule )*/
          /*}*/
        /*]   */
      /*},*/

      {
        path: 'p-exc-patch',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/exc/patch/patch.module').then(m =>m.PatchModule )
          }
        ]   
      },
      {
        path: 'p-exc-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/exc/end/patch.module').then(m =>m.PatchModule )
          }
        ]   
      },
      {
        path: 'p-cc-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/cc/getall/getall.module').then(m =>m.GetallPageModule )
          }
        ]   
      },
      {
        path: 'p-cco-getall',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/cco/getall/getall.module').then(m =>m.GetallPageModule )
          }
        ]   
      },
      {
        path: 'p-stg-g',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/stg/g/g.module').then(m =>m.GPageModule )
          }
        ]   
      },
/*      {*/
        /*path: 'p-t-g',*/
        /*children: [*/
          /*{*/
            /*path: '',*/
            /*loadChildren: () => import('../p/t/g/g.module').then(m =>m.GPageModule )*/
          /*}*/
        /*]   */
      /*},*/



      {
        path: 'p-tank-post',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/tank/post/tank.module').then(m => m.TankPageModule)
          }
        ]
      },

      {
        path: 'p-t-asgn',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/t/asgn/asgn.module').then(m => m.AsgnPageModule)
          }
        ]
      },
      {
        path: 'p-t-pr',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/t/pr/pr.module').then(m => m.PrModule)
          }
        ]
      },

      {
        path: 'p-t-dsb',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/t/dsb/dsb.module').then(m => m.DsbPageModule)
          }
        ]
      },


     {
        path: 'p-exc-end',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/exc/end/patch.module').then(m =>m.PatchModule )
          }
        ]   
      },

     {
        path: 'p-v-v',
        children: [
          {
            path: '',
            loadChildren: () => import('../p/v/project-resources/project-resources.module').then(m =>m.ProjectResourcesModule )
          }
        ]   
      },

      {
        path: '',
        redirectTo: '/app/tabs/schedule',
        pathMatch: 'full'
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TabsPageRoutingModule { }
