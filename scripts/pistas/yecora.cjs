// Copa Nieve · Yécora: ~1 km y 2 carriles en un 8, con un puente de madera donde el camino pasa por
// encima de sí mismo (un paso a desnivel: circuito.pasos y las rampas con barandal del puente). El
// pueblito de la sierra: cabañas con humo, la capilla y el puesto de café de olla entre las eses
// del lado izquierdo, el bosque de pinos nevados en el lado derecho con un arroyo congelado, y la
// recta de la meta abajo, de oriente a poniente.
//
// Correr: npx tsc -p . && node scripts/pistas/yecora.cjs && node scripts/pistas/aplicar-copas.cjs
const c = require('./comun.cjs')

const ANCHO = 14
const random = c.azar(2026)

// El 8 (x → oriente, y → sur), en el sentido de la carrera. Se cruza en (0, 0): el tramo que va
// del suroeste al noreste (d1) pasa por el puente; el que va del sureste al noroeste (d2), debajo.
const FORMA = [
  // La recta de la meta, abajo del lóbulo derecho, hacia el poniente
  [150, 112], [100, 110], [66, 96],
  // d2: hacia el noroeste, por debajo del puente
  [44, 64], [20, 30], [-20, -30], [-44, -64],
  // El lóbulo izquierdo: arriba, las eses junto a la capilla y de regreso por abajo
  [-78, -88], [-124, -96], [-166, -80], [-192, -46], [-186, -8], [-158, 14], [-168, 46], [-150, 80], [-110, 92], [-72, 82],
  // d1: hacia el noreste, por el puente
  [-46, 60], [-20, 28], [20, -28], [46, -60],
  // El lóbulo derecho: arriba, la curva grande del bosque y bajando a la meta
  [78, -88], [124, -100], [176, -96], [222, -72], [246, -28], [248, 26], [232, 74], [198, 104],
]
const centro = c.aLargo(FORMA, 1000, ANCHO)

const circuito = {
  id: 'yecora',
  nombre: 'Yécora',
  terreno: 'nieve',
  centro,
  ancho: ANCHO,
  carriles: 2,
  limites: c.limitesDe(centro, 70),
  superficies: [],
  barrancos: [],
  muros: [],
  cajas: [],
  rampas: [],
  pasos: [],
  elevacion: [],
  decoracion: [],
}
let pista = c.prepararPista(circuito)

/* ------------------------------ El puente ------------------------------ */

// Dónde se cruzan: los dos metros de la vuelta que pasan más cerca del punto de cruce, uno
// subiendo hacia el noreste (el de arriba) y el otro hacia el noroeste (el de abajo)
const cruce = (() => {
  const escala = centro[0][0] / FORMA[0][0]
  const [cx, cy] = [0 * escala, 0 * escala]
  let arriba = null
  let abajo = null
  for (let s = 0; s < pista.longitud; s += 0.5) {
    const p = c.puntoEnPista(pista, s)
    const d = Math.hypot(p.x - cx, p.y - cy)
    // Hacia el noreste: x crece y y baja (ángulo negativo); hacia el noroeste, los dos bajan
    const haciaNoreste = Math.cos(p.angulo) > 0
    const mejor = haciaNoreste ? arriba : abajo
    if (!mejor || d < mejor.d) {
      if (haciaNoreste) arriba = { s, d }
      else abajo = { s, d }
    }
  }
  return { arriba: arriba.s, abajo: abajo.s }
})()

/** El puente: sube SUBIDA m, va plano CUBIERTA m sobre el otro tramo y baja SUBIDA m */
const PUENTE = { alto: 5.5, subida: 34, cubierta: 40, paso: 2.5 }
const largoPuente = PUENTE.subida * 2 + PUENTE.cubierta
const inicioPuente = cruce.arriba - largoPuente / 2
/** La altura de la cubierta a `d` m del principio del puente: curvas suaves al subir y al bajar */
function alturaPuente(d) {
  const suave = (t) => t * t * (3 - 2 * t)
  if (d <= 0 || d >= largoPuente) return 0
  if (d < PUENTE.subida) return PUENTE.alto * suave(d / PUENTE.subida)
  if (d > largoPuente - PUENTE.subida) return PUENTE.alto * suave((largoPuente - d) / PUENTE.subida)
  return PUENTE.alto
}
for (let d = 0; d < largoPuente - 0.01; d += PUENTE.paso) {
  // Cada tramo un poco más largo que el paso, para que no queden huecos entre uno y otro
  const largo = Math.min(PUENTE.paso + 0.4, largoPuente - d)
  const pie = c.puntoEnPista(pista, inicioPuente + d)
  const punta = c.puntoEnPista(pista, inicioPuente + d + largo)
  const angulo = Math.atan2(punta.y - pie.y, punta.x - pie.x)
  circuito.rampas.push({
    x: +pie.x.toFixed(2),
    y: +pie.y.toFixed(2),
    angulo: +angulo.toFixed(4),
    largo: +largo.toFixed(2),
    ancho: ANCHO,
    alto: +alturaPuente(d + largo).toFixed(2),
    ...(d > 0 ? { desde: +alturaPuente(d).toFixed(2) } : {}),
    estilo: 'madera',
    barandal: true,
  })
}
circuito.pasos.push({ s: Math.round(cruce.arriba), bajo: Math.round(cruce.abajo), largo: largoPuente, alto: PUENTE.alto })

/* ------------------------------ El lugar ------------------------------ */

const escala = centro[0][0] / FORMA[0][0]
const en = (x, y) => [c.r1(x * escala), c.r1(y * escala)]

// El arroyo congelado: serpentea por dentro del lóbulo derecho, entre el bosque y la curva grande
const arroyo = []
const orillaArroyo = (t, lado) => {
  const x = 150 + 50 * Math.sin(t * Math.PI) + 10 * Math.sin(t * 9)
  const y = -60 + 120 * t
  const ancho = 5 + 2 * Math.sin(t * 5)
  return en(x + lado * ancho, y)
}
for (let k = 0; k <= 24; k++) arroyo.push(orillaArroyo(k / 24, 1))
for (let k = 24; k >= 0; k--) arroyo.push(orillaArroyo(k / 24, -1))
circuito.superficies.push({ tipo: 'tierra', estilo: 'hielo', poligono: arroyo })

// La plaza del pueblo (tierra apisonada con nieve) entre las eses del lóbulo izquierdo
const plaza = []
for (let k = 0; k < 28; k++) {
  const a = (k / 28) * Math.PI * 2
  plaza.push(en(-112 + 28 * Math.cos(a) + 3 * Math.sin(a * 3), -18 + 22 * Math.sin(a)))
}
circuito.superficies.push({ tipo: 'tierra', estilo: 'plaza-nieve', poligono: plaza })

// Las montañas: lomas nevadas alrededor, lejos del camino
const { x: X, y: Y, ancho: W, alto: H } = circuito.limites
for (const [fx, fy, radio, altura] of [
  [0.08, 0.06, 70, 26], [0.35, -0.02, 60, 18], [0.62, 0.02, 75, 30], [0.93, 0.1, 70, 24],
  [1.02, 0.55, 60, 20], [0.95, 0.98, 65, 22], [0.55, 1.03, 55, 16], [0.15, 1.0, 65, 22], [-0.02, 0.55, 60, 24],
]) {
  const x = X + fx * W
  const y = Y + fy * H
  // Que no suba el camino: el radio no llega a 12 m de la orilla
  const libreHasta = c.proyectar(pista, x, y).distancia - pista.mitad - 12
  if (libreHasta > 25) circuito.elevacion.push({ x: c.r1(x), y: c.r1(y), radio: Math.round(Math.min(radio, libreHasta)), altura })
}

// Cajas de items: una fila en la recta de la meta, otra en cada lóbulo y otra antes del puente
pista = c.prepararPista(circuito)
const lejosDelPuente = (s) => Math.min(...[cruce.arriba, cruce.abajo].map((t) => Math.min(Math.abs(s - t), pista.longitud - Math.abs(s - t)))) > largoPuente / 2 + 20
const filas = [60, pista.longitud * 0.3, pista.longitud * 0.55, pista.longitud * 0.82].map(Math.round).filter(lejosDelPuente)
circuito.cajas = c.filasDeCajas(pista, filas, 3)

// El pueblo: la capilla y el café en la plaza, cabañas alrededor del lóbulo izquierdo
const decoracion = circuito.decoracion
const poner = (tipo, x, y, extra = {}) => {
  const [px, py] = en(x, y)
  decoracion.push({ tipo, x: px, y: py, ...extra })
}
poner('capilla', -112, -28, { rotacion: 0, escala: 1 })
poner('puesto-cafe', -96, -4, { rotacion: -0.5, escala: 1 })
poner('guirnalda', -120, 0, { rotacion: 0.15 })
poner('guirnalda', -104, -40, { rotacion: -0.2 })
poner('muneco-nieve', -132, -6, { rotacion: 0.6 })
for (const [x, y, r] of [[-218, -100, 0.4], [-234, -50, 1.4], [-232, 20, 1.6], [-208, 92, 2.4], [-150, 126, 3.0], [-96, -130, -0.2], [-150, -132, 0.1], [-40, -120, -0.4]]) {
  poner('cabana', x, y, { rotacion: r, escala: +(0.9 + random() * 0.25).toFixed(2) })
}
for (const [x, y, r] of [[280, 140, -2.6], [290, -110, -0.8], [20, 148, 3.1]]) poner('cabana', x, y, { rotacion: r, escala: 1 })

// Montones de nieve a la orilla del camino, de vez en cuando
pista = c.prepararPista(circuito)
for (let k = 0; k < 46; k++) {
  const s = (k / 46) * pista.longitud + random() * 8
  const lado = k % 2 ? 1 : -1
  const p = c.puntoEnPista(pista, s, lado * (pista.mitad + 3 + random() * 2))
  if (c.libre(circuito, pista, p.x, p.y, { delCamino: 2, entreSi: 5 }) && lejosDelPuente(s)) {
    decoracion.push({ tipo: 'monton-nieve', x: c.r1(p.x), y: c.r1(p.y), escala: +(0.8 + random() * 0.6).toFixed(2) })
  }
}

// El bosque: muchos pinos dentro del lóbulo derecho y en la orilla del mundo, menos en el pueblo
const dentroDerecho = (x, y) => c.dentroDe(FORMA.slice(19).concat(FORMA.slice(0, 5)).map(([a, b]) => [a * escala, b * escala]), x, y)
const plazaLibre = (x, y) => !c.dentroDe(plaza, x, y) && Math.hypot(x - -112 * escala, y - -18 * escala) > 42 * escala
let pinos = 0
for (let i = 0; i < 20000 && pinos < 300; i++) {
  const x = X + 6 + random() * (W - 12)
  const y = Y + 6 + random() * (H - 12)
  const enBosque = dentroDerecho(x, y) || x < X + 45 || x > X + W - 45 || y < Y + 40 || y > Y + H - 40
  if (!enBosque && random() < 0.8) continue
  if (!plazaLibre(x, y) || c.dentroDe(arroyo, x, y)) continue
  if (!c.libre(circuito, pista, x, y, { delCamino: 7, entreSi: 5 })) continue
  pinos++
  decoracion.push({ tipo: 'pino-nevado', x: c.r1(x), y: c.r1(y), escala: +(0.75 + random() * 0.6).toFixed(2) })
}
c.regar(circuito, pista, random, [['piedra', 10, 0.6, 1.1]], { delCamino: 8, entreSi: 8 })

c.escribir(circuito)
console.log(`yecora: el puente cruza en el metro ${circuito.pasos[0].s} (arriba) y ${circuito.pasos[0].bajo} (abajo), ${circuito.rampas.length} tramos`)
