// Tactical replays, part 1: 197–955. Same format as src/data/replays.js.
// Positions are schematic but oriented with north up; where the exact site is disputed
// (the Catalaunian Plains, Nahavand, Tours, Lechfeld) the layout follows the main sources' description.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'lugdunum-197': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[0.35, 1], [0.3, 0.3], [0.2, -0.55], [0.1, -1]], label: 'Saône' },
      { type: 'town', at: [0.05, -0.85], label: 'Lugdunum' },
      { type: 'marsh', at: [-0.15, -0.05], r: 0.14, label: 'Hidden pits' },
      { type: 'road', points: [[0.1, -0.85], [0.0, 0.0], [-0.1, 0.95]] },
    ],
    units: [
      u('sevL', 'A', 'Severan left', 'inf', -0.4, 0.5),
      u('sevR', 'A', 'Severan right', 'inf', 0.25, 0.5),
      u('sev', 'A', 'Severus & Praetorians', 'inf', -0.1, 0.65),
      u('laet', 'A', 'Laetus’ cavalry (held back)', 'cav', 0.5, 0.85),
      u('albR', 'B', 'Albinus’ right', 'inf', -0.35, -0.25),
      u('albL', 'B', 'Albinus’ left', 'inf', 0.25, -0.25),
      u('alb', 'B', 'Clodius Albinus', 'inf', 0, -0.55),
    ],
    phases: [
      { title: 'Two emperors', time: '19 February 197', caption: 'Two Roman armies, each perhaps 75,000–150,000 strong by ancient estimates, meet north of Lugdunum to decide who rules the empire.', move: {}, arrows: [[-0.1, 0.6, -0.1, 0.15, 'A']] },
      { title: 'Albinus’ left gives way', time: 'Morning', caption: 'On one wing Albinus’ troops are routed and driven back toward their camp.', move: { sevR: [0.25, -0.05], albL: [0.3, -0.55] }, arrows: [[0.25, 0.45, 0.25, -0.05, 'A']], broken: ['albL'] },
      { title: 'The pits', time: 'Midday', caption: 'On the other wing Albinus’ men fall back on purpose, luring the Severans onto ground riddled with concealed pits. The front ranks fall in, and Severus is thrown from his horse; he tears off his imperial cloak to avoid being recognised.', move: { sevL: [-0.2, -0.05], albR: [-0.3, 0.15], sev: [-0.15, 0.25] }, arrows: [[-0.35, 0.45, -0.18, 0.0, 'A'], [-0.45, -0.25, -0.35, 0.15, 'B']], broken: ['albL', 'sevL'] },
      { title: 'Laetus charges', time: 'Afternoon', caption: 'Laetus, who had kept his cavalry out of the fight — perhaps waiting to see who would win — finally charges. Albinus’ army breaks and Lugdunum is sacked; Albinus dies soon after.', move: { laet: [-0.2, -0.3], albR: [-0.4, -0.65], alb: [0.05, -0.85] }, arrows: [[0.5, 0.85, -0.2, -0.25, 'A']], broken: ['albL', 'albR', 'alb'] },
    ],
  },

  'milvian-bridge-312': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[-1, -0.25], [-0.4, -0.45], [0.1, -0.4], [0.6, -0.6], [1, -0.55]], label: 'Tiber' },
      { type: 'road', points: [[0.15, 1], [0.05, 0.2], [0.0, -0.42], [-0.05, -1]], label: 'Via Flaminia' },
      { type: 'wall', points: [[-0.02, -0.38], [0.03, -0.5]], label: 'Milvian Bridge (stone)' },
      { type: 'wall', points: [[-0.25, -0.4], [-0.22, -0.52]], label: 'Pontoon bridge', dashed: true },
      { type: 'town', at: [0.05, -0.9], label: 'To Rome' },
    ],
    units: [
      u('ccav', 'A', 'Constantine’s Gallic cavalry', 'cav', -0.45, 0.55),
      u('cinf', 'A', 'Constantine’s veteran infantry', 'inf', 0.05, 0.5),
      u('ccav2', 'A', 'Cavalry (right)', 'cav', 0.5, 0.5),
      u('mcav', 'B', 'Maxentius’ cavalry', 'cav', -0.45, 0.0),
      u('minf', 'B', 'Maxentius’ infantry', 'inf', 0.05, -0.05),
      u('prae', 'B', 'Praetorian Guard', 'inf', 0.4, -0.1),
      u('max', 'B', 'Maxentius', 'cav', -0.15, -0.25),
    ],
    phases: [
      { title: 'The river at his back', time: '28 October 312', caption: 'Maxentius leaves the walls of Rome and deploys north of the Tiber, with only the old stone bridge and a pontoon bridge behind him.', move: {}, arrows: [[0.05, 0.6, 0.05, 0.2, 'A']] },
      { title: 'The cavalry clash', time: 'Morning', caption: 'Constantine’s Gallic cavalry charges and breaks Maxentius’ horsemen on the wings.', move: { ccav: [-0.4, 0.1], mcav: [-0.55, -0.2], ccav2: [0.5, 0.1] }, arrows: [[-0.45, 0.5, -0.42, 0.1, 'A'], [0.5, 0.45, 0.5, 0.12, 'A']], broken: ['mcav'] },
      { title: 'The line is pushed back', time: 'Midday', caption: 'The veteran infantry advances, pressing Maxentius’ line toward the river. The Praetorians stand and fight where they are.', move: { cinf: [0.05, 0.0], minf: [0.0, -0.28], ccav: [-0.25, -0.15] }, arrows: [[0.05, 0.45, 0.05, 0.05, 'A']], broken: ['mcav', 'minf'] },
      { title: 'The bridge collapses', time: 'Afternoon', caption: 'The retreat becomes a rush for the crossings. The pontoon bridge gives way under the fugitives and Maxentius drowns in the Tiber. Constantine enters Rome the next day.', move: { max: [-0.23, -0.5], minf: [-0.1, -0.6], cinf: [0.0, -0.3] }, arrows: [[0.0, -0.2, -0.2, -0.45, 'B'], [0.05, 0.0, 0.0, -0.3, 'A']], broken: ['mcav', 'minf', 'prae', 'max'], hidden: ['mcav'] },
    ],
  },

  'catalaunian-plains-451': {
    scaleKm: 8,
    features: [
      { type: 'ridge', points: [[-0.75, 0.15], [-0.45, 0.25], [-0.15, 0.2]], label: 'Contested ridge' },
      { type: 'fort', at: [0.15, -0.75], label: 'Hun wagon laager' },
      { type: 'river', points: [[1, 0.9], [0.75, 0.3], [0.8, -0.3], [1, -0.9]] },
    ],
    units: [
      u('aet', 'A', 'Aetius’ Romans (left)', 'inf', -0.6, 0.55),
      u('alans', 'A', 'Alans of Sangiban (centre)', 'cav', 0.0, 0.55),
      u('theo', 'A', 'Visigoths of Theodoric (right)', 'inf', 0.5, 0.55),
      u('thor', 'A', 'Thorismund’s Visigoths', 'cav', -0.3, 0.7),
      u('huns', 'B', 'Huns (Attila, centre)', 'cav', 0.05, -0.25),
      u('ostro', 'B', 'Ostrogoths', 'inf', 0.5, -0.25),
      u('gep', 'B', 'Gepids & subject peoples', 'inf', -0.5, -0.3),
    ],
    phases: [
      { title: 'Facing the coalition', time: 'June 451', caption: 'Retreating from Orléans, Attila turns to face Aetius’ coalition of Romans, Visigoths, Alans and Franks. Aetius places the doubtful Alans in the centre, between Romans and Visigoths.', move: {}, arrows: [] },
      { title: 'Race for the ridge', time: 'Afternoon', caption: 'Both sides try to seize the high ground. Thorismund and Aetius reach the crest first and throw back the Hunnic attack on it.', move: { thor: [-0.45, 0.25], aet: [-0.55, 0.3], gep: [-0.5, -0.05] }, arrows: [[-0.3, 0.65, -0.45, 0.28, 'A'], [-0.5, -0.25, -0.48, 0.1, 'B']] },
      { title: 'Theodoric falls', time: 'Late afternoon', caption: 'Attila’s Huns strike the centre and the Ostrogoths engage the Visigoths. In the fighting the old Visigothic king Theodoric is killed.', move: { huns: [0.05, 0.3], ostro: [0.5, 0.25], alans: [0.0, 0.42] }, arrows: [[0.05, -0.2, 0.05, 0.25, 'B'], [0.5, -0.2, 0.5, 0.2, 'B']] },
      { title: 'Back to the wagons', time: 'Evening', caption: 'Thorismund charges down from the ridge into the Hunnic flank. Attila is driven back into his wagon laager, where he reportedly prepares a funeral pyre of saddles. The coalition does not storm the camp, and the Huns withdraw.', move: { thor: [-0.1, -0.15], huns: [0.15, -0.65], ostro: [0.35, -0.55], gep: [-0.15, -0.65] }, arrows: [[-0.45, 0.25, -0.1, -0.1, 'A'], [0.05, 0.3, 0.15, -0.6, 'B']], broken: ['huns', 'gep'] },
    ],
  },

  'cap-bon-468': {
    scaleKm: 30,
    features: [
      { type: 'land', poly: [[-1, 0.08], [-0.5, 0.04], [0.2, 0.32], [0.4, 0.75], [0.1, 1], [-1, 1]], label: 'Cape Bon peninsula' },
      { type: 'land', poly: [[-1, -1], [-0.2, -1], [-0.6, -0.5], [-1, -0.45]] },
      { type: 'town', at: [-0.85, -0.6], label: 'Towards Carthage' },
    ],
    units: [
      u('vfire', 'A', 'Vandal fireships', 'ship', -0.6, -0.15),
      u('vfleet', 'A', 'Vandal fleet (Genseric)', 'ship', -0.75, -0.3),
      u('rfleet', 'B', 'Roman fleet at anchor (Basiliscus)', 'ship', 0.25, -0.15),
      u('rfleet2', 'B', 'Roman transports', 'ship', 0.45, -0.35),
    ],
    phases: [
      { title: 'The great armada', time: '468', caption: 'The largest Roman expedition of the age, a joint Eastern–Western fleet under Basiliscus, anchors off Cape Bon to retake Africa from the Vandals.', move: {}, arrows: [] },
      { title: 'Five days’ truce', time: 'Days later', caption: 'Basiliscus grants Genseric a truce of five days. Genseric uses it to prepare fireships and wait for a favourable wind.', move: { vfleet: [-0.6, -0.3] }, arrows: [] },
      { title: 'Fireships', time: 'When the wind turned', caption: 'Unmanned fireships, towed into position and released, drive on the wind into the packed Roman fleet. Ship after ship catches fire.', move: { vfire: [0.2, -0.15] }, arrows: [[-0.55, -0.15, 0.15, -0.15, 'A']], broken: ['rfleet'] },
      { melee: [['vfleet', 'rfleet']], title: 'The fleet destroyed', time: 'Night and day after', caption: 'Vandal warships attack the burning, disordered fleet. Basiliscus flees; the expedition, which had cost the empire enormous sums, is ruined.', move: { vfleet: [0.15, -0.3], rfleet2: [0.85, 0.2], rfleet: [0.4, -0.1] }, arrows: [[-0.6, -0.3, 0.15, -0.28, 'A'], [0.45, -0.3, 0.85, 0.2, 'B']], broken: ['rfleet', 'rfleet2'] },
    ],
  },

  'yarmouk-636': {
    scaleKm: 18,
    features: [
      { type: 'river', points: [[-0.75, 1], [-0.7, 0.4], [-0.75, -0.2], [-0.7, -0.7]], label: 'Wadi al-Ruqqad (gorge)' },
      { type: 'river', points: [[-0.7, -0.72], [-0.2, -0.85], [0.4, -0.75], [1, -0.8]], label: 'Yarmouk' },
      { type: 'wall', points: [[-0.75, -0.42], [-0.65, -0.42]], label: 'Bridge at Ayn Dhakar' },
      { type: 'hill', at: [0.75, 0.5], r: 0.15, label: 'Muslim camp' },
    ],
    units: [
      u('mR', 'A', 'Muslim right', 'inf', 0.4, -0.5),
      u('mC', 'A', 'Muslim centre', 'inf', 0.4, 0.0),
      u('mL', 'A', 'Muslim left', 'inf', 0.4, 0.5),
      u('khalid', 'A', 'Khalid’s mobile cavalry', 'cav', 0.7, 0.0),
      u('bL', 'B', 'Byzantine left', 'inf', -0.15, -0.5),
      u('bC', 'B', 'Byzantine centre (Vahan)', 'inf', -0.15, 0.0),
      u('bR', 'B', 'Byzantine right', 'inf', -0.15, 0.5),
      u('bcav', 'B', 'Byzantine cavalry', 'cav', -0.45, 0.1),
    ],
    phases: [
      { title: 'Six days on the plain', time: '15 August 636', caption: 'A large Byzantine army under Vahan faces the Muslim armies of Syria, united under Abu Ubayda with Khalid ibn al-Walid in field command.', move: {}, arrows: [] },
      { title: 'The flanks give ground', time: 'First days', caption: 'Byzantine attacks repeatedly push the Muslim wings back toward their camp, where — by tradition — the women drive the fleeing men back into the fight. Khalid’s cavalry reserve rides to wherever the line bends.', move: { bR: [0.25, 0.5], bL: [0.25, -0.5], mL: [0.6, 0.55], mR: [0.6, -0.5] }, arrows: [[-0.15, 0.5, 0.25, 0.5, 'B'], [0.7, 0.0, 0.55, 0.45, 'A']] },
      { title: 'Seizing the bridge', time: 'Night before the last day', caption: 'Khalid sends a force around the north to seize the bridge over the Wadi al-Ruqqad, the Byzantines’ only line of retreat.', move: { mR: [0.3, -0.5], mL: [0.3, 0.5], bR: [0.0, 0.5], bL: [0.0, -0.5] }, arrows: [[0.7, 0.1, -0.68, -0.38, 'A']] },
      { title: 'Into the ravines', time: '20 August', caption: 'Khalid drives the Byzantine cavalry off the field to the north, leaving the infantry alone. Pressed back against the gorge with the bridge lost, the infantry is destroyed in the ravines.', move: { khalid: [-0.35, 0.15], bcav: [-0.4, 0.95], bC: [-0.6, 0.0], bL: [-0.6, -0.4], bR: [-0.6, 0.4], mC: [-0.3, 0.0] }, arrows: [[0.55, 0.0, -0.3, 0.15, 'A'], [-0.45, 0.1, -0.4, 0.9, 'B']], broken: ['bC', 'bL', 'bR', 'bcav'] },
    ],
  },

  'qadisiyyah-636': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[-1, 0.05], [-0.3, 0.0], [0.4, 0.05], [1, -0.05]], label: 'Ateeq canal' },
      { type: 'town', at: [-0.7, -0.8], label: 'Qadisiyyah' },
      { type: 'road', points: [[-0.95, -0.95], [-0.7, -0.8], [-0.3, -0.45]], label: 'Road from Syria' },
    ],
    units: [
      u('aL', 'A', 'Arab left', 'inf', -0.45, -0.35),
      u('aC', 'A', 'Arab centre', 'inf', 0.0, -0.35),
      u('aR', 'A', 'Arab right', 'inf', 0.45, -0.35),
      u('qaqa', 'A', 'Al-Qa’qa’s reinforcements from Syria', 'cav', -0.95, -0.95),
      u('pele', 'B', 'War elephants', 'cav', 0.0, 0.2),
      u('pL', 'B', 'Persian right', 'inf', -0.45, 0.35),
      u('pC', 'B', 'Persian centre (Rostam)', 'inf', 0.0, 0.45),
      u('pR', 'B', 'Persian left', 'inf', 0.45, 0.35),
    ],
    phases: [
      { title: 'The elephants', time: 'Day 1, November 636', caption: 'Rostam’s army crosses the canal. Persian war elephants terrify the Arab horses and dominate the first day.', move: { pele: [0.0, -0.15] }, arrows: [[0.0, 0.2, 0.0, -0.2, 'B']] },
      { title: 'A stream of new armies', time: 'Day 2', caption: 'Reinforcements from Syria arrive in small detachments, spaced out to look like an endless flow of fresh armies.', move: { qaqa: [-0.45, -0.55] }, arrows: [[-0.95, -0.95, -0.45, -0.55, 'A']] },
      { title: 'Blinding the elephants', time: 'Day 3', caption: 'Arab warriors attack the lead elephants’ eyes and trunks. Maddened, the animals turn back through the Persian ranks.', move: { pele: [0.05, 0.45], aC: [0.0, -0.1] }, arrows: [[0.0, -0.3, 0.0, 0.1, 'A'], [0.0, -0.1, 0.05, 0.4, 'B']], broken: ['pele'] },
      { title: 'The sandstorm', time: 'Night and day 4', caption: 'Fighting continues through the night. On the fourth day, in a sandstorm, the Arabs break through to the Persian centre; Rostam is killed and the Sasanian army flees across the canal.', move: { aC: [0.0, 0.4], aL: [-0.45, 0.25], aR: [0.45, 0.25], pC: [0.1, 0.85], pL: [-0.5, 0.8], pR: [0.55, 0.8] }, arrows: [[0.0, -0.1, 0.0, 0.4, 'A'], [-0.45, -0.55, -0.45, 0.2, 'A']], broken: ['pele', 'pC', 'pL', 'pR'] },
    ],
  },

  'nahavand-642': {
    scaleKm: 6,
    features: [
      { type: 'fort', at: [0.0, 0.55], label: 'Persian entrenchments' },
      { type: 'marsh', at: [0.0, 0.25], r: 0.1, label: 'Caltrops' },
      { type: 'river', points: [[-1, -0.85], [-0.4, -0.75], [0.3, -0.9], [1, -0.8]], label: 'Ravine' },
      { type: 'town', at: [0.6, 0.9], label: 'Nahavand' },
    ],
    units: [
      u('pers', 'B', 'Sasanian army (Mardanshah)', 'inf', 0.0, 0.6),
      u('pcav', 'B', 'Persian cavalry', 'cav', 0.45, 0.55),
      u('ab', 'A', 'Arab army (Nu’man)', 'inf', 0.0, -0.2),
      u('acav', 'A', 'Arab cavalry screen', 'cav', 0.0, 0.05),
      u('amb', 'A', 'Arab main body (in ambush)', 'inf', -0.5, -0.45),
    ],
    phases: [
      { title: 'Behind the caltrops', time: '642', caption: 'The Sasanian army waits behind entrenchments and scattered caltrops, refusing to come out. The Arabs cannot attack it there.', move: {}, arrows: [] },
      { title: 'The feigned retreat', time: 'Battle day', caption: 'The Arab cavalry attacks, then turns and retreats as if beaten, tempting the Persians out of their lines in pursuit.', move: { acav: [0.0, -0.45], pers: [0.0, 0.0], pcav: [0.3, -0.1] }, arrows: [[0.0, 0.05, 0.0, -0.45, 'A'], [0.0, 0.5, 0.0, 0.05, 'B']] },
      { title: 'The turn', time: 'Afternoon', caption: 'In open ground the Arab army turns and attacks. Nu’man is killed early, but his death is concealed and command passes on.', move: { ab: [0.0, -0.1], amb: [-0.25, -0.1], acav: [0.25, -0.3] }, arrows: [[-0.5, -0.45, -0.2, -0.1, 'A'], [0.0, -0.4, 0.05, -0.05, 'A']] },
      { title: '“The victory of victories”', time: 'Evening', caption: 'The Persian army is routed; many fugitives fall into a ravine in the dark. Organised Sasanian resistance in Iran never recovers.', move: { pers: [0.0, -0.75], pcav: [0.6, -0.75] }, arrows: [[0.0, 0.0, 0.0, -0.7, 'B']], broken: ['pers', 'pcav'] },
    ],
  },

  'constantinople-717': {
    scaleKm: 30,
    features: [
      { type: 'water', poly: [[-1, -0.55], [1, -0.55], [1, -1], [-1, -1]], label: 'Sea of Marmara' },
      { type: 'water', poly: [[0.35, -0.55], [0.55, -0.55], [0.7, 0.3], [0.85, 1], [0.6, 1], [0.45, 0.3]], label: 'Bosporus' },
      { type: 'wall', points: [[0.15, 0.05], [0.1, -0.5]], label: 'Theodosian Walls' },
      { type: 'town', at: [0.3, -0.25], label: 'Constantinople' },
    ],
    units: [
      u('leo', 'A', 'Garrison (Leo III)', 'fort', 0.3, -0.2),
      u('drom', 'A', 'Dromons with Greek fire', 'ship', 0.45, -0.45),
      u('bulg', 'A', 'Bulgars (Khan Tervel)', 'cav', -0.95, 0.9),
      u('masl', 'B', 'Siege army (Maslama)', 'inf', -0.25, -0.15),
      u('ufleet', 'B', 'Umayyad fleet', 'ship', -0.3, -0.75),
      u('ufleet2', 'B', 'Supply squadron', 'ship', 0.4, -0.8),
    ],
    phases: [
      { title: 'Siege lines', time: 'July–August 717', caption: 'Maslama’s army crosses into Thrace and digs siege lines facing the land walls, while the great Umayyad fleet arrives to blockade the city by sea.', move: { masl: [-0.05, -0.2], ufleet: [0.0, -0.75] }, arrows: [[-0.25, -0.15, -0.05, -0.2, 'B'], [-0.3, -0.75, 0.0, -0.75, 'B']] },
      { title: 'Greek fire', time: 'September 717', caption: 'As a supply squadron struggles against the Bosporus current, Leo III sends out fire-ships and dromons with Greek fire. Many Umayyad ships are burned.', move: { drom: [0.45, -0.7] }, arrows: [[0.45, -0.45, 0.42, -0.75, 'A']], broken: ['ufleet2'] },
      { title: 'The terrible winter', time: 'Winter 717–718', caption: 'Snow lies on the ground for months. Starving besiegers eat their animals. In spring, reinforcement fleets from Egypt and Africa arrive, but many of their Christian crews desert to the Byzantines.', move: {}, arrows: [], broken: ['ufleet2', 'masl'] },
      { title: 'The Bulgars and the retreat', time: 'Summer 718', caption: 'Bulgar forces under Khan Tervel attack the besiegers in Thrace. On 15 August 718 the siege is abandoned; storms wreck much of the returning fleet.', move: { bulg: [-0.45, 0.1], masl: [-0.75, 0.6], ufleet: [-0.9, -0.85] }, arrows: [[-0.95, 0.9, -0.45, 0.1, 'A'], [-0.05, -0.2, -0.7, 0.55, 'B']], broken: ['ufleet2', 'masl', 'ufleet'] },
    ],
  },

  'tours-732': {
    scaleKm: 5,
    features: [
      { type: 'woods', at: [0.0, 0.45], r: 0.35, label: 'Wooded high ground' },
      { type: 'road', points: [[0.0, 1], [0.0, 0.3], [0.05, -1]], label: 'Road Poitiers → Tours' },
      { type: 'town', at: [0.05, 0.92], label: 'To Tours' },
      { type: 'town', at: [0.4, -0.85], label: 'Umayyad camp' },
    ],
    units: [
      u('frank', 'A', 'Frankish infantry square (Charles Martel)', 'inf', 0.0, 0.3),
      u('odo', 'A', 'Aquitanians (Odo)', 'cav', 0.7, 0.35),
      u('umc', 'B', 'Umayyad cavalry (Abd al-Rahman)', 'cav', 0.0, -0.3),
      u('umc2', 'B', 'Umayyad cavalry (second wave)', 'cav', -0.4, -0.4),
      u('camp', 'B', 'Camp & spoils', 'fort', 0.4, -0.75),
    ],
    phases: [
      { title: 'A wall across the road', time: 'October 732', caption: 'Charles Martel forms his infantry into a dense square on wooded high ground, blocking the road to Tours. For several days the armies watch each other.', move: {}, arrows: [] },
      { title: 'Charge after charge', time: 'Battle day', caption: 'Abd al-Rahman’s cavalry charges uphill again and again. The Franks stand “like a wall of ice”, in a later chronicler’s words.', move: { umc: [0.0, 0.12], umc2: [-0.25, 0.1] }, arrows: [[0.0, -0.3, 0.0, 0.15, 'B'], [-0.4, -0.35, -0.25, 0.1, 'B']] },
      { title: 'The camp in danger', time: 'Afternoon', caption: 'Rumours that the Franks are raiding the camp and its plunder spread through the Umayyad ranks; part of the army turns back to protect it.', move: { odo: [0.45, -0.6], umc2: [0.25, -0.55] }, arrows: [[0.7, 0.3, 0.45, -0.55, 'A'], [-0.25, 0.05, 0.25, -0.5, 'B']] },
      { title: 'Abd al-Rahman falls', time: 'Evening', caption: 'Trying to restore order, Abd al-Rahman is surrounded and killed. In the night the Umayyad army withdraws south, leaving its tents standing.', move: { umc: [0.1, -0.95], umc2: [0.3, -0.95], camp: [0.45, -0.95] }, arrows: [[0.0, 0.1, 0.1, -0.9, 'B']], broken: ['umc', 'umc2'] },
    ],
  },

  'lechfeld-955': {
    scaleKm: 10,
    features: [
      { type: 'river', points: [[0.15, -1], [0.1, -0.2], [0.2, 0.4], [0.15, 1]], label: 'Lech' },
      { type: 'fort', at: [-0.15, 0.55], label: 'Augsburg' },
      { type: 'woods', at: [-0.65, -0.15], r: 0.2 },
    ],
    units: [
      u('otto', 'A', 'Otto I & the royal legion (Holy Lance)', 'cav', -0.55, 0.0),
      u('franc', 'A', 'Franconians (Conrad the Red)', 'cav', -0.6, 0.25),
      u('swab', 'A', 'Swabian legions', 'cav', -0.75, -0.35),
      u('boh', 'A', 'Bohemians & baggage (rear)', 'cav', -0.85, -0.55),
      u('hun', 'B', 'Hungarian main army', 'cav', 0.0, 0.3),
      u('hunR', 'B', 'Hungarian horse archers (flanking)', 'cav', 0.55, -0.4),
    ],
    phases: [
      { title: 'Augsburg besieged', time: 'August 955', caption: 'A large Hungarian army besieges Augsburg, defended by Bishop Ulrich. Otto I marches to its relief with eight “legions” of armoured horsemen.', move: {}, arrows: [[-0.6, 0.0, -0.3, 0.2, 'A']] },
      { title: 'The rear is struck', time: 'Morning, 10 August', caption: 'Hungarian horse archers cross the Lech, sweep around the army and fall on the Bohemians and baggage at the rear, then on the Swabians.', move: { hunR: [-0.75, -0.55], boh: [-0.95, -0.75] }, arrows: [[0.55, -0.4, -0.7, -0.55, 'B']], broken: ['boh'] },
      { title: 'Conrad’s counterattack', time: 'Late morning', caption: 'Conrad the Red turns his Franconians around and drives off the attackers — many of whom had stopped to plunder.', move: { franc: [-0.7, -0.45], hunR: [-0.2, -0.85] }, arrows: [[-0.6, 0.25, -0.7, -0.4, 'A']], broken: ['hunR'] },
      { title: 'The charge with the Lance', time: 'Midday', caption: 'Otto, carrying the Holy Lance, leads the heavy cavalry against the main Hungarian army, which breaks. In the following days the pursuit across the swollen rivers destroys it; its leaders are captured and hanged. Conrad is killed by an arrow.', move: { otto: [0.05, 0.25], hun: [0.6, 0.6], franc: [-0.1, 0.0] }, arrows: [[-0.55, 0.0, 0.0, 0.25, 'A'], [0.05, 0.3, 0.6, 0.6, 'B']], broken: ['hun', 'hunR'] },
    ],
  },
};
