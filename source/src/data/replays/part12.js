// Tactical replays, part 12: a further 40 major battles added in v5 (530–1944). Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'dara-530': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [0.0, 0.85], label: 'Dara' },
      { type: 'front', points: [[-0.6, 0.1], [-0.3, 0.1], [-0.25, -0.05], [0.25, -0.05], [0.3, 0.1], [0.6, 0.1]], label: 'Belisarius’s ditches' },
      { type: 'hill', at: [-0.75, 0.0], r: 0.12, label: 'Hill (hidden Heruli)' },
    ],
    units: [
      u('rinf', 'A', 'Roman infantry (behind the ditch)', 'inf', 0.0, 0.2),
      u('rL', 'A', 'Roman cavalry, left', 'cav', -0.45, 0.25),
      u('her', 'A', 'Heruli (Pharas)', 'cav', -0.75, 0.0),
      u('rR', 'A', 'Roman cavalry, right', 'cav', 0.45, 0.25),
      u('hun', 'A', 'Hun horse archers (Sunicas & Aigan)', 'cav', 0.25, 0.05),
      u('pL', 'B', 'Persian right', 'cav', -0.45, -0.5),
      u('pC', 'B', 'Persian centre', 'inf', 0.0, -0.55),
      u('imm', 'B', 'Immortals (Persian left)', 'cav', 0.45, -0.5),
    ],
    phases: [
      { title: 'A battle planned with a spade', time: 'June 530', caption: 'Belisarius digs a shaped ditch before Dara, with gaps for his cavalry, puts his infantry behind it and hides Heruli horsemen behind a hill. The Persian army under Firuz is about twice as large.', move: { pC: [0.0, -0.4] } },
      { title: 'The Persian right', time: 'Second day', caption: 'The Persian right drives back the Roman left, until the Heruli charge it in the rear from behind the hill and the Huns hit its flank.', move: { pL: [-0.4, 0.05], her: [-0.5, -0.15] }, arrows: [[-0.45, -0.5, -0.4, 0.05, 'B'], [-0.75, 0.0, -0.5, -0.15, 'A']], broken: ['pL'] },
      { title: 'The Immortals', time: 'Afternoon', caption: 'The Persian left with the elite Immortals breaks the Roman right, but the Huns from the centre ride into its exposed flank and the Roman cavalry rallies.', move: { imm: [0.4, 0.15], hun: [0.6, 0.0], rR: [0.5, -0.05] }, arrows: [[0.45, -0.5, 0.4, 0.15, 'B'], [0.25, 0.05, 0.55, 0.05, 'A']], broken: ['imm'] },
      { title: 'Victory', time: 'Evening', caption: 'The Persian infantry, its flanks gone, flees. Dara was a rare Roman victory in open battle against Persia and led to the “Eternal Peace” of 532.', move: { pC: [0.0, -0.9], rinf: [0.0, -0.2] }, arrows: [[0.0, 0.2, 0.0, -0.3, 'A']], broken: ['pC'] },
    ],
  },

  'taginae-552': {
    scaleKm: 4,
    features: [
      { type: 'hill', at: [-0.65, 0.2], r: 0.12, label: 'Small hill' },
      { type: 'town', at: [0.0, -0.9], label: 'Busta Gallorum' },
    ],
    units: [
      u('lom', 'A', 'Dismounted Lombards & Heruli (centre)', 'inf', 0.0, 0.35),
      u('arL', 'A', 'Foot archers, left', 'arch', -0.45, 0.4),
      u('arR', 'A', 'Foot archers, right', 'arch', 0.45, 0.4),
      u('nar', 'A', 'Narses & Roman cavalry', 'cav', -0.75, 0.55),
      u('gcav', 'B', 'Gothic cavalry (Totila)', 'cav', 0.0, -0.25),
      u('ginf', 'B', 'Gothic infantry', 'inf', 0.0, -0.6),
    ],
    phases: [
      { title: 'A crescent of archers', time: 'June or July 552', caption: 'The eunuch general Narses forms his centre of dismounted Lombards and Heruli, with thousands of foot archers on the wings bent forward into a crescent.', move: { arL: [-0.5, 0.2], arR: [0.5, 0.2] } },
      { title: 'Totila’s display', time: 'Morning', caption: 'Totila delays for reinforcements, performing feats of horsemanship between the armies, then launches his cavalry straight at the centre.', move: { gcav: [0.0, 0.15] }, arrows: [[0.0, -0.25, 0.0, 0.25, 'B']] },
      { title: 'Into the crossfire', time: 'Afternoon', caption: 'Funneled between the archers, the Gothic horsemen are shot down before they reach the line, and break back into their own infantry.', move: { gcav: [0.0, -0.45] }, arrows: [[-0.5, 0.2, -0.1, 0.1, 'A'], [0.5, 0.2, 0.1, 0.1, 'A']], broken: ['gcav'] },
      { melee: [['nar', 'ginf']], title: 'The end of Totila', time: 'Evening', caption: 'The Gothic army routs and Totila is mortally wounded. The Ostrogoths make a last stand at Mons Lactarius later in the year.', move: { nar: [0.0, -0.4], ginf: [0.0, -0.95] }, arrows: [[-0.75, 0.55, 0.0, -0.4, 'A']], broken: ['ginf'] },
    ],
  },

  'nineveh-627': {
    scaleKm: 10,
    features: [
      { type: 'river', points: [[0.6, 1], [0.55, 0.0], [0.65, -1]], label: 'Tigris' },
      { type: 'town', at: [0.4, -0.7], label: 'Ruins of Nineveh' },
    ],
    units: [
      u('her', 'A', 'Heraclius & the Roman army', 'cav', -0.2, 0.4),
      u('rinf', 'A', 'Roman infantry', 'inf', 0.1, 0.35),
      u('rah', 'B', 'Persian army (Rhahzadh)', 'cav', -0.1, -0.35),
      u('pinf', 'B', 'Persian infantry', 'inf', 0.2, -0.4),
    ],
    phases: [
      { title: 'A winter campaign', time: 'Autumn 627', caption: 'Heraclius has marched deep into Mesopotamia with his army and Turkic allies, who have since left. Khosrow II sends Rhahzadh to stop him.', move: { her: [-0.15, 0.2], rah: [-0.1, -0.15] } },
      { title: 'Battle in the fog', time: '12 December 627', caption: 'The armies fight all day near the ruins of Nineveh. Morning fog hides the Roman approach. Heraclius kills Rhahzadh in single combat, according to the sources.', move: { her: [-0.1, -0.05], rinf: [0.15, 0.0] }, arrows: [[-0.15, 0.2, -0.1, -0.05, 'A']] },
      { title: 'The road to Ctesiphon', time: 'December 627–628', caption: 'The leaderless Persian army withdraws. Heraclius sacks Khosrow’s palace at Dastagird; Khosrow is overthrown and killed, and Persia makes peace, returning the True Cross.', move: { rah: [0.2, -0.95], pinf: [0.35, -0.95], her: [0.0, -0.6] }, arrows: [[-0.1, -0.05, 0.0, -0.6, 'A']], broken: ['rah', 'pinf'] },
    ],
  },

  'edington-878': {
    scaleKm: 4,
    features: [
      { type: 'ridge', points: [[-1, 0.3], [-0.3, 0.35], [0.4, 0.3], [1, 0.35]], label: 'Edge of Salisbury Plain' },
      { type: 'town', at: [0.0, -0.6], label: 'Edington' },
      { type: 'fort', at: [0.7, -0.75], label: 'Chippenham (Danish base)' },
    ],
    units: [
      u('alf', 'A', 'Alfred’s West Saxons (shield wall)', 'inf', 0.0, 0.7),
      u('gut', 'B', 'Guthrum’s Danes (shield wall)', 'inf', 0.0, 0.0),
    ],
    phases: [
      { title: 'From the marshes', time: 'May 878', caption: 'Driven into the Somerset marshes at Athelney by Guthrum’s surprise attack in January, Alfred gathers the men of Somerset, Wiltshire and Hampshire and marches on the Danes.', move: { alf: [0.0, 0.4] } },
      { title: 'The shield walls', time: 'Battle', caption: 'Asser says Alfred fought “with a dense shield wall” against the whole Danish army. Little else is known of the fighting.', move: { alf: [0.0, 0.1], gut: [0.0, -0.05] }, arrows: [[0.0, 0.4, 0.0, 0.1, 'A']] },
      { title: 'Siege and baptism', time: 'May 878', caption: 'The Danes are routed and Alfred besieges them in their stronghold for two weeks until they surrender. Guthrum is baptised with Alfred as godfather and the Danes settle in East Anglia.', move: { gut: [0.7, -0.7], alf: [0.5, -0.5] }, arrows: [[0.0, 0.1, 0.5, -0.5, 'A']], broken: ['gut'] },
    ],
  },

  'stamford-bridge-1066': {
    scaleKm: 3,
    features: [
      { type: 'river', points: [[0.05, 1], [0.0, 0.3], [0.05, -0.3], [0.0, -1]], label: 'Derwent' },
      { type: 'road', points: [[-0.5, 0.0], [0.4, 0.0]], label: 'Bridge' },
      { type: 'town', at: [-0.85, 0.3], label: 'From York' },
    ],
    units: [
      u('har', 'A', 'Harold Godwinson’s army', 'inf', -0.8, 0.1),
      u('hcav', 'A', 'English housecarls', 'inf', -0.6, -0.1),
      u('nor', 'B', 'Harald Hardrada & Tostig', 'inf', 0.5, 0.0),
      u('berser', 'B', 'Defender of the bridge', 'inf', 0.02, 0.0),
      u('rel', 'B', 'Eystein Orre from the ships', 'inf', 0.9, -0.85),
    ],
    phases: [
      { title: 'A forced march', time: '25 September 1066', caption: 'Harold of England marches from London to York in about four days and falls on the Norwegians, who are camped at Stamford Bridge without their mail, which they had left at the ships.', move: { har: [-0.3, 0.05], hcav: [-0.25, -0.05] }, arrows: [[-0.8, 0.1, -0.3, 0.05, 'A']] },
      { title: 'The bridge', time: 'Battle', caption: 'Legend tells of a single Norwegian holding the bridge with an axe until he is speared from below. The English cross.', move: { har: [0.2, 0.0] }, arrows: [[-0.3, 0.05, 0.2, 0.0, 'A']], broken: ['berser'] },
      { title: 'The shield wall breaks', time: 'Battle', caption: 'Hardrada is killed by an arrow in the throat, and Tostig falls too. Reinforcements from the ships arrive exhausted and are overwhelmed.', move: { hcav: [0.45, -0.15], rel: [0.6, -0.4] }, arrows: [[0.2, 0.0, 0.45, 0.0, 'A'], [0.9, -0.85, 0.6, -0.4, 'B']], broken: ['nor', 'rel'] },
      { title: 'Twenty-four ships', time: 'Aftermath', caption: 'Of perhaps 300 ships, only about 24 are needed to take the survivors home. Three days later William of Normandy lands in the south; Harold marches back to Hastings.' },
    ],
  },

  'dyrrhachium-1081': {
    scaleKm: 5,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.55, 1], [-0.6, -1], [-1, -1]], label: 'Adriatic' },
      { type: 'town', at: [-0.45, 0.3], label: 'Dyrrhachium' },
      { type: 'town', at: [0.0, -0.65], label: 'Church of St Michael' },
    ],
    units: [
      u('var', 'B', 'Varangian Guard', 'inf', 0.15, 0.0),
      u('alx', 'B', 'Alexios I & Byzantine army', 'cav', 0.45, 0.1),
      u('turk', 'B', 'Turkish & Serb allies', 'cav', 0.65, -0.2),
      u('nkn', 'A', 'Norman knights (Robert Guiscard)', 'cav', -0.15, 0.1),
      u('nR', 'A', 'Norman right (Amicus)', 'cav', -0.2, -0.3),
    ],
    phases: [
      { title: 'The Norman siege', time: 'October 1081', caption: 'Robert Guiscard is besieging Dyrrhachium. Alexios I comes to relieve it with an army including the Varangian Guard, many of them English exiles after 1066.', move: { alx: [0.3, 0.05] } },
      { title: 'The Varangian charge', time: '18 October 1081', caption: 'The Varangians, swinging two-handed axes, rout the Norman right and pursue it too far ahead of the rest of the army.', move: { var: [-0.25, -0.35], nR: [-0.5, -0.5] }, arrows: [[0.15, 0.0, -0.25, -0.35, 'B']] },
      { title: 'The chapel burns', time: 'Battle', caption: 'Norman infantry and crossbowmen isolate the tired Varangians, who take refuge in a church; the Normans set it on fire.', move: { nkn: [-0.25, -0.25] }, arrows: [[-0.15, 0.1, -0.25, -0.3, 'A']], broken: ['var'] },
      { title: 'Alexios flees', time: 'Battle', caption: 'The Norman knights then charge the Byzantine centre; the Turkish allies withdraw and Alexios escapes wounded. Dyrrhachium falls early in 1082.', move: { nkn: [0.35, 0.05], alx: [0.9, 0.3], turk: [0.95, -0.2] }, arrows: [[-0.15, 0.1, 0.35, 0.05, 'A']], broken: ['alx'] },
    ],
  },

  'dorylaeum-1097': {
    scaleKm: 6,
    features: [
      { type: 'marsh', at: [-0.45, 0.3], r: 0.18, label: 'Marsh' },
      { type: 'hill', at: [0.6, 0.6], r: 0.2, label: 'Hills' },
      { type: 'town', at: [-0.4, 0.1], label: 'Bohemond’s camp' },
    ],
    units: [
      u('boh', 'A', 'Bohemond’s division & camp', 'cav', -0.4, 0.1),
      u('god', 'A', 'Godfrey & Raymond (second division)', 'cav', -0.8, -0.85),
      u('ade', 'A', 'Bishop Adhemar (flank)', 'cav', 0.3, -0.85),
      u('kil', 'B', 'Kilij Arslan’s horse archers', 'cav', 0.4, 0.3),
    ],
    phases: [
      { title: 'Ambush', time: 'Dawn, 1 July 1097', caption: 'The crusaders march in two divisions some distance apart. Kilij Arslan’s Turks attack the first, under Bohemond, which forms a camp by a marsh.', move: { kil: [0.0, 0.2] }, arrows: [[0.4, 0.3, -0.25, 0.15, 'B']] },
      { title: 'Arrows all morning', time: 'Morning', caption: 'Horse archers circle the camp shooting. Bohemond keeps his knights from charging out piecemeal; women carry water to the fighters.', move: { kil: [-0.1, 0.25] }, arrows: [[0.0, 0.2, -0.35, 0.12, 'B']] },
      { title: 'Relief', time: 'Midday', caption: 'Godfrey and Raymond arrive with the second division, and Bishop Adhemar appears over the hills on the Turks’ flank and rear.', move: { god: [-0.25, -0.1], ade: [0.4, 0.15] }, arrows: [[-0.8, -0.85, -0.25, -0.1, 'A'], [0.3, -0.85, 0.4, 0.15, 'A']] },
      { title: 'The road across Anatolia', time: 'Afternoon', caption: 'The Turks flee, abandoning their camp. The crusaders march on through Anatolia towards Antioch.', move: { kil: [0.9, 0.9] }, arrows: [[-0.25, -0.1, 0.5, 0.6, 'A']], broken: ['kil'] },
    ],
  },

  'legnano-1176': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[0.3, 1], [0.2, 0.3], [0.3, -0.3], [0.2, -1]], label: 'Olona' },
      { type: 'town', at: [0.15, -0.7], label: 'Legnano' },
      { type: 'fort', at: [0.0, -0.35], label: 'Carroccio' },
    ],
    units: [
      u('lcav', 'A', 'Lombard cavalry', 'cav', 0.0, 0.0),
      u('linf', 'A', 'Milanese infantry round the Carroccio', 'inf', 0.0, -0.3),
      u('bres', 'A', 'Brescian cavalry (returning)', 'cav', -0.8, -0.6),
      u('fb', 'B', 'Frederick Barbarossa’s knights', 'cav', 0.0, 0.7),
    ],
    phases: [
      { title: 'Barbarossa attacks', time: '29 May 1176', caption: 'Emperor Frederick Barbarossa, with German knights, meets the army of the Lombard League. His charge scatters the Lombard cavalry.', move: { fb: [0.0, 0.0], lcav: [-0.6, -0.5] }, arrows: [[0.0, 0.7, 0.0, 0.0, 'B']] },
      { title: 'The Carroccio holds', time: 'Battle', caption: 'Milanese infantry close ranks around the Carroccio, the city’s ox-drawn altar wagon, behind a hedge of spears and stop the knights.', move: { fb: [0.0, -0.15] }, arrows: [[0.0, 0.0, 0.0, -0.2, 'B']] },
      { title: 'The cavalry returns', time: 'Afternoon', caption: 'The rallied Lombard cavalry, with the Brescians, falls on the imperial flank. Barbarossa is unhorsed and briefly thought dead; his army breaks.', move: { bres: [-0.2, -0.05], lcav: [0.25, -0.1] }, arrows: [[-0.8, -0.6, -0.2, -0.05, 'A']], broken: ['fb'] },
      { title: 'The Peace of Venice', time: '1177–1183', caption: 'Frederick makes peace with Pope Alexander III in 1177 and, by the Peace of Constance in 1183, accepts the Lombard cities’ self-government.', move: { fb: [0.3, 0.95] } },
    ],
  },

  'mohi-1241': {
    scaleKm: 10,
    features: [
      { type: 'river', points: [[0.2, 1], [0.1, 0.3], [0.15, -0.3], [0.1, -1]], label: 'Sajó' },
      { type: 'road', points: [[0.0, 0.25], [0.3, 0.25]], label: 'Bridge' },
      { type: 'fort', at: [-0.4, 0.0], label: 'Hungarian wagon camp' },
      { type: 'town', at: [-0.4, -0.25], label: 'Mohi' },
    ],
    units: [
      u('hun', 'A', 'Hungarian army (Béla IV)', 'cav', -0.4, 0.0),
      u('kol', 'A', 'Coloman & the Templars', 'cav', -0.05, 0.25),
      u('bat', 'B', 'Batu (at the bridge)', 'cav', 0.6, 0.3),
      u('sub', 'B', 'Subutai (crossing downstream)', 'cav', 0.6, -0.6),
      u('cat', 'B', 'Mongol stone-throwers', 'art', 0.45, 0.35),
    ],
    phases: [
      { title: 'The bridge defended', time: 'Night, 10–11 April 1241', caption: 'King Béla IV’s army camps behind wagons west of the Sajó. Mongols trying to force the bridge are driven back by Prince Coloman and the Templars.', move: { bat: [0.3, 0.27] }, arrows: [[0.6, 0.3, 0.2, 0.27, 'B'], [-0.05, 0.25, 0.15, 0.25, 'A']] },
      { title: 'Engines and a hidden crossing', time: 'Dawn, 11 April', caption: 'Batu clears the bridge with catapults firing explosive or incendiary missiles. Subutai builds a crossing further south and comes in behind the Hungarians.', move: { bat: [0.0, 0.25], sub: [-0.1, -0.5] }, arrows: [[0.45, 0.35, 0.05, 0.25, 'B'], [0.6, -0.6, -0.1, -0.5, 'B']] },
      { title: 'Shut in the camp', time: 'Morning', caption: 'Surrounded, the Hungarians crowd into their wagon camp under a rain of arrows and fire.', move: { bat: [-0.15, 0.15], sub: [-0.45, -0.35], kol: [-0.3, 0.05] }, arrows: [[-0.1, -0.5, -0.4, -0.15, 'B']] },
      { title: 'The gap', time: 'Midday', caption: 'The Mongols leave a gap to the west. The Hungarians stream through it and are cut down along the road for days; a large part of the army dies, including many prelates. Béla escapes. Hungary is ravaged until the Mongols withdraw in 1242.', move: { hun: [-0.95, -0.2], kol: [-0.9, 0.1], bat: [-0.6, 0.15], sub: [-0.7, -0.35] }, arrows: [[-0.4, 0.0, -0.95, -0.2, 'B']], broken: ['hun', 'kol'] },
    ],
  },

  'lewes-1264': {
    scaleKm: 3,
    features: [
      { type: 'town', at: [0.0, -0.55], label: 'Lewes' },
      { type: 'ridge', points: [[-0.8, 0.5], [-0.2, 0.55], [0.4, 0.5]], label: 'Offham Hill (South Downs)' },
      { type: 'river', points: [[0.6, 1], [0.55, 0.0], [0.6, -1]], label: 'Ouse' },
      { type: 'fort', at: [-0.05, -0.45], label: 'Castle & priory' },
    ],
    units: [
      u('sm', 'A', 'Simon de Montfort’s centre', 'inf', -0.2, 0.45),
      u('lon', 'A', 'Londoners (left)', 'inf', 0.25, 0.45),
      u('smR', 'A', 'Baronial right', 'inf', -0.6, 0.45),
      u('edw', 'B', 'Prince Edward’s cavalry', 'cav', 0.2, -0.35),
      u('hen', 'B', 'Henry III', 'inf', -0.1, -0.35),
      u('ric', 'B', 'Richard of Cornwall', 'inf', -0.5, -0.3),
    ],
    phases: [
      { title: 'On the downs', time: 'Dawn, 14 May 1264', caption: 'Simon de Montfort’s baronial army takes position on the heights above Lewes, where King Henry III and his son Edward are quartered.', move: { sm: [-0.2, 0.3], lon: [0.25, 0.3], smR: [-0.55, 0.3] } },
      { title: 'Edward’s pursuit', time: 'Morning', caption: 'Prince Edward charges and routs the Londoners, then pursues them for miles, out of the battle.', move: { edw: [0.5, 0.9], lon: [0.6, 0.95] }, arrows: [[0.2, -0.35, 0.5, 0.85, 'B']], broken: ['lon'] },
      { title: 'Down the hill', time: 'Morning', caption: 'Meanwhile the baronial centre and right advance downhill and defeat the king’s and Richard of Cornwall’s divisions. Richard hides in a windmill and is taken.', move: { sm: [-0.1, -0.2], smR: [-0.45, -0.2] }, arrows: [[-0.2, 0.3, -0.1, -0.2, 'A'], [-0.55, 0.3, -0.45, -0.2, 'A']], broken: ['hen', 'ric'] },
      { title: 'The Mise of Lewes', time: '14–15 May', caption: 'Edward returns too late. The king and prince accept terms; Montfort governs England until his death at Evesham in 1265.', move: { edw: [0.3, -0.2] } },
    ],
  },

  'marchfeld-1278': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[0.75, 1], [0.7, 0.0], [0.8, -1]], label: 'March' },
      { type: 'town', at: [0.4, -0.3], label: 'Dürnkrut' },
      { type: 'town', at: [0.35, 0.3], label: 'Jedenspeigen' },
      { type: 'hill', at: [-0.3, 0.35], r: 0.12, label: 'Hidden reserve' },
    ],
    units: [
      u('rud', 'A', 'Rudolf of Habsburg', 'cav', 0.0, -0.4),
      u('hun', 'A', 'Hungarian & Cuman horse archers', 'cav', -0.4, -0.3),
      u('cap', 'A', 'Reserve (Ulrich von Kapellen)', 'cav', -0.3, 0.35),
      u('ott', 'B', 'Ottokar II of Bohemia', 'cav', 0.0, 0.5),
    ],
    phases: [
      { title: 'Two kings', time: '26 August 1278', caption: 'Rudolf of Habsburg and his Hungarian allies meet King Ottokar II of Bohemia on the Marchfeld, north-east of Vienna.', move: { hun: [-0.2, 0.1] }, arrows: [[-0.4, -0.3, -0.2, 0.15, 'A']] },
      { title: 'A hard fight', time: 'Battle', caption: 'Mounted fighting sways back and forth for hours; Rudolf himself is unhorsed and nearly killed.', move: { ott: [0.0, 0.0], rud: [0.0, -0.15] }, arrows: [[0.0, 0.5, 0.0, 0.0, 'B']] },
      { title: 'The hidden reserve', time: 'Midday', caption: 'Rudolf’s hidden reserve, held back against the custom of the day, charges into the Bohemian flank and rear.', move: { cap: [0.15, 0.1] }, arrows: [[-0.3, 0.35, 0.15, 0.1, 'A']], broken: ['ott'] },
      { title: 'Habsburg Austria', time: 'After the battle', caption: 'Ottokar is killed in the rout. Rudolf secures Austria and Styria, the start of six centuries of Habsburg rule in Vienna.', move: { ott: [0.5, 0.95], rud: [0.2, 0.4] } },
    ],
  },

  'laupen-1339': {
    scaleKm: 3,
    features: [
      { type: 'town', at: [0.5, -0.65], label: 'Laupen' },
      { type: 'hill', at: [-0.1, 0.4], r: 0.2, label: 'Bramberg' },
      { type: 'woods', at: [-0.6, 0.7], r: 0.2 },
    ],
    units: [
      u('ber', 'A', 'Bern infantry (Rudolf von Erlach)', 'inf', -0.15, 0.4),
      u('wald', 'A', 'Forest cantons', 'inf', -0.5, 0.35),
      u('fri', 'B', 'Fribourg infantry', 'inf', 0.15, -0.1),
      u('kn', 'B', 'Burgundian & Habsburg knights', 'cav', 0.55, -0.15),
    ],
    phases: [
      { title: 'Relief of Laupen', time: '21 June 1339', caption: 'Bern sends its militia and men from the Forest cantons to relieve its town of Laupen, besieged by Fribourg and the nobles of the region.', move: { ber: [-0.1, 0.25] } },
      { title: 'Down the hill', time: 'Evening', caption: 'The Bernese column charges downhill into the Fribourg infantry and routs it.', move: { ber: [0.15, -0.05] }, arrows: [[-0.1, 0.25, 0.15, -0.05, 'A']], broken: ['fri'] },
      { title: 'Halberds against knights', time: 'Evening', caption: 'The Forest cantons’ men hold the knights’ charge with halberds until the victorious Bernese come to help. Infantry has beaten mounted nobility, as at Morgarten.', move: { kn: [-0.25, 0.2], ber: [0.0, 0.15] }, arrows: [[0.55, -0.15, -0.3, 0.25, 'B'], [0.15, -0.05, -0.15, 0.2, 'A']], broken: ['kn'] },
    ],
  },

  'sluys-1340': {
    scaleKm: 6,
    features: [
      { type: 'water', poly: [[-1, -1], [1, -1], [1, 0.55], [0.2, 0.7], [-1, 0.6]], label: 'Zwin estuary' },
      { type: 'town', at: [0.3, 0.85], label: 'Sluys' },
    ],
    units: [
      u('eng', 'A', 'English fleet (Edward III)', 'ship', -0.6, -0.8),
      u('eng2', 'A', 'English reserve squadron', 'ship', -0.8, -0.5),
      u('fr1', 'B', 'French line, chained (1st)', 'ship', 0.0, 0.3),
      u('fr2', 'B', 'French line (2nd)', 'ship', 0.1, 0.45),
      u('gen', 'B', 'Genoese galleys (Barbavera)', 'ship', 0.7, 0.15),
    ],
    phases: [
      { title: 'Chained ships', time: '24 June 1340', caption: 'The French fleet, more than 200 ships, waits in the Zwin estuary lashed together in lines, like floating castles. The Genoese commander Barbavera urges them to put to sea in vain.', move: { eng: [-0.3, -0.4] } },
      { title: 'With wind and tide', time: 'Afternoon', caption: 'Edward III attacks with the wind and sun behind him. Ships carrying archers alternate with ships of men-at-arms.', move: { eng: [-0.05, 0.15], eng2: [-0.3, 0.05] }, arrows: [[-0.3, -0.4, -0.05, 0.2, 'A']] },
      { melee: [['eng', 'fr1'], ['eng2', 'fr2']], title: 'Arrows and boarding', time: 'Afternoon–night', caption: 'Longbow volleys sweep the French decks before the English board. The front line is taken ship by ship; many French sailors drown. Barbavera’s galleys escape.', move: { gen: [0.95, -0.4] }, arrows: [[-0.05, 0.15, 0.05, 0.35, 'A'], [-0.3, 0.05, 0.1, 0.45, 'A']], broken: ['fr1', 'fr2'] },
      { title: 'England rules the Channel', time: 'Aftermath', caption: 'The French navy is nearly destroyed; both French admirals die. The invasion threat ends and England controls the Channel in the early Hundred Years’ War.' },
    ],
  },

  'neville-cross-1346': {
    scaleKm: 3,
    features: [
      { type: 'town', at: [0.6, 0.3], label: 'Durham' },
      { type: 'ridge', points: [[-0.6, 0.0], [0.0, 0.05], [0.5, 0.0]], label: 'Neville’s Cross ridge' },
      { type: 'river', points: [[0.75, 1], [0.7, 0.0], [0.75, -1]], label: 'Wear' },
    ],
    units: [
      u('sc1', 'B', 'Scottish division (Moray)', 'inf', -0.4, -0.45),
      u('sc2', 'B', 'David II', 'inf', 0.0, -0.5),
      u('sc3', 'B', 'Robert the Steward', 'inf', 0.4, -0.45),
      u('eng', 'A', 'English men-at-arms (Percy, Neville)', 'inf', 0.0, 0.15),
      u('arch', 'A', 'English archers', 'arch', -0.3, 0.2),
    ],
    phases: [
      { title: 'A diversion for France', time: '17 October 1346', caption: 'After Crécy, David II of Scotland invades England at France’s request. The northern levies under the Archbishop of York, Percy and Neville block him on a ridge outside Durham.', move: { eng: [0.0, 0.05] } },
      { title: 'Up the slope', time: 'Battle', caption: 'Archers provoke the Scots into attacking uphill over broken ground. The Scottish left is cut up.', move: { sc1: [-0.35, -0.1], sc2: [0.0, -0.1] }, arrows: [[-0.3, 0.2, -0.35, -0.1, 'A']], broken: ['sc1'] },
      { title: 'The king taken', time: 'Battle', caption: 'Robert the Steward’s division leaves the field. King David, wounded by two arrows, is captured and held for eleven years.', move: { sc3: [0.6, -0.95], eng: [0.0, -0.15] }, arrows: [[0.0, 0.05, 0.0, -0.15, 'A']], broken: ['sc2'] },
    ],
  },

  'aljubarrota-1385': {
    scaleKm: 2,
    features: [
      { type: 'front', points: [[-0.35, 0.1], [-0.3, 0.0], [0.3, 0.0], [0.35, 0.1]], label: 'Ditches & pits' },
      { type: 'woods', at: [-0.6, 0.2], r: 0.2 },
      { type: 'woods', at: [0.6, 0.2], r: 0.2 },
      { type: 'town', at: [0.0, 0.85], label: 'Aljubarrota' },
    ],
    units: [
      u('por', 'A', 'Portuguese men-at-arms (Nuno Álvares Pereira)', 'inf', 0.0, 0.15),
      u('arch', 'A', 'English archers', 'arch', -0.35, 0.25),
      u('ala', 'A', '“Ala dos Namorados”', 'inf', 0.35, 0.25),
      u('fra', 'B', 'French knights (vanguard)', 'cav', 0.0, -0.4),
      u('cas', 'B', 'Castilian army (John I)', 'inf', 0.0, -0.7),
    ],
    phases: [
      { title: 'A narrow front', time: '14 August 1385', caption: 'King João I of Portugal and his constable Nuno Álvares Pereira choose a position between two streams and dig ditches and pits. English archers stand on the flanks.', move: { fra: [0.0, -0.3] } },
      { title: 'The French vanguard', time: 'Evening', caption: 'Late in the day, the French knights in the Castilian army attack on foot and on horse through the narrow front and are shot down and entangled in the obstacles.', move: { fra: [0.0, -0.05] }, arrows: [[0.0, -0.3, 0.0, -0.05, 'B'], [-0.35, 0.25, -0.05, 0.0, 'A']], broken: ['fra'] },
      { title: 'Rout', time: 'Within the hour', caption: 'The main Castilian army attacks and is beaten. King John I of Castile flees. Portugal’s independence is secured, and the Treaty of Windsor with England follows in 1386.', move: { cas: [0.0, -0.95], por: [0.0, -0.3] }, arrows: [[0.0, 0.15, 0.0, -0.3, 'A']], broken: ['cas'] },
    ],
  },

  'otterburn-1388': {
    scaleKm: 3,
    features: [
      { type: 'fort', at: [0.4, -0.3], label: 'Scottish camp' },
      { type: 'hill', at: [0.2, 0.3], r: 0.15 },
      { type: 'river', points: [[-1, -0.6], [0.0, -0.55], [1, -0.65]], label: 'Rede' },
    ],
    units: [
      u('dou', 'A', 'Douglas’s Scots', 'inf', 0.3, -0.2),
      u('fl', 'A', 'Scottish flank attack', 'inf', 0.4, 0.4),
      u('hot', 'B', 'Henry “Hotspur” Percy', 'inf', -0.6, -0.2),
    ],
    phases: [
      { title: 'A night attack', time: 'Evening, 5 August 1388', caption: 'Hotspur Percy marches through the evening to attack the Scottish raiders camped at Otterburn, believing the camp was full of soldiers when it was mostly servants.', move: { hot: [0.15, -0.25] }, arrows: [[-0.6, -0.2, 0.15, -0.25, 'B']] },
      { title: 'Round the flank', time: 'Night', caption: 'The Scots circle round in the moonlight and strike the English flank.', move: { fl: [0.1, 0.0], dou: [0.2, -0.15] }, arrows: [[0.4, 0.4, 0.1, 0.0, 'A']] },
      { title: '“A dead man won the field”', time: 'Night', caption: 'Douglas is killed in the fighting, but the Scots win. Hotspur and his brother are captured. The battle lived on in ballads.', move: { hot: [-0.5, -0.5] }, arrows: [[0.1, 0.0, -0.4, -0.4, 'A']], broken: ['hot'] },
    ],
  },

  'shrewsbury-1403': {
    scaleKm: 3,
    features: [
      { type: 'ridge', points: [[-0.6, 0.35], [0.0, 0.4], [0.6, 0.35]], label: 'Percy position' },
      { type: 'town', at: [0.0, -0.9], label: 'Shrewsbury' },
      { type: 'marsh', at: [-0.5, 0.0], r: 0.15, label: 'Pease field' },
    ],
    units: [
      u('perA', 'B', 'Cheshire archers (Hotspur)', 'arch', 0.0, 0.4),
      u('per', 'B', 'Hotspur & Douglas', 'inf', 0.0, 0.55),
      u('hen', 'A', 'Henry IV', 'inf', 0.25, -0.2),
      u('hal', 'A', 'Prince Henry (future Henry V)', 'inf', -0.35, -0.2),
      u('kar', 'A', 'Royal archers', 'arch', 0.0, -0.1),
    ],
    phases: [
      { title: 'Archers against archers', time: '21 July 1403', caption: 'Henry IV catches the rebel Percies before Glyndŵr can join them. For the first time in England, longbowmen face longbowmen, and the Cheshire archers shoot down much of the royal vanguard.', move: { hen: [0.25, 0.0] }, arrows: [[0.0, 0.4, 0.0, -0.05, 'B'], [0.0, -0.1, 0.0, 0.35, 'A']] },
      { title: 'The prince wounded', time: 'Battle', caption: 'Prince Henry, sixteen, is struck in the face by an arrow but keeps fighting and leads his wing round the rebel flank.', move: { hal: [-0.4, 0.35] }, arrows: [[-0.35, -0.2, -0.4, 0.35, 'A']] },
      { title: 'Hotspur falls', time: 'Battle', caption: 'Hotspur and Douglas charge at the king himself. Hotspur is killed, and when the cry goes up that he is dead, the rebels break.', move: { per: [0.2, 0.05] }, arrows: [[0.0, 0.55, 0.2, 0.05, 'B']], broken: ['per', 'perA'] },
    ],
  },

  'morat-1476': {
    scaleKm: 5,
    features: [
      { type: 'water', poly: [[0.4, 1], [1, 1], [1, -0.5], [0.45, -0.3]], label: 'Lake Murten' },
      { type: 'town', at: [0.4, 0.1], label: 'Murten (Morat)' },
      { type: 'front', points: [[-0.6, 0.55], [-0.2, 0.3], [0.1, 0.0]], label: 'Burgundian hedge (Grünhag)' },
      { type: 'woods', at: [-0.7, 0.8], r: 0.2 },
    ],
    units: [
      u('swV', 'A', 'Swiss vanguard', 'inf', -0.6, 0.9),
      u('swM', 'A', 'Swiss main body', 'inf', -0.85, 0.75),
      u('lor', 'A', 'Lorraine & Austrian horse', 'cav', -0.9, 0.5),
      u('bur', 'B', 'Burgundian army (Charles the Bold)', 'inf', -0.1, 0.1),
      u('bart', 'B', 'Burgundian guns at the hedge', 'art', -0.3, 0.35),
    ],
    phases: [
      { title: 'Waiting in the rain', time: '22 June 1476', caption: 'Charles the Bold besieges Murten behind a fortified hedge. After days of rain he believes the Swiss will not come and lets many men stand down.', move: { bur: [0.0, 0.05] } },
      { title: 'Over the hedge', time: 'Midday', caption: 'The Swiss come out of the woods. The guns at the hedge fire once; the pike columns break through before the defenders can man the line.', move: { swV: [-0.25, 0.3] }, arrows: [[-0.6, 0.9, -0.25, 0.3, 'A']], broken: ['bart'] },
      { title: 'Into the lake', time: 'Afternoon', caption: 'The Burgundian army is trapped between the Swiss and the lake. Thousands, perhaps 10,000 or more, are killed or drowned.', move: { swM: [0.0, 0.1], lor: [0.0, -0.4], bur: [0.4, -0.3] }, arrows: [[-0.85, 0.75, 0.0, 0.1, 'A'], [-0.9, 0.5, 0.0, -0.4, 'A']], broken: ['bur'] },
    ],
  },

  'nancy-1477': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [0.0, 0.8], label: 'Nancy' },
      { type: 'woods', at: [-0.5, 0.0], r: 0.3 },
      { type: 'river', points: [[0.55, 1], [0.5, 0.0], [0.6, -1]], label: 'Meurthe' },
      { type: 'front', points: [[-0.25, 0.3], [0.3, 0.25]], label: 'Burgundian line & guns' },
    ],
    units: [
      u('bur', 'B', 'Charles the Bold’s army', 'inf', 0.0, 0.25),
      u('bart', 'B', 'Burgundian guns', 'art', -0.1, 0.18),
      u('swL', 'A', 'Swiss flanking column', 'inf', -0.75, -0.6),
      u('swR', 'A', 'Swiss & Lorrainers (river side)', 'inf', 0.45, -0.6),
    ],
    phases: [
      { title: 'A winter siege', time: '5 January 1477', caption: 'Charles the Bold, with a much reduced army, besieges Nancy in snow. Duke René II comes with Swiss mercenaries and Lorrainers, perhaps twice his strength.', move: { bur: [0.0, 0.2] } },
      { title: 'Through the snowy woods', time: 'Battle', caption: 'One Swiss column marches through the woods to come round the Burgundian right; another advances by the river.', move: { swL: [-0.4, 0.3], swR: [0.4, 0.05] }, arrows: [[-0.75, -0.6, -0.4, 0.3, 'A'], [0.45, -0.6, 0.4, 0.05, 'A']] },
      { melee: [['swL', 'bur'], ['swR', 'bur']], title: 'The end of the Duke', time: 'Battle', caption: 'The Burgundian army collapses. Charles is killed; his body is found days later, frozen in a pond. Burgundy is divided between France and the Habsburgs.', move: { swL: [-0.05, 0.35], swR: [0.25, 0.3] }, broken: ['bur', 'bart'] },
    ],
  },

  'flodden-1513': {
    scaleKm: 3,
    features: [
      { type: 'hill', at: [0.0, 0.55], r: 0.18, label: 'Branxton Hill' },
      { type: 'marsh', poly: [[-0.6, 0.15], [0.6, 0.15], [0.6, 0.0], [-0.6, 0.0]], label: 'Boggy hollow' },
      { type: 'town', at: [0.0, -0.4], label: 'Branxton' },
    ],
    units: [
      u('hom', 'B', 'Home & Huntly (Scottish left)', 'inf', -0.5, 0.55),
      u('cra', 'B', 'Crawford & Errol', 'inf', -0.2, 0.6),
      u('jam', 'B', 'James IV', 'inf', 0.15, 0.6),
      u('arg', 'B', 'Argyll & Lennox (Highlanders)', 'inf', 0.45, 0.55),
      u('sgun', 'B', 'Scottish guns', 'art', 0.0, 0.65),
      u('edm', 'A', 'Edmund Howard', 'inf', -0.5, -0.1),
      u('sur', 'A', 'Surrey & Thomas Howard', 'inf', 0.0, -0.15),
      u('sta', 'A', 'Stanley', 'inf', 0.6, -0.3),
    ],
    phases: [
      { title: 'Guns on the hill', time: '9 September 1513', caption: 'The Earl of Surrey marches round behind James IV’s position, forcing the Scots to turn to Branxton Hill. An artillery duel goes the English way.', move: { sur: [0.0, -0.05] }, arrows: [[0.0, -0.05, 0.0, 0.5, 'A']] },
      { melee: [['hom', 'edm']], title: 'Pikes down the hill', time: 'Afternoon', caption: 'The Scots advance downhill with the long pike, new to them. Home and Huntly rout Edmund Howard, but the centre loses its formation in the boggy hollow.', move: { hom: [-0.5, 0.0], cra: [-0.15, 0.1], jam: [0.1, 0.1], edm: [-0.6, -0.5] }, arrows: [[-0.5, 0.55, -0.5, 0.0, 'B'], [0.15, 0.6, 0.1, 0.1, 'B']] },
      { melee: [['sur', 'jam'], ['sur', 'cra'], ['sta', 'arg']], title: 'Bills against pikes', time: 'Afternoon', caption: 'With the columns stalled, the English billmen hack off the pike heads and kill at close quarters. Stanley’s men climb the hill and rout the Highlanders.', move: { sur: [0.05, 0.05], sta: [0.45, 0.45] }, arrows: [[0.6, -0.3, 0.45, 0.45, 'A']], broken: ['arg', 'cra'] },
      { title: '“The flowers of the forest”', time: 'Evening', caption: 'James IV is killed, the last British king to die in battle, with perhaps 10,000 Scots, among them many nobles and clergy.', broken: ['jam'] },
    ],
  },

  'alcacer-quibir-1578': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[-1, 0.3], [-0.3, 0.35], [0.3, 0.25], [1, 0.3]], label: 'Loukkos' },
      { type: 'river', points: [[0.0, 0.3], [0.05, -0.3], [0.0, -1]], label: 'Wadi al-Makhazin' },
    ],
    units: [
      u('pinf', 'B', 'Portuguese infantry square (Sebastian)', 'inf', -0.25, 0.0),
      u('pcav', 'B', 'Portuguese cavalry', 'cav', -0.5, 0.1),
      u('sinf', 'A', 'Saadian infantry & arquebusiers', 'inf', 0.35, -0.1),
      u('scav', 'A', 'Saadian cavalry crescent', 'cav', 0.4, -0.6),
      u('abd', 'A', 'Sultan Abd al-Malik', 'cav', 0.6, -0.2),
    ],
    phases: [
      { title: 'A crusade in Morocco', time: '4 August 1578', caption: 'King Sebastian of Portugal invades Morocco to put the deposed Abu Abdallah back on the throne, and meets the much larger army of Sultan Abd al-Malik, who is gravely ill.', move: { pinf: [-0.15, 0.0] } },
      { melee: [['scav', 'pinf']], title: 'Surrounded', time: 'Battle', caption: 'The Saadian cavalry wraps around the Portuguese square, cutting it off from the river crossings.', move: { scav: [-0.5, -0.3], sinf: [0.15, -0.05] }, arrows: [[0.4, -0.6, -0.5, -0.3, 'A']] },
      { melee: [['scav', 'pinf'], ['abd', 'pcav']], title: 'Battle of the Three Kings', time: 'Battle', caption: 'Abd al-Malik dies during the battle, his death kept secret. Sebastian is killed and Abu Abdallah drowns fleeing across the river. Almost the whole Portuguese army is killed or captured.', move: { pcav: [-0.5, 0.35] }, broken: ['pinf', 'pcav'] },
      { title: 'Aftermath', time: '1578–1580', caption: 'The new sultan Ahmad al-Mansur grows rich on ransoms. With no heir, Portugal passes to Philip II of Spain in 1580.' },
    ],
  },

  'ivry-1590': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [0.6, 0.5], label: 'Ivry' },
      { type: 'river', points: [[0.75, 1], [0.7, 0.0], [0.75, -1]], label: 'Eure' },
    ],
    units: [
      u('hen', 'A', 'Henry IV & his squadron', 'cav', 0.0, -0.3),
      u('hcav', 'A', 'Royalist cavalry squadrons', 'cav', -0.45, -0.3),
      u('hinf', 'A', 'Royalist infantry', 'inf', 0.4, -0.35),
      u('may', 'B', 'Mayenne & League cavalry', 'cav', 0.0, 0.4),
      u('sp', 'B', 'Spanish & Walloon lancers', 'cav', -0.4, 0.4),
      u('linf', 'B', 'League infantry & Swiss', 'inf', 0.4, 0.45),
    ],
    phases: [
      { title: '“Follow my white plume”', time: '14 March 1590', caption: 'Henry IV tells his men to rally on the white plume of his helmet, and arranges his cavalry in compact squadrons with infantry and arquebusiers between them.', move: { hen: [0.0, -0.2] } },
      { title: 'Charge and countercharge', time: 'Battle', caption: 'The Catholic League’s lancers charge. Henry’s squadrons meet them with pistols and swords and Henry leads the decisive charge into Mayenne’s cavalry.', move: { hen: [0.0, 0.25], sp: [-0.35, 0.1] }, arrows: [[0.0, -0.2, 0.0, 0.3, 'A'], [-0.4, 0.4, -0.4, 0.0, 'B']] },
      { title: 'The League routed', time: 'Within the hour', caption: 'The League cavalry flees; its Swiss surrender. Henry marches on Paris, though he enters it only in 1594 after becoming Catholic.', move: { may: [0.0, 0.9], hcav: [-0.3, 0.6] }, broken: ['may', 'sp', 'linf'] },
    ],
  },

  'kircholm-1605': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[0.8, 1], [0.7, 0.0], [0.8, -1]], label: 'Daugava' },
      { type: 'hill', at: [-0.2, 0.4], r: 0.2, label: 'Swedish heights' },
    ],
    units: [
      u('swi', 'B', 'Swedish infantry (Charles IX)', 'inf', -0.2, 0.4),
      u('swc', 'B', 'Swedish cavalry', 'cav', 0.3, 0.35),
      u('hus', 'A', 'Polish-Lithuanian hussars (Chodkiewicz)', 'cav', 0.0, -0.5),
      u('hR', 'A', 'Hussars, right wing', 'cav', 0.45, -0.45),
      u('pinf', 'A', 'Infantry & guns', 'inf', -0.4, -0.45),
    ],
    phases: [
      { title: 'Three to one', time: '27 September 1605', caption: 'Jan Karol Chodkiewicz, with about 3,600 men, mostly winged hussars, faces King Charles IX of Sweden with about 10,800 near Riga.', move: { pinf: [-0.3, -0.25] } },
      { title: 'A feigned retreat', time: 'Battle', caption: 'Chodkiewicz pretends to withdraw, drawing the Swedes down from the heights and loosening their formation.', move: { swi: [-0.15, 0.1], swc: [0.3, 0.05] }, arrows: [[-0.2, 0.4, -0.15, 0.1, 'B']] },
      { title: 'The hussar charge', time: 'Battle', caption: 'The hussars charge with their long lances. The Swedish cavalry on the right is routed and the infantry is broken from the flank. Charles IX barely escapes.', move: { hR: [0.3, 0.2], hus: [0.0, 0.15] }, arrows: [[0.45, -0.45, 0.3, 0.2, 'A'], [0.0, -0.5, 0.0, 0.15, 'A']], broken: ['swc', 'swi'] },
      { title: 'Riga saved', time: 'Aftermath', caption: 'Swedish losses may have reached three-quarters of their army. Kircholm became a legend of the hussars’ power.' },
    ],
  },

  'klushino-1610': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [0.3, 0.3], label: 'Klushino' },
      { type: 'front', points: [[-0.5, 0.1], [0.4, 0.1]], label: 'Fences' },
      { type: 'fort', at: [0.3, 0.7], label: 'Russian camp' },
    ],
    units: [
      u('hus', 'A', 'Polish hussars (Żółkiewski)', 'cav', 0.0, -0.4),
      u('pinf', 'A', 'Polish infantry & two guns', 'inf', 0.35, -0.3),
      u('mer', 'B', 'Foreign mercenaries (De la Gardie)', 'inf', -0.3, 0.3),
      u('rus', 'B', 'Russian army (Dmitry Shuisky)', 'cav', 0.3, 0.5),
    ],
    phases: [
      { title: 'A night march', time: '4 July 1610', caption: 'Hetman Żółkiewski, with about 6,800 men, marches overnight to attack a Russian–Swedish army of about 30,000 or more.', move: { hus: [0.0, -0.2] } },
      { title: 'Charges at the fence', time: 'Morning', caption: 'Hussars charge again and again through gaps in the fences against the mercenary infantry, until the Polish infantry and guns arrive and clear them.', move: { hus: [-0.2, 0.15], pinf: [0.2, 0.05] }, arrows: [[0.0, -0.2, -0.25, 0.2, 'A']] },
      { title: 'Mercenaries switch sides', time: 'Midday', caption: 'The Russian cavalry is routed into its camp. Unpaid foreign mercenaries negotiate with Żółkiewski, and many change sides.', move: { rus: [0.4, 0.8] }, arrows: [[-0.2, 0.15, 0.3, 0.6, 'A']], broken: ['rus', 'mer'] },
      { title: 'Poles in the Kremlin', time: 'Aftermath', caption: 'Tsar Vasily Shuisky is deposed and Polish troops enter Moscow, which they hold until 1612.' },
    ],
  },

  'marston-moor-1644': {
    scaleKm: 4,
    features: [
      { type: 'front', points: [[-0.9, 0.0], [0.0, 0.05], [0.9, 0.0]], label: 'Ditch & hedge' },
      { type: 'town', at: [0.0, -0.75], label: 'Long Marston' },
      { type: 'town', at: [0.6, 0.85], label: 'To York' },
    ],
    units: [
      u('crom', 'A', 'Cromwell & Leslie (Allied left horse)', 'cav', -0.6, -0.35),
      u('ainf', 'A', 'Allied infantry', 'inf', 0.0, -0.35),
      u('fair', 'A', 'Fairfax (Allied right horse)', 'cav', 0.6, -0.35),
      u('rup', 'B', 'Prince Rupert', 'cav', -0.6, 0.35),
      u('rinf', 'B', 'Royalist infantry & Whitecoats', 'inf', 0.0, 0.35),
      u('gor', 'B', 'Goring (Royalist left horse)', 'cav', 0.6, 0.35),
    ],
    phases: [
      { title: 'A surprise attack at supper time', time: 'About 7 pm, 2 July 1644', caption: 'Rupert has relieved York but offers battle. Thinking it too late to fight, the Royalists stand down for supper. In a thunderstorm the Parliamentarian–Scottish army attacks.', move: { ainf: [0.0, -0.05], crom: [-0.6, 0.0], fair: [0.6, 0.0] }, arrows: [[0.0, -0.35, 0.0, 0.0, 'A']] },
      { title: 'Two different wings', time: 'Evening', caption: 'On the left Cromwell’s Ironsides, with the Scots, rout Rupert’s horse. On the right Goring routs Fairfax and his men chase off to plunder the baggage.', move: { crom: [-0.55, 0.45], rup: [-0.8, 0.9], gor: [0.6, -0.5], fair: [0.85, -0.85] }, arrows: [[-0.6, 0.0, -0.55, 0.45, 'A'], [0.6, 0.35, 0.6, -0.5, 'B']], broken: ['rup'] },
      { title: 'Cromwell behind the lines', time: 'Evening', caption: 'Cromwell keeps his horse together, rides round behind the Royalist army and routs Goring’s returning cavalry on the far side.', move: { crom: [0.55, -0.35], gor: [0.8, -0.2] }, arrows: [[-0.55, 0.45, 0.4, 0.4, 'A'], [0.4, 0.4, 0.55, -0.35, 'A']], broken: ['gor'] },
      { title: 'The North lost', time: 'Night', caption: 'Newcastle’s Whitecoats fight almost to the last man. The Royalists lose about 4,000 dead; York surrenders and the North is lost to the king.', move: { ainf: [0.0, 0.3] }, broken: ['rinf'] },
    ],
  },

  'naseby-1645': {
    scaleKm: 3,
    features: [
      { type: 'ridge', points: [[-0.9, -0.3], [0.0, -0.25], [0.9, -0.3]], label: 'Mill Hill (New Model Army)' },
      { type: 'ridge', points: [[-0.9, 0.5], [0.0, 0.55], [0.9, 0.5]], label: 'Dust Hill (Royalists)' },
      { type: 'front', points: [[-0.9, 0.0], [-0.9, -0.6]], label: 'Sulby hedges' },
    ],
    units: [
      u('ire', 'A', 'Ireton (left horse)', 'cav', -0.55, -0.3),
      u('okey', 'A', 'Okey’s dragoons', 'inf', -0.85, -0.1),
      u('skip', 'A', 'Skippon (infantry)', 'inf', 0.0, -0.3),
      u('crom', 'A', 'Cromwell (right horse)', 'cav', 0.55, -0.3),
      u('rup', 'B', 'Prince Rupert', 'cav', -0.55, 0.5),
      u('ast', 'B', 'Astley (infantry)', 'inf', 0.0, 0.5),
      u('lang', 'B', 'Langdale', 'cav', 0.55, 0.5),
      u('king', 'B', 'Charles I & reserve', 'cav', 0.0, 0.8),
    ],
    phases: [
      { title: 'Rupert charges', time: '14 June 1645', caption: 'Rupert’s horse, galled by Okey’s dragoons firing from the hedges, routs Ireton’s wing and then gallops off after the baggage train.', move: { rup: [-0.6, -0.8], ire: [-0.5, -0.7] }, arrows: [[-0.55, 0.5, -0.6, -0.8, 'B'], [-0.85, -0.1, -0.6, 0.0, 'A']], broken: ['ire'] },
      { title: 'The infantry fight', time: 'Morning', caption: 'Astley’s veteran foot pushes back the New Model infantry; Skippon is badly wounded.', move: { ast: [0.0, -0.1], skip: [0.0, -0.4] }, arrows: [[0.0, 0.5, 0.0, -0.1, 'B']] },
      { title: 'Cromwell decides it', time: 'Late morning', caption: 'Cromwell routs Langdale with part of his horse and turns the rest into the flank of the Royalist infantry.', move: { crom: [0.2, 0.0], lang: [0.8, 0.9] }, arrows: [[0.55, -0.3, 0.55, 0.4, 'A'], [0.55, 0.1, 0.15, -0.05, 'A']], broken: ['lang'] },
      { title: 'The king’s army destroyed', time: 'Midday', caption: 'Charles is stopped from leading his reserve into the fight. His infantry surrenders, and his correspondence, captured in the baggage, damages his cause.', move: { king: [0.0, 1.0], okey: [-0.35, 0.1] }, broken: ['ast', 'king'] },
    ],
  },

  'dunes-1658': {
    scaleKm: 4,
    features: [
      { type: 'water', poly: [[-1, 1], [1, 1], [1, 0.6], [-1, 0.55]], label: 'North Sea' },
      { type: 'ridge', points: [[-0.8, 0.35], [0.0, 0.4], [0.8, 0.35]], label: 'Dunes' },
      { type: 'town', at: [0.85, -0.5], label: 'Dunkirk' },
      { type: 'marsh', at: [0.0, -0.6], r: 0.25, label: 'Canal & marshes' },
    ],
    units: [
      u('tur', 'A', 'French army (Turenne)', 'inf', 0.4, -0.1),
      u('eng', 'A', 'Cromwell’s English redcoats', 'inf', 0.4, 0.3),
      u('flt', 'A', 'English ships', 'ship', 0.2, 0.75),
      u('sp', 'B', 'Spanish army (Don Juan José)', 'inf', -0.4, 0.2),
      u('con', 'B', 'Condé', 'cav', -0.4, -0.25),
      u('roy', 'B', 'English Royalists (Duke of York)', 'inf', -0.35, 0.35),
    ],
    phases: [
      { title: 'Relief of Dunkirk', time: '14 June 1658', caption: 'A Spanish army, with the rebel Condé and exiled English Royalists, tries to relieve Dunkirk, besieged by Turenne and Cromwell’s English troops.', move: { sp: [-0.25, 0.2] } },
      { title: 'Up the great dune', time: 'Battle', caption: 'The English redcoats storm a high dune held by Spanish veterans, under fire from English ships offshore.', move: { eng: [-0.15, 0.35] }, arrows: [[0.4, 0.3, -0.15, 0.35, 'A'], [0.2, 0.75, -0.25, 0.4, 'A']], broken: ['roy'] },
      { title: 'Condé beaten', time: 'Battle', caption: 'Condé’s cavalry fights fiercely on the inland flank but is beaten. The Spanish army collapses within a few hours.', move: { tur: [-0.2, -0.15] }, arrows: [[0.4, -0.1, -0.2, -0.2, 'A']], broken: ['sp', 'con'] },
      { title: 'Dunkirk English', time: '1658–1659', caption: 'Dunkirk surrenders and is handed to England, which sells it to France in 1662. The war ends with the Peace of the Pyrenees.' },
    ],
  },

  'boyne-1690': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[-1, 0.0], [-0.4, 0.05], [0.2, -0.05], [1, 0.0]], label: 'Boyne' },
      { type: 'town', at: [0.0, -0.1], label: 'Oldbridge ford' },
      { type: 'town', at: [-0.85, -0.15], label: 'Rosnaree / Slane' },
      { type: 'town', at: [0.85, -0.05], label: 'Drogheda' },
      { type: 'hill', at: [0.1, -0.5], r: 0.15, label: 'Donore' },
    ],
    units: [
      u('wil', 'A', 'William III & main army', 'inf', 0.0, 0.4),
      u('dut', 'A', 'Dutch Blue Guards', 'inf', 0.05, 0.2),
      u('flank', 'A', 'Flanking force (Meinhard Schomberg)', 'cav', -0.6, 0.4),
      u('jam', 'B', 'James II & main army', 'inf', -0.4, -0.45),
      u('jcav', 'B', 'Jacobite cavalry', 'cav', 0.15, -0.35),
      u('jinf', 'B', 'Irish infantry at Oldbridge', 'inf', 0.0, -0.2),
    ],
    phases: [
      { title: 'Two kings at the river', time: '1 July 1690 (Old Style)', caption: 'William III, with about 36,000 men, faces James II, with about 23,000, behind the Boyne. William sends a third of his army upstream towards Slane.', move: { flank: [-0.85, 0.1] }, arrows: [[-0.6, 0.4, -0.85, 0.05, 'A']] },
      { title: 'James follows', time: 'Morning', caption: 'Fearing he will be outflanked, James moves most of his army west to face the flanking force; a ravine stops either side from fighting there.', move: { jam: [-0.75, -0.35] }, arrows: [[-0.4, -0.45, -0.75, -0.35, 'B']] },
      { melee: [['jcav', 'dut'], ['jinf', 'dut']], title: 'Across at Oldbridge', time: 'Midday', caption: 'The Dutch Blue Guards wade across at Oldbridge, waist-deep, followed by more troops. Jacobite cavalry counterattacks hard; old Marshal Schomberg is killed.', move: { dut: [0.0, -0.2], wil: [0.4, -0.1], jcav: [0.1, -0.25] }, arrows: [[0.05, 0.2, 0.0, -0.2, 'A'], [0.15, -0.35, 0.05, -0.2, 'B']] },
      { title: 'Retreat', time: 'Afternoon', caption: 'The Jacobites retreat in good order towards Dublin; losses are relatively light. James flees to France. The war goes on until Aughrim and Limerick in 1691.', move: { jam: [-0.5, -0.95], jinf: [0.0, -0.9], jcav: [0.2, -0.85] }, arrows: [[0.0, -0.2, 0.05, -0.6, 'A']] },
    ],
  },

  'almansa-1707': {
    scaleKm: 5,
    features: [
      { type: 'town', at: [0.0, -0.75], label: 'Almansa' },
      { type: 'hill', at: [0.0, -0.5], r: 0.12 },
    ],
    units: [
      u('bwL', 'A', 'Bourbon cavalry, right (Spanish)', 'cav', 0.5, -0.2),
      u('bwi', 'A', 'Bourbon infantry (Berwick)', 'inf', 0.0, -0.25),
      u('bwR', 'A', 'Bourbon cavalry, left', 'cav', -0.5, -0.2),
      u('gaL', 'B', 'Allied cavalry & infantry mixed', 'cav', 0.5, 0.35),
      u('gai', 'B', 'Allied infantry (Galway, Das Minas)', 'inf', 0.0, 0.35),
      u('por', 'B', 'Portuguese cavalry', 'cav', -0.5, 0.35),
    ],
    phases: [
      { title: 'The allies attack', time: '25 April 1707', caption: 'The Earl of Galway and the Marquis das Minas, with British, Portuguese, Dutch and Huguenot troops, attack the Franco-Spanish army of the Duke of Berwick, the illegitimate son of James II.', move: { gai: [0.0, 0.05], gaL: [0.45, 0.05] }, arrows: [[0.0, 0.35, 0.0, 0.05, 'B']] },
      { title: 'The Portuguese break', time: 'Battle', caption: 'Spanish cavalry on the Bourbon left routs the Portuguese horse, exposing the allied infantry.', move: { bwR: [-0.5, 0.35], por: [-0.7, 0.9] }, arrows: [[-0.5, -0.2, -0.5, 0.3, 'A']], broken: ['por'] },
      { title: 'Surrounded', time: 'Afternoon', caption: 'The allied infantry is attacked from the flanks. Thirteen battalions surrender the next day: the allies lose about 4,000 killed and wounded and about 12,000 prisoners. Valencia and Aragon fall to Philip V.', move: { bwi: [0.0, 0.0], bwR: [-0.2, 0.35], bwL: [0.4, 0.3] }, arrows: [[-0.5, 0.35, -0.1, 0.3, 'A']], broken: ['gai', 'gaL'] },
    ],
  },

  'malplaquet-1709': {
    scaleKm: 5,
    features: [
      { type: 'woods', at: [-0.6, 0.0], r: 0.3, label: 'Wood of Sars' },
      { type: 'woods', at: [0.6, 0.05], r: 0.3, label: 'Wood of Lanière' },
      { type: 'front', points: [[-0.3, 0.2], [0.0, 0.25], [0.3, 0.2]], label: 'French entrenchments' },
      { type: 'town', at: [0.0, 0.7], label: 'Malplaquet' },
    ],
    units: [
      u('eug', 'A', 'Eugene (right, Sars)', 'inf', -0.6, -0.4),
      u('dut', 'A', 'Dutch infantry (Orange)', 'inf', 0.55, -0.4),
      u('ork', 'A', 'Orkney (centre)', 'inf', 0.0, -0.4),
      u('acav', 'A', 'Allied cavalry', 'cav', 0.0, -0.75),
      u('vil', 'B', 'Villars (French left)', 'inf', -0.4, 0.3),
      u('bou', 'B', 'Boufflers (French right)', 'inf', 0.4, 0.3),
      u('fcav', 'B', 'French cavalry & Maison du Roi', 'cav', 0.0, 0.55),
    ],
    phases: [
      { title: 'Attacks on the woods', time: '11 September 1709', caption: 'Marlborough and Eugene attack Villars’s entrenched army between two woods. Eugene’s men fight their way through the Wood of Sars.', move: { eug: [-0.45, 0.05] }, arrows: [[-0.6, -0.4, -0.45, 0.05, 'A']] },
      { title: 'The Dutch slaughter', time: 'Morning', caption: 'On the left the Dutch infantry attacks the entrenchments and loses about 5,000 men in half an hour.', move: { dut: [0.45, 0.0] }, arrows: [[0.55, -0.4, 0.4, 0.15, 'A']], broken: ['dut'] },
      { title: 'The centre gives', time: 'Midday', caption: 'Villars strips his centre to reinforce the left and is wounded. Orkney’s infantry takes the empty redans and the allied cavalry pours through.', move: { ork: [0.0, 0.25], acav: [0.0, 0.4], vil: [-0.5, 0.45] }, arrows: [[0.0, -0.4, 0.0, 0.25, 'A']] },
      { title: 'A costly victory', time: 'Afternoon', caption: 'After great cavalry fights, Boufflers withdraws in good order. The allies lose about 20,000–25,000 men, around twice the French losses: the bloodiest battle of the century.', move: { bou: [0.3, 0.9], fcav: [0.0, 0.95] }, arrows: [[0.0, 0.4, 0.0, 0.75, 'A']] },
    ],
  },

  'jemappes-1792': {
    scaleKm: 6,
    features: [
      { type: 'ridge', points: [[-0.6, 0.3], [0.0, 0.35], [0.6, 0.3]], label: 'Jemappes heights & redoubts' },
      { type: 'town', at: [0.6, 0.8], label: 'Mons' },
      { type: 'town', at: [-0.3, 0.35], label: 'Jemappes' },
      { type: 'town', at: [0.3, 0.3], label: 'Cuesmes' },
    ],
    units: [
      u('dum', 'A', 'Dumouriez’s centre (Duke of Chartres)', 'inf', 0.0, -0.4),
      u('fL', 'A', 'French left (Ferrand)', 'inf', -0.6, -0.35),
      u('fR', 'A', 'French right (Beurnonville)', 'inf', 0.6, -0.35),
      u('aus', 'B', 'Austrians (Duke of Saxe-Teschen)', 'inf', 0.0, 0.35),
      u('aart', 'B', 'Austrian redoubts & guns', 'art', 0.2, 0.3),
    ],
    phases: [
      { title: 'Revolutionary columns', time: '6 November 1792', caption: 'Dumouriez, with about 40,000 men, attacks about 13,000 Austrians entrenched on the heights before Mons.', move: { dum: [0.0, -0.15], fL: [-0.5, -0.1], fR: [0.5, -0.1] }, arrows: [[0.0, -0.4, 0.0, -0.15, 'A']] },
      { title: 'Singing the Marseillaise', time: 'Midday', caption: 'Untrained volunteers waver under the guns; the young Duke of Chartres, future King Louis-Philippe, rallies them. Columns storm Jemappes village on the left.', move: { fL: [-0.3, 0.25], dum: [0.0, 0.2] }, arrows: [[-0.5, -0.1, -0.3, 0.25, 'A'], [0.0, -0.15, 0.0, 0.25, 'A']] },
      { title: 'Belgium overrun', time: 'Afternoon', caption: 'The Austrians withdraw. The French take Mons and then Brussels: the first great victory of the Revolution’s armies in a major battle.', move: { aus: [0.5, 0.95], fR: [0.35, 0.3] }, broken: ['aart'] },
    ],
  },

  'arcole-1796': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[0.05, 1], [0.0, 0.3], [0.05, -0.3], [0.0, -1]], label: 'Alpone' },
      { type: 'road', points: [[-0.2, 0.0], [0.2, 0.0]], label: 'Bridge of Arcole' },
      { type: 'marsh', poly: [[-1, -0.6], [-0.1, -0.6], [-0.1, 0.6], [-1, 0.6]], label: 'Marshes & dykes' },
      { type: 'town', at: [0.25, 0.05], label: 'Arcole' },
      { type: 'river', points: [[-1, -0.85], [0.0, -0.8], [1, -0.85]], label: 'Adige' },
    ],
    units: [
      u('bon', 'A', 'Bonaparte & Augereau', 'inf', -0.55, 0.0),
      u('mas', 'A', 'Masséna', 'inf', -0.6, 0.4),
      u('guides', 'A', 'Guides (ruse cavalry)', 'cav', -0.3, -0.7),
      u('aus', 'B', 'Croat & Austrian defenders', 'inf', 0.25, 0.0),
      u('alv', 'B', 'Alvinczi’s army', 'inf', 0.6, 0.4),
    ],
    phases: [
      { title: 'Along the dykes', time: '15 November 1796', caption: 'To strike Alvinczi’s army from the flank, Bonaparte crosses the Adige and advances along dykes through marshland. Croat troops hold the bridge at Arcole.', move: { bon: [-0.25, 0.0] }, arrows: [[-0.55, 0.0, -0.2, 0.0, 'A']] },
      { title: 'The flag on the bridge', time: '15 November', caption: 'Bonaparte seizes a flag and leads an attack onto the bridge; it fails and he ends up in a ditch. The famous painting by Gros shows the moment.', arrows: [[-0.2, 0.0, 0.1, 0.0, 'A'], [0.25, 0.0, -0.05, 0.0, 'B']] },
      { title: 'Three days', time: '16–17 November', caption: 'Fighting along the dykes goes on for three days. On the 17th the French cross downstream and a few guides with trumpets, sent behind the Austrian flank, make them think they are surrounded.', move: { guides: [0.4, -0.35], mas: [-0.2, 0.35] }, arrows: [[-0.3, -0.7, 0.4, -0.35, 'A']] },
      { title: 'Alvinczi withdraws', time: '17 November 1796', caption: 'The Austrians take Arcole’s loss and pull back. Mantua stays besieged; Alvinczi returns in January for Rivoli.', move: { aus: [0.6, 0.2], alv: [0.95, 0.5], bon: [0.25, 0.0] }, arrows: [[-0.2, 0.0, 0.25, 0.0, 'A']] },
    ],
  },

  'rivoli-1797': {
    scaleKm: 8,
    features: [
      { type: 'hill', at: [0.0, 0.1], r: 0.2, label: 'Rivoli plateau' },
      { type: 'river', points: [[0.5, 1], [0.45, 0.2], [0.5, -0.6], [0.45, -1]], label: 'Adige gorge' },
      { type: 'ridge', points: [[-0.6, 0.8], [-0.4, 0.4], [-0.5, -0.1]], label: 'Monte Baldo' },
      { type: 'town', at: [0.45, 0.15], label: 'Osteria gorge' },
    ],
    units: [
      u('fr', 'A', 'Joubert & Bonaparte', 'inf', 0.0, 0.05),
      u('mas', 'A', 'Masséna (night march)', 'inf', 0.0, -0.9),
      u('a1', 'B', 'Austrian columns over Monte Baldo', 'inf', -0.4, 0.6),
      u('aq', 'B', 'Quasdanovich (gorge)', 'inf', 0.45, 0.6),
      u('lus', 'B', 'Lusignan (outflanking)', 'inf', -0.7, -0.2),
    ],
    phases: [
      { title: 'Six columns', time: '14 January 1797', caption: 'Alvinczi sends six columns over the mountains and up the Adige to converge on Joubert’s division on the Rivoli plateau. Bonaparte arrives at 2 am.', move: { a1: [-0.25, 0.3], aq: [0.45, 0.35] }, arrows: [[-0.4, 0.6, -0.2, 0.25, 'B'], [0.45, 0.6, 0.45, 0.25, 'B']] },
      { title: 'Masséna arrives', time: 'Morning', caption: 'Masséna’s division, after marching all night, comes up to stop the Austrian attack on the plateau.', move: { mas: [-0.15, -0.05] }, arrows: [[0.0, -0.9, -0.15, -0.05, 'A']] },
      { title: 'The gorge', time: 'Midday', caption: 'Quasdanovich’s column, climbing out of the gorge at Osteria, is shattered by French guns and cavalry. Lusignan’s column circling behind is itself surrounded.', move: { lus: [-0.3, -0.5] }, arrows: [[0.0, 0.05, 0.35, 0.2, 'A'], [-0.15, -0.05, -0.3, -0.45, 'A']], broken: ['aq', 'lus'] },
      { title: 'Mantua falls', time: 'January–February 1797', caption: 'Alvinczi’s army is routed, losing about 14,000 men, many as prisoners. Mantua surrenders on 2 February and Austria soon asks for peace.', move: { a1: [-0.5, 0.95] }, broken: ['a1'] },
    ],
  },

  'pyramids-1798': {
    scaleKm: 10,
    features: [
      { type: 'river', points: [[0.6, 1], [0.5, 0.0], [0.6, -1]], label: 'Nile' },
      { type: 'town', at: [0.5, 0.2], label: 'Embabeh (entrenched)' },
      { type: 'town', at: [-0.7, -0.6], label: 'Pyramids of Giza (on the horizon)' },
      { type: 'town', at: [0.85, 0.3], label: 'Cairo' },
    ],
    units: [
      u('sq1', 'A', 'Desaix’s square', 'inf', -0.4, -0.2),
      u('sq2', 'A', 'Reynier’s square', 'inf', -0.15, -0.3),
      u('sq3', 'A', 'Dugua’s square (Bonaparte)', 'inf', 0.1, -0.35),
      u('sq4', 'A', 'Bon & Vial (Nile side)', 'inf', 0.35, -0.3),
      u('mam', 'B', 'Mamluk cavalry (Murad Bey)', 'cav', -0.2, 0.3),
      u('emb', 'B', 'Infantry at Embabeh', 'inf', 0.5, 0.2),
    ],
    phases: [
      { title: '“Forty centuries look down upon you”', time: '21 July 1798', caption: 'Bonaparte forms his five divisions into great squares with guns at the corners, facing Murad Bey’s Mamluk cavalry and the fortified village of Embabeh.', move: { sq1: [-0.35, -0.05] } },
      { title: 'The Mamluk charge', time: 'Afternoon', caption: 'Several thousand splendidly mounted Mamluks charge the squares and are cut down by volleys and canister.', move: { mam: [-0.3, 0.0] }, arrows: [[-0.2, 0.3, -0.35, 0.0, 'B'], [-0.35, -0.05, -0.3, 0.05, 'A']], broken: ['mam'] },
      { title: 'Embabeh stormed', time: 'Afternoon', caption: 'The divisions on the Nile side storm Embabeh; many defenders drown trying to escape across the river.', move: { sq4: [0.45, 0.15] }, arrows: [[0.35, -0.3, 0.45, 0.15, 'A']], broken: ['emb'] },
      { title: 'Cairo', time: '22–24 July', caption: 'Murad Bey flees to Upper Egypt and Cairo opens its gates. Ten days later Nelson destroys the French fleet at Abukir Bay, trapping the army in Egypt.', move: { sq3: [0.75, 0.3], mam: [-0.6, -0.95] } },
    ],
  },

  'bailen-1808': {
    scaleKm: 10,
    features: [
      { type: 'town', at: [0.0, 0.0], label: 'Bailén' },
      { type: 'river', points: [[-1, 0.7], [0.0, 0.65], [1, 0.7]], label: 'Guadalquivir' },
      { type: 'road', points: [[0.95, 0.4], [0.0, 0.0], [-0.95, -0.4]], label: 'Royal road' },
    ],
    units: [
      u('reding', 'A', 'Spanish army (Reding)', 'inf', 0.0, 0.05),
      u('cas', 'A', 'Castaños (behind the French)', 'inf', 0.85, 0.5),
      u('dup', 'B', 'Dupont’s corps', 'inf', 0.6, 0.3),
      u('ved', 'B', 'Vedel’s division', 'inf', -0.8, -0.35),
    ],
    phases: [
      { title: 'Between two armies', time: '19 July 1808', caption: 'Dupont’s corps, retreating with plunder from Córdoba in the summer heat, finds Reding’s Spanish army blocking the road at Bailén while Castaños follows behind.', move: { dup: [0.35, 0.15] } },
      { title: 'Attacks in the heat', time: 'Morning', caption: 'Dupont attacks Reding again and again; his men, short of water, are exhausted. Swiss regiments in French service change sides.', move: { dup: [0.15, 0.08] }, arrows: [[0.35, 0.15, 0.1, 0.05, 'B']] },
      { title: 'Surrender', time: '19–22 July 1808', caption: 'Vedel arrives too late. Dupont capitulates with about 17,000–18,000 men: the first surrender of a Napoleonic army in the field. King Joseph abandons Madrid.', move: { cas: [0.65, 0.35], ved: [-0.35, -0.15] }, arrows: [[0.85, 0.5, 0.65, 0.35, 'A']], broken: ['dup'] },
    ],
  },

  'dresden-1813': {
    scaleKm: 12,
    features: [
      { type: 'river', points: [[-1, 0.4], [-0.3, 0.3], [0.2, 0.35], [1, 0.5]], label: 'Elbe' },
      { type: 'town', at: [0.0, 0.2], label: 'Dresden' },
      { type: 'river', points: [[-0.6, -1], [-0.5, -0.4], [-0.45, 0.0]], label: 'Weisseritz' },
    ],
    units: [
      u('nap', 'A', 'Napoleon & the Guard', 'inf', 0.05, 0.25),
      u('mur', 'A', 'Murat’s cavalry (right)', 'cav', -0.75, -0.2),
      u('mor', 'A', 'Mortier (left)', 'inf', 0.6, 0.2),
      u('aus', 'B', 'Austrians (Schwarzenberg)', 'inf', -0.4, -0.35),
      u('rus', 'B', 'Russians & Prussians', 'inf', 0.3, -0.4),
    ],
    phases: [
      { title: 'Napoleon returns', time: '26 August 1813', caption: 'The allied Army of Bohemia attacks Dresden. Napoleon rushes back with the Guard and arrives just in time to hold the suburbs.', move: { aus: [-0.3, -0.1], rus: [0.25, -0.15] }, arrows: [[-0.4, -0.35, -0.2, 0.0, 'B'], [0.3, -0.4, 0.15, 0.05, 'B']] },
      { title: 'Rain and cavalry', time: '27 August', caption: 'In pouring rain that soaks the infantry’s powder, Murat’s cavalry crushes the Austrian left beyond the Weisseritz, taking thousands of prisoners. Moreau, advising the Tsar, is mortally wounded.', move: { mur: [-0.45, -0.4] }, arrows: [[-0.75, -0.2, -0.45, -0.4, 'A']], broken: ['aus'] },
      { title: 'A last great victory', time: '27 August 1813', caption: 'The allies retreat into Bohemia. But Napoleon does not pursue in person, and days later Vandamme’s corps is destroyed at Kulm.', move: { rus: [0.3, -0.95], aus: [-0.4, -0.95], mor: [0.5, -0.3] }, arrows: [[0.05, 0.25, 0.1, -0.4, 'A']] },
    ],
  },

  'inkerman-1854': {
    scaleKm: 4,
    features: [
      { type: 'ridge', points: [[-0.3, -0.6], [0.0, 0.0], [0.15, 0.5]], label: 'Home Ridge' },
      { type: 'fort', at: [0.4, 0.2], label: 'Sandbag Battery' },
      { type: 'river', points: [[0.7, 1], [0.8, 0.0], [0.75, -1]], label: 'Chernaya' },
      { type: 'woods', at: [0.35, 0.0], r: 0.3, label: 'Scrub' },
    ],
    units: [
      u('br', 'A', 'British 2nd Division & Guards', 'inf', 0.0, 0.0),
      u('fr', 'A', 'French (Bosquet)', 'inf', -0.5, -0.7),
      u('r1', 'B', 'Russian columns (Soimonov)', 'inf', 0.0, 0.7),
      u('r2', 'B', 'Russian columns (Pavlov)', 'inf', 0.7, 0.4),
      u('rart', 'B', 'Russian guns on Shell Hill', 'art', 0.1, 0.9),
    ],
    phases: [
      { title: 'Out of the fog', time: 'Dawn, 5 November 1854', caption: 'Some 35,000 Russians attack the British right on the Inkerman ridge in thick fog, hoping to break the siege of Sevastopol.', move: { r1: [0.0, 0.25], r2: [0.4, 0.15] }, arrows: [[0.0, 0.7, 0.0, 0.25, 'B'], [0.7, 0.4, 0.4, 0.15, 'B']] },
      { title: 'The soldiers’ battle', time: 'Morning', caption: 'Commanders cannot see. Small groups of British soldiers fight their own battles in the scrub; the Sandbag Battery changes hands repeatedly.', move: { br: [0.1, 0.1] }, arrows: [[0.0, 0.0, 0.3, 0.15, 'A'], [0.4, 0.15, 0.1, 0.05, 'B']] },
      { title: 'The French arrive', time: 'Late morning', caption: 'Bosquet’s French troops come up and strike the Russian flank.', move: { fr: [0.2, 0.2] }, arrows: [[-0.5, -0.7, 0.2, 0.2, 'A']] },
      { title: 'Retreat', time: 'Afternoon', caption: 'The Russians fall back, having lost around 11,000–12,000 men to about 2,500 British and some 1,000 French. The siege, and a terrible winter, go on.', move: { r1: [0.0, 0.95], r2: [0.85, 0.7] }, broken: ['r1', 'r2'] },
    ],
  },

  'beersheba-1917': {
    scaleKm: 15,
    features: [
      { type: 'town', at: [0.0, 0.0], label: 'Beersheba (wells)' },
      { type: 'hill', at: [-0.35, 0.1], r: 0.1, label: 'Tel el Saba' },
      { type: 'front', points: [[-0.3, -0.35], [0.1, -0.3], [0.35, 0.0], [0.2, 0.35]], label: 'Ottoman trenches' },
    ],
    units: [
      u('lh4', 'A', '4th Australian Light Horse Brigade', 'cav', 0.75, 0.15),
      u('anz', 'A', 'Anzac Mounted Division', 'cav', -0.75, 0.3),
      u('xx', 'A', 'British XX Corps', 'inf', 0.3, -0.85),
      u('ot', 'B', 'Ottoman garrison', 'inf', 0.05, 0.05),
    ],
    phases: [
      { title: 'The desert flank', time: '31 October 1917', caption: 'Allenby turns the Gaza–Beersheba line from the east. The mounted troops make long night marches through waterless country; Beersheba’s wells must be taken that day.', move: { xx: [0.15, -0.45], anz: [-0.5, 0.15] }, arrows: [[0.3, -0.85, 0.15, -0.45, 'A'], [-0.75, 0.3, -0.45, 0.12, 'A']] },
      { title: 'Tel el Saba', time: 'Afternoon', caption: 'The Anzac Mounted Division takes the hill of Tel el Saba after a hard fight. Time is running out.', move: { anz: [-0.3, 0.1] } },
      { title: 'The charge', time: 'Dusk', caption: 'About 800 men of the 4th and 12th Light Horse Regiments charge over open ground with bayonets in hand, jump the trenches and gallop into the town, seizing most wells before they can be blown.', move: { lh4: [0.05, 0.0] }, arrows: [[0.75, 0.15, 0.05, 0.0, 'A']], broken: ['ot'] },
      { title: 'Gaza falls', time: '1–7 November', caption: 'The Gaza line, outflanked, is abandoned a week later and Allenby advances on Jerusalem.', move: { ot: [-0.6, 0.9] } },
    ],
  },

  'guadalajara-1937': {
    scaleKm: 40,
    features: [
      { type: 'road', points: [[0.9, 0.9], [0.4, 0.4], [0.0, 0.0], [-0.6, -0.7]], label: 'Road to Madrid' },
      { type: 'town', at: [-0.6, -0.7], label: 'Guadalajara' },
      { type: 'town', at: [0.25, 0.3], label: 'Brihuega' },
      { type: 'town', at: [0.55, 0.6], label: 'Trijueque / Torija' },
    ],
    units: [
      u('ctv', 'B', 'Italian CTV (Roatta)', 'armor', 0.85, 0.85),
      u('nat', 'B', 'Nationalist Soria Division', 'inf', 0.95, 0.4),
      u('rep', 'A', 'Republican IV Corps', 'inf', -0.3, -0.3),
      u('ib', 'A', 'International Brigades (Garibaldi Battalion)', 'inf', 0.0, 0.15),
      u('air', 'A', 'Republican air force', 'air', -0.6, 0.3),
    ],
    phases: [
      { title: 'A motorised thrust', time: '8 March 1937', caption: 'Mussolini’s Italian volunteers, about 35,000 men with tanks and trucks, push down the road towards Guadalajara to encircle Madrid from the north-east.', move: { ctv: [0.45, 0.45], nat: [0.6, 0.3] }, arrows: [[0.85, 0.85, 0.45, 0.45, 'B']] },
      { title: 'Sleet and mud', time: '9–12 March', caption: 'Sleet and snow ground the Italian aircraft and bog vehicles down, while Republican planes fly from paved airfields. Italian anti-fascists of the Garibaldi Battalion meet Italians of the CTV near Brihuega.', move: { ib: [0.2, 0.3], air: [0.35, 0.45], ctv: [0.35, 0.35] }, arrows: [[-0.6, 0.3, 0.35, 0.45, 'A']] },
      { title: 'Counterattack', time: '18 March 1937', caption: 'The Republicans counterattack with Soviet T-26 tanks, retake Brihuega and drive the Italians back in disorder. A propaganda victory, exploited worldwide.', move: { ctv: [0.85, 0.85], rep: [0.3, 0.3], ib: [0.45, 0.5] }, arrows: [[0.0, 0.15, 0.45, 0.5, 'A']], broken: ['ctv'] },
    ],
  },

  'anzio-1944': {
    scaleKm: 40,
    features: [
      { type: 'water', poly: [[-1, -0.4], [0.2, -0.65], [1, -0.85], [1, -1], [-1, -1]], label: 'Tyrrhenian Sea' },
      { type: 'town', at: [-0.15, -0.55], label: 'Anzio / Nettuno' },
      { type: 'town', at: [-0.05, 0.25], label: 'Aprilia (“the Factory”)' },
      { type: 'town', at: [0.4, 0.1], label: 'Cisterna' },
      { type: 'hill', at: [0.2, 0.85], r: 0.15, label: 'Alban Hills' },
      { type: 'town', at: [-0.6, 0.95], label: 'To Rome' },
      { type: 'front', points: [[-0.6, -0.3], [-0.4, 0.0], [0.0, 0.05], [0.4, -0.1], [0.55, -0.5]], label: 'Beachhead perimeter' },
    ],
    units: [
      u('us6', 'A', 'US VI Corps (Lucas, later Truscott)', 'inf', -0.1, -0.35),
      u('br1', 'A', 'British 1st Division', 'inf', -0.3, -0.25),
      u('nav', 'A', 'Allied fleet', 'ship', -0.2, -0.8),
      u('g14', 'B', 'German 14th Army (Mackensen)', 'armor', 0.05, 0.55),
      u('gart', 'B', 'German guns on the hills', 'art', 0.2, 0.75),
    ],
    phases: [
      { title: 'Unopposed landing', time: '22 January 1944', caption: 'Operation Shingle lands about 36,000 men behind the Gustav Line almost unopposed. General Lucas digs in to build up strength rather than drive inland.', move: { us6: [0.0, -0.15], br1: [-0.2, 0.0] }, arrows: [[-0.2, -0.8, -0.1, -0.35, 'A']] },
      { title: 'Kesselring reacts', time: 'Late January–February', caption: 'Germans rush in reserves. Allied attacks on Cisterna and Campoleone are thrown back. German counterattacks in February, around the Factory at Aprilia, come close to cutting the beachhead in two.', move: { g14: [0.0, 0.1] }, arrows: [[0.05, 0.55, 0.0, 0.1, 'B'], [0.2, 0.75, -0.05, 0.0, 'B']] },
      { title: 'Stalemate', time: 'March–May', caption: 'The beachhead, under constant shellfire, becomes a siege of trenches and dugouts like the Western Front. Truscott replaces Lucas.', move: { us6: [0.05, -0.2] } },
      { title: 'Breakout to Rome', time: '23 May–4 June 1944', caption: 'As the Gustav Line breaks at Cassino, VI Corps breaks out. Mark Clark turns towards Rome, entered on 4 June, instead of cutting off the retreating German army.', move: { us6: [-0.55, 0.9], br1: [-0.4, 0.6], g14: [0.4, 0.95] }, arrows: [[0.0, -0.15, 0.35, 0.3, 'A'], [0.35, 0.3, -0.55, 0.9, 'A']] },
    ],
  },
};
