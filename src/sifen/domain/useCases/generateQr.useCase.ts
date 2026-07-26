import { GenerationQrDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class GenerateQrUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  async execute(generationQrDto: GenerationQrDto): Promise<string> {
    const generationQr = await this.sifenRepository.generateQr(generationQrDto);

    return generationQr;
  }
}
