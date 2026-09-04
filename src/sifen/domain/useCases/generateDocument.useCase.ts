import { GenerateDocumentoElectronicoDto } from "../../../shared/clases/documento.dto";
import { SifenRepository } from "../repository/sifen.repository";

export class GenerateDocumentUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(generateDocumentoElectronicoDto: GenerateDocumentoElectronicoDto) {
    const xml = this.sifenRepository.generateDocument(
      generateDocumentoElectronicoDto,
    );

    return xml;
  }
}
