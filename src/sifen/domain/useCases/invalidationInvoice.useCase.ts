import { InvalidationInvoiceDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class InvalidationInvoiceUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(invalidationInvoiceDto: InvalidationInvoiceDto) {
    const xml = this.sifenRepository.invalidationInvoice(
      invalidationInvoiceDto,
    );

    return xml;
  }
}
