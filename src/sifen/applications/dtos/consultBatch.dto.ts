import { GenerateIdDto } from "./generateId.dto";

export interface ConsultBatchDto extends GenerateIdDto {
  codigoLote: string;
}
