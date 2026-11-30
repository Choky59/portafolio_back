import { readFileSync } from "fs";
import path from "path";
import { Circuito } from "../src/juego/compartido/tipos";
import { prepararPista, proyectar, puntoEnPista } from "../src/juego/compartido/pista";
import { PARAMETROS_FISICA, avanzarCarro, crearCarro } from "../src/juego/compartido/fisica";
import { crearMente, pensar } from "../src/juego/servidor/bots";
import { actualizarProgreso } from "../src/juego/servidor/reglas";
import { rng } from "./juego.utiles";

const DIR = path.join(__dirname, "..", "content", "juego");
const yecora: Circuito = JSON.parse(readFileSync(path.join(DIR, "circuitos", "yecora.json"), "utf8"));
const HZ = 30;

/**
 * Yécora es un 8: en el metro `paso.s` el camino pasa por un puente de madera por encima del tramo
 * del metro `paso.bajo`. Un bot maneja por cada tramo y se revisa que el de arriba suba al puente y
 * el de abajo pase por debajo, sin brincar al otro tramo ni chocar con el puente
 */
describe("Yécora's overpass", () => {
  const pista = prepararPista(yecora);
  const paso = yecora.pasos![0];
  const lejos = (a: number, b: number) => Math.min(Math.abs(a - b), pista.longitud - Math.abs(a - b));

  /** Un bot desde `desde` m de la vuelta por `segundos`: lo más alto que va cerca de `en`, y por dónde va */
  function manejar(desde: number, segundos: number, en: number) {
    const mente = { ...crearMente(rng(3)), carril: 0 };
    const carro = crearCarro(pista, desde, 0);
    const progreso = { vueltas: 0, s: desde };
    let alturaEnCruce = 0;
    let maximoLejos = 0;
    let tramos = 0;
    let pasoPorCruce = false;
    for (let t = 0; t < segundos * HZ; t++) {
      const ctrl = pensar(mente, carro, pista, t, HZ, false, rng(1), true, [], 0, []);
      avanzarCarro(carro, ctrl, PARAMETROS_FISICA, pista, 1 / HZ);
      const antes = progreso.s;
      actualizarProgreso(progreso, carro, pista);
      // El progreso nunca brinca al otro tramo: avanza de poco en poco
      tramos = Math.max(tramos, lejos(progreso.s, antes));
      maximoLejos = Math.max(maximoLejos, proyectar(pista, carro.x, carro.y, carro.indice).distancia);
      if (lejos(progreso.s, en) < 3) {
        pasoPorCruce = true;
        alturaEnCruce = Math.max(alturaEnCruce, carro.z);
      }
    }
    return { carro, progreso, alturaEnCruce, maximoLejos, tramos, pasoPorCruce };
  }

  it("is declared where the two stretches really cross", () => {
    const a = puntoEnPista(pista, paso.s);
    const b = puntoEnPista(pista, paso.bajo);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(3);
    // Casi en cruz: el de abajo pasa de lado a lado bajo la cubierta
    expect(Math.abs(Math.cos(a.angulo - b.angulo))).toBeLessThan(0.5);
  });

  it("over the bridge: the car climbs to the deck and comes back down on the road", () => {
    const r = manejar(paso.s - 90, 9, paso.s);
    expect(r.pasoPorCruce).toBe(true);
    expect(r.alturaEnCruce).toBeGreaterThan(paso.alto - 0.3);
    expect(r.tramos).toBeLessThan(5);
    expect(r.maximoLejos).toBeLessThan(pista.mitad + 1);
    expect(r.carro.z).toBe(0);
    expect(lejos(r.progreso.s, paso.s)).toBeGreaterThan(80);
  });

  it("under the bridge: the car stays on the ground and drives through", () => {
    const r = manejar(paso.bajo - 70, 7, paso.bajo);
    expect(r.pasoPorCruce).toBe(true);
    expect(r.alturaEnCruce).toBe(0);
    expect(r.tramos).toBeLessThan(5);
    expect(r.maximoLejos).toBeLessThan(pista.mitad + 1);
    expect(lejos(r.progreso.s, paso.bajo)).toBeGreaterThan(60);
  });

  it("a car put on the grid right at the crossing keeps to its own stretch", () => {
    for (const s of [paso.s, paso.bajo]) {
      const c = crearCarro(pista, s, 2);
      expect(lejos(proyectar(pista, c.x, c.y, c.indice).s, s)).toBeLessThan(1);
    }
  });

  it("a whole lap: the bots go around the 8 without falling off the bridge", () => {
    const r = manejar(0, 75, paso.s);
    expect(r.progreso.vueltas).toBeGreaterThanOrEqual(1);
    expect(r.tramos).toBeLessThan(5);
    expect(r.maximoLejos).toBeLessThan(pista.mitad + 1);
  });
});
