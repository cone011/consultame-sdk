import { ConsultBatchDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class ConsultBatchUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(consultBatchDto: ConsultBatchDto) {
    const batch = this.sifenRepository.consultBatch(consultBatchDto);

    return batch;
  }
}
