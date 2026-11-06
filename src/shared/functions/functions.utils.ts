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
} from "../../sifen/applications/dtos";
import { readFileSync } from "fs";
import forge from "node-forge";
import { ResponseDigitalSign } from "../dto/responseDigitalSign.dto";
import * as xml2js from "xml2js";
import {
  CIUDADES,
  DEPARTAMENTOS,
  DISTRICTOS,
  LINK_SIFEN,
  PAISES,
  SIFEN_ENVIRONMENT,
  TIPOS_DOCUMENTOS,
} from "../utils/dictionary.utils";
import { createHash } from "crypto";
import { SignedXml } from "xml-crypto";

export const calculateDigitVerification = (
  value: string,
  baseMax: number = 11,
): string => {
  let v_total = 0;
  let v_resto = 0;
  let k = 0;
  let v_numero_aux = 0;
  let v_numero_al = "";
  let v_caracter = "";
  let v_digit = 0;

  // Cambia la ultima letra por ascii en caso que la cedula termine en letra
  for (let i = 0; i < value.length; i++) {
    v_caracter = value.toUpperCase().substring(i, i + 1);
    if (!(v_caracter.charCodeAt(0) >= 48 && v_caracter.charCodeAt(0) <= 57)) {
      v_numero_al = v_numero_al + v_caracter.charCodeAt(0);
    } else {
      v_numero_al = v_numero_al + v_caracter;
    }
  }

  // Calcula el DV
  k = 2;
  v_total = 0;
  // FOR i IN REVERSE 1 .. LENGTH(v_numero_al) LOOP
  for (let i = v_numero_al.length; i > 0; i--) {
    if (k > baseMax) {
      k = 2;
    }
    v_numero_aux = parseInt(v_numero_al.substring(i - 1, i));
    v_total = v_total + v_numero_aux * k;
    k = k + 1;
  }
  v_resto = v_total % 11;
  if (v_resto > 1) {
    v_digit = 11 - v_resto;
  } else {
    v_digit = 0;
  }
  return v_digit.toString();
};

export function normalizeXML(xml: string): string {
  xml = xml.split("\r\n").join("");
  xml = xml.split("\n").join("");
  xml = xml.split("\t").join("");
  xml = xml.split("    ").join("");
  xml = xml.split(">    <").join("><");
  xml = xml.split(">  <").join("><");
  xml = xml.replace(/\r?\n|\r/g, "");
  return xml;
}

export const generateConsultRucXml = (consultRucDto: ConsultRucDto): string => {
  return `<env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope">\n\
                  <env:Header/>\n\
                      <env:Body>\n\
                          <rEnviConsRUC xmlns="http://ekuatia.set.gov.py/sifen/xsd">\n\
                              <dId>${consultRucDto.id}</dId>\n\
                              <dRUCCons>${consultRucDto.ruc}</dRUCCons>\n\
                          </rEnviConsRUC>\n\
                      </env:Body>\n\
              </env:Envelope>\n`;
};

export const generateConsultDocumentXml = (
  consultDocumentDto: ConsultDocumentDto,
): string => {
  return `<?xml version="1.0" encoding="UTF-8"?>\n\
      <env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope">\n\
          <env:Header/>\n\
          <env:Body>\n\
              <rEnviConsDeRequest xmlns="http://ekuatia.set.gov.py/sifen/xsd">\n\
                <dId>${consultDocumentDto.id}</dId>\n\
                <dCDC>${consultDocumentDto.cdc}</dCDC>\n\
              </rEnviConsDeRequest>\n\
          </env:Body>\n\
      </env:Envelope>\n`;
};

export const generateConsultBatchXml = (
  consultBatchDto: ConsultBatchDto,
): string => {
  return `<?xml version="1.0" encoding="UTF-8"?>\n\
            <env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope">\n\
                <env:Header/>\n\
                  <env:Body>\n\
                      <rEnviConsLoteDe xmlns="http://ekuatia.set.gov.py/sifen/xsd">\n\
                          <dId>${consultBatchDto.id}</dId>\n\
                          <dProtConsLote>${consultBatchDto.codigoLote}</dProtConsLote>\n\
                      </rEnviConsLoteDe>\n\
                  </env:Body>\n\
            </env:Envelope>\n`;
};

export const generateSendBatchXml = (
  generateBatchDto: GenerateBatchDto,
): string => {
  return `<?xml version="1.0" encoding="UTF-8"?>\n\
    <env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope">\n\
        <env:Header/>\n\
        <env:Body>\n\
            <rEnvioLote xmlns="http://ekuatia.set.gov.py/sifen/xsd">\n\
                <dId>${generateBatchDto.id}</dId>\n\
                <xDE>${generateBatchDto.xml}</xDE>\n\
            </rEnvioLote>\n\
        </env:Body>\n\
    </env:Envelope>\n`;
};

const validateNominationInvoice = (dto: NominationInvoiceDto): void => {
  if (!/^\d{44}$/.test(dto.cdc)) {
    throw new Error("El CDC debe tener 44 dígitos");
  }
  if (dto.motivo.trim().length < 5 || dto.motivo.trim().length > 500) {
    throw new Error("El motivo debe tener entre 5 y 500 caracteres");
  }
  if (
    dto.razonSocial.trim().length < 4 ||
    dto.razonSocial.trim().length > 255
  ) {
    throw new Error("La razón social debe tener entre 4 y 255 caracteres");
  }
  if (dto.esContribuyente !== (dto.idTipoReceptor === 1)) {
    throw new Error(
      "idTipoReceptor (1 = contribuyente, 2 = no contribuyente) no coincide con esContribuyente",
    );
  }
  // B2B (1) exige contribuyente; B2C (2) y B2F (4) exigen no contribuyente (4475)
  if (![1, 2, 4].includes(dto.idTipoOperacion)) {
    throw new Error("idTipoOperacion debe ser 1 (B2B), 2 (B2C) o 4 (B2F)");
  }
  if (dto.esContribuyente !== (dto.idTipoOperacion === 1)) {
    throw new Error(
      "B2B exige receptor contribuyente; B2C y B2F exigen no contribuyente",
    );
  }
  // PRY salvo en B2F, donde debe ser distinto de PRY (4476)
  if ((dto.idTipoOperacion === 4) === (dto.idPais === "PRY")) {
    throw new Error(
      "idPais debe ser PRY, salvo en B2F donde debe ser distinto de PRY",
    );
  }
  if (dto.esContribuyente) {
    if (
      !dto.idTipoContribuyente ||
      !dto.ruc ||
      dto.digitoVerificado === undefined
    ) {
      throw new Error(
        "Receptor contribuyente: idTipoContribuyente, ruc y digitoVerificado son obligatorios",
      );
    }
  } else if (!dto.idTipoDocumento || !dto.numeroDocumento) {
    throw new Error(
      "Receptor no contribuyente: idTipoDocumento y numeroDocumento son obligatorios",
    );
  }
  if (dto.idTipoOperacion === 4 && !dto.direccion) {
    throw new Error("B2F: la dirección del receptor es obligatoria");
  }
  if (dto.direccion && !dto.numeroCasa) {
    throw new Error("numeroCasa es obligatorio si se informa la dirección");
  }
};

export const generateNominationInvoiceXml = (
  dto: NominationInvoiceDto,
): string => {
  validateNominationInvoice(dto);

  const pais = PAISES.find((item) => item.codigo === dto.idPais)!.descripcion;

  const rGEveNom: any = {
    Id: dto.cdc,
    mOtEve: dto.motivo.trim(),
    iNatRec: dto.idTipoReceptor,
    iTiOpe: dto.idTipoOperacion,
    cPaisRec: dto.idPais,
    dDesPaisRe: pais,
  };

  if (dto.esContribuyente) {
    rGEveNom.iTiContRec = dto.idTipoContribuyente;
    rGEveNom.dRucRec = dto.ruc;
    rGEveNom.dDVRec = dto.digitoVerificado;
  } else {
    rGEveNom.iTipIDRec = dto.idTipoDocumento;
    rGEveNom.dDTipIDRec =
      dto.idTipoDocumento === 9 && dto.otroTipoDocumento
        ? dto.otroTipoDocumento
        : TIPOS_DOCUMENTOS.find((item) => item.codigo === dto.idTipoDocumento)!
            .descripcion;
    rGEveNom.dNumIDRec = dto.numeroDocumento!.trim();
  }

  rGEveNom.dNomRec = dto.razonSocial.trim();

  if (dto.nombreFantasia) rGEveNom.dNomFanRec = dto.nombreFantasia.trim();
  if (dto.direccion) {
    rGEveNom.dDirRec = dto.direccion.trim();
    rGEveNom.dNumCasRec = dto.numeroCasa!.trim();
  }

  // Igual que en gDatRec del Documento: en B2F no se informa departamento/distrito/ciudad
  if (dto.idTipoOperacion !== 4) {
    if (dto.idDepartamento) {
      rGEveNom.cDepRec = dto.idDepartamento;
      rGEveNom.dDesDepRec = DEPARTAMENTOS.find(
        (item) => item.codigo === dto.idDepartamento,
      )!.descripcion;
    }
    if (dto.idDistricto) {
      rGEveNom.cDisRec = dto.idDistricto;
      rGEveNom.dDesDisRec = DISTRICTOS.find(
        (item) => item.codigo === dto.idDistricto,
      )!.descripcion;
    }
    if (dto.idCiudad) {
      rGEveNom.cCiuRec = dto.idCiudad;
      rGEveNom.dDesCiuRec = CIUDADES.find(
        (item) => item.codigo === dto.idCiudad,
      )!.descripcion;
    }
  }

  if (dto.telefono) rGEveNom.dTelRec = dto.telefono.trim();
  if (dto.celular) rGEveNom.dCelRec = dto.celular.trim();
  if (dto.email) rGEveNom.dEmailRec = dto.email.trim();
  if (dto.codigoCliente) rGEveNom.dCodCliente = dto.codigoCliente.trim();

  const xsd = "http://ekuatia.set.gov.py/sifen/xsd";
  const schemaLocation = `${xsd} siRecepEvento_v150.xsd`;

  const envelope = {
    "env:Envelope": {
      $: { "xmlns:env": "http://www.w3.org/2003/05/soap-envelope" },
      "env:Header": {},
      "env:Body": {
        rEnviEventoDe: {
          $: { xmlns: xsd },
          dId: dto.id,
          dEvReg: {
            gGroupGesEve: {
              $: {
                xmlns: xsd,
                "xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
                "xsi:schemaLocation": schemaLocation,
              },
              rGesEve: {
                $: { "xsi:schemaLocation": schemaLocation },
                rEve: {
                  $: { Id: dto.id },
                  dFecFirma: convertToFormatDateSET(new Date()),
                  dVerFor: 150,
                  gGroupTiEvt: { rGEveNom },
                },
              },
            },
          },
        },
      },
    },
  };

  const builder = new xml2js.Builder({
    xmldec: { version: "1.0", encoding: "UTF-8", standalone: false },
  });

  return normalizeXML(builder.buildObject(envelope));
};

const OIDS_KEYS = [forge.pki.oids.pkcs8ShroudedKeyBag, forge.pki.oids.keyBag];

const obtainBags = (almacen: forge.pkcs12.Pkcs12Pfx): forge.pkcs12.Bag[] =>
  almacen.safeContents.flatMap((contenido) => contenido.safeBags);

export const readDigitalSign = (
  digitalSignDto: DigitalSignDto,
): ResponseDigitalSign => {
  const { camino, contraseña } = digitalSignDto;

  const contenidoPfx = readFileSync(camino, { encoding: "binary" });
  const estructuraAsn1 = forge.asn1.fromDer(contenidoPfx);
  const almacen = forge.pkcs12.pkcs12FromAsn1(estructuraAsn1, contraseña);

  const bolsas = obtainBags(almacen);

  const bolsaLlave = bolsas.find(
    (bolsa) => OIDS_KEYS.includes(bolsa.type) && bolsa.key,
  );
  if (!bolsaLlave?.key) {
    throw new Error("La firma digital no contiene una llave privada");
  }

  const llave = bolsaLlave.key as forge.pki.rsa.PrivateKey;

  const certificados = bolsas.filter(
    (bolsa) => bolsa.type === forge.pki.oids.certBag && bolsa.cert,
  );
  if (certificados.length === 0) {
    throw new Error("La firma digital no contiene un certificado");
  }

  // Un .p12/.pfx puede traer más de un certificado (por ejemplo la cadena
  // completa emisor + intermedia). Se debe usar el certificado cuyo par de
  // llave pública corresponda a la llave privada firmante; de lo contrario
  // SIFEN rechaza el documento con "Valor de la firma (SignatureValue)
  // diferente del calculado por el PKI" porque el KeyInfo no coincide con
  // quien realmente firmó.
  const bolsaCertificado = certificados.find((bolsa) => {
    const publicKey = bolsa.cert!.publicKey as forge.pki.rsa.PublicKey;
    return publicKey.n.equals(llave.n);
  });
  if (!bolsaCertificado?.cert) {
    throw new Error(
      "Ningún certificado de la firma digital corresponde a la llave privada",
    );
  }

  return {
    certificado: forge.pki.certificateToPem(bolsaCertificado.cert),
    llavePrivada: forge.pki.privateKeyToPem(llave),
  };
};

export const generateQr = async (
  generationQrDto: GenerationQrDto,
): Promise<string> => {
  try {
    const { xml, idCsc, csc, ambiente } = generationQrDto;

    const xmlObject = await xml2js.parseStringPromise(xml);

    if (
      !(
        xmlObject &&
        xmlObject["rDE"] &&
        xmlObject["rDE"]["Signature"] &&
        xmlObject["rDE"]["Signature"]
      )
    ) {
      throw new Error("XML debe estar firmado digitalmente para generar el QR");
    }

    xmlObject["rDE"]["gCamFuFD"] = {};

    let linkQr: string = "";

    if (ambiente === SIFEN_ENVIRONMENT.TEST) {
      linkQr = LINK_SIFEN.TEST;
    } else {
      linkQr = LINK_SIFEN.PRODUCCION;
    }

    linkQr += "/qr?";

    let qr: string = "";

    const newVersion = xmlObject["rDE"]["dVerFor"][0];

    qr += "nVersion=" + newVersion + "&";

    const id = xmlObject["rDE"]["DE"][0]["$"]["Id"];
    qr += "Id=" + id + "&";

    let dFeEmiDE = xmlObject["rDE"]["DE"][0]["gDatGralOpe"][0]["dFeEmiDE"][0];
    dFeEmiDE = Buffer.from(dFeEmiDE, "utf8").toString("hex");
    qr += "dFeEmiDE=" + dFeEmiDE + "&";

    let dRucRec: string = "";

    if (
      xmlObject["rDE"]["DE"][0]["gDatGralOpe"][0]["gDatRec"][0]["iNatRec"][0] ==
      1
    ) {
      dRucRec =
        xmlObject["rDE"]["DE"][0]["gDatGralOpe"][0]["gDatRec"][0]["dRucRec"][0];
      qr += "dRucRec=" + dRucRec + "&";
    } else {
      dRucRec =
        xmlObject["rDE"]["DE"][0]["gDatGralOpe"][0]["gDatRec"][0][
          "dNumIDRec"
        ][0];
      qr += "dNumIDRec=" + dRucRec + "&";
    }

    let dTotGralOpe: number = 0;

    if (
      xmlObject["rDE"]["DE"][0]["gTotSub"] &&
      xmlObject["rDE"]["DE"][0]["gTotSub"][0] &&
      xmlObject["rDE"]["DE"][0]["gTotSub"][0]["dTotGralOpe"] &&
      xmlObject["rDE"]["DE"][0]["gTotSub"][0]["dTotGralOpe"][0]
    ) {
      dTotGralOpe = xmlObject["rDE"]["DE"][0]["gTotSub"][0]["dTotGralOpe"][0];
    }
    qr += "dTotGralOpe=" + dTotGralOpe + "&";

    let dTotIVA: number = 0;

    if (
      xmlObject["rDE"]["DE"][0]["gTotSub"] &&
      xmlObject["rDE"]["DE"][0]["gTotSub"][0] &&
      xmlObject["rDE"]["DE"][0]["gTotSub"][0]["dTotIVA"] &&
      xmlObject["rDE"]["DE"][0]["gTotSub"][0]["dTotIVA"][0]
    ) {
      dTotIVA = xmlObject["rDE"]["DE"][0]["gTotSub"][0]["dTotIVA"][0];
    }
    qr += "dTotIVA=" + dTotIVA + "&";

    let cItems: number = 0;

    if (
      xmlObject["rDE"]["DE"][0]["gDtipDE"][0] &&
      xmlObject["rDE"]["DE"][0]["gDtipDE"][0]["gCamItem"] &&
      xmlObject["rDE"]["DE"][0]["gDtipDE"][0]["gCamItem"].length > 0
    ) {
      cItems = xmlObject["rDE"]["DE"][0]["gDtipDE"][0]["gCamItem"].length;
    }

    qr += "cItems=" + cItems + "&";

    let digestValue =
      xmlObject["rDE"]["Signature"][0]["SignedInfo"][0]["Reference"][0][
        "DigestValue"
      ][0];

    digestValue = Buffer.from(digestValue, "utf8").toString("hex");
    qr += "DigestValue=" + digestValue + "&";

    qr += "IdCSC=" + idCsc;

    const valueForHash = qr;
    const valueHashed = createHash("sha256")
      .update(valueForHash + csc, "utf8")
      .digest("hex");

    qr += "&cHashQR=" + valueHashed;

    const dCarQR = (linkQr + qr)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // No se reconstruye el XML completo (xml2js.Builder) para no re-serializar
    // el bloque DE/Signature ya firmado: cualquier reserialización, aunque
    // lógicamente equivalente, puede canonizar distinto en el validador de
    // SIFEN y producir "Valor de la firma (SignatureValue) diferente del
    // calculado por el PKI". Se inserta gCamFuFD como texto plano, dejando
    // intactos los bytes que fueron firmados.
    const cierreRDE = xml.lastIndexOf("</rDE>");
    if (cierreRDE === -1) {
      throw new Error("No se encontró el cierre de </rDE> en el XML firmado");
    }

    const xmlWithQR =
      xml.slice(0, cierreRDE) +
      `<gCamFuFD><dCarQR>${dCarQR}</dCarQR></gCamFuFD>` +
      xml.slice(cierreRDE);

    return xmlWithQR;
  } catch (error) {
    throw error;
  }
};

export const calcularDigitoVerificador = (
  value: string,
  baseMax: number = 11,
): string => {
  let v_total = 0;
  let v_resto = 0;
  let k = 0;
  let v_numero_aux = 0;
  let v_numero_al = "";
  let v_caracter = "";
  let v_digit = 0;

  // Cambia la ultima letra por ascii en caso que la cedula termine en letra
  for (let i = 0; i < value.length; i++) {
    v_caracter = value.toUpperCase().substring(i, i + 1);
    if (!(v_caracter.charCodeAt(0) >= 48 && v_caracter.charCodeAt(0) <= 57)) {
      v_numero_al = v_numero_al + v_caracter.charCodeAt(0);
    } else {
      v_numero_al = v_numero_al + v_caracter;
    }
  }

  // Calcula el DV
  k = 2;
  v_total = 0;
  //FOR i IN REVERSE 1 .. LENGTH(v_numero_al) LOOP
  for (let i = v_numero_al.length; i > 0; i--) {
    if (k > baseMax) {
      k = 2;
    }
    v_numero_aux = parseInt(v_numero_al.substring(i - 1, i));
    v_total = v_total + v_numero_aux * k;
    k = k + 1;
  }
  v_resto = v_total % 11;
  if (v_resto > 1) {
    v_digit = 11 - v_resto;
  } else {
    v_digit = 0;
  }
  return v_digit.toString();
};

export const leftZero = (value: any, size: any): string => {
  let s = value + "";
  while (s.length < size) s = "0" + s;
  return s;
};

/**
 * Formatea una fecha como AAAAMMDD, formato requerido para construir el CDC (Código de Control)
 * del Documento Electrónico.
 *
 * @param fecha fecha de emisión del documento
 * @returns fecha formateada AAAAMMDD
 */
export const formatFecha = (fecha: Date): string => {
  const year = fecha.getFullYear();
  const month = leftZero(fecha.getMonth() + 1, 2);
  const day = leftZero(fecha.getDate(), 2);

  return `${year}${month}${day}`;
};

/**
 * Genera el código de seguridad del contribuyente (dCodSeg), un número aleatorio de 9 dígitos
 * utilizado como parte del CDC del Documento Electrónico según el Manual Técnico de SIFEN.
 *
 * @returns código de seguridad de 9 dígitos
 */
export const generateCodigoSeguridad = (): string => {
  let codigo = "";
  for (let i = 0; i < 9; i++) {
    codigo += Math.floor(Math.random() * 10).toString();
  }
  return codigo;
};

export const convertToFormatDateSET = (fecha: Date): string => {
  const year = fecha.getFullYear();

  const month = leftZero(fecha.getMonth() + 1, 2);

  const day = leftZero(fecha.getDate(), 2);

  const hours = leftZero(fecha.getHours(), 2);

  const minutes = leftZero(fecha.getMinutes(), 2);

  const seconds = leftZero(fecha.getSeconds(), 2);

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
};

export const signXml = async (
  xml: string,
  tag: string,
  responseDigitalSign: ResponseDigitalSign,
): Promise<string> => {
  try {
    const cleanCert = responseDigitalSign.certificado
      .replace(/-----BEGIN CERTIFICATE-----/, "")
      .replace(/-----END CERTIFICATE-----/, "")
      .replace(/\r?\n/g, "")
      .trim();

    const signed = new SignedXml({
      privateKey: responseDigitalSign.llavePrivada,
      publicCert: responseDigitalSign.certificado,
      getKeyInfoContent: () =>
        `<X509Data><X509Certificate>${cleanCert}</X509Certificate></X509Data>`,
    });

    signed.addReference({
      xpath: `//*[local-name()='${tag}']`,
      digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
      transforms: [
        "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
        "http://www.w3.org/2001/10/xml-exc-c14n#",
      ],
    });

    signed.signatureAlgorithm =
      "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";
    signed.canonicalizationAlgorithm =
      "http://www.w3.org/2001/10/xml-exc-c14n#";

    signed.computeSignature(xml, {
      location: {
        reference: `//*[local-name()='${tag}']`,
        action: "after",
      },
    });

    return signed.getSignedXml();
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const generateCancelInvoiceXml = (
  cancelInvocieDto: CancelInvoiceDto,
): string => {
  const json: any = {};

  json.gGroupGesEve = {};
  json.gGroupGesEve.rGesEve = {};
  json.gGroupGesEve.$ = {};
  json.gGroupGesEve.$["xmlns:xsi"] =
    "http://www.w3.org/2001/XMLSchema-instance";
  json.gGroupGesEve.$["xsi:schemaLocation"] =
    "http://ekuatia.set.gov.py/sifen/xsd siRecepEvento_v150.xsd";

  json.gGroupGesEve.rGesEve.rEve = {};

  json.gGroupGesEve.rGesEve.rEve.$ = {};
  json.gGroupGesEve.rGesEve.rEve.$.Id = 1;
  json.gGroupGesEve.rGesEve.rEve.dFecFirma = convertToFormatDateSET(new Date());
  json.gGroupGesEve.rGesEve.rEve.dVerFor = 150;
  json.gGroupGesEve.rGesEve.rEve.gGroupTiEvt = {};

  json.gGroupGesEve.rGesEve.rEve.gGroupTiEvt.rGeVeCan = {
    Id: cancelInvocieDto.cdc,
    mOtEve: cancelInvocieDto.motivo,
  };

  const builder = new xml2js.Builder({
    xmldec: {
      version: "1.0",
      encoding: "UTF-8",
      standalone: false,
    },
  });

  let xml = builder.buildObject(json);

  xml = normalizeXML(xml);

  xml = xml.replace(
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    "",
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
  <env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope">\n\
      <env:Header/>\n\
      <env:Body>\n\
          <rEnviEventoDe xmlns="http://ekuatia.set.gov.py/sifen/xsd">\n\
            <dId>${cancelInvocieDto.id}</dId>\n\
            <dEvReg>${xml}</dEvReg>\n\
          </rEnviEventoDe>\n\
      </env:Body>\n\
  </env:Envelope>\n`;
};

export const generateInvalidationInvoiceXml = (
  invalidationInvoiceDto: InvalidationInvoiceDto,
) => {
  const json: any = {};

  json.gGroupGesEve = {};
  json.gGroupGesEve.rGesEve = {};
  json.gGroupGesEve.$ = {};
  json.gGroupGesEve.$["xmlns:xsi"] =
    "http://www.w3.org/2001/XMLSchema-instance";
  json.gGroupGesEve.$["xsi:schemaLocation"] =
    "http://ekuatia.set.gov.py/sifen/xsd siRecepEvento_v150.xsd";

  json.gGroupGesEve.rGesEve.rEve = {};

  json.gGroupGesEve.rGesEve.rEve.$ = {};
  json.gGroupGesEve.rGesEve.rEve.$.Id = 1;
  json.gGroupGesEve.rGesEve.rEve.dFecFirma = convertToFormatDateSET(new Date());
  json.gGroupGesEve.rGesEve.rEve.dVerFor = 150;
  json.gGroupGesEve.rGesEve.rEve.gGroupTiEvt = {};

  json.gGroupGesEve.rGesEve.rEve.gGroupTiEvt.rGeVeInu = {
    dNumTim: leftZero(invalidationInvoiceDto.timbrado, 8),
    dEst: leftZero(invalidationInvoiceDto.establecimiento, 3),
    dPunExp: leftZero(invalidationInvoiceDto.puntoExpedicion, 3),
    dNumIn: leftZero(invalidationInvoiceDto.desde, 7),
    dNumFin: leftZero(invalidationInvoiceDto.hasta, 7),
    iTiDE: invalidationInvoiceDto.tipoDocumento,
    mOtEve: invalidationInvoiceDto.motivo.trim(),
  };

  const builder = new xml2js.Builder({
    xmldec: {
      version: "1.0",
      encoding: "UTF-8",
      standalone: false,
    },
  });

  let xml = builder.buildObject(json);

  xml = normalizeXML(xml);

  xml = xml.replace(
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    "",
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
  <env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope">\n\
      <env:Header/>\n\
      <env:Body>\n\
          <rEnviEventoDe xmlns="http://ekuatia.set.gov.py/sifen/xsd">\n\
            <dId>${invalidationInvoiceDto.id}</dId>\n\
            <dEvReg>${xml}</dEvReg>\n\
          </rEnviEventoDe>\n\
      </env:Body>\n\
  </env:Envelope>\n`;
};
