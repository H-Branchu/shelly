/// <reference types="vite/client" />

declare module "*.geojson" {
  const value: {
    type: "FeatureCollection";
    name?: string;
    features: Array<{
      type: "Feature";
      id?: string | number;
      geometry: {
        type: string;
        coordinates: unknown;
      };
      properties: Record<string, unknown>;
    }>;
  };
  export default value;
}
