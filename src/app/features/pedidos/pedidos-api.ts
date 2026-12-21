import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pedido, PedidoInput } from './pedido';

@Injectable({ providedIn: 'root' })
export class PedidosApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/pedidos`;

  crear(datos: PedidoInput): Observable<Pedido> {
    return this.http.post<Pedido>(this.url, datos);
  }

  mios(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(`${this.url}/mios`);
  }

  obtenerMio(id: number): Observable<Pedido> {
    return this.http.get<Pedido>(`${this.url}/mios/${id}`);
  }

  obtener(id: number): Observable<Pedido> {
    return this.http.get<Pedido>(`${this.url}/${id}`);
  }

  todos(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(`${this.url}/todos`);
  }

  descargarPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/pdf`, { responseType: 'blob' });
  }
}