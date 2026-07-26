import { GenerateIdDto } from "./generateId.dto";

export interface CancelInvoiceDto extends GenerateIdDto {
  cdc: string;
  motivo: string;
}
