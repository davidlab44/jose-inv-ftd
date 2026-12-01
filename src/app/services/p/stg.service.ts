import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { tap } from 'rxjs/operators';
import { BehaviorSubject, of } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class StgService {

  private apiUrl = environment.pimApiHost;
  private cache: any[] | null = null;
  private storageKey = 'productos_cache';
  private productos$ = new BehaviorSubject<any[] | null>(null);
  private model:string='p_stg'

  constructor(private http: HttpClient) {}

  getAll(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${this.model}`);
  }

  urlAllProducts(limit = 20): string {
    return `${this.apiUrl}/${this.model}?limit=${limit}`;
  }

  private urlLastProducts(limit = 20): string {
    return `${this.apiUrl}/${this.model}?order=id.desc&limit=${limit}`;
  }

  private urlNext20Desc(since_id: number, limit = 20): string {
    return `${this.apiUrl}/${this.model}?id=lt.${since_id}&order=id.desc&limit=${limit}`;
  }

  getRecents(limit = 20): Observable<any[]> {
    return this.http.get<any[]>(this.urlLastProducts(limit));
  }

  post(data:any): Observable<any> {
    const url = `${this.apiUrl}/${this.model}?select=*`;
    const item = {
      data: data
    };
    return this.http.post(url, item, {
      headers: {'Content-Type': 'application/json','Prefer': 'return=representation'}
    });
  }

  addProdrexItems(items: any[]): Observable<any> {
    console.log("request",items)
    const url = `${this.apiUrl}/${this.model}`;
    return this.http.post(url, items, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }

  delete(id: number): Observable<any> {
    const url = `${this.apiUrl}/${this.model}?id=eq.${id}`;
    return this.http.delete(url, {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // apiUrl must be the PostgREST base URL, not the /stg endpoint.
  updateOrderBulk(idCc: number, items: { id: number; order: number }[]) {
    return this.http.post<number>(`${this.apiUrl}/rpc/update_stg_order_bulk`, {
      p_id_cc: idCc,
      p_items: items
    });
  }


  getOne(id: number): Observable<any> {
    const url = `${this.apiUrl}/${this.model}?id=eq.${id}`;
    return this.http.get<any[]>(url);
  }



  postDataList(list: any[]): Observable<any> {
    const url = `${this.apiUrl}/${this.model}?select=*`;
    const items = list.map((data) => ({
      data: data
    }));
    console.log('postList url',url)
    console.log('items',items)
    return this.http.post(url, items, {
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      }
    });
  }

  postDataListStrgth(list: any[]): Observable<any> {
    const url = `${this.apiUrl}/${this.model}?select=*`;

    const items = list.map((item) => ({
      data: item
    }));

    console.log('postList url', url);
    console.log('items', items);

    return this.http.post(url, items, {
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      }
    });
  }

  patch(id: number, updatedElement: any): Observable<any> {
    const url = `${this.apiUrl}/${this.model}?id=eq.${id}`;
    const body = {
      data: updatedElement
    };
    return this.http.patch(url, body, {
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      }
    });
  }

  //COMO USAR MI CUSTOM METODO PATCH_DATA_ATTRIB
  /*curl -i -X POST 'https://bk-test.axap.org/rpc/patch_data_attribute' \*/
  /*-H 'Content-Type: application/json' \*/
  /*-H 'Prefer: return=representation' \*/
  /*-d '{*/
    /*"p_table": "usr",*/
    /*"p_id": 6,*/
    /*"p_attribute": "ctg",*/
    /*"p_value": 15*/
  /*}'*/
  patchDataAttribute(table: string, id: number, attribute: string, value: any): Observable<any> {
    const url = `${this.apiUrl}/rpc/patch_data_attribute`;
    const body = { p_table: table, p_id: id, p_attribute: attribute, p_value: value };
    console.log('urlpatchdataatttrib',url)
    console.log('bodypatchdataattrib',body)
    return this.http.post(url, body, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }







}

