import { GenerateBatchDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class GenerateBatchUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(generateBatchDto: GenerateBatchDto) {
    const batch = this.sifenRepository.generateBatch(generateBatchDto);

    return batch;
  }
}
