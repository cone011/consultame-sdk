import { GenerateIdDto } from "./generateId.dto";

export interface InvalidationInvoiceDto extends GenerateIdDto {
  timbrado: string;
  establecimiento: number;
  puntoExpedicion: number;
  desde: number;
  hasta: number;
  tipoDocumento: number;
  motivo: string;
}
