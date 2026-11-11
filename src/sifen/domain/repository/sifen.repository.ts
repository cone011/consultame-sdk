import {
  GenerateDocumentoElectronicoDto,
  GenerateDocumentoElectronicoResultDto,
} from "../../../shared/clases/documento.dto";
import { ResponseDigitalSign } from "../../../shared/dto/responseDigitalSign.dto";
import {
  ConsultBatchDto,
  ConsultDocumentDto,
  ConsultRucDto,
  DigitalSignDto,
  GenerateBatchDto,
  GenerationQrDto,
  NominationInvoiceDto,
} from "../../applications/dtos";
import { CancelInvoiceDto } from "../../applications/dtos/cancelDocument.dto";
import { InvalidationInvoiceDto } from "../../applications/dtos/invalidationInvoice.dto";

export interface SifenRepository {
  consultRuc(consultRucDto: ConsultRucDto): string;
  consultBatch(consultBatchDto: ConsultBatchDto): string;
  consultDocument(ConsultDocumentDto: ConsultDocumentDto): string;
  cancelationInvoice(cancelInvoiceDto: CancelInvoiceDto): string;
  invalidationInvoice(invalidationInvoiceDto: InvalidationInvoiceDto): string;
  nominationInvoice(nominationInvoiceDto: NominationInvoiceDto): string;
  obtainDigitalSign(digitalSignDto: DigitalSignDto): ResponseDigitalSign;
  generateQr(generationQrDto: GenerationQrDto): Promise<string>;
  generateDocument(
    generateDocumentoElectronicoDto: GenerateDocumentoElectronicoDto,
  ): GenerateDocumentoElectronicoResultDto;
  generateBatch(generateBatchDto: GenerateBatchDto): string;
  signedXml(
    xml: string,
    tag: string,
    responseDigitalSign: ResponseDigitalSign,
  ): Promise<string>;
}
