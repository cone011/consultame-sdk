import {
  CIUDADES,
  CONDICIOES_CREDITOS_TIPOS,
  CONDICIONES_OPERACIONES,
  CONDICIONES_TIPOS_PAGOS,
  DEPARTAMENTOS,
  DISTRICTOS,
  indicadoresPresencias,
  MODALIDAD_TRANSPORTE,
  monedas,
  NATURALEZA_VENDEDOR_AUTOFACTURA,
  NOTA_MOTIVOS,
  PAISES,
  REMISSION_MOTIVE,
  RESPONSABLE_REMISION,
  TARJETA_CREDITOS,
  TIPO_CONSTANCIA,
  TIPO_DOCUMENTO_ASOCIADO,
  TIPO_TRANSPORTE,
  TIPOS_DOCUMENTOS,
  TIPOS_DOCUMENTOS_EXISTENTES,
  TIPOS_DOCUMENTOS_IMPRESOS,
  tiposEmisiones,
  tiposImpuestos,
  tiposTransacciones,
  TOLERANCIA_MERCADERIA,
  UNIDAD_MEDIDA,
} from "../utils/dictionary.utils";
import {
  calcularDigitoVerificador,
  normalizeXML,
  convertToFormatDateSET,
  leftZero,
  formatFecha,
  generateCodigoSeguridad,
} from "../functions/functions.utils";
import * as xml2js from "xml2js";
import { DetalleDocumento } from "./detalleDocumento";
import {
  CamIvaItemDto,
  ClienteDto,
  CondicionOperacionDto,
  ComprasPublicasDto,
  CreditoDto,
  CuotaItemDto,
  DatosEspecificosFacturaDto,
  DatosGeneralesParamsDto,
  DatosOperacionDto,
  DatosOperacionEmisionParamsDto,
  DetalleDocumentoXmlItemDto,
  DetalleFacturaItemDto,
  DocumentoAsociadoResultDto,
  DocumentoElectronicoCabeceraParamsDto,
  DocumentoElectronicoCabeceraResultDto,
  DocumentoElectronicoIdParamsDto,
  DocumentoElectronicoIdResultDto,
  DocumentosAsociadosDto,
  EmisorDto,
  EntregaDto,
  EntregaResultDto,
  FormaPagoDto,
  GenerateDocumentoElectronicoDto,
  GenerateDocumentoElectronicoResultDto,
  NotaDebitoCreditoDto,
  RemisionDto,
  SalidaDto,
  SalidaResultDto,
  TimbradoDto,
  TotalesDocumentoDto,
  TransportistaDto,
  TransportistaResultDto,
  TransporteDto,
  ValorItemDto,
} from "./documento.dto";

/**
 * Construye el XML del Documento Electrónico (Factura, Autofactura, Nota de Crédito/Débito
 * o Remisión) según el Manual Técnico de SIFEN, sección por sección.
 *
 * El estado intermedio se acumula en `jsonFactura`, el objeto que finalmente se serializa
 * a XML mediante `xml2js`. Todos los métodos se declaran como arrow functions (propiedades
 * de instancia) para que conserven el `this` correcto sin necesidad de bind manual.
 */
export class Documento {
  jsonFactura: any;

  /**
   * Punto de entrada: arma el CDC (o lo reutiliza si viene de Infozoom), genera cada
   * sección del Documento Electrónico y devuelve el XML final normalizado (listo para firmar).
   *
   * @param datos payload con los datos de la factura a generar
   * @returns XML del Documento Electrónico (normalizado) y el CDC generado
   */
  generateDocumentoElectronico = (
    datos: GenerateDocumentoElectronicoDto,
  ): GenerateDocumentoElectronicoResultDto => {
    const {
      emisor,
      cliente,
      timbrado,
      idTipoEmision,
      datosOperacion,
      fechaEmision,
      datosFactura,
      detalleFactura,
      documentosAsociados,
      transporte,
    } = datos;
    try {
      const datosCDC = this.generateDocumentoElectronicoId({
        idTipoFactura: datosOperacion.idTipoDocumento,
        rucEmisor: emisor.rucEmisor,
        digitoVerificadorEmisor: emisor.digitoVerificadorEmisor,
        establecimiento: timbrado.establecimiento,
        puntoExpedicion: timbrado.puntoExpedicion,
        numeroDocumento: timbrado.numeroDocumento,
        tipoContribuyente: emisor.idTipoContribuyente,
        fechaEmision: fechaEmision,
        tipoEmision: idTipoEmision,
      });

      const { documentoElectronicoId, cdcDigitoVerificador, codigoSeguridad } =
        datosCDC;

      this.generateRTE();

      this.jsonFactura["rDE"]["DE"] = this.generateDocumentoElectronicoCabecera(
        {
          documentoElectronicoId: documentoElectronicoId,
          cdcDigitoVerificador: cdcDigitoVerificador,
        },
      );

      this.generateDatosOperacion({
        idTipoEmisor: idTipoEmision,
        codigoSeguridad: codigoSeguridad,
        informacionEmisior: emisor.informacionEmisior,
        informacionFisico: emisor.informacionFisico,
      });

      this.generateTimbrado(timbrado, datosOperacion.idTipoDocumento);

      this.generateDatosGenerales({
        datosOperacion: datosOperacion,
        emisor: emisor,
        cliente: cliente,
        fechaEmision,
      });

      this.generateDatosEspecificosPorTipoDE(
        datosFactura,
        datosOperacion.idTipoDocumento,
      );

      if (
        datosOperacion.idTipoDocumento === 1 ||
        datosOperacion.idTipoDocumento === 4
      ) {
        this.generateDatosCondicionOperacionDE(datosFactura.condicion!);
      }

      this.generateDatosDetalleDocumento(
        detalleFactura,
        cliente,
        datosOperacion.idTipoDocumento,
        datosOperacion.idTipoTransaccion,
        datosOperacion.idTipoImpuesto,
        {
          idMoneda: datosOperacion.idMoneda,
          condicionTipoCambio: datosOperacion.condicionTipoCambio,
          cambio: datosOperacion.cambio,
        },
      );

      if (
        (datosOperacion.idTipoDocumento === 1 ||
          datosOperacion.idTipoDocumento === 7) &&
        transporte
      ) {
        this.generateDatosTransporte(transporte);
      }

      if (datosOperacion.idTipoDocumento !== 7) {
        const items = this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamItem"];
        this.jsonFactura["rDE"]["DE"]["gTotSub"] =
          this.generateTotaleDocumentoElectronico(
            items,
            datosOperacion.idTipoImpuesto,
            datosOperacion.idTipoDocumento,
            0,
            datosOperacion.idMoneda,
            0,
            datosOperacion.condicionTipoCambio,
            datosOperacion.cambio,
          );
      }

      if (
        (datosOperacion.idTipoDocumento == 1 ||
          datosOperacion.idTipoDocumento == 4 ||
          datosOperacion.idTipoDocumento == 5 ||
          datosOperacion.idTipoDocumento == 6 ||
          datosOperacion.idTipoDocumentoumento == 7) &&
        documentosAsociados
      ) {
        this.jsonFactura["rDE"]["DE"]["gCamDEAsoc"] =
          this.generateDocumentoAsociados(documentosAsociados);
      }

      const builder = new xml2js.Builder({
        xmldec: {
          version: "1.0",
          encoding: "UTF-8",
          standalone: false,
        },
      });
      const xml = builder.buildObject(this.jsonFactura);

      return {
        xml: normalizeXML(xml), //Para firmar tiene que estar normalizado
        cdc: documentoElectronicoId,
      };
    } catch (err) {
      console.log(err);
      throw err;
    }
  };

  /**
   * Genera el CDC para la Factura.
   * Corresponde al Id del Documento electronico
   *
   * @param datosDocumento
   */
  generateDocumentoElectronicoId = (
    datosDocumento: DocumentoElectronicoIdParamsDto,
  ): DocumentoElectronicoIdResultDto => {
    const {
      idTipoFactura,
      rucEmisor,
      digitoVerificadorEmisor,
      establecimiento,
      puntoExpedicion,
      numeroDocumento,
      tipoContribuyente,
      fechaEmision,
      tipoEmision,
    } = datosDocumento;

    const formatIdTipoDocumento = idTipoFactura.toString().padStart(2, "0");
    const formatEstablecimiento = establecimiento.toString().padStart(3, "0");
    const formatPuntoExpedicion = puntoExpedicion.toString().padStart(3, "0");
    const formatNumeroDocumento = numeroDocumento.toString().padStart(7, "0");
    const formatFechaEmision = formatFecha(new Date(fechaEmision));
    const codigoSeguridad = generateCodigoSeguridad();

    let digitoFactura = `${formatIdTipoDocumento}${rucEmisor}${digitoVerificadorEmisor}${formatEstablecimiento}${formatPuntoExpedicion}${formatNumeroDocumento}${tipoContribuyente}${formatFechaEmision}${tipoEmision}${codigoSeguridad}`;

    const cdcDigitoVerificador = calcularDigitoVerificador(digitoFactura, 11);

    digitoFactura = `${digitoFactura}${cdcDigitoVerificador.toString()}`;

    return {
      documentoElectronicoId: digitoFactura,
      cdcDigitoVerificador: cdcDigitoVerificador,
      codigoSeguridad: codigoSeguridad,
    };
  };

  /**
   * Genera el nodo raíz (rDE) del documento electronico.
   */
  generateRTE = (): void => {
    this.jsonFactura = {
      rDE: {
        $: {
          xmlns: "http://ekuatia.set.gov.py/sifen/xsd",
          "xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
          "xsi:schemaLocation":
            "http://ekuatia.set.gov.py/sifen/xsd siRecepDE_v150.xsd",
        },
        dVerFor: 150,
      },
    };
  };

  /**
   * Genera la cabecera del documento electronico
   *
   * @param datos
   */
  generateDocumentoElectronicoCabecera = (
    datos: DocumentoElectronicoCabeceraParamsDto,
  ): DocumentoElectronicoCabeceraResultDto => {
    const { documentoElectronicoId, cdcDigitoVerificador } = datos;

    const result = {
      $: {
        Id: documentoElectronicoId,
      },
      dDVId: cdcDigitoVerificador,
      dFecFirma: convertToFormatDateSET(new Date()),
      dSisFact: 1,
    };

    return result;
  };

  /**
   * Datos del documento electronico de la operacion
   * <gOpeDE>
   *   <iTipEmi>1</iTipEmi>
   *   <dDesTipEmi>Normal</dDesTipEmi>
   *   <dCodSeg>000000023</dCodSeg>
   *   <dInfoEmi>1</dInfoEmi>
   *   <dInfoFisc>Información de interés del Fisco respecto al DE</dInfoFisc>
   * </gOpeDE>
   *
   * @param datos
   */
  generateDatosOperacion = (datos: DatosOperacionEmisionParamsDto): void => {
    const {
      idTipoEmisor,
      codigoSeguridad,
      informacionEmisior,
      informacionFisico,
    } = datos;

    const tipoEmisor = tiposEmisiones.find(
      (item) => item.codigo === idTipoEmisor,
    )!.descripcion;

    this.jsonFactura["rDE"]["DE"]["gOpeDE"] = {
      iTipEmi: idTipoEmisor,
      dDesTipEmi: tipoEmisor,
      dCodSeg: codigoSeguridad,
    };

    if (informacionEmisior && informacionEmisior.length > 0) {
      this.jsonFactura["rDE"]["DE"]["gOpeDE"]["dInfoEmi"] = informacionEmisior;
    }

    if (informacionFisico && informacionFisico.length > 0) {
      this.jsonFactura["rDE"]["DE"]["gOpeDE"]["dInfoFisc"] = informacionFisico;
    }
  };

  /**
   * Genera los datos del timbrado
   *
   * <gTimb>
   *   <iTiDE>1</iTiDE>
   *   <dDesTiDE>Factura electrónica</dDesTiDE>
   *   <dNumTim>12345678</dNumTim>
   *   <dEst>001</dEst>
   *   <dPunExp>001</dPunExp>
   *   <dNumDoc>1000050</dNumDoc>
   *   <dSerieNum>AB</dSerieNum>
   *   <dFeIniT>2019-08-13</dFeIniT>
   * </gTimb>
   *
   * @param data
   */
  generateTimbrado = (data: TimbradoDto, idTipoDocumento: number): void => {
    const {
      timbrado,
      establecimiento,
      puntoExpedicion,
      numeroDocumento,
      numeroSerie,
      serie,
      fechaTimbrado,
    } = data;

    const tipoDocumento = TIPOS_DOCUMENTOS_EXISTENTES.find(
      (item) => item.codigo === idTipoDocumento,
    )!.descripcion;

    this.jsonFactura["rDE"]["DE"]["gTimb"] = {
      iTiDE: idTipoDocumento,
      dDesTiDE: tipoDocumento,
      dNumTim: timbrado,
      dEst: leftZero(establecimiento, 3),
      dPunExp: leftZero(puntoExpedicion, 3),
      dNumDoc: leftZero(numeroDocumento, 7),
    };

    if (numeroSerie) {
      this.jsonFactura["rDE"]["DE"]["gTimb"]["dSerieNum"] = numeroSerie;
    }

    if (serie) {
      this.jsonFactura["rDE"]["DE"]["gTimb"]["dSerieNum"] = serie;
    }

    this.jsonFactura["rDE"]["DE"]["gTimb"]["dFeIniT"] = fechaTimbrado.substring(
      0,
      10,
    );
  };

  /**
   * D1. Campos inherentes a la operación comercial (D010-D099)
   * Pertenece al grupo de datos generales
   *
   * <gOpeCom>
   *   <iTipTra>1</iTipTra>
   *   <dDesTipTra>Venta de mercadería</dDesTipTra>
   *   <iTImp>1</iTImp>
   *   <dDesTImp>IVA</dDesTImp>
   *   <cMoneOpe>PYG</cMoneOpe>
   *   <dDesMoneOpe>Guarani</dDesMoneOpe>
   * </gOpeCom>
   *
   * @param datos
   */
  generateDatosGeneralesInherentesOperacion = (
    datos: DatosOperacionDto,
  ): void => {
    const {
      idTipoDocumento,
      idMoneda,
      idTipoTransaccion,
      idTipoImpuesto,
      condicionTipoCambio,
      cambio,
      idCondicionAnticipo,
      condicionAnticipo,
    } = datos;

    const tipoImpuesto = tiposImpuestos.find(
      (item) => item.codigo === idTipoImpuesto,
    )!.descripcion;

    const tipoMoneda = monedas.find(
      (item) => item.codigo === idMoneda,
    )!.descripcion;

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"] = {};

    if (idTipoDocumento == 1 || idTipoDocumento == 4) {
      const tipoTransaccion = tiposTransacciones.find(
        (item) => item.codigo === idTipoTransaccion,
      )!.descripcion;

      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["iTipTra"] =
        idTipoTransaccion;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["dDesTipTra"] =
        tipoTransaccion;
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["iTImp"] =
      idTipoImpuesto;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["dDesTImp"] =
      tipoImpuesto;

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["cMoneOpe"] =
      idMoneda;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["dDesMoneOpe"] =
      tipoMoneda;

    if (idMoneda !== "PYG") {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["dCondTiCam"] =
        condicionTipoCambio;
    }

    if (condicionTipoCambio == 1 && idMoneda != "PYG") {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["dTiCam"] =
        cambio;
    }

    if (condicionAnticipo) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["iCondAnt"] =
        idCondicionAnticipo;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gOpeCom"]["dDesCondAnt"] =
        `Anticipo ${condicionAnticipo}`;
    }
  };

  /**
   * D2. Campos que identifican al emisor del Documento Electrónico DE (D100-D129)
   * Pertenece al grupo de datos generales
   *
   * @param datos
   */
  generateDatosGeneralesEmisorDocumentoElectronico = (
    datos: EmisorDto,
  ): void => {
    const {
      rucEmisor,
      digitoVerificadorEmisor,
      idTipoContribuyente,
      idTipoRegimen,
      razonSocial,
      nombreFantasia,
      direccion,
      numeroCasa,
      direccionPrimera,
      direccionSegunda,
      telefono,
      email,
      denominacionInterna,
      actividadesEconomicas,
    } = datos;

    const departamento = DEPARTAMENTOS.find(
      (item) => item.codigo === datos.idDepartamento,
    )?.descripcion;
    if (!departamento) {
      throw new Error(
        `emisor.idDepartamento inválido o ausente: ${datos.idDepartamento}`,
      );
    }

    // idDistrito es opcional: si no viene (o es 0) se omiten cDisEmi/dDesDisEmi.
    // Si viene informado pero no existe en el diccionario, se lanza error.
    let districto: string | undefined;
    if (datos.idDistrito) {
      districto = DISTRICTOS.find(
        (item) => item.codigo === datos.idDistrito,
      )?.descripcion;
      if (!districto) {
        throw new Error(`emisor.idDistrito inválido: ${datos.idDistrito}`);
      }
    }

    const ciudad = CIUDADES.find(
      (item) => item.codigo === datos.idCiudad,
    )?.descripcion;
    if (!ciudad) {
      throw new Error(`emisor.idCiudad inválido o ausente: ${datos.idCiudad}`);
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"] = {};

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dRucEm"] = rucEmisor;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dDVEmi"] =
      +digitoVerificadorEmisor;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["iTipCont"] =
      +idTipoContribuyente;

    if (!idTipoRegimen) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["cTipReg"] =
        idTipoRegimen;
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dNomEmi"] =
      razonSocial;

    if (nombreFantasia && nombreFantasia.length > 0) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dNomFanEmi"] =
        nombreFantasia;
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dDirEmi"] =
      direccion;

    // D118 dNumCas es obligatorio: si no hay número de casa se informa 0
    const numeroCasaStr = String(numeroCasa ?? "").trim();
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dNumCas"] =
      numeroCasaStr.length > 0 ? numeroCasaStr : "0";

    if (direccionPrimera && direccionPrimera.length > 1) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dCompDir1"] =
        direccionPrimera;
    }

    if (direccionSegunda && direccionSegunda.length > 1) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dCompDir2"] =
        direccionSegunda;
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["cDepEmi"] =
      datos.idDepartamento;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dDesDepEmi"] =
      departamento;

    if (districto) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["cDisEmi"] =
        datos.idDistrito;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dDesDisEmi"] =
        districto;
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["cCiuEmi"] =
      datos.idCiudad;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dDesCiuEmi"] =
      ciudad;

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dTelEmi"] = telefono;

    if (email) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dEmailE"] =
        email.trim();
    }

    if (denominacionInterna) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["dDenSuc"] =
        denominacionInterna;
    }

    if (actividadesEconomicas && actividadesEconomicas.length > 0) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["gActEco"] = [];
      let currentActividad;
      let gActEco;
      for (let i = 0; i < actividadesEconomicas.length; i++) {
        currentActividad = actividadesEconomicas[i];
        gActEco = {
          cActEco: currentActividad.codigo,
          dDesActEco: currentActividad.descripcion,
        };
        this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gEmis"]["gActEco"].push(
          gActEco,
        );
      }
    }
  };

  /**
   * Datos generales del receptor del documento electrónico
   * Pertenece al grupo de datos generales
   *
   * <gDatRec>
   *   <iNatRec>1</iNatRec>
   *   <iTiOpe>1</iTiOpe>
   *   <cPaisRec>PRY</cPaisRec>
   *   <dDesPaisRe>Paraguay</dDesPaisRe>
   *   <iTiContRec>2</iTiContRec>
   *   <dRucRec>00000002</dRucRec>
   *   <dDVRec>7</dDVRec>
   *   <dNomRec>RECEPTOR DEL DOCUMENTO</dNomRec>
   *   <dDirRec>CALLE 1 ENTRE CALLE 2 Y CALLE 3</dDirRec>
   *   <dNumCasRec>123</dNumCasRec>
   *   <cDepRec>1</cDepRec>
   *   <dDesDepRec>CAPITAL</dDesDepRec>
   *   <cDisRec>1</cDisRec>
   *   <dDesDisRec>ASUNCION (DISTRITO)</dDesDisRec>
   *   <cCiuRec>1</cCiuRec>
   *   <dDesCiuRec>ASUNCION (DISTRITO)</dDesCiuRec>
   *   <dTelRec>012123456</dTelRec>
   *   <dCodCliente>AAA</dCodCliente>
   * </gDatRec>
   *
   * @param cliente
   */
  generateDatosGeneralesReceptorDocumentoElectronico = (
    cliente: ClienteDto,
  ): void => {
    const pais = PAISES.find(
      (item) => item.codigo === cliente.idPais,
    )!.descripcion;

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"] = {
      iNatRec: cliente.idTipoReceptor,
      iTiOpe: cliente.idTipoOperacion,
      cPaisRec: cliente.idPais,
      dDesPaisRe: pais,
    };

    if (cliente.esContribuyente) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["iTiContRec"] =
        cliente.idTipoContribuyente;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dRucRec"] =
        cliente.ruc;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDVRec"] =
        cliente.digitoVerificado;
    }

    if (!cliente.esContribuyente && cliente.idTipoOperacion) {
      const tipoDocumento = TIPOS_DOCUMENTOS.find(
        (item) => item.codigo === cliente.idTipoDocumento,
      )!.descripcion;

      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["iTipIDRec"] =
        cliente.idTipoDocumento;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDTipIDRec"] =
        tipoDocumento;

      if (cliente.tipoDocumento == 9) {
        this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDTipIDRec"] =
          cliente.otroTipoDocumento;
      }

      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dNumIDRec"] =
        cliente.numeroDocumento!.trim();

      if (cliente.idTipoDocumento === 5) {
        //Si es innominado completar con cero
        this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dNumIDRec"] =
          "0";
      }
    }

    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dNomRec"] =
      cliente.razonSocial.trim();

    if (cliente.tipoDocumento === 5) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dNomRec"] =
        "Sin Nombre";
    }

    if (cliente.nombreFantasia) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dNomFanRec"] =
        cliente.nombreFantasia.trim();
    }

    if (cliente.direccion) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDirRec"] =
        cliente.direccion.trim();
    }

    if (cliente.numeroCasa) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dNumCasRec"] =
        cliente.numeroCasa.trim();
    }

    if (cliente.idDepartamento && cliente.idTipoOperacion != 4) {
      const departamento = DEPARTAMENTOS.find(
        (item) => item.codigo === cliente.idDepartamento,
      )!.descripcion;

      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["cDepRec"] =
        cliente.idDepartamento;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDesDepRec"] =
        departamento;
    }

    if (cliente.idDistricto && cliente.idTipoOperacion != 4) {
      const districto = DISTRICTOS.find(
        (item) => item.codigo === cliente.idDistricto,
      )!.descripcion;

      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["cDisRec"] =
        cliente.idDistricto;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDesDisRec"] =
        districto;
    }

    if (cliente.idCiudad && cliente.idTipoOperacion != 4) {
      const ciudad = CIUDADES.find(
        (item) => item.codigo === cliente.idCiudad,
      )!.descripcion;

      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["cCiuRec"] =
        cliente.idCiudad;
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dDesCiuRec"] =
        ciudad;
    }

    if (cliente.telefono) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dTelRec"] =
        cliente.telefono.trim();
    }
    if (cliente.celular) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dCelRec"] =
        cliente.celular.trim();
    }
    if (cliente.email) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dEmailRec"] =
        cliente.email.trim();
    }

    if (cliente.codigoCliente) {
      this.jsonFactura["rDE"]["DE"]["gDatGralOpe"]["gDatRec"]["dCodCliente"] =
        cliente.codigoCliente.trim();
    }
  };

  /**
   * Genera los campos generales, divide las actividades en diferentes metodos
   *
   * <gDatGralOpe>
   *   <dFeEmiDE>2020-05-07T15:03:57</dFeEmiDE>
   * </gDatGralOpe>
   *
   * @param datos
   */
  generateDatosGenerales = (datos: DatosGeneralesParamsDto): void => {
    const { fechaEmision, datosOperacion, emisor, cliente } = datos;
    this.jsonFactura["rDE"]["DE"]["gDatGralOpe"] = {
      dFeEmiDE: fechaEmision,
    };

    if (datosOperacion.idTipoDocumento !== 7) {
      this.generateDatosGeneralesInherentesOperacion(datosOperacion);
    }

    this.generateDatosGeneralesEmisorDocumentoElectronico(emisor);

    this.generateDatosGeneralesReceptorDocumentoElectronico(cliente);
  };

  /**
   * Campos que seran especificos de acuerdo a cada tipo de documento electronico
   * Se dividiran en diferentes métodos por cada tipo de factura.
   * 1 = Factura Electronica
   * 4 = Auto Factura
   * 5, 6 = Nota de crédito/débito
   * 7 = Remisión
   *
   * @param datos
   */
  generateDatosEspecificosPorTipoDE = (
    datos: DatosEspecificosFacturaDto,
    idTipoDocumento: number,
  ): void => {
    this.jsonFactura["rDE"]["DE"]["gDtipDE"] = {};

    //Factura Electronica
    if (idTipoDocumento === 1) {
      this.generateDatosEspecificosFacturaElectronica(datos);
    }

    //Auto Factura
    if (idTipoDocumento === 4) {
      this.generateDatosEspecificosAutofactura(datos.autoFactura!);
    }

    //Nota credito y debito
    if (idTipoDocumento === 5 || idTipoDocumento === 6) {
      this.generaDatosDocumentoElectronicoNotaDebitoCredito(
        datos.notaDebitoCredito!,
      );
    }

    //Remision
    if (idTipoDocumento === 7) {
      this.generaDatosDocumentoElectronicoRemision(datos.remision!);
    }
  };

  /**
   * Datos especificos para la factura electronica
   *
   * @param datos
   */
  generateDatosEspecificosFacturaElectronica = (
    datos: DatosEspecificosFacturaDto,
  ): void => {
    const { idPresencia, fechaEnvio, idTipoOperacion, comprasPublicas } = datos;

    const indicadorPresencia = indicadoresPresencias.find(
      (item) => item.codigo === idPresencia,
    )!.descripcion;

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamFE"] = {
      iIndPres: idPresencia,
      dDesIndPres: indicadorPresencia,
    };

    if (fechaEnvio) {
      this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamFE"]["dFecEmNR"] =
        fechaEnvio;
    }

    if (idTipoOperacion === 3) {
      this.generateDatosEspecificosComprasPublicas(comprasPublicas);
    }
  };

  /**
   * Datos específicos de la Autofactura (venta a un no contribuyente que emite el
   * comprador en representación del vendedor).
   *
   * @param autoFactura
   */
  generateDatosEspecificosAutofactura = (
    autoFactura: import("./documento.dto").AutoFacturaDto,
  ): void => {
    const tipoVendedor = NATURALEZA_VENDEDOR_AUTOFACTURA.find(
      (item) => item.codigo === autoFactura.idTipoVendedor,
    )!.descripcion;

    const tipoDocumento = TIPOS_DOCUMENTOS.find(
      (item) => item.codigo === autoFactura.idTipoDocumento,
    )!.descripcion;

    const departamento = DEPARTAMENTOS.find(
      (item) => item.codigo === autoFactura.idDepartamento,
    )!.descripcion;

    const departamentoTransaccion = DEPARTAMENTOS.find(
      (item) => item.codigo === autoFactura.ubicacionTransaccion.idDepartamento,
    )!.descripcion;

    const districto = DISTRICTOS.find(
      (item) => item.codigo === autoFactura.idDistricto,
    )!.descripcion;

    const districtoTransaccion = DISTRICTOS.find(
      (item) => item.codigo === autoFactura.ubicacionTransaccion.idDistricto,
    )!.descripcion;

    const ciudad = CIUDADES.find(
      (item) => item.codigo === autoFactura.idCiudad,
    )!.descripcion;

    const ciudadTransaccion = CIUDADES.find(
      (item) => item.codigo === autoFactura.ubicacionTransaccion.idCiudad,
    )!.descripcion;

    const resultAutoFactura = {
      iNatVen: autoFactura.idTipoVendedor,
      dDesNatVen: tipoVendedor,
      iTipIDVen: autoFactura.idTipoDocumento,
      dDTipIDVen: tipoDocumento,
      dNumIDVen: autoFactura.numeroDocumento,
      dNomVen: autoFactura.nombre,
      dDirVen: autoFactura.direccion,
      dNumCasVen: autoFactura.numeroCasa ? autoFactura.numeroCasa : 0,
      cDepVen: autoFactura.idDepartamento,
      dDesDepVen: departamento,
      cDisVen: autoFactura.idDistricto,
      dDesDisVen: districto,
      cCiuVen: autoFactura.idCiudad,
      dDesCiuVen: ciudad,
      dDirProv: autoFactura.ubicacionTransaccion.lugarTransaccion,
      cDepProv: autoFactura.ubicacionTransaccion.idDepartamento,
      dDesDepProv: departamentoTransaccion,
      cDisProv: autoFactura.ubicacionTransaccion.idDistricto,
      dDesDisProv: districtoTransaccion,
      cCiuProv: autoFactura.ubicacionTransaccion.idCiudad,
      dDesCiuProv: ciudadTransaccion,
    };

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamAE"] = resultAutoFactura;
  };

  /**
   * Datos especificos cuando el tipo de operacion del receptor es B2G (Campo D202)
   * Dentro de la factura electronica
   *
   * @param datos
   */
  generateDatosEspecificosComprasPublicas = (
    datos?: ComprasPublicasDto,
  ): void => {
    if (!datos) {
      throw new Error("no existe");
    }

    const { modalidad, entidad, año, secuencia, fecha } = datos;

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamFE"]["gCompPub"] = {
      dModCont: modalidad,
      dEntCont: entidad,
      dAnoCont: año,
      dSecCont: secuencia,
      dFeCodCont: fecha,
    };
  };

  /**
   * E7. Campos que describen la condición de la operación (E600-E699)
   *
   * @param condicionObject
   */
  generateDatosCondicionOperacionDE = (
    condicionObject: CondicionOperacionDto,
  ): void => {
    const condicion = CONDICIONES_OPERACIONES.find(
      (item) => item.codigo === condicionObject.idCondicion,
    )!.descripcion;

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"] = {
      iCondOpe: condicionObject.idCondicion,
      dDCondOpe: condicion,
    };

    if (condicionObject.idCondicion === 1) {
      this.generateDatosCondicionOperacionContado(condicionObject.formasPagos);
    }

    if (condicionObject.idCondicion === 2) {
      this.generateDatosCondicionOperacionCredito(
        condicionObject.credito!,
        condicionObject.formasPagos,
      );
    }
  };

  /**
   * E7.1. Campos que describen la operación al contado (E610-E639)
   *
   * @param formasPagos
   */
  generateDatosCondicionOperacionContado = (
    formasPagos?: FormaPagoDto[],
  ): void => {
    let formaPago;
    let currentFormaPago: FormaPagoDto;
    let pago: Record<string, any>;
    let moneda;
    const detailForm: Record<string, any>[] = [];

    if (formasPagos && formasPagos.length > 0) {
      for (let i = 0; i < formasPagos.length; i++) {
        currentFormaPago = formasPagos[i];

        formaPago = CONDICIONES_TIPOS_PAGOS.find(
          (item) => item.codigo === currentFormaPago.idFormaPago,
        )!.descripcion;

        pago = {
          iTiPago: currentFormaPago.idFormaPago,
          dDesTiPag: formaPago,
        };

        // La moneda del pago es la real de la forma de pago (PYG, USD, ...):
        // 0 decimales en PYG, 2 en el resto.
        if (!currentFormaPago.idMoneda) {
          throw new Error(
            `formasPagos[${i}]: idMoneda es obligatorio (ej. "PYG", "USD")`,
          );
        }
        const monedaPago = monedas.find(
          (item) => item.codigo === currentFormaPago.idMoneda,
        );
        if (!monedaPago) {
          throw new Error(
            `formasPagos[${i}]: idMoneda "${currentFormaPago.idMoneda}" no existe en el catálogo de monedas`,
          );
        }
        moneda = monedaPago.descripcion;
        pago["dMonTiPag"] = this.formatedNumero(
          currentFormaPago.idMoneda,
          parseFloat(currentFormaPago.monto as string),
        );
        pago["cMoneTiPag"] = currentFormaPago.idMoneda;
        pago["dDMoneTiPag"] = moneda;

        if (currentFormaPago.idFormaPago === 99) {
          pago["dDesTiPag"] = currentFormaPago.tipoDescripcion;
        }

        if (currentFormaPago.idMoneda != "PYG" && currentFormaPago.cambio) {
          pago["dTiCamTiPag"] = currentFormaPago.cambio;
        }

        //Verificar si el Pago es con Tarjeta de crédito
        if (
          currentFormaPago.idFormaPago === 3 ||
          currentFormaPago.idFormaPago === 4
        ) {
          const tarjeta = currentFormaPago.tarjeta!;

          const tarjetaCredito = TARJETA_CREDITOS.find(
            (item) => item.codigo === tarjeta.idTarjeta,
          )!.descripcion;

          pago["gPagTarCD"] = {
            iDenTarj: tarjeta.idTarjeta,
            dDesDenTarj:
              tarjeta.idTarjeta === 99
                ? tarjeta.tipoDescripcion
                : tarjetaCredito,
          };

          //Si tiene los datos de la empresa procesadora
          if (tarjeta.razonSocial && tarjeta.ruc) {
            //Solo si se envia éste dato
            pago["gPagTarCD"]["dRSProTar"] = tarjeta.razonSocial;
            pago["gPagTarCD"]["dRUCProTar"] = tarjeta.ruc.split("-")[0];
            pago["gPagTarCD"]["dDVProTar"] = tarjeta.ruc.split("-")[1];
          }

          pago["gPagTarCD"]["iForProPa"] = tarjeta.medioPago;

          if (
            tarjeta.codigoAutorizacion &&
            !(
              tarjeta.codigoAutorizacion.length >= 6 &&
              tarjeta.codigo!.codigoAutorizacion!.length <= 10
            )
          ) {
            pago["gPagTarCD"]["dCodAuOpe"] = +tarjeta.codigoAutorizacion;
          }

          if (tarjeta.titular) {
            pago["gPagTarCD"]["dNomTit"] = tarjeta.titular;
          }

          if (tarjeta.numero) {
            pago["gPagTarCD"]["dNumTarj"] = tarjeta.numero;
          }
        }

        if (currentFormaPago.idFormaPago === 2) {
          const cheque = currentFormaPago.cheque!;

          pago["gPagCheq"] = {
            dNumCheq: leftZero(cheque.numeroCheque, 8),
            dBcoEmi: cheque.banco,
          };
        }

        detailForm.push(pago);
      }
      this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"]["gPaConEIni"] =
        detailForm; //Array de forma de pagos
    }
  };

  /**
   * E7.2. Campos que describen la operación a crédito (E640-E649)
   *
   * @param datos
   */
  generateDatosCondicionOperacionCredito = (
    credito: CreditoDto,
    formasPagos?: FormaPagoDto[],
  ): void | string => {
    const condicionCredito = CONDICIOES_CREDITOS_TIPOS.find(
      (item) => item.codigo === credito.idCredito,
    )!.descripcion;

    if (!condicionCredito) {
      return "error";
    }

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"]["gPagCred"] = {
      iCondCred: credito.idCredito,
      dDCondCred: condicionCredito,
    };

    //Plazo
    if (credito.idCredito === 1) {
      this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"]["gPagCred"][
        "dPlazoCre"
      ] = credito.plazo;
    }

    //Cuotas
    if (credito.idCredito === 2) {
      this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"]["gPagCred"][
        "dCuotas"
      ] = credito.cuotas;
    }

    if (formasPagos && formasPagos.length > 0) {
      let sumaEntregas = 0;
      //Obtiene la sumatoria
      let currentItem;
      for (let i = 0; i < formasPagos.length; i++) {
        currentItem = formasPagos[i];
        sumaEntregas += Number(currentItem.monto);
      }

      this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"]["gPagCred"][
        "dMonEnt"
      ] = sumaEntregas;
    }

    if (credito.idCredito === 2) {
      const cuotas: CuotaItemDto[] = [];
      //A Cuotas
      if (credito.detalleCuota && credito.detalleCuota.length) {
        let moneda;
        let currentCuota: any;
        for (let i = 0; i < credito.detalleCuota.length!; i++) {
          currentCuota = credito.detalleCuota.cuotas![i];

          moneda = monedas.find(
            (item) => item.codigo === currentCuota.idMoneda,
          )!.descripcion;

          currentCuota = {
            cMoneCuo: currentCuota.idMoneda,
            dDMoneCuo: moneda,
          };

          if (currentCuota.vencimientoCuota) {
            currentCuota["dVencCuo"] = currentCuota.vencimientoCuota;
          }

          cuotas.push(currentCuota);
        }

        this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamCond"]["gPagCred"][
          "gCuotas"
        ] = cuotas;
      }
    }
  };

  /**
   * E8. Campos que describen los ítems de la operación (E700-E899)
   *
   * @param detallesDocumento
   */
  generateDatosDetalleDocumento = (
    detallesDocumento: DetalleFacturaItemDto[],
    cliente: ClienteDto,
    idTipoDocumento: number,
    idTipoTransaccion: number | undefined,
    idTipoImpuesto: number,
    operacion?: Pick<
      DatosOperacionDto,
      "idMoneda" | "condicionTipoCambio" | "cambio"
    >,
  ): void => {
    const documento: DetalleDocumentoXmlItemDto[] = [];
    let currentDetalle: DetalleFacturaItemDto;
    let currentItem: DetalleDocumentoXmlItemDto;
    let unidadMedida;
    let tolerancia;
    let pais;

    const totalDocumento =
      this.calculateTotalDocumentGeneral(detallesDocumento);

    if (detallesDocumento && detallesDocumento.length > 0) {
      for (let i = 0; i < detallesDocumento.length; i++) {
        // Cada ítem hereda moneda y tipo de cambio de la operación cuando no los trae
        const detalleOriginal = detallesDocumento[i];
        currentDetalle = {
          ...detalleOriginal,
          idMoneda: detalleOriginal.idMoneda ?? operacion?.idMoneda,
          moneda: detalleOriginal.moneda ?? operacion?.idMoneda,
          condicionTipoCambio:
            detalleOriginal.condicionTipoCambio ??
            operacion?.condicionTipoCambio,
          cambio: detalleOriginal.cambio ?? operacion?.cambio,
        };

        currentItem = {
          dCodInt: currentDetalle.codigo,
        } as DetalleDocumentoXmlItemDto;

        if (currentDetalle.partidaArancelaria) {
          currentItem["dParAranc"] = currentDetalle.partidaArancelaria;
        }

        if (currentDetalle.ncm) {
          currentItem["dNCM"] = currentDetalle.ncm;
        }

        if (cliente.idTipoOperacion && cliente.idTipoOperacion === 3) {
          const dncp = currentDetalle.dncp!;
          currentItem["dDncpG"] = leftZero(dncp.codigoNivelGeneral, 8);
          currentItem["dDncpE"] = dncp.codigoNivelEspecifico;
          currentItem["dGtin"] = dncp.codigoGtinProducto;
          currentItem["dGtinPq"] = dncp.codigoNivelPaquete;
        }

        currentItem["dDesProSer"] = currentDetalle.descripcion;

        unidadMedida = UNIDAD_MEDIDA.find(
          (item) => item.codigo === currentDetalle.idUnidadMedida,
        )!.representacion.trim();

        currentItem["cUniMed"] = currentDetalle.idUnidadMedida;
        currentItem["dDesUniMed"] = unidadMedida;

        currentItem["dCantProSer"] = parseFloat(
          String(currentDetalle.cantidad),
        );

        if (currentDetalle.idPais) {
          pais = PAISES.find(
            (item) => item.codigo === currentDetalle.idPais,
          )!.descripcion;

          currentItem["cPaisOrig"] = currentDetalle.idPais;
          currentItem["dDesPaisOrig"] = pais;
        }

        if (
          currentDetalle.observacion &&
          currentDetalle.observacion.trim().length > 0
        ) {
          currentItem["dInfItem"] = currentDetalle.observacion.trim();
        }

        if (idTipoDocumento === 7 && currentDetalle.idTolerancia) {
          tolerancia = TOLERANCIA_MERCADERIA.find(
            (item) => item.codigo === currentDetalle.idTolerancia,
          )!.descripcion;

          currentItem["cRelMerc"] = currentDetalle.idTolerancia;
          currentItem["dDesRelMerc"] = tolerancia;

          if (currentDetalle["toleranciaCantidad"]) {
            currentItem["dCanQuiMer"] = currentDetalle.toleranciaCantidad;
          }

          if (currentDetalle["toleranciaPorcentaje"]) {
            currentItem["dPorQuiMer"] = currentDetalle.toleranciaPorcentaje;
          }
        }

        //Tratamiento E719. Tiene relacion con generateDatosGeneralesInherentesOperacion
        if (idTipoDocumento == 1 || idTipoDocumento == 4) {
          if (idTipoTransaccion === 9 && currentDetalle.cdcAnticipo) {
            currentItem["dCDCAnticipo"] = currentDetalle.cdcAnticipo;
          }
        }

        if (idTipoDocumento != 7) {
          //Oblitatorio informar
          currentItem["gValorItem"] =
            DetalleDocumento.generateDatosDetalleOperacionPrecioTipoCambioTotal(
              currentDetalle,
              totalDocumento,
              idTipoImpuesto,
              idTipoDocumento,
            ) as ValorItemDto;
        }

        if (
          idTipoImpuesto == 1 ||
          idTipoImpuesto == 3 ||
          idTipoImpuesto == 4 ||
          idTipoImpuesto == 5
        ) {
          if (idTipoDocumento != 4 && idTipoDocumento != 7) {
            currentItem["gCamIVA"] =
              DetalleDocumento.generateDatosItemsOperacionIVA(
                currentDetalle,
                currentItem["gValorItem"]!.gValorRestaItem.dTotOpeItem,
              ) as CamIvaItemDto;
          }
        }

        documento.push(currentItem);
      }
      this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamItem"] = documento;
    }
  };

  /**
   * F. Campos que describen los subtotales y totales de la transacción documentada (F001-F099)
   *
   * @param detalles
   */
  generateTotaleDocumentoElectronico = (
    detalles: DetalleDocumentoXmlItemDto[],
    idTipoImpuesto: number,
    idTipoDocumento: number,
    descuentoGlobal = 0,
    idMoneda = "PYG",
    comsion = 0,
    condicionTipoCambio = 0,
    cambio = 0,
  ): TotalesDocumentoDto | string => {
    let dSubExe = 0,
      dSubExo = 0,
      dSub5 = 0,
      dSub10 = 0,
      dTotOpeSinDescuento = 0,
      dTotOpe = 0,
      dTotDesc = 0,
      dTotDescGlotem = 0,
      dTotAntItem = 0,
      dTotAnt = 0,
      dDescTotal = 0,
      dAnticipo = 0,
      dTotOpeGs = 0,
      dIVA5 = 0,
      dIVA10 = 0,
      dLiqTotIVA5 = 0,
      dLiqTotIVA10 = 0,
      dBaseGrav5 = 0,
      dBaseGrav10 = 0;
    if (!detalles || detalles.length === 0) {
      return "Error";
    }

    const esPyg = idMoneda === "PYG";

    if (!esPyg) {
      // Moneda extranjera: SIFEN exige dCondTiCam (D018) y dTotalGs (F023)
      if (condicionTipoCambio !== 1 && condicionTipoCambio !== 2) {
        throw new Error(
          `Moneda ${idMoneda}: condicionTipoCambio debe ser 1 (global) o 2 (por ítem)`,
        );
      }
      if (condicionTipoCambio === 1 && !(cambio > 0)) {
        throw new Error(
          `Moneda ${idMoneda}: con condicionTipoCambio = 1 se requiere un cambio mayor a 0`,
        );
      }
    }

    let agregarDSub = false;
    let currentItem: DetalleDocumentoXmlItemDto;

    for (let i = 0; i < detalles.length; i++) {
      currentItem = detalles[i];

      if (currentItem.gCamIVA) {
        //Subtotal Exento
        if (currentItem.gCamIVA.iAfecIVA === 3) {
          dSubExe += currentItem.gValorItem!.gValorRestaItem.dTotOpeItem;
        }

        //Exonerado
        if (currentItem.gCamIVA.iAfecIVA === 2) {
          dSubExo += currentItem.gValorItem!.gValorRestaItem.dTotOpeItem;
        }

        //Gravado IVA O Gravado parcial (Grav-Exento)
        if (
          (currentItem.gCamIVA.iAfecIVA === 1 ||
            currentItem.gCamIVA.iAfecIVA === 4) &&
          !(idTipoImpuesto !== 1)
        ) {
          if (currentItem.gCamIVA.dTasaIVA === 5) {
            dSub5 += currentItem.gValorItem!.gValorRestaItem.dTotOpeItem;
          }

          if (currentItem.gCamIVA.dTasaIVA === 10) {
            dSub10 += currentItem.gValorItem!.gValorRestaItem.dTotOpeItem;
          }

          agregarDSub = true;
        }

        if (!(idTipoImpuesto !== 1 && idTipoImpuesto !== 5)) {
          //No debe existir si D013 != 1 o D013 != 5

          if (currentItem.gCamIVA.dTasaIVA === 5) {
            //E734
            dIVA5 += currentItem.gCamIVA.dLiqIVAItem || 0;

            dBaseGrav5 += currentItem.gCamIVA.dBasGravIVA || 0;
          }
          if (currentItem.gCamIVA.dTasaIVA === 10) {
            dIVA10 += currentItem.gCamIVA.dLiqIVAItem || 0;

            dBaseGrav10 += currentItem.gCamIVA.dBasGravIVA || 0;
          }
        }
      }

      if (idTipoDocumento == 4) {
        dTotOpe += currentItem.gValorItem!.gValorRestaItem.dTotOpeItem;
      }

      dTotOpeSinDescuento +=
        currentItem.gValorItem!.dPUniProSer * currentItem.dCantProSer;

      dTotDesc +=
        (currentItem.gValorItem!.gValorRestaItem.dDescItem || 0) *
        currentItem.dCantProSer;

      dTotAntItem +=
        (currentItem.gValorItem!.gValorRestaItem.dAntPreUniIt || 0) *
        currentItem.dCantProSer;
      dTotAnt +=
        (currentItem.gValorItem!.gValorRestaItem.dAntGloPreUniIt || 0) *
        currentItem.dCantProSer;

      dAnticipo = dTotAntItem + dTotAnt;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      // Suma del monto total en Gs. (solo con tipo de cambio por ítem)
      dTotOpeGs += currentItem.gValorItem!.gValorRestaItem.dTotOpeGs || 0;
    }

    if (!esPyg) {
      // Moneda con decimales: redondea los acumulados a 2 decimales antes de
      // derivar el resto, así subtotales, bases e IVA cuadran entre sí.
      dSubExe = this.formatedNumero(idMoneda, dSubExe);
      dSubExo = this.formatedNumero(idMoneda, dSubExo);
      dSub5 = this.formatedNumero(idMoneda, dSub5);
      dSub10 = this.formatedNumero(idMoneda, dSub10);
      dIVA5 = this.formatedNumero(idMoneda, dIVA5);
      dIVA10 = this.formatedNumero(idMoneda, dIVA10);
      dBaseGrav5 = this.formatedNumero(idMoneda, dBaseGrav5);
      dBaseGrav10 = this.formatedNumero(idMoneda, dBaseGrav10);
    }

    dTotDescGlotem = descuentoGlobal || 0;
    dDescTotal = dTotDesc + dTotDescGlotem;

    if (idTipoImpuesto === 1 || idTipoImpuesto == 3 || idTipoImpuesto == 5) {
      dTotOpe = dSubExe + dSubExo + dSub5 + dSub10; // Suma (F002, F003, F004 y F005)
      //console.log(dTotOpe);
    }

    if (idMoneda !== "PYG") {
      dTotOpe = parseFloat(dTotOpe.toFixed(2));
    }

    let dRedon = 0;
    if (idMoneda === "PYG") {
      dRedon = this.redondeoSedeco(dTotOpe);
    }

    if (!(idTipoImpuesto !== 1 && idTipoImpuesto !== 5)) {
      //No debe existir si D013 != 1 o D013 != 5
      if (dIVA5 > 0) {
        dLiqTotIVA5 = dRedon / 1.05;
        dLiqTotIVA5 = Math.round(dLiqTotIVA5);
        dLiqTotIVA5 = 0;
      }

      if (dIVA10 > 0) {
        dLiqTotIVA10 = dRedon / 1.1;
        dLiqTotIVA10 = Math.round(dLiqTotIVA10);
        dLiqTotIVA10 = 0;
      }
    }

    const comisionLiquid = (comsion * 10) / 100;

    //---
    //Corresponde al cálculo aritmético F008 - F013 + F025
    let dTotGralOpe = dTotOpe - dRedon + comsion;
    if (idMoneda !== "PYG") {
      dTotGralOpe = parseFloat(dTotGralOpe.toFixed(2));
    } else {
      dTotGralOpe = parseFloat(dTotGralOpe.toFixed(0));
    }

    if (idMoneda != "PYG") {
      dSubExe = parseFloat(dSubExe.toFixed(2));
      dSubExo = parseFloat(dSubExo.toFixed(2));
    } else {
      dSubExe = parseFloat(dSubExe.toFixed(0));
      dSubExo = parseFloat(dSubExo.toFixed(0));
    }

    let resultIva: TotalesDocumentoDto = {
      dSubExe: dSubExe,
      dSubExo: dSubExo,
    } as TotalesDocumentoDto;

    if (agregarDSub) {
      if (!(idTipoImpuesto !== 1)) {
        //No debe existir si D013 != 1
        if (dSub5 > 0) {
          resultIva["dSub5"] = this.formatedNumero(idMoneda, dSub5);
        } else {
          resultIva["dSub5"] = 0;
        }

        if (dSub10 > 0) {
          resultIva["dSub10"] = this.formatedNumero(idMoneda, dSub10);
        } else {
          resultIva["dSub10"] = 0;
        }
      }
    }

    dTotOpe = this.formatedNumero(idMoneda, dTotOpe);

    dTotDesc = this.formatedNumero(idMoneda, dTotDesc);

    dTotDescGlotem = this.formatedNumero(idMoneda, dTotDescGlotem);

    dDescTotal = this.formatedNumero(idMoneda, dDescTotal);

    dTotAntItem = this.formatedNumero(idMoneda, dTotAntItem);

    dTotAnt = this.formatedNumero(idMoneda, dTotAnt);

    dAnticipo = this.formatedNumero(idMoneda, dAnticipo);

    resultIva = Object.assign(resultIva, {
      dTotOpe: dTotOpe, //F008
      dTotDesc: dTotDesc,
      dTotDescGlotem: dTotDescGlotem,
      dTotAntItem: dTotAntItem,
      dTotAnt: dTotAnt,
      dPorcDescTotal: 0, //este no es obligatorio, pero se puede hacer un calculo en base al descuento por item + global y con relacion al precio
      dDescTotal: dDescTotal,
      dAnticipo: dAnticipo,
      dRedon: dRedon, //F013
    });

    if (comsion > 0) {
      resultIva["dComi"] = comsion;
    }

    resultIva = Object.assign(resultIva, {
      dTotGralOpe: dTotGralOpe, //F014
    });

    // dIVA5 = this.formatedNumero(idMoneda, Math.round(dIVA5));
    // dIVA10 = this.formatedNumero(idMoneda, Math.round(dIVA10));

    dLiqTotIVA5 = this.formatedNumero(idMoneda, dLiqTotIVA5);
    dLiqTotIVA10 = this.formatedNumero(idMoneda, dLiqTotIVA10);

    if (agregarDSub && (idTipoImpuesto === 1 || idTipoImpuesto === 5)) {
      resultIva["dIVA5"] = dIVA5;
      resultIva["dIVA10"] = dIVA10;
      resultIva["dLiqTotIVA5"] = dLiqTotIVA5;
      resultIva["dLiqTotIVA10"] = dLiqTotIVA10;
    }

    if (comisionLiquid > 0) {
      resultIva = Object.assign(resultIva, {
        dIVAComi: comisionLiquid,
      });
    }

    if (agregarDSub && (idTipoImpuesto === 1 || idTipoImpuesto === 5)) {
      //D013
      //dTotIva: No debe existir el campo si D013 ≠ 1 o D013≠5
      if (
        dIVA5 > 0 ||
        dIVA10 > 0 ||
        dLiqTotIVA5 > 0 ||
        dLiqTotIVA10 > 0 ||
        comisionLiquid > 0
      ) {
        const totalIva =
          dIVA5 + dIVA10 - dLiqTotIVA5 - dLiqTotIVA10 + comisionLiquid;

        //Redondeo: entero en PYG, 2 decimales en el resto
        resultIva["dTotIVA"] = this.formatedNumero(
          idMoneda,
          esPyg ? Math.round(totalIva) : totalIva,
        );
      } else {
        resultIva["dTotIVA"] = 0;
      }

      if (dBaseGrav5 > 0) {
        //Redondeo
        resultIva["dBaseGrav5"] = this.formatedNumero(idMoneda, dBaseGrav5);
      } else {
        resultIva["dBaseGrav5"] = 0;
      }

      if (dBaseGrav10 > 0) {
        //Redondeo
        resultIva["dBaseGrav10"] = this.formatedNumero(idMoneda, dBaseGrav10);
      } else {
        resultIva["dBaseGrav10"] = 0;
      }

      if (dBaseGrav5 > 0 || dBaseGrav10 > 0) {
        const totalBaseGravadaIva =
          (dBaseGrav5 > 0 ? dBaseGrav5 : 0) +
          (dBaseGrav10 > 0 ? dBaseGrav10 : 0);

        resultIva["dTBasGraIVA"] = this.formatedNumero(
          idMoneda,
          totalBaseGravadaIva,
        );
      } else {
        resultIva["dTBasGraIVA"] = 0;
      }
    }

    if (idMoneda !== "PYG") {
      //Si es en otra moneda que no sea PYG
      //Utiliza el Decimales en Guaranies pygDecimals
      if (condicionTipoCambio === 1) {
        //Por el Global
        resultIva["dTotalGs"] = parseFloat((dTotGralOpe * cambio).toFixed(0));
      } else {
        //Por ítem: suma de dTotOpeGs de cada ítem (EA009)
        resultIva["dTotalGs"] = parseFloat(dTotOpeGs.toFixed(0));
      }
    }

    //Calculo del % de descuento Global
    if (resultIva["dTotDescGlotem"] > 0) {
      resultIva["dPorcDescTotal"] = (
        (dTotDescGlotem * 100) /
        dTotOpeSinDescuento
      ).toFixed(8); //Maximo permitido
    }

    return resultIva;
  };

  /**
   * Formatea los decimales dependiendo la moneda
   *
   * @param idMoneda
   * @param numero
   * @returns numero formateado a 0 decimales (PYG) o 2 decimales (otras monedas)
   */
  formatedNumero = (idMoneda: string, numero: number): number => {
    let formatedNumero = 0;

    if (idMoneda !== "PYG") {
      formatedNumero = parseFloat(numero.toFixed(2));
    } else {
      formatedNumero = parseFloat(numero.toFixed(0));
    }

    return formatedNumero;
  };

  /**
   * Suma cantidad * precioUnitario de todos los ítems del detalle, usado como base
   * para prorratear descuentos globales entre los ítems.
   *
   * @param arr
   */
  calculateTotalDocumentGeneral = (arr: DetalleFacturaItemDto[]): number => {
    let totalDocument = 0;
    function recursiveWay(arr: DetalleFacturaItemDto[]): number {
      if (arr.length === 0) return totalDocument;
      totalDocument +=
        parseFloat(String(arr[0].cantidad)) * arr[0].precioUnitario;
      return recursiveWay(arr.slice(1));
    }
    return recursiveWay(arr);
  };

  /**
   * En consideración a la Resolución 347 del 2014 (Secretaría de Defensa del Consumidor-
   * SEDECO). Las reglas de redondeo aplican a múltiplos de 50 guaraníes
   *
   * Obtiene solo la parte del valor de redondeo, para obtener el monto del reondeo hay
   * que restar el valor de éste calculo
   *
   * @param numero
   * @returns diferencia utilizada para el redondeo
   */
  redondeoSedeco = (numero: number): number => {
    const parteDecimal = parseFloat((numero / 100).toFixed(2));
    const parteEntera = (numero / 100.0) | 0;
    const resta = parseFloat((parteDecimal - parteEntera).toFixed(2));

    const aComparar = parseFloat((resta * 100).toFixed(2));

    if (aComparar == 50) {
      return 0;
    } else if (aComparar > 50) {
      const diferencia = aComparar - 50;

      return diferencia;
    } else {
      //Redondear a 000
      const diferencia = 50 - (50 - aComparar);

      return diferencia;
    }
  };

  /**
   * H. Campos que identifican al documento asociado (H001-H049)
   *
   * @param datos
   */
  generateDocumentoAsociados = (
    documentosAsociados: DocumentosAsociadosDto,
  ): DocumentoAsociadoResultDto => {
    const tipoDocumentoAsociado = TIPO_DOCUMENTO_ASOCIADO.find(
      (item) => item.codigo === documentosAsociados.idTipoDocumentoAsociado,
    )!.descripcion;

    const result: DocumentoAsociadoResultDto = {
      iTipDocAso: documentosAsociados.idTipoDocumentoAsociado,
      dDesTipDocAso: tipoDocumentoAsociado,
    };

    //H002 = Electronico
    if (documentosAsociados.idTipoDocumentoAsociado === 1) {
      if (documentosAsociados.CDC && documentosAsociados.CDC.length >= 44) {
        result["dCdCDERef"] = documentosAsociados.CDC;
      }
    }

    //H002 = Impreso
    if (documentosAsociados.idTipoDocumentoAsociado === 2) {
      if (documentosAsociados.timbrado) {
        result["dNTimDI"] = documentosAsociados.timbrado;
      }

      if (documentosAsociados.establecimiento) {
        result["dEstDocAso"] = leftZero(documentosAsociados.establecimiento, 3);
      }
      if (documentosAsociados.puntoExpedicion) {
        result["dPExpDocAso"] = leftZero(
          documentosAsociados.puntoExpedicion,
          3,
        );
      }

      if (documentosAsociados.numeroDocumento) {
        result["dNumDocAso"] = leftZero(documentosAsociados.numeroDocumento, 7);
      }

      if (documentosAsociados.idTipoDocumentoImpreso) {
        result["iTipoDocAso"] = documentosAsociados.idTipoDocumentoImpreso;

        const tipoDocumentoImpreso = TIPOS_DOCUMENTOS_IMPRESOS.find(
          (item) => item.codigo === documentosAsociados.idTipoDocumentoImpreso,
        )!.descripcion;
        result["dDTipoDocAso"] = tipoDocumentoImpreso;
      }

      if (documentosAsociados.fecha) {
        result["dFecEmiDI"] = documentosAsociados.fecha;
      }
    }

    if (
      documentosAsociados.numeroRetencion &&
      documentosAsociados.numeroRetencion.length >= 15
    ) {
      result["dNumComRet"] = documentosAsociados.numeroRetencion.substring(
        0,
        15,
      );
    }

    if (
      documentosAsociados.resolucionCreditoFiscal &&
      documentosAsociados.resolucionCreditoFiscal.length >= 15
    ) {
      result["dNumResCF"] =
        documentosAsociados.resolucionCreditoFiscal.substring(0, 15);
    }

    //H002 = Constancia electronica
    if (documentosAsociados.idTipoDocumentoAsociado == 3) {
      if (documentosAsociados.idConstanciaTipo) {
        const tipoConstancia = TIPO_CONSTANCIA.find(
          (item) => item.codigo === documentosAsociados.idConstanciaTipo,
        )!.descripcion;
        result["iTipCons"] = documentosAsociados.idConstanciaTipo;
        result["dDesTipCons"] = tipoConstancia;
        if (documentosAsociados.constanciaNumero) {
          result["dNumCons"] = documentosAsociados.constanciaNumero;
        }
        if (documentosAsociados.constanciaControl) {
          result["dNumControl"] = documentosAsociados.constanciaControl;
        }
      }
    }

    return result;
  };

  /**
   * E1. Campos que describen el motivo de emisión de la Nota de Crédito/Débito
   *
   * @param datosNota
   */
  generaDatosDocumentoElectronicoNotaDebitoCredito = (
    datosNota: NotaDebitoCreditoDto,
  ): void => {
    const nota = NOTA_MOTIVOS.find(
      (item) => item.codigo === datosNota.idNota,
    )!.descripcion;

    const result = {
      iMotEmi: datosNota.idNota,
      dDesMotEmi: nota,
    };

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamNCDE"] = result;
  };

  /**
   * Campos que describen el motivo y responsable de la Remisión
   *
   * @param datos
   */
  generaDatosDocumentoElectronicoRemision = (datos: RemisionDto): void => {
    const remision = REMISSION_MOTIVE.find(
      (item) => item.codigo === datos.idRemision,
    )!.descripcion;

    const responsableRemision = RESPONSABLE_REMISION.find(
      (item) => item.codigo === datos.idResponsableRemision,
    )!.descripcion;

    const result: Record<string, any> = {
      iMotEmiNR: datos.idRemision,
      dDesMotEmiNR: remision,
      iRespEmiNR: datos.idResponsableRemision,
      dDesRespEmiNR: responsableRemision,
    };

    if (datos.idRemision === 99) {
      result["dDesMotEmiNR"] = datos.motivo;
    }

    result["dKmR"] = datos.km;

    if (datos.fechaFactura) {
      result["dFecEm"] = datos.fechaFactura;
    }

    if (datos.costoLote) {
      result["cPreFle"] = datos.costoFlete;
    }

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gCamNRE"] = result;
  };

  /**
   * E10. Campos que describen el transporte de las mercaderías (E900-E999)
   *
   * @param datosTransporte
   */
  generateDatosTransporte = (datosTransporte: TransporteDto): void => {
    const tipoTransporte = TIPO_TRANSPORTE.find(
      (item) => item.codigo === datosTransporte.idTipoTransporte,
    )!.descripcion;

    const modalidad = MODALIDAD_TRANSPORTE.find(
      (item) => item.codigo === datosTransporte.idModalidad,
    )!.descripcion;

    const result: Record<string, any> = {
      iTipTrans: datosTransporte.idTipoTransporte,
      dDesTipTrans: tipoTransporte,
      iModTrans: datosTransporte.idModalidad,
      dDesModTrans: modalidad,
      iRespFlete: datosTransporte.tipoResponsable,
    };

    if (datosTransporte.condicionNegociacion) {
      result["cCondNeg"] = datosTransporte.condicionNegociacion;
    }

    if (datosTransporte.numeroManifiesto) {
      result["dNuManif"] = datosTransporte.numeroManifiesto;
    }

    if (
      datosTransporte.numeroDespachoImportacion &&
      datosTransporte.length! >= 16
    ) {
      result["dNuDespImp"] =
        datosTransporte.numeroDespachoImportacion.substring(0, 16);
    }

    if (datosTransporte.inicioEstimadoTranslado) {
      result["dIniTras"] = datosTransporte.inicioEstimadoTranslado;
    }

    if (datosTransporte.finEstimadoTranslado) {
      result["dFinTras"] = datosTransporte.finEstimadoTranslado;
    }

    if (datosTransporte.idPaisDestino) {
      const paisDestino = PAISES.find(
        (item) => item.codigo === datosTransporte.idPaisDestino,
      )!.descripcion;

      result["cPaisDest"] = datosTransporte.idPaisDestino;
      result["dDesPaisDest"] = paisDestino;
    }

    if (datosTransporte.salida) {
      result["gCamSal"] = this.generateDatosSalida(datosTransporte.salida);
    }

    if (datosTransporte.salida) {
      result["gCamEnt"] = this.generateDatosEntrega(datosTransporte.salida);
    }

    if (datosTransporte.vehiculo) {
      result["gVehTras"] = this.generateDatosVehiculo(datosTransporte.vehiculo);
    }

    if (datosTransporte.transportista) {
      result["gCamTrans"] = this.generateDatosTransportista(
        datosTransporte.transportista,
      );
    }

    this.jsonFactura["rDE"]["DE"]["gDtipDE"]["gTransp"] = result;
  };

  /**
   * E10.1. Campos que identifican el local de salida de las mercaderías (E920-E939)
   *
   * @param salida
   */
  generateDatosSalida = (salida: SalidaDto): SalidaResultDto => {
    const result: Record<string, any> = {
      dDirLocSal: salida.direccion,
    };

    const departamento = DEPARTAMENTOS.find(
      (item) => item.codigo === salida.idDepartamento,
    )!.descripcion;

    const districto = DISTRICTOS.find(
      (item) => item.codigo === salida.idDistricto,
    )!.descripcion;

    const ciudad = CIUDADES.find(
      (item) => item.codigo === salida.idCiudad,
    )!.descripcion;

    if (!salida.numeroCasa) {
      result["dNumCasSal"] = "0";
    } else {
      result["dNumCasSal"] = salida.numeroCasa;
    }

    if (salida.complementoDireccionUno) {
      result["dComp1Sal"] = salida.complementoDireccionUno;
    }

    if (salida.complementoDireccionDos) {
      result["dComp2Sal"] = salida.complementoDireccionDos;
    }

    result["cDepSal"] = salida.idDepartamento;
    result["dDesDepSal"] = departamento;

    result["cDisSal"] = salida.idDistricto;
    result["dDesDisSal"] = districto;

    result["cCiuSal"] = salida.idCiudad;
    result["dDesCiuSal"] = ciudad;

    if (salida.telefonoContacto && salida.telefonoContacto.length >= 6) {
      result["dTelSal"] = salida.telefonoContacto;
    }
    return result as SalidaResultDto;
  };

  /**
   * E10.2. Campos que identifican el local de entrega de las mercaderías (E940-E959)
   *
   * @param entrega
   */
  generateDatosEntrega = (entrega: EntregaDto): EntregaResultDto => {
    const result: Record<string, any> = {
      dDirLocEnt: entrega.direccion,
    };

    if (!entrega.numero) {
      result["dNumCasEnt"] = "0";
    } else {
      result["dNumCasEnt"] = entrega.numeroCasa;
    }

    if (entrega.complementoDireccionUno) {
      result["dComp1Ent"] = entrega.complementoDireccionUno;
    }
    if (entrega.complementoDireccionDos) {
      result["dComp2Ent"] = entrega.complementoDireccionDos;
    }

    if (entrega.idDepartamento) {
      const departamento = DEPARTAMENTOS.find(
        (item) => item.codigo === entrega.idDepartamento,
      )!.descripcion;

      result["cDepEnt"] = entrega.idDepartamento;

      result["dDesDepEnt"] = departamento;
    }

    if (entrega.idDistricto) {
      const districto = DISTRICTOS.find(
        (item) => item.codigo === entrega.idDistricto,
      )!.descripcion;

      result["cDisEnt"] = entrega.idDistricto;

      result["dDesDisEnt"] = districto;
    }

    if (entrega.idCiudad) {
      const ciudad = CIUDADES.find(
        (item) => item.codigo === entrega.idCiudad,
      )!.descripcion;

      result["cCiuEnt"] = entrega.idCiudad;

      result["dDesCiuEnt"] = ciudad;
    }

    if (entrega.telefonoContacto && entrega.telefonoContacto.length >= 6) {
      result["dTelEnt"] = entrega.telefonoContacto;
    }

    return result as EntregaResultDto;
  };

  /**
   * E10.3. Campos que identifican el vehículo de traslado de mercaderías (E960-E979)
   *
   * @param vehiculo
   */
  generateDatosVehiculo = (
    vehiculo: import("./documento.dto").VehiculoDto,
  ): import("./documento.dto").VehiculoResultDto => {
    const result: Record<string, any> = {
      dTiVehTras: vehiculo.tipoVehiculo,
      dMarVeh: vehiculo.marca,
    };

    if (vehiculo.idTipoDocumento) {
      result["dTipIdenVeh"] = vehiculo.idTipoDocumento;
    }

    if (vehiculo.numeroDocumento) {
      result["dNroIDVeh"] = vehiculo.numeroDocumento;
    }

    if (vehiculo.observacion) {
      result["dAdicVeh"] = vehiculo.observacion;
    }

    if (vehiculo.numeroMatricula) {
      result["dNroMatVeh"] = vehiculo.numeroMatricula;
    }

    if (vehiculo.numeroVuelo && vehiculo.numeroVuelo.length >= 6) {
      result["dNroVuelo"] = vehiculo.numeroVuelo.substring(0, 6);
    }

    return result as import("./documento.dto").VehiculoResultDto;
  };

  /**
   * E10.4. Campos que identifican al transportista (persona física o jurídica) (E980-E999)
   *
   * @param transportista
   */
  generateDatosTransportista = (
    transportista: TransportistaDto,
  ): TransportistaResultDto => {
    const result: Record<string, any> = {
      iNatTrans: transportista.esContribuyente ? 1 : 2,
      dNomTrans: transportista.nombre,
    };

    if (transportista.esContribuyente) {
      result["dRucTrans"] = transportista.ruc!.split("-")[0];
      result["dDVTrans"] = transportista.ruc!.split("-")[1];
    }

    if (!transportista.esContribuyente) {
      const tipoDocumento = TIPOS_DOCUMENTOS.find(
        (item) => item.codigo === transportista.idTipoDocumento,
      )!.descripcion;

      result["iTipIDTrans"] = transportista.idTipoDocumento;

      result["dDTipIDTrans"] = tipoDocumento;

      result["dNumIDTrans"] = transportista.numeroDocumento!.substring(0, 20);
    }

    if (transportista.idPais) {
      const pais = PAISES.find(
        (item) => item.codigo === transportista.idPais,
      )!.descripcion;

      result["cNacTrans"] = transportista.idPais;
      result["dDesNacTrans"] = pais;
    }

    if (transportista.chofer.numeroDocumento) {
      result["dNumIDChof"] = transportista.chofer.numeroDocumento.substring(
        0,
        20,
      );
    }

    result["dNomChof"] = transportista.chofer.nombre;

    if (transportista.chofer.direccion) {
      result["dDomFisc"] = transportista.chofer.direccion;
      result["dDirChof"] = transportista.chofer.direccion;
    }

    if (transportista.agente) {
      result["dNombAg"] = transportista.agente.nombre;
      result["dRucAg"] = transportista.agente.ruc.split("-")[0];
      result["dDVAg"] = transportista.agente.ruc.split("-")[1];
      result["dDirAge"] = transportista.agente.direccion;
    }

    return result as TransportistaResultDto;
  };
}
