// The build of MapLibre that loads its worker from a file of its own, which Metro can bundle.
declare module 'maplibre-gl/dist/maplibre-gl-csp' {
  const maplibregl: typeof import('maplibre-gl');
  export default maplibregl;
}

declare module 'maplibre-gl/dist/maplibre-gl.css';
