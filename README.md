# Cabernicolas Barbershop 💈

Plataforma web integral para **Cabernicolas Barbershop** (Cancún, Quintana Roo, México).
Combina un **sitio público editorial de alta conversión** para reserva de citas online y un **módulo administrativo profesional (Admin Panel & POS)** para la gestión de barberos, clientes presenciales, cobros multimétodo y cortes de caja individuales.

Desarrollado bajo las directrices de las tres skills especializadas instaladas en el proyecto:
- **Frontend Design:** Estética de atelier de autor, tipografía con carácter (Cinzel, Plus Jakarta Sans, Space Grotesk), paleta en negro carbón profundo (`#0A0B0E`), marfil cálido (`#F5F2EB`) y bronce cepillado (`#C5A059`), sin clichés genéricos de IA.
- **UI UX Pro Max:** Arquitectura de información sobria, navegación ergonómica, retroalimentación en vivo, estados vacíos, toolbars de filtros y modales accesibles.
- **Accessibility Compliance (WCAG 2.1/2.2 AA):** Contraste superior a 4.5:1, etiquetas semánticas, navegación completa por teclado, indicadores de foco visibles, soporte para lectores de pantalla con regiones ARIA y notificaciones `aria-live`.

---

## 📂 Estructura del Proyecto

```text
CabernicolasBarbershop/
├── .agents/
│   └── skills/
│       ├── frontend-design/             # Dirección artística y personalidad visual
│       ├── ui-ux-pro-max/               # Sistema de diseño, layout y UX
│       └── accessibility-compliance/    # Accesibilidad WCAG 2.2 AA
├── assets/
│   └── favicon.svg                      # Isotipo vectorial oficial
├── css/
│   ├── styles.css                       # Estilos del sitio web público
│   └── admin.css                        # Estilos del módulo administrativo y POS
├── js/
│   ├── app.js                           # Lógica del portal público y citas WhatsApp
│   ├── admin-data.js                    # Capa de datos simulados y sincronización localStorage
│   ├── admin-services.js                # Capa de servicios asíncronos (desacoplada para backend)
│   └── admin-app.js                     # Controlador UI del panel administrativo
├── index.html                           # Portal público de clientes
├── admin.html                           # Módulo administrativo y punto de venta
├── test-runner.js                       # Suite automatizada de las 15 pruebas obligatorias
└── README.md                            # Documentación integral
```

---

## 🏛️ 1. Módulo Administrativo (`admin.html`)

El panel administrativo opera como una **Single-Page Application (SPA)** ligera en vanilla JS sin dependencias externas pesadas, desacoplada mediante una capa de servicios basada en Promesas (`admin-services.js`).

### Roles del Sistema (Simulados en Modo Demo)
1. **Administrador General (`admin`):**
   - Acceso total a todas las secciones.
   - Dashboard global con desglose de rendimiento por barbero e ingresos globales.
   - **Gestión de Citas en Vista Calendario:** Agenda interactiva en formato cuadrícula mensual y semanal con chips dinámicos por estado, navegación por meses y conmutador a lista/tabla.
   - **Modal de Información del Cliente:** Al pulsar cualquier cita en el calendario o tabla, se abre una ventana modal con la ficha completa del cliente (avatar, teléfono, email, contador de visitas, notas y preferencias de corte, enlace directo a WhatsApp y llamada telefónica, además de acciones directas para confirmar, iniciar atención o cobrar).
   - Supervisión del historial completo de servicios y auditoría de cortes de caja.
   - Administración del catálogo de barberos (altas, edición y desactivación/reactivación).
   - Administración del catálogo oficial de servicios y actualización de precios.
2. **Barbero Individual (`mateo`, `carlos`, `diego`):**
   - Vista acotada exclusivamente a sus propios datos.
   - Dashboard personal con servicios completados en su jornada.
   - Gestión de su agenda propia y citas asignadas.
   - Registro rápido de clientes presenciales (*Walk-in*) con auto-asignación bloqueada.
   - **Arqueo y Corte de Caja Individual:** Arqueo de efectivo físico, cálculo de diferencia en vivo (*Caja Cuadrada*, *Sobrante*, *Faltante*) y cierre inmutable de su turno.

---

## 💰 2. Módulo Crítico: Corte de Caja Individual

Diseñado para resolver la operación real de una barbería con múltiples sillas:
1. **Turno Activo:** El sistema agrupa en tiempo real todas las ventas del barbero que aún no han sido liquidadas (`corteId === null`).
2. **Desglose de Medios de Pago:**
   - **Efectivo:** Dinero físico que debe encontrarse en el cajón de la estación.
   - **Tarjeta / Transferencia:** Registros contables digitales que no forman parte del arqueo físico.
3. **Cálculo en Tiempo Real:**
   $$\text{Diferencia} = \text{Efectivo Contado Físico} - \text{Efectivo Esperado}$$
   - Si $\text{Diferencia} = 0$: `Caja Cuadrada` (Verde esmeralda).
   - Si $\text{Diferencia} > 0$: `Sobrante` (Azul informativo).
   - Si $\text{Diferencia} < 0$: `Faltante` (Rojo alerta).
4. **Inmutabilidad y Prevención de Duplicados:** Al confirmar el cierre con la pantalla de confirmación, las ventas involucradas se sellan con el folio del corte, impidiendo que vuelvan a contabilizarse en futuros cierres.

---

## 🌐 3. Portal Público (`index.html`)

Conserva el 100% de las funcionalidades del portal público:
- **Experiencias Cavernícolas:** Black Label ($430 MXN), Executive ($380 MXN) y Essential ($280 MXN).
- **Servicios de Especialidad:** Corte Clásico ($200), Afeitado Tradicional ($150), Perfilado de bigote ($100), Depilación nasal ($100), Mascarilla carbón activado ($90), Perfilado ceja ($70), Facial express ($50), Freestyle ($50).
- **Reserva Interactiva de Citas:** Generación de folio único, selector de fechas con restricción de días pasados y horarios dinámicos según el día en Cancún.
- **Sincronización Bidireccional:** Las citas reservadas por clientes desde la página web pública se almacenan en `localStorage` y se sincronizan automáticamente con el panel administrativo al abrirlo.
- **Acceso Discreto al Staff:** Enlace en el pie de página hacia `admin.html` (*Acceso Staff*).

---

## 🧪 4. Verificación y Pruebas Automatizadas

Se incluye la suite ejecutable con Node.js que valida los **15 escenarios obligatorios**:

```bash
node test-runner.js
```

### Resultados de la Suite (15/15 Pasadas):
1. ✅ Administrador consulta dashboard general con desglose de todos los barberos e ingresos.
2. ✅ Barbero consulta solamente sus métricas individuales y su turno abierto.
3. ✅ Administrador registra un nuevo barbero en el catálogo.
4. ✅ Barbero registra cliente presencial sin cita exitosamente.
5. ✅ El teléfono vacío genera un error de validación obligatorio.
6. ✅ Se registra un servicio con pago en efectivo.
7. ✅ Se registra un servicio con tarjeta.
8. ✅ Se registra un servicio con transferencia.
9. ✅ El dashboard actualiza sus indicadores de ingresos y métodos inmediatamente.
10. ✅ El historial de servicios refleja fielmente los registros y clientes.
11. ✅ El barbero obtiene el resumen exacto de servicios y efectivo esperado de su turno.
12. ✅ El sistema calcula correctamente sobrantes (+50), faltantes (-50) y caja cuadrada ($0).
13. ✅ El administrador consulta los cortes de todos los barberos con sus diferencias y estados.
14. ✅ No se permiten cortes duplicados; los servicios cerrados quedan bloqueados e inmutables.
15. ✅ Las citas canceladas o no asistidas no generan ingresos ni se contabilizan en caja.

---

## 🗄️ 5. Preparación para la Arquitectura de Backend Futura

El código de `js/admin-services.js` está diseñado como una **capa de abstracción con Promesas**. Para conectarlo a un backend real con **Node.js + Express + MySQL**, solo se requiere sustituir las lecturas a `repo.data` por llamadas `fetch('/api/...')`.

### Entidades y Modelo Relacional Propuesto para MySQL:

1. **`usuarios`**: `id`, `username`, `password_hash` (bcrypt), `rol_id`, `barbero_id` (NULL si es admin), `activo`, `created_at`.
2. **`roles`**: `id`, `nombre` ('admin', 'barbero'), `descripcion`.
3. **`barberos`**: `id`, `nombre`, `telefono`, `email`, `especialidad`, `tasa_comision`, `activo`, `created_at`.
4. **`clientes`**: `id`, `nombre`, `telefono` (UNIQUE index), `email`, `total_visitas`, `notas`, `created_at`.
5. **`servicios`**: `id`, `codigo`, `nombre`, `categoria` ('Experiencia', 'Especialidad'), `precio`, `duracion_min`, `descripcion`, `activo`.
6. **`citas`**: `id`, `folio` (UNIQUE), `cliente_id`, `barbero_id`, `fecha`, `hora`, `estado` ('Pendiente', 'Confirmada', 'En atención', 'Completada', 'Cancelada', 'No asistió'), `origen`, `total`, `notas`, `created_at`.
7. **`citas_servicios`**: `cita_id`, `servicio_id`, `precio_unitario`.
8. **`ventas` (servicios realizados)**: `id`, `folio` (UNIQUE), `cita_id` (NULL si presencial sin cita), `cliente_id`, `barbero_id`, `corte_id` (NULL mientras turno abierto), `total`, `metodo_pago` ('Efectivo', 'Tarjeta', 'Transferencia'), `origen`, `fecha`, `hora`, `notas`, `created_at`.
9. **`cortes_caja`**: `id`, `folio` (UNIQUE), `barbero_id`, `periodo_inicio`, `periodo_fin`, `total_servicios`, `total_clientes`, `efectivo_esperado`, `tarjeta_total`, `transferencia_total`, `total_ingresos`, `efectivo_contado`, `diferencia`, `estado_diferencia` ('Cuadrada', 'Sobrante', 'Faltante'), `estado` ('Cerrado'), `notas`, `closed_at`.

---

## 🚀 Cómo Probar el Panel en el Navegador

1. Abre `admin.html` en tu navegador web preferido (o `index.html` y pulsa *"Acceso Staff"* en el pie de página).
2. Haz clic en el botón **"Cambiar Rol"** de la barra superior para alternar entre el usuario **Administrador** y los distintos **Barberos** (Mateo, Carlos, Diego).
3. Prueba registrar un cliente presencial sin cita desde la pestaña *"Cliente sin cita"*. Observa cómo el teléfono vacío impide el envío y muestra un mensaje de error visible.
4. Consulta el Dashboard para ver la actualización inmediata de los indicadores.
5. Inicia sesión como el barbero Mateo Silva, entra a *"Corte de Caja"*, introduce el monto de efectivo físico en el arqueo y confirma el cierre de turno. Comprueba que las ventas se sellan y no se pueden volver a cortar.
