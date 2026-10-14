import { GenerateIdDto } from "./generateId.dto";

export interface NominationInvoiceDto extends GenerateIdDto {
  cdc: string;
  motivo: string;
  idTipoReceptor: number;
  idTipoOperacion: number;
  idPais: string;
  esContribuyente: boolean;
  /** iTiContRec: 1 = persona física, 2 = persona jurídica. Requerido si esContribuyente */
  idTipoContribuyente?: number;
  idTipoDocumento?: number;
  /** descripción del tipo de documento cuando idTipoDocumento = 9 (Otro) */
  otroTipoDocumento?: string;
  ruc?: string;
  digitoVerificado?: string | number;
  numeroDocumento?: string;
  razonSocial: string;
  nombreFantasia?: string;
  /** requerido si idTipoOperacion = 4 (B2F) */
  direccion?: string;
  /** requerido si se informa direccion */
  numeroCasa?: string;
  idDepartamento?: number;
  idDistricto?: number;
  idCiudad?: number;
  telefono?: string;
  celular?: string;
  email?: string;
  codigoCliente?: string;
}
