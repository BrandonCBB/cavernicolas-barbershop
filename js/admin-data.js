/**
 * CABERNICOLAS BARBERSHOP — ADMIN DATA & MOCK REPOSITORY
 * Capa de datos simulados y persistencia en localStorage.
 * Diseñado para desacoplar la lógica de almacenamiento y permitir
 * la posterior migración a un backend REST con Node.js, Express y MySQL.
 */

(function (window) {
  'use strict';

  const STORAGE_KEY_ADMIN = 'cabernicolas_admin_data_v1';
  const STORAGE_KEY_PUBLIC = 'cabernicolas_appointments';
  const STORAGE_KEY_AUTH = 'cabernicolas_admin_current_user_v1';

  // Helper para fechas relativas en formato YYYY-MM-DD
  function getIsoDate(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Semilla de Barberos
  const INITIAL_BARBERS = [
    {
      id: 'barber-mateo',
      name: 'Mateo "El Patrón" Silva',
      phone: '9983374945',
      email: 'mateo@cabernicolasbarbershop.mx',
      specialty: 'Cortes Clásicos, Barbas & Black Label',
      commissionRate: 60,
      active: true,
      avatar: 'MS',
      joinedAt: '2024-01-15'
    },
    {
      id: 'barber-carlos',
      name: 'Carlos Mendoza',
      phone: '9982147890',
      email: 'carlos@cabernicolasbarbershop.mx',
      specialty: 'Skin Fade, Freestyle & Navaja Libre',
      commissionRate: 50,
      active: true,
      avatar: 'CM',
      joinedAt: '2024-03-20'
    },
    {
      id: 'barber-diego',
      name: 'Diego Herrera',
      phone: '9988451234',
      email: 'diego@cabernicolasbarbershop.mx',
      specialty: 'Afeitado Tradicional & Tratamientos Faciales',
      commissionRate: 50,
      active: true,
      avatar: 'DH',
      joinedAt: '2024-05-10'
    },
    {
      id: 'barber-roberto',
      name: 'Roberto "Tito" Vega',
      phone: '9985567788',
      email: 'roberto@cabernicolasbarbershop.mx',
      specialty: 'Corte Ejecutivo & Perfilado',
      commissionRate: 45,
      active: false,
      avatar: 'RV',
      joinedAt: '2024-08-01'
    }
  ];

  // Semilla de Catálogo de Servicios (Precios reales de Cabernicolas Barbershop)
  const INITIAL_SERVICES = [
    // Experiencias Paquete
    {
      id: 'pkg-black-label',
      code: 'EXP-BL',
      name: 'Experiencia Black Label',
      category: 'Experiencia',
      price: 430,
      durationMin: 60,
      description: 'El ritual cumbre: Corte artesanal, afeitado a navaja libre con toallas calientes aromatizadas, exfoliación de carbón activado y masaje craneal capilar.',
      active: true
    },
    {
      id: 'pkg-executive',
      code: 'EXP-EX',
      name: 'Experiencia Executive',
      category: 'Experiencia',
      price: 380,
      durationMin: 45,
      description: 'Mantenimiento integral para el profesional moderno: Corte a tijera y máquina con estilizado premium, perfilado de barba al detalle y toalla vaporizada.',
      active: true
    },
    {
      id: 'pkg-essential',
      code: 'EXP-ES',
      name: 'Experiencia Essential',
      category: 'Experiencia',
      price: 280,
      durationMin: 30,
      description: 'La esencia del caballero: Corte de cabello limpio y preciso, lavado con champú refrescante y peinado con cera mate de alta fijación.',
      active: true
    },
    // Especialidades Individuales
    {
      id: 'srv-corte-clasico',
      code: 'SRV-CC',
      name: 'Corte Clásico de Cabello',
      category: 'Especialidad',
      price: 200,
      durationMin: 30,
      description: 'Corte clásico con máquina y tijera, lavado y peinado.',
      active: true
    },
    {
      id: 'srv-afeitado-tradicional',
      code: 'SRV-AT',
      name: 'Afeitado Tradicional',
      category: 'Especialidad',
      price: 150,
      durationMin: 25,
      description: 'Afeitado completo a navaja con toallas calientes y bálsamo hidratante.',
      active: true
    },
    {
      id: 'srv-perfilado-bigote',
      code: 'SRV-PB',
      name: 'Perfilado de Bigote',
      category: 'Especialidad',
      price: 100,
      durationMin: 15,
      description: 'Diseño, recorte simétrico y pulido a navaja.',
      active: true
    },
    {
      id: 'srv-depilacion-nasal',
      code: 'SRV-DN',
      name: 'Depilación Nasal',
      category: 'Especialidad',
      price: 100,
      durationMin: 10,
      description: 'Extracción higiénica con cera tibia natural.',
      active: true
    },
    {
      id: 'srv-carbon-activado',
      code: 'SRV-CA',
      name: 'Mascarilla Carbón Activado',
      category: 'Especialidad',
      price: 90,
      durationMin: 20,
      description: 'Limpieza profunda de poros, puntos negros e impurezas.',
      active: true
    },
    {
      id: 'srv-perfilado-ceja',
      code: 'SRV-PC',
      name: 'Perfilado de Ceja',
      category: 'Especialidad',
      price: 70,
      durationMin: 10,
      description: 'Limpieza y definición masculina a navaja.',
      active: true
    },
    {
      id: 'srv-facial-express',
      code: 'SRV-FE',
      name: 'Facial Express Revitalizante',
      category: 'Especialidad',
      price: 50,
      durationMin: 15,
      description: 'Tónico astringente y masaje relajante facial con toalla fría.',
      active: true
    },
    {
      id: 'srv-freestyle',
      code: 'SRV-FS',
      name: 'Freestyle / Diseño de Líneas',
      category: 'Especialidad',
      price: 50,
      durationMin: 15,
      description: 'Líneas limpias, grecas y detalles artísticos a navaja.',
      active: true
    }
  ];

  // Clientes Semilla
  const INITIAL_CLIENTS = [
    {
      id: 'cli-001',
      name: 'Alejandro Ramos',
      phone: '9981234567',
      email: 'alejandro.ramos@gmail.com',
      totalVisits: 5,
      notes: 'Prefiere desvanecido medio con navaja y peinado mate.',
      registeredAt: getIsoDate(-60)
    },
    {
      id: 'cli-002',
      name: 'Fernando Ortiz',
      phone: '9984432211',
      email: 'fernando.ortiz@cancun.mx',
      totalVisits: 3,
      notes: 'Piel sensible en cuello, usar bálsamo de eucalipto.',
      registeredAt: getIsoDate(-40)
    },
    {
      id: 'cli-003',
      name: 'Manuel Escalante',
      phone: '9987765544',
      email: 'manuel.esc@outlook.com',
      totalVisits: 2,
      notes: 'Corte clásico con tijera en parte superior.',
      registeredAt: getIsoDate(-25)
    },
    {
      id: 'cli-004',
      name: 'Jorge Luis Pech',
      phone: '9983321199',
      email: 'jorge.pech@gmail.com',
      totalVisits: 1,
      notes: 'Cliente puntual, le gusta la toalla caliente.',
      registeredAt: getIsoDate(-10)
    },
    {
      id: 'cli-005',
      name: 'Emiliano Canto',
      phone: '9986654433',
      email: 'emiliano.canto@hotmail.com',
      totalVisits: 4,
      notes: 'Perfilado de barba recto.',
      registeredAt: getIsoDate(-45)
    },
    {
      id: 'cli-006',
      name: 'Ricardo Valdés',
      phone: '9989876543',
      email: 'r.valdes@empresa.com',
      totalVisits: 1,
      notes: 'Recomendado por su hermano.',
      registeredAt: getIsoDate(-5)
    }
  ];

  // Citas Semilla (Distintos estados y barberos)
  const today = getIsoDate(0);
  const yesterday = getIsoDate(-1);

  const INITIAL_APPOINTMENTS = [
    {
      id: 'apt-101',
      folio: '#CAV-9101',
      clientId: 'cli-001',
      clientName: 'Alejandro Ramos',
      clientPhone: '9981234567',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      services: ['Experiencia Black Label'],
      serviceIds: ['pkg-black-label'],
      total: 430,
      date: today,
      time: '10:30',
      status: 'Completada',
      origin: 'Web Reservación',
      notes: 'Cliente regular',
      createdAt: `${yesterday}T18:00:00Z`
    },
    {
      id: 'apt-102',
      folio: '#CAV-9102',
      clientId: 'cli-002',
      clientName: 'Fernando Ortiz',
      clientPhone: '9984432211',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      services: ['Experiencia Executive'],
      serviceIds: ['pkg-executive'],
      total: 380,
      date: today,
      time: '12:00',
      status: 'En atención',
      origin: 'Web Reservación',
      notes: 'Llegó puntual',
      createdAt: `${yesterday}T20:15:00Z`
    },
    {
      id: 'apt-103',
      folio: '#CAV-9103',
      clientId: 'cli-004',
      clientName: 'Jorge Luis Pech',
      clientPhone: '9983321199',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      services: ['Experiencia Essential', 'Depilación Nasal'],
      serviceIds: ['pkg-essential', 'srv-depilacion-nasal'],
      total: 380,
      date: today,
      time: '15:00',
      status: 'Confirmada',
      origin: 'Web Reservación',
      notes: 'Confirmó por WhatsApp',
      createdAt: `${today}T08:30:00Z`
    },
    {
      id: 'apt-104',
      folio: '#CAV-9104',
      clientId: 'cli-003',
      clientName: 'Manuel Escalante',
      clientPhone: '9987765544',
      barberId: 'barber-carlos',
      barberName: 'Carlos Mendoza',
      services: ['Corte Clásico de Cabello', 'Afeitado Tradicional'],
      serviceIds: ['srv-corte-clasico', 'srv-afeitado-tradicional'],
      total: 350,
      date: today,
      time: '11:00',
      status: 'Completada',
      origin: 'Web Reservación',
      notes: '',
      createdAt: `${yesterday}T15:20:00Z`
    },
    {
      id: 'apt-105',
      folio: '#CAV-9105',
      clientId: 'cli-005',
      clientName: 'Emiliano Canto',
      clientPhone: '9986654433',
      barberId: 'barber-carlos',
      barberName: 'Carlos Mendoza',
      services: ['Experiencia Black Label'],
      serviceIds: ['pkg-black-label'],
      total: 430,
      date: today,
      time: '16:30',
      status: 'Pendiente',
      origin: 'Web Reservación',
      notes: 'Pendiente de confirmación',
      createdAt: `${today}T09:10:00Z`
    },
    {
      id: 'apt-106',
      folio: '#CAV-9106',
      clientId: 'cli-006',
      clientName: 'Ricardo Valdés',
      clientPhone: '9989876543',
      barberId: 'barber-diego',
      barberName: 'Diego Herrera',
      services: ['Experiencia Executive'],
      serviceIds: ['pkg-executive'],
      total: 380,
      date: today,
      time: '13:00',
      status: 'Cancelada',
      origin: 'Web Reservación',
      notes: 'Canceló por compromiso familiar a las 11:30',
      createdAt: `${yesterday}T12:00:00Z`
    },
    {
      id: 'apt-107',
      folio: '#CAV-9107',
      clientId: 'cli-001',
      clientName: 'Alejandro Ramos',
      clientPhone: '9981234567',
      barberId: 'barber-diego',
      barberName: 'Diego Herrera',
      services: ['Corte Clásico de Cabello'],
      serviceIds: ['srv-corte-clasico'],
      total: 200,
      date: today,
      time: '14:30',
      status: 'No asistió',
      origin: 'Web Reservación',
      notes: 'No contestó llamada de confirmación',
      createdAt: `${today}T07:45:00Z`
    }
  ];

  // Servicios Realizados / Ventas (Solo completados generan ingresos)
  const INITIAL_SALES = [
    // Venta completada hoy de la cita apt-101 (Mateo - Efectivo)
    {
      id: 'sale-001',
      folio: 'VENTA-901',
      appointmentId: 'apt-101',
      clientId: 'cli-001',
      clientName: 'Alejandro Ramos',
      clientPhone: '9981234567',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      services: ['Experiencia Black Label'],
      serviceCodes: ['EXP-BL'],
      total: 430,
      paymentMethod: 'Efectivo',
      origin: 'Cita Web',
      date: today,
      time: '11:30',
      corteId: null, // Aún no cerrado en corte de caja de hoy
      notes: 'Servicio concluido a satisfacción'
    },
    // Venta presencial sin cita registrada hoy (Mateo - Efectivo)
    {
      id: 'sale-002',
      folio: 'VENTA-902',
      appointmentId: null,
      clientId: 'cli-003',
      clientName: 'Manuel Escalante',
      clientPhone: '9987765544',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      services: ['Mascarilla Carbón Activado', 'Perfilado de Ceja'],
      serviceCodes: ['SRV-CA', 'SRV-PC'],
      total: 160,
      paymentMethod: 'Efectivo',
      origin: 'Presencial sin cita',
      date: today,
      time: '13:15',
      corteId: null,
      notes: 'Pasó por el local directamente'
    },
    // Venta completada hoy de la cita apt-104 (Carlos - Tarjeta)
    {
      id: 'sale-003',
      folio: 'VENTA-903',
      appointmentId: 'apt-104',
      clientId: 'cli-003',
      clientName: 'Manuel Escalante',
      clientPhone: '9987765544',
      barberId: 'barber-carlos',
      barberName: 'Carlos Mendoza',
      services: ['Corte Clásico de Cabello', 'Afeitado Tradicional'],
      serviceCodes: ['SRV-CC', 'SRV-AT'],
      total: 350,
      paymentMethod: 'Tarjeta',
      origin: 'Cita Web',
      date: today,
      time: '11:45',
      corteId: null,
      notes: 'Pagó con terminal Clip'
    },
    // Venta presencial de ayer (ya cerrada en corte de caja de ayer)
    {
      id: 'sale-000-prev',
      folio: 'VENTA-890',
      appointmentId: null,
      clientId: 'cli-002',
      clientName: 'Fernando Ortiz',
      clientPhone: '9984432211',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      services: ['Experiencia Essential'],
      serviceCodes: ['EXP-ES'],
      total: 280,
      paymentMethod: 'Transferencia',
      origin: 'Presencial sin cita',
      date: yesterday,
      time: '17:00',
      corteId: 'corte-prev-01',
      notes: 'Corte cerrado ayer'
    }
  ];

  // Cortes de Caja Históricos
  const INITIAL_CORTES = [
    {
      id: 'corte-prev-01',
      folio: 'CORTE-2026-001',
      barberId: 'barber-mateo',
      barberName: 'Mateo "El Patrón" Silva',
      periodStart: `${yesterday} 10:00`,
      periodEnd: `${yesterday} 20:00`,
      closedAt: `${yesterday}T20:05:00Z`,
      totalServices: 4,
      totalClients: 4,
      efectivoEsperado: 850,
      tarjetaTotal: 380,
      transferenciaTotal: 280,
      totalIngresos: 1510,
      efectivoContado: 850,
      diferencia: 0,
      estadoDiferencia: 'Cuadrada',
      status: 'Cerrado',
      notes: 'Jornada normal de ayer. Caja cuadrada exacta.'
    }
  ];

  // Usuarios Demostración (Roles)
  const DEMO_USERS = [
    {
      id: 'user-admin',
      username: 'admin',
      name: 'Gerencia Administrativa',
      role: 'admin',
      barberId: null,
      badge: 'Administrador General'
    },
    {
      id: 'user-mateo',
      username: 'mateo',
      name: 'Mateo "El Patrón" Silva',
      role: 'barbero',
      barberId: 'barber-mateo',
      badge: 'Maestro Barbero'
    },
    {
      id: 'user-carlos',
      username: 'carlos',
      name: 'Carlos Mendoza',
      role: 'barbero',
      barberId: 'barber-carlos',
      badge: 'Barbero Estilista'
    },
    {
      id: 'user-diego',
      username: 'diego',
      name: 'Diego Herrera',
      role: 'barbero',
      barberId: 'barber-diego',
      badge: 'Barbero Tradicional'
    }
  ];

  // Repositorio Principal
  class AdminDataRepository {
    constructor() {
      this.init();
    }

    init() {
      const stored = localStorage.getItem(STORAGE_KEY_ADMIN);
      if (!stored) {
        this.resetToDefaults();
      } else {
        try {
          this.data = JSON.parse(stored);
          this.syncPublicAppointments();
        } catch (e) {
          console.warn('[AdminData] Error al parsear datos locales, restaurando valores iniciales.', e);
          this.resetToDefaults();
        }
      }
    }

    save() {
      localStorage.setItem(STORAGE_KEY_ADMIN, JSON.stringify(this.data));
    }

    resetToDefaults() {
      this.data = {
        barbers: JSON.parse(JSON.stringify(INITIAL_BARBERS)),
        services: JSON.parse(JSON.stringify(INITIAL_SERVICES)),
        clients: JSON.parse(JSON.stringify(INITIAL_CLIENTS)),
        appointments: JSON.parse(JSON.stringify(INITIAL_APPOINTMENTS)),
        sales: JSON.parse(JSON.stringify(INITIAL_SALES)),
        cortes: JSON.parse(JSON.stringify(INITIAL_CORTES))
      };
      this.syncPublicAppointments();
      this.save();
    }

    // Sincroniza citas reservadas por clientes desde la página pública (index.html)
    syncPublicAppointments() {
      const rawPublic = localStorage.getItem(STORAGE_KEY_PUBLIC) || localStorage.getItem('cavernicolas_appointments');
      if (!rawPublic) return;

      try {
        const publicList = JSON.parse(rawPublic);
        if (!Array.isArray(publicList)) return;

        publicList.forEach(pub => {
          if (!pub || !pub.folio) return;
          const exists = this.data.appointments.some(a => a.folio === pub.folio);
          if (!exists) {
            // Asignar al primer barbero activo si no tiene asignado
            const activeBarber = this.data.barbers.find(b => b.active) || this.data.barbers[0];
            const serviceNames = Array.isArray(pub.items) ? pub.items.map(it => it.name.replace(/^★\s*/, '')) : ['Servicio Web'];
            
            // Buscar o crear cliente
            let client = this.data.clients.find(c => c.phone === pub.clientPhone);
            if (!client) {
              client = {
                id: 'cli-pub-' + Math.random().toString(36).substr(2, 6),
                name: pub.clientName || 'Cliente Web',
                phone: pub.clientPhone || '9980000000',
                email: '',
                totalVisits: 1,
                notes: pub.notes || 'Registrado desde la página pública',
                registeredAt: pub.date || getIsoDate(0)
              };
              this.data.clients.push(client);
            }

            this.data.appointments.unshift({
              id: 'apt-pub-' + Math.random().toString(36).substr(2, 7),
              folio: pub.folio,
              clientId: client.id,
              clientName: pub.clientName,
              clientPhone: pub.clientPhone,
              barberId: activeBarber ? activeBarber.id : 'barber-mateo',
              barberName: activeBarber ? activeBarber.name : 'Mateo "El Patrón" Silva',
              services: serviceNames,
              serviceIds: [],
              total: Number(pub.total) || 0,
              date: pub.date,
              time: pub.time,
              status: 'Confirmada',
              origin: 'Web Reservación',
              notes: pub.notes || '',
              createdAt: pub.createdAt || new Date().toISOString()
            });
          }
        });
      } catch (err) {
        console.warn('[AdminData] Error al sincronizar citas públicas:', err);
      }
    }
  }

  // Auth / Sesión Simulada
  class AdminAuth {
    static getCurrentUser() {
      const stored = localStorage.getItem(STORAGE_KEY_AUTH);
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch (e) {}
      }
      // Por defecto entra como Administrador
      const def = DEMO_USERS[0];
      AdminAuth.setCurrentUser(def);
      return def;
    }

    static setCurrentUser(user) {
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(user));
    }

    static getAvailableUsers() {
      return DEMO_USERS;
    }
  }

  // Exportar al objeto global
  window.AdminDataRepo = new AdminDataRepository();
  window.AdminAuth = AdminAuth;
  window.DEMO_USERS = DEMO_USERS;

})(window);
