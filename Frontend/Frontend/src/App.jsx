import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TIPOS_CITA = [
  { value: 'ENTREGA', label: 'Entrega de producto', detail: 'Ingreso de mercancía a la zona franca.' },
  { value: 'RECOJO', label: 'Recojo de producto', detail: 'Retiro de mercancía desde la zona franca.' },
  { value: 'IMPORTACION', label: 'Importación', detail: 'Recepción de mercancía importada.' },
  { value: 'DEVOLUCION', label: 'Devolución', detail: 'Retorno de productos o mercancía.' },
]

const nextBusinessDay = () => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const initialForm = () => ({
  tipoCita: 'ENTREGA', fecha: nextBusinessDay(), hora: '', nombreProveedor: '', nit: '', numeroOrdenCompra: '',
  nombreResponsable: '', email: '', telefono: '', tipoTransporte: 'TRANSPORTADORA', nombreTransportadora: '',
  numeroGuia: '', conductorNombre: '', conductorCedula: '', placaVehiculo: '',
})

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) throw new Error(body.message || `No fue posible completar la solicitud (${response.status}).`)
  return body.data ?? body
}

function App() {
  const [form, setForm] = useState(initialForm)
  const [slots, setSlots] = useState([])
  const [availability, setAvailability] = useState('idle')
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0)

  const selectedType = useMemo(() => TIPOS_CITA.find((item) => item.value === form.tipoCita), [form.tipoCita])

  useEffect(() => {
    let active = true
    setSlots([])
    setForm((current) => ({ ...current, hora: '' }))
    setAvailability('loading')
    apiRequest(`/api/horarios/disponibles/${form.tipoCita}/${form.fecha}`)
      .then((data) => {
        if (!active) return
        setSlots(data.horariosDisponibles || [])
        setAvailability('ready')
      })
      .catch(() => {
        if (!active) return
        setAvailability('offline')
      })
    return () => { active = false }
  }, [form.tipoCita, form.fecha, availabilityRefresh])

  const update = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    if (notice) setNotice(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.hora) {
      setNotice({ type: 'error', text: 'Elige uno de los horarios disponibles para continuar.' })
      return
    }
    setSubmitting(true)
    setNotice(null)
    const transporte = form.tipoTransporte === 'TRANSPORTADORA'
      ? { tipoTransporte: form.tipoTransporte, nombreTransportadora: form.nombreTransportadora, numeroGuia: form.numeroGuia }
      : { tipoTransporte: form.tipoTransporte, conductorNombre: form.conductorNombre, conductorCedula: form.conductorCedula, placaVehiculo: form.placaVehiculo }
    const payload = {
      tipoCita: form.tipoCita,
      proveedor: {
        nombreProveedor: form.nombreProveedor,
        nit: form.nit,
        numeroOrdenCompra: form.numeroOrdenCompra,
        responsable: { nombre: form.nombreResponsable, email: form.email, telefono: form.telefono },
      },
      transporte,
      fechaHora: `${form.fecha}T${form.hora}:00`,
    }
    try {
      const appointment = await apiRequest('/api/citas', { method: 'POST', body: JSON.stringify(payload) })
      setNotice({ type: 'success', text: `Solicitud recibida. Tu número de cita es ${appointment.id || 'confirmado'}. Guarda este dato para consultar el estado con el equipo de atención.` })
      setForm(initialForm())
      setAvailabilityRefresh((current) => current + 1)
      document.getElementById('solicitar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (error) {
      const message = error instanceof TypeError
        ? `No hay conexión con el servicio. Inicia el backend en http://localhost:8080 o configura VITE_API_BASE_URL. Detalle: ${error.message}`
        : error.message
      setNotice({ type: 'error', text: message || 'No fue posible enviar la solicitud.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Citas Fácil, inicio">
          <span className="brand-mark"><CalendarIcon /></span>
          <span>Citas<span className="brand-light">Fácil</span><small>GESTIÓN DE INGRESO</small></span>
        </a>
        <button className="menu-toggle" aria-label="Abrir menú" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
        <nav className={menuOpen ? 'nav-open' : ''}>
          <a href="#servicios" onClick={() => setMenuOpen(false)}>Servicios</a>
          <a href="#proceso" onClick={() => setMenuOpen(false)}>Cómo funciona</a>
          <a href="#demostracion" onClick={() => setMenuOpen(false)}>Demostración</a>
          <a className="nav-cta" href="#solicitar" onClick={() => setMenuOpen(false)}>Solicitar cita <span>↗</span></a>
        </nav>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> PORTAL DE AGENDAMIENTO</div>
            <h1>Tu ingreso,<br />a tiempo y <em>sin filas.</em></h1>
            <p className="hero-lede">Agenda en línea la entrega, el recojo o la importación de mercancía. Elige el horario que mejor se ajuste a tu operación.</p>
            <div className="hero-actions"><a href="#solicitar" className="button button-primary">Agendar una cita <span>↗</span></a><a href="#proceso" className="text-link">Conoce el proceso <span>↓</span></a></div>
            <div className="hero-note"><span className="avatar-stack"><i>✓</i><i>24</i><i>7</i></span><span>Gestión sencilla, atención organizada</span></div>
          </div>
          <div className="hero-art" aria-label="Ilustración de una operación logística organizada">
            <div className="art-grid" />
            <div className="sun-orb" />
            <div className="warehouse"><div className="warehouse-roof"/><div className="warehouse-body"><div className="warehouse-sign">CENTRO LOGÍSTICO</div><div className="warehouse-door"/><div className="warehouse-door second"/><div className="warehouse-window"/></div></div>
            <div className="box box-one"/><div className="box box-two"/><div className="box box-three"/>
            <div className="truck"><div className="truck-cargo"><span>CF</span></div><div className="truck-cab"/><i/><i/></div>
            <div className="floating-card"><span className="check-circle">✓</span><span><b>Agenda confirmada</b><small>Todo listo para tu operación</small></span></div>
            <div className="art-caption">LOGÍSTICA EN ORDEN <span>·</span> OPERACIONES PUNTUALES</div>
          </div>
          <div className="hero-bottom"><span>01 / 04 — GESTIÓN DE CITAS</span><span className="scroll-indicator">DESLIZA PARA EXPLORAR <b>↓</b></span></div>
        </section>

        <section className="service-strip" id="servicios">
          <div className="strip-heading"><span className="section-kicker">UNA SOLA PLATAFORMA</span><h2>Tu operación,<br />en buenas manos.</h2><p>Coordina tus movimientos de mercancía con información clara desde el primer paso.</p></div>
          {TIPOS_CITA.map((tipo, index) => <article className="service-card" key={tipo.value}><span className="service-number">0{index + 1}</span><span className="service-icon">{['↗', '↙', '◎', '↻'][index]}</span><h3>{tipo.label}</h3><p>{tipo.detail}</p><a href="#solicitar" aria-label={`Agendar ${tipo.label}`}>Agendar <span>→</span></a></article>)}
        </section>

        <section className="booking-section" id="solicitar">
          <div className="booking-intro"><span className="section-kicker">AGENDA EN MINUTOS</span><h2>Empecemos con<br /><em>tu solicitud.</em></h2><p>Completa los datos de tu operación. Al enviar, recibirás el número de seguimiento de tu cita.</p><div className="booking-help"><span>¿Necesitas ayuda?</span><b>Prepara tu NIT y orden de compra</b><small>También necesitarás los datos del responsable y del transporte.</small></div></div>
          <form className="booking-form" onSubmit={submit}>
            <div className="form-heading"><div><span className="form-step">PASO 01 — 03</span><h3>Datos de la operación</h3></div><span className="required-note">* Campos obligatorios</span></div>
            <label className="field"><span>Tipo de operación <b>*</b></span><select name="tipoCita" value={form.tipoCita} onChange={update}>{TIPOS_CITA.map((tipo) => <option value={tipo.value} key={tipo.value}>{tipo.label}</option>)}</select><small>{selectedType?.detail}</small></label>
            <div className="field-row"><label className="field"><span>Fecha deseada <b>*</b></span><input name="fecha" type="date" min={nextBusinessDay()} value={form.fecha} onChange={update} required /></label><label className="field"><span>Horario disponible <b>*</b></span><select name="hora" value={form.hora} onChange={update} required disabled={availability !== 'ready' || !slots.length}><option value="">{availability === 'loading' ? 'Consultando horarios…' : availability === 'offline' ? 'Servicio temporalmente desconectado' : slots.length ? 'Selecciona un horario' : 'No hay horarios para esta fecha'}</option>{slots.map((slot) => <option key={slot.hora} value={`${String(slot.hora).padStart(2, '0')}:00`}>{slot.horaFormateada}</option>)}</select>{availability === 'offline' && <small className="field-error">No fue posible consultar la disponibilidad. Verifica la conexión con el sistema.</small>}</label></div>
            <div className="form-divider"><span>INFORMACIÓN DEL PROVEEDOR</span></div>
            <label className="field"><span>Nombre o razón social <b>*</b></span><input name="nombreProveedor" value={form.nombreProveedor} onChange={update} maxLength="200" placeholder="Ej. Distribuciones del Caribe S.A.S." required /></label>
            <div className="field-row"><label className="field"><span>NIT <b>*</b></span><input name="nit" value={form.nit} onChange={update} maxLength="50" placeholder="Número de identificación" required /></label><label className="field"><span>Número de orden de compra <b>*</b></span><input name="numeroOrdenCompra" value={form.numeroOrdenCompra} onChange={update} maxLength="100" placeholder="Ej. OC-2026-001" required /></label></div>
            <div className="form-divider"><span>PERSONA RESPONSABLE</span></div>
            <div className="field-row"><label className="field"><span>Nombre completo <b>*</b></span><input name="nombreResponsable" value={form.nombreResponsable} onChange={update} maxLength="100" placeholder="Nombre y apellido" required /></label><label className="field"><span>Teléfono <b>*</b></span><input name="telefono" type="tel" value={form.telefono} onChange={update} maxLength="20" placeholder="+57 300 000 0000" required /></label></div>
            <label className="field"><span>Correo electrónico <b>*</b></span><input name="email" type="email" value={form.email} onChange={update} maxLength="100" placeholder="nombre@empresa.com" required /></label>
            <div className="form-divider"><span>DATOS DEL TRANSPORTE</span></div>
            <label className="field"><span>Modalidad de transporte <b>*</b></span><select name="tipoTransporte" value={form.tipoTransporte} onChange={update}><option value="TRANSPORTADORA">Transportadora</option><option value="PARTICULAR">Vehículo particular</option></select></label>
            {form.tipoTransporte === 'TRANSPORTADORA' ? <div className="field-row"><label className="field"><span>Nombre de transportadora <b>*</b></span><input name="nombreTransportadora" value={form.nombreTransportadora} onChange={update} maxLength="200" placeholder="Empresa de transporte" required /></label><label className="field"><span>Número de guía <b>*</b></span><input name="numeroGuia" value={form.numeroGuia} onChange={update} maxLength="100" placeholder="Número de seguimiento" required /></label></div> : <><div className="field-row"><label className="field"><span>Nombre del conductor <b>*</b></span><input name="conductorNombre" value={form.conductorNombre} onChange={update} maxLength="100" required /></label><label className="field"><span>Cédula del conductor <b>*</b></span><input name="conductorCedula" value={form.conductorCedula} onChange={update} maxLength="20" required /></label></div><label className="field"><span>Placa del vehículo <b>*</b></span><input name="placaVehiculo" value={form.placaVehiculo} onChange={update} maxLength="10" placeholder="ABC 123" required /></label></>}
            {notice && <div className={`form-notice ${notice.type}`} role="status">{notice.type === 'success' ? '✓' : '!'} <span>{notice.text}</span></div>}
            <div className="form-footer"><span>Al continuar, confirmas que los datos son correctos.</span><button type="submit" className="button button-primary" disabled={submitting || availability === 'offline'}>{submitting ? 'Enviando solicitud…' : 'Solicitar mi cita'} <span>↗</span></button></div>
          </form>
        </section>

        <section className="process-section" id="proceso"><div className="process-title"><span className="section-kicker">SENCILLO DE PRINCIPIO A FIN</span><h2>Así de fácil es<br /><em>poner todo en marcha.</em></h2></div><div className="process-steps"><article><span>01</span><div className="step-icon">▤</div><h3>Completa tu solicitud</h3><p>Cuéntanos qué operación necesitas y quién estará a cargo.</p></article><article><span>02</span><div className="step-icon">◷</div><h3>Elige tu horario</h3><p>Consulta en tiempo real las fechas y horas disponibles.</p></article><article><span>03</span><div className="step-icon">✓</div><h3>Recibe tu confirmación</h3><p>Guarda tu número de cita y mantente atento a las novedades.</p></article></div></section>

        <section className="demo-section" id="demostracion"><div className="demo-copy"><span className="section-kicker">CONOCE LA PLATAFORMA</span><h2>Una mirada rápida<br />a <em>Citas Fácil.</em></h2><p>En esta demostración podrás ver cómo registrar una operación y elegir un horario disponible.</p></div><div className="demo-frame">{import.meta.env.VITE_DEMO_VIDEO_URL ? <iframe src={import.meta.env.VITE_DEMO_VIDEO_URL} title="Demostración de Citas Fácil" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /> : <div className="demo-placeholder"><span className="play-button">▶</span><b>Video de demostración</b><small>Agrega el enlace del video en la configuración del proyecto para mostrarlo aquí.</small></div>}</div></section>
      </main>
      <footer className="site-footer"><a className="brand footer-brand" href="#inicio"><span className="brand-mark"><CalendarIcon /></span><span>Citas<span className="brand-light">Fácil</span><small>GESTIÓN DE INGRESO</small></span></a><span>Organiza tus operaciones, paso a paso.</span><span>© {new Date().getFullYear()} Citas Fácil</span></footer>
    </>
  )
}

function CalendarIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.8"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg> }

export default App
