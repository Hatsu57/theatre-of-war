// Tactical replays, part 6: 1800–1866. Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'marengo-1800': {
    scaleKm: 12,
    features: [
      { type: 'river', points: [[-0.75, 1], [-0.7, 0.3], [-0.8, -0.4], [-0.7, -1]], label: 'Bormida' },
      { type: 'river', points: [[-0.4, 0.9], [-0.35, 0.2], [-0.45, -0.5]], label: 'Fontanone brook' },
      { type: 'town', at: [-0.3, 0.05], label: 'Marengo' },
      { type: 'town', at: [0.55, 0.0], label: 'San Giuliano' },
      { type: 'town', at: [-0.2, 0.6], label: 'Castel Ceriolo' },
      { type: 'road', points: [[-1, 0.0], [-0.3, 0.05], [0.55, 0.0], [1, 0.0]], label: 'Road to Tortona' },
    ],
    units: [
      u('victor', 'A', 'Victor’s corps', 'inf', -0.3, 0.0),
      u('lannes', 'A', 'Lannes’ corps', 'inf', -0.25, 0.35),
      u('kell', 'A', 'Kellermann’s heavy cavalry', 'cav', -0.1, -0.25),
      u('bona', 'A', 'Bonaparte & Consular Guard', 'inf', 0.3, 0.3),
      u('desaix', 'A', 'Desaix’s division (recalled)', 'inf', 0.95, -0.6),
      u('melas', 'B', 'Austrian main body (Melas)', 'inf', -0.85, 0.0),
      u('ott', 'B', 'Ott’s column', 'inf', -0.85, 0.5),
      u('zach', 'B', 'Zach’s column', 'inf', -0.75, -0.15),
    ],
    phases: [
      { title: 'A surprise attack', time: 'Morning, 14 June 1800', caption: 'Bonaparte, thinking the Austrians would not fight, has sent Desaix’s division south. Melas crosses the Bormida and attacks the French line along the Fontanone brook.', move: { melas: [-0.45, 0.0], ott: [-0.3, 0.6] }, arrows: [[-0.85, 0.0, -0.45, 0.0, 'B'], [-0.85, 0.5, -0.3, 0.6, 'B']] },
      { title: 'The French driven back', time: 'Afternoon', caption: 'After hours of fighting, Marengo falls and the French retreat across the plain toward San Giuliano. The Consular Guard stands like a “redoubt of granite” but is pushed back too. Melas, slightly wounded, leaves the pursuit to his chief of staff Zach, believing the battle won.', move: { victor: [0.4, -0.1], lannes: [0.45, 0.2], bona: [0.55, 0.35], zach: [0.15, 0.0], melas: [-0.3, 0.05], ott: [0.1, 0.5] }, arrows: [[-0.45, 0.0, 0.1, 0.0, 'B'], [-0.25, 0.35, 0.45, 0.2, 'A']], broken: ['victor'] },
      { title: '“There is time to win another”', time: 'About 5 p.m.', caption: 'Desaix arrives after a forced march. A massed battery fires on Zach’s column, Desaix’s infantry attacks its head — and Desaix is shot dead.', move: { desaix: [0.4, -0.05] }, arrows: [[0.95, -0.6, 0.4, -0.05, 'A'], [0.4, -0.05, 0.2, 0.0, 'A']] },
      { title: 'Kellermann’s charge', time: 'Evening', caption: 'At that moment Kellermann’s heavy cavalry charges into the flank of the column. Zach surrenders with about 2,000 men; panic spreads and the Austrians flee back over the Bormida. Melas signs an armistice the next day, and Bonaparte’s hold on power is secured.', move: { kell: [0.15, -0.05], zach: [0.15, 0.0], melas: [-0.85, 0.05], ott: [-0.8, 0.55], lannes: [-0.05, 0.3] }, arrows: [[-0.1, -0.25, 0.15, -0.05, 'A'], [0.1, 0.5, -0.8, 0.55, 'B']], broken: ['victor', 'zach', 'melas', 'ott'] },
    ],
  },

  'jena-auerstedt-1806': {
    scaleKm: 40,
    features: [
      { type: 'river', points: [[-0.75, -1], [-0.6, -0.4], [-0.35, 0.1], [-0.1, 0.4], [0.3, 0.9]], label: 'Saale' },
      { type: 'town', at: [-0.65, -0.55], label: 'Jena' },
      { type: 'hill', at: [-0.45, -0.5], r: 0.12, label: 'Landgrafenberg' },
      { type: 'town', at: [0.5, 0.65], label: 'Auerstedt' },
      { type: 'town', at: [0.35, 0.5], label: 'Hassenhausen' },
      { type: 'town', at: [0.6, -0.05], label: 'Apolda' },
    ],
    units: [
      u('nap', 'A', 'Napoleon (Lannes, Augereau, Soult, Ney)', 'inf', -0.55, -0.6),
      u('hohen', 'B', 'Hohenlohe', 'inf', -0.25, -0.5),
      u('ruch', 'B', 'Rüchel (late)', 'inf', 0.3, -0.25),
      u('dav', 'A', 'Davout’s III Corps', 'inf', 0.25, 0.55),
      u('brun', 'B', 'Main army (Brunswick, Frederick William III)', 'inf', 0.75, 0.6),
      u('bern', 'A', 'Bernadotte’s corps (absent)', 'inf', -0.05, 0.1),
    ],
    phases: [
      { title: 'Two battles, one day', time: 'Dawn, 14 October 1806', caption: 'In fog, Napoleon attacks from the Landgrafenberg above Jena, believing he faces the whole Prussian army. In fact the main army is 20 km north, marching toward Auerstedt — where Davout’s single corps stands in its way.', move: {}, arrows: [[-0.55, -0.6, -0.3, -0.5, 'A'], [0.75, 0.6, 0.4, 0.55, 'B']] },
      { title: 'Davout’s squares', time: 'Morning', caption: 'At Auerstedt, Davout’s three divisions, outnumbered more than two to one, form squares and beat off attack after attack. Brunswick is mortally wounded and Prussian command falls apart.', move: { brun: [0.45, 0.55], dav: [0.3, 0.55] }, arrows: [[0.6, 0.6, 0.4, 0.56, 'B']] },
      { title: 'Hohenlohe crushed', time: 'Midday to afternoon', caption: 'At Jena, the Prussian infantry stands in the open exchanging volleys with French skirmishers in the villages. Napoleon’s growing numbers break Hohenlohe, and Rüchel’s late arrival is swept away.', move: { nap: [0.0, -0.4], hohen: [0.35, -0.35], ruch: [0.45, -0.2] }, arrows: [[-0.55, -0.6, 0.0, -0.4, 'A']], broken: ['hohen', 'ruch'] },
      { title: 'Both armies collapse', time: 'Afternoon and evening', caption: 'Davout counterattacks and drives the main army from the field. The fugitives from both battles meet in the dark near Apolda. Within weeks Napoleon enters Berlin; Bernadotte, who fought at neither, is sharply criticised.', move: { dav: [0.65, 0.45], brun: [0.7, 0.0], hohen: [0.75, -0.05] }, arrows: [[0.3, 0.55, 0.65, 0.45, 'A'], [0.45, 0.55, 0.7, 0.05, 'B']], broken: ['hohen', 'ruch', 'brun'] },
    ],
  },

  'friedland-1807': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[0.55, 1], [0.6, 0.4], [0.35, -0.1], [0.55, -0.6], [0.45, -1]], label: 'Alle' },
      { type: 'town', at: [0.45, -0.35], label: 'Friedland' },
      { type: 'river', points: [[-0.6, 0.15], [0.0, 0.05], [0.35, 0.0]], label: 'Mill stream' },
      { type: 'woods', at: [-0.55, -0.55], r: 0.2, label: 'Sortlack wood' },
    ],
    units: [
      u('lannes', 'A', 'Lannes’ corps', 'inf', -0.5, 0.15),
      u('ney', 'A', 'Ney’s corps', 'inf', -0.6, -0.4),
      u('sen', 'A', 'Sénarmont’s guns', 'art', -0.3, -0.5),
      u('victor', 'A', 'Victor’s corps', 'inf', -0.75, 0.0),
      u('rN', 'B', 'Russian right wing', 'inf', -0.05, 0.45),
      u('rS', 'B', 'Russian left wing (Bagration)', 'inf', 0.0, -0.4),
    ],
    phases: [
      { title: 'A river at their backs', time: 'Morning, 14 June 1807', caption: 'Bennigsen crosses the Alle at Friedland to crush Lannes’ isolated corps, leaving his army in a bend of the river with a mill stream splitting it in two.', move: { rN: [-0.2, 0.4], rS: [-0.15, -0.3] }, arrows: [[0.3, 0.3, -0.2, 0.4, 'B']] },
      { title: 'Lannes holds', time: 'Morning to afternoon', caption: 'Lannes holds the Russians off for hours while Napoleon brings up the rest of the army. It is the anniversary of Marengo.', move: {}, arrows: [[-0.5, 0.15, -0.3, 0.25, 'A']] },
      { title: 'Ney and Sénarmont', time: '5.30 p.m.', caption: 'Ney attacks the Russian left toward the town. General Sénarmont pushes his guns forward in bounds to within about 150 metres and blasts the Russian infantry with canister.', move: { ney: [0.1, -0.35], sen: [-0.05, -0.35] }, arrows: [[-0.6, -0.4, 0.1, -0.35, 'A'], [-0.3, -0.5, -0.05, -0.38, 'A']], broken: ['rS'] },
      { title: 'Friedland burns', time: 'Evening', caption: 'Friedland and its bridges catch fire behind the Russians; many drown trying to cross the Alle. The Russian right escapes by fords. Within weeks the Tsar makes peace at Tilsit.', move: { ney: [0.4, -0.3], rS: [0.6, -0.45], rN: [0.7, 0.55], lannes: [0.0, 0.3], victor: [-0.2, 0.0] }, arrows: [[0.1, -0.35, 0.4, -0.3, 'A'], [-0.2, 0.4, 0.65, 0.5, 'B']], broken: ['rS', 'rN'] },
    ],
  },

  'aspern-essling-1809': {
    scaleKm: 7,
    features: [
      { type: 'river', points: [[-1, -0.35], [-0.4, -0.3], [0.2, -0.45], [1, -0.4]], label: 'Danube (northern arm)' },
      { type: 'land', poly: [[-0.4, -0.5], [0.4, -0.55], [0.35, -0.85], [-0.35, -0.85]], label: 'Lobau island' },
      { type: 'water', poly: [[-1, -0.9], [1, -0.95], [1, -1], [-1, -1]], label: 'Danube (main stream)' },
      { type: 'wall', points: [[0.0, -0.85], [0.0, -1]], label: 'The single bridge', dashed: true },
      { type: 'town', at: [-0.4, -0.05], label: 'Aspern' },
      { type: 'town', at: [0.4, -0.05], label: 'Essling' },
    ],
    units: [
      u('mass', 'B', 'Masséna (Aspern)', 'inf', -0.4, -0.1),
      u('lannes', 'B', 'Lannes (Essling)', 'inf', 0.4, -0.1),
      u('fcav', 'B', 'French cavalry (Bessières)', 'cav', 0.0, -0.15),
      u('aW', 'A', 'Austrian columns (west)', 'inf', -0.6, 0.75),
      u('aC', 'A', 'Austrian centre (Archduke Charles)', 'inf', 0.0, 0.8),
      u('aE', 'A', 'Austrian columns (east)', 'inf', 0.6, 0.75),
    ],
    phases: [
      { title: 'Over the Danube', time: '21 May 1809', caption: 'Napoleon crosses the Danube via the island of Lobau on a single fragile bridge, and occupies the villages of Aspern and Essling on the far bank.', move: {}, arrows: [[0.0, -0.95, 0.0, -0.2, 'B']] },
      { title: 'The villages', time: '21 May, afternoon', caption: 'Archduke Charles attacks in concentric columns. Aspern changes hands again and again in savage street fighting; Essling holds.', move: { aW: [-0.4, 0.15], aE: [0.45, 0.2], aC: [0.0, 0.35] }, arrows: [[-0.6, 0.7, -0.4, 0.15, 'A'], [0.6, 0.7, 0.45, 0.2, 'A']] },
      { title: 'The bridge breaks', time: '22 May', caption: 'Lannes’ great attack on the Austrian centre is going well when the bridge is smashed by heavy barges and floating mills sent down the swollen river. Without ammunition or reinforcements, the attack is called off.', move: { lannes: [0.15, 0.2], aC: [0.0, 0.45] }, arrows: [[0.4, -0.1, 0.15, 0.2, 'B']] },
      { title: 'Back to Lobau', time: 'Night, 22–23 May', caption: 'Napoleon’s first personal defeat in a decade. The army withdraws onto Lobau; Marshal Lannes, his legs shattered by a cannonball, dies days later.', move: { lannes: [0.15, -0.6], mass: [-0.15, -0.6], fcav: [0.0, -0.7], aW: [-0.4, -0.1], aE: [0.4, -0.05] }, arrows: [[0.15, 0.2, 0.15, -0.55, 'B'], [-0.4, 0.15, -0.4, -0.1, 'A']], broken: ['lannes', 'mass'] },
    ],
  },

  'wagram-1809': {
    scaleKm: 14,
    features: [
      { type: 'river', points: [[-1, -0.75], [0.0, -0.8], [1, -0.75]], label: 'Danube' },
      { type: 'land', poly: [[-0.3, -0.6], [0.2, -0.6], [0.2, -0.75], [-0.3, -0.75]], label: 'Lobau' },
      { type: 'ridge', points: [[-0.05, 0.45], [0.35, 0.35], [0.7, 0.2]], label: 'Russbach heights' },
      { type: 'town', at: [0.15, 0.48], label: 'Wagram' },
      { type: 'town', at: [0.72, 0.12], label: 'Markgrafneusiedl' },
      { type: 'town', at: [-0.15, 0.2], label: 'Aderklaa' },
      { type: 'town', at: [-0.55, -0.4], label: 'Aspern' },
    ],
    units: [
      u('dav', 'A', 'Davout (right)', 'inf', 0.5, -0.3),
      u('mass', 'A', 'Masséna (left)', 'inf', -0.4, -0.2),
      u('macd', 'A', 'Macdonald’s column', 'inf', 0.0, -0.25),
      u('battery', 'A', 'Grand battery (100+ guns)', 'art', -0.05, 0.0),
      u('aRuss', 'B', 'Austrians on the Russbach', 'inf', 0.35, 0.35),
      u('aCen', 'B', 'Austrian centre (Archduke Charles)', 'inf', -0.15, 0.3),
      u('klen', 'B', 'Klenau (Austrian right)', 'inf', -0.7, 0.3),
      u('john', 'B', 'Archduke John (late)', 'inf', 1.0, -0.2),
    ],
    phases: [
      { title: 'The crossing in force', time: 'Night, 4–5 July 1809', caption: 'Learning from Aspern-Essling, Napoleon bridges the Danube from Lobau with many bridges and crosses in a thunderstorm with over 150,000 men. An evening attack on the Russbach heights fails.', move: { dav: [0.55, 0.0], mass: [-0.35, 0.0], macd: [0.0, 0.0] }, arrows: [[0.0, -0.65, 0.0, -0.05, 'A'], [0.0, 0.0, 0.25, 0.3, 'A']] },
      { title: 'The Austrian right attacks', time: 'Morning, 6 July', caption: 'Archduke Charles attacks the French left, driving toward the Danube bridges. Masséna, carried in a carriage after a fall, swings his corps south to meet the threat.', move: { klen: [-0.55, -0.35], mass: [-0.45, -0.25] }, arrows: [[-0.7, 0.3, -0.55, -0.3, 'B']] },
      { title: 'Davout turns the flank', time: 'Late morning', caption: 'On the right, Davout’s corps storms Markgrafneusiedl and climbs onto the Russbach heights, turning the Austrian left.', move: { dav: [0.6, 0.3], aRuss: [0.25, 0.5] }, arrows: [[0.55, 0.0, 0.65, 0.25, 'A']] },
      { title: 'The grand battery and the column', time: 'Early afternoon', caption: 'A grand battery of over 100 guns blasts the Austrian centre, and Macdonald advances in a huge hollow column. It takes terrible losses but forces a gap. Archduke Charles withdraws in good order; Archduke John arrives too late. Austria asks for an armistice days later.', move: { battery: [-0.05, 0.15], macd: [-0.1, 0.3], aCen: [-0.2, 0.7], aRuss: [0.2, 0.75], klen: [-0.7, 0.55], john: [0.85, -0.15] }, arrows: [[-0.05, 0.0, -0.15, 0.3, 'A'], [0.0, -0.05, -0.1, 0.28, 'A']], broken: ['aCen'] },
    ],
  },

  'leipzig-1813': {
    scaleKm: 20,
    features: [
      { type: 'river', points: [[-0.45, 1], [-0.3, 0.3], [-0.25, -0.2], [-0.35, -1]], label: 'Elster & Pleisse' },
      { type: 'town', at: [0.0, 0.05], label: 'Leipzig' },
      { type: 'wall', points: [[-0.3, 0.05], [-0.18, 0.05]], label: 'Elster bridge' },
      { type: 'town', at: [-0.05, 0.6], label: 'Möckern' },
      { type: 'town', at: [0.1, -0.6], label: 'Wachau' },
    ],
    units: [
      u('napS', 'B', 'Napoleon (south front)', 'inf', 0.1, -0.35),
      u('napN', 'B', 'Marmont & Ney (north)', 'inf', 0.0, 0.35),
      u('sax', 'B', 'Saxon troops', 'inf', 0.35, 0.05),
      u('poni', 'B', 'Poniatowski (rearguard)', 'inf', -0.1, -0.15),
      u('schw', 'A', 'Main army (Schwarzenberg)', 'inf', 0.1, -0.9),
      u('blu', 'A', 'Army of Silesia (Blücher)', 'inf', -0.1, 0.95),
      u('bern', 'A', 'Army of the North (Bernadotte)', 'inf', 0.9, 0.6),
      u('benn', 'A', 'Army of Poland (Bennigsen)', 'inf', 0.95, -0.4),
    ],
    phases: [
      { title: 'Wachau and Möckern', time: '16 October 1813', caption: 'The Battle of the Nations: some half a million men. In the south, Napoleon nearly breaks Schwarzenberg’s main army at Wachau with a massive cavalry charge; in the north, Blücher storms Möckern against Marmont.', move: { schw: [0.1, -0.55], blu: [-0.05, 0.55], napN: [0.0, 0.3] }, arrows: [[0.1, -0.35, 0.1, -0.55, 'B'], [-0.1, 0.9, -0.05, 0.6, 'A']] },
      { title: 'The ring closes', time: '18 October', caption: 'Bernadotte and Bennigsen arrive from the north-east and east. Attacked from all sides, the French are squeezed back toward the city. Saxon troops change sides during the battle.', move: { bern: [0.45, 0.3], benn: [0.5, -0.2], schw: [0.1, -0.35], sax: [0.55, 0.1], napS: [0.05, -0.15], napN: [0.0, 0.2] }, arrows: [[0.9, 0.6, 0.45, 0.3, 'A'], [0.95, -0.4, 0.5, -0.2, 'A'], [0.35, 0.05, 0.55, 0.1, 'B']], broken: ['sax'] },
      { title: 'The bridge blown', time: '19 October', caption: 'The French retreat west through the city over a single bridge across the Elster. A corporal left to blow it does so too early, trapping some 20,000 men of the rearguard; Marshal Poniatowski drowns trying to swim the river. Napoleon’s empire east of the Rhine is lost.', move: { napS: [-0.85, 0.1], napN: [-0.85, 0.2], poni: [-0.25, 0.0], blu: [0.0, 0.2], schw: [0.05, -0.1], bern: [0.15, 0.1] }, arrows: [[0.0, 0.05, -0.85, 0.15, 'B'], [-0.05, 0.55, 0.0, 0.2, 'A']], broken: ['sax', 'poni'] },
    ],
  },

  'navarino-1827': {
    scaleKm: 6,
    features: [
      { type: 'land', poly: [[-1, 1], [-0.7, 1], [-0.65, -0.8], [-1, -0.85]], label: 'Sphacteria' },
      { type: 'land', poly: [[0.55, 1], [1, 1], [1, -1], [0.6, -1], [0.45, -0.4]], label: 'Messenian coast' },
      { type: 'fort', at: [0.6, -0.75], label: 'Navarino (Pylos)' },
      { type: 'water', at: [-0.1, 0.1], r: 0.4, label: 'Bay of Navarino' },
    ],
    units: [
      u('ottC', 'B', 'Ottoman–Egyptian line (horseshoe)', 'ship', 0.0, 0.3),
      u('ottW', 'B', 'Ottoman–Egyptian line (west)', 'ship', -0.45, 0.15),
      u('ottE', 'B', 'Ottoman–Egyptian line (east)', 'ship', 0.35, 0.05),
      u('brit', 'A', 'British squadron (Codrington, Asia)', 'ship', 0.05, -0.95),
      u('fr', 'A', 'French squadron (de Rigny)', 'ship', 0.3, -0.95),
      u('rus', 'A', 'Russian squadron (van Heiden)', 'ship', -0.2, -0.95),
    ],
    phases: [
      { title: 'Into the bay', time: '20 October 1827', caption: 'To force an end to Ottoman–Egyptian operations against the Greeks, the allied British, French and Russian squadrons sail into the bay where the fleet lies at anchor in a horseshoe.', move: { brit: [0.0, -0.2], fr: [0.25, -0.3], rus: [-0.3, -0.3] }, arrows: [[0.05, -0.9, 0.0, -0.25, 'A']] },
      { title: 'A shot near a fireship', time: 'About 2.30 p.m.', caption: 'A boat from HMS Dartmouth is sent to ask an Egyptian fireship to move. Muskets fire, the boat’s officer is killed, and firing spreads along the lines.', move: {}, arrows: [[0.35, 0.05, 0.25, -0.25, 'B'], [0.25, -0.3, 0.35, 0.0, 'A']] },
      { title: 'Four hours at anchor', time: 'Afternoon', caption: 'A close-range battle between anchored ships follows. The heavier allied ships of the line destroy their opponents one after another; the Ottoman crews set some of their own ships on fire to prevent capture.', move: { brit: [0.0, 0.05], rus: [-0.35, -0.05], fr: [0.25, -0.1] }, arrows: [[0.0, -0.2, 0.0, 0.2, 'A'], [-0.3, -0.3, -0.4, 0.05, 'A']], broken: ['ottC', 'ottW', 'ottE'] },
      { title: 'Greek independence', time: 'Evening', caption: 'Most of the Ottoman–Egyptian fleet is destroyed without the loss of a single allied ship. The last major battle fought entirely by sailing ships makes Greek independence all but certain.', move: {}, arrows: [], broken: ['ottC', 'ottW', 'ottE'] },
    ],
  },

  'alma-1854': {
    scaleKm: 8,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.75, 1], [-0.75, -1], [-1, -1]], label: 'Black Sea' },
      { type: 'river', points: [[-0.75, 0.15], [-0.3, 0.1], [0.2, 0.15], [1, 0.05]], label: 'Alma' },
      { type: 'ridge', points: [[-0.7, -0.15], [-0.2, -0.25], [0.4, -0.2], [0.9, -0.25]], label: 'Heights' },
      { type: 'fort', at: [0.35, -0.25], label: 'Great Redoubt (Kourgane Hill)' },
      { type: 'town', at: [0.0, 0.2], label: 'Bourliouk' },
    ],
    units: [
      u('fr', 'A', 'French (Saint-Arnaud, Bosquet)', 'inf', -0.5, 0.6),
      u('brL', 'A', 'British Light Division', 'inf', 0.2, 0.6),
      u('guards', 'A', 'Guards & Highlanders', 'inf', 0.5, 0.75),
      u('ruL', 'B', 'Russian left (above the cliffs)', 'inf', -0.4, -0.35),
      u('ruC', 'B', 'Russian centre', 'inf', 0.0, -0.4),
      u('redoubt', 'B', 'Great Redoubt guns', 'art', 0.35, -0.22),
      u('ruR', 'B', 'Russian right (Kazan, Vladimir regts)', 'inf', 0.6, -0.4),
    ],
    phases: [
      { title: 'The first battle in Crimea', time: '20 September 1854', caption: 'Marching south toward Sevastopol, the allied army finds Menshikov’s Russians on the heights behind the Alma, their left resting on cliffs by the sea that they think too steep to climb.', move: {}, arrows: [] },
      { title: 'Up the cliffs', time: 'Midday', caption: 'Bosquet’s French troops, including Zouaves, climb the cliffs near the sea and drag guns up a track, turning the Russian left.', move: { fr: [-0.55, -0.25] }, arrows: [[-0.5, 0.55, -0.55, -0.2, 'A']] },
      { title: 'The Great Redoubt', time: 'Afternoon', caption: 'The British cross the river under fire and advance up the slope in a two-deep line. The Light Division reaches the Great Redoubt and is driven out by a Russian counterattack.', move: { brL: [0.3, -0.15], ruR: [0.5, -0.25] }, arrows: [[0.2, 0.55, 0.32, -0.15, 'A'], [0.55, -0.35, 0.4, -0.2, 'B']] },
      { title: 'The redoubt retaken', time: 'Late afternoon', caption: 'The Guards and Highlanders advance and retake the redoubt. The Russian army withdraws to Sevastopol, but the allies do not pursue, and a year-long siege follows.', move: { guards: [0.4, -0.25], brL: [0.25, -0.2], ruR: [0.65, -0.9], ruC: [0.05, -0.9], ruL: [-0.3, -0.9], fr: [-0.3, -0.35] }, arrows: [[0.5, 0.7, 0.4, -0.2, 'A']], broken: ['redoubt', 'ruR', 'ruC', 'ruL'] },
    ],
  },

  'solferino-1859': {
    scaleKm: 20,
    features: [
      { type: 'water', poly: [[-0.7, 1], [0.0, 1], [-0.1, 0.8], [-0.5, 0.75]], label: 'Lake Garda' },
      { type: 'river', points: [[0.05, 0.8], [0.4, 0.2], [0.65, -0.4], [0.7, -1]], label: 'Mincio' },
      { type: 'hill', at: [-0.2, 0.2], r: 0.15, label: 'Solferino (tower)' },
      { type: 'town', at: [-0.45, 0.55], label: 'San Martino' },
      { type: 'town', at: [-0.45, -0.45], label: 'Medole' },
    ],
    units: [
      u('sard', 'A', 'Sardinians (Victor Emmanuel II)', 'inf', -0.8, 0.55),
      u('fC', 'A', 'French centre (Baraguay d’Hilliers, MacMahon)', 'inf', -0.75, 0.15),
      u('guard', 'A', 'Imperial Guard (Napoleon III)', 'inf', -0.9, 0.0),
      u('niel', 'A', 'Niel’s corps', 'inf', -0.75, -0.45),
      u('aN', 'B', 'Benedek (north)', 'inf', -0.25, 0.55),
      u('aC', 'B', 'Austrian centre (Solferino)', 'inf', -0.1, 0.2),
      u('aS', 'B', 'Austrian 1st Army (Wimpffen)', 'inf', -0.1, -0.4),
    ],
    phases: [
      { title: 'Collision', time: 'Dawn, 24 June 1859', caption: 'The French–Sardinian and Austrian armies — about a quarter of a million men in all — blunder into each other along a 20-km front south of Lake Garda. Franz Joseph commands in person.', move: { sard: [-0.5, 0.55], fC: [-0.4, 0.15], niel: [-0.4, -0.4] }, arrows: [[-0.8, 0.55, -0.5, 0.55, 'A'], [-0.75, 0.15, -0.4, 0.15, 'A'], [-0.75, -0.45, -0.4, -0.4, 'A']] },
      { title: 'The heights of Solferino', time: 'Midday', caption: 'Napoleon III concentrates against the Austrian centre on the heights of Solferino, using his new rifled artillery. In the north the Sardinians fight Benedek all day at San Martino.', move: { fC: [-0.25, 0.2], guard: [-0.4, 0.05] }, arrows: [[-0.4, 0.15, -0.25, 0.2, 'A'], [-0.9, 0.0, -0.4, 0.05, 'A']] },
      { title: 'The tower falls', time: 'Early afternoon', caption: 'French troops storm the village and its tower — the “spy of Italy” — splitting the Austrian army in two.', move: { fC: [-0.1, 0.2], aC: [0.25, 0.25] }, arrows: [[-0.25, 0.2, -0.1, 0.2, 'A']], broken: ['aC'] },
      { title: 'The storm', time: 'Late afternoon', caption: 'A violent thunderstorm covers the Austrian withdrawal across the Mincio. The carnage, seen by the Swiss businessman Henry Dunant, inspires the founding of the Red Cross.', move: { aN: [0.3, 0.6], aS: [0.5, -0.4], aC: [0.55, 0.15], niel: [-0.05, -0.35], sard: [-0.3, 0.55] }, arrows: [[-0.1, 0.2, 0.3, 0.2, 'A'], [-0.1, -0.4, 0.5, -0.4, 'B']], broken: ['aC', 'aS'] },
    ],
  },

  'koniggratz-1866': {
    scaleKm: 16,
    features: [
      { type: 'river', points: [[-0.5, 1], [-0.45, 0.3], [-0.5, -0.3], [-0.4, -1]], label: 'Bystřice' },
      { type: 'river', points: [[0.75, 1], [0.85, 0.2], [0.8, -0.5], [0.9, -1]], label: 'Elbe' },
      { type: 'hill', at: [0.1, 0.1], r: 0.12, label: 'Chlum' },
      { type: 'woods', at: [-0.15, 0.4], r: 0.15, label: 'Swiepwald' },
      { type: 'fort', at: [0.9, -0.45], label: 'Königgrätz' },
      { type: 'town', at: [-0.3, -0.5], label: 'Problus' },
    ],
    units: [
      u('first', 'A', 'First Army (Friedrich Karl)', 'inf', -0.75, 0.15),
      u('elbe', 'A', 'Elbe Army (Herwarth)', 'inf', -0.8, -0.55),
      u('second', 'A', 'Second Army & Guard (Crown Prince)', 'inf', 0.1, 1.0),
      u('aC', 'B', 'Austrian centre & artillery (Benedek)', 'art', 0.05, 0.05),
      u('aN', 'B', 'Austrian corps in the Swiepwald', 'inf', -0.1, 0.35),
      u('sax', 'B', 'Saxons (Crown Prince Albert)', 'inf', -0.2, -0.5),
      u('cav', 'B', 'Austrian cavalry reserve', 'cav', 0.4, -0.2),
    ],
    phases: [
      { title: 'Across the Bystřice', time: 'Morning, 3 July 1866', caption: 'Moltke’s armies, moved by railway and coordinated by telegraph, converge on Benedek. The First Army attacks frontally across the Bystřice and is pinned down by massed Austrian artillery.', move: { first: [-0.35, 0.15], elbe: [-0.5, -0.5] }, arrows: [[-0.75, 0.15, -0.35, 0.15, 'A'], [-0.8, -0.55, -0.5, -0.5, 'A']] },
      { title: 'The Swiepwald', time: 'Late morning', caption: 'Savage fighting in the Swiepwald wood draws in Austrian corps from the right flank, weakening the very sector the Second Army is about to strike. The Prussian needle gun gives its infantry a deadly edge.', move: { aN: [-0.15, 0.4] }, arrows: [[-0.35, 0.2, -0.15, 0.38, 'A'], [0.0, 0.3, -0.12, 0.4, 'B']] },
      { title: 'The Guard takes Chlum', time: 'Early afternoon', caption: 'The Crown Prince’s Second Army arrives from the north on the Austrian right flank. The Prussian Guard storms Chlum, the key of the Austrian position, almost unnoticed.', move: { second: [0.15, 0.15] }, arrows: [[0.1, 0.95, 0.12, 0.2, 'A']], broken: ['aN'] },
      { title: 'Sacrifice of the guns', time: 'Afternoon', caption: 'The Elbe Army takes Problus. Austrian gunners and cavalry sacrifice themselves to cover the retreat over the Elbe. Within weeks Austria makes peace and is excluded from German affairs; Prussia leads Germany.', move: { aC: [0.7, -0.3], sax: [0.6, -0.6], cav: [0.15, -0.05], elbe: [-0.2, -0.45], first: [0.0, 0.1] }, arrows: [[0.4, -0.2, 0.15, -0.05, 'B'], [0.05, 0.05, 0.7, -0.3, 'B']], broken: ['aN', 'aC', 'sax'] },
    ],
  },
};
