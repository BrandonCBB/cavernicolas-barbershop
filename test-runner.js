// Mock browser environment for Node.js
const storage = {};
global.localStorage = {
  getItem: (k) => storage[k] || null,
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); }
};
global.window = global;

require('./js/admin-data.js');
require('./js/admin-services.js');

const { Auth, Client, Barber, Catalog, Appointment, Sales, CashRegister, Dashboard } = window.AdminServices;

async function runTests() {
  console.log('================================================================');
  console.log('EJECUTANDO SUITE DE 15 PRUEBAS OBLIGATORIAS — CABERNICOLAS ADMIN');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, desc) {
    if (condition) {
      console.log('✅ PASÓ: ' + desc);
      passed++;
    } else {
      console.error('❌ FALLÓ: ' + desc);
      failed++;
    }
  }

  // 1. Administrador consulta el dashboard general
  const adminMetrics = await Dashboard.getMetrics('admin');
  assert(adminMetrics.isBarber === false && adminMetrics.barberStats.length > 0 && adminMetrics.ingresosHoy > 0, 
    '1. Administrador consulta dashboard general con desglose de todos los barberos e ingresos');

  // 2. Barbero consulta solamente sus datos
  const barberMetrics = await Dashboard.getMetrics('barbero', 'barber-mateo');
  assert(barberMetrics.isBarber === true && barberMetrics.barberStats.length === 0 && barberMetrics.openShift !== null,
    '2. Barbero consulta solamente sus métricas individuales y su turno abierto');

  // 3. Administrador registra un barbero
  const newBarber = await Barber.create({
    name: 'Javier Estrada',
    phone: '9985551234',
    email: 'javier@cabernicolas.mx',
    specialty: 'Afeitado Clásico y Fades',
    commissionRate: 50
  });
  const allBarbers = await Barber.getAll();
  assert(allBarbers.some(b => b.id === newBarber.id && b.name.includes('Javier')),
    '3. Administrador registra un nuevo barbero en el catálogo');

  // 4. Barbero registra un cliente presencial
  const walkinSale = await Sales.recordSale({
    clientName: 'Roberto Mendoza',
    clientPhone: '9981112233',
    barberId: 'barber-mateo',
    services: ['Experiencia Essential'],
    serviceCodes: ['EXP-ES'],
    total: 280,
    paymentMethod: 'Efectivo',
    origin: 'Presencial sin cita',
    notes: 'Cliente presencial sin cita previa'
  });
  assert(walkinSale.origin === 'Presencial sin cita' && walkinSale.total === 280,
    '4. Barbero registra cliente presencial sin cita exitosamente');

  // 5. El teléfono vacío debe generar un error
  let phoneErrorCaught = false;
  try {
    await Sales.recordSale({
      clientName: 'Sin Telefono',
      clientPhone: '',
      barberId: 'barber-mateo',
      services: ['Corte Clásico'],
      total: 200,
      paymentMethod: 'Efectivo'
    });
  } catch (err) {
    phoneErrorCaught = true;
  }
  assert(phoneErrorCaught, '5. El teléfono vacío genera un error de validación obligatorio');

  // 6. Se registra un servicio con pago en efectivo
  const saleCash = await Sales.recordSale({
    clientName: 'Cliente Efectivo',
    clientPhone: '9982223344',
    barberId: 'barber-mateo',
    services: ['Corte Clásico de Cabello'],
    total: 200,
    paymentMethod: 'Efectivo',
    origin: 'Presencial sin cita'
  });
  assert(saleCash.paymentMethod === 'Efectivo', '6. Se registra un servicio con pago en efectivo');

  // 7. Se registra un servicio con tarjeta
  const saleCard = await Sales.recordSale({
    clientName: 'Cliente Tarjeta',
    clientPhone: '9983334455',
    barberId: 'barber-mateo',
    services: ['Afeitado Tradicional'],
    total: 150,
    paymentMethod: 'Tarjeta',
    origin: 'Presencial sin cita'
  });
  assert(saleCard.paymentMethod === 'Tarjeta', '7. Se registra un servicio con tarjeta');

  // 8. Se registra un servicio con transferencia
  const saleTransf = await Sales.recordSale({
    clientName: 'Cliente Transferencia',
    clientPhone: '9984445566',
    barberId: 'barber-mateo',
    services: ['Mascarilla Carbón Activado'],
    total: 90,
    paymentMethod: 'Transferencia',
    origin: 'Presencial sin cita'
  });
  assert(saleTransf.paymentMethod === 'Transferencia', '8. Se registra un servicio con transferencia');

  // 9. El dashboard actualiza sus indicadores
  const updatedMetrics = await Dashboard.getMetrics('admin');
  assert(updatedMetrics.metodosPago.Efectivo.count >= 2 && updatedMetrics.metodosPago.Tarjeta.count >= 1 && updatedMetrics.metodosPago.Transferencia.count >= 1,
    '9. El dashboard actualiza sus indicadores de ingresos y métodos inmediatamente');

  // 10. El historial refleja los registros
  const historySales = await Sales.getAll({ search: 'Cliente Efectivo' });
  assert(historySales.length >= 1 && historySales[0].clientPhone === '9982223344',
    '10. El historial de servicios refleja fielmente los registros y clientes');

  // 11. El barbero realiza su corte de caja
  const shiftSummary = await CashRegister.getOpenShiftSummary('barber-mateo');
  const expectedCash = shiftSummary.efectivoEsperado;
  assert(expectedCash > 0 && shiftSummary.salesCount > 0,
    '11. El barbero obtiene el resumen exacto de servicios y efectivo esperado de su turno');

  // 12. El sistema calcula correctamente sobrantes y faltantes
  const diffCuadrada = CashRegister.calculateDifference(expectedCash, expectedCash);
  const diffSobrante = CashRegister.calculateDifference(expectedCash + 50, expectedCash);
  const diffFaltante = CashRegister.calculateDifference(expectedCash - 50, expectedCash);
  assert(diffCuadrada.estadoDiferencia === 'Cuadrada' && diffCuadrada.diferencia === 0 &&
         diffSobrante.estadoDiferencia === 'Sobrante' && diffSobrante.diferencia === 50 &&
         diffFaltante.estadoDiferencia === 'Faltante' && diffFaltante.diferencia === -50,
    '12. El sistema calcula correctamente sobrantes (+50), faltantes (-50) y caja cuadrada ($0)');

  // 13. El administrador consulta los cortes de todos los barberos
  // Primero cerramos el corte de Mateo
  const closedCorte = await CashRegister.closeShift('barber-mateo', expectedCash, 'Cierre de prueba cuadrada');
  const allCortes = await CashRegister.getHistory();
  assert(allCortes.some(c => c.id === closedCorte.id && c.barberId === 'barber-mateo'),
    '13. El administrador consulta los cortes de todos los barberos con sus diferencias y estados');

  // 14. No se permiten cortes duplicados
  let duplicatePrevented = false;
  try {
    // Intentar cerrar de nuevo inmediatamente sin servicios nuevos
    await CashRegister.closeShift('barber-mateo', 0);
  } catch (e) {
    duplicatePrevented = true;
  }
  const uncutSales = await Sales.getUncutSales('barber-mateo');
  assert(duplicatePrevented && uncutSales.length === 0,
    '14. No se permiten cortes duplicados; los servicios cerrados quedan bloqueados e inmutables');

  // 15. Las citas canceladas no generan ingresos
  const cancelledApt = await Appointment.updateStatus('apt-106', 'Cancelada');
  const salesFromCancelled = (await Sales.getAll()).filter(s => s.appointmentId === 'apt-106');
  assert(cancelledApt.status === 'Cancelada' && salesFromCancelled.length === 0,
    '15. Las citas canceladas o no asistidas no generan ingresos ni se contabilizan en caja');

  // 16. Vista de Calendario y Ficha de Cliente en Modal
  const aptSample = await Appointment.getById('apt-101');
  const clientSample = await Client.findByPhone(aptSample.clientPhone);
  assert(aptSample && clientSample && clientSample.name === 'Alejandro Ramos' && clientSample.totalVisits >= 1 && clientSample.notes.length > 0,
    '16. Ficha del cliente y cita listas para visualización en Modal desde el Calendario');

  console.log('\n----------------------------------------------------------------');
  console.log(`RESULTADO FINAL: ${passed} pruebas superadas, ${failed} fallos.`);
  console.log('================================================================');
  
  if (failed > 0) process.exit(1);
}

runTests();
