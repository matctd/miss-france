// Fiches des 31 candidates Miss France 2027.
// Source : Wikipédia « Miss France 2027 » (tableau des candidatures régionales) :
// région, nom complet, âge au moment des élections régionales, taille.
// Les clés correspondent exactement aux régions de DEFAULT_CANDIDATES (lib/candidates.ts).

export const FAVORITE_LIMIT = 3;

export type MissInfo = {
  name: string;
  age: number;
  height: string;
};

export const MISSES: Record<string, MissInfo> = {
  'Alsace': { name: 'Chiara Blazevic', age: 24, height: '1,76 m' },
  'Aquitaine': { name: 'Solène Videau', age: 22, height: '1,73 m' },
  'Auvergne': { name: 'Lina Berthelier', age: 24, height: '1,73 m' },
  'Bourgogne': { name: 'Ilona Perrot', age: 23, height: '1,76 m' },
  'Bretagne': { name: 'Margot Ferré-Bernard', age: 20, height: '1,71 m' },
  'Centre-Val de Loire': { name: 'Justine Bourrelier', age: 25, height: '1,76 m' },
  'Champagne-Ardenne': { name: 'Céline Leduc', age: 23, height: '1,83 m' },
  'Corse': { name: 'Satine Nomary', age: 19, height: '1,76 m' },
  "Côte d'Azur": { name: 'May Haoues', age: 19, height: '1,74 m' },
  'Franche-Comté': { name: 'Emma Ninot', age: 21, height: '1,73 m' },
  'Guadeloupe': { name: 'Julia Désirée', age: 20, height: '1,81 m' },
  'Guyane': { name: 'Sandra Justine', age: 23, height: '1,77 m' },
  'Île-de-France': { name: 'Camilla Alash', age: 23, height: '1,81 m' },
  'Languedoc': { name: 'Candice Gauch', age: 29, height: '1,77 m' },
  'Limousin': { name: 'Élise Escuriol', age: 22, height: '1,74 m' },
  'Lorraine': { name: 'Léane Froment', age: 21, height: '1,72 m' },
  'Martinique': { name: 'Maureen-Alycia Lucéa-Merlin', age: 24, height: '1,76 m' },
  'Mayotte': { name: 'Emma Saïd Issouf', age: 24, height: '1,76 m' },
  'Midi-Pyrénées': { name: 'Carla Rachail', age: 23, height: '1,74 m' },
  'Nord-Pas-de-Calais': { name: 'Shana Mendes', age: 18, height: '1,75 m' },
  'Normandie': { name: 'Pauline Gourlez', age: 21, height: '1,71 m' },
  'Nouvelle-Calédonie': { name: 'Lana Prost', age: 17, height: '1,75 m' },
  'Pays de la Loire': { name: 'Maëlle Hamon', age: 23, height: '1,72 m' },
  'Picardie': { name: 'Marie Villez', age: 26, height: '1,73 m' },
  'Poitou-Charentes': { name: 'Mandy Goudal', age: 38, height: '1,74 m' },
  'Provence': { name: 'Ophélie Vitalbo', age: 27, height: '1,71 m' },
  'Réunion': { name: 'Laetitia Roguet', age: 20, height: '1,72 m' },
  'Rhône-Alpes': { name: 'Julia Grid-Costantino', age: 23, height: '1,74 m' },
  'Roussillon': { name: 'Juliette Gauthier', age: 22, height: '1,74 m' },
  'Saint-Martin et Saint-Barthélemy': { name: 'Naïla Parotte', age: 22, height: '1,82 m' },
  'Tahiti': { name: 'Leia Diard', age: 22, height: '1,72 m' },
};
