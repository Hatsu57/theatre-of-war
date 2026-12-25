// Named campaign routes drawn when their war is selected, in addition to the automatic
// date-ordered arcs that link every battle of the selected war.
// Waypoints are [lon, lat, label?].

export const CAMPAIGNS = [
  {
    id: 'napoleon-1812',
    name: 'Napoleon’s invasion of Russia, 1812',
    war: 'French invasion of Russia',
    alsoFor: ['War of the Sixth Coalition', 'War of the Third Coalition', 'War of the Fourth Coalition', 'War of the Fifth Coalition'],
    start: 1812.45, end: 1812.96,
    legs: [
      { label: 'Advance', color: '#5B8DEF', points: [[23.9, 54.9, 'Crossing of the Niemen (24 June)'], [25.3, 54.7, 'Vilna'], [30.2, 55.2, 'Vitebsk'], [32.05, 54.78, 'Smolensk'], [35.82, 55.52, 'Borodino'], [37.62, 55.75, 'Moscow (14 Sept)']] },
      { label: 'Retreat', color: '#E63946', points: [[37.62, 55.75, 'Moscow (19 Oct)'], [36.53, 55.0, 'Maloyaroslavets'], [35.3, 55.2, 'Vyazma'], [32.05, 54.78, 'Smolensk'], [30.4, 54.5, 'Krasnoi'], [28.4, 54.3, 'Berezina (26–29 Nov)'], [25.3, 54.7, 'Vilna'], [23.9, 54.9, 'Kovno (Dec)']] },
    ],
  },
  {
    id: 'harold-william-1066',
    name: 'Harald Hardrada and William, 1066',
    war: 'Norman Conquest of England',
    alsoFor: ['Norwegian invasion of England (1066)'],
    start: 1066.6, end: 1066.95,
    legs: [
      { label: 'Harold’s march north and south', color: '#E63946', points: [[-0.12, 51.5, 'London'], [-1.08, 53.96, 'York'], [-0.91, 53.99, 'Stamford Bridge (25 Sept)'], [-0.12, 51.5, 'London'], [0.49, 50.91, 'Hastings (14 Oct)']] },
      { label: 'William’s landing', color: '#5B8DEF', points: [[0.2, 50.15, 'Saint-Valery-sur-Somme'], [0.33, 50.82, 'Pevensey (28 Sept)'], [0.49, 50.91, 'Hastings']] },
    ],
  },
  {
    id: 'edward-1346',
    name: 'Edward III’s chevauchée, 1346',
    war: 'Hundred Years’ War',
    start: 1346.5, end: 1347.6,
    legs: [
      { label: 'Crécy campaign', color: '#4FB3A9', points: [[-1.33, 49.6, 'Saint-Vaast-la-Hougue (12 July)'], [-0.37, 49.18, 'Caen'], [1.1, 49.4, 'Rouen (outskirts)'], [2.0, 49.0, 'Poissy'], [1.85, 50.1, 'Blanchetaque ford'], [1.88, 50.25, 'Crécy (26 Aug)'], [1.86, 50.95, 'Calais (siege)']] },
    ],
  },
  {
    id: 'henry-1415',
    name: 'Henry V’s march to Agincourt, 1415',
    war: 'Hundred Years’ War',
    start: 1415.6, end: 1415.9,
    legs: [
      { label: 'March from Harfleur', color: '#E63946', points: [[0.2, 49.51, 'Harfleur (siege)'], [1.1, 49.92, 'Arques'], [1.85, 50.1, 'Somme (blocked)'], [2.95, 49.85, 'Crossing at Béthencourt'], [2.14, 50.46, 'Agincourt (25 Oct)'], [1.86, 50.95, 'Calais']] },
    ],
  },
  {
    id: 'swedes-1631',
    name: 'Gustavus Adolphus in Germany, 1630–1632',
    war: 'Thirty Years’ War',
    start: 1630.5, end: 1632.9,
    legs: [
      { label: 'Swedish campaign', color: '#4FA3D9', points: [[13.9, 54.1, 'Peenemünde landing (1630)'], [14.55, 53.43, 'Stettin'], [12.38, 51.4, 'Breitenfeld (1631)'], [8.27, 50.0, 'Mainz'], [10.9, 48.37, 'Augsburg (Lech, 1632)'], [11.07, 49.45, 'Nuremberg'], [12.14, 51.25, 'Lützen (1632)']] },
    ],
  },
  {
    id: 'marlborough-1704',
    name: 'Marlborough’s march to the Danube, 1704',
    war: 'War of the Spanish Succession',
    start: 1704.35, end: 1704.65,
    legs: [
      { label: 'March from the Low Countries', color: '#D0504F', points: [[5.9, 50.9, 'Bedburg'], [7.1, 50.73, 'Bonn'], [7.6, 50.36, 'Koblenz'], [8.65, 49.4, 'Heidelberg'], [9.9, 48.8, 'Schellenberg (Donauwörth)'], [10.6, 48.64, 'Blenheim (13 Aug)']] },
    ],
  },
  {
    id: 'austerlitz-1805',
    name: 'Ulm–Austerlitz campaign, 1805',
    war: 'War of the Third Coalition',
    start: 1805.65, end: 1805.95,
    legs: [
      { label: 'Grande Armée', color: '#5B8DEF', points: [[1.6, 50.7, 'Boulogne camp'], [7.75, 48.58, 'Strasbourg'], [9.99, 48.4, 'Ulm (20 Oct)'], [16.37, 48.21, 'Vienna (13 Nov)'], [16.61, 49.19, 'Brünn'], [16.76, 49.13, 'Austerlitz (2 Dec)']] },
    ],
  },
  {
    id: 'waterloo-1815',
    name: 'The Hundred Days, June 1815',
    war: 'War of the Seventh Coalition (Hundred Days)',
    start: 1815.4, end: 1815.5,
    legs: [
      { label: 'Napoleon’s advance', color: '#5B8DEF', points: [[4.44, 50.41, 'Charleroi (15 June)'], [4.54, 50.48, 'Ligny (16 June)'], [4.45, 50.57, 'Quatre Bras'], [4.41, 50.68, 'Waterloo (18 June)']] },
      { label: 'Prussian march', color: '#E63946', points: [[4.54, 50.48, 'Ligny'], [4.6, 50.72, 'Wavre'], [4.46, 50.66, 'Plancenoit']] },
    ],
  },
  {
    id: 'schlieffen-1914',
    name: 'German advance through Belgium, 1914',
    war: 'World War I',
    start: 1914.6, end: 1914.72,
    legs: [
      { label: 'German right wing', color: '#8C8C8C', points: [[5.57, 50.63, 'Liège'], [4.35, 50.85, 'Brussels'], [3.95, 50.45, 'Mons'], [2.8, 49.9, 'Somme'], [2.6, 49.1, 'Toward Paris'], [3.3, 48.95, 'Marne (5–12 Sept)']] },
      { label: 'Russian Second Army', color: '#A8413F', points: [[20.5, 52.9, 'Polish border'], [20.2, 53.4, 'Soldau'], [20.15, 53.5, 'Tannenberg (26–30 Aug)']] },
    ],
  },
  {
    id: 'overlord-1944',
    name: 'From Normandy to Berlin, 1944–1945',
    war: 'World War II (Western Front)',
    alsoFor: ['World War II'],
    start: 1944.4, end: 1945.4,
    legs: [
      { label: 'Western Allies', color: '#7FC4CF', points: [[-0.88, 49.37, 'Normandy (6 June 1944)'], [-1.1, 48.7, 'Avranches (Cobra)'], [2.35, 48.86, 'Paris (25 Aug)'], [4.35, 50.85, 'Brussels'], [5.91, 51.98, 'Arnhem (Sept)'], [5.72, 50.0, 'Bastogne (Dec)'], [7.27, 50.58, 'Remagen (Mar 1945)'], [11.0, 51.6, 'Torgau on the Elbe (Apr)']] },
      { label: 'Red Army', color: '#B03A3A', points: [[44.51, 48.71, 'Stalingrad (Feb 1943)'], [36.4, 51.4, 'Kursk (July 1943)'], [30.5, 50.45, 'Kiev (Nov 1943)'], [27.56, 53.9, 'Minsk (July 1944)'], [21.01, 52.23, 'Warsaw (Jan 1945)'], [14.6, 52.6, 'Seelow (Apr)'], [13.4, 52.52, 'Berlin (2 May 1945)']] },
    ],
  },
];
