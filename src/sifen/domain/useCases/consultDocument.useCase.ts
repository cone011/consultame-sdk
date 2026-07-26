import { ConsultDocumentDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class ConsultDocumentUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(consultDocumentDto: ConsultDocumentDto) {
    const document = this.sifenRepository.consultDocument(consultDocumentDto);

    return document;
  }
}
