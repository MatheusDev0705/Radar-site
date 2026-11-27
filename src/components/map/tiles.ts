/**
 * Provedor das imagens do mapa. Troque aqui se o uso crescer.
 * Política do OSM: https://operations.osmfoundation.org/policies/tiles/
 */
export const TILES = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</a>',
  maxZoom: 19,
};
