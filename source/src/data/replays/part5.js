// Tactical replays, part 5: 1697–1798. Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'zenta-1697': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[0.3, 1], [0.2, 0.3], [0.25, -0.3], [0.15, -1]], label: 'Tisza' },
      { type: 'wall', points: [[0.18, 0.05], [0.24, -0.08]], label: 'Bridge of boats' },
      { type: 'wall', points: [[0.2, 0.45], [-0.15, 0.3], [-0.25, 0.0], [-0.15, -0.3], [0.2, -0.45]], label: 'Bridgehead entrenchments' },
      { type: 'town', at: [0.55, 0.0], label: 'Sultan’s camp (east bank)' },
    ],
    units: [
      u('bh', 'B', 'Ottoman troops in the bridgehead', 'inf', 0.0, 0.0),
      u('sult', 'B', 'Mustafa II (east bank)', 'cav', 0.6, 0.0),
      u('eL', 'A', 'Imperial left', 'inf', -0.3, 0.6),
      u('eC', 'A', 'Imperial centre (Eugene)', 'inf', -0.55, 0.0),
      u('eR', 'A', 'Imperial right', 'inf', -0.3, -0.6),
      u('ecav', 'A', 'Imperial cavalry', 'cav', -0.75, 0.3),
    ],
    phases: [
      { title: 'Caught at the crossing', time: '11 September 1697', caption: 'Prince Eugene’s scouts find the Ottoman army half across the Tisza on a bridge of boats, with the sultan and cavalry already on the far bank. Eugene force-marches his army there in the afternoon.', move: {}, arrows: [[-0.75, 0.0, -0.45, 0.0, 'A']] },
      { title: 'The semicircle', time: 'About 5 p.m.', caption: 'With only a few hours of daylight left, Eugene draws his army in a semicircle around the entrenchments and attacks. His wings push along the riverbank, where the defences are weak.', move: { eL: [0.1, 0.45], eR: [0.1, -0.45], eC: [-0.3, 0.0] }, arrows: [[-0.3, 0.6, 0.1, 0.45, 'A'], [-0.3, -0.6, 0.1, -0.45, 'A']] },
      { title: 'Trapped against the river', time: 'Dusk', caption: 'Cut off from the bridge, the Ottoman troops on the west bank are killed or drowned while the sultan watches helplessly from the far side; the grand vizier is killed by his own mutinous janissaries. Within two years the Treaty of Karlowitz cedes most of Hungary to the Habsburgs.', move: { eC: [0.0, 0.0], bh: [0.2, 0.0], sult: [0.9, 0.3] }, arrows: [[-0.3, 0.0, 0.05, 0.0, 'A'], [0.6, 0.0, 0.9, 0.3, 'B']], broken: ['bh'] },
    ],
  },

  'narva-1700': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[0.75, 1], [0.7, 0.3], [0.65, -0.3], [0.7, -1]], label: 'Narva' },
      { type: 'fort', at: [0.85, 0.0], label: 'Narva fortress' },
      { type: 'wall', points: [[0.7, 0.75], [0.0, 0.6], [-0.35, 0.0], [0.0, -0.6], [0.65, -0.75]], label: 'Russian circumvallation' },
      { type: 'wall', points: [[0.62, 0.8], [0.78, 0.8]], label: 'Kamperholm bridge' },
    ],
    units: [
      u('rN', 'B', 'Russian right (Sheremetev’s horse)', 'cav', 0.1, 0.55),
      u('rC', 'B', 'Russian centre (de Croÿ)', 'inf', -0.25, 0.0),
      u('rS', 'B', 'Russian left', 'inf', 0.1, -0.55),
      u('guard', 'B', 'Preobrazhensky & Semyonovsky Guards', 'inf', 0.5, 0.7),
      u('s1', 'A', 'Swedish column (Rehnskiöld)', 'inf', -0.75, 0.2),
      u('s2', 'A', 'Swedish column (Vellingk)', 'inf', -0.75, -0.2),
      u('charles', 'A', 'Charles XII', 'cav', -0.9, 0.0),
    ],
    phases: [
      { title: 'Straight from the march', time: '30 November 1700', caption: 'Charles XII arrives with about 10,000 tired men before a Russian army three or four times larger, stretched thinly along siege lines several kilometres long. He attacks at once.', move: {}, arrows: [] },
      { title: 'Out of the blizzard', time: 'About 2 p.m.', caption: 'A snowstorm blows into the defenders’ faces. Two Swedish assault columns cross the ditch with fascines and break through the Russian centre.', move: { s1: [-0.25, 0.15], s2: [-0.25, -0.15] }, arrows: [[-0.75, 0.2, -0.28, 0.15, 'A'], [-0.75, -0.2, -0.28, -0.15, 'A']], broken: ['rC'] },
      { title: 'The bridge collapses', time: 'Afternoon', caption: 'Panic spreads. Russian troops turn on their foreign officers; fugitives crowd the bridge over the Narva, which collapses. Sheremetev’s cavalry swims the river. The Guards regiments hold out behind wagons near the bridge.', move: { rN: [0.85, 0.95], s1: [0.25, 0.35], rC: [0.55, 0.8] }, arrows: [[0.0, 0.5, 0.7, 0.8, 'B'], [-0.25, 0.15, 0.25, 0.35, 'A']], broken: ['rC', 'rN'] },
      { title: 'Surrender', time: 'Night', caption: 'De Croÿ and the foreign officers surrender to the Swedes; the rest of the army is allowed to leave without its artillery. Charles turns on Poland, giving Peter the Great years to rebuild his army.', move: { s2: [0.25, -0.4], rS: [0.5, -0.75] }, arrows: [[-0.25, -0.15, 0.25, -0.4, 'A']], broken: ['rC', 'rN', 'rS'] },
    ],
  },

  'poltava-1709': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[0.85, 1], [0.8, 0.3], [0.9, -0.4], [0.85, -1]], label: 'Vorskla' },
      { type: 'fort', at: [0.25, 0.55], label: 'Russian fortified camp' },
      { type: 'wall', points: [[-0.4, -0.05], [0.4, -0.05]], label: 'Redoubts (line)', dashed: true },
      { type: 'wall', points: [[0.0, -0.05], [0.0, -0.55]], label: 'Redoubts (stem)', dashed: true },
      { type: 'woods', at: [-0.75, 0.3], r: 0.2 },
      { type: 'town', at: [0.6, -0.85], label: 'Poltava (besieged)' },
    ],
    units: [
      u('peter', 'A', 'Russian infantry (Peter, Sheremetev)', 'inf', 0.25, 0.55),
      u('mensh', 'A', 'Menshikov’s cavalry', 'cav', 0.2, 0.15),
      u('redo', 'A', 'Redoubt garrisons', 'fort', 0.0, -0.3),
      u('sinf', 'B', 'Swedish infantry (Lewenhaupt)', 'inf', 0.0, -0.85),
      u('roos', 'B', 'Roos’ column', 'inf', -0.25, -0.75),
      u('scav', 'B', 'Swedish cavalry (Rehnskiöld)', 'cav', 0.3, -0.85),
      u('charles', 'B', 'Charles XII (wounded, in a litter)', 'inf', 0.1, -0.95),
    ],
    phases: [
      { title: 'The dawn attack', time: '8 July 1709 (27 June O.S.)', caption: 'With Charles XII wounded in the foot and carried in a litter, the Swedish army attacks at dawn through a T-shaped line of Russian redoubts.', move: { sinf: [-0.15, -0.3], scav: [0.25, -0.2], roos: [-0.1, -0.4] }, arrows: [[0.0, -0.8, -0.15, -0.3, 'B'], [0.3, -0.8, 0.25, -0.2, 'B']] },
      { title: 'A column lost', time: 'Early morning', caption: 'The Swedish cavalry drives back Menshikov’s horse, but the advance becomes confused. Roos’ column, stuck attacking a redoubt, is cut off and forced to surrender.', move: { sinf: [-0.55, 0.05], scav: [-0.5, 0.25], mensh: [0.35, 0.35], roos: [-0.35, -0.35] }, arrows: [[-0.15, -0.3, -0.55, 0.05, 'B'], [0.3, 0.35, -0.3, -0.3, 'A']], broken: ['roos'] },
      { title: 'Peter comes out', time: 'About 9 a.m.', caption: 'Peter leads his much larger army out of the camp and forms two long lines. About 4,000 Swedish infantry advance against more than 20,000 Russians in the open.', move: { peter: [-0.2, 0.25], sinf: [-0.35, 0.15] }, arrows: [[0.25, 0.5, -0.15, 0.28, 'A'], [-0.55, 0.05, -0.35, 0.15, 'B']] },
      { title: 'The Swedish army destroyed', time: 'Late morning', caption: 'The thin Swedish line is enveloped and shot to pieces in a short, bloody fight. Days later most of the remaining army surrenders at Perevolochna; Charles escapes into Ottoman territory. Russia replaces Sweden as the great power of the north.', move: { peter: [-0.4, 0.1], mensh: [-0.6, 0.35], sinf: [-0.75, -0.3], charles: [-0.9, -0.85] }, arrows: [[-0.2, 0.25, -0.4, 0.12, 'A'], [0.35, 0.35, -0.6, 0.35, 'A']], broken: ['roos', 'sinf', 'scav'] },
    ],
  },

  'culloden-1746': {
    scaleKm: 1.6,
    features: [
      { type: 'wall', points: [[-0.85, -0.35], [0.4, -0.25], [0.45, -0.95]], label: 'Culwhiniac enclosure walls' },
      { type: 'wall', points: [[-0.85, 0.65], [-0.2, 0.75]], label: 'Culloden Park wall' },
      { type: 'marsh', at: [0.0, 0.25], r: 0.2, label: 'Boggy ground' },
    ],
    units: [
      u('jR', 'B', 'Jacobite right (Atholl men, Camerons)', 'inf', -0.55, -0.15),
      u('jC', 'B', 'Jacobite centre (clans)', 'inf', -0.55, 0.15),
      u('jL', 'B', 'Jacobite left (MacDonalds)', 'inf', -0.5, 0.5),
      u('jpr', 'B', 'Charles Edward Stuart', 'cav', -0.85, 0.15),
      u('gL', 'A', 'Government left (Barrell’s, Munro’s)', 'inf', 0.45, -0.1),
      u('gR', 'A', 'Government right', 'inf', 0.45, 0.45),
      u('gart', 'A', 'Government guns', 'art', 0.35, 0.15),
      u('gdrag', 'A', 'Dragoons', 'cav', 0.6, -0.6),
      u('wolfe', 'A', 'Wolfe’s regiment', 'inf', 0.25, -0.3),
    ],
    phases: [
      { title: 'On the open moor', time: '16 April 1746', caption: 'After a failed night march, the exhausted Jacobite army draws up on Drummossie Moor — open ground that suits the government artillery and cavalry.', move: {}, arrows: [] },
      { title: 'Grapeshot', time: 'About 1 p.m.', caption: 'For roughly twenty minutes, government cannon and then grapeshot tear into the waiting Highland ranks.', move: {}, arrows: [[0.35, 0.15, -0.5, 0.15, 'A']] },
      { title: 'The charge', time: 'Minutes later', caption: 'The Highland charge goes in across boggy ground. On the right it crashes into Barrell’s regiment, but the second line holds, and Wolfe’s regiment fires into the flank of the attackers. On the left the MacDonalds, slowed by the bog, never reach the line.', move: { jR: [0.35, -0.12], jC: [0.2, 0.05], jL: [-0.1, 0.45] }, arrows: [[-0.55, -0.15, 0.35, -0.12, 'B'], [0.25, -0.3, 0.3, -0.15, 'A']] },
      { title: 'The rout', time: 'Within an hour', caption: 'The Jacobite army breaks; government dragoons ride round through the enclosures to cut down fugitives, and no quarter is given in the pursuit. The rising is over; the Highlands are brutally repressed.', move: { jR: [-0.8, -0.8], jC: [-0.9, 0.0], jL: [-0.95, 0.65], jpr: [-1, 0.5], gdrag: [-0.4, -0.55] }, arrows: [[0.6, -0.6, -0.4, -0.55, 'A']], broken: ['jR', 'jC', 'jL'] },
    ],
  },

  'leuthen-1757': {
    scaleKm: 10,
    features: [
      { type: 'town', at: [0.15, 0.0], label: 'Leuthen' },
      { type: 'town', at: [0.0, 0.7], label: 'Nypern' },
      { type: 'town', at: [0.05, -0.65], label: 'Sagschütz' },
      { type: 'ridge', points: [[-0.55, 0.5], [-0.5, 0.0], [-0.55, -0.55]], label: 'Low hills (screen)' },
    ],
    units: [
      u('aN', 'B', 'Austrian right (Lucchesi)', 'cav', 0.0, 0.6),
      u('aC', 'B', 'Austrian centre', 'inf', 0.05, 0.1),
      u('aS', 'B', 'Austrian left (Württembergers)', 'inf', 0.05, -0.55),
      u('pfeint', 'A', 'Prussian feint (cavalry)', 'cav', -0.55, 0.65),
      u('pmain', 'A', 'Prussian main army (Frederick)', 'inf', -0.75, 0.0),
      u('drie', 'A', 'Driesen’s cavalry', 'cav', -0.75, 0.3),
    ],
    phases: [
      { title: 'The feint', time: 'Morning, 5 December 1757', caption: 'Frederick’s army, half the size of the Austrians’, approaches from the west. A cavalry demonstration against the Austrian right draws Austrian reserves north.', move: { pfeint: [-0.3, 0.6], aN: [0.0, 0.65] }, arrows: [[-0.55, 0.65, -0.3, 0.6, 'A']] },
      { title: 'Behind the hills', time: 'Late morning', caption: 'Hidden by the low hills, the main Prussian army marches south across the Austrian front and wheels to face the Austrian left flank.', move: { pmain: [-0.35, -0.75] }, arrows: [[-0.75, 0.0, -0.65, -0.55, 'A'], [-0.65, -0.55, -0.35, -0.75, 'A']] },
      { title: 'The oblique order', time: '1 p.m.', caption: 'Prussian battalions advance in echelon against the Württembergers, rolling up the Austrian flank from the south.', move: { pmain: [0.05, -0.4], aS: [0.3, -0.7] }, arrows: [[-0.35, -0.75, 0.05, -0.45, 'A']], broken: ['aS'] },
      { title: 'At Leuthen church', time: 'About 4 p.m.', caption: 'The Austrians form a new front around Leuthen village, where the churchyard is fought over. Lucchesi’s cavalry moves to strike the Prussian flank — and Driesen’s cavalry hits it first. The Austrian army breaks.', move: { aC: [0.2, 0.0], aN: [-0.1, 0.25], drie: [-0.2, 0.3], pmain: [0.1, -0.1] }, arrows: [[-0.75, 0.3, -0.2, 0.3, 'A'], [0.0, 0.6, -0.1, 0.3, 'B'], [0.05, -0.4, 0.12, -0.05, 'A']], broken: ['aS', 'aN', 'aC'] },
    ],
  },

  'rossbach-1757': {
    scaleKm: 6,
    features: [
      { type: 'hill', at: [0.35, 0.15], r: 0.2, label: 'Janus hill' },
      { type: 'hill', at: [0.2, 0.45], r: 0.16, label: 'Polzen hill' },
      { type: 'town', at: [-0.35, 0.7], label: 'Rossbach' },
      { type: 'town', at: [0.0, -0.75], label: 'Pettstädt' },
    ],
    units: [
      u('pcamp', 'A', 'Prussian army (Frederick)', 'inf', -0.3, 0.55),
      u('seyd', 'A', 'Seydlitz’s cavalry', 'cav', -0.15, 0.7),
      u('part', 'A', 'Prussian battery', 'art', 0.35, 0.2),
      u('allc', 'B', 'Allied cavalry (head of column)', 'cav', -0.6, -0.5),
      u('alli', 'B', 'French & Reichsarmee columns (Soubise)', 'inf', -0.8, -0.65),
    ],
    phases: [
      { title: 'The flank march', time: '5 November 1757', caption: 'The Franco-Imperial army, twice the size of Frederick’s, sets out in long columns to march around the Prussian left and cut it off.', move: { allc: [0.0, -0.45], alli: [-0.35, -0.6] }, arrows: [[-0.6, -0.5, 0.0, -0.45, 'B'], [0.0, -0.45, 0.4, -0.2, 'B']] },
      { title: 'The camp vanishes', time: 'About 2.30 p.m.', caption: 'Frederick suddenly strikes camp. The allies think the Prussians are retreating. In fact the army is moving east behind the hills.', move: { seyd: [0.15, 0.5], pcamp: [0.1, 0.3] }, arrows: [[-0.15, 0.7, 0.15, 0.5, 'A'], [-0.3, 0.55, 0.1, 0.3, 'A']] },
      { title: 'Seydlitz', time: 'About 3.30 p.m.', caption: 'Seydlitz’s cavalry bursts over the hill onto the head of the marching columns and scatters the allied cavalry. The battery on the Janus hill opens fire.', move: { seyd: [0.3, -0.15], allc: [0.5, -0.6] }, arrows: [[0.15, 0.5, 0.3, -0.1, 'A'], [0.35, 0.2, 0.15, -0.3, 'A']], broken: ['allc'] },
      { title: 'Ninety minutes', time: 'Before dusk', caption: 'Prussian infantry and Seydlitz’s re-formed squadrons crush the confused columns. The battle lasts about ninety minutes; Prussian losses are a few hundred, allied losses several thousand, many of them prisoners.', move: { pcamp: [0.05, -0.2], seyd: [-0.3, -0.45], alli: [-0.85, -0.95] }, arrows: [[0.1, 0.3, 0.05, -0.15, 'A'], [0.3, -0.15, -0.3, -0.45, 'A']], broken: ['allc', 'alli'] },
    ],
  },

  'kunersdorf-1759': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[-0.9, 1], [-0.85, 0.2], [-0.95, -1]], label: 'Oder' },
      { type: 'hill', at: [0.55, 0.3], r: 0.18, label: 'Mühlberg' },
      { type: 'hill', at: [-0.15, 0.0], r: 0.2, label: 'Spitzberg' },
      { type: 'river', points: [[0.25, 0.6], [0.2, 0.15], [0.3, -0.3]], label: 'Kuhgrund ravine' },
      { type: 'town', at: [0.2, -0.55], label: 'Kunersdorf' },
    ],
    units: [
      u('rL', 'A', 'Russian left (Mühlberg)', 'inf', 0.55, 0.3),
      u('rC', 'A', 'Russian centre (Saltykov)', 'inf', 0.05, 0.1),
      u('rR', 'A', 'Russian right (Spitzberg)', 'inf', -0.2, 0.05),
      u('laud', 'A', 'Laudon’s Austrians', 'cav', -0.45, -0.3),
      u('fred', 'B', 'Prussian main army (Frederick)', 'inf', 0.85, 0.55),
      u('seyd', 'B', 'Seydlitz’s cavalry', 'cav', 0.7, -0.35),
    ],
    phases: [
      { title: 'Another Leuthen?', time: '12 August 1759', caption: 'After a long night march around the Russian position, Frederick attacks the entrenched Russian–Austrian army on the heights east of Frankfurt an der Oder from the north-east.', move: { fred: [0.7, 0.4] }, arrows: [[0.85, 0.55, 0.6, 0.35, 'B']] },
      { title: 'The Mühlberg falls', time: 'Midday', caption: 'The Prussians storm the Mühlberg and take its guns. Frederick, believing the battle won, refuses to stop.', move: { fred: [0.45, 0.25], rL: [0.2, 0.4] }, arrows: [[0.7, 0.4, 0.45, 0.25, 'B']], broken: ['rL'] },
      { title: 'Trapped in the ravines', time: 'Afternoon', caption: 'The exhausted, thirsty infantry gets caught in the Kuhgrund ravine and sandy ground under heavy fire. Assaults on the Spitzberg fail; Seydlitz is wounded leading a charge.', move: { fred: [0.15, 0.1], seyd: [0.1, -0.25] }, arrows: [[0.45, 0.25, 0.15, 0.1, 'B'], [0.7, -0.35, 0.1, -0.2, 'B']], broken: ['rL', 'seyd'] },
      { title: '“All is lost”', time: 'Evening', caption: 'Laudon’s cavalry charges the disordered Prussians and the army dissolves. Frederick writes that he has barely 3,000 men left with him and thinks of abdication, but the allies fail to follow up — the “Miracle of the House of Brandenburg”.', move: { laud: [0.2, -0.05], fred: [0.95, 0.85], seyd: [0.95, -0.6] }, arrows: [[-0.45, -0.3, 0.2, -0.05, 'A'], [-0.2, 0.05, 0.1, 0.1, 'A']], broken: ['fred', 'seyd'] },
    ],
  },

  'quiberon-bay-1759': {
    scaleKm: 25,
    features: [
      { type: 'land', poly: [[-0.2, 1], [1, 1], [1, -0.2], [0.6, 0.0], [0.3, 0.45], [0.0, 0.55]], label: 'Brittany coast' },
      { type: 'land', poly: [[-0.35, 0.55], [-0.25, 0.55], [-0.2, -0.3], [-0.3, -0.3]], label: 'Quiberon peninsula' },
      { type: 'marsh', at: [-0.05, -0.15], r: 0.12, label: 'Les Cardinaux shoals' },
      { type: 'water', at: [0.35, 0.25], r: 0.2, label: 'Quiberon Bay' },
      { type: 'water', poly: [[0.4, 0.26], [0.56, 0.1], [0.84, 0.46], [0.86, 0.62], [0.68, 0.64]], label: 'Vilaine' },
    ],
    units: [
      u('conf', 'B', 'French fleet (Conflans)', 'ship', 0.05, -0.35),
      u('frear', 'B', 'French rear', 'ship', -0.2, -0.55),
      u('hawke', 'A', 'Hawke’s ships of the line', 'ship', -0.8, -0.6),
      u('hawke2', 'A', 'Hawke’s leading ships', 'ship', -0.6, -0.4),
    ],
    phases: [
      { title: 'A gale from the west', time: '20 November 1759', caption: 'Conflans has slipped out of Brest to escort an invasion of Britain. Sighted by Hawke, he runs for the shelter of Quiberon Bay in a rising gale.', move: { conf: [0.25, 0.1] }, arrows: [[0.05, -0.35, 0.25, 0.05, 'B'], [-0.8, -0.6, -0.4, -0.4, 'A']] },
      { title: 'Hawke follows him in', time: 'Afternoon', caption: 'Believing no enemy will follow among unknown rocks and shoals in a storm, Conflans leads his fleet into the bay. Hawke, without charts, follows him in at full sail.', move: { hawke2: [-0.05, -0.3], hawke: [-0.3, -0.45], frear: [0.0, -0.25] }, arrows: [[-0.6, -0.4, -0.05, -0.28, 'A']] },
      { title: 'Ships lost in the storm', time: 'Late afternoon', caption: 'The French rear is overtaken. Thésée founders with her lower gunports open; Superbe sinks; Formidable is captured. In the dark, Héros and the flagship Soleil Royal run aground and are burned.', move: { hawke2: [0.2, 0.0], conf: [0.45, 0.35] }, arrows: [[-0.05, -0.28, 0.2, 0.0, 'A']], broken: ['frear'] },
      { title: 'The invasion abandoned', time: '21 November and after', caption: 'Surviving French ships escape up the Vilaine or flee to Rochefort. Two British ships are wrecked on the shoals. The invasion of Britain is abandoned — the climax of Britain’s “year of victories”.', move: { conf: [0.75, 0.55] }, arrows: [[0.45, 0.35, 0.75, 0.55, 'B']], broken: ['frear', 'conf'] },
    ],
  },

  'chesma-1770': {
    scaleKm: 10,
    features: [
      { type: 'land', poly: [[0.2, 1], [1, 1], [1, -1], [0.45, -1], [0.55, -0.3], [0.35, 0.3]], label: 'Anatolian coast' },
      { type: 'water', at: [0.6, 0.0], r: 0.15, label: 'Çeşme bay' },
      { type: 'land', poly: [[-1, 0.6], [-0.6, 0.65], [-0.55, -0.6], [-1, -0.65]], label: 'Chios' },
    ],
    units: [
      u('ofleet', 'B', 'Ottoman fleet', 'ship', 0.0, 0.1),
      u('rfleet', 'A', 'Russian squadron (Orlov, Spiridov)', 'ship', -0.35, -0.3),
      u('fire', 'A', 'Fireships', 'ship', -0.3, -0.5),
      u('greig', 'A', 'Greig’s ships', 'ship', -0.2, 0.25),
    ],
    phases: [
      { title: 'The Chios strait', time: '5 July 1770', caption: 'A Russian squadron that has sailed all the way from the Baltic attacks the Ottoman fleet in the strait between Chios and the Anatolian coast. The flagships of both sides are lost when one burns and blows up beside the other.', move: { rfleet: [-0.1, -0.05], ofleet: [0.15, 0.05] }, arrows: [[-0.35, -0.3, -0.1, -0.05, 'A']] },
      { title: 'Into the bay', time: '5–6 July', caption: 'The Ottoman fleet withdraws into the narrow bay of Çeşme, where its ships lie packed together under the shore batteries.', move: { ofleet: [0.55, 0.0] }, arrows: [[0.15, 0.05, 0.5, 0.0, 'B']] },
      { title: 'Fireships at night', time: 'Night, 6–7 July', caption: 'After a bombardment, four fireships are sent into the bay. One grapples an Ottoman ship of the line and sets it ablaze; the fire spreads from ship to ship across the crowded anchorage.', move: { fire: [0.5, -0.05], greig: [0.3, 0.1] }, arrows: [[-0.3, -0.5, 0.48, -0.05, 'A'], [-0.2, 0.25, 0.3, 0.1, 'A']], broken: ['ofleet'] },
      { title: 'The fleet destroyed', time: 'Dawn, 7 July', caption: 'Almost the entire Ottoman fleet is burned; one ship of the line is captured. Russia gains command of the Aegean for the rest of the war.', move: { rfleet: [0.25, -0.1] }, arrows: [], broken: ['ofleet'] },
    ],
  },

  'nile-1798': {
    scaleKm: 8,
    features: [
      { type: 'land', poly: [[-1, -0.55], [0.3, -0.75], [1, -0.4], [1, -1], [-1, -1]], label: 'Egyptian coast' },
      { type: 'land', poly: [[-0.95, 0.35], [-0.75, 0.4], [-0.7, 0.25], [-0.9, 0.2]], label: 'Aboukir Island' },
      { type: 'marsh', at: [-0.4, 0.05], r: 0.22, label: 'Shoals' },
      { type: 'town', at: [-0.85, -0.7], label: 'Aboukir' },
    ],
    units: [
      u('fvan', 'B', 'French van', 'ship', -0.45, 0.25),
      u('orient', 'B', 'L’Orient (Brueys)', 'ship', 0.0, 0.05),
      u('frear', 'B', 'French rear (Villeneuve)', 'ship', 0.45, -0.15),
      u('gol', 'A', 'Goliath & leading ships (inside)', 'ship', -0.9, 0.85),
      u('nelson', 'A', 'Nelson’s ships (outside)', 'ship', -0.6, 0.95),
      u('late', 'A', 'Later arrivals', 'ship', -0.2, 1.0),
    ],
    phases: [
      { title: 'At anchor in the bay', time: 'Afternoon, 1 August 1798', caption: 'The French fleet that carried Bonaparte to Egypt lies anchored in a line in Aboukir Bay, its admiral believing the shoals protect its landward side. Nelson attacks at once, with evening approaching.', move: {}, arrows: [] },
      { title: 'Round the head of the line', time: 'About 6.30 p.m.', caption: 'Captain Foley’s Goliath rounds the head of the French line and anchors on its landward side, where the French guns are not even cleared for action. More British ships follow inside; Nelson’s Vanguard anchors outside. The French van is caught between two fires.', move: { gol: [-0.45, 0.12], nelson: [-0.4, 0.38] }, arrows: [[-0.9, 0.85, -0.65, 0.2, 'A'], [-0.65, 0.2, -0.45, 0.12, 'A'], [-0.6, 0.95, -0.4, 0.4, 'A']] },
      { title: 'L’Orient explodes', time: 'About 10 p.m.', caption: 'The French van is overwhelmed ship by ship. The 120-gun flagship L’Orient catches fire and blows up in a blast seen from Alexandria; Brueys has already been killed.', move: { late: [0.05, 0.25] }, arrows: [[-0.2, 1.0, 0.05, 0.3, 'A']], broken: ['fvan', 'orient'] },
      { title: 'The army stranded', time: '2–3 August', caption: 'Only two French ships of the line and two frigates escape with Villeneuve. Bonaparte’s army is cut off in Egypt, and Britain controls the Mediterranean.', move: { frear: [0.95, 0.4] }, arrows: [[0.45, -0.15, 0.95, 0.4, 'B']], broken: ['fvan', 'orient'], hidden: ['orient'] },
    ],
  },
};
