import { GenerateIdDto } from "./generateId.dto";

export interface GenerateBatchDto extends GenerateIdDto {
  xml: string;
}
