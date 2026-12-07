/**
 * CABERNICOLAS BARBERSHOP — ADMIN CONTROLLER & UI APPLICATION
 * Implementa la lógica de interfaz, navegación por vistas, formularios accesibles,
 * arqueo de caja con cálculo de diferencia en tiempo real y soporte multi-rol.
 */

(function (window) {
  'use strict';

  const { Auth, Client, Barber, Catalog, Appointment, Sales, CashRegister, Dashboard } = window.AdminServices;

  // Estado local de la UI
  const state = {
    currentUser: null,
    currentView: 'view-dashboard',
    activeBarberId: null, // Para barberos, o null para admin
    aptViewMode: 'calendar', // 'calendar' (por defecto) o 'table'
    calCurrentDate: new Date(),
    filters: {
      dashPeriod: 'today',
      aptDate: 'all',
      aptBarber: 'all',
      aptStatus: 'all',
      aptSearch: '',
      historyBarber: 'all',
      historyPayment: 'all',
      historyOrigin: 'all',
      historySearch: '',
      corteBarber: 'all',
      cortePeriod: 'all'
    },
    currentOpenShiftSummary: null
  };

  const MONTH_NAMES_ES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  // --- UTILIDADES ---
  function formatMoney(amount) {
    const num = Number(amount) || 0;
    return '$' + num.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' MXN';
  }

  function formatDateTime(isoString) {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) + ' ' +
             d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return isoString;
    }
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('admin-toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `admin-toast toast-${type}`;
    toast.setAttribute('role', 'status');

    let iconSvg = type === 'error'
      ? '<svg viewBox="0 0 24 24" width="18" height="18" stroke="#ef4444" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" stroke="#10b981" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';

    toast.innerHTML = `
      ${iconSvg}
      <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(16px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('active');
    // Enfoque accesible al primer control
    const firstInput = modal.querySelector('input:not([type="hidden"]), select, button:not(.btn-modal-close)');
    if (firstInput) firstInput.focus();
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  }

  // --- INICIALIZACIÓN DE LA APLICACIÓN ---
  async function initApp() {
    state.currentUser = await Auth.getCurrentUser();
    setupHeaderUser();
    setupSidebarNavigation();
    setupModals();
    setupAppointmentsViewControls();
    setupWalkInForm();
    setupCashRegisterView();
    setupAdminManagement();

    // Cargar opciones en selects
    await populateBarbersSelects();
    await populateServicesSelects();

    // Renderizar vista inicial
    switchView('view-dashboard');

    // Reloj en tiempo real para registro presencial
    updateLiveClock();
    setInterval(updateLiveClock, 30000);
  }

  function updateLiveClock() {
    const clockEl = document.getElementById('walkin-live-datetime');
    if (clockEl) {
      const now = new Date();
      const options = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
      clockEl.textContent = 'Fecha/Hora: ' + now.toLocaleDateString('es-MX', options);
    }
  }

  // --- CONFIGURACIÓN DE USUARIO Y ROL ---
  function setupHeaderUser() {
    const user = state.currentUser;
    const isBarber = user.role === 'barbero';
    state.activeBarberId = isBarber ? user.barberId : null;

    document.getElementById('header-user-name').textContent = user.name;
    document.getElementById('header-user-role').textContent = isBarber ? 'BARBERO' : 'ADMINISTRADOR';
    document.getElementById('header-user-avatar').textContent = isBarber
      ? user.name.split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('')
      : 'AD';

    // Ajustar menú lateral según rol
    const adminSection = document.getElementById('sidebar-admin-section');
    if (adminSection) {
      adminSection.style.display = isBarber ? 'none' : 'block';
    }

    // Actualizar títulos en vista de citas e historial
    const navApt = document.getElementById('nav-appointments');
    if (navApt) {
      navApt.querySelector('.nav-label').textContent = isBarber ? 'Mis Citas' : 'Gestión de Citas';
    }

    const navHist = document.getElementById('nav-history');
    if (navHist) {
      navHist.querySelector('.nav-label').textContent = isBarber ? 'Mi Historial' : 'Historial de Servicios';
    }

    const navCash = document.getElementById('nav-cash');
    if (navCash) {
      navCash.querySelector('.nav-label').textContent = isBarber ? 'Mi Corte de Caja' : 'Cortes de Caja';
    }

    // Bloquear selector de barbero en walk-in si es barbero
    const walkinBarberSelect = document.getElementById('walkin-barber-select');
    const walkinBarberHelp = document.getElementById('walkin-barber-help');
    if (walkinBarberSelect) {
      if (isBarber && state.activeBarberId) {
        walkinBarberSelect.value = state.activeBarberId;
        walkinBarberSelect.disabled = true;
        if (walkinBarberHelp) {
          walkinBarberHelp.textContent = `Asignado automáticamente a ti (${user.name})`;
        }
      } else {
        walkinBarberSelect.disabled = false;
        if (walkinBarberHelp) {
          walkinBarberHelp.textContent = 'Selecciona el barbero responsable de este servicio.';
        }
      }
    }

    // Modal de selección de roles
    renderRoleSwitcherModal();
  }

  function renderRoleSwitcherModal() {
    const list = document.getElementById('role-buttons-list');
    if (!list) return;
    const users = window.DEMO_USERS || [];

    list.innerHTML = users.map(u => {
      const isCurrent = u.id === state.currentUser.id;
      const isB = u.role === 'barbero';
      return `
        <button type="button" class="btn-secondary" data-switch-to="${u.id}" style="justify-content: space-between; padding: 0.85rem 1.1rem; ${isCurrent ? 'border-color: var(--admin-bronze); background: var(--admin-bronze-subtle);' : ''}">
          <div style="display: flex; align-items: center; gap: 0.85rem;">
            <div class="user-avatar-circle" style="width: 32px; height: 32px;">${isB ? '✂️' : '👑'}</div>
            <div style="text-align: left;">
              <strong style="color: var(--admin-text-primary); font-size: 0.88rem; display: block;">${u.name}</strong>
              <span style="font-size: 0.72rem; color: var(--admin-text-muted);">${u.badge}</span>
            </div>
          </div>
          ${isCurrent ? '<span style="font-size: 0.75rem; color: var(--admin-bronze); font-weight: 700;">Activo</span>' : '<span style="font-size: 0.75rem; color: var(--admin-text-muted);">Seleccionar →</span>'}
        </button>
      `;
    }).join('');

    list.querySelectorAll('[data-switch-to]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetUserId = btn.dataset.switchTo;
        state.currentUser = await Auth.switchUser(targetUserId);
        setupHeaderUser();
        closeModal('modal-role-switcher');
        showToast(`Sesión cambiada a: ${state.currentUser.name}`);
        // Recargar vista actual
        switchView(state.currentView);
      });
    });
  }

  // --- NAVEGACIÓN Y VISTAS ---
  function setupSidebarNavigation() {
    const navButtons = document.querySelectorAll('.sidebar-nav-btn');
    navButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetView = btn.dataset.view;
        if (targetView) {
          switchView(targetView);
          // Cerrar sidebar en móviles
          document.getElementById('admin-sidebar').classList.remove('mobile-open');
        }
      });
    });

    // Toggle móvil
    const toggleBtn = document.getElementById('btn-sidebar-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        document.getElementById('admin-sidebar').classList.toggle('mobile-open');
      });
    }

    // Modal switch role triggers
    const roleModalTriggers = [document.getElementById('btn-user-badge'), document.getElementById('btn-open-role-modal')];
    roleModalTriggers.forEach(el => {
      if (el) el.addEventListener('click', () => openModal('modal-role-switcher'));
    });

    // Botón para resetear datos demo
    const resetBtn = document.getElementById('btn-reset-demo');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('¿Deseas restaurar todos los datos demo iniciales (citas, barberos y cortes)?')) {
          window.AdminDataRepo.resetToDefaults();
          showToast('Datos demo restaurados correctamente');
          initApp();
        }
      });
    }
  }

  async function switchView(viewId) {
    state.currentView = viewId;

    // Actualizar botones de navegación
    document.querySelectorAll('.sidebar-nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === viewId);
    });

    // Ocultar todos los paneles y mostrar el activo
    document.querySelectorAll('.admin-view-panel').forEach(p => {
      p.classList.remove('active');
    });
    const activePanel = document.getElementById(viewId);
    if (activePanel) activePanel.classList.add('active');

    // Títulos de encabezado
    const titleText = document.getElementById('header-view-title-text');
    const subtitleText = document.getElementById('header-view-subtitle-text');
    const isBarber = state.currentUser.role === 'barbero';

    switch (viewId) {
      case 'view-dashboard':
        titleText.textContent = isBarber ? 'Mi Dashboard — ' + state.currentUser.name : 'Dashboard General';
        subtitleText.textContent = isBarber ? 'Indicadores de tu jornada y servicios' : 'Métricas y operaciones en vivo de la barbería';
        await renderDashboardView();
        break;

      case 'view-appointments':
        titleText.textContent = isBarber ? 'Mis Citas Programadas' : 'Gestión Integral de Citas';
        subtitleText.textContent = isBarber ? 'Agenda y atención de tus clientes' : 'Seguimiento de estados, barberos y horarios';
        await renderAppointmentsView();
        break;

      case 'view-walkin':
        titleText.textContent = 'Registrar servicio / Cliente sin cita';
        subtitleText.textContent = 'Recepción presencial rápida y cobro directo';
        prepareWalkInView();
        break;

      case 'view-history':
        titleText.textContent = isBarber ? 'Mi Historial de Servicios' : 'Historial de Servicios Realizados';
        subtitleText.textContent = isBarber ? 'Registro de todos tus cortes y cobros' : 'Auditoría completa de ventas y tickets';
        await renderHistoryView();
        break;

      case 'view-cash-register':
        titleText.textContent = isBarber ? 'Mi Corte de Caja — Turno Individual' : 'Cortes de Caja y Arqueos';
        subtitleText.textContent = isBarber ? 'Arqueo de efectivo físico y cierre de turno' : 'Supervisión de cortes realizados por los barberos';
        await renderCashRegisterView();
        break;

      case 'view-barbers':
        titleText.textContent = 'Administración de Barberos';
        subtitleText.textContent = 'Gestión del equipo, comisiones y especialidades';
        await renderBarbersView();
        break;

      case 'view-catalog':
        titleText.textContent = 'Catálogo de Servicios y Precios';
        subtitleText.textContent = 'Precios oficiales de experiencias y especialidades';
        await renderCatalogView();
        break;
    }
  }

  // --- 1. RENDER DASHBOARD ---
  async function renderDashboardView() {
    const isBarber = state.currentUser.role === 'barbero';
    const barberId = isBarber ? state.currentUser.barberId : null;

    // Selector de periodo
    const dateFilterEl = document.getElementById('dash-date-filter');
    let targetDate = null;
    const todayStr = new Date().toISOString().split('T')[0];
    if (dateFilterEl) {
      if (dateFilterEl.value === 'today') targetDate = todayStr;
      else if (dateFilterEl.value === 'yesterday') {
        const y = new Date(); y.setDate(y.getDate() - 1);
        targetDate = y.toISOString().split('T')[0];
      }
    }

    const metrics = await Dashboard.getMetrics(state.currentUser.role, barberId, targetDate);

    // Aviso de rol
    const noticeEl = document.getElementById('dash-role-notice');
    if (noticeEl) {
      noticeEl.textContent = isBarber ? `Mostrando únicamente datos de ${state.currentUser.name}` : 'Vista Global (Todos los Barberos)';
    }

    // Actualizar KPIs
    document.getElementById('kpi-citas-hoy').textContent = metrics.citasHoyCount;
    document.getElementById('kpi-servicios-completados').textContent = metrics.serviciosCompletadosHoy;
    document.getElementById('kpi-ingresos-total').textContent = formatMoney(metrics.ingresosHoy);
    document.getElementById('kpi-clientes-atendidos').textContent = metrics.clientesAtendidosHoy;
    document.getElementById('kpi-citas-pendientes').textContent = metrics.citasPendientesCount;
    document.getElementById('kpi-citas-canceladas').textContent = metrics.citasCanceladasCount;

    // Actualizar Métodos de Pago
    document.getElementById('dash-efectivo-count').textContent = `${metrics.metodosPago.Efectivo.count} servicios`;
    document.getElementById('dash-efectivo-amount').textContent = formatMoney(metrics.metodosPago.Efectivo.total);

    document.getElementById('dash-tarjeta-count').textContent = `${metrics.metodosPago.Tarjeta.count} servicios`;
    document.getElementById('dash-tarjeta-amount').textContent = formatMoney(metrics.metodosPago.Tarjeta.total);

    document.getElementById('dash-transf-count').textContent = `${metrics.metodosPago.Transferencia.count} servicios`;
    document.getElementById('dash-transf-amount').textContent = formatMoney(metrics.metodosPago.Transferencia.total);

    // Desglose Barberos (solo Admin)
    const barbersCard = document.getElementById('dash-card-barberos');
    const barbersList = document.getElementById('dash-barbers-list');
    if (barbersCard && barbersList) {
      if (isBarber) {
        barbersCard.style.display = 'none';
      } else {
        barbersCard.style.display = 'block';
        if (metrics.barberStats.length === 0) {
          barbersList.innerHTML = '<p class="empty-state-card">No hay datos de barberos hoy.</p>';
        } else {
          barbersList.innerHTML = metrics.barberStats.map(b => `
            <div class="barber-stat-row">
              <div class="barber-stat-left">
                <div class="user-avatar-circle">${b.avatar}</div>
                <div class="barber-stat-info">
                  <strong>${b.name}</strong>
                  <span>${b.servicesCount} servicios completados (${b.percentage}%)</span>
                </div>
              </div>
              <div class="barber-stat-right">
                <div class="barber-stat-total">${formatMoney(b.totalIncome)}</div>
              </div>
            </div>
          `).join('');
        }
      }
    }

    // Banner de Turno para Barbero
    const shiftBox = document.getElementById('dash-barber-shift-box');
    const shiftText = document.getElementById('dash-barber-shift-text');
    if (shiftBox) {
      if (isBarber && metrics.openShift) {
        shiftBox.style.display = 'block';
        shiftText.innerHTML = `Tienes <strong>${metrics.openShift.salesCount} servicios</strong> registrados en este turno sin cortar. Efectivo en caja esperado: <strong>${formatMoney(metrics.openShift.efectivoEsperado)}</strong>.`;
      } else {
        shiftBox.style.display = 'none';
      }
    }

    // Últimos servicios
    const tbody = document.getElementById('dash-recent-sales-tbody');
    if (tbody) {
      if (metrics.recentSales.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state-card">No se han registrado servicios en este periodo.</td></tr>';
      } else {
        tbody.innerHTML = metrics.recentSales.map(s => `
          <tr>
            <td class="col-folio">${s.folio}</td>
            <td>${s.time}</td>
            <td>${s.clientName}</td>
            <td>${s.barberName}</td>
            <td>${s.services.join(', ')}</td>
            <td><span class="badge-payment ${s.paymentMethod.toLowerCase()}">${s.paymentMethod}</span></td>
            <td class="col-price">${formatMoney(s.total)}</td>
          </tr>
        `).join('');
      }
    }
  }

  // Eventos de Dashboard
  const dashDateFilter = document.getElementById('dash-date-filter');
  if (dashDateFilter) {
    dashDateFilter.addEventListener('change', renderDashboardView);
  }
  const btnDashGoCorte = document.getElementById('btn-dash-go-corte');
  if (btnDashGoCorte) {
    btnDashGoCorte.addEventListener('click', () => switchView('view-cash-register'));
  }
  const btnDashVerTodoHistorial = document.getElementById('btn-dash-ver-todo-historial');
  if (btnDashVerTodoHistorial) {
    btnDashVerTodoHistorial.addEventListener('click', () => switchView('view-history'));
  }

  // --- 2. GESTIÓN DE CITAS Y CALENDARIO ---
  function setupAppointmentsViewControls() {
    const btnCal = document.getElementById('btn-view-calendar');
    const btnTable = document.getElementById('btn-view-table');

    if (btnCal && btnTable) {
      btnCal.addEventListener('click', () => {
        state.aptViewMode = 'calendar';
        btnCal.classList.add('active');
        btnCal.setAttribute('aria-pressed', 'true');
        btnTable.classList.remove('active');
        btnTable.setAttribute('aria-pressed', 'false');
        renderAppointmentsView();
      });

      btnTable.addEventListener('click', () => {
        state.aptViewMode = 'table';
        btnTable.classList.add('active');
        btnTable.setAttribute('aria-pressed', 'true');
        btnCal.classList.remove('active');
        btnCal.setAttribute('aria-pressed', 'false');
        renderAppointmentsView();
      });
    }

    const btnPrev = document.getElementById('btn-cal-prev');
    if (btnPrev) {
      btnPrev.addEventListener('click', () => {
        state.calCurrentDate.setMonth(state.calCurrentDate.getMonth() - 1);
        renderAppointmentsView();
      });
    }

    const btnNext = document.getElementById('btn-cal-next');
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        state.calCurrentDate.setMonth(state.calCurrentDate.getMonth() + 1);
        renderAppointmentsView();
      });
    }

    const btnToday = document.getElementById('btn-cal-today');
    if (btnToday) {
      btnToday.addEventListener('click', () => {
        state.calCurrentDate = new Date();
        renderAppointmentsView();
      });
    }
  }

  async function renderAppointmentsView() {
    const isBarber = state.currentUser.role === 'barbero';
    const barberId = isBarber ? state.currentUser.barberId : state.filters.aptBarber;

    // Selector de barbero en filtros
    const barberFilterEl = document.getElementById('filter-apt-barber');
    if (barberFilterEl) {
      if (isBarber) {
        barberFilterEl.style.display = 'none';
      } else {
        barberFilterEl.style.display = 'inline-block';
        barberFilterEl.value = state.filters.aptBarber;
      }
    }

    const filterObj = {
      barberId: isBarber ? state.currentUser.barberId : (state.filters.aptBarber !== 'all' ? state.filters.aptBarber : null),
      status: state.filters.aptStatus,
      search: state.filters.aptSearch
    };

    if (state.filters.aptDate === 'today') {
      filterObj.date = new Date().toISOString().split('T')[0];
    } else if (state.filters.aptDate === 'yesterday') {
      const y = new Date(); y.setDate(y.getDate() - 1);
      filterObj.date = y.toISOString().split('T')[0];
    }

    const appointments = await Appointment.getAll(filterObj);

    // Actualizar badge en menú lateral
    const badge = document.getElementById('badge-citas-count');
    if (badge) badge.textContent = appointments.length;

    const calendarContainer = document.getElementById('container-appointments-calendar');
    const tableContainer = document.getElementById('container-appointments-table');

    if (state.aptViewMode === 'calendar') {
      if (calendarContainer) calendarContainer.style.display = 'block';
      if (tableContainer) tableContainer.style.display = 'none';
      renderCalendarView(appointments);
    } else {
      if (calendarContainer) calendarContainer.style.display = 'none';
      if (tableContainer) tableContainer.style.display = 'block';
      renderTableView(appointments);
    }
  }

  function renderCalendarView(appointments) {
    const titleEl = document.getElementById('cal-month-title');
    const gridEl = document.getElementById('calendar-days-grid');
    if (!gridEl) return;

    const currentYear = state.calCurrentDate.getFullYear();
    const currentMonth = state.calCurrentDate.getMonth();

    if (titleEl) {
      titleEl.textContent = `${MONTH_NAMES_ES[currentMonth]} ${currentYear}`;
    }

    // Primer día del mes (0 = Domingo, 1 = Lunes, ...)
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    // Ajustar para que Lunes sea 0 y Domingo sea 6
    const startDayOffset = (firstDayIndex + 6) % 7;

    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    // Fecha de hoy para resaltar
    const realToday = new Date();
    const realTodayStr = `${realToday.getFullYear()}-${String(realToday.getMonth() + 1).padStart(2, '0')}-${String(realToday.getDate()).padStart(2, '0')}`;

    // Agrupar citas por fecha YYYY-MM-DD
    const aptsByDate = {};
    appointments.forEach(apt => {
      if (!apt.date) return;
      if (!aptsByDate[apt.date]) aptsByDate[apt.date] = [];
      aptsByDate[apt.date].push(apt);
    });

    let cellsHtml = '';

    // 1. Celdas del mes anterior
    for (let i = startDayOffset - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      cellsHtml += `
        <div class="calendar-day-cell other-month">
          <div class="day-cell-top">
            <span class="day-number">${dayNum}</span>
          </div>
        </div>
      `;
    }

    // 2. Celdas del mes actual
    for (let day = 1; day <= daysInCurrentMonth; day++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isToday = dateStr === realTodayStr;
      const dayApts = aptsByDate[dateStr] || [];

      // Ordenar citas por hora
      dayApts.sort((a, b) => (a.time || '').localeCompare(b.time || ''));

      const aptsCountLabel = dayApts.length > 0
        ? `<span class="day-apt-counter">${dayApts.length} cita${dayApts.length > 1 ? 's' : ''}</span>`
        : '';

      const aptChipsHtml = dayApts.map(apt => {
        const statusClass = apt.status.toLowerCase().replace(/\s+/g, '-');
        const shortName = apt.clientName.split(' ').slice(0, 2).join(' ');
        return `
          <div class="cal-apt-card status-${statusClass}" data-open-detail="${apt.id}" role="button" tabindex="0" title="Ver información del cliente ${apt.clientName}">
            <div class="cal-apt-time-row">
              <span>${apt.time}</span>
              <span class="badge-status ${statusClass}" style="font-size: 0.6rem; padding: 0.1rem 0.35rem;">${apt.status}</span>
            </div>
            <strong class="cal-apt-client-name">${shortName}</strong>
            <span class="cal-apt-barber-tag">✂️ ${apt.barberName.split(' ')[0]} • ${formatMoney(apt.total)}</span>
          </div>
        `;
      }).join('');

      cellsHtml += `
        <div class="calendar-day-cell ${isToday ? 'is-today' : ''}">
          <div class="day-cell-top">
            <span class="day-number">${day}</span>
            ${aptsCountLabel}
          </div>
          <div class="calendar-apts-stack">
            ${aptChipsHtml}
          </div>
        </div>
      `;
    }

    // 3. Celdas del mes siguiente para completar la cuadrícula de 7 columnas
    const totalFilled = startDayOffset + daysInCurrentMonth;
    const remaining = (7 - (totalFilled % 7)) % 7;
    for (let nextDay = 1; nextDay <= remaining; nextDay++) {
      cellsHtml += `
        <div class="calendar-day-cell other-month">
          <div class="day-cell-top">
            <span class="day-number">${nextDay}</span>
          </div>
        </div>
      `;
    }

    gridEl.innerHTML = cellsHtml;

    // Listeners de clic en cada cita del calendario para abrir el Modal de Información del Cliente
    gridEl.querySelectorAll('[data-open-detail]').forEach(card => {
      card.addEventListener('click', async (e) => {
        e.stopPropagation();
        const aptId = card.dataset.openDetail;
        const apt = await Appointment.getById(aptId);
        if (apt) openClientAppointmentDetailModal(apt);
      });

      card.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const aptId = card.dataset.openDetail;
          const apt = await Appointment.getById(aptId);
          if (apt) openClientAppointmentDetailModal(apt);
        }
      });
    });
  }

  function renderTableView(appointments) {
    const tbody = document.getElementById('table-appointments-tbody');
    if (!tbody) return;

    if (appointments.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-state-card">No se encontraron citas con los filtros aplicados.</td></tr>';
      return;
    }

    tbody.innerHTML = appointments.map(apt => {
      const statusClass = apt.status.toLowerCase().replace(/\s+/g, '-');
      const isPending = apt.status === 'Pendiente';
      const isConfirmed = apt.status === 'Confirmada';
      const isInProgress = apt.status === 'En atención';
      const isCompleted = apt.status === 'Completada';
      const isCancelled = apt.status === 'Cancelada' || apt.status === 'No asistió';

      let actionButtons = `
        <button type="button" class="btn-secondary" style="font-size: 0.72rem; padding: 0.25rem 0.5rem;" data-open-detail="${apt.id}" title="Ver información del cliente">Ver Ficha</button>
      `;

      if (isPending) {
        actionButtons += `
          <button type="button" class="btn-secondary" style="font-size: 0.72rem; padding: 0.25rem 0.5rem;" data-action-apt="confirm" data-id="${apt.id}">Confirmar</button>
        `;
      } else if (isConfirmed) {
        actionButtons += `
          <button type="button" class="btn-secondary" style="font-size: 0.72rem; padding: 0.25rem 0.5rem; color: #a855f7; border-color: rgba(168, 85, 247, 0.3);" data-action-apt="start" data-id="${apt.id}">Iniciar</button>
        `;
      } else if (isInProgress) {
        actionButtons += `
          <button type="button" class="btn-success" style="font-size: 0.72rem; padding: 0.3rem 0.6rem;" data-action-apt="checkout" data-id="${apt.id}">Cobrar</button>
        `;
      }

      return `
        <tr style="cursor: pointer;" data-open-detail="${apt.id}">
          <td class="col-folio">${apt.folio}</td>
          <td><strong>${apt.clientName}</strong></td>
          <td>${apt.clientPhone}</td>
          <td>${apt.barberName}</td>
          <td>${(apt.services || []).join(', ')}</td>
          <td>${apt.date} ${apt.time}</td>
          <td class="col-price">${formatMoney(apt.total)}</td>
          <td><span class="badge-status ${statusClass}">${apt.status}</span></td>
          <td onclick="event.stopPropagation();">
            <div style="display: flex; gap: 0.35rem; align-items: center;">
              ${actionButtons}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Listener para abrir modal al hacer clic en cualquier fila
    tbody.querySelectorAll('[data-open-detail]').forEach(el => {
      el.addEventListener('click', async () => {
        const aptId = el.dataset.openDetail;
        const apt = await Appointment.getById(aptId);
        if (apt) openClientAppointmentDetailModal(apt);
      });
    });

    // Acciones directas en tabla
    tbody.querySelectorAll('[data-action-apt]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const action = btn.dataset.actionApt;
        const aptId = btn.dataset.id;
        const apt = await Appointment.getById(aptId);
        if (!apt) return;

        if (action === 'confirm') {
          await Appointment.updateStatus(aptId, 'Confirmada');
          showToast(`Cita ${apt.folio} confirmada`);
          renderAppointmentsView();
        } else if (action === 'start') {
          await Appointment.updateStatus(aptId, 'En atención');
          showToast(`Atención iniciada para ${apt.clientName}`);
          renderAppointmentsView();
        } else if (action === 'checkout') {
          openCheckoutModal(apt);
        }
      });
    });
  }

  // --- MODAL DE INFORMACIÓN DEL CLIENTE Y DETALLE DE CITA ---
  async function openClientAppointmentDetailModal(apt) {
    if (!apt) return;

    // Buscar ficha del cliente en el repositorio
    const client = await Client.findByPhone(apt.clientPhone);

    // Iniciales para el avatar
    const initials = apt.clientName
      .trim()
      .split(' ')
      .map(n => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'CL';

    document.getElementById('mcd-folio').textContent = apt.folio;

    const statusClass = apt.status.toLowerCase().replace(/\s+/g, '-');
    const statusBadge = document.getElementById('mcd-status-badge');
    statusBadge.className = `badge-status ${statusClass}`;
    statusBadge.textContent = apt.status;

    document.getElementById('mcd-client-avatar').textContent = initials;
    document.getElementById('mcd-client-name').textContent = apt.clientName;

    const visitsCount = client ? (client.totalVisits || 1) : 1;
    const clientTypeEl = document.getElementById('mcd-client-type');
    if (visitsCount > 1) {
      clientTypeEl.textContent = `Cliente Frecuente (${visitsCount} visitas registradas)`;
      clientTypeEl.style.color = 'var(--admin-bronze)';
      clientTypeEl.style.background = 'rgba(197, 160, 89, 0.15)';
    } else {
      clientTypeEl.textContent = `Cliente Nuevo (1ra visita)`;
      clientTypeEl.style.color = '#34d399';
      clientTypeEl.style.background = 'rgba(16, 185, 129, 0.12)';
    }

    document.getElementById('mcd-phone').textContent = apt.clientPhone;
    document.getElementById('mcd-email').textContent = (client && client.email) ? client.email : 'No registrado';
    document.getElementById('mcd-visits').textContent = `${visitsCount} visita${visitsCount > 1 ? 's' : ''}`;

    const clientNotes = (client && client.notes) ? client.notes : (apt.notes || 'Sin preferencias especiales registradas.');
    document.getElementById('mcd-client-notes').textContent = `"${clientNotes}"`;

    document.getElementById('mcd-datetime').textContent = `${apt.date} a las ${apt.time} hrs`;
    document.getElementById('mcd-barber').textContent = apt.barberName;
    document.getElementById('mcd-services').textContent = (apt.services || []).join(', ');
    document.getElementById('mcd-origin').textContent = apt.origin || 'Web Reservación';
    document.getElementById('mcd-total').textContent = formatMoney(apt.total);

    // Enlaces de WhatsApp directo y llamada telefónica
    const cleanPhone = apt.clientPhone.replace(/\D/g, '').slice(-10);
    const waText = encodeURIComponent(`¡Hola ${apt.clientName}! Te saludamos de Cabernicolas Barbershop sobre tu cita ${apt.folio} agendada para el ${apt.date} a las ${apt.time} hrs.`);
    document.getElementById('mcd-link-whatsapp').href = `https://wa.me/52${cleanPhone}?text=${waText}`;
    document.getElementById('mcd-link-call').href = `tel:+52${cleanPhone}`;

    // Acciones dinámicas de la cita dentro del modal
    const actionsContainer = document.getElementById('mcd-actions-container');
    actionsContainer.innerHTML = '';

    if (apt.status === 'Pendiente') {
      actionsContainer.innerHTML = `
        <button type="button" class="btn-primary" id="mcd-action-confirm" style="font-size: 0.8rem;">Confirmar Cita</button>
        <button type="button" class="btn-danger" id="mcd-action-cancel" style="font-size: 0.8rem;">Cancelar Cita</button>
      `;
    } else if (apt.status === 'Confirmada') {
      actionsContainer.innerHTML = `
        <button type="button" class="btn-secondary" id="mcd-action-start" style="font-size: 0.8rem; color: #a855f7; border-color: rgba(168, 85, 247, 0.3);">Iniciar Atención</button>
        <button type="button" class="btn-secondary" id="mcd-action-noshow" style="font-size: 0.8rem;">No Asistió</button>
        <button type="button" class="btn-danger" id="mcd-action-cancel" style="font-size: 0.8rem;">Cancelar Cita</button>
      `;
    } else if (apt.status === 'En atención') {
      actionsContainer.innerHTML = `
        <button type="button" class="btn-success" id="mcd-action-checkout" style="font-size: 0.85rem; padding: 0.5rem 1rem;">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          Cobrar y Finalizar (${formatMoney(apt.total)})
        </button>
      `;
    } else if (apt.status === 'Completada') {
      actionsContainer.innerHTML = `
        <span style="font-size: 0.85rem; color: var(--status-emerald); font-weight: 700; display: inline-flex; align-items: center; gap: 0.35rem;">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          Servicio Cobrado y Concluido
        </span>
      `;
    } else {
      actionsContainer.innerHTML = `
        <span style="font-size: 0.82rem; color: var(--admin-text-muted);">Cita Inactiva (Sin cobro)</span>
      `;
    }

    // Listeners de los botones dentro del modal
    const btnConfirm = actionsContainer.querySelector('#mcd-action-confirm');
    if (btnConfirm) {
      btnConfirm.addEventListener('click', async () => {
        await Appointment.updateStatus(apt.id, 'Confirmada');
        showToast(`Cita ${apt.folio} confirmada`);
        closeModal('modal-client-appointment-detail');
        renderAppointmentsView();
      });
    }

    const btnStart = actionsContainer.querySelector('#mcd-action-start');
    if (btnStart) {
      btnStart.addEventListener('click', async () => {
        await Appointment.updateStatus(apt.id, 'En atención');
        showToast(`Atención iniciada para ${apt.clientName}`);
        closeModal('modal-client-appointment-detail');
        renderAppointmentsView();
      });
    }

    const btnCheckout = actionsContainer.querySelector('#mcd-action-checkout');
    if (btnCheckout) {
      btnCheckout.addEventListener('click', () => {
        closeModal('modal-client-appointment-detail');
        openCheckoutModal(apt);
      });
    }

    const btnCancel = actionsContainer.querySelector('#mcd-action-cancel');
    if (btnCancel) {
      btnCancel.addEventListener('click', async () => {
        if (confirm(`¿Cancelar la cita ${apt.folio} de ${apt.clientName}? No generará ingresos.`)) {
          await Appointment.updateStatus(apt.id, 'Cancelada', { notes: 'Cancelada desde ficha de cliente' });
          showToast(`Cita ${apt.folio} cancelada`, 'error');
          closeModal('modal-client-appointment-detail');
          renderAppointmentsView();
        }
      });
    }

    const btnNoShow = actionsContainer.querySelector('#mcd-action-noshow');
    if (btnNoShow) {
      btnNoShow.addEventListener('click', async () => {
        if (confirm(`¿Marcar que ${apt.clientName} no asistió a su cita?`)) {
          await Appointment.updateStatus(apt.id, 'No asistió');
          showToast(`Cita ${apt.folio} marcada como no asistió`);
          closeModal('modal-client-appointment-detail');
          renderAppointmentsView();
        }
      });
    }

    openModal('modal-client-appointment-detail');
  }

  function openCheckoutModal(apt) {
    document.getElementById('checkout-apt-id').value = apt.id;
    const summaryEl = document.getElementById('checkout-apt-summary');
    summaryEl.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
        <strong style="color: var(--admin-bronze); font-size: 0.95rem;">${apt.folio}</strong>
        <span class="badge-status en-atencion">${apt.status}</span>
      </div>
      <p style="font-size: 0.85rem; color: var(--admin-text-primary); margin-bottom: 0.25rem;">
        <strong>Cliente:</strong> ${apt.clientName} (${apt.clientPhone})
      </p>
      <p style="font-size: 0.85rem; color: var(--admin-text-secondary); margin-bottom: 0.25rem;">
        <strong>Barbero:</strong> ${apt.barberName}
      </p>
      <p style="font-size: 0.85rem; color: var(--admin-text-secondary); margin-bottom: 0.5rem;">
        <strong>Servicios:</strong> ${(apt.services || []).join(', ')}
      </p>
      <div style="font-family: var(--font-mono); font-size: 1.25rem; font-weight: 700; color: var(--status-emerald); border-top: 1px solid var(--admin-border-subtle); padding-top: 0.5rem;">
        Total a Cobrar: ${formatMoney(apt.total)}
      </div>
    `;
    openModal('modal-checkout-apt');
  }

  // Listener para confirmar cobro de cita
  const btnConfirmCheckout = document.getElementById('btn-confirm-checkout');
  if (btnConfirmCheckout) {
    btnConfirmCheckout.addEventListener('click', async () => {
      const aptId = document.getElementById('checkout-apt-id').value;
      const method = document.getElementById('checkout-payment-method').value;
      const notes = document.getElementById('checkout-apt-notes').value;

      try {
        await Appointment.updateStatus(aptId, 'Completada', {
          paymentMethod: method,
          notes: notes
        });
        closeModal('modal-checkout-apt');
        showToast('¡Servicio cobrado exitosamente! Se agregó al corte de caja.');
        await renderAppointmentsView();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // Eventos de filtros de Citas
  const filterAptDate = document.getElementById('filter-apt-date');
  if (filterAptDate) {
    filterAptDate.addEventListener('change', () => {
      state.filters.aptDate = filterAptDate.value;
      renderAppointmentsView();
    });
  }
  const filterAptBarber = document.getElementById('filter-apt-barber');
  if (filterAptBarber) {
    filterAptBarber.addEventListener('change', () => {
      state.filters.aptBarber = filterAptBarber.value;
      renderAppointmentsView();
    });
  }
  const filterAptStatus = document.getElementById('filter-apt-status');
  if (filterAptStatus) {
    filterAptStatus.addEventListener('change', () => {
      state.filters.aptStatus = filterAptStatus.value;
      renderAppointmentsView();
    });
  }
  const filterAptSearch = document.getElementById('filter-apt-search');
  if (filterAptSearch) {
    filterAptSearch.addEventListener('input', () => {
      state.filters.aptSearch = filterAptSearch.value;
      renderAppointmentsView();
    });
  }
  const btnQuickNewWalkin = document.getElementById('btn-quick-new-walkin');
  if (btnQuickNewWalkin) {
    btnQuickNewWalkin.addEventListener('click', () => switchView('view-walkin'));
  }

  // --- 3. REGISTRO DE CLIENTES PRESENCIALES (WALK-IN) ---
  function prepareWalkInView() {
    updateLiveClock();
    const isBarber = state.currentUser.role === 'barbero';
    const barberSelect = document.getElementById('walkin-barber-select');
    if (barberSelect) {
      if (isBarber && state.currentUser.barberId) {
        barberSelect.value = state.currentUser.barberId;
        barberSelect.disabled = true;
      } else {
        barberSelect.disabled = false;
      }
    }
  }

  function setupWalkInForm() {
    const form = document.getElementById('form-walkin-client');
    const nameInput = document.getElementById('walkin-client-name');
    const phoneInput = document.getElementById('walkin-client-phone');
    const serviceSelect = document.getElementById('walkin-service-select');
    const priceInput = document.getElementById('walkin-price');
    const barberSelect = document.getElementById('walkin-barber-select');
    const paymentSelect = document.getElementById('walkin-payment-method');
    const notesInput = document.getElementById('walkin-notes');
    const hintPhone = document.getElementById('walkin-client-hint');

    // Actualizar precio automáticamente al elegir servicio
    if (serviceSelect && priceInput) {
      serviceSelect.addEventListener('change', async () => {
        const srvId = serviceSelect.value;
        const srv = await Catalog.getById(srvId);
        if (srv) {
          priceInput.value = srv.price;
        }
      });
    }

    // Búsqueda en vivo de clientes existentes por teléfono
    if (phoneInput && hintPhone) {
      phoneInput.addEventListener('input', async () => {
        const clean = phoneInput.value.replace(/\D/g, '');
        if (clean.length === 10) {
          const client = await Client.findByPhone(clean);
          if (client) {
            hintPhone.innerHTML = `<span style="color: var(--status-emerald); font-weight: 600;">✓ Cliente registrado: ${client.name} (${client.totalVisits} visitas previas)</span>`;
            if (!nameInput.value.trim()) {
              nameInput.value = client.name;
            }
          } else {
            hintPhone.innerHTML = `<span style="color: var(--admin-bronze);">Cliente nuevo. Se registrará en la base de datos.</span>`;
          }
        } else {
          hintPhone.textContent = 'Se utilizará para historial y evitar duplicados.';
        }
      });
    }

    // Envío del formulario
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Limpiar errores visuales
        document.querySelectorAll('.form-group').forEach(g => g.classList.remove('has-error'));

        const name = nameInput.value.trim();
        const rawPhone = phoneInput.value.trim();
        const cleanPhone = rawPhone.replace(/\D/g, '');
        const barberId = barberSelect.value;
        const serviceId = serviceSelect.value;
        const price = Number(priceInput.value);
        const paymentMethod = paymentSelect.value;
        const notes = notesInput.value.trim();

        let hasError = false;

        // Validación de Nombre
        if (!name) {
          document.getElementById('group-walkin-name').classList.add('has-error');
          hasError = true;
        }

        // Validación obligatoria de Teléfono (Escenario de prueba 5)
        if (!cleanPhone || cleanPhone.length < 10) {
          document.getElementById('group-walkin-phone').classList.add('has-error');
          hasError = true;
        }

        if (hasError) {
          showToast('Corrige los campos obligatorios señalados', 'error');
          return;
        }

        try {
          const srv = await Catalog.getById(serviceId);
          const serviceName = srv ? srv.name : 'Servicio Especial';

          const newSale = await Sales.recordSale({
            clientName: name,
            clientPhone: cleanPhone,
            barberId: barberId,
            services: [serviceName],
            serviceCodes: [srv ? srv.code : 'SRV-GEN'],
            total: price,
            paymentMethod: paymentMethod,
            origin: 'Presencial sin cita',
            notes: notes
          });

          showToast(`¡Servicio cobrado exitosamente! Folio: ${newSale.folio} (${formatMoney(newSale.total)})`);

          // Limpiar formulario
          form.reset();
          if (serviceSelect) {
            const firstSrv = await Catalog.getById(serviceSelect.value);
            if (firstSrv && priceInput) priceInput.value = firstSrv.price;
          }
          prepareWalkInView();

          // Redirigir al historial para verificar
          setTimeout(() => switchView('view-history'), 1200);

        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  // --- 4. RENDER HISTORIAL DE SERVICIOS ---
  async function renderHistoryView() {
    const isBarber = state.currentUser.role === 'barbero';
    const barberId = isBarber ? state.currentUser.barberId : (state.filters.historyBarber !== 'all' ? state.filters.historyBarber : null);

    // Ocultar selector de barbero si es rol barbero
    const barberFilterEl = document.getElementById('filter-history-barber');
    if (barberFilterEl) {
      if (isBarber) {
        barberFilterEl.style.display = 'none';
      } else {
        barberFilterEl.style.display = 'inline-block';
        barberFilterEl.value = state.filters.historyBarber;
      }
    }

    const filterObj = {
      barberId: barberId,
      paymentMethod: state.filters.historyPayment,
      origin: state.filters.historyOrigin,
      search: state.filters.historySearch
    };

    const sales = await Sales.getAll(filterObj);

    // Totales
    const totalCount = sales.length;
    const totalAmount = sales.reduce((acc, s) => acc + (Number(s.total) || 0), 0);
    document.getElementById('history-total-count').textContent = totalCount;
    document.getElementById('history-total-amount').textContent = formatMoney(totalAmount);

    const tbody = document.getElementById('table-history-tbody');
    if (!tbody) return;

    if (sales.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state-card">No hay registros de servicios con los filtros indicados.</td></tr>';
      return;
    }

    tbody.innerHTML = sales.map(s => {
      const isClosed = s.corteId !== null;
      const corteBadge = isClosed
        ? `<span style="font-size: 0.72rem; color: var(--admin-text-muted); font-weight: 600;">Corte ${s.corteId}</span>`
        : `<span style="font-size: 0.72rem; color: var(--status-emerald); font-weight: 600;">En Turno Abierto</span>`;

      return `
        <tr>
          <td class="col-folio">${s.folio}</td>
          <td>${s.date} ${s.time}</td>
          <td><strong>${s.clientName}</strong></td>
          <td>${s.clientPhone}</td>
          <td>${s.barberName}</td>
          <td>${(s.services || []).join(', ')}</td>
          <td class="col-price">${formatMoney(s.total)}</td>
          <td><span class="badge-payment ${s.paymentMethod.toLowerCase()}">${s.paymentMethod}</span></td>
          <td><span style="font-size: 0.75rem; color: var(--admin-text-secondary);">${s.origin}</span></td>
          <td>${corteBadge}</td>
        </tr>
      `;
    }).join('');
  }

  // Eventos de Filtros de Historial
  const filterHistBarber = document.getElementById('filter-history-barber');
  if (filterHistBarber) {
    filterHistBarber.addEventListener('change', () => {
      state.filters.historyBarber = filterHistBarber.value;
      renderHistoryView();
    });
  }
  const filterHistPayment = document.getElementById('filter-history-payment');
  if (filterHistPayment) {
    filterHistPayment.addEventListener('change', () => {
      state.filters.historyPayment = filterHistPayment.value;
      renderHistoryView();
    });
  }
  const filterHistOrigin = document.getElementById('filter-history-origin');
  if (filterHistOrigin) {
    filterHistOrigin.addEventListener('change', () => {
      state.filters.historyOrigin = filterHistOrigin.value;
      renderHistoryView();
    });
  }
  const filterHistSearch = document.getElementById('filter-history-search');
  if (filterHistSearch) {
    filterHistSearch.addEventListener('input', () => {
      state.filters.historySearch = filterHistSearch.value;
      renderHistoryView();
    });
  }

  // --- 5. RENDER CORTE DE CAJA (CRÍTICO) ---
  function setupCashRegisterView() {
    const inputContado = document.getElementById('input-efectivo-contado');
    if (inputContado) {
      inputContado.addEventListener('input', () => {
        updateDifferenceCalculation();
      });
    }

    const btnOpenConfirm = document.getElementById('btn-open-confirm-corte');
    if (btnOpenConfirm) {
      btnOpenConfirm.addEventListener('click', () => {
        if (!state.currentOpenShiftSummary || state.currentOpenShiftSummary.salesCount === 0) {
          showToast('No tienes servicios registrados para realizar un corte de caja.', 'error');
          return;
        }

        const inputVal = document.getElementById('input-efectivo-contado').value;
        if (inputVal === '' || isNaN(Number(inputVal))) {
          showToast('Ingresa la cantidad de efectivo físico contado en caja', 'error');
          document.getElementById('input-efectivo-contado').focus();
          return;
        }

        const diffResult = CashRegister.calculateDifference(Number(inputVal), state.currentOpenShiftSummary.efectivoEsperado);
        
        // Cargar resumen en modal de confirmación
        const summaryBox = document.getElementById('corte-modal-summary-box');
        summaryBox.innerHTML = `
          <div><strong>Barbero:</strong> ${state.currentOpenShiftSummary.barberName}</div>
          <div><strong>Servicios a cerrar:</strong> ${state.currentOpenShiftSummary.salesCount} tickets</div>
          <div><strong>Efectivo Físico Esperado:</strong> ${formatMoney(state.currentOpenShiftSummary.efectivoEsperado)}</div>
          <div><strong>Efectivo Contado por Barbero:</strong> ${formatMoney(diffResult.efectivoContado)}</div>
          <div><strong>Diferencia:</strong> ${formatMoney(diffResult.diferencia)} (${diffResult.estadoDiferencia})</div>
          <div><strong>Ingresos Digitales (Tarjeta + Transf):</strong> ${formatMoney(state.currentOpenShiftSummary.tarjetaTotal + state.currentOpenShiftSummary.transferenciaTotal)}</div>
          <div style="font-size: 1rem; color: var(--admin-bronze); margin-top: 0.5rem;">
            <strong>Total Recaudado en el Turno:</strong> ${formatMoney(state.currentOpenShiftSummary.totalIngresos)}
          </div>
        `;

        openModal('modal-confirm-corte');
      });
    }

    // Cierre definitivo del corte
    const btnFinalClose = document.getElementById('btn-final-close-corte');
    if (btnFinalClose) {
      btnFinalClose.addEventListener('click', async () => {
        const inputVal = Number(document.getElementById('input-efectivo-contado').value) || 0;
        const notes = document.getElementById('input-corte-notes').value;
        const barberId = state.currentUser.barberId;

        try {
          const corte = await CashRegister.closeShift(barberId, inputVal, notes);
          closeModal('modal-confirm-corte');
          showToast(`¡Corte ${corte.folio} cerrado exitosamente! Caja ${corte.estadoDiferencia}.`);
          document.getElementById('input-efectivo-contado').value = '';
          document.getElementById('input-corte-notes').value = '';
          await renderCashRegisterView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    // Filtros de cortes para Admin
    const filterCorteBarber = document.getElementById('filter-corte-barber');
    if (filterCorteBarber) {
      filterCorteBarber.addEventListener('change', () => {
        state.filters.corteBarber = filterCorteBarber.value;
        renderCortesHistoryTable();
      });
    }
    const filterCortePeriod = document.getElementById('filter-corte-period');
    if (filterCortePeriod) {
      filterCortePeriod.addEventListener('change', () => {
        state.filters.cortePeriod = filterCortePeriod.value;
        renderCortesHistoryTable();
      });
    }
  }

  function updateDifferenceCalculation() {
    if (!state.currentOpenShiftSummary) return;
    const inputVal = document.getElementById('input-efectivo-contado').value;
    const diffResult = CashRegister.calculateDifference(inputVal, state.currentOpenShiftSummary.efectivoEsperado);

    const diffValueEl = document.getElementById('corte-diff-value');
    const diffBadgeEl = document.getElementById('corte-diff-badge');

    if (!diffValueEl || !diffBadgeEl) return;

    const diff = diffResult.diferencia;
    if (diff > 0) {
      diffValueEl.textContent = `+${formatMoney(diff)}`;
      diffValueEl.style.color = '#60a5fa';
      diffBadgeEl.className = 'badge-corte sobrante';
      diffBadgeEl.textContent = `Sobrante (+${formatMoney(diff)})`;
    } else if (diff < 0) {
      diffValueEl.textContent = `${formatMoney(diff)}`;
      diffValueEl.style.color = '#f87171';
      diffBadgeEl.className = 'badge-corte faltante';
      diffBadgeEl.textContent = `Faltante (${formatMoney(diff)})`;
    } else {
      diffValueEl.textContent = '$0.00 MXN';
      diffValueEl.style.color = '#34d399';
      diffBadgeEl.className = 'badge-corte cuadrada';
      diffBadgeEl.textContent = 'Caja Cuadrada';
    }
  }

  async function renderCashRegisterView() {
    const isBarber = state.currentUser.role === 'barbero';
    const barberView = document.getElementById('corte-barber-view');
    const adminView = document.getElementById('corte-admin-view');

    if (isBarber) {
      barberView.style.display = 'block';
      adminView.style.display = 'none';

      const barberId = state.currentUser.barberId;
      const summary = await CashRegister.getOpenShiftSummary(barberId);
      state.currentOpenShiftSummary = summary;

      // Periodo
      document.getElementById('corte-barber-period-text').textContent =
        `Turno de ${summary.barberName} — Iniciado el ${summary.periodStart}`;

      // Métricas
      document.getElementById('corte-open-services').textContent = summary.salesCount;
      document.getElementById('corte-open-clients').textContent = summary.clientsCount;
      document.getElementById('corte-open-efectivo').textContent = formatMoney(summary.efectivoEsperado);
      document.getElementById('corte-open-digital').textContent = formatMoney(summary.tarjetaTotal + summary.transferenciaTotal);
      document.getElementById('corte-open-total').textContent = formatMoney(summary.totalIngresos);

      // Tabla de ventas incluidas en el turno
      const tbody = document.getElementById('corte-open-sales-tbody');
      if (tbody) {
        if (summary.openSales.length === 0) {
          tbody.innerHTML = '<tr><td colspan="6" class="empty-state-card">No tienes servicios pendientes de corte en este momento.</td></tr>';
        } else {
          tbody.innerHTML = summary.openSales.map(s => `
            <tr>
              <td class="col-folio">${s.folio}</td>
              <td>${s.time}</td>
              <td>${s.clientName}</td>
              <td>${s.services.join(', ')}</td>
              <td><span class="badge-payment ${s.paymentMethod.toLowerCase()}">${s.paymentMethod}</span></td>
              <td class="col-price">${formatMoney(s.total)}</td>
            </tr>
          `).join('');
        }
      }

      updateDifferenceCalculation();

    } else {
      // Vista Administrador: Supervisión de Cortes Históricos
      barberView.style.display = 'none';
      adminView.style.display = 'block';
      await renderCortesHistoryTable();
    }
  }

  async function renderCortesHistoryTable() {
    const filters = {};
    if (state.filters.corteBarber !== 'all') {
      filters.barberId = state.filters.corteBarber;
    }
    if (state.filters.cortePeriod === 'today') {
      filters.date = new Date().toISOString().split('T')[0];
    } else if (state.filters.cortePeriod === 'yesterday') {
      const y = new Date(); y.setDate(y.getDate() - 1);
      filters.date = y.toISOString().split('T')[0];
    }

    const cortes = await CashRegister.getHistory(filters);
    const tbody = document.getElementById('table-cortes-history-tbody');
    if (!tbody) return;

    if (cortes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state-card">No hay registros de cortes cerrados con los filtros indicados.</td></tr>';
      return;
    }

    tbody.innerHTML = cortes.map(c => {
      const diffClass = c.estadoDiferencia.toLowerCase();
      return `
        <tr>
          <td class="col-folio">${c.folio}</td>
          <td><strong>${c.barberName}</strong></td>
          <td>${formatDateTime(c.closedAt)}</td>
          <td>${c.totalServices} tickets</td>
          <td>${formatMoney(c.efectivoEsperado)}</td>
          <td>${formatMoney(c.efectivoContado)}</td>
          <td style="font-family: var(--font-mono); font-weight: 700;">${formatMoney(c.diferencia)}</td>
          <td><span class="badge-corte ${diffClass}">${c.estadoDiferencia}</span></td>
          <td class="col-price">${formatMoney(c.totalIngresos)}</td>
          <td style="font-size: 0.78rem; color: var(--admin-text-secondary); max-width: 200px;">${c.notes || '—'}</td>
        </tr>
      `;
    }).join('');
  }

  // --- 6. ADMINISTRACIÓN DE BARBEROS (ADMIN ONLY) ---
  async function renderBarbersView() {
    const barbers = await Barber.getAll();
    const tbody = document.getElementById('table-barbers-tbody');
    if (!tbody) return;

    tbody.innerHTML = barbers.map(b => {
      const statusPill = b.active
        ? '<span class="badge-status completada">Activo</span>'
        : '<span class="badge-status cancelada">Inactivo</span>';

      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <div class="user-avatar-circle">${b.avatar}</div>
              <div>
                <strong>${b.name}</strong>
                <span style="display: block; font-size: 0.72rem; color: var(--admin-text-muted);">ID: ${b.id}</span>
              </div>
            </div>
          </td>
          <td>${b.specialty}</td>
          <td>${b.phone}</td>
          <td>${b.email || '—'}</td>
          <td style="font-family: var(--font-mono); font-weight: 700;">${b.commissionRate}%</td>
          <td>${statusPill}</td>
          <td>
            <div style="display: flex; gap: 0.5rem;">
              <button type="button" class="btn-secondary" style="font-size: 0.75rem;" data-edit-barber="${b.id}">Editar</button>
              <button type="button" class="btn-secondary" style="font-size: 0.75rem; color: ${b.active ? '#f87171' : '#34d399'};" data-toggle-barber="${b.id}">
                ${b.active ? 'Desactivar' : 'Reactivar'}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit-barber]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const b = await Barber.getById(btn.dataset.editBarber);
        if (!b) return;
        document.getElementById('barber-form-id').value = b.id;
        document.getElementById('barber-form-name').value = b.name;
        document.getElementById('barber-form-phone').value = b.phone;
        document.getElementById('barber-form-commission').value = b.commissionRate;
        document.getElementById('barber-form-specialty').value = b.specialty;
        document.getElementById('barber-form-email').value = b.email || '';
        document.getElementById('title-modal-barber').textContent = 'Editar Barbero';
        openModal('modal-barber-form');
      });
    });

    tbody.querySelectorAll('[data-toggle-barber]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const barberId = btn.dataset.toggleBarber;
        const b = await Barber.getById(barberId);
        const actionText = b.active ? 'desactivar' : 'reactivar';
        if (confirm(`¿Deseas ${actionText} a ${b.name}? Los registros históricos se mantendrán intactos.`)) {
          await Barber.toggleStatus(barberId);
          showToast(`Estado de ${b.name} actualizado`);
          await populateBarbersSelects();
          renderBarbersView();
        }
      });
    });
  }

  // --- 7. ADMINISTRACIÓN DE CATÁLOGO (ADMIN ONLY) ---
  async function renderCatalogView() {
    const services = await Catalog.getAll();
    const tbody = document.getElementById('table-catalog-tbody');
    if (!tbody) return;

    tbody.innerHTML = services.map(s => {
      const statusPill = s.active
        ? '<span class="badge-status completada">Vigente</span>'
        : '<span class="badge-status cancelada">Inactivo</span>';

      return `
        <tr>
          <td class="col-folio">${s.code}</td>
          <td>
            <strong>${s.name}</strong>
            <span style="display: block; font-size: 0.72rem; color: var(--admin-text-muted);">${s.description || ''}</span>
          </td>
          <td><span style="font-size: 0.78rem; font-weight: 600; color: var(--admin-bronze);">${s.category}</span></td>
          <td>${s.durationMin} min</td>
          <td class="col-price">${formatMoney(s.price)}</td>
          <td>${statusPill}</td>
          <td>
            <div style="display: flex; gap: 0.5rem;">
              <button type="button" class="btn-secondary" style="font-size: 0.75rem;" data-edit-service="${s.id}">Editar</button>
              <button type="button" class="btn-secondary" style="font-size: 0.75rem; color: ${s.active ? '#f87171' : '#34d399'};" data-toggle-service="${s.id}">
                ${s.active ? 'Desactivar' : 'Activar'}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit-service]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const s = await Catalog.getById(btn.dataset.editService);
        if (!s) return;
        document.getElementById('service-form-id').value = s.id;
        document.getElementById('service-form-name').value = s.name;
        document.getElementById('service-form-category').value = s.category;
        document.getElementById('service-form-price').value = s.price;
        document.getElementById('service-form-duration').value = s.durationMin;
        document.getElementById('service-form-desc').value = s.description || '';
        document.getElementById('title-modal-service').textContent = 'Editar Servicio';
        openModal('modal-service-form');
      });
    });

    tbody.querySelectorAll('[data-toggle-service]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const srvId = btn.dataset.toggleService;
        await Catalog.toggleStatus(srvId);
        showToast('Estado del servicio actualizado');
        await populateServicesSelects();
        renderCatalogView();
      });
    });
  }

  // --- POBLACIÓN DE SELECTS ---
  async function populateBarbersSelects() {
    const barbers = await Barber.getActive();
    
    // Select en walk-in
    const walkinSelect = document.getElementById('walkin-barber-select');
    if (walkinSelect) {
      walkinSelect.innerHTML = barbers.map(b => `<option value="${b.id}">${b.name} (${b.specialty})</option>`).join('');
    }

    // Select en filtros de citas
    const filterApt = document.getElementById('filter-apt-barber');
    if (filterApt) {
      filterApt.innerHTML = '<option value="all">Todos los barberos</option>' +
        barbers.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    }

    // Select en filtros de historial
    const filterHist = document.getElementById('filter-history-barber');
    if (filterHist) {
      filterHist.innerHTML = '<option value="all">Todos los barberos</option>' +
        barbers.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    }

    // Select en filtros de corte para admin
    const filterCorte = document.getElementById('filter-corte-barber');
    if (filterCorte) {
      filterCorte.innerHTML = '<option value="all">Todos los barberos</option>' +
        barbers.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    }
  }

  async function populateServicesSelects() {
    const services = await Catalog.getActive();
    const walkinSelect = document.getElementById('walkin-service-select');
    const priceInput = document.getElementById('walkin-price');

    if (walkinSelect) {
      walkinSelect.innerHTML = services.map(s => 
        `<option value="${s.id}">[${s.category}] ${s.name} — ${formatMoney(s.price)}</option>`
      ).join('');

      if (services.length > 0 && priceInput && !priceInput.value) {
        priceInput.value = services[0].price;
      }
    }
  }

  // --- MODALES & CRUD BARBEROS/SERVICIOS ---
  function setupModals() {
    // Cierre genérico por atributo [data-close-modal]
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        closeModal(btn.dataset.closeModal);
      });
    });

    // Cerrar con Escape
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.admin-modal-overlay.active').forEach(m => m.classList.remove('active'));
      }
    });

    // Cerrar al hacer clic en backdrop
    document.querySelectorAll('.admin-modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
        }
      });
    });
  }

  function setupAdminManagement() {
    // Abrir modal nuevo barbero
    const btnNewBarber = document.getElementById('btn-modal-new-barber');
    if (btnNewBarber) {
      btnNewBarber.addEventListener('click', () => {
        document.getElementById('form-barber').reset();
        document.getElementById('barber-form-id').value = '';
        document.getElementById('title-modal-barber').textContent = 'Registrar Barbero';
        openModal('modal-barber-form');
      });
    }

    // Guardar Barbero
    const btnSaveBarber = document.getElementById('btn-save-barber');
    if (btnSaveBarber) {
      btnSaveBarber.addEventListener('click', async () => {
        const id = document.getElementById('barber-form-id').value;
        const name = document.getElementById('barber-form-name').value.trim();
        const phone = document.getElementById('barber-form-phone').value.trim();
        const commission = document.getElementById('barber-form-commission').value;
        const specialty = document.getElementById('barber-form-specialty').value.trim();
        const email = document.getElementById('barber-form-email').value.trim();

        if (!name) {
          showToast('El nombre del barbero es obligatorio', 'error');
          return;
        }
        if (!phone || phone.replace(/\D/g, '').length < 10) {
          showToast('El teléfono debe tener 10 dígitos numéricos', 'error');
          return;
        }

        try {
          if (id) {
            await Barber.update(id, { name, phone, commissionRate: commission, specialty, email });
            showToast('Barbero actualizado con éxito');
          } else {
            await Barber.create({ name, phone, commissionRate: commission, specialty, email });
            showToast('Barbero registrado con éxito');
          }
          closeModal('modal-barber-form');
          await populateBarbersSelects();
          renderBarbersView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    // Abrir modal nuevo servicio
    const btnNewService = document.getElementById('btn-modal-new-service');
    if (btnNewService) {
      btnNewService.addEventListener('click', () => {
        document.getElementById('form-service').reset();
        document.getElementById('service-form-id').value = '';
        document.getElementById('title-modal-service').textContent = 'Nuevo Servicio';
        openModal('modal-service-form');
      });
    }

    // Guardar Servicio
    const btnSaveService = document.getElementById('btn-save-service');
    if (btnSaveService) {
      btnSaveService.addEventListener('click', async () => {
        const id = document.getElementById('service-form-id').value;
        const name = document.getElementById('service-form-name').value.trim();
        const category = document.getElementById('service-form-category').value;
        const price = document.getElementById('service-form-price').value;
        const durationMin = document.getElementById('service-form-duration').value;
        const description = document.getElementById('service-form-desc').value.trim();

        if (!name) {
          showToast('El nombre del servicio es obligatorio', 'error');
          return;
        }
        if (price === '' || isNaN(Number(price))) {
          showToast('El precio debe ser un número válido', 'error');
          return;
        }

        try {
          if (id) {
            await Catalog.update(id, { name, category, price, durationMin, description });
            showToast('Servicio actualizado con éxito');
          } else {
            await Catalog.create({ name, category, price, durationMin, description });
            showToast('Servicio creado con éxito');
          }
          closeModal('modal-service-form');
          await populateServicesSelects();
          renderCatalogView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  // Arrancar la aplicación al cargar el DOM
  document.addEventListener('DOMContentLoaded', initApp);

})(window);
