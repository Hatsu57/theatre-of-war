// Tactical replays, part 2: 1071–1314. Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'manzikert-1071': {
    scaleKm: 12,
    features: [
      { type: 'fort', at: [-0.8, 0.1], label: 'Byzantine camp' },
      { type: 'town', at: [-0.95, 0.55], label: 'Manzikert' },
      { type: 'hill', at: [0.75, 0.4], r: 0.2 },
      { type: 'hill', at: [0.7, -0.45], r: 0.18 },
    ],
    units: [
      u('rom', 'A', 'Centre (Romanos IV)', 'cav', -0.5, 0.1),
      u('bry', 'A', 'Left (Bryennios)', 'cav', -0.5, -0.35),
      u('alyat', 'A', 'Right (Alyates)', 'cav', -0.5, 0.55),
      u('andr', 'A', 'Rearguard (Andronikos Doukas)', 'inf', -0.75, 0.1),
      u('alp', 'B', 'Alp Arslan', 'cav', 0.6, 0.05),
      u('selN', 'B', 'Horse archers (north)', 'cav', 0.3, 0.6),
      u('selS', 'B', 'Horse archers (south)', 'cav', 0.3, -0.55),
    ],
    phases: [
      { title: 'The advance', time: '26 August 1071', caption: 'Romanos IV advances in a long line with a strong rearguard behind it. The Seljuk horse archers fall back before him, avoiding close combat and shooting from a distance.', move: { rom: [0.1, 0.1], bry: [0.1, -0.35], alyat: [0.1, 0.55], andr: [-0.25, 0.1], alp: [0.85, 0.05], selN: [0.55, 0.75], selS: [0.55, -0.75] }, arrows: [[-0.5, 0.1, 0.1, 0.1, 'A'], [0.3, 0.6, 0.55, 0.75, 'B']] },
      { title: 'The turn for camp', time: 'Dusk', caption: 'With nothing gained and the camp unguarded, Romanos orders the standards turned back. Parts of the army take the signal for a retreat after defeat.', move: { rom: [0.0, 0.1], bry: [0.0, -0.3], alyat: [0.0, 0.5] }, arrows: [[0.1, 0.1, -0.2, 0.1, 'A']] },
      { title: 'The rearguard leaves', time: 'Evening', caption: 'Andronikos Doukas, a political rival of the emperor, spreads word that Romanos is lost and marches the reserve off the field instead of covering the withdrawal.', move: { andr: [-0.95, 0.4], selN: [0.2, 0.55], selS: [0.2, -0.5] }, arrows: [[-0.25, 0.1, -0.9, 0.4, 'A'], [0.55, 0.75, 0.2, 0.5, 'B'], [0.55, -0.75, 0.2, -0.5, 'B']] },
      { title: 'The emperor captured', time: 'Night', caption: 'The Seljuks close on the isolated centre and wings. The wings break; Romanos fights on until he is wounded and taken — the first Byzantine emperor captured by a Muslim ruler. Alp Arslan treats him with honour and releases him for ransom.', move: { alp: [0.15, 0.1], rom: [-0.05, 0.1], bry: [-0.5, -0.5], alyat: [-0.5, 0.75] }, arrows: [[0.6, 0.05, 0.12, 0.1, 'B'], [0.2, 0.55, 0.0, 0.2, 'B'], [0.2, -0.5, 0.0, 0.0, 'B']], broken: ['rom', 'bry', 'alyat'] },
    ],
  },

  'jerusalem-1099': {
    scaleKm: 1.6,
    features: [
      { type: 'wall', points: [[-0.55, 0.55], [0.5, 0.6], [0.55, -0.45], [-0.05, -0.6], [-0.55, -0.2], [-0.55, 0.55]], label: 'City walls' },
      { type: 'fort', at: [-0.5, -0.05], label: 'Tower of David' },
      { type: 'town', at: [0.25, -0.05], label: 'Temple Mount' },
      { type: 'hill', at: [-0.25, -0.85], r: 0.15, label: 'Mount Zion' },
      { type: 'river', points: [[0.75, 0.9], [0.75, 0.0], [0.6, -0.9]], label: 'Kidron valley' },
    ],
    units: [
      u('gar', 'B', 'Fatimid garrison (Iftikhar al-Dawla)', 'fort', 0.0, 0.1),
      u('god', 'A', 'Godfrey of Bouillon (siege tower)', 'inf', -0.15, 0.95),
      u('tan', 'A', 'Tancred', 'inf', -0.75, 0.75),
      u('ray', 'A', 'Raymond of Toulouse (siege tower)', 'inf', -0.25, -0.85),
    ],
    phases: [
      { title: 'Before the walls', time: '7 June 1099', caption: 'Some 12,000–15,000 crusaders, the remnant of a far larger army, arrive before Jerusalem. A first assault without siege engines fails.', move: {}, arrows: [] },
      { title: 'Timber from Genoese ships', time: 'June–July', caption: 'Genoese sailors dismantle their ships at Jaffa for timber. Two great siege towers are built. Godfrey’s is moved overnight to a weaker stretch of the north wall.', move: { god: [0.15, 0.9] }, arrows: [[-0.15, 0.95, 0.15, 0.9, 'A']] },
      { title: 'Over the north wall', time: '15 July 1099', caption: 'Godfrey’s tower is pushed against the north wall. His men cross on a drawbridge onto the ramparts, open the gates, and the city falls. Raymond’s attack in the south also breaks in.', move: { god: [0.15, 0.6], tan: [-0.1, 0.3], ray: [-0.2, -0.5] }, arrows: [[0.15, 0.85, 0.15, 0.4, 'A'], [-0.7, 0.7, -0.1, 0.3, 'A'], [-0.25, -0.8, -0.2, -0.45, 'A']] },
      { title: 'The massacre', time: '15–16 July', caption: 'The crusaders massacre much of the Muslim and Jewish population. The Fatimid governor surrenders the Tower of David to Raymond and is allowed to leave with his guard.', move: { god: [0.2, 0.0], tan: [0.15, -0.1], gar: [-0.55, -0.15] }, arrows: [[0.15, 0.4, 0.2, 0.0, 'A']], broken: ['gar'] },
    ],
  },

  'didgori-1121': {
    scaleKm: 8,
    features: [
      { type: 'hill', at: [-0.4, 0.5], r: 0.35, label: 'Didgori heights' },
      { type: 'hill', at: [0.5, 0.55], r: 0.25 },
      { type: 'road', points: [[0.0, -1], [0.0, -0.2], [-0.1, 0.3]], label: 'Valley road' },
    ],
    units: [
      u('van', 'A', 'Georgian vanguard (200 horse)', 'cav', -0.05, 0.25),
      u('david', 'A', 'David IV (main force)', 'cav', -0.45, 0.55),
      u('dem', 'A', 'Demetrius', 'cav', 0.5, 0.6),
      u('kip', 'A', 'Kipchak auxiliaries', 'cav', -0.75, 0.2),
      u('sel', 'B', 'Seljuk coalition (Ilghazi)', 'inf', 0.0, -0.4),
      u('sel2', 'B', 'Coalition cavalry', 'cav', 0.35, -0.55),
    ],
    phases: [
      { title: 'Into the hills', time: '12 August 1121', caption: 'A huge Seljuk coalition under Ilghazi advances into the Trialeti hills against Georgia. David IV waits on the heights with his army and Kipchak auxiliaries.', move: { sel: [0.0, -0.15] }, arrows: [[0.0, -0.4, 0.0, -0.15, 'B']] },
      { title: 'The false surrender', time: 'Dawn', caption: 'A Georgian vanguard of 200 horsemen rides toward the coalition as if to surrender or parley, then attacks, throwing the front into confusion.', move: { van: [0.0, -0.05] }, arrows: [[-0.05, 0.25, 0.0, -0.05, 'A']] },
      { title: 'The main attack', time: 'Morning', caption: 'David IV strikes down from the hills with the main force while Demetrius attacks from the other flank. A Kipchak contingent that seemed to be fleeing turns on the coalition.', move: { david: [-0.15, -0.05], dem: [0.25, -0.1], kip: [-0.35, -0.3] }, arrows: [[-0.45, 0.5, -0.15, 0.0, 'A'], [0.5, 0.55, 0.25, -0.05, 'A'], [-0.75, 0.2, -0.35, -0.25, 'A']] },
      { title: 'The coalition breaks', time: 'Afternoon', caption: 'The coalition army breaks and is pursued for days. A year later David IV takes Tbilisi and makes it his capital.', move: { sel: [0.1, -0.9], sel2: [0.5, -0.95] }, arrows: [[0.0, -0.15, 0.1, -0.85, 'B']], broken: ['sel', 'sel2'] },
    ],
  },

  'hattin-1187': {
    scaleKm: 8,
    features: [
      { type: 'water', poly: [[0.75, 1], [1, 1], [1, -0.6], [0.8, -0.5], [0.7, 0.2]], label: 'Sea of Galilee' },
      { type: 'hill', at: [0.2, 0.25], r: 0.14, label: 'Horns of Hattin' },
      { type: 'town', at: [0.85, -0.65], label: 'Tiberias' },
      { type: 'town', at: [-0.95, -0.2], label: 'From Sephoria' },
      { type: 'marsh', at: [0.0, -0.3], r: 0.15, label: 'Burning scrub' },
    ],
    units: [
      u('guy', 'B', 'King Guy & the True Cross', 'inf', -0.4, -0.05),
      u('ray', 'B', 'Raymond of Tripoli (vanguard)', 'cav', -0.15, 0.0),
      u('temp', 'B', 'Templars & Hospitallers (rear)', 'cav', -0.65, -0.1),
      u('sal', 'A', 'Saladin (centre)', 'cav', 0.4, -0.1),
      u('taqi', 'A', 'Taqi al-Din (right)', 'cav', 0.35, 0.5),
      u('gok', 'A', 'Gökböri (left)', 'cav', 0.0, -0.6),
    ],
    phases: [
      { title: 'The waterless march', time: '3 July 1187', caption: 'Saladin besieges Tiberias to lure the crusader army away from the springs of Sephoria. Guy marches east across the dry plateau in the summer heat.', move: { guy: [-0.15, -0.05], ray: [0.05, 0.0], temp: [-0.4, -0.1] }, arrows: [[-0.9, -0.1, -0.15, -0.05, 'B']] },
      { title: 'A night of thirst and smoke', time: 'Night, 3–4 July', caption: 'Harassed by arrows all day, the army camps without water. Saladin’s troops surround it; the dry scrub is set on fire and the smoke blows into the camp.', move: { gok: [-0.35, -0.45], taqi: [0.15, 0.45] }, arrows: [[0.0, -0.6, -0.35, -0.45, 'A'], [0.35, 0.5, 0.15, 0.45, 'A']] },
      { title: 'Raymond breaks out', time: 'Morning, 4 July', caption: 'Raymond of Tripoli charges at Taqi al-Din’s men, who open their ranks to let him through and close again. He escapes; the rest of the army is pushed onto the Horns of Hattin.', move: { ray: [0.6, 0.95], guy: [0.15, 0.25], temp: [0.05, 0.15] }, arrows: [[0.05, 0.0, 0.6, 0.9, 'B'], [0.4, -0.1, 0.25, 0.15, 'A']] },
      { title: 'The red tent falls', time: 'Afternoon', caption: 'Repeated charges fail. Saladin’s men capture King Guy’s red tent on the Horns. The king, Raynald of Châtillon and the True Cross are taken; Saladin kills Raynald and has the captured Templars and Hospitallers executed. Jerusalem falls in October.', move: { sal: [0.25, 0.15], gok: [0.05, 0.05], taqi: [0.25, 0.4] }, arrows: [[0.4, -0.1, 0.25, 0.15, 'A'], [-0.35, -0.45, 0.1, 0.15, 'A']], broken: ['guy', 'temp'] },
    ],
  },

  'las-navas-de-tolosa-1212': {
    scaleKm: 4,
    features: [
      { type: 'hill', at: [0.0, 0.7], r: 0.3, label: 'Mesa del Rey (Christian camp)' },
      { type: 'hill', at: [0.0, -0.65], r: 0.22, label: 'Caliph’s hill' },
      { type: 'wall', points: [[-0.15, -0.5], [0.15, -0.5], [0.18, -0.75], [-0.18, -0.75], [-0.15, -0.5]], label: 'Chained palisade' },
    ],
    units: [
      u('haro', 'A', 'Vanguard (Diego López de Haro)', 'cav', 0.0, 0.35),
      u('orders', 'A', 'Military Orders (second line)', 'cav', 0.0, 0.55),
      u('nav', 'A', 'Sancho VII of Navarre (right)', 'cav', 0.5, 0.6),
      u('cas', 'A', 'Alfonso VIII of Castile (rear)', 'cav', 0.0, 0.85),
      u('ara', 'A', 'Peter II of Aragon (left)', 'cav', -0.5, 0.6),
      u('light', 'B', 'Almohad light troops', 'cav', 0.0, 0.05),
      u('vol', 'B', 'Volunteer infantry', 'inf', 0.0, -0.25),
      u('guard', 'B', 'Caliph’s chained guard (al-Nasir)', 'fort', 0.0, -0.62),
    ],
    phases: [
      { title: 'Over the mountains', time: '13–16 July 1212', caption: 'The Almohads hold the main pass of the Sierra Morena. A shepherd reportedly shows the Christian armies another route, and they camp on the plateau facing the caliph’s army.', move: {}, arrows: [] },
      { title: 'The first waves', time: 'Dawn, 16 July', caption: 'Haro’s vanguard charges and cuts through the Almohad light troops, then becomes stuck in the volunteer infantry.', move: { haro: [0.0, -0.1], light: [-0.45, -0.1] }, arrows: [[0.0, 0.35, 0.0, -0.05, 'A']], broken: ['light'] },
      { title: 'The line wavers', time: 'Morning', caption: 'Almohad counterattacks press the exhausted Christian front; the Military Orders join the fight.', move: { orders: [0.0, -0.05], vol: [0.0, -0.18], light: [-0.3, 0.15] }, arrows: [[-0.45, -0.1, -0.15, 0.2, 'B']] },
      { title: 'The three kings', time: 'Midday', caption: 'The kings of Castile, Aragon and Navarre charge together with the reserve. They break the volunteers and smash into the caliph’s guard, chained together behind its palisade. Al-Nasir flees to Jaén; Almohad power in Iberia never recovers.', move: { cas: [0.0, -0.45], ara: [-0.25, -0.4], nav: [0.25, -0.4], guard: [0.1, -0.95], vol: [0.0, -0.85] }, arrows: [[0.0, 0.85, 0.0, -0.45, 'A'], [-0.5, 0.55, -0.22, -0.4, 'A'], [0.5, 0.55, 0.22, -0.4, 'A']], broken: ['light', 'vol', 'guard'] },
    ],
  },

  'bouvines-1214': {
    scaleKm: 3,
    features: [
      { type: 'river', points: [[-1, 0.6], [-0.85, 0.0], [-0.9, -0.6], [-1, -1]], label: 'Marque' },
      { type: 'wall', points: [[-0.95, 0.05], [-0.8, 0.05]], label: 'Bridge of Bouvines' },
      { type: 'road', points: [[-0.85, 0.05], [0.95, 0.15]], label: 'Road to Tournai' },
    ],
    units: [
      u('fL', 'A', 'French left (Dreux, Ponthieu)', 'cav', -0.4, 0.6),
      u('phil', 'A', 'Philip II & the centre', 'cav', -0.45, 0.05),
      u('fR', 'A', 'French right (Burgundy, Guérin)', 'cav', -0.4, -0.55),
      u('ren', 'B', 'Renaud & Longespée (right)', 'inf', 0.35, 0.6),
      u('otto', 'B', 'Otto IV & German foot (centre)', 'inf', 0.35, 0.05),
      u('fer', 'B', 'Ferrand’s Flemings (left)', 'cav', 0.35, -0.55),
    ],
    phases: [
      { title: 'Caught at the bridge', time: '27 July 1214', caption: 'The coalition catches the French army crossing the Marque at Bouvines. Philip recalls his troops and turns to fight on the plain.', move: {}, arrows: [[-0.8, 0.05, -0.45, 0.05, 'A']] },
      { title: 'The right wins', time: 'Early afternoon', caption: 'On the French right, the knights of Champagne and Burgundy defeat the Flemings after a long mêlée; Count Ferrand is captured.', move: { fR: [0.1, -0.5], fer: [0.6, -0.75] }, arrows: [[-0.4, -0.55, 0.1, -0.5, 'A']], broken: ['fer'] },
      { title: 'The king unhorsed', time: 'Afternoon', caption: 'In the centre, German infantry break through to Philip and drag him from his horse with hooked spears. His armour and his knights save him. The French knights then drive Otto from the field.', move: { otto: [-0.25, 0.05], phil: [-0.3, 0.05] }, arrows: [[0.35, 0.05, -0.25, 0.05, 'B']] },
      { title: 'The last ring', time: 'Evening', caption: 'Otto flees. On the north wing Renaud’s ring of pikemen holds out to the end before he is captured. The victory makes Philip master of northern France and seals the fate of King John’s continental empire.', move: { phil: [0.25, 0.05], otto: [0.85, 0.2], fL: [0.2, 0.55], fR: [0.25, -0.2] }, arrows: [[-0.3, 0.05, 0.25, 0.05, 'A'], [-0.4, 0.6, 0.2, 0.55, 'A']], broken: ['fer', 'otto', 'ren'] },
    ],
  },

  'legnica-1241': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [-0.85, 0.85], label: 'Legnica' },
      { type: 'marsh', at: [0.6, 0.2], r: 0.2 },
    ],
    units: [
      u('miners', 'A', 'Volunteers & mining levies', 'inf', -0.3, 0.1),
      u('sulis', 'A', 'Sulisław’s Greater Poles', 'cav', 0.05, 0.1),
      u('opol', 'A', 'Mieszko of Opole', 'cav', 0.35, 0.1),
      u('henry', 'A', 'Henry the Pious (reserve)', 'cav', 0.0, 0.5),
      u('mvan', 'B', 'Mongol vanguard', 'cav', 0.05, -0.25),
      u('mL', 'B', 'Mongol horse archers', 'cav', -0.5, -0.55),
      u('mR', 'B', 'Mongol horse archers', 'cav', 0.55, -0.55),
    ],
    phases: [
      { title: 'Before help could come', time: '9 April 1241', caption: 'A Mongol diversionary force, after ravaging southern Poland, meets Henry the Pious of Silesia before King Wenceslaus of Bohemia’s army can join him.', move: {}, arrows: [] },
      { title: 'The feigned flight', time: 'Morning', caption: 'Polish knights charge the Mongol vanguard, which turns and flees. The knights pursue, pulling away from their infantry.', move: { sulis: [0.05, -0.45], opol: [0.3, -0.45], mvan: [0.05, -0.8] }, arrows: [[0.05, 0.05, 0.05, -0.4, 'A'], [0.05, -0.3, 0.05, -0.75, 'B']] },
      { title: 'Smoke and arrows', time: 'Midday', caption: 'The Mongols screen their movements with smoke. Horse archers ride in on both flanks and shoot down the separated Polish cavalry.', move: { mL: [-0.25, -0.35], mR: [0.55, -0.3] }, arrows: [[-0.5, -0.5, -0.2, -0.4, 'B'], [0.55, -0.5, 0.4, -0.4, 'B']], broken: ['sulis', 'opol'] },
      { title: 'Henry falls', time: 'Afternoon', caption: 'Henry leads his reserve forward and is killed; his head is carried on a spear to Legnica. The Silesian army is destroyed, but the Mongols turn south to rejoin the main army in Hungary.', move: { henry: [0.05, -0.2], mvan: [0.05, -0.35], miners: [-0.6, 0.55] }, arrows: [[0.0, 0.45, 0.05, -0.15, 'A'], [-0.25, -0.35, 0.0, -0.2, 'B']], broken: ['sulis', 'opol', 'henry', 'miners'] },
    ],
  },

  'ain-jalut-1260': {
    scaleKm: 8,
    features: [
      { type: 'hill', at: [-0.55, -0.45], r: 0.35, label: 'Mount Gilboa foothills' },
      { type: 'woods', at: [0.0, -0.75], r: 0.2, label: 'Hidden Mamluk army' },
      { type: 'river', points: [[-0.2, -0.3], [0.4, -0.2], [1, -0.25]], label: 'Spring of Goliath' },
      { type: 'town', at: [0.85, 0.75], label: 'From Baysan' },
    ],
    units: [
      u('kit', 'B', 'Mongol army (Kitbuqa)', 'cav', 0.55, 0.55),
      u('bayb', 'A', 'Vanguard (Baybars)', 'cav', 0.25, 0.1),
      u('mL', 'A', 'Mamluk left', 'cav', -0.4, -0.65),
      u('qutuz', 'A', 'Qutuz (centre)', 'cav', 0.0, -0.75),
      u('mR', 'A', 'Mamluk right', 'cav', 0.45, -0.7),
    ],
    phases: [
      { title: 'The bait', time: '3 September 1260', caption: 'With Hülegü and most of the Mongol army gone east, Kitbuqa faces the Mamluks with a smaller force. Baybars leads the vanguard forward to engage and draw the Mongols on.', move: {}, arrows: [[0.25, 0.1, 0.5, 0.45, 'A']] },
      { title: 'Falling back to the hills', time: 'Morning', caption: 'Baybars skirmishes and falls back toward the hills, where the main Mamluk army is waiting under cover. The Mongols follow.', move: { bayb: [0.0, -0.35], kit: [0.15, -0.1] }, arrows: [[0.25, 0.1, 0.0, -0.3, 'A'], [0.55, 0.5, 0.15, -0.05, 'B']] },
      { title: '“O Islam!”', time: 'Midday', caption: 'The Mamluks emerge. A Mongol charge breaks the Mamluk left; Qutuz throws his helmet to the ground, cries “O Islam!” and leads the counterattack in person.', move: { mL: [-0.55, -0.85], qutuz: [-0.05, -0.3], kit: [-0.1, -0.25] }, arrows: [[0.1, -0.1, -0.4, -0.6, 'B'], [0.0, -0.75, -0.05, -0.35, 'A']], broken: ['mL'] },
      { title: 'Kitbuqa killed', time: 'Afternoon', caption: 'The Mamluk right and centre close in. Kitbuqa is killed and the Mongols are pursued toward Baysan. It is one of the first decisive defeats of a Mongol army in open battle, and it secures Syria for the Mamluks.', move: { mR: [0.25, -0.15], kit: [0.7, 0.8], bayb: [0.4, 0.45], qutuz: [0.15, -0.1] }, arrows: [[0.45, -0.7, 0.25, -0.2, 'A'], [0.0, -0.3, 0.6, 0.7, 'A']], broken: ['kit'] },
    ],
  },

  'stirling-bridge-1297': {
    scaleKm: 2,
    features: [
      { type: 'river', points: [[-1, 0.0], [-0.6, -0.15], [-0.3, 0.25], [0.1, 0.35], [0.35, 0.0], [0.15, -0.3], [0.45, -0.45], [0.8, -0.2], [1, -0.3]], label: 'River Forth' },
      { type: 'wall', points: [[-0.48, -0.05], [-0.4, 0.12]], label: 'Stirling Bridge' },
      { type: 'road', points: [[-0.44, 0.04], [-0.3, 0.55], [-0.05, 0.9]], label: 'Causeway' },
      { type: 'hill', at: [0.05, 0.8], r: 0.15, label: 'Abbey Craig' },
      { type: 'fort', at: [-0.75, -0.5], label: 'Stirling Castle' },
    ],
    units: [
      u('wal', 'A', 'Wallace & Moray (spearmen)', 'inf', 0.0, 0.75),
      u('scav', 'A', 'Scottish horse', 'cav', 0.3, 0.7),
      u('evan', 'B', 'English vanguard (Cressingham)', 'cav', -0.55, -0.3),
      u('ewar', 'B', 'Main army (Surrey)', 'inf', -0.6, -0.65),
      u('earch', 'B', 'Welsh archers', 'arch', -0.25, -0.45),
    ],
    phases: [
      { title: 'Two abreast', time: '11 September 1297', caption: 'The English army begins crossing the narrow bridge, only two horsemen wide, onto the boggy ground inside the loop of the Forth. The Scots watch from the Abbey Craig.', move: { evan: [-0.35, 0.3] }, arrows: [[-0.5, -0.2, -0.38, 0.25, 'B']] },
      { title: 'The trap springs', time: 'Late morning', caption: 'When about half the vanguard is across, Wallace and Moray charge down the causeway and seize the north end of the bridge, cutting the English army in two.', move: { wal: [-0.32, 0.2], scav: [-0.15, 0.3] }, arrows: [[0.0, 0.7, -0.32, 0.22, 'A'], [0.3, 0.65, -0.12, 0.3, 'A']] },
      { title: 'Slaughter in the loop', time: 'Midday', caption: 'The trapped English are cut down or drowned in the river. Cressingham, the hated treasurer, is killed. Surrey watches helplessly from the south bank, then orders the bridge broken and retreats.', move: { evan: [-0.2, 0.15], ewar: [-0.8, -0.9] }, arrows: [[-0.6, -0.65, -0.85, -0.95, 'B']], broken: ['evan'] },
    ],
  },

  'bannockburn-1314': {
    scaleKm: 3,
    features: [
      { type: 'woods', at: [-0.65, 0.2], r: 0.3, label: 'New Park' },
      { type: 'river', points: [[-1, -0.55], [-0.4, -0.5], [0.1, -0.65], [0.5, -0.4], [0.9, 0.0], [1, 0.3]], label: 'Bannock Burn' },
      { type: 'river', points: [[0.0, 0.95], [0.3, 0.6], [0.7, 0.45], [1, 0.55]], label: 'Pelstream' },
      { type: 'marsh', at: [0.45, 0.1], r: 0.3, label: 'The Carse' },
      { type: 'fort', at: [-0.3, 0.92], label: 'Stirling Castle' },
      { type: 'road', points: [[-0.35, -1], [-0.4, -0.2], [-0.35, 0.85]], label: 'Roman road' },
    ],
    units: [
      u('ebruce', 'A', 'Edward Bruce', 'inf', -0.3, 0.05),
      u('moray', 'A', 'Thomas Randolph, Earl of Moray', 'inf', -0.25, 0.35),
      u('doug', 'A', 'James Douglas', 'inf', -0.4, -0.2),
      u('robert', 'A', 'Robert the Bruce', 'inf', -0.55, 0.0),
      u('ecav', 'B', 'English cavalry (Gloucester, Hereford)', 'cav', 0.3, 0.05),
      u('earch', 'B', 'English archers', 'arch', 0.55, -0.15),
      u('einf', 'B', 'English infantry (Edward II)', 'inf', 0.55, 0.25),
    ],
    phases: [
      { title: 'De Bohun', time: '23 June 1314', caption: 'As the English vanguard approaches along the road, Sir Henry de Bohun charges at Robert the Bruce. The king sidesteps and splits his helmet with an axe. The English vanguard is thrown back.', move: { ecav: [-0.3, -0.5] }, arrows: [[-0.35, -0.9, -0.35, -0.45, 'B']] },
      { title: 'Camp on the carse', time: 'Night', caption: 'Edward II moves his army across the Bannock Burn onto the cramped, boggy carse to camp. Its men get little rest.', move: { ecav: [0.3, 0.05] }, arrows: [[-0.3, -0.5, 0.25, 0.0, 'B']] },
      { title: 'The schiltroms advance', time: 'Morning, 24 June', caption: 'The Scots advance out of the woods in dense schiltroms of spearmen. Gloucester charges and is killed on the spears. A small English archer force does damage on the flank until Scottish horse disperse it.', move: { ebruce: [0.1, 0.05], moray: [0.1, 0.35], doug: [0.05, -0.2], earch: [0.3, -0.4] }, arrows: [[-0.3, 0.05, 0.08, 0.05, 'A'], [-0.25, 0.35, 0.08, 0.35, 'A'], [-0.4, -0.2, 0.05, -0.2, 'A']], broken: ['earch'] },
      { title: 'Crushed against the burn', time: 'Midday', caption: 'Bruce commits his own division. The English, pinned between the spears, the burn and the bog, cannot use their numbers. They break; many drown in the Bannock Burn. Edward II escapes.', move: { robert: [0.15, 0.0], ecav: [0.55, -0.35], einf: [0.85, 0.35] }, arrows: [[-0.55, 0.0, 0.15, 0.0, 'A'], [0.3, 0.05, 0.55, -0.35, 'B']], broken: ['earch', 'ecav', 'einf'] },
    ],
  },
};
