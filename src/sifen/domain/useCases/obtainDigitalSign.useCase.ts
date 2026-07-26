import { DigitalSignDto } from "../../applications/dtos";
import { SifenRepository } from "../repository/sifen.repository";

export class ObtainDigitalSignUseCase {
  constructor(private readonly sifenRepository: SifenRepository) {}

  execute(digitalSignDto: DigitalSignDto) {
    const digitalSign = this.sifenRepository.obtainDigitalSign(digitalSignDto);

    return digitalSign;
  }
}
