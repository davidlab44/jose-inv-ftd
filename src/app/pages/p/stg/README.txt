Install g/ in src/app/pages/p/stg/g/.
Route: path 'mnt-t-getall' (existing CCO navigation), or change CCO navigation to 'p-stg/g'.
Lazy module: import('../p/stg/g/g.module').then(m => m.GPageModule), adjust relative path.
Run SQL after verifying physical table name (stg or mnt_stg), grant EXECUTE to actual API role.
Add method from stg.service.method.txt using existing base URL, HTTP client and auth headers.
CRUD assumes getAll(), post(data), patch(id,data), delete(id) return Observables.
Stages are shared by CC: stg.data.id_cc = selected CCO.data.id_cc.
Reordering is disabled during search; order is normalized to 1..N within CC.
Concurrent reorder/create by different users is not protected against lost ordering updates.
The CCO breadcrumb sends minimal parent {i: id_cc}; the CC name may not display on that return.
No Angular project or database was available for integration testing.
