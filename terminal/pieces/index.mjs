// The terminal catalogue: every piece is a port of an AsciiUI animation (MIT).
import globe from "./globe.mjs";
import starfield from "./starfield.mjs";
import matrixRain from "./matrix-rain.mjs";
import pulseWave from "./pulse-wave.mjs";
import torusKnot from "./torus-knot.mjs";
import terrainWave from "./terrain-wave.mjs";
import auroraRibbon from "./aurora-ribbon.mjs";
import solarEclipse from "./solar-eclipse.mjs";
import orbitLoader from "./orbit-loader.mjs";

export const PIECES = [globe, starfield, matrixRain, pulseWave, torusKnot, terrainWave, auroraRibbon, solarEclipse, orbitLoader];
export const PIECE_MAP = Object.fromEntries(PIECES.map((p) => [p.slug, p]));