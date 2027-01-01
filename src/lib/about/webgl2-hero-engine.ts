export { createWebGL2HeroEngine, startHeroPrograms } from './webgl2/engine';
export { whenProgramsReady } from './webgl2/gl-program';
export type {
  EngineerOrbitSpec,
  HeroNodeAnchor,
  HeroNodeId,
  HeroRenderMode,
  HeroTelemetrySnapshot,
  IHeroEngine,
  PacketSeed,
} from './webgl2/scene-spec';
export {
  computeEngineerPositions,
  createPacketSeeds,
  evaluateBusPacketPosition,
  HERO_CORE_POS,
  HERO_CORE_RADIUS,
  HERO_ENGINEER_NODE_RADIUS,
  HERO_ENGINEER_ORBIT_RADIUS,
  HERO_ENGINEERS,
  HERO_FLOOR_Y,
  HERO_STACK_RINGS,
} from './webgl2/scene-spec';
