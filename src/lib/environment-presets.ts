import type { SceneEnvironment } from "../types/project";

export interface EnvironmentPreset {
  id: string;
  label: string;
  environment: SceneEnvironment;
}

export const ENVIRONMENT_PRESETS: EnvironmentPreset[] = [
  {
    id: "studio",
    label: "Studio neutral",
    environment: {
      backgroundColor: "#11151b",
      ambientIntensity: 0.72,
      sunIntensity: 2.1,
      fogEnabled: false,
      fogColor: "#11151b",
      fogNear: 10,
      fogFar: 80,
    },
  },
  {
    id: "sunset",
    label: "Warm sunset",
    environment: {
      backgroundColor: "#d58d6b",
      ambientIntensity: 0.55,
      sunIntensity: 1.6,
      fogEnabled: true,
      fogColor: "#e8a487",
      fogNear: 15,
      fogFar: 120,
    },
  },
  {
    id: "overcast",
    label: "Overcast",
    environment: {
      backgroundColor: "#8296a3",
      ambientIntensity: 1.2,
      sunIntensity: 0.8,
      fogEnabled: true,
      fogColor: "#9daeb8",
      fogNear: 30,
      fogFar: 150,
    },
  },
  {
    id: "night",
    label: "Night",
    environment: {
      backgroundColor: "#0b1220",
      ambientIntensity: 0.18,
      sunIntensity: 0.25,
      fogEnabled: true,
      fogColor: "#101a2d",
      fogNear: 8,
      fogFar: 70,
    },
  },
];

export function findEnvironmentPreset(environment: SceneEnvironment): EnvironmentPreset | undefined {
  return ENVIRONMENT_PRESETS.find((preset) =>
    Object.entries(preset.environment).every(([key, value]) =>
      environment[key as keyof SceneEnvironment] === value,
    ),
  );
}
