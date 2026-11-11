import { Documento } from "../../../shared/clases/documento";
import {
  GenerateDocumentoElectronicoDto,
  GenerateDocumentoElectronicoResultDto,
} from "../../../shared/clases/documento.dto";
import { ResponseDigitalSign } from "../../../shared/dto/responseDigitalSign.dto";
import {
  generateConsultBatchXml,
  generateConsultDocumentXml,
  generateConsultRucXml,
  generateNominationInvoiceXml,
  readDigitalSign,
  normalizeXML,
  generateQr,
  signXml,
  generateSendBatchXml,
  generateCancelInvoiceXml,
  generateInvalidationInvoiceXml,
} from "../../../shared/functions/functions.utils";
import {
  ConsultRucDto,
  ConsultBatchDto,
  ConsultDocumentDto,
  DigitalSignDto,
  GenerationQrDto,
  NominationInvoiceDto,
  GenerateBatchDto,
} from "../../applications/dtos";
import { CancelInvoiceDto } from "../../applications/dtos/cancelDocument.dto";
import { InvalidationInvoiceDto } from "../../applications/dtos/invalidationInvoice.dto";
import { SifenRepository } from "../../domain/repository/sifen.repository";

export class SifenPersistence implements SifenRepository {
  consultRuc(consultRucDto: ConsultRucDto): string {
    const rucXml = generateConsultRucXml(consultRucDto);

    const xmlFormated = normalizeXML(rucXml);

    return xmlFormated;
  }

  consultBatch(consultBatchDto: ConsultBatchDto): string {
    const batchXml = generateConsultBatchXml(consultBatchDto);

    const xmlFormated = normalizeXML(batchXml);

    return xmlFormated;
  }

  consultDocument(ConsultDocumentDto: ConsultDocumentDto): string {
    const documentXml = generateConsultDocumentXml(ConsultDocumentDto);

    const xmlFormated = normalizeXML(documentXml);

    return xmlFormated;
  }

  cancelationInvoice(cancelInvoiceDto: CancelInvoiceDto): string {
    return generateCancelInvoiceXml(cancelInvoiceDto);
  }

  invalidationInvoice(invalidationInvoiceDto: InvalidationInvoiceDto): string {
    try {
      return generateInvalidationInvoiceXml(invalidationInvoiceDto);
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  nominationInvoice(nominationInvoiceDto: NominationInvoiceDto): string {
    try {
      return generateNominationInvoiceXml(nominationInvoiceDto);
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  obtainDigitalSign(digitalSignDto: DigitalSignDto): ResponseDigitalSign {
    try {
      const digitalSign = readDigitalSign(digitalSignDto);

      return digitalSign;
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async generateQr(generationQrDto: GenerationQrDto): Promise<string> {
    try {
      const digitalSign = await generateQr(generationQrDto);

      return normalizeXML(digitalSign);
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  generateDocument(
    generateDocumentoElectronicoDto: GenerateDocumentoElectronicoDto,
  ): GenerateDocumentoElectronicoResultDto {
    try {
      const documento = new Documento();

      const { xml, cdc } = documento.generateDocumentoElectronico(
        generateDocumentoElectronicoDto,
      );

      return { xml, cdc };
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async signedXml(
    xml: string,
    tag: string,
    responseDigitalSign: ResponseDigitalSign,
  ): Promise<string> {
    try {
      const xmlSigned = await signXml(xml, tag, responseDigitalSign);

      return xmlSigned;
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  generateBatch(generateBatchDto: GenerateBatchDto): string {
    try {
      return generateSendBatchXml(generateBatchDto);
    } catch (error) {
      throw error;
    }
  }
}
