import { ResponseDigitalSign } from "../../../shared/dto/responseDigitalSign.dto";
import { SifenRepository } from "../repository/sifen.repository";

export class SignedXmlUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(xml: string, tag: string, responseDigitalSign: ResponseDigitalSign) {
    const xmlSigned = this.sifenRepository.signedXml(
      xml,
      tag,
      responseDigitalSign,
    );

    return xmlSigned;
  }
}
