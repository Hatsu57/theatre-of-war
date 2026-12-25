// Tactical replays, part 4: 1522–1683. Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'rhodes-1522': {
    scaleKm: 2.5,
    features: [
      { type: 'water', poly: [[0.45, 1], [1, 1], [1, -1], [0.6, -1], [0.5, -0.2]], label: 'Aegean (harbours)' },
      { type: 'wall', points: [[0.5, 0.55], [-0.2, 0.6], [-0.5, 0.2], [-0.45, -0.35], [0.0, -0.6], [0.55, -0.5]], label: 'Land walls' },
      { type: 'town', at: [-0.38, 0.38], label: 'Post of Germany' },
      { type: 'town', at: [-0.4, -0.15], label: 'Posts of England & Aragon' },
      { type: 'town', at: [0.15, -0.6], label: 'Post of Italy' },
      { type: 'town', at: [0.15, 0.1], label: 'Grand Master’s palace' },
    ],
    units: [
      { ...u('kn', 'B', 'Knights & garrison (L’Isle-Adam)', 'fort', 0.05, 0.0), until: 3 },
      { ...u('kns', 'B', 'The Knights’ ships (L’Isle-Adam)', 'ship', 0.72, 0.2), from: 3 },
      u('guns', 'A', 'Ottoman batteries', 'art', -0.75, 0.0),
      u('sap', 'A', 'Miners & sappers', 'inf', -0.6, -0.3),
      u('army', 'A', 'Ottoman army (Suleiman, Mustafa Pasha)', 'inf', -0.85, -0.6),
      u('fleet', 'A', 'Ottoman fleet', 'ship', 0.85, -0.6),
    ],
    phases: [
      { title: 'The landing', time: '26 June 1522', caption: 'A huge Ottoman expedition lands on Rhodes. About 7,000 knights, men-at-arms and Rhodians hold some of the strongest fortifications of the age.', move: {}, arrows: [[0.85, -0.6, -0.6, -0.65, 'A']] },
      { title: 'Mines and countermines', time: 'July–September', caption: 'Months of bombardment and mining follow. The defenders’ engineer Gabriele Tadini listens for diggers with drum-skins and drives countermines; many mines are found and destroyed.', move: { sap: [-0.45, -0.2] }, arrows: [[-0.75, 0.0, -0.48, 0.0, 'A'], [-0.6, -0.3, -0.45, -0.2, 'A']] },
      { title: 'The great assault', time: '24 September', caption: 'A general assault strikes the posts of England, Aragon and Italy at once. After hours of fighting in the breaches it is thrown back with heavy losses.', move: { army: [-0.45, -0.3] }, arrows: [[-0.85, -0.6, -0.45, -0.25, 'A'], [-0.7, -0.75, 0.1, -0.6, 'A']] },
      { title: 'An honourable surrender', time: '20–22 December', caption: 'With powder and men nearly gone, the Grand Master negotiates. Suleiman lets the knights leave with their arms; they sail away on 1 January 1523 and later settle on Malta.', move: { kns: [0.82, 0.8], army: [-0.05, -0.05] }, arrows: [[0.72, 0.2, 0.81, 0.72, 'B']] },
    ],
  },

  'pavia-1525': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[-1, -0.75], [0.0, -0.7], [1, -0.8]], label: 'Ticino' },
      { type: 'fort', at: [-0.35, -0.5], label: 'Pavia' },
      { type: 'wall', points: [[-0.4, 0.95], [0.75, 0.9], [0.8, -0.2], [-0.3, -0.25], [-0.4, 0.95]], label: 'Walls of the Mirabello park', dashed: true },
      { type: 'woods', at: [0.25, 0.35], r: 0.3, label: 'Park woods' },
      { type: 'town', at: [0.1, 0.55], label: 'Mirabello' },
    ],
    units: [
      u('imp', 'A', 'Imperial army (Lannoy, Pescara)', 'inf', 1.0, 0.4),
      u('arq', 'A', 'Spanish arquebusiers', 'arch', 0.9, 0.2),
      u('lands', 'A', 'Landsknechts (Frundsberg)', 'inf', 0.95, -0.05),
      u('leyva', 'A', 'Garrison (Leyva)', 'inf', -0.35, -0.5),
      u('fran', 'B', 'Francis I & gendarmes', 'cav', -0.15, 0.25),
      u('fart', 'B', 'French artillery', 'art', -0.05, 0.05),
      u('swiss', 'B', 'Swiss pikemen', 'inf', -0.2, -0.05),
      u('black', 'B', 'Black Bands (landsknechts)', 'inf', 0.05, -0.15),
    ],
    phases: [
      { title: 'Through the park wall', time: 'Night, 23–24 February 1525', caption: 'To relieve besieged Pavia, imperial engineers breach the wall of the hunting park in the dark, and the army slips into the park under cover of mist.', move: { imp: [0.55, 0.45], arq: [0.55, 0.25], lands: [0.6, 0.0] }, arrows: [[0.95, 0.35, 0.55, 0.42, 'A']] },
      { title: 'The king’s charge', time: 'Dawn, 24 February', caption: 'Francis I leads his gendarmes in a brilliant charge that routs the imperial cavalry — but it masks his own guns, which must stop firing, and carries him away from his infantry.', move: { fran: [0.4, 0.45], fart: [-0.05, 0.05] }, arrows: [[-0.15, 0.25, 0.38, 0.42, 'B']] },
      { title: 'Arquebuses in the woods', time: 'Morning', caption: 'Spanish arquebusiers, firing from the cover of trees and hedges, shoot down the French heavy cavalry. Frundsberg’s landsknechts destroy the Black Bands; the Swiss are broken.', move: { arq: [0.35, 0.3], lands: [0.15, -0.1] }, arrows: [[0.55, 0.25, 0.4, 0.4, 'A'], [0.6, 0.0, 0.1, -0.12, 'A']], broken: ['fran', 'black', 'swiss'] },
      { title: '“All is lost save honour”', time: 'Late morning', caption: 'Leyva’s garrison sorties from Pavia into the French rear. Francis is unhorsed and captured, and taken to Madrid. Much of the French nobility is killed.', move: { leyva: [-0.15, -0.15], swiss: [-0.6, -0.65], fart: [-0.6, 0.3] }, arrows: [[-0.35, -0.5, -0.15, -0.15, 'A']], broken: ['fran', 'black', 'swiss', 'fart'] },
    ],
  },

  'mohacs-1526': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[0.85, 1], [0.9, 0.2], [0.8, -0.5], [0.85, -1]], label: 'Danube' },
      { type: 'ridge', points: [[-1, -0.45], [-0.3, -0.5], [0.4, -0.6]], label: 'Escarpment' },
      { type: 'marsh', at: [0.55, 0.15], r: 0.25, label: 'Marshes' },
      { type: 'river', points: [[-0.2, 0.95], [0.3, 0.6], [0.6, 0.35]], label: 'Csele stream' },
    ],
    units: [
      u('hR', 'A', 'Hungarian right wing', 'cav', -0.45, 0.1),
      u('hL', 'A', 'Hungarian left wing', 'cav', 0.35, 0.1),
      u('hinf', 'A', 'Infantry', 'inf', 0.0, 0.05),
      u('louis', 'A', 'Louis II (second line)', 'cav', 0.0, 0.35),
      u('rum', 'B', 'Rumelian army (İbrahim)', 'cav', -0.3, -0.35),
      u('ana', 'B', 'Anatolian army', 'cav', 0.3, -0.45),
      u('sul', 'B', 'Suleiman, janissaries & chained guns', 'art', 0.0, -0.75),
    ],
    phases: [
      { title: 'On the plain', time: '29 August 1526', caption: 'The Hungarian army waits on the plain while the Ottoman army descends from the escarpment in the afternoon.', move: { rum: [-0.3, -0.25], ana: [0.3, -0.3] }, arrows: [[0.0, -0.75, 0.0, -0.45, 'B']] },
      { title: 'The charge', time: 'Afternoon', caption: 'The Hungarian heavy cavalry charges and drives back the Rumelian troops, pressing on toward the Ottoman centre.', move: { hR: [-0.25, -0.4], rum: [-0.6, -0.55], louis: [0.0, -0.1] }, arrows: [[-0.45, 0.05, -0.25, -0.38, 'A']] },
      { title: 'The chained guns', time: 'Late afternoon', caption: 'The cavalry runs into the massed artillery and janissaries firing from behind chained guns and is stopped dead. Ottoman cavalry sweeps around the flanks.', move: { hR: [-0.15, -0.55], ana: [0.45, 0.25], rum: [-0.7, 0.2] }, arrows: [[0.0, -0.7, -0.15, -0.55, 'B'], [0.3, -0.3, 0.45, 0.2, 'B'], [-0.6, -0.5, -0.7, 0.15, 'B']], broken: ['hR'] },
      { title: 'The king drowns', time: 'Evening', caption: 'In about two hours the Hungarian army is destroyed. Tomori and much of the nobility die; King Louis II drowns in the flooded Csele stream as he flees. The Kingdom of Hungary falls apart.', move: { louis: [0.45, 0.55], hL: [0.6, 0.6], hinf: [0.1, 0.0] }, arrows: [[0.0, 0.0, 0.45, 0.55, 'A']], broken: ['hR', 'hL', 'hinf', 'louis'] },
    ],
  },

  'vienna-1529': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[-1, 0.85], [0.0, 0.8], [0.4, 0.55], [1, 0.4]], label: 'Danube (arm)' },
      { type: 'wall', points: [[-0.3, 0.6], [0.35, 0.55], [0.4, -0.05], [-0.05, -0.25], [-0.35, 0.1], [-0.3, 0.6]], label: 'Medieval walls' },
      { type: 'town', at: [0.05, -0.2], label: 'Kärntnertor' },
      { type: 'town', at: [0.0, 0.25], label: 'St Stephen’s' },
    ],
    units: [
      u('gar', 'A', 'Garrison (Salm)', 'fort', 0.0, 0.2),
      u('lands', 'A', 'Landsknechts & Spanish arquebusiers', 'inf', 0.05, -0.15),
      u('jan', 'B', 'Janissaries', 'inf', 0.0, -0.6),
      u('sap', 'B', 'Ottoman miners', 'inf', -0.3, -0.45),
      u('army', 'B', 'Main army (Suleiman, İbrahim)', 'inf', 0.2, -0.85),
    ],
    phases: [
      { title: 'A late arrival', time: '27 September 1529', caption: 'Suleiman’s army reaches Vienna late in the season after heavy rains, having left most of its heavy guns behind. The defenders have burned the suburbs and blocked the gates.', move: {}, arrows: [[0.2, -0.85, 0.0, -0.55, 'B']] },
      { title: 'War underground', time: 'October', caption: 'The Ottomans dig mines toward the walls near the Kärntnertor. The defenders listen for the diggers — by tradition with bowls of water and drums laid on the ground — and blow countermines.', move: { sap: [-0.1, -0.3] }, arrows: [[-0.3, -0.45, -0.1, -0.3, 'B'], [0.05, -0.15, -0.08, -0.28, 'A']] },
      { title: 'The breach holds', time: '9–14 October', caption: 'Mines bring down parts of the wall, but each assault is thrown back at the breach. The final attack on 14 October fails.', move: { jan: [0.0, -0.3] }, arrows: [[0.0, -0.6, 0.02, -0.28, 'B']], broken: ['jan'] },
      { title: 'The retreat', time: '15 October', caption: 'With winter coming and supplies short, Suleiman burns his camp and withdraws. It is the high-water mark of Ottoman expansion for 150 years.', move: { jan: [0.3, -0.95], army: [0.6, -0.95], sap: [-0.2, -0.95] }, arrows: [[0.0, -0.5, 0.45, -0.95, 'B']], broken: ['jan', 'army'] },
    ],
  },

  'preveza-1538': {
    scaleKm: 20,
    features: [
      { type: 'land', poly: [[-1, 0.15], [-0.25, 0.2], [0.0, 0.05], [0.3, 0.25], [1, 0.3], [1, 1], [-1, 1]], label: 'Epirus' },
      { type: 'water', poly: [[0.0, 0.3], [1, 0.5], [1, 0.9], [0.1, 0.8]], label: 'Gulf of Ambracia' },
      { type: 'water', poly: [[-0.05, -0.02], [0.06, -0.02], [0.1, 0.42], [0.0, 0.42]] }, // the strait of Preveza
      { type: 'land', poly: [[-1, -0.35], [-0.2, -0.3], [0.2, -0.55], [0.3, -1], [-1, -1]], label: 'Lefkada' },
      { type: 'town', at: [-0.05, 0.12], label: 'Preveza' },
    ],
    units: [
      u('barb', 'A', 'Barbarossa’s galleys', 'ship', 0.3, 0.55),
      u('doria', 'B', 'League galleys (Andrea Doria)', 'ship', -0.6, -0.05),
      u('galeon', 'B', 'Venetian galleon (Condulmer)', 'ship', -0.15, -0.1),
      u('sail', 'B', 'Becalmed sailing ships', 'ship', -0.35, -0.2),
    ],
    phases: [
      { title: 'Bottled up', time: 'September 1538', caption: 'Barbarossa’s fleet lies in the Gulf of Ambracia behind the narrow strait of Preveza. The larger Holy League fleet under Andrea Doria waits outside but will not force the strait.', move: {}, arrows: [] },
      { title: 'Barbarossa comes out', time: '28 September', caption: 'As Doria’s fleet moves off, Barbarossa sails out to attack. With little wind, the League’s sailing ships are becalmed and separated from the galleys.', move: { barb: [-0.05, -0.05] }, arrows: [[0.3, 0.5, -0.05, 0.0, 'A']] },
      { title: 'The galleon holds', time: 'All day', caption: 'Doria keeps his galleys at a distance. The great Venetian galleon, unable to move, beats off Ottoman galleys all day with its guns.', move: { barb: [-0.2, -0.05], doria: [-0.85, -0.05] }, arrows: [[-0.05, 0.0, -0.18, -0.08, 'A']], broken: ['sail'] },
      { title: 'Doria withdraws', time: 'Night', caption: 'Doria withdraws without committing his galleys. The League loses only a handful of ships, but the Ottomans gain control of the eastern Mediterranean for over thirty years, until Lepanto.', move: { doria: [-0.88, 0.02], galeon: [-0.62, -0.06], sail: [-0.5, -0.17] }, arrows: [[-0.55, -0.02, -0.85, 0.04, 'B']], broken: ['sail'] },
    ],
  },

  'white-mountain-1620': {
    scaleKm: 3,
    features: [
      { type: 'hill', at: [-0.3, 0.1], r: 0.45, label: 'White Mountain plateau' },
      { type: 'wall', points: [[-0.7, 0.55], [-0.45, 0.55], [-0.45, 0.3], [-0.7, 0.3], [-0.7, 0.55]], label: 'Hvězda (Star) game park wall' },
      { type: 'town', at: [0.85, 0.3], label: 'Toward Prague' },
    ],
    units: [
      u('bInf', 'B', 'Bohemian infantry', 'inf', -0.25, 0.1),
      u('anh', 'B', 'Young Anhalt’s cavalry', 'cav', -0.25, -0.25),
      u('hunc', 'B', 'Hungarian light cavalry', 'cav', -0.6, -0.3),
      u('mor', 'B', 'Moravian regiment', 'inf', -0.5, 0.42),
      u('lig', 'A', 'Catholic League (Tilly)', 'inf', 0.35, -0.25),
      u('imp', 'A', 'Imperial army (Bucquoy)', 'inf', 0.35, 0.35),
    ],
    phases: [
      { title: 'Uphill attack', time: '8 November 1620', caption: 'The unpaid, demoralised army of the Bohemian Estates holds the plateau west of Prague. The Catholic armies attack uphill.', move: { lig: [0.1, -0.2], imp: [0.1, 0.3] }, arrows: [[0.35, -0.25, 0.1, -0.2, 'A'], [0.35, 0.35, 0.1, 0.3, 'A']] },
      { title: 'Anhalt’s counterattack', time: 'Midday', caption: 'Christian of Anhalt the Younger leads a cavalry counterattack that briefly throws back imperial troops; he is wounded and captured.', move: { anh: [0.05, -0.1] }, arrows: [[-0.25, -0.25, 0.05, -0.12, 'B']] },
      { title: 'The line gives way', time: 'Within the hour', caption: 'The Hungarian light cavalry flees early and the rout spreads down the line. Only the Moravian regiment by the Hvězda wall fights to the end. Frederick V, the “Winter King”, flees Prague; Bohemia is re-Catholicised and its nobility executed or exiled.', move: { lig: [-0.25, -0.15], imp: [-0.25, 0.25], bInf: [-0.75, -0.1], hunc: [-0.95, -0.7], anh: [-0.6, -0.45] }, arrows: [[0.1, -0.2, -0.25, -0.15, 'A'], [0.1, 0.3, -0.3, 0.28, 'A']], broken: ['hunc', 'bInf', 'anh', 'mor'] },
    ],
  },

  'lutzen-1632': {
    scaleKm: 4,
    features: [
      { type: 'road', points: [[-1, 0.0], [1, 0.05]], label: 'Lützen–Leipzig road (ditches)' },
      { type: 'town', at: [-0.85, 0.15], label: 'Lützen' },
      { type: 'hill', at: [-0.55, 0.25], r: 0.12, label: 'Windmill hill (battery)' },
    ],
    units: [
      u('impC', 'B', 'Imperial centre (Wallenstein)', 'inf', -0.1, 0.25),
      u('impR', 'B', 'Imperial right (by Lützen)', 'inf', -0.55, 0.3),
      u('impL', 'B', 'Imperial left (Holk)', 'cav', 0.45, 0.25),
      u('papp', 'B', 'Pappenheim (arriving)', 'cav', 0.95, 0.95),
      u('gust', 'A', 'Gustavus Adolphus (right)', 'cav', 0.45, -0.35),
      u('swC', 'A', 'Swedish infantry brigades', 'inf', -0.05, -0.35),
      u('bern', 'A', 'Bernhard of Saxe-Weimar (left)', 'cav', -0.55, -0.35),
    ],
    phases: [
      { title: 'Into the fog', time: '16 November 1632', caption: 'Wallenstein has entrenched along the road, with musketeers in its ditches and a battery on the windmill hill. Morning fog delays the Swedish attack until late morning.', move: {}, arrows: [] },
      { melee: [['swC', 'impC'], ['gust', 'impL']], title: 'Over the ditches', time: 'Late morning', caption: 'The Swedish brigades cross the road and take the Imperial guns in the centre, then are thrown back. On the right, Gustavus’ cavalry presses the Imperial left. Pappenheim arrives at midday with his cavalry and is mortally wounded.', move: { swC: [-0.05, 0.1], gust: [0.45, 0.1], papp: [0.55, 0.45] }, arrows: [[-0.05, -0.3, -0.05, 0.1, 'A'], [0.95, 0.9, 0.55, 0.45, 'B']] },
      { melee: [['swC', 'impC']], title: 'The king falls', time: 'About 1 p.m.', caption: 'Riding into the fog to help his struggling infantry, Gustavus Adolphus is separated from his escort, shot several times and killed. His riderless horse brings the news.', move: { gust: [0.2, 0.0], swC: [-0.05, -0.15], impC: [-0.05, 0.12] }, arrows: [[0.45, 0.1, 0.2, 0.02, 'A']], broken: ['papp'] },
      { melee: [['swC', 'impC'], ['bern', 'impR']], title: 'The windmills taken', time: 'Dusk', caption: 'Bernhard takes command and the enraged Swedes attack again, finally taking the windmill hill. At nightfall Wallenstein withdraws to Leipzig. The Swedes hold the field, but have lost their king.', move: { bern: [-0.55, 0.2], swC: [-0.1, 0.25], impC: [0.0, 0.85], impR: [-0.6, 0.85] }, arrows: [[-0.55, -0.3, -0.55, 0.18, 'A'], [-0.05, -0.15, -0.1, 0.22, 'A']], broken: ['papp', 'impC', 'impR'] },
    ],
  },

  'nordlingen-1634': {
    scaleKm: 5,
    features: [
      { type: 'fort', at: [0.75, 0.75], label: 'Nördlingen (besieged)' },
      { type: 'hill', at: [0.2, -0.45], r: 0.22, label: 'Albuch' },
      { type: 'hill', at: [-0.15, 0.25], r: 0.15, label: 'Heselberg' },
      { type: 'wall', points: [[0.05, -0.35], [0.35, -0.35]], label: 'Spanish earthworks' },
    ],
    units: [
      u('terc', 'A', 'Spanish tercios', 'inf', 0.2, -0.45),
      u('imp', 'A', 'Imperial army (Gallas)', 'inf', 0.4, 0.15),
      u('icav', 'A', 'Catholic cavalry', 'cav', 0.55, -0.15),
      u('horn', 'B', 'Horn’s Swedes', 'inf', -0.5, -0.45),
      u('bern', 'B', 'Bernhard’s wing', 'cav', -0.5, 0.25),
    ],
    phases: [
      { title: 'To relieve the town', time: '6 September 1634', caption: 'The Swedes try to relieve besieged Nördlingen by seizing the Albuch hill, held by Spanish infantry behind fresh earthworks.', move: {}, arrows: [] },
      { title: 'Fifteen assaults', time: 'Morning', caption: 'Horn throws his infantry at the Albuch some fifteen times. The veteran tercios kneel to let the volleys pass, then fire, and hold every time.', move: { horn: [-0.05, -0.45] }, arrows: [[-0.5, -0.45, 0.05, -0.45, 'B'], [0.15, -0.4, -0.05, -0.45, 'A']] },
      { title: 'The withdrawal fails', time: 'Midday', caption: 'Horn tries to disengage. The Catholic army attacks as his men withdraw across Bernhard’s front, and the Swedish army falls into confusion.', move: { horn: [-0.3, -0.1], icav: [-0.05, -0.15], imp: [-0.05, 0.25] }, arrows: [[0.55, -0.15, -0.05, -0.15, 'A'], [0.4, 0.15, -0.05, 0.25, 'A']] },
      { title: 'Disaster', time: 'Afternoon', caption: 'The Swedish army disintegrates; Horn is captured. Sweden’s dominance in southern Germany ends, and France enters the war openly the next year.', move: { horn: [-0.5, -0.2], bern: [-0.95, 0.5], terc: [-0.2, -0.4] }, arrows: [[-0.05, 0.25, -0.6, 0.3, 'A']], broken: ['horn', 'bern'] },
    ],
  },

  'rocroi-1643': {
    scaleKm: 3,
    features: [
      { type: 'fort', at: [0.0, 0.92], label: 'Rocroi (besieged)' },
      { type: 'woods', at: [-0.8, 0.0], r: 0.22 },
      { type: 'marsh', at: [0.8, 0.05], r: 0.2 },
    ],
    units: [
      u('eng', 'A', 'Enghien’s cavalry (right)', 'cav', 0.5, -0.3),
      u('finf', 'A', 'French infantry', 'inf', 0.0, -0.3),
      u('fL', 'A', 'French left (L’Hôpital, La Ferté)', 'cav', -0.5, -0.3),
      u('sL', 'B', 'Spanish left (Alburquerque)', 'cav', 0.5, 0.3),
      u('terc', 'B', 'Spanish tercios (Fontaine)', 'inf', 0.0, 0.3),
      u('sR', 'B', 'Spanish right (Isembourg)', 'cav', -0.5, 0.3),
    ],
    phases: [
      { title: 'Facing the Army of Flanders', time: '19 May 1643', caption: 'The 21-year-old Duc d’Enghien attacks the Spanish army besieging Rocroi — the most famous infantry in Europe.', move: {}, arrows: [] },
      { title: 'Two wings, two outcomes', time: 'Dawn', caption: 'On the right, Enghien’s cavalry routs the Spanish left. On the left, the Spanish horse beats the French and captures their guns.', move: { eng: [0.5, 0.25], sL: [0.75, 0.75], sR: [-0.5, -0.2], fL: [-0.7, -0.7] }, arrows: [[0.5, -0.25, 0.5, 0.22, 'A'], [-0.5, 0.25, -0.5, -0.18, 'B']], broken: ['sL', 'fL'] },
      { title: 'Behind the Spanish army', time: 'Morning', caption: 'Enghien leads his cavalry right around the rear of the Spanish centre and falls on the victorious Spanish right from behind, routing it.', move: { eng: [-0.45, -0.1], sR: [-0.85, -0.6] }, arrows: [[0.5, 0.3, 0.0, 0.65, 'A'], [0.0, 0.65, -0.45, -0.05, 'A']], broken: ['sL', 'fL', 'sR'] },
      { title: 'The tercios’ last stand', time: 'Late morning', caption: 'Alone, the tercios form squares and beat off several attacks; their old commander Fontaine is killed in his chair. Enghien offers terms, and the survivors surrender with honours. The legend of Spanish infantry invincibility is broken.', move: { finf: [0.0, 0.05], eng: [-0.25, 0.25] }, arrows: [[0.0, -0.25, 0.0, 0.2, 'A'], [-0.45, -0.1, -0.2, 0.25, 'A']], broken: ['sL', 'sR', 'terc'] },
    ],
  },

  'vienna-1683': {
    scaleKm: 10,
    features: [
      { type: 'river', points: [[-0.6, 1], [-0.2, 0.6], [0.3, 0.4], [0.8, 0.0], [1, -0.2]], label: 'Danube' },
      { type: 'hill', at: [-0.7, 0.5], r: 0.3, label: 'Kahlenberg' },
      { type: 'hill', at: [-0.8, -0.1], r: 0.25, label: 'Vienna Woods' },
      { type: 'fort', at: [0.4, 0.05], label: 'Vienna (Starhemberg)' },
      { type: 'town', at: [0.15, -0.35], label: 'Ottoman camp' },
    ],
    units: [
      u('lor', 'A', 'Imperial army (Lorraine, left)', 'inf', -0.55, 0.65),
      u('ger', 'A', 'Bavarians & Saxons (centre)', 'inf', -0.65, 0.2),
      u('sob', 'A', 'Polish army & hussars (Sobieski)', 'cav', -0.75, -0.25),
      u('gar', 'A', 'Garrison', 'fort', 0.4, 0.05),
      u('kara', 'B', 'Kara Mustafa & camp', 'inf', 0.15, -0.3),
      u('oN', 'B', 'Ottoman troops facing the hills', 'inf', -0.15, 0.35),
      u('trench', 'B', 'Janissaries in the siege trenches', 'inf', 0.25, 0.05),
    ],
    phases: [
      { title: 'From the Kahlenberg', time: 'Dawn, 12 September 1683', caption: 'After a two-month siege that has brought Vienna close to collapse, the relief army of the Holy Roman Empire and Poland appears on the wooded heights.', move: {}, arrows: [] },
      { title: 'Down through the vineyards', time: 'Morning to afternoon', caption: 'Lorraine’s Imperial and German troops fight their way down the slopes along the Danube, village by village and vineyard by vineyard.', move: { lor: [-0.15, 0.45], ger: [-0.3, 0.1], oN: [0.0, 0.25] }, arrows: [[-0.55, 0.6, -0.15, 0.45, 'A'], [-0.65, 0.2, -0.3, 0.1, 'A']] },
      { title: 'The great charge', time: 'About 5 p.m.', caption: 'Sobieski leads perhaps the largest cavalry charge in history — some 18,000 horsemen, with the Polish winged hussars at their head — down the slopes into the Ottoman camp.', move: { sob: [0.05, -0.25] }, arrows: [[-0.75, -0.25, 0.05, -0.25, 'A']], broken: ['oN'] },
      { title: 'Venit, vidit, Deus vicit', time: 'Evening', caption: 'The Ottoman army flees, abandoning its camp and treasure. The garrison sallies out. Kara Mustafa is later executed for the defeat, and the Habsburgs begin the reconquest of Hungary.', move: { kara: [0.75, -0.9], trench: [0.85, -0.6], gar: [0.25, -0.05] }, arrows: [[0.05, -0.25, 0.7, -0.8, 'A'], [0.4, 0.05, 0.3, -0.05, 'A']], broken: ['oN', 'kara', 'trench'] },
    ],
  },
};
