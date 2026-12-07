/**
 * CABERNICOLAS BARBERSHOP — ADMIN SERVICE LAYER
 * Capa de abstracción de servicios con soporte asíncrono (Promises).
 * Encapsula la lógica de negocio y prepara la migración futura a Node.js / Express / MySQL.
 */

(function (window) {
  'use strict';

  const repo = window.AdminDataRepo;
  const auth = window.AdminAuth;

  // Utilidad de retardo simulado para emular llamadas a API (0ms en pruebas para máxima agilidad)
  const delay = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));

  // --- 1. SERVICIO DE AUTENTICACIÓN & ROLES ---
  const AuthService = {
    async getCurrentUser() {
      await delay();
      return auth.getCurrentUser();
    },

    async switchUser(userId) {
      await delay();
      const user = auth.getAvailableUsers().find(u => u.id === userId);
      if (!user) throw new Error('Usuario no encontrado');
      auth.setCurrentUser(user);
      return user;
    },

    async getAvailableUsers() {
      await delay();
      return auth.getAvailableUsers();
    }
  };

  // --- 2. SERVICIO DE CLIENTES ---
  const ClientService = {
    async getAll() {
      await delay();
      return [...repo.data.clients];
    },

    async findByPhone(rawPhone) {
      await delay();
      const clean = String(rawPhone || '').replace(/\D/g, '').slice(-10);
      if (!clean) return null;
      return repo.data.clients.find(c => c.phone.replace(/\D/g, '').slice(-10) === clean) || null;
    },

    async getOrRegister({ name, phone, email = '', notes = '' }) {
      await delay();
      if (!name || !name.trim()) throw new Error('El nombre del cliente es obligatorio');
      const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
      if (!cleanPhone || cleanPhone.length < 10) {
        throw new Error('El número telefónico es obligatorio y debe tener 10 dígitos');
      }

      let client = repo.data.clients.find(c => c.phone.replace(/\D/g, '').slice(-10) === cleanPhone);
      if (client) {
        // Actualizar datos si es necesario
        client.totalVisits = (client.totalVisits || 1) + 1;
        if (notes && notes.trim()) {
          client.notes = (client.notes ? client.notes + ' | ' : '') + notes.trim();
        }
      } else {
        client = {
          id: 'cli-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4),
          name: name.trim(),
          phone: cleanPhone,
          email: email.trim(),
          totalVisits: 1,
          notes: notes.trim(),
          registeredAt: new Date().toISOString().split('T')[0]
        };
        repo.data.clients.push(client);
      }
      repo.save();
      return client;
    }
  };

  // --- 3. SERVICIO DE BARBEROS ---
  const BarberService = {
    async getAll() {
      await delay();
      return [...repo.data.barbers];
    },

    async getActive() {
      await delay();
      return repo.data.barbers.filter(b => b.active);
    },

    async getById(id) {
      await delay();
      return repo.data.barbers.find(b => b.id === id) || null;
    },

    async create({ name, phone, email, specialty, commissionRate = 50 }) {
      await delay();
      if (!name || !name.trim()) throw new Error('El nombre del barbero es obligatorio');
      const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
      if (!cleanPhone || cleanPhone.length < 10) {
        throw new Error('El teléfono del barbero debe tener 10 dígitos');
      }

      const initials = name.trim().split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
      const newBarber = {
        id: 'barber-' + Date.now().toString(36),
        name: name.trim(),
        phone: cleanPhone,
        email: (email || '').trim(),
        specialty: (specialty || 'Barbería Tradicional & Estilizado').trim(),
        commissionRate: Number(commissionRate) || 50,
        active: true,
        avatar: initials || 'CB',
        joinedAt: new Date().toISOString().split('T')[0]
      };

      repo.data.barbers.push(newBarber);
      repo.save();
      return newBarber;
    },

    async update(id, updates) {
      await delay();
      const barber = repo.data.barbers.find(b => b.id === id);
      if (!barber) throw new Error('Barbero no encontrado');

      if (updates.name) barber.name = updates.name.trim();
      if (updates.phone) barber.phone = String(updates.phone).replace(/\D/g, '').slice(-10);
      if (updates.email !== undefined) barber.email = updates.email.trim();
      if (updates.specialty !== undefined) barber.specialty = updates.specialty.trim();
      if (updates.commissionRate !== undefined) barber.commissionRate = Number(updates.commissionRate);

      repo.save();
      return barber;
    },

    async toggleStatus(id) {
      await delay();
      const barber = repo.data.barbers.find(b => b.id === id);
      if (!barber) throw new Error('Barbero no encontrado');
      barber.active = !barber.active;
      repo.save();
      return barber;
    }
  };

  // --- 4. SERVICIO DE CATÁLOGO (SERVICIOS Y PRECIOS) ---
  const CatalogService = {
    async getAll() {
      await delay();
      return [...repo.data.services];
    },

    async getActive() {
      await delay();
      return repo.data.services.filter(s => s.active);
    },

    async getById(id) {
      await delay();
      return repo.data.services.find(s => s.id === id) || null;
    },

    async create({ name, category = 'Especialidad', price, durationMin = 30, description = '' }) {
      await delay();
      if (!name || !name.trim()) throw new Error('El nombre del servicio es obligatorio');
      const numPrice = Number(price);
      if (isNaN(numPrice) || numPrice < 0) throw new Error('El precio debe ser un número válido mayor o igual a 0');

      const code = 'SRV-' + Math.random().toString(36).substring(2, 5).toUpperCase();
      const newService = {
        id: 'srv-' + Date.now().toString(36),
        code,
        name: name.trim(),
        category: category || 'Especialidad',
        price: numPrice,
        durationMin: Number(durationMin) || 30,
        description: description.trim(),
        active: true
      };

      repo.data.services.push(newService);
      repo.save();
      return newService;
    },

    async update(id, updates) {
      await delay();
      const service = repo.data.services.find(s => s.id === id);
      if (!service) throw new Error('Servicio no encontrado');

      if (updates.name) service.name = updates.name.trim();
      if (updates.category) service.category = updates.category;
      if (updates.price !== undefined) {
        const p = Number(updates.price);
        if (isNaN(p) || p < 0) throw new Error('El precio debe ser un número válido');
        service.price = p;
      }
      if (updates.durationMin !== undefined) service.durationMin = Number(updates.durationMin);
      if (updates.description !== undefined) service.description = updates.description.trim();

      repo.save();
      return service;
    },

    async toggleStatus(id) {
      await delay();
      const service = repo.data.services.find(s => s.id === id);
      if (!service) throw new Error('Servicio no encontrado');
      service.active = !service.active;
      repo.save();
      return service;
    }
  };

  // --- 5. SERVICIO DE GESTIÓN DE CITAS ---
  const AppointmentService = {
    async getAll(filters = {}) {
      await delay();
      repo.syncPublicAppointments();
      let list = [...repo.data.appointments];

      if (filters.barberId) {
        list = list.filter(a => a.barberId === filters.barberId);
      }
      if (filters.date) {
        list = list.filter(a => a.date === filters.date);
      }
      if (filters.status && filters.status !== 'all') {
        list = list.filter(a => a.status === filters.status);
      }
      if (filters.search) {
        const q = filters.search.toLowerCase().trim();
        list = list.filter(a => 
          (a.clientName && a.clientName.toLowerCase().includes(q)) ||
          (a.clientPhone && a.clientPhone.includes(q)) ||
          (a.folio && a.folio.toLowerCase().includes(q))
        );
      }

      // Ordenar: primero citas de hoy, luego por hora descendente
      list.sort((a, b) => {
        const dateComp = (b.date || '').localeCompare(a.date || '');
        if (dateComp !== 0) return dateComp;
        return (a.time || '').localeCompare(b.time || '');
      });

      return list;
    },

    async getById(id) {
      await delay();
      return repo.data.appointments.find(a => a.id === id) || null;
    },

    // Detección de traslape de horario para el mismo barbero
    async checkOverlap(barberId, date, time, excludeAppointmentId = null) {
      await delay();
      return repo.data.appointments.some(a => {
        if (excludeAppointmentId && a.id === excludeAppointmentId) return false;
        if (a.barberId !== barberId) return false;
        if (a.date !== date) return false;
        if (a.time !== time) return false;
        // Solo traslapan citas activas (no canceladas ni marcadas como no asistió)
        return a.status !== 'Cancelada' && a.status !== 'No asistió';
      });
    },

    async updateStatus(id, newStatus, extraData = {}) {
      await delay();
      const apt = repo.data.appointments.find(a => a.id === id);
      if (!apt) throw new Error('Cita no encontrada');

      const validStatuses = ['Pendiente', 'Confirmada', 'En atención', 'Completada', 'Cancelada', 'No asistió'];
      if (!validStatuses.includes(newStatus)) {
        throw new Error(`Estado inválido: ${newStatus}`);
      }

      apt.status = newStatus;
      if (extraData.notes) apt.notes = extraData.notes;

      // Si se marca como completada y viene con método de pago, registrar la venta automáticamente
      if (newStatus === 'Completada' && extraData.paymentMethod) {
        // Verificar que no se haya cobrado antes
        const existingSale = repo.data.sales.find(s => s.appointmentId === apt.id);
        if (!existingSale) {
          await SalesService.recordSale({
            appointmentId: apt.id,
            clientId: apt.clientId,
            clientName: apt.clientName,
            clientPhone: apt.clientPhone,
            barberId: apt.barberId,
            barberName: apt.barberName,
            services: apt.services || ['Servicio en Cita'],
            serviceCodes: apt.serviceIds || [],
            total: apt.total,
            paymentMethod: extraData.paymentMethod,
            origin: 'Cita Web',
            notes: extraData.notes || 'Completado desde panel de citas'
          });
        }
      }

      repo.save();
      return apt;
    },

    async assignBarber(id, newBarberId) {
      await delay();
      const apt = repo.data.appointments.find(a => a.id === id);
      if (!apt) throw new Error('Cita no encontrada');
      const barber = repo.data.barbers.find(b => b.id === newBarberId);
      if (!barber) throw new Error('Barbero no encontrado');

      // Validar traslape
      const hasOverlap = await this.checkOverlap(newBarberId, apt.date, apt.time, apt.id);
      if (hasOverlap) {
        throw new Error(`El barbero ${barber.name} ya tiene una cita activa agendada el ${apt.date} a las ${apt.time}.`);
      }

      apt.barberId = barber.id;
      apt.barberName = barber.name;
      repo.save();
      return apt;
    }
  };

  // --- 6. SERVICIO DE VENTAS Y SERVICIOS REALIZADOS ---
  const SalesService = {
    async getAll(filters = {}) {
      await delay();
      let list = [...repo.data.sales];

      if (filters.barberId) {
        list = list.filter(s => s.barberId === filters.barberId);
      }
      if (filters.date) {
        list = list.filter(s => s.date === filters.date);
      }
      if (filters.paymentMethod && filters.paymentMethod !== 'all') {
        list = list.filter(s => s.paymentMethod === filters.paymentMethod);
      }
      if (filters.origin && filters.origin !== 'all') {
        list = list.filter(s => s.origin === filters.origin);
      }
      if (filters.search) {
        const q = filters.search.toLowerCase().trim();
        list = list.filter(s =>
          (s.clientName && s.clientName.toLowerCase().includes(q)) ||
          (s.clientPhone && s.clientPhone.includes(q)) ||
          (s.folio && s.folio.toLowerCase().includes(q)) ||
          (s.barberName && s.barberName.toLowerCase().includes(q))
        );
      }

      // Orden cronológico inverso
      list.sort((a, b) => {
        const dateComp = (b.date || '').localeCompare(a.date || '');
        if (dateComp !== 0) return dateComp;
        return (b.time || '').localeCompare(a.time || '');
      });

      return list;
    },

    async recordSale({
      appointmentId = null,
      clientName,
      clientPhone,
      barberId,
      barberName = null,
      services = [],
      serviceCodes = [],
      total,
      paymentMethod = 'Efectivo',
      origin = 'Presencial sin cita',
      notes = ''
    }) {
      await delay();

      // Validaciones obligatorias
      if (!clientName || !clientName.trim()) {
        throw new Error('El nombre del cliente es obligatorio');
      }

      const cleanPhone = String(clientPhone || '').replace(/\D/g, '').slice(-10);
      if (!cleanPhone || cleanPhone.length < 10) {
        throw new Error('El teléfono es obligatorio y debe tener 10 dígitos numéricos');
      }

      if (!barberId) {
        throw new Error('Debe asignarse un barbero responsable');
      }

      const barber = repo.data.barbers.find(b => b.id === barberId);
      if (!barber) {
        throw new Error('El barbero seleccionado no existe en el catálogo');
      }

      const numTotal = Number(total);
      if (isNaN(numTotal) || numTotal <= 0) {
        throw new Error('El monto cobrado debe ser mayor a $0 MXN');
      }

      const validMethods = ['Efectivo', 'Tarjeta', 'Transferencia'];
      if (!validMethods.includes(paymentMethod)) {
        throw new Error('Método de pago inválido. Opciones: Efectivo, Tarjeta, Transferencia');
      }

      if (!Array.isArray(services) || services.length === 0) {
        throw new Error('Debe seleccionar al menos un servicio o experiencia');
      }

      // Registrar o actualizar cliente
      const client = await ClientService.getOrRegister({
        name: clientName,
        phone: cleanPhone,
        notes: notes
      });

      const now = new Date();
      const currentDate = now.toISOString().split('T')[0];
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const folio = 'VENTA-' + Math.floor(100 + Math.random() * 900);

      const sale = {
        id: 'sale-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4),
        folio,
        appointmentId,
        clientId: client.id,
        clientName: client.name,
        clientPhone: client.phone,
        barberId: barber.id,
        barberName: barber.name,
        services: [...services],
        serviceCodes: [...serviceCodes],
        total: numTotal,
        paymentMethod,
        origin,
        date: currentDate,
        time: currentTime,
        corteId: null, // Listo para el siguiente corte de caja de este barbero
        notes: notes.trim()
      };

      repo.data.sales.unshift(sale);
      repo.save();
      return sale;
    },

    // Ventas de un barbero que todavía no han sido cerradas en ningún corte de caja
    async getUncutSales(barberId) {
      await delay();
      return repo.data.sales.filter(s => s.barberId === barberId && s.corteId === null);
    }
  };

  // --- 7. SERVICIO DE CORTE DE CAJA (CRÍTICO) ---
  const CashRegisterService = {
    // Obtiene el resumen del turno abierto actual para un barbero
    async getOpenShiftSummary(barberId) {
      await delay();
      const barber = repo.data.barbers.find(b => b.id === barberId);
      if (!barber) throw new Error('Barbero no encontrado');

      // Buscar las ventas no cortadas de este barbero
      const openSales = repo.data.sales.filter(s => s.barberId === barberId && s.corteId === null);

      let efectivoEsperado = 0;
      let tarjetaTotal = 0;
      let transferenciaTotal = 0;
      const clientPhones = new Set();

      openSales.forEach(s => {
        const amount = Number(s.total) || 0;
        if (s.paymentMethod === 'Efectivo') {
          efectivoEsperado += amount;
        } else if (s.paymentMethod === 'Tarjeta') {
          tarjetaTotal += amount;
        } else if (s.paymentMethod === 'Transferencia') {
          transferenciaTotal += amount;
        }
        if (s.clientPhone) clientPhones.add(s.clientPhone);
      });

      const totalIngresos = efectivoEsperado + tarjetaTotal + transferenciaTotal;
      const totalServices = openSales.length;
      const totalClients = clientPhones.size;

      // Determinar inicio del periodo (la venta más antigua o la fecha de hoy)
      let periodStart = new Date().toISOString().split('T')[0] + ' 10:00';
      if (openSales.length > 0) {
        const sorted = [...openSales].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
        periodStart = `${sorted[0].date} ${sorted[0].time}`;
      }

      return {
        barberId: barber.id,
        barberName: barber.name,
        periodStart,
        salesCount: totalServices,
        clientsCount: totalClients,
        efectivoEsperado,
        tarjetaTotal,
        transferenciaTotal,
        totalIngresos,
        openSales
      };
    },

    // Calcula la diferencia y el estado
    calculateDifference(efectivoContado, efectivoEsperado) {
      const contado = Number(efectivoContado) || 0;
      const esperado = Number(efectivoEsperado) || 0;
      const diff = Math.round((contado - esperado) * 100) / 100;

      let estado = 'Cuadrada';
      if (diff > 0.001) {
        estado = 'Sobrante';
      } else if (diff < -0.001) {
        estado = 'Faltante';
      }

      return {
        efectivoContado: contado,
        efectivoEsperado: esperado,
        diferencia: diff,
        estadoDiferencia: estado
      };
    },

    // Cierra el corte de caja para el barbero
    async closeShift(barberId, physicalCash, notes = '') {
      await delay();
      const barber = repo.data.barbers.find(b => b.id === barberId);
      if (!barber) throw new Error('Barbero no válido');

      const summary = await this.getOpenShiftSummary(barberId);
      if (summary.openSales.length === 0) {
        throw new Error('No hay servicios registrados sin cortar para este barbero en este turno.');
      }

      const diffResult = this.calculateDifference(physicalCash, summary.efectivoEsperado);
      const now = new Date();
      const corteId = 'corte-' + Date.now().toString(36);
      const folio = 'CORTE-' + now.getFullYear() + '-' + String(repo.data.cortes.length + 1).padStart(3, '0');

      const newCorte = {
        id: corteId,
        folio,
        barberId: barber.id,
        barberName: barber.name,
        periodStart: summary.periodStart,
        periodEnd: `${now.toISOString().split('T')[0]} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        closedAt: now.toISOString(),
        totalServices: summary.salesCount,
        totalClients: summary.clientsCount,
        efectivoEsperado: summary.efectivoEsperado,
        tarjetaTotal: summary.tarjetaTotal,
        transferenciaTotal: summary.transferenciaTotal,
        totalIngresos: summary.totalIngresos,
        efectivoContado: diffResult.efectivoContado,
        diferencia: diffResult.diferencia,
        estadoDiferencia: diffResult.estadoDiferencia,
        status: 'Cerrado', // Inmutable
        notes: (notes || '').trim()
      };

      // REGLA CLAVE: Vincular todas las ventas al corte cerrado para que NUNCA se dupliquen
      summary.openSales.forEach(sale => {
        sale.corteId = corteId;
      });

      repo.data.cortes.unshift(newCorte);
      repo.save();
      return newCorte;
    },

    async getHistory(filters = {}) {
      await delay();
      let list = [...repo.data.cortes];

      if (filters.barberId) {
        list = list.filter(c => c.barberId === filters.barberId);
      }
      if (filters.date) {
        list = list.filter(c => c.closedAt.startsWith(filters.date));
      }

      // Orden descendente por fecha de cierre
      list.sort((a, b) => (b.closedAt || '').localeCompare(a.closedAt || ''));
      return list;
    }
  };

  // --- 8. SERVICIO DE DASHBOARD (KPIs & MÉTRICAS) ---
  const DashboardService = {
    async getMetrics(userRole, userId = null, dateFilter = null) {
      await delay();
      repo.syncPublicAppointments();

      const todayStr = new Date().toISOString().split('T')[0];
      const targetDate = dateFilter || todayStr;

      // Filtrar según rol
      const isBarber = userRole === 'barbero';
      const currentUser = auth.getCurrentUser();
      const barberId = isBarber ? (userId || currentUser.barberId) : null;

      let appointments = [...repo.data.appointments];
      let sales = [...repo.data.sales];

      if (barberId) {
        appointments = appointments.filter(a => a.barberId === barberId);
        sales = sales.filter(s => s.barberId === barberId);
      }

      // Citas programadas hoy
      const citasHoy = appointments.filter(a => a.date === targetDate);
      const citasPendientes = appointments.filter(a => a.status === 'Pendiente' || a.status === 'Confirmada');
      const citasCanceladas = appointments.filter(a => (a.status === 'Cancelada' || a.status === 'No asistió') && a.date === targetDate);

      // Ventas / Servicios de hoy
      const salesToday = sales.filter(s => s.date === targetDate);
      const serviciosCompletadosHoy = salesToday.length;

      // Ingresos del día
      const ingresosHoy = salesToday.reduce((sum, s) => sum + (Number(s.total) || 0), 0);

      // Clientes únicos atendidos hoy
      const uniqueClients = new Set();
      salesToday.forEach(s => {
        if (s.clientPhone) uniqueClients.add(s.clientPhone);
      });
      const clientesAtendidosHoy = uniqueClients.size;

      // Desglose por método de pago hoy
      const metodos = {
        Efectivo: { count: 0, total: 0 },
        Tarjeta: { count: 0, total: 0 },
        Transferencia: { count: 0, total: 0 }
      };

      salesToday.forEach(s => {
        const m = s.paymentMethod || 'Efectivo';
        if (!metodos[m]) metodos[m] = { count: 0, total: 0 };
        metodos[m].count += 1;
        metodos[m].total += Number(s.total) || 0;
      });

      // Desglose por barbero (para Administrador)
      const barberStats = [];
      if (!isBarber) {
        repo.data.barbers.forEach(b => {
          const bSales = salesToday.filter(s => s.barberId === b.id);
          const bTotal = bSales.reduce((acc, s) => acc + (Number(s.total) || 0), 0);
          const pct = ingresosHoy > 0 ? Math.round((bTotal / ingresosHoy) * 100) : 0;
          barberStats.push({
            id: b.id,
            name: b.name,
            avatar: b.avatar,
            active: b.active,
            servicesCount: bSales.length,
            totalIncome: bTotal,
            percentage: pct
          });
        });
      }

      // Resumen del turno abierto actual si es barbero
      let openShift = null;
      if (isBarber && barberId) {
        openShift = await CashRegisterService.getOpenShiftSummary(barberId);
      }

      return {
        targetDate,
        isBarber,
        citasHoyCount: citasHoy.length,
        serviciosCompletadosHoy,
        clientesAtendidosHoy,
        ingresosHoy,
        citasPendientesCount: citasPendientes.length,
        citasCanceladasCount: citasCanceladas.length,
        metodosPago: metodos,
        barberStats,
        openShift,
        recentSales: salesToday.slice(0, 6)
      };
    }
  };

  // Exportar servicios al contexto global
  window.AdminServices = {
    Auth: AuthService,
    Client: ClientService,
    Barber: BarberService,
    Catalog: CatalogService,
    Appointment: AppointmentService,
    Sales: SalesService,
    CashRegister: CashRegisterService,
    Dashboard: DashboardService
  };

})(window);
