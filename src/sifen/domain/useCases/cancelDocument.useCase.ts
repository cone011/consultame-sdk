import { CancelInvoiceDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class CancelDocumentUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(cancelInvoiceDto: CancelInvoiceDto) {
    const xml = this.sifenRepository.cancelationInvoice(cancelInvoiceDto);

    return xml;
  }
}
