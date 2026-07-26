import { ConsultRucDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class ConsultRucUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(consultRucDto: ConsultRucDto) {
    const ruc = this.sifenRepository.consultRuc(consultRucDto);

    return ruc;
  }
}
