// Una sola página para caja, menú, promociones, costos y ventas.
// PRUEBA=true: usa una copia aparte en Firebase (/prueba) y no escribe en Google Sheets.
const PRUEBA = false;
const PX = PRUEBA ? 'prueba_' : '';
// Dirección del Apps Script que lee el historial de ventas. Vacía = todavía no está conectado.
const VENTAS_URL = '';
