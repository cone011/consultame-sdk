import {
  GenerateDocumentoElectronicoDto,
  GenerateDocumentoElectronicoResultDto,
} from "../../../shared/clases/documento.dto";
import { ResponseDigitalSign } from "../../../shared/dto/responseDigitalSign.dto";
import { SifenRepository } from "../../domain/repository/sifen.repository";
import {
  ConsultBatchUseCase,
  ConsultDocumentUseCase,
  ConsultRucUseCase,
  GenerateBatchUseCase,
  GenerateDocumentUseCase,
  GenerateQrUseCase,
  InvalidationInvoiceUseCase,
  NominationInvoiceUseCase,
  ObtainDigitalSignUseCase,
  SignedXmlUseCase,
} from "../../domain/useCases";
import { CancelDocumentUseCase } from "../../domain/useCases/cancelDocument.useCase";
import { SifenPersistence } from "../../infrastructure/persistence/sifen.persistence";
import {
  CancelInvoiceDto,
  ConsultBatchDto,
  ConsultDocumentDto,
  ConsultRucDto,
  DigitalSignDto,
  GenerateBatchDto,
  GenerationQrDto,
  InvalidationInvoiceDto,
  NominationInvoiceDto,
} from "../dtos";

export class SifenService {
  private readonly consultRucUseCase: ConsultRucUseCase;
  private readonly consultBatchUseCase: ConsultBatchUseCase;
  private readonly consultDocumentUseCase: ConsultDocumentUseCase;
  private readonly obtainDigitalSignUseCase: ObtainDigitalSignUseCase;
  private readonly generateQrUseCase: GenerateQrUseCase;
  private readonly generateDocumentUseCase: GenerateDocumentUseCase;
  private readonly signedXmlUseCase: SignedXmlUseCase;
  private readonly nominationInvoiceUseCase: NominationInvoiceUseCase;
  private readonly generateBatchUseCase: GenerateBatchUseCase;
  private readonly cancelDocumentUseCase: CancelDocumentUseCase;
  private readonly invalidationInvoiceUseCase: InvalidationInvoiceUseCase;
  private readonly sifenRepository: SifenRepository;

  constructor() {
    this.sifenRepository = new SifenPersistence();
    this.consultRucUseCase = new ConsultRucUseCase(this.sifenRepository);
    this.consultBatchUseCase = new ConsultBatchUseCase(this.sifenRepository);
    this.consultDocumentUseCase = new ConsultDocumentUseCase(
      this.sifenRepository,
    );
    this.obtainDigitalSignUseCase = new ObtainDigitalSignUseCase(
      this.sifenRepository,
    );
    this.generateDocumentUseCase = new GenerateDocumentUseCase(
      this.sifenRepository,
    );
    this.signedXmlUseCase = new SignedXmlUseCase(this.sifenRepository);
    this.generateQrUseCase = new GenerateQrUseCase(this.sifenRepository);
    this.nominationInvoiceUseCase = new NominationInvoiceUseCase(
      this.sifenRepository,
    );
    this.generateBatchUseCase = new GenerateBatchUseCase(this.sifenRepository);
    this.cancelDocumentUseCase = new CancelDocumentUseCase(
      this.sifenRepository,
    );
    this.invalidationInvoiceUseCase = new InvalidationInvoiceUseCase(
      this.sifenRepository,
    );
  }

  consultRuc(consultRucDto: ConsultRucDto) {
    const ruc = this.consultRucUseCase.execute(consultRucDto);
    return ruc;
  }

  consultBatch(consultBatchDto: ConsultBatchDto) {
    const batch = this.consultBatchUseCase.execute(consultBatchDto);
    return batch;
  }

  consultDocument(consultDocumentDto: ConsultDocumentDto) {
    const invoice = this.consultDocumentUseCase.execute(consultDocumentDto);
    return invoice;
  }

  nominationInvoice(nominationInvoiceDto: NominationInvoiceDto) {
    const xml = this.nominationInvoiceUseCase.execute(nominationInvoiceDto);
    return xml;
  }

  obtainDigitalSign(digitalSignDto: DigitalSignDto) {
    const digitalSign = this.obtainDigitalSignUseCase.execute(digitalSignDto);
    return digitalSign;
  }

  async generateQr(generationQrDto: GenerationQrDto): Promise<string> {
    try {
      const generationQr =
        await this.generateQrUseCase.execute(generationQrDto);

      return generationQr;
    } catch (error) {
      throw error;
    }
  }

  generateDocument(
    generateDocumentoElectronicoDto: GenerateDocumentoElectronicoDto,
  ): GenerateDocumentoElectronicoResultDto {
    const { xml, cdc } = this.generateDocumentUseCase.execute(
      generateDocumentoElectronicoDto,
    );
    return { xml, cdc };
  }

  async signedXml(
    xml: string,
    tag: string,
    responseDigitalSign: ResponseDigitalSign,
  ): Promise<string> {
    try {
      const xmlSignd = await this.signedXmlUseCase.execute(
        xml,
        tag,
        responseDigitalSign,
      );
      return xmlSignd;
    } catch (error) {
      throw error;
    }
  }

  generateBatch(generateBatchDto: GenerateBatchDto) {
    const xml = this.generateBatchUseCase.execute(generateBatchDto);
    return xml;
  }

  cancelInvoice(cancelInvocieDto: CancelInvoiceDto) {
    const xml = this.cancelDocumentUseCase.execute(cancelInvocieDto);

    return xml;
  }

  invalidationInvoice(invalidationInvoiceDto: InvalidationInvoiceDto) {
    const xml = this.invalidationInvoiceUseCase.execute(invalidationInvoiceDto);

    return xml;
  }
}
