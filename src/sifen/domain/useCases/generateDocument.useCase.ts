import {
  GenerateDocumentoElectronicoDto,
  GenerateDocumentoElectronicoResultDto,
} from "../../../shared/clases/documento.dto";
import { SifenRepository } from "../repository/sifen.repository";

export class GenerateDocumentUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(
    generateDocumentoElectronicoDto: GenerateDocumentoElectronicoDto,
  ): GenerateDocumentoElectronicoResultDto {
    const { xml, cdc } = this.sifenRepository.generateDocument(
      generateDocumentoElectronicoDto,
    );

    return { xml, cdc };
  }
}
