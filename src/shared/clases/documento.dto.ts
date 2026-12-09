/**
 * DTOs (parámetros y valores de retorno) utilizados por la clase `Factura` (documento.ts)
 * para la generación del Documento Electrónico según el Manual Técnico de SIFEN.
 *
 * Los nombres de los campos se mantienen idénticos a los que ya consumía/producía el
 * código original para no romper a los consumidores actuales del SDK.
 */

// ---------------------------------------------------------------------------
// Comunes
// ---------------------------------------------------------------------------

export interface ActividadEconomicaDto {
  codigo: string | number;
  descripcion: string;
}

// ---------------------------------------------------------------------------
// D0. Identificación del Documento Electrónico (CDC)
// ---------------------------------------------------------------------------

export interface DocumentoElectronicoIdParamsDto {
  idTipoFactura: number;
  rucEmisor: string;
  digitoVerificadorEmisor: string | number;
  establecimiento: string | number;
  puntoExpedicion: string | number;
  numeroDocumento: string | number;
  tipoContribuyente: number;
  fechaEmision: string;
  tipoEmision: number;
}

export interface DocumentoElectronicoIdResultDto {
  documentoElectronicoId: string;
  cdcDigitoVerificador: string;
  codigoSeguridad: string;
}

/**
 * Resultado de generar el Documento Electrónico: el XML (sin firmar, normalizado)
 * y el CDC (44 dígitos) con el que fue generado.
 */
export interface GenerateDocumentoElectronicoResultDto {
  xml: string;
  cdc: string;
}

export interface DocumentoElectronicoCabeceraParamsDto {
  documentoElectronicoId: string;
  cdcDigitoVerificador: string;
}

export interface DocumentoElectronicoCabeceraResultDto {
  $: { Id: string };
  dDVId: string;
  dFecFirma: string;
  dSisFact: number;
}

// ---------------------------------------------------------------------------
// D. Datos de operación / timbrado
// ---------------------------------------------------------------------------

export interface DatosOperacionEmisionParamsDto {
  idTipoEmisor: number;
  codigoSeguridad: string;
  informacionEmisior?: string;
  informacionFisico?: string;
}

export interface TimbradoDto {
  timbrado: string | number;
  establecimiento: string | number;
  puntoExpedicion: string | number;
  numeroDocumento: string | number;
  numeroSerie?: string;
  serie?: string;
  fechaTimbrado: string;
}

// D1. Campos inherentes a la operación comercial
export interface DatosOperacionDto {
  idTipoDocumento: number;
  idMoneda: string;
  idTipoTransaccion?: number;
  idTipoImpuesto: number;
  condicionTipoCambio?: number;
  cambio?: number;
  idCondicionAnticipo?: number;
  condicionAnticipo?: number;
  /** @deprecated typo histórico del payload original, se conserva por compatibilidad (ver idTipoDocumento) */
  idTipoDocumentoumento?: number;
}

// D2. Emisor
export interface EmisorDto {
  rucEmisor: string;
  digitoVerificadorEmisor: string | number;
  idTipoContribuyente: number;
  idTipoRegimen?: number;
  razonSocial: string;
  nombreFantasia?: string;
  direccion: string;
  numeroCasa?: string | number;
  direccionPrimera?: string;
  direccionSegunda?: string;
  idDepartamento: number;
  /** opcional: si no se informa se omiten cDisEmi/dDesDisEmi en el XML */
  idDistrito?: number;
  idCiudad: number;
  telefono: string;
  email?: string;
  denominacionInterna?: string;
  actividadesEconomicas?: ActividadEconomicaDto[];
  /** usado sólo por generateDatosOperacion (dInfoEmi) */
  informacionEmisior?: string;
  /** usado sólo por generateDatosOperacion (dInfoFisc) */
  informacionFisico?: string;
}

// D3. Receptor
export interface ClienteDto {
  idTipoReceptor: number;
  idTipoOperacion: number;
  idPais: string;
  esContribuyente?: boolean;
  idTipoContribuyente?: number;
  ruc?: string;
  digitoVerificado?: string | number;
  idTipoDocumento?: number;
  /** @deprecated typo histórico, ver idTipoDocumento — se conserva por compatibilidad */
  tipoDocumento?: number;
  otroTipoDocumento?: string;
  numeroDocumento?: string;
  razonSocial: string;
  nombreFantasia?: string;
  direccion?: string;
  numeroCasa?: string;
  idDepartamento?: number;
  idDistricto?: number;
  idCiudad?: number;
  telefono?: string;
  celular?: string;
  email?: string;
  codigoCliente?: string;
}

export interface DatosGeneralesParamsDto {
  fechaEmision: string;
  datosOperacion: DatosOperacionDto;
  emisor: EmisorDto;
  cliente: ClienteDto;
}

// ---------------------------------------------------------------------------
// Datos específicos por tipo de Documento Electrónico
// ---------------------------------------------------------------------------

export interface ComprasPublicasDto {
  modalidad: string | number;
  entidad: string | number;
  año: string | number;
  secuencia: string | number;
  fecha: string;
}

export interface UbicacionTransaccionDto {
  lugarTransaccion: string;
  idDepartamento: number;
  idDistricto: number;
  idCiudad: number;
}

// Auto Factura (D013 = 4)
export interface AutoFacturaDto {
  idTipoVendedor: number;
  idTipoDocumento: number;
  numeroDocumento: string;
  nombre: string;
  direccion: string;
  numeroCasa?: string | number;
  idDepartamento: number;
  idDistricto: number;
  idCiudad: number;
  ubicacionTransaccion: UbicacionTransaccionDto;
}

// Nota de Crédito / Débito (D013 = 5 ó 6)
export interface NotaDebitoCreditoDto {
  idNota: number;
}

// Remisión (D013 = 7)
export interface RemisionDto {
  idRemision: number;
  idResponsableRemision: number;
  motivo?: string;
  km: string | number;
  fechaFactura?: string;
  costoLote?: number;
  /** @deprecated typo histórico, ver costoLote — se conserva por compatibilidad */
  costoFlete?: number;
}

export interface TarjetaCreditoDto {
  idTarjeta: number;
  tipoDescripcion?: string;
  razonSocial?: string;
  ruc?: string;
  medioPago: number;
  codigoAutorizacion?: string;
  titular?: string;
  numero?: string;
  /** @deprecated typo histórico (ver codigoAutorizacion), se conserva por compatibilidad */
  codigo?: { codigoAutorizacion?: string };
}

export interface ChequeDto {
  numeroCheque: string | number;
  banco: string;
}

export interface FormaPagoDto {
  idFormaPago: number;
  idMoneda: string;
  monto: number | string;
  tipoDescripcion?: string;
  cambio?: number;
  tarjeta?: TarjetaCreditoDto;
  cheque?: ChequeDto;
}

export interface CuotaItemDto {
  idMoneda: string;
  vencimientoCuota?: string;
}

/**
 * El código original recorre `credito.detalleCuota` usando `.length` pero lee cada
 * cuota desde `credito.detalleCuota.cuotas[i]`, por lo que ambas formas se soportan.
 */
export interface DetalleCuotaContainerDto {
  length?: number;
  cuotas?: CuotaItemDto[];
}

export interface CreditoDto {
  idCredito: number;
  plazo?: string | number;
  cuotas?: string | number;
  detalleCuota?: DetalleCuotaContainerDto;
}

export interface CondicionOperacionDto {
  idCondicion: number;
  formasPagos?: FormaPagoDto[];
  credito?: CreditoDto;
}

export interface DatosEspecificosFacturaDto {
  // Factura Electrónica (D013 = 1)
  idPresencia?: number;
  fechaEnvio?: string;
  idTipoOperacion?: number;
  comprasPublicas?: ComprasPublicasDto;
  condicion?: CondicionOperacionDto;
  // Auto Factura (D013 = 4)
  autoFactura?: AutoFacturaDto;
  // Nota de Crédito / Débito (D013 = 5, 6)
  notaDebitoCredito?: NotaDebitoCreditoDto;
  // Remisión (D013 = 7)
  remision?: RemisionDto;
}

// ---------------------------------------------------------------------------
// E8. Ítems de la operación
// ---------------------------------------------------------------------------

export interface DncpDto {
  codigoNivelGeneral: string | number;
  codigoNivelEspecifico: string | number;
  codigoGtinProducto: string;
  codigoNivelPaquete: string;
}

export interface DetalleFacturaItemDto {
  codigo: string;
  partidaArancelaria?: string;
  ncm?: string;
  dncp?: DncpDto;
  descripcion: string;
  idUnidadMedida: number;
  cantidad: string | number;
  precioUnitario: number;
  idMoneda?: string;
  /** @deprecated typo histórico, ver idMoneda — detalleDocumento.ts lo usa en el cálculo de anticipos */
  moneda?: string;
  idPais?: string;
  observacion?: string;
  idTolerancia?: number;
  toleranciaCantidad?: number;
  toleranciaPorcentaje?: number;
  cdcAnticipo?: string;
  descuento?: number;
  descuentoGlobal?: number;
  anticipo?: number;
  condicionTipoCambio?: number;
  cambio?: number;
  idIva?: number;
  ivaBase?: number;
  tasaIva?: number;
}

export interface ValorRestaItemDto {
  dDescItem?: number;
  dDescGloItem?: number;
  dPorcDesIt?: number;
  dAntPreUniIt?: number;
  dAntGloPreUniIt?: number;
  dTotOpeItem: number;
  /** EA009: sólo con moneda ≠ PYG y tipo de cambio por ítem (condicionTipoCambio = 2) */
  dTotOpeGs?: number;
}

export interface ValorItemDto {
  dPUniProSer: number;
  dTotBruOpeItem?: number;
  dTiCamIt?: number;
  gValorRestaItem: ValorRestaItemDto;
}

export interface CamIvaItemDto {
  iAfecIVA: number;
  dDesAfecIVA?: string;
  dPropIVA?: number;
  dTasaIVA: number;
  dBasGravIVA?: number;
  dLiqIVAItem?: number;
  dBasExe?: number;
}

/** Forma en la que queda representado cada ítem (gCamItem) dentro del XML del Documento Electrónico */
export interface DetalleDocumentoXmlItemDto {
  dCodInt: string;
  dParAranc?: string;
  dNCM?: string;
  dDncpG?: string;
  dDncpE?: string | number;
  dGtin?: string;
  dGtinPq?: string;
  dDesProSer: string;
  cUniMed: number;
  dDesUniMed: string;
  dCantProSer: number;
  cPaisOrig?: string;
  dDesPaisOrig?: string;
  dInfItem?: string;
  cRelMerc?: number;
  dDesRelMerc?: string;
  dCanQuiMer?: number;
  dPorQuiMer?: number;
  dCDCAnticipo?: string;
  gValorItem?: ValorItemDto;
  gCamIVA?: CamIvaItemDto;
}

// ---------------------------------------------------------------------------
// F. Subtotales y totales de la operación
// ---------------------------------------------------------------------------

export interface TotalesDocumentoDto {
  dSubExe: number;
  dSubExo: number;
  dSub5?: number;
  dSub10?: number;
  dTotOpe: number;
  dTotDesc: number;
  dTotDescGlotem: number;
  dTotAntItem: number;
  dTotAnt: number;
  dPorcDescTotal: number | string;
  dDescTotal: number;
  dAnticipo: number;
  dRedon: number;
  dComi?: number;
  dTotGralOpe: number;
  dIVA5?: number;
  dIVA10?: number;
  dLiqTotIVA5?: number;
  dLiqTotIVA10?: number;
  dIVAComi?: number;
  dTotIVA?: number;
  dBaseGrav5?: number;
  dBaseGrav10?: number;
  dTBasGraIVA?: number;
  dTotalGs?: number;
}

// ---------------------------------------------------------------------------
// H. Documentos asociados
// ---------------------------------------------------------------------------

export interface DocumentosAsociadosDto {
  idTipoDocumentoAsociado: number;
  CDC?: string;
  timbrado?: string | number;
  establecimiento?: string | number;
  puntoExpedicion?: string | number;
  numeroDocumento?: string | number;
  idTipoDocumentoImpreso?: number;
  fecha?: string;
  numeroRetencion?: string;
  resolucionCreditoFiscal?: string;
  idConstanciaTipo?: number;
  constanciaNumero?: string;
  constanciaControl?: string;
}

export interface DocumentoAsociadoResultDto {
  iTipDocAso: number;
  dDesTipDocAso: string;
  dCdCDERef?: string;
  dNTimDI?: string | number;
  dEstDocAso?: string;
  dPExpDocAso?: string;
  dNumDocAso?: string;
  iTipoDocAso?: number;
  dDTipoDocAso?: string;
  dFecEmiDI?: string;
  dNumComRet?: string;
  dNumResCF?: string;
  iTipCons?: number;
  dDesTipCons?: string;
  dNumCons?: string;
  dNumControl?: string;
}

// ---------------------------------------------------------------------------
// E10. Transporte de mercaderías
// ---------------------------------------------------------------------------

export interface SalidaDto {
  direccion: string;
  numeroCasa?: string | number;
  complementoDireccionUno?: string;
  complementoDireccionDos?: string;
  idDepartamento: number;
  idDistricto: number;
  idCiudad: number;
  telefonoContacto?: string;
}

export interface SalidaResultDto {
  dDirLocSal: string;
  dNumCasSal: string | number;
  dComp1Sal?: string;
  dComp2Sal?: string;
  cDepSal: number;
  dDesDepSal: string;
  cDisSal: number;
  dDesDisSal: string;
  cCiuSal: number;
  dDesCiuSal: string;
  dTelSal?: string;
}

export interface EntregaDto {
  direccion: string;
  /** @deprecated el código original valida este campo pero usa numeroCasa, se conserva por compatibilidad */
  numero?: string | number;
  numeroCasa?: string | number;
  complementoDireccionUno?: string;
  complementoDireccionDos?: string;
  idDepartamento?: number;
  idDistricto?: number;
  idCiudad?: number;
  telefonoContacto?: string;
}

export interface EntregaResultDto {
  dDirLocEnt: string;
  dNumCasEnt: string | number;
  dComp1Ent?: string;
  dComp2Ent?: string;
  cDepEnt?: number;
  dDesDepEnt?: string;
  cDisEnt?: number;
  dDesDisEnt?: string;
  cCiuEnt?: number;
  dDesCiuEnt?: string;
  dTelEnt?: string;
}

export interface VehiculoDto {
  tipoVehiculo: string | number;
  marca: string;
  idTipoDocumento?: number;
  numeroDocumento?: string;
  observacion?: string;
  numeroMatricula?: string;
  numeroVuelo?: string;
}

export interface VehiculoResultDto {
  dTiVehTras: string | number;
  dMarVeh: string;
  dTipIdenVeh?: number;
  dNroIDVeh?: string;
  dAdicVeh?: string;
  dNroMatVeh?: string;
  dNroVuelo?: string;
}

export interface ChoferDto {
  numeroDocumento?: string;
  nombre: string;
  direccion?: string;
}

export interface AgenteDto {
  nombre: string;
  ruc: string;
  direccion: string;
}

export interface TransportistaDto {
  esContribuyente: boolean;
  nombre: string;
  ruc?: string;
  idTipoDocumento?: number;
  numeroDocumento?: string;
  idPais?: string;
  chofer: ChoferDto;
  agente?: AgenteDto;
}

export interface TransportistaResultDto {
  iNatTrans: number;
  dNomTrans: string;
  dRucTrans?: string;
  dDVTrans?: string;
  iTipIDTrans?: number;
  dDTipIDTrans?: string;
  dNumIDTrans?: string;
  cNacTrans?: string;
  dDesNacTrans?: string;
  dNumIDChof?: string;
  dNomChof: string;
  dDomFisc?: string;
  dDirChof?: string;
  dNombAg?: string;
  dRucAg?: string;
  dDVAg?: string;
  dDirAge?: string;
}

export interface TransporteDto {
  idTipoTransporte: number;
  idModalidad: number;
  tipoResponsable: number;
  condicionNegociacion?: string | number;
  numeroManifiesto?: string;
  numeroDespachoImportacion?: string;
  inicioEstimadoTranslado?: string;
  finEstimadoTranslado?: string;
  idPaisDestino?: string;
  salida?: SalidaDto;
  vehiculo?: VehiculoDto;
  transportista?: TransportistaDto;
  /**
   * @deprecated el código original compara `datosTransporte.length` (en vez de
   * `numeroDespachoImportacion.length`) al validar dNuDespImp; se conserva por compatibilidad,
   * siempre es `undefined` por lo que esa validación nunca se cumple.
   */
  length?: number;
}

// ---------------------------------------------------------------------------
// Entrada principal
// ---------------------------------------------------------------------------

export interface GenerateDocumentoElectronicoDto {
  emisor: EmisorDto;
  cliente: ClienteDto;
  timbrado: TimbradoDto;
  idTipoEmision: number;
  datosOperacion: DatosOperacionDto;
  fechaEmision: string;
  /** datos específicos según el tipo de documento (factura, autofactura, nota, remisión) */
  datosFactura: DatosEspecificosFacturaDto;
  detalleFactura: DetalleFacturaItemDto[];
  documentosAsociados?: DocumentosAsociadosDto;
  transporte?: TransporteDto;
}
