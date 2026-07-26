import { GenerateIdDto } from "./generateId.dto";

export interface ConsultDocumentDto extends GenerateIdDto {
  id: number;
  cdc: string;
}
