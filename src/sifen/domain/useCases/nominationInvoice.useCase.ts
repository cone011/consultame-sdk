import { NominationInvoiceDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class NominationInvoiceUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(nominationInvoiceDto: NominationInvoiceDto) {
    const xml = this.sifenRepository.nominationInvoice(nominationInvoiceDto);

    return xml;
  }
}
