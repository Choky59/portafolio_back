import { readFileSync } from "fs";
import path from "path";
import { Circuito, Item } from "../src/juego/compartido/tipos";
import { Sala } from "../src/juego/servidor/salas";
import { crearCarro } from "../src/juego/compartido/fisica";
import { puntoEnPista } from "../src/juego/compartido/pista";
import { desempacarCarro, empacarCarro } from "../src/juego/compartido/protocolo";

const DIR = path.join(__dirname, "..", "content", "juego");
const base: Circuito = JSON.parse(readFileSync(path.join(DIR, "circuitos", "prueba.json"), "utf8"));
const ITEMS: Item[] = JSON.parse(readFileSync(path.join(DIR, "items.json"), "utf8"));
const HZ = 30;
const NIEVE = ["bola-de-nieve", "placa-de-hielo", "mono-de-nieve", "quitanieves", "cadenas", "cafe-de-olla", "ventisca"];
const indice = (id: string) => ITEMS.findIndex((i) => i.id === id);

/** A room on the test circuit with A at s = 20 and B far ahead at s = 120, both stopped */
function nuevaSala() {
  const sala = new Sala("HMO-3333", { ...base, cajas: [] }, HZ, 5, ITEMS, () => 0.3);
  for (const [i, id] of ["a", "b"].entries()) sala.agregar(id, { nombre: id.toUpperCase(), color: ["rojo", "azul"][i] });
  const j = (id: string) => sala.jugadores.get(id)!;
  j("a").carro = crearCarro(sala.pista, 20);
  j("b").carro = crearCarro(sala.pista, 120);
  sala.paso();
  return { sala, j };
}

let seq = 0;
const seqs = new Map<string, number>();
beforeEach(() => {
  seq = 0;
  seqs.clear();
});

function usar(sala: Sala, idItem: string, quien = "a") {
  sala.jugadores.get(quien)!.item = indice(idItem);
  sala.recibirControles(quien, { seq: ++seq, giro: 0, acel: 0, freno: 0, mano: false, item: true });
  sala.paso();
}

/** A drives straight at full throttle (B sends controls without moving); `cada` runs after each tick */
function correr(sala: Sala, n: number, cada: () => void = () => {}) {
  for (let t = 0; t < n; t++) {
    for (const id of ["a", "b"]) {
      const s = (seqs.get(id) ?? 1000) + 1;
      seqs.set(id, s);
      sala.recibirControles(id, { seq: s, giro: 0, acel: id === "a" ? 1 : 0, freno: 0, mano: false, item: false });
    }
    sala.paso();
    cada();
  }
}

/** A trap of B's, `s` m into the lap, across the road (like it was dropped by B) */
function trampa(sala: Sala, idItem: string, s: number) {
  const p = puntoEnPista(sala.pista, s);
  sala.soltar({ item: indice(idItem), dueno: "b", x: p.x, y: p.y, angulo: p.angulo, vx: 0, vy: 0, vida: Infinity, objetivo: null });
}
const hay = (sala: Sala, idItem: string) => sala.entidades.some((e) => ITEMS[e.item].id === idItem);

describe("Copa Nieve items", () => {
  const copas: { id: string; items?: string[]; espectador?: string }[] = JSON.parse(readFileSync(path.join(DIR, "copas.json"), "utf8"));

  it("the cup has its 7 items, each with its own mechanic, and the avalanche for the spectators", () => {
    const nieve = copas.find((c) => c.id === "nieve")!;
    expect(nieve.items).toEqual(NIEVE);
    expect(nieve.espectador).toBe("avalancha");
    for (const id of NIEVE) expect(ITEMS[indice(id)]).toMatchObject({ copa: "nieve" });
    expect(new Set(NIEVE.map((id) => ITEMS[indice(id)].mecanica)).size).toBe(NIEVE.length);
    // The avalanche falls like a meteor and leaves a heap of snow that only deflects
    expect(ITEMS[indice("avalancha")]).toMatchObject({ mecanica: "meteorito", deja: "monton-de-nieve" });
    expect(ITEMS[indice("monton-de-nieve")]).toMatchObject({ mecanica: "mina", soloRonda: true });
  });

  it("placa de hielo: whoever drives over it skids", () => {
    const { sala, j } = nuevaSala();
    trampa(sala, "placa-de-hielo", 32);
    let resbalo = 0;
    correr(sala, 45, () => (resbalo = Math.max(resbalo, j("a").carro.resbalon)));
    expect(resbalo).toBeGreaterThan(0);
  });

  it("cadenas: for 6 s the ice doesn't make you skid", () => {
    const { sala, j } = nuevaSala();
    usar(sala, "cadenas");
    expect(j("a").carro.cadenas).toBeGreaterThan(5 * HZ);
    trampa(sala, "placa-de-hielo", 32);
    let resbalo = 0;
    correr(sala, 45, () => (resbalo = Math.max(resbalo, j("a").carro.resbalon)));
    expect(resbalo).toBe(0);
    // And it travels in the snapshot (the browser predicts the same grip)
    const r = empacarCarro("a", j("a").carro, 1, true, -1);
    expect(desempacarCarro(r).estado.cadenas).toBe(j("a").carro.cadenas);
  });

  it("mono de nieve: the first car to hit it stops dead and breaks it", () => {
    const { sala, j } = nuevaSala();
    trampa(sala, "mono-de-nieve", 32);
    let maxima = 0;
    let rota = false;
    correr(sala, 45, () => {
      const v = Math.hypot(j("a").carro.vx, j("a").carro.vy);
      if (!rota && !hay(sala, "mono-de-nieve")) {
        rota = true;
        // Right after the hit, much slower than it was going
        expect(v).toBeLessThan(maxima * 0.5);
      }
      maxima = Math.max(maxima, v);
    });
    expect(rota).toBe(true);
  });

  it("café de olla: clears what's bad, bounces hits and melts the ice it touches", () => {
    const { sala, j } = nuevaSala();
    Object.assign(j("a").carro, { aturdido: 50, resbalon: 50 });
    usar(sala, "cafe-de-olla");
    expect(j("a").carro).toMatchObject({ aturdido: 0, resbalon: 0 });
    expect(j("a").carro.escudo).toBeGreaterThan(3 * HZ);
    trampa(sala, "placa-de-hielo", 32);
    let resbalo = 0;
    correr(sala, 45, () => (resbalo = Math.max(resbalo, j("a").carro.resbalon)));
    expect(resbalo).toBe(0);
    expect(hay(sala, "placa-de-hielo")).toBe(false);
  });

  it("quitanieves and ventisca reuse the desert's turbo and cloud", () => {
    const { sala, j } = nuevaSala();
    usar(sala, "quitanieves");
    expect(j("a").carro.turbo).toBeGreaterThan(2 * HZ);
    const otra = nuevaSala().sala;
    usar(otra, "ventisca");
    expect(hay(otra, "ventisca")).toBe(true);
  });

  it("bola de nieve: rolls after the rival ahead and spins them", () => {
    const { sala, j } = nuevaSala();
    j("b").carro = crearCarro(sala.pista, 60);
    usar(sala, "bola-de-nieve");
    expect(hay(sala, "bola-de-nieve")).toBe(true);
    let aturdido = 0;
    correr(sala, 3 * HZ, () => (aturdido = Math.max(aturdido, j("b").carro.aturdido)));
    expect(aturdido).toBeGreaterThan(0);
  });
});
