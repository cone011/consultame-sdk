import { CODIGO_AFECTACIONES } from "../utils/dictionary.utils";
import {
  CamIvaItemDto,
  DetalleFacturaItemDto,
  ValorItemDto,
  ValorRestaItemDto,
} from "./documento.dto";

/**
 * Cálculos por ítem del detalle del Documento Electrónico (precio, tipo de cambio,
 * descuentos, anticipos e IVA) según el Manual Técnico de SIFEN, sección E8.
 *
 * Se usa de forma estática desde `Factura` (documento.ts) al armar cada línea del
 * detalle, por lo que los métodos se declaran como arrow functions estáticas: mantienen
 * la sintaxis `DetalleDocumento.metodo(...)` de siempre, pero fijan el `this` léxico.
 */
export class DetalleDocumento {
  /**
   * E8.1. Campos que describen el precio, tipo de cambio y valor total de la operación
   * por ítem (E720-E729).
   *
   * @param datos ítem del detalle de la factura
   * @param totalDocumento suma de cantidad * precioUnitario de todo el detalle (para prorratear el descuento global)
   * @param idTipoImpuesto tipo de impuesto de la operación (D013)
   * @param idTipoDocumento tipo de documento electrónico
   * @returns gValorItem: precio unitario, total bruto, tipo de cambio del ítem y el desglose de descuentos/anticipos
   */
  static generateDatosDetalleOperacionPrecioTipoCambioTotal = (
    datos: DetalleFacturaItemDto,
    totalDocumento: number,
    idTipoImpuesto: number,
    idTipoDocumento: number,
  ): ValorItemDto => {
    const result = {} as ValorItemDto;

    result.dPUniProSer = datos.precioUnitario;

    const totalBrutoItem =
      parseFloat(String(datos.precioUnitario)) * parseFloat(String(datos.cantidad));

    if (datos.idMoneda === "PYG") {
      result.dTotBruOpeItem = parseFloat(totalBrutoItem.toFixed(0));
    } else {
      result.dTotBruOpeItem = parseFloat(totalBrutoItem.toFixed(2));
    }

    if (datos.condicionTipoCambio && datos.condicionTipoCambio == 2) {
      result.dTiCamIt = datos.cambio;
    }

    result.gValorRestaItem =
      this.generateDatosItemsOperacionDescuentoAnticipoValorTotal(
        datos,
        totalDocumento,
        idTipoImpuesto,
        idTipoDocumento,
      );

    if (
      datos.idMoneda &&
      datos.idMoneda !== "PYG" &&
      datos.condicionTipoCambio == 2
    ) {
      // Tipo de cambio por ítem: valor del ítem en guaraníes (EA009)
      if (!(Number(datos.cambio) > 0)) {
        throw new Error(
          `Ítem ${datos.codigo}: con condicionTipoCambio = 2 se requiere un cambio mayor a 0`,
        );
      }
      result.gValorRestaItem.dTotOpeGs = parseFloat(
        (result.gValorRestaItem.dTotOpeItem * Number(datos.cambio)).toFixed(0),
      );
    }

    return result;
  };

  /**
   * E8.1.1 Campos que describen los descuentos, anticipos y valor total por ítem (EA001-EA050).
   *
   * @param datos ítem del detalle de la factura
   * @param totalDocumento suma de cantidad * precioUnitario de todo el detalle (para prorratear el descuento global)
   * @param idTipoImpuesto tipo de impuesto de la operación (D013)
   * @param idTipoDocumento tipo de documento electrónico
   * @returns gValorRestaItem: descuentos, anticipos y total operado del ítem
   */
  static generateDatosItemsOperacionDescuentoAnticipoValorTotal = (
    datos: DetalleFacturaItemDto,
    totalDocumento: number,
    idTipoImpuesto: number,
    idTipoDocumento: number,
  ): ValorRestaItemDto => {
    // El XML sale en el orden de las claves y SIFEN valida ese orden
    // (dDescItem, dPorcDesIt, dDescGloItem, dAntPreUniIt, dAntGloPreUniIt,
    // dTotOpeItem): dPorcDesIt debe crearse antes que dDescGloItem.
    const result = {
      dDescItem: 0,
    } as ValorRestaItemDto;

    if (datos.descuento && datos.descuento > 0) {
      //Validar que si el descuento es mayor al precio
      const descuentoFormated = parseFloat(String(datos.descuento)).toFixed(2);

      if (datos.idMoneda === "PYG") {
        result.dDescItem = Number(parseFloat(descuentoFormated).toFixed(0));
      } else {
        result.dDescItem = Number(descuentoFormated);
      }

      //FacturaSend calcula solo el % Descuento, no hace falta informar
      result.dPorcDesIt = Math.round(
        (parseFloat(String(datos.descuento)) * 100) /
          parseFloat(String(datos.precioUnitario)),
      );
    }

    result.dDescGloItem = 0;
    result.dAntPreUniIt = 0;
    result.dAntGloPreUniIt = 0;

    if (datos.descuentoGlobal && datos.descuentoGlobal > 0) {
      const cantidad = parseFloat(String(datos.cantidad));
      const subtotal = cantidad * datos.precioUnitario;
      const pesoPorc = (100 * subtotal) / totalDocumento;
      const descuentoGlobalAplicado = (datos.descuentoGlobal * pesoPorc) / 100;
      const descuentoGlobalUnitario = descuentoGlobalAplicado / cantidad;

      result.dDescGloItem = Number(
        parseFloat(descuentoGlobalUnitario + "").toFixed(8),
      ); //Deja en el maximo permitido para que el calculo al final salga exacto
    }

    if (datos.anticipo && datos.anticipo > 0) {
      const anticipoFormat = parseFloat(String(datos.anticipo)).toFixed(2);

      if (datos.moneda === "PYG") {
        result.dAntPreUniIt = Number(parseFloat(anticipoFormat).toFixed(0));
      } else {
        result.dAntPreUniIt = Number(anticipoFormat);
      }
    }

    // if (datos.anticipoGlobal && datos.anticipoGlobal > 0) {
    //   const subtotal = datos.cantidad * datos.precioUnitario;
    //   const pesoPorc = (100 * subtotal) / totalDocumento;
    //   const anticipoGlobalAplicado = (datos.anticipoGlobal * pesoPorc) / 100;
    //   const anticipoGlobalUnitario = anticipoGlobalAplicado / datos.cantidad;

    //   const formatedAnticipoGlobalUnitario = Number(
    //     parseFloat(anticipoGlobalUnitario).toFixed(8),
    //   ); //Analizar si no es mejor dejar config.decimals

    //   if (datos.idMoneda === 'PYG') {
    //     result['dAntGloPreUniIt'] = Number(
    //       parseFloat(formatedAnticipoGlobalUnitario).toFixed(0),
    //     );
    //   } else {
    //     result['dAntGloPreUniIt'] = formatedAnticipoGlobalUnitario;
    //   }
    // }

    if (
      idTipoImpuesto == 1 ||
      idTipoImpuesto == 3 ||
      idTipoImpuesto == 4 ||
      idTipoImpuesto == 5
    ) {
      const resultWithDiscount =
        Number(datos.precioUnitario) -
        Number(result.dDescItem || 0) -
        Number(result.dDescGloItem || 0) -
        Number(result.dAntPreUniIt || 0) -
        Number(result.dAntGloPreUniIt || 0);

      result.dTotOpeItem =
        Number(resultWithDiscount) * parseFloat(String(datos.cantidad));

      if (result.dDescGloItem == 0) {
        // Cuando no hay descuento Global por item, entonces utiliza los redondeos establecidos en config, para el dTotOpeItem
        const formatedDescuentoGlobalItem = parseFloat(
          result.dTotOpeItem.toFixed(2),
        );

        if (datos.idMoneda === "PYG") {
          result.dTotOpeItem = parseFloat(
            formatedDescuentoGlobalItem.toFixed(0),
          );
        } else {
          result.dTotOpeItem = formatedDescuentoGlobalItem;
        }
      } else {
        // Cuando hay descuento Global por item, entonces utiliza el maximo permitido para que el calculo al final salga exacto.
        result.dTotOpeItem = parseFloat(result.dTotOpeItem.toFixed(8));
      }
    }

    if (idTipoDocumento == 4) {
      //Si es Autofactura
      result.dTotOpeItem =
        parseFloat(String(datos.precioUnitario)) * parseFloat(String(datos.cantidad));

      result.dTotOpeItem = parseFloat(result.dTotOpeItem.toFixed(2));

      if (datos.idMoneda === "PYG") {
        result.dTotOpeItem = parseFloat(result.dTotOpeItem.toFixed(0));
      }
    }

    return result;
  };

  /**
   * E8.2. Campos que describen el IVA de la operación por ítem (E730-E739).
   *
   * @param datos ítem del detalle de la factura (idIva, ivaBase, tasaIva y precioUnitario)
   * @param totalItem valor total operado del ítem (dTotOpeItem), usado para la base exenta cuando idIva = 4
   * @returns gCamIVA: afectación de IVA, base gravada, liquidación y base exenta del ítem
   */
  static generateDatosItemsOperacionIVA = (
    datos: DetalleFacturaItemDto,
    totalItem: number,
  ): CamIvaItemDto => {
    const iva = CODIGO_AFECTACIONES.find(
      (item) => item.codigo === datos.idIva,
    )!.descripcion;

    const result = {
      iAfecIVA: datos.idIva,
      dDesAfecIVA: iva,
      dPropIVA: datos.ivaBase,
      dTasaIVA: datos.tasaIva,
    } as CamIvaItemDto;

    result.dBasGravIVA = 0; //Valor por defecto
    if (datos.idIva == 1 || datos.idIva == 4) {
      result.dBasGravIVA =
        (100 * totalItem * datos.ivaBase!) /
        (10000 + datos.tasaIva! * datos.ivaBase!);

      if (result.dBasGravIVA) {
        result.dBasGravIVA = parseFloat(result.dBasGravIVA.toFixed(8)); //Calculo intermedio, usa max decimales de la SET.
      }
    }

    result.dLiqIVAItem = 0;
    if (datos.idIva == 1 || datos.idIva == 4) {
      const baseGravadaIva = (result.dBasGravIVA * datos.tasaIva!) / 100;

      result.dLiqIVAItem = parseFloat(baseGravadaIva.toFixed(8));
    }

    result.dBasExe = 0; //Valor por defecto E737
    if (datos.idIva == 4) {
      //E731 == 4

      // Aplicando NT13
      //-------------------------------------------------------------
      /**
          Si E731 = 4 este campo es igual al resultado del cálculo:
          [100 * EA008 * (100 – E733)] / [10000 + (E734 * E733)]
          Si E731 = 1 , 2 o 3 este campo es igual 0
        */

      result.dBasExe =
        (100 * totalItem * (100 - datos.ivaBase!)) /
        (10000 + datos.tasaIva! * datos.ivaBase!);

      //Redondeo inicial a 2 decimales
      if (result.dBasExe) {
        result.dBasExe = parseFloat(result.dBasExe.toFixed(8)); //Calculo intermedio, usa max decimales de la SET.
      }
    }

    return result;
  };
}
