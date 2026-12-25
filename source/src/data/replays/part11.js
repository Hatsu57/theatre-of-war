// Tactical replays, part 11: more major battles added in v5 (268–1944). Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'naissus-268': {
    scaleKm: 15,
    features: [
      { type: 'town', at: [0.1, 0.0], label: 'Naissus (Niš)' },
      { type: 'river', points: [[-1, 0.05], [-0.3, 0.0], [0.4, 0.05], [1, -0.05]], label: 'Nišava' },
      { type: 'hill', at: [0.5, 0.55], r: 0.2, label: 'Hills' },
    ],
    units: [
      u('rinf', 'A', 'Roman infantry (Gallienus or Claudius II)', 'inf', -0.3, -0.35),
      u('rcav', 'A', 'Dalmatian cavalry (Aurelian)', 'cav', -0.6, -0.5),
      u('goth', 'B', 'Gothic and Herulian host', 'inf', 0.3, 0.3),
      u('wag', 'B', 'Wagon laager', 'fort', 0.55, 0.55),
    ],
    phases: [
      { title: 'The invasion of 268', time: '268 (or 269)', caption: 'A great Gothic and Herulian invasion has ravaged the Balkans and Greece. A Roman army catches the main host near Naissus. Sources disagree on whether Gallienus or Claudius II commanded and on the year.', move: { rinf: [-0.15, -0.15] }, arrows: [[-0.3, -0.35, -0.15, -0.15, 'A']] },
      { title: 'Battle', time: '268', caption: 'The ancient accounts are short. The Romans, with the new mobile cavalry led by the future emperor Aurelian, defeat the Goths in a hard fight; the figure of 50,000 Gothic dead in the sources is probably exaggerated.', move: { rinf: [0.15, 0.15], rcav: [0.3, -0.15], goth: [0.4, 0.4] }, arrows: [[-0.15, -0.15, 0.2, 0.2, 'A'], [-0.6, -0.5, 0.35, -0.1, 'A']] },
      { title: 'Hunted down', time: '268–270', caption: 'The survivors flee behind their wagons into the mountains, where hunger, plague and Roman cavalry destroy them. Claudius takes the title Gothicus. The Goths do not invade on this scale for a century.', move: { goth: [0.6, 0.6], rcav: [0.6, 0.3] }, arrows: [[0.3, -0.15, 0.6, 0.3, 'A']], broken: ['goth', 'wag'] },
    ],
  },

  'satala-298': {
    scaleKm: 20,
    features: [
      { type: 'ridge', points: [[-1, 0.6], [-0.3, 0.75], [0.4, 0.6], [1, 0.7]], label: 'Armenian highlands' },
      { type: 'town', at: [0.3, -0.1], label: 'Persian camp' },
      { type: 'town', at: [-0.85, -0.6], label: 'Satala' },
    ],
    units: [
      u('gal', 'A', 'Galerius’s army', 'inf', -0.7, -0.45),
      u('gcav', 'A', 'Roman cavalry', 'cav', -0.6, 0.3),
      u('nar', 'B', 'Narseh’s army', 'cav', 0.3, -0.05),
      u('camp', 'B', 'Royal camp and harem', 'fort', 0.45, -0.25),
    ],
    phases: [
      { title: 'Revenge for Carrhae', time: '298', caption: 'Beaten by Narseh the year before, Galerius returns with a new army raised in the Balkans and advances through the mountains of Armenia, which suit infantry better than the Persian horse.', move: { gal: [-0.4, -0.2], gcav: [-0.35, 0.35] }, arrows: [[-0.7, -0.45, -0.4, -0.2, 'A']] },
      { title: 'A scout in disguise', time: '298', caption: 'Tradition says Galerius scouted the Persian camp himself with two companions. He then falls on it by surprise.', move: { gcav: [0.2, 0.15], gal: [0.1, -0.1] }, arrows: [[-0.35, 0.35, 0.2, 0.1, 'A'], [-0.4, -0.2, 0.1, -0.1, 'A']] },
      { title: 'The camp taken', time: '298', caption: 'Narseh is wounded and flees. His wives, children and treasury are captured. In the Peace of Nisibis Persia cedes lands beyond the Tigris; the peace lasts some forty years.', move: { gal: [0.4, -0.2] }, broken: ['nar', 'camp'] },
    ],
  },

  'mursa-351': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[-1, 0.55], [-0.3, 0.5], [0.4, 0.6], [1, 0.5]], label: 'Drava' },
      { type: 'town', at: [0.0, 0.3], label: 'Mursa (Osijek)' },
    ],
    units: [
      u('cinf', 'A', 'Constantius II’s legions', 'inf', 0.2, -0.45),
      u('ccat', 'A', 'Constantius’s cataphracts and horse archers', 'cav', 0.65, -0.5),
      u('minf', 'B', 'Magnentius’s legions', 'inf', -0.2, 0.0),
      u('mcav', 'B', 'Magnentius’s cavalry', 'cav', -0.6, 0.05),
    ],
    phases: [
      { title: 'Civil war', time: '28 September 351', caption: 'The usurper Magnentius, master of the West, attacks the army of Constantius II outside Mursa on the Drava.', move: { minf: [0.0, -0.15] }, arrows: [[-0.2, 0.0, 0.05, -0.2, 'B']] },
      { title: 'The cavalry wing', time: 'Battle', caption: 'Constantius’s heavily armoured cavalry and mounted archers overlap and break Magnentius’s left. The legions fight on stubbornly into the evening.', move: { ccat: [0.2, -0.05], cinf: [0.1, -0.25] }, arrows: [[0.65, -0.5, 0.2, -0.05, 'A']] },
      { title: 'A victory that weakened Rome', time: 'Night', caption: 'Magnentius flees west. Ancient writers say tens of thousands died, some of the empire’s best troops, losses felt for years on the frontiers.', move: { minf: [-0.6, 0.2], mcav: [-0.9, 0.15] }, arrows: [[0.1, -0.25, -0.5, 0.15, 'A']], broken: ['minf', 'mcav'] },
    ],
  },

  'samarra-363': {
    scaleKm: 12,
    features: [
      { type: 'river', points: [[0.6, 1], [0.55, 0.3], [0.65, -0.3], [0.6, -1]], label: 'Tigris' },
      { type: 'town', at: [0.3, -0.7], label: 'Towards Samarra' },
      { type: 'road', points: [[-0.2, 0.9], [0.0, 0.2], [0.2, -0.6]], label: 'Line of retreat' },
    ],
    units: [
      u('jul', 'A', 'Julian and the Roman column', 'inf', -0.05, 0.4),
      u('rrear', 'A', 'Roman rearguard', 'inf', -0.15, 0.75),
      u('pcav', 'B', 'Sasanian cavalry (Shapur II)', 'cav', -0.6, 0.3),
      u('pele', 'B', 'War elephants', 'cav', -0.5, -0.1),
    ],
    phases: [
      { title: 'The retreat from Ctesiphon', time: 'June 363', caption: 'Unable to take Ctesiphon, Julian burns his fleet and marches north up the Tigris. Sasanian horsemen and elephants harass the column day after day.', move: { jul: [0.0, 0.2], rrear: [-0.1, 0.55] }, arrows: [[-0.6, 0.3, -0.15, 0.35, 'B']] },
      { title: 'Attack on the column', time: '26 June 363', caption: 'The Persians strike the flank and rear. Julian rushes to the fighting without his breastplate.', move: { pcav: [-0.2, 0.25], pele: [-0.2, -0.05] }, arrows: [[-0.6, 0.3, -0.2, 0.25, 'B'], [-0.5, -0.1, -0.2, -0.05, 'B']] },
      { title: 'The emperor falls', time: '26 June 363', caption: 'A spear strikes Julian in the side and he dies that night. The attack is beaten off, but the army, short of food, chooses Jovian, who buys a safe retreat by giving up Nisibis and five provinces beyond the Tigris.', move: { jul: [0.15, -0.55], rrear: [0.05, -0.3] }, arrows: [[0.0, 0.2, 0.15, -0.55, 'A']], broken: ['jul'] },
    ],
  },

  'ad-decimum-533': {
    scaleKm: 25,
    features: [
      { type: 'water', poly: [[0.4, 1], [1, 1], [1, -0.2], [0.65, 0.2]], label: 'Gulf of Tunis' },
      { type: 'town', at: [0.55, 0.75], label: 'Carthage' },
      { type: 'town', at: [0.15, 0.2], label: 'Ad Decimum (10th milestone)' },
      { type: 'road', points: [[-0.3, -0.9], [0.15, 0.2], [0.55, 0.75]], label: 'Coast road' },
    ],
    units: [
      u('bel', 'A', 'Belisarius and the main army', 'inf', -0.3, -0.75),
      u('hun', 'A', 'Hun allied horse', 'cav', -0.55, -0.35),
      u('van', 'A', 'Vanguard (John)', 'cav', 0.0, -0.3),
      u('amm', 'B', 'Ammatas (from Carthage)', 'cav', 0.45, 0.6),
      u('gib', 'B', 'Gibamund (flank)', 'cav', -0.5, 0.2),
      u('gel', 'B', 'Gelimer’s main force', 'cav', -0.6, -0.6),
    ],
    phases: [
      { title: 'A three-pronged trap', time: '13 September 533', caption: 'Belisarius marches on Carthage along the coast. King Gelimer plans to catch him between three forces: his brother Ammatas from Carthage, his nephew Gibamund from the flank, and himself from the rear.', move: { amm: [0.25, 0.35], gib: [-0.2, 0.15], gel: [-0.4, -0.55] }, arrows: [[0.45, 0.6, 0.25, 0.35, 'B'], [-0.5, 0.2, -0.2, 0.15, 'B']] },
      { melee: [['van', 'amm'], ['hun', 'gib']], title: 'The traps miss their timing', time: 'Midday', caption: 'Ammatas arrives too early with a few men and is killed by the Roman vanguard. The Huns destroy Gibamund’s detachment.', move: { van: [0.25, 0.4], hun: [-0.2, 0.15] }, arrows: [[0.0, -0.3, 0.25, 0.35, 'A'], [-0.55, -0.35, -0.2, 0.15, 'A']], broken: ['amm', 'gib'] },
      { melee: [['gel', 'van']], title: 'Gelimer’s chance', time: 'Afternoon', caption: 'Gelimer’s main force scatters the Roman cavalry at Ad Decimum, but finding his brother’s body he stops to mourn and bury him.', move: { gel: [0.1, 0.15] }, arrows: [[-0.4, -0.55, 0.1, 0.1, 'B']] },
      { melee: [['bel', 'gel']], title: 'Carthage entered', time: '13–15 September', caption: 'Belisarius rallies his men and drives the Vandals off. He enters Carthage two days later. After Tricamarum in December the Vandal kingdom is finished.', move: { bel: [0.15, 0.1], gel: [-0.7, 0.4], van: [0.55, 0.7] }, arrows: [[-0.3, -0.75, 0.15, 0.1, 'A'], [0.25, 0.4, 0.55, 0.7, 'A']], broken: ['gel'] },
    ],
  },

  'guadalete-711': {
    scaleKm: 15,
    features: [
      { type: 'river', points: [[-0.2, 1], [-0.1, 0.4], [0.0, -0.2], [-0.15, -1]], label: 'Guadalete (or Barbate)' },
      { type: 'town', at: [-0.9, -0.85], label: 'From Gibraltar' },
    ],
    units: [
      u('tar', 'A', 'Tariq ibn Ziyad’s army', 'inf', -0.55, -0.35),
      u('tcav', 'A', 'Berber horsemen', 'cav', -0.6, 0.15),
      u('rod', 'B', 'King Roderic', 'inf', 0.4, 0.05),
      u('wL', 'B', 'Wing (sons of Witiza?)', 'cav', 0.35, 0.55),
      u('wR', 'B', 'Wing (Oppas?)', 'cav', 0.35, -0.5),
    ],
    phases: [
      { title: 'The landing', time: 'Spring–summer 711', caption: 'Tariq ibn Ziyad crosses from Africa with an army mostly of Berbers, perhaps 7,000 at first and later more. King Roderic hurries south from a campaign in the north.', move: { tar: [-0.2, -0.2], tcav: [-0.25, 0.15] }, arrows: [[-0.9, -0.85, -0.2, -0.2, 'A']] },
      { melee: [['tar', 'rod']], title: 'Treachery on the wings', time: 'July 711', caption: 'The battle is poorly recorded. Later chronicles say the wings of Roderic’s army, led by rivals of the king, abandoned him during the fighting.', move: { wL: [0.7, 0.9], wR: [0.7, -0.85] }, arrows: [[0.35, 0.55, 0.7, 0.9, 'B'], [0.35, -0.5, 0.7, -0.85, 'B']] },
      { melee: [['tcav', 'rod']], title: 'The fall of Visigothic Spain', time: '711–718', caption: 'Roderic disappears in the rout. Tariq marches on Toledo, and within a few years most of Iberia is under Umayyad rule.', move: { tar: [0.35, 0.05], tcav: [0.5, 0.35] }, arrows: [[-0.2, -0.2, 0.35, 0.05, 'A']], broken: ['rod'] },
    ],
  },

  'achelous-917': {
    scaleKm: 12,
    features: [
      { type: 'water', poly: [[0.6, 1], [1, 1], [1, -1], [0.75, -1], [0.7, 0.0]], label: 'Black Sea' },
      { type: 'river', points: [[-0.5, 1], [-0.3, 0.3], [-0.1, -0.2], [0.2, -0.6], [0.7, -0.75]], label: 'Achelous' },
      { type: 'town', at: [0.55, -0.85], label: 'Anchialos' },
    ],
    units: [
      u('sim', 'A', 'Bulgarian army (Simeon I)', 'cav', -0.3, 0.6),
      u('simr', 'A', 'Simeon’s reserve on the hills', 'cav', -0.6, 0.75),
      u('leo', 'B', 'Byzantine army (Leo Phokas)', 'inf', 0.1, -0.35),
      u('bcav', 'B', 'Byzantine cavalry', 'cav', 0.4, -0.2),
      u('flt', 'B', 'Byzantine fleet', 'ship', 0.85, -0.3),
    ],
    phases: [
      { title: 'A great Byzantine army', time: 'August 917', caption: 'Byzantium sends a large army under Leo Phokas up the Black Sea coast, supported by a fleet that was meant to bring Pecheneg allies across the Danube.', move: { leo: [0.0, 0.0], bcav: [0.25, 0.1] }, arrows: [[0.1, -0.35, 0.0, 0.0, 'B']] },
      { title: 'Early success', time: '20 August 917', caption: 'The Byzantines push back the Bulgarians by the Achelous river. A rumour that Leo Phokas has been killed spreads disorder in their ranks.', move: { sim: [-0.35, 0.4], bcav: [0.0, 0.25] }, arrows: [[0.0, 0.0, -0.25, 0.3, 'B']] },
      { title: 'Simeon’s charge', time: 'Battle', caption: 'Simeon leads his reserve down from the hills into the disordered Byzantines, who are routed with very heavy losses.', move: { simr: [-0.05, 0.1], sim: [0.0, 0.05] }, arrows: [[-0.6, 0.75, -0.05, 0.1, 'A']], broken: ['leo', 'bcav'] },
      { title: 'Bones on the field', time: 'Aftermath', caption: 'Leo Phokas escapes to the fleet. Decades later, the historian Leo the Deacon writes that heaps of bones could still be seen at the Achelous. Simeon dominates the Balkans until his death in 927.', move: { leo: [0.75, -0.7], flt: [0.9, -0.6] } },
    ],
  },

  'ascalon-1099': {
    scaleKm: 10,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.55, 1], [-0.6, -1], [-1, -1]], label: 'Mediterranean' },
      { type: 'town', at: [-0.45, -0.75], label: 'Ascalon' },
      { type: 'woods', at: [0.0, -0.4], r: 0.25, label: 'Orchards and fig groves' },
    ],
    units: [
      u('god', 'A', 'Godfrey of Bouillon', 'cav', 0.4, 0.5),
      u('ray', 'A', 'Raymond of Toulouse', 'cav', -0.35, 0.5),
      u('rob', 'A', 'Robert of Normandy & Robert of Flanders', 'cav', 0.05, 0.55),
      u('fat', 'B', 'Fatimid army (al-Afdal)', 'inf', 0.0, -0.4),
      u('fcamp', 'B', 'Fatimid camp', 'fort', 0.1, -0.7),
    ],
    phases: [
      { title: 'A dawn march', time: '12 August 1099', caption: 'A month after taking Jerusalem, the crusaders march out to meet the Fatimid vizier al-Afdal’s relief army camped before Ascalon. They capture herds of cattle on the way, which raise dust like a vast host.', move: { god: [0.35, 0.1], ray: [-0.35, 0.1], rob: [0.05, 0.1] }, arrows: [[0.05, 0.55, 0.05, 0.1, 'A']] },
      { title: 'Surprise', time: 'Morning', caption: 'The Fatimid army is caught unready. Robert of Normandy charges straight for al-Afdal’s standard in the centre.', move: { rob: [0.05, -0.3] }, arrows: [[0.05, 0.1, 0.05, -0.35, 'A']] },
      { title: 'Rout', time: 'Battle', caption: 'The Fatimid army breaks. Some flee into the orchards, some are driven into the sea on Raymond’s wing, some crowd into Ascalon. The camp is plundered; al-Afdal escapes by sea.', move: { ray: [-0.5, -0.4], god: [0.3, -0.5], fat: [-0.4, -0.7] }, arrows: [[-0.35, 0.1, -0.5, -0.4, 'A'], [0.35, 0.1, 0.3, -0.5, 'A']], broken: ['fat', 'fcamp'] },
      { title: 'Jerusalem secured', time: 'After the battle', caption: 'The victory secures the new Kingdom of Jerusalem, though quarrels among the leaders leave Ascalon itself in Fatimid hands until 1153.' },
    ],
  },

  'muret-1213': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[-0.15, 1], [-0.2, 0.3], [-0.1, -0.3], [-0.2, -1]], label: 'Garonne' },
      { type: 'town', at: [-0.05, 0.0], label: 'Muret' },
      { type: 'marsh', at: [0.45, 0.25], r: 0.15, label: 'Pesquiès marsh' },
      { type: 'town', at: [0.75, -0.3], label: 'Allied camp' },
    ],
    units: [
      u('sim1', 'A', 'Montfort’s first squadron', 'cav', 0.05, 0.05),
      u('sim2', 'A', 'Montfort’s second squadron', 'cav', 0.1, -0.1),
      u('sim3', 'A', 'Simon de Montfort (flank)', 'cav', 0.05, -0.25),
      u('foix', 'B', 'Count of Foix (vanguard)', 'cav', 0.45, -0.05),
      u('ped', 'B', 'Peter II of Aragon', 'cav', 0.6, -0.15),
      u('tou', 'B', 'Toulouse militia', 'inf', 0.75, -0.4),
    ],
    phases: [
      { title: 'Shut in Muret', time: '12 September 1213', caption: 'Simon de Montfort, leader of the Albigensian Crusade, is besieged in Muret by King Peter II of Aragon and the counts of Toulouse and Foix with a much larger army.', move: { foix: [0.35, 0.0] } },
      { title: 'The sortie', time: 'Midday', caption: 'Montfort leads his roughly 900 horsemen out of the gate in three squadrons. The first two smash into the Count of Foix’s vanguard.', move: { sim1: [0.35, 0.0], sim2: [0.4, -0.05] }, arrows: [[0.05, 0.05, 0.35, 0.0, 'A'], [0.1, -0.1, 0.4, -0.05, 'A']], broken: ['foix'] },
      { title: 'The king is killed', time: 'Battle', caption: 'They drive on into the second line, where Peter II, fighting in a knight’s borrowed armour, is killed. Montfort’s own squadron, crossing the marsh, takes the allies in the flank.', move: { sim1: [0.6, -0.1], sim3: [0.6, 0.1] }, arrows: [[0.05, -0.25, 0.45, 0.25, 'A'], [0.45, 0.25, 0.6, -0.05, 'A']], broken: ['ped'] },
      { title: 'Massacre at the river', time: 'Afternoon', caption: 'Panic spreads; the Toulouse militia attacking the town is cut down or drowned in the Garonne. Aragon’s ambitions north of the Pyrenees end that day.', move: { sim2: [0.7, -0.4], tou: [-0.15, -0.6] }, arrows: [[0.4, -0.05, 0.7, -0.4, 'A']], broken: ['tou'] },
    ],
  },

  'kose-dag-1243': {
    scaleKm: 15,
    features: [
      { type: 'ridge', points: [[-0.6, 0.5], [-0.1, 0.4], [0.4, 0.5]], label: 'Köse Dağ' },
      { type: 'woods', at: [0.0, 0.0], r: 0.18 },
      { type: 'town', at: [0.9, 0.3], label: 'To Sivas' },
    ],
    units: [
      u('bai', 'A', 'Mongol army (Baiju)', 'cav', -0.75, -0.2),
      u('mfeint', 'A', 'Mongol feigned retreat', 'cav', -0.4, -0.1),
      u('rum', 'B', 'Seljuk army (Kaykhusraw II)', 'cav', 0.4, 0.15),
      u('merc', 'B', 'Frankish and Georgian mercenaries', 'cav', 0.15, 0.25),
    ],
    phases: [
      { title: 'The Mongols in Anatolia', time: 'June 1243', caption: 'Baiju’s Mongols invade the Seljuk Sultanate of Rum. Sultan Kaykhusraw II meets them at Köse Dağ with a large army including foreign mercenaries.', move: { bai: [-0.55, -0.15], mfeint: [-0.2, 0.0] } },
      { title: 'The vanguard charges', time: '26 June 1243', caption: 'The sultan’s vanguard charges and the Mongols give way, drawing it into the valley.', move: { merc: [-0.25, 0.05], mfeint: [-0.5, -0.1] }, arrows: [[0.15, 0.25, -0.25, 0.05, 'B']] },
      { title: 'The trap', time: 'Battle', caption: 'The Mongols turn and destroy the vanguard. The rest of the Seljuk army, alarmed, breaks without much fighting; the sultan flees.', move: { bai: [0.1, 0.05], mfeint: [-0.1, 0.05] }, arrows: [[-0.55, -0.15, 0.1, 0.05, 'A']], broken: ['merc', 'rum'] },
      { title: 'Vassals of the Mongols', time: '1243', caption: 'Sivas and Kayseri are taken. Rum becomes a Mongol vassal and slowly breaks up, opening the way for the Turkish beyliks, the Ottomans among them.', move: { bai: [0.85, 0.3] }, arrows: [[0.1, 0.05, 0.85, 0.3, 'A']] },
    ],
  },

  'benevento-1266': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[-1, 0.1], [-0.3, 0.05], [0.3, 0.15], [1, 0.05]], label: 'Calore' },
      { type: 'town', at: [0.6, 0.5], label: 'Benevento' },
      { type: 'road', points: [[0.0, 0.2], [0.0, -0.05]], label: 'Bridge' },
    ],
    units: [
      u('sar', 'B', 'Manfred’s Saracen archers', 'arch', 0.0, 0.3),
      u('ger', 'B', 'German knights', 'cav', 0.05, 0.5),
      u('it', 'B', 'Italian and Saracen horse', 'cav', 0.1, 0.7),
      u('man', 'B', 'Manfred and the barons', 'cav', 0.2, 0.85),
      u('pro', 'A', 'Provençal knights (Charles of Anjou)', 'cav', 0.0, -0.4),
      u('fra', 'A', 'French knights', 'cav', -0.3, -0.55),
      u('inf', 'A', 'Charles’s infantry', 'inf', 0.3, -0.25),
    ],
    phases: [
      { title: 'Across the river', time: '26 February 1266', caption: 'King Manfred of Sicily sends his Saracen archers across the bridge, then his German knights in heavy new plate.', move: { sar: [0.0, -0.1], ger: [0.0, -0.1] }, arrows: [[0.0, 0.3, 0.0, -0.1, 'B'], [0.05, 0.5, 0.0, -0.05, 'B']] },
      { title: '“Strike at the armpits”', time: 'Battle', caption: 'The Germans drive back the Provençals, until the French notice gaps in their armour when they raise their arms to strike and stab at them with short swords.', move: { pro: [0.0, -0.3], fra: [-0.1, -0.2] }, arrows: [[-0.3, -0.55, -0.05, -0.15, 'A']], broken: ['sar', 'ger'] },
      { title: 'Manfred falls', time: 'Battle', caption: 'Manfred’s later lines cross the narrow bridge piecemeal. Many of his barons leave the field; Manfred charges into the fight and is killed.', move: { it: [0.05, 0.05], man: [0.05, 0.1] }, arrows: [[0.2, 0.85, 0.05, 0.15, 'B']], broken: ['it', 'man'] },
      { title: 'Angevin Sicily', time: 'After the battle', caption: 'Charles of Anjou takes the Kingdom of Sicily. Hohenstaufen rule in Italy ends with Conradin’s defeat at Tagliacozzo in 1268.', move: { pro: [0.5, 0.45], fra: [0.3, 0.4] }, arrows: [[0.0, -0.3, 0.5, 0.45, 'A']] },
    ],
  },

  'falkirk-1298': {
    scaleKm: 3,
    features: [
      { type: 'marsh', poly: [[-0.6, 0.0], [0.6, 0.0], [0.6, -0.2], [-0.6, -0.2]], label: 'Boggy ground' },
      { type: 'woods', at: [0.0, 0.8], r: 0.25, label: 'Callendar Wood' },
      { type: 'town', at: [0.9, 0.6], label: 'Falkirk' },
    ],
    units: [
      u('sch1', 'B', 'Schiltron', 'inf', -0.4, 0.3),
      u('sch2', 'B', 'Schiltron', 'inf', -0.1, 0.35),
      u('sch3', 'B', 'Schiltron', 'inf', 0.2, 0.3),
      u('sch4', 'B', 'Schiltron (Wallace)', 'inf', 0.5, 0.35),
      u('sarch', 'B', 'Scottish archers', 'arch', 0.05, 0.25),
      u('scav', 'B', 'Scottish cavalry', 'cav', 0.0, 0.6),
      u('ecav', 'A', 'English cavalry', 'cav', 0.0, -0.6),
      u('ebow', 'A', 'English and Welsh longbowmen', 'arch', 0.0, -0.4),
    ],
    phases: [
      { title: 'Four schiltrons', time: '22 July 1298', caption: 'William Wallace draws up his spearmen in four dense rings behind boggy ground, with archers between and cavalry behind, against Edward I.', move: { ecav: [0.0, -0.45] } },
      { title: 'The cavalry flees', time: 'Battle', caption: 'English cavalry rides round the bog on both flanks. The Scottish horse leaves the field and the Scottish archers are cut down.', move: { ecav: [0.0, 0.05], scav: [0.0, 0.95] }, arrows: [[-0.7, -0.5, -0.6, 0.2, 'A'], [0.7, -0.5, 0.7, 0.2, 'A']], broken: ['sarch'] },
      { title: 'Arrows against the rings', time: 'Battle', caption: 'Knights cannot break the schiltrons, so Edward brings up his longbowmen. Arrow storms tear gaps in the packed spearmen.', move: { ebow: [0.0, -0.1] }, arrows: [[0.0, -0.1, -0.3, 0.25, 'A'], [0.0, -0.1, 0.3, 0.25, 'A']] },
      { title: 'Defeat', time: 'Battle', caption: 'The cavalry rides into the gaps and the Scots are routed with heavy losses. Wallace escapes but resigns as Guardian; he is captured and executed in 1305.', move: { ecav: [0.0, 0.35], sch4: [0.7, 0.8] }, arrows: [[0.0, 0.05, 0.0, 0.35, 'A']], broken: ['sch1', 'sch2', 'sch3', 'sch4'] },
    ],
  },

  'kosovo-1448': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[-0.3, 1], [-0.2, 0.3], [-0.3, -0.4], [-0.2, -1]], label: 'Sitnica' },
      { type: 'hill', at: [0.5, 0.5], r: 0.15 },
      { type: 'town', at: [0.0, -0.85], label: 'Field of Blackbirds' },
    ],
    units: [
      u('hun', 'B', 'Hungarian knights (Hunyadi)', 'cav', 0.0, 0.35),
      u('wag', 'B', 'Wagon fort with guns', 'fort', 0.05, 0.6),
      u('wal', 'B', 'Wallachians', 'cav', 0.45, 0.35),
      u('jan', 'A', 'Janissaries (Murad II)', 'inf', 0.0, -0.4),
      u('oL', 'A', 'Anatolian sipahis', 'cav', 0.4, -0.35),
      u('oR', 'A', 'Rumelian sipahis', 'cav', -0.4, -0.35),
    ],
    phases: [
      { title: 'Hunyadi’s gamble', time: '17 October 1448', caption: 'John Hunyadi invades Serbia without waiting for Albanian allies under Skanderbeg, and meets the much larger army of Murad II on the field of Kosovo.', move: { hun: [0.0, 0.2] } },
      { title: 'Two days of charges', time: '17–18 October', caption: 'Hungarian knights attack the Ottoman wings, while the guns of the wagon fort duel with the janissaries.', move: { hun: [-0.25, -0.15] }, arrows: [[0.0, 0.2, -0.35, -0.2, 'B'], [0.45, 0.35, 0.4, -0.2, 'B']] },
      { title: 'The Wallachians leave', time: '19 October', caption: 'The Wallachians come to terms with the sultan and leave. The Ottomans close on the wagon fort.', move: { wal: [0.9, 0.7], oL: [0.35, 0.3], oR: [-0.35, 0.35] }, arrows: [[0.4, -0.35, 0.35, 0.3, 'A'], [-0.4, -0.35, -0.35, 0.35, 'A']] },
      { title: 'Defeat', time: '19–20 October 1448', caption: 'The Hungarian army is overwhelmed and Hunyadi escapes, to be briefly held prisoner by the Serbian despot. Hungary cannot launch another crusade; Constantinople falls five years later.', move: { jan: [0.05, 0.4], hun: [-0.6, 0.9] }, arrows: [[0.0, -0.4, 0.05, 0.4, 'A']], broken: ['hun', 'wag'] },
    ],
  },

  'grandson-1476': {
    scaleKm: 4,
    features: [
      { type: 'water', poly: [[0.25, -1], [1, -1], [1, 0.4], [0.5, -0.05]], label: 'Lake Neuchâtel' },
      { type: 'town', at: [0.15, -0.65], label: 'Grandson' },
      { type: 'ridge', points: [[-0.4, 0.9], [0.0, 0.6], [0.4, 0.5]], label: 'Wooded slopes' },
    ],
    units: [
      u('swV', 'A', 'Swiss vanguard (Schwyz, Bern…)', 'inf', 0.25, 0.55),
      u('swM', 'A', 'Swiss main body', 'inf', -0.2, 0.95),
      u('bur', 'B', 'Burgundian army (Charles the Bold)', 'inf', 0.05, -0.2),
      u('bcav', 'B', 'Burgundian knights', 'cav', -0.2, -0.05),
      u('bart', 'B', 'Burgundian artillery', 'art', 0.2, -0.25),
    ],
    phases: [
      { title: 'The garrison hanged', time: 'February 1476', caption: 'Charles the Bold of Burgundy takes Grandson and hangs or drowns its Swiss garrison. The Confederates gather an army to relieve it.', move: { bur: [0.1, -0.1] } },
      { title: 'A hedgehog of pikes', time: '2 March 1476', caption: 'The Swiss vanguard emerges from the woods and forms a pike square. Charges by the Burgundian knights cannot break it.', move: { swV: [0.15, 0.25], bcav: [0.0, 0.15] }, arrows: [[-0.2, -0.05, 0.1, 0.2, 'B']] },
      { title: 'A manoeuvre goes wrong', time: 'Battle', caption: 'Charles pulls his centre back to draw the Swiss onto his guns. Just then the main Swiss body appears on the heights, blowing its great horns, and the Burgundians mistake the move for a retreat.', move: { swM: [-0.15, 0.35], bur: [0.0, -0.4] }, arrows: [[-0.2, 0.95, -0.15, 0.35, 'A']] },
      { title: 'Charles’s treasure', time: 'Battle', caption: 'Panic sweeps the Burgundian army, which flees with few losses. The Swiss take his artillery and vast treasure; Charles is beaten again at Morat and killed at Nancy.', move: { bur: [-0.6, -0.9], bcav: [-0.8, -0.7], swV: [0.1, -0.2] }, arrows: [[0.15, 0.25, 0.1, -0.2, 'A']], broken: ['bur', 'bcav', 'bart'] },
    ],
  },

  'marignano-1515': {
    scaleKm: 5,
    features: [
      { type: 'town', at: [-0.3, 0.9], label: 'To Milan' },
      { type: 'town', at: [0.4, -0.75], label: 'Marignano (Melegnano)' },
      { type: 'river', points: [[0.9, 1], [0.8, 0.0], [0.9, -1]], label: 'Lambro' },
      { type: 'marsh', at: [0.0, 0.0], r: 0.25, label: 'Irrigation ditches' },
    ],
    units: [
      u('sw', 'B', 'Swiss pike columns', 'inf', -0.1, 0.6),
      u('fgun', 'A', 'French artillery', 'art', 0.0, -0.2),
      u('lan', 'A', 'Landsknechts', 'inf', -0.2, -0.3),
      u('gen', 'A', 'French gendarmes (Francis I)', 'cav', 0.2, -0.35),
      u('ven', 'A', 'Venetian cavalry (Alviano)', 'cav', 0.6, -0.95),
    ],
    phases: [
      { title: 'The Swiss attack', time: 'Afternoon, 13 September 1515', caption: 'The Swiss, holding Milan for the Sforza, march out and attack the army of the young Francis I. Their pike columns push into the French lines.', move: { sw: [-0.1, 0.0] }, arrows: [[-0.1, 0.6, -0.1, 0.0, 'B']] },
      { title: 'Fighting by moonlight', time: 'Night, 13–14 September', caption: 'The fighting goes on into the night. Francis leads charge after charge of his gendarmes, and the guns fire into the packed columns. Both armies rest where they stand.', move: { gen: [0.1, -0.1], lan: [-0.15, -0.15] }, arrows: [[0.2, -0.35, 0.0, -0.05, 'A'], [0.0, -0.2, -0.1, 0.0, 'A']] },
      { title: 'The Venetians arrive', time: 'Morning, 14 September', caption: 'The Swiss attack again at dawn. In the late morning Venetian cavalry under Bartolomeo d’Alviano arrives on their flank.', move: { ven: [0.3, 0.0] }, arrows: [[0.6, -0.95, 0.3, 0.0, 'A']] },
      { title: '“A battle of giants”', time: '14 September 1515', caption: 'The Swiss withdraw in good order towards Milan, carrying their wounded. Losses on both sides may have reached 10,000–16,000 or more. The Swiss make a perpetual peace with France the next year.', move: { sw: [-0.3, 0.85] }, arrows: [[-0.1, 0.0, -0.3, 0.85, 'B']], broken: ['sw'] },
    ],
  },

  'ridaniya-1517': {
    scaleKm: 8,
    features: [
      { type: 'town', at: [-0.6, 0.0], label: 'Cairo' },
      { type: 'hill', at: [0.35, 0.65], r: 0.18, label: 'Muqattam hills' },
      { type: 'front', points: [[-0.2, 0.5], [-0.15, 0.0], [-0.2, -0.5]], label: 'Mamluk ditch & guns' },
    ],
    units: [
      u('tum', 'B', 'Mamluk army (Tuman Bay II)', 'cav', -0.35, 0.0),
      u('mgun', 'B', 'Mamluk guns', 'art', -0.2, 0.1),
      u('sel', 'A', 'Selim I, janissaries & guns', 'inf', 0.6, -0.1),
      u('oflank', 'A', 'Ottoman flanking force', 'cav', 0.5, 0.5),
    ],
    phases: [
      { title: 'The defences of Cairo', time: 'January 1517', caption: 'After Marj Dabiq, the new sultan Tuman Bay digs in at al-Ridaniya outside Cairo with guns behind a ditch.', move: { sel: [0.4, -0.05] } },
      { title: 'Round the flank', time: '22 January 1517', caption: 'Warned of the position, Selim sends part of his army round through the hills to come in on the flank.', move: { oflank: [-0.1, 0.55] }, arrows: [[0.5, 0.5, -0.1, 0.55, 'A']] },
      { title: 'The Mamluk charge', time: 'Battle', caption: 'Tuman Bay leads a daring charge that reaches the Ottoman centre, but Ottoman guns and firearms cut down the Mamluk horsemen.', move: { tum: [0.25, 0.0] }, arrows: [[-0.35, 0.0, 0.3, -0.05, 'B'], [0.4, -0.05, 0.25, 0.0, 'A']], broken: ['tum', 'mgun'] },
      { title: 'The end of the Mamluk sultanate', time: '1517', caption: 'Cairo is taken after street fighting. Tuman Bay is captured and hanged at the Zuwayla gate in April. Egypt, Syria and the Hejaz become Ottoman.', move: { sel: [-0.55, 0.0], oflank: [-0.6, 0.3] }, arrows: [[0.4, -0.05, -0.55, 0.0, 'A']] },
    ],
  },

  'malta-1565': {
    scaleKm: 5,
    features: [
      { type: 'water', poly: [[-0.25, 1], [0.15, 1], [0.1, -0.3], [-0.2, -0.35]], label: 'Grand Harbour' },
      { type: 'water', poly: [[-1, 1], [-0.52, 1], [-0.6, 0.2], [-1, 0.1]], label: 'Marsamxett' },
      { type: 'fort', at: [-0.3, 0.8], label: 'Fort St Elmo' },
      { type: 'fort', at: [0.2, 0.25], label: 'Birgu & Fort St Angelo' },
      { type: 'fort', at: [0.15, -0.25], label: 'Senglea & Fort St Michael' },
      { type: 'hill', at: [-0.3, 0.2], r: 0.15, label: 'Mount Sciberras' },
      { type: 'hill', at: [0.0, -0.75], r: 0.15, label: 'Corradino heights' },
      { type: 'town', at: [-0.8, -0.8], label: 'Mdina' },
    ],
    units: [
      u('elmo', 'A', 'St Elmo garrison', 'fort', -0.3, 0.8),
      u('kn', 'A', 'Knights (La Valette)', 'inf', 0.2, 0.25),
      u('sen', 'A', 'Senglea defenders', 'inf', 0.15, -0.2),
      { ...u('rel', 'A', 'Spanish relief (Gran Soccorso)', 'inf', -0.95, -0.55), from: 3 },
      u('ot', 'B', 'Ottoman army (Mustafa Pasha)', 'inf', -0.5, -0.4),
      u('ogun', 'B', 'Ottoman batteries', 'art', -0.35, 0.35),
      u('ofl', 'B', 'Ottoman fleet (Piyale Pasha)', 'ship', -0.8, 0.5),
    ],
    phases: [
      { title: 'Fort St Elmo', time: 'May–23 June 1565', caption: 'A great Ottoman expedition, perhaps 30,000–40,000 men, besieges Malta, defended by about 6,000–8,500 under Grand Master Jean de La Valette. Batteries on Mount Sciberras pound little Fort St Elmo, which holds for a month and costs the Ottomans thousands, including the corsair Dragut.', move: { ogun: [-0.35, 0.55], ot: [-0.3, 0.45] }, arrows: [[-0.35, 0.55, -0.3, 0.75, 'B']], broken: ['elmo'] },
      { title: 'Senglea and Birgu', time: 'July–August', caption: 'The Ottomans turn on Senglea and Birgu by land and sea. A boat attack on Senglea is shattered by a hidden battery at water level.', move: { ot: [0.0, -0.45], ogun: [0.0, -0.6] }, via: { ot: [[-0.4, 0.1], [-0.38, -0.5], [0.02, -0.52]], ogun: [[-0.43, 0.1], [-0.46, -0.55]] }, arrows: [[0.0, -0.6, 0.15, -0.3, 'B'], [-0.3, 0.45, 0.12, 0.2, 'B']] },
      { title: 'The great assaults', time: '7 August–early September', caption: 'Massive assaults reach the breaches; on 7 August a cavalry raid from Mdina on the Ottoman camp makes the attackers think a relief has landed. The defenders, many wounded, hold.', move: { ot: [0.1, -0.3] }, arrows: [[0.0, -0.45, 0.15, -0.25, 'B'], [-0.8, -0.8, -0.4, -0.5, 'A']] },
      { title: 'The Great Siege lifted', time: '7–13 September 1565', caption: 'A Spanish relief force lands in the north. The Ottomans re-embark, are mauled in a last fight, and sail away. Valletta, the new city on Sciberras, is founded the next year.', move: { rel: [-0.5, -0.3], ot: [-0.8, 0.3], ofl: [-0.95, 0.85] }, arrows: [[-0.95, -0.55, -0.5, -0.3, 'A']], broken: ['ot'] },
    ],
  },

  'keresztes-1596': {
    scaleKm: 8,
    features: [
      { type: 'marsh', poly: [[-1, -0.05], [1, -0.05], [1, 0.15], [-1, 0.15]], label: 'Marshes of the Csincse' },
      { type: 'town', at: [0.0, 0.6], label: 'Mezőkeresztes' },
      { type: 'town', at: [0.0, -0.75], label: 'Ottoman camp' },
    ],
    units: [
      u('chr', 'B', 'Habsburg-Transylvanian army', 'inf', 0.0, 0.4),
      u('ccav', 'B', 'Imperial cavalry', 'cav', 0.4, 0.4),
      u('ot', 'A', 'Ottoman army (Mehmed III)', 'inf', 0.0, -0.4),
      u('camp', 'A', 'Ottoman camp & cooks', 'fort', 0.0, -0.75),
      u('cig', 'A', 'Cığalazade Sinan Pasha’s cavalry', 'cav', 0.85, -0.4),
    ],
    phases: [
      { title: 'Across the marsh', time: '26 October 1596', caption: 'Archduke Maximilian and Sigismund Báthory’s army meets the army of Sultan Mehmed III across the marshes near Mezőkeresztes. On the 26th the Christians cross and drive the Ottomans back.', move: { chr: [0.0, -0.2], ccav: [0.3, -0.2] }, arrows: [[0.0, 0.4, 0.0, -0.25, 'B']] },
      { title: 'Plunder', time: '26 October', caption: 'The Ottoman line breaks and the attackers reach the camp, where many stop to plunder. Camp servants and cooks resist with whatever is at hand.', move: { chr: [0.0, -0.6], ccav: [0.2, -0.65] }, arrows: [[0.0, -0.25, 0.0, -0.6, 'B']], broken: ['ot'] },
      { title: 'Cığalazade’s charge', time: 'Afternoon', caption: 'Cığalazade Sinan Pasha’s cavalry, which has not yet fought, charges into the disordered Christians from the flank.', move: { cig: [0.2, -0.55] }, arrows: [[0.85, -0.4, 0.2, -0.55, 'A']], broken: ['chr', 'ccav'] },
      { title: 'Ottoman victory', time: 'Evening', caption: 'The Christian army is routed with heavy losses in the marshes. It was the great Ottoman field victory of the Long Turkish War, which still dragged on until 1606.', move: { chr: [-0.4, 0.8], ccav: [0.5, 0.9] }, arrows: [[0.2, -0.55, 0.3, 0.6, 'A']] },
    ],
  },

  'la-rochelle-1628': {
    scaleKm: 8,
    features: [
      { type: 'water', poly: [[-1, -0.2], [-0.2, -0.15], [0.0, 0.1], [0.05, -0.05], [-0.2, -0.4], [-1, -0.6]], label: 'Harbour & bay' },
      { type: 'wall', points: [[-0.45, -0.55], [-0.4, 0.0]], label: 'Richelieu’s dike' },
      { type: 'town', at: [0.2, 0.15], label: 'La Rochelle' },
      { type: 'front', points: [[-0.3, 0.6], [0.3, 0.75], [0.7, 0.35], [0.6, -0.3]], label: 'Royal siege lines' },
    ],
    units: [
      u('roy', 'A', 'Royal army (Louis XIII, Richelieu)', 'inf', 0.7, 0.6),
      u('dike', 'A', 'Dike garrison & guns', 'art', -0.42, -0.25),
      u('hug', 'B', 'Huguenot city (Jean Guiton)', 'fort', 0.2, 0.15),
      u('eng', 'B', 'English fleets', 'ship', -0.95, -0.4),
    ],
    phases: [
      { title: 'The city surrounded', time: 'September 1627', caption: 'La Rochelle, the Huguenot stronghold, has allied with England. The royal army builds about 12 km of lines with forts around the land side.', move: { roy: [0.5, 0.5] } },
      { title: 'The dike', time: 'Winter 1627–28', caption: 'Richelieu has a stone dike about 1.5 km long built across the harbour mouth, with a gap for the tide, to cut the city off from the sea.', move: { dike: [-0.42, -0.3] } },
      { title: 'Relief fleets fail', time: 'May and September 1628', caption: 'Two English fleets come and cannot break through the dike and its batteries.', move: { eng: [-0.6, -0.35] }, arrows: [[-0.95, -0.4, -0.5, -0.3, 'B'], [-0.42, -0.25, -0.55, -0.35, 'A']] },
      { title: 'Surrender', time: '28 October 1628', caption: 'Starvation reduces the population from about 27,000 to around 5,000. Mayor Guiton surrenders. The Peace of Alès in 1629 ends the Huguenots’ political and military privileges.', move: { roy: [0.25, 0.2] }, arrows: [[0.5, 0.5, 0.25, 0.2, 'A']], broken: ['hug'] },
    ],
  },

  'saint-gotthard-1664': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[-1, 0.0], [-0.4, -0.05], [0.0, 0.1], [0.5, -0.05], [1, 0.05]], label: 'Rába' },
      { type: 'town', at: [0.0, 0.25], label: 'Mogersdorf' },
      { type: 'town', at: [0.6, -0.3], label: 'Szentgotthárd' },
    ],
    units: [
      u('imp', 'A', 'Imperial army (Montecuccoli)', 'inf', 0.0, 0.5),
      u('fr', 'A', 'French contingent (Coligny)', 'inf', 0.5, 0.45),
      u('rh', 'A', 'League of the Rhine', 'inf', -0.45, 0.5),
      u('ot', 'B', 'Ottoman army (Köprülü Fazıl Ahmed)', 'inf', 0.0, -0.5),
      u('jan', 'B', 'Janissaries & sipahis across the river', 'inf', 0.0, -0.15),
    ],
    phases: [
      { title: 'Across the Rába', time: '1 August 1664', caption: 'The grand vizier’s army begins to cross the Rába. Janissaries and sipahis push across and drive into the Imperial centre near Mogersdorf.', move: { jan: [0.0, 0.25] }, arrows: [[0.0, -0.15, 0.0, 0.25, 'B']] },
      { title: 'Crisis', time: 'Midday', caption: 'The village is lost and the allied centre wavers. Montecuccoli calls in troops from both wings.', move: { fr: [0.2, 0.35], rh: [-0.2, 0.35] }, arrows: [[0.5, 0.45, 0.15, 0.3, 'A'], [-0.45, 0.5, -0.15, 0.3, 'A']] },
      { title: 'The counterattack', time: 'Afternoon', caption: 'The whole allied line attacks. The Ottoman troops on the near bank are pushed back to the river, now swollen by rain, and many drown.', move: { imp: [0.0, 0.05], jan: [0.0, -0.05] }, arrows: [[0.0, 0.5, 0.0, 0.05, 'A']], broken: ['jan'] },
      { title: 'A victory and a quick peace', time: '10 August 1664', caption: 'The Ottomans withdraw. Only nine days later the Peace of Vasvár is signed on terms favourable to the sultan, to the anger of the Hungarians.', move: { ot: [0.0, -0.85] } },
    ],
  },

  'ramillies-1706': {
    scaleKm: 8,
    features: [
      { type: 'town', at: [0.05, 0.1], label: 'Ramillies' },
      { type: 'town', at: [-0.45, -0.75], label: 'Taviers' },
      { type: 'town', at: [0.6, 0.75], label: 'Autre-Église' },
      { type: 'marsh', poly: [[0.35, 0.3], [0.5, 0.3], [0.5, 0.95], [0.35, 0.95]], label: 'Petite Gheete marshes' },
      { type: 'ridge', points: [[0.15, -0.9], [0.0, -0.1], [-0.05, 0.6], [0.0, 1]], label: 'Fold of ground' },
    ],
    units: [
      u('fR', 'B', 'French left (Autre-Église)', 'inf', 0.55, 0.6),
      u('fC', 'B', 'French centre (Ramillies)', 'inf', 0.1, 0.1),
      u('fcav', 'B', 'French and Bavarian cavalry incl. Maison du Roi', 'cav', -0.2, -0.5),
      u('aR', 'A', 'British infantry (Orkney)', 'inf', 0.25, 0.65),
      u('aC', 'A', 'Allied infantry', 'inf', -0.25, 0.1),
      u('dut', 'A', 'Dutch & Danish cavalry', 'cav', -0.55, -0.4),
    ],
    phases: [
      { title: 'The British feint', time: '23 May 1706', caption: 'Marlborough attacks Villeroi’s line. On the right, Orkney’s British infantry crosses the marshes towards Autre-Église; Villeroi strengthens that flank.', move: { aR: [0.45, 0.65] }, arrows: [[0.25, 0.65, 0.5, 0.65, 'A']] },
      { title: 'Recalled', time: 'Afternoon', caption: 'Marlborough recalls the British and, hidden by the fold of ground, shifts troops to the south where the great cavalry battle is being fought.', move: { aR: [-0.25, 0.4] }, arrows: [[0.25, 0.65, -0.25, 0.4, 'A']] },
      { title: 'The cavalry battle', time: 'Late afternoon', caption: 'Dutch and Danish horse, reinforced, break the French cavalry including the Maison du Roi and turn the French right.', move: { dut: [-0.1, -0.2] }, arrows: [[-0.55, -0.4, -0.1, -0.2, 'A'], [-0.25, 0.1, 0.05, 0.1, 'A']], broken: ['fcav'] },
      { title: 'Flanders falls', time: 'Evening–summer 1706', caption: 'Villeroi’s army collapses in a confused retreat. Brussels, Antwerp and most of the Spanish Netherlands fall to the allies in the following weeks.', move: { fC: [0.5, 0.9], fR: [0.7, 0.95], aC: [0.2, 0.3] }, arrows: [[-0.1, -0.2, 0.3, 0.6, 'A']], broken: ['fC', 'fR'] },
    ],
  },

  'fontenoy-1745': {
    scaleKm: 5,
    features: [
      { type: 'town', at: [0.0, 0.0], label: 'Fontenoy' },
      { type: 'town', at: [0.75, -0.2], label: 'Antoing' },
      { type: 'woods', at: [-0.55, 0.25], r: 0.25, label: 'Wood of Barry' },
      { type: 'fort', at: [-0.35, 0.2], label: 'Redoubt d’Eu' },
    ],
    units: [
      u('fr', 'A', 'French infantry (Saxe)', 'inf', -0.1, 0.2),
      u('frg', 'A', 'French & Irish Brigade reserves', 'inf', 0.0, 0.5),
      u('fart', 'A', 'French guns in redoubts', 'art', -0.2, 0.05),
      u('brit', 'B', 'British & Hanoverian column (Cumberland)', 'inf', -0.25, -0.5),
      u('dut', 'B', 'Dutch', 'inf', 0.45, -0.4),
    ],
    phases: [
      { title: 'Saxe’s redoubts', time: '11 May 1745', caption: 'Marshal Saxe, so ill he is carried in a wicker chariot, covers the siege of Tournai with a line of villages and redoubts.', move: { dut: [0.3, -0.25] }, arrows: [[0.45, -0.4, 0.15, -0.05, 'B']] },
      { title: 'The great column', time: 'Late morning', caption: 'Dutch attacks on Fontenoy fail. Cumberland sends his British and Hanoverian infantry, about 15,000 men, straight between Fontenoy and the wood into the crossfire.', move: { brit: [-0.15, 0.2] }, arrows: [[-0.25, -0.5, -0.15, 0.2, 'B']] },
      { title: 'Into the French camp', time: 'Afternoon', caption: 'Firing by platoons, the column drives through the French line; this is the moment of the legendary “Gentlemen of the French Guard, fire first!”.', move: { brit: [-0.12, 0.4], fr: [0.05, 0.45] }, arrows: [[-0.15, 0.2, -0.12, 0.4, 'B']] },
      { title: 'The Irish Brigade', time: 'Afternoon', caption: 'Saxe brings guns to fire into the column and throws every reserve, the Irish Brigade among them, at its flanks. It falls back in good order. Tournai and much of Flanders fall to France.', move: { frg: [-0.1, 0.25], brit: [-0.3, -0.55] }, arrows: [[0.0, 0.5, -0.1, 0.35, 'A'], [-0.2, 0.05, -0.15, 0.3, 'A']], broken: ['brit'] },
    ],
  },

  'kagul-1770': {
    scaleKm: 10,
    features: [
      { type: 'water', poly: [[-1, -0.3], [-0.4, -0.2], [-0.3, -1], [-1, -1]], label: 'Lake Cahul' },
      { type: 'front', points: [[-0.2, 0.3], [0.1, 0.2], [0.4, 0.0]], label: 'Ottoman entrenched camp' },
      { type: 'river', points: [[0.9, 1], [0.8, 0.0], [0.9, -1]], label: 'Prut' },
    ],
    units: [
      u('sq1', 'A', 'Russian division square', 'inf', -0.4, 0.8),
      u('sq2', 'A', 'Russian division square (Rumyantsev)', 'inf', 0.0, 0.8),
      u('sq3', 'A', 'Russian division square', 'inf', 0.35, 0.75),
      u('rcav', 'A', 'Russian cavalry', 'cav', 0.6, 0.85),
      u('ot', 'B', 'Ottoman army (Grand Vizier Halil Pasha)', 'inf', 0.1, 0.0),
      u('jan', 'B', 'Janissaries', 'inf', -0.1, 0.15),
    ],
    phases: [
      { title: 'Outnumbered', time: '1 August 1770', caption: 'Rumyantsev, with perhaps 30,000–40,000 men, attacks a much larger Ottoman army entrenched by the Kagul.', move: { sq1: [-0.35, 0.5], sq2: [0.0, 0.5], sq3: [0.35, 0.45] }, arrows: [[0.0, 0.8, 0.0, 0.5, 'A']] },
      { title: 'Divisional squares', time: 'Morning', caption: 'The Russians advance in several mutually supporting squares with guns at the corners, impervious to the Ottoman cavalry.', move: { sq1: [-0.25, 0.35], sq3: [0.4, 0.25] }, arrows: [[-0.35, 0.5, -0.25, 0.35, 'A'], [0.35, 0.45, 0.4, 0.25, 'A']] },
      { title: 'The janissary charge', time: 'Battle', caption: 'Thousands of janissaries break into one square, until Rumyantsev himself rallies the men and the grenadiers drive them out.', move: { jan: [-0.05, 0.45] }, arrows: [[-0.1, 0.15, -0.05, 0.45, 'B'], [0.0, 0.5, -0.05, 0.42, 'A']] },
      { title: 'The camp stormed', time: 'Midday', caption: 'The Russians storm the entrenchments and the Ottoman army flees to the Danube, leaving its camp and around 140 guns. Ottoman losses ran into the thousands; Russian losses were around 1,000.', move: { sq2: [0.1, 0.1], rcav: [0.6, -0.4], ot: [0.4, -0.9] }, arrows: [[0.0, 0.5, 0.1, 0.1, 'A'], [0.6, 0.85, 0.6, -0.4, 'A']], broken: ['ot', 'jan'] },
    ],
  },

  'rymnik-1789': {
    scaleKm: 15,
    features: [
      { type: 'river', points: [[-1, -0.3], [-0.3, -0.35], [0.4, -0.25], [1, -0.35]], label: 'Râmnic' },
      { type: 'river', points: [[-1, 0.6], [-0.2, 0.5], [0.5, 0.65], [1, 0.55]], label: 'Râmna' },
      { type: 'woods', at: [0.5, 0.0], r: 0.15, label: 'Krângu Meilor wood' },
    ],
    units: [
      u('suv', 'A', 'Russians (Suvorov)', 'inf', -0.6, 0.85),
      u('aus', 'A', 'Austrians (Coburg)', 'inf', -0.1, 0.85),
      u('acav', 'A', 'Austrian & Russian cavalry', 'cav', 0.3, 0.85),
      u('ot', 'B', 'Ottoman army (Grand Vizier Yusuf Pasha)', 'inf', 0.3, -0.05),
      u('oc', 'B', 'Ottoman camps', 'fort', 0.0, -0.6),
    ],
    phases: [
      { title: 'A night march', time: '21–22 September 1789', caption: 'Suvorov marches through the night to join the Austrians of the Prince of Coburg, who face a much larger Ottoman army.', move: { suv: [-0.45, 0.4], aus: [0.0, 0.4] }, arrows: [[-0.6, 0.85, -0.45, 0.4, 'A'], [-0.1, 0.85, 0.0, 0.4, 'A']] },
      { title: 'Squares in the open', time: 'Morning, 22 September', caption: 'The allies cross the Râmna in squares and beat off huge cavalry attacks.', move: { suv: [-0.2, 0.1], aus: [0.2, 0.15] }, arrows: [[0.3, -0.05, 0.2, 0.15, 'B']] },
      { title: 'The wood stormed', time: 'Afternoon', caption: 'The entrenched Ottoman position at the wood is stormed, with cavalry charging into the earthworks.', move: { acav: [0.45, 0.0] }, arrows: [[0.3, 0.85, 0.45, 0.05, 'A']], broken: ['ot'] },
      { title: 'Rout across the Râmnic', time: 'Evening', caption: 'The Ottoman army is routed across the river with heavy losses. Suvorov is made a count “Rymniksky”.', move: { ot: [0.2, -0.9], suv: [-0.1, -0.5] }, arrows: [[-0.2, 0.1, -0.1, -0.5, 'A']], broken: ['oc'] },
    ],
  },

  'fleurus-1794': {
    scaleKm: 20,
    features: [
      { type: 'river', points: [[-1, -0.65], [-0.2, -0.75], [0.5, -0.6], [1, -0.7]], label: 'Sambre' },
      { type: 'town', at: [0.0, -0.75], label: 'Charleroi' },
      { type: 'town', at: [0.1, 0.0], label: 'Fleurus' },
      { type: 'front', points: [[-0.8, -0.3], [-0.4, 0.05], [0.1, 0.1], [0.6, 0.0], [0.9, -0.4]], label: 'French arc' },
    ],
    units: [
      u('fr', 'A', 'Army of Sambre-et-Meuse (Jourdan)', 'inf', 0.1, -0.05),
      u('frL', 'A', 'French left (Kléber)', 'inf', -0.6, -0.15),
      u('bal', 'A', 'Observation balloon L’Entreprenant', 'air', 0.0, -0.4),
      u('aus', 'B', 'Austrian & Dutch columns (Coburg)', 'inf', 0.0, 0.7),
      u('ausL', 'B', 'Prince of Orange', 'inf', -0.7, 0.55),
    ],
    phases: [
      { title: 'Too late for Charleroi', time: '26 June 1794', caption: 'Coburg attacks Jourdan’s army in five columns to relieve Charleroi, not knowing it surrendered the day before.', move: { aus: [0.05, 0.25], ausL: [-0.55, 0.15] }, arrows: [[0.0, 0.7, 0.05, 0.25, 'B'], [-0.7, 0.55, -0.55, 0.15, 'B']] },
      { title: 'Eyes in the sky', time: 'Battle', caption: 'A French army balloon observes the battle and sends reports down, the first military use of aerial reconnaissance in battle.', move: { bal: [0.0, -0.3] } },
      { title: 'The line bends and holds', time: 'All day', caption: 'Some French positions are pushed back and Fleurus changes hands, but Jourdan and Kléber restore the line with reserves.', move: { frL: [-0.45, 0.05] }, arrows: [[-0.6, -0.15, -0.5, 0.1, 'A'], [0.1, -0.05, 0.05, 0.2, 'A']] },
      { title: 'Belgium lost to Austria', time: 'Evening', caption: 'Coburg orders a retreat. The Austrian Netherlands are abandoned; the French take Brussels in July and go on to the Dutch Republic.', move: { aus: [0.0, 0.95], ausL: [-0.7, 0.9] }, arrows: [[0.1, 0.05, 0.05, 0.5, 'A']] },
    ],
  },

  'hohenlinden-1800': {
    scaleKm: 15,
    features: [
      { type: 'woods', poly: [[-0.7, 0.8], [0.7, 0.8], [0.6, -0.6], [-0.6, -0.6]], label: 'Forest of Ebersberg' },
      { type: 'town', at: [0.05, 0.45], label: 'Hohenlinden' },
      { type: 'road', points: [[0.0, 0.9], [0.05, 0.45], [0.0, -0.95]], label: 'Munich road' },
    ],
    units: [
      u('mor', 'A', 'Moreau’s centre', 'inf', 0.05, 0.6),
      u('ric', 'A', 'Richepanse’s division', 'inf', -0.8, 0.0),
      u('aus', 'B', 'Austrian main column (Archduke John)', 'inf', 0.0, -0.3),
      u('ausS', 'B', 'Austrian flank columns', 'inf', 0.6, -0.4),
    ],
    phases: [
      { title: 'Into the forest', time: 'Morning, 3 December 1800', caption: 'In snow, Archduke John sends his army in separate columns through the forest towards Hohenlinden, where Moreau waits.', move: { aus: [0.02, 0.25], ausS: [0.5, 0.0] }, arrows: [[0.0, -0.3, 0.02, 0.25, 'B']] },
      { title: 'Held at the forest edge', time: 'Morning', caption: 'The main column, strung out on the road, is stopped as it emerges at Hohenlinden.', move: { mor: [0.05, 0.4] }, arrows: [[0.05, 0.6, 0.03, 0.35, 'A']] },
      { title: 'Richepanse in the rear', time: 'Midday', caption: 'Richepanse’s division marches through the forest and falls on the rear of the Austrian column on the road.', move: { ric: [-0.05, -0.2] }, arrows: [[-0.8, 0.0, -0.05, -0.2, 'A']], broken: ['aus'] },
      { title: 'The road to Vienna', time: 'Afternoon', caption: 'The Austrian army loses about 12,000–14,000 men, many captured. Moreau advances towards Vienna and Austria signs the armistice of Steyr and then the Peace of Lunéville.', move: { aus: [0.0, -0.95], ausS: [0.7, -0.9], mor: [0.05, -0.2] }, arrows: [[0.05, 0.4, 0.05, -0.2, 'A']] },
    ],
  },

  'salamanca-1812': {
    scaleKm: 8,
    features: [
      { type: 'hill', at: [0.2, -0.3], r: 0.12, label: 'Greater Arapile' },
      { type: 'hill', at: [-0.1, -0.15], r: 0.09, label: 'Lesser Arapile' },
      { type: 'town', at: [-0.3, 0.75], label: 'Salamanca' },
      { type: 'ridge', points: [[0.3, -0.3], [0.0, -0.45], [-0.4, -0.5], [-0.8, -0.55]], label: 'French line of march' },
    ],
    units: [
      u('wel', 'A', 'Wellington’s army', 'inf', -0.15, 0.1),
      u('pak', 'A', '3rd Division (Pakenham)', 'inf', -0.8, -0.2),
      u('lem', 'A', 'Le Marchant’s heavy cavalry', 'cav', -0.4, -0.15),
      u('frL', 'B', 'French left (Thomières)', 'inf', -0.5, -0.5),
      u('frC', 'B', 'French centre', 'inf', 0.0, -0.45),
      u('mar', 'B', 'Marmont', 'inf', 0.3, -0.4),
    ],
    phases: [
      { title: 'A race to the west', time: '22 July 1812', caption: 'After weeks of manoeuvre, Marmont tries to cut Wellington off from Portugal, and his left division hurries west, opening a gap.', move: { frL: [-0.75, -0.5] }, arrows: [[-0.5, -0.5, -0.75, -0.5, 'B']] },
      { title: '“By God, that will do!”', time: 'Afternoon', caption: 'Wellington sees the gap and attacks. Pakenham’s 3rd Division strikes the head of the extended French left.', move: { pak: [-0.7, -0.45] }, arrows: [[-0.8, -0.2, -0.72, -0.45, 'A']] },
      { title: 'Le Marchant’s charge', time: 'Afternoon', caption: 'The heavy dragoons ride down a whole French division in one of the most destructive cavalry charges of the war. Le Marchant is killed. Marmont is wounded early on.', move: { lem: [-0.35, -0.45] }, arrows: [[-0.4, -0.15, -0.35, -0.45, 'A']], broken: ['frL'] },
      { title: '40,000 beaten in 40 minutes', time: 'Evening', caption: 'A French counterattack in the centre is beaten and the army retreats. Wellington enters Madrid in August.', move: { wel: [0.0, -0.3], frC: [0.4, -0.85], mar: [0.6, -0.8] }, arrows: [[-0.15, 0.1, 0.0, -0.3, 'A']], broken: ['frC'] },
    ],
  },

  'vitoria-1813': {
    scaleKm: 15,
    features: [
      { type: 'river', points: [[-1, -0.1], [-0.5, 0.1], [0.0, 0.0], [0.4, 0.2], [1, 0.15]], label: 'Zadorra' },
      { type: 'town', at: [0.6, -0.2], label: 'Vitoria' },
      { type: 'road', points: [[0.6, -0.2], [1, -0.05]], label: 'Road to France' },
      { type: 'hill', at: [-0.7, -0.4], r: 0.15, label: 'Heights of Puebla' },
    ],
    units: [
      u('hill', 'A', 'Hill’s corps', 'inf', -0.9, -0.35),
      u('wel', 'A', 'Wellington’s centre', 'inf', -0.5, 0.4),
      u('gra', 'A', 'Graham’s corps', 'inf', 0.2, 0.8),
      u('fr', 'B', 'French armies (Joseph Bonaparte, Jourdan)', 'inf', -0.1, -0.2),
      u('bag', 'B', 'Baggage train and treasure', 'fort', 0.65, -0.3),
    ],
    phases: [
      { title: 'Three converging attacks', time: '21 June 1813', caption: 'Wellington attacks King Joseph’s army in the Zadorra valley from three sides. Hill takes the heights of Puebla in the south-west.', move: { hill: [-0.55, -0.35] }, arrows: [[-0.9, -0.35, -0.55, -0.35, 'A']] },
      { title: 'Across the bridges', time: 'Midday', caption: 'The centre crosses the Zadorra by unguarded bridges, while Graham swings round to the north-east to cut the road to France.', move: { wel: [-0.1, 0.0], gra: [0.6, 0.25] }, arrows: [[-0.5, 0.4, -0.1, 0.0, 'A'], [0.2, 0.8, 0.6, 0.25, 'A']] },
      { title: 'Collapse', time: 'Afternoon', caption: 'The French line collapses. Their only escape is the road east towards Pamplona.', move: { fr: [0.6, -0.5] }, arrows: [[-0.1, -0.2, 0.6, -0.5, 'B']], broken: ['fr'] },
      { title: 'The king’s baggage', time: 'Evening', caption: 'The French lose around 150 guns and the huge baggage train with the plunder of Spain; British soldiers stop to loot it, which lets most of the army escape. By the autumn the French are out of Spain.', move: { wel: [0.55, -0.25], fr: [0.95, -0.75] }, broken: ['bag'] },
    ],
  },

  'novara-1849': {
    scaleKm: 10,
    features: [
      { type: 'town', at: [-0.2, 0.6], label: 'Novara' },
      { type: 'town', at: [0.25, -0.1], label: 'Bicocca' },
      { type: 'road', points: [[-0.2, 0.6], [0.25, -0.1], [0.7, -0.75]], label: 'Road to Mortara' },
    ],
    units: [
      u('sar', 'B', 'Sardinian army (Chrzanowski)', 'inf', 0.1, 0.25),
      u('sR', 'B', 'Sardinian reserve', 'inf', -0.15, 0.45),
      u('a2', 'A', 'Austrian II Corps (d’Aspre)', 'inf', 0.6, -0.6),
      u('a3', 'A', 'Austrian III & IV Corps', 'inf', 0.95, -0.3),
    ],
    phases: [
      { title: 'Radetzky strikes', time: '23 March 1849', caption: 'Charles Albert reopens the war with Austria. Radetzky crosses the Ticino and marches on Novara.', move: { a2: [0.35, -0.25] }, arrows: [[0.6, -0.6, 0.35, -0.25, 'A']] },
      { title: 'Bicocca', time: 'Midday', caption: 'D’Aspre’s corps attacks alone and is held, even pushed back, around Bicocca.', move: { sar: [0.25, -0.05] }, arrows: [[0.1, 0.25, 0.3, -0.15, 'B']] },
      { title: 'The Austrians mass', time: 'Afternoon', caption: 'More Austrian corps arrive and turn the Sardinian flank; Bicocca is taken.', move: { a3: [0.4, 0.05], a2: [0.2, 0.0] }, arrows: [[0.95, -0.3, 0.4, 0.05, 'A']], broken: ['sar'] },
      { title: 'Abdication', time: 'Night, 23 March 1849', caption: 'The Sardinian army falls back into Novara in disorder. Charles Albert abdicates that night in favour of his son Victor Emmanuel II.', move: { sar: [-0.2, 0.6], sR: [-0.3, 0.75] }, arrows: [[0.2, 0.0, -0.05, 0.4, 'A']] },
    ],
  },

  'shipka-1877': {
    scaleKm: 12,
    features: [
      { type: 'ridge', points: [[0.0, 1], [0.0, 0.4], [0.05, -0.2], [0.0, -1]], label: 'Shipka Pass road' },
      { type: 'hill', at: [0.0, 0.1], r: 0.1, label: 'St Nicholas peak' },
      { type: 'town', at: [0.0, 0.9], label: 'To Gabrovo (north)' },
      { type: 'town', at: [0.05, -0.9], label: 'Shipka village & Kazanlak (south)' },
    ],
    units: [
      u('rus', 'A', 'Russians & Bulgarian volunteers (Stoletov)', 'inf', 0.0, 0.2),
      u('rrel', 'A', 'Russian reinforcements (Radetzky)', 'inf', 0.0, 0.85),
      u('ot', 'B', 'Ottoman army (Süleyman Pasha)', 'inf', 0.0, -0.6),
      u('otf', 'B', 'Ottoman flanking columns', 'inf', 0.5, -0.2),
    ],
    phases: [
      { title: 'Holding the pass', time: '21 August 1877', caption: 'About 5,000–7,500 Russian soldiers and Bulgarian volunteers hold the Shipka Pass against Süleyman Pasha’s much larger army, which needs it to relieve Plevna.', move: { ot: [0.0, -0.2], otf: [0.3, 0.0] }, arrows: [[0.0, -0.6, 0.0, -0.15, 'B'], [0.5, -0.2, 0.15, 0.05, 'B']] },
      { title: 'Stones and bodies', time: '21–23 August', caption: 'Out of ammunition, the defenders throw rocks, then the bodies of the dead, legend says. On 23 August Radetzky’s reinforcements arrive in the nick of time.', move: { rrel: [0.0, 0.3] }, arrows: [[0.0, 0.85, 0.0, 0.3, 'A']] },
      { title: 'Winter on the pass', time: 'September–December', caption: 'Further assaults in September fail. Through the winter both sides suffer terribly from frost.', move: { ot: [0.0, -0.4] } },
      { title: 'Sheinovo', time: 'January 1878', caption: 'After Plevna falls, the Russians cross the mountains and surround the Ottoman army at Shipka–Sheinovo on 9 January 1878; about 30,000 surrender. The way to Adrianople and Constantinople lies open.', move: { rus: [0.05, -0.65], rrel: [0.3, -0.75] }, arrows: [[0.0, 0.2, 0.05, -0.6, 'A']], broken: ['ot', 'otf'] },
    ],
  },

  'kirk-kilisse-1912': {
    scaleKm: 60,
    features: [
      { type: 'town', at: [0.2, 0.3], label: 'Kırk Kilise (Lozengrad)' },
      { type: 'town', at: [-0.6, -0.1], label: 'Edirne' },
      { type: 'ridge', points: [[0.2, 1], [0.6, 0.7], [0.9, 0.4]], label: 'Strandzha' },
      { type: 'town', at: [0.6, -0.8], label: 'To Lüleburgaz' },
    ],
    units: [
      u('b1', 'A', 'Bulgarian 1st Army', 'inf', -0.2, 0.75),
      u('b3', 'A', 'Bulgarian 3rd Army (Dimitriev)', 'inf', 0.2, 0.85),
      u('o1', 'B', 'Ottoman Eastern Army corps', 'inf', 0.1, 0.1),
      u('o2', 'B', 'Ottoman corps', 'inf', -0.3, 0.05),
    ],
    phases: [
      { title: 'Into Thrace', time: '22 October 1912', caption: 'The Bulgarian 1st and 3rd Armies advance into Eastern Thrace between Edirne and the Strandzha hills. The Ottoman Eastern Army attacks them.', move: { b1: [-0.15, 0.45], b3: [0.2, 0.55], o1: [0.1, 0.3] }, arrows: [[0.1, 0.1, 0.1, 0.35, 'B']] },
      { title: 'Rain and bayonets', time: '22–24 October', caption: 'In pouring rain the Bulgarians drive in with the bayonet. The Ottoman attack breaks down.', move: { b3: [0.2, 0.35], b1: [-0.1, 0.3] }, arrows: [[0.2, 0.55, 0.2, 0.35, 'A'], [-0.15, 0.45, -0.1, 0.3, 'A']] },
      { title: 'Panic', time: '24 October 1912', caption: 'Panic spreads among the Ottoman troops, many of them reservists, and they abandon Kırk Kilise. Lüleburgaz follows a week later.', move: { o1: [0.55, -0.7], o2: [0.3, -0.75], b3: [0.25, 0.1] }, arrows: [[0.2, 0.35, 0.25, 0.1, 'A']], broken: ['o1', 'o2'] },
    ],
  },

  'kumanovo-1912': {
    scaleKm: 25,
    features: [
      { type: 'town', at: [0.0, 0.2], label: 'Kumanovo' },
      { type: 'river', points: [[-1, -0.3], [-0.2, -0.15], [0.5, -0.2], [1, -0.1]], label: 'Pčinja' },
      { type: 'town', at: [-0.4, -0.85], label: 'To Skopje' },
    ],
    units: [
      u('s1', 'A', 'Serbian 1st Army (Crown Prince Alexander)', 'inf', 0.0, 0.7),
      u('sart', 'A', 'Serbian artillery', 'art', 0.2, 0.55),
      u('ov', 'B', 'Ottoman Vardar Army (Zeki Pasha)', 'inf', 0.0, -0.2),
    ],
    phases: [
      { title: 'A meeting battle', time: '23 October 1912', caption: 'The Serbian 1st Army, not expecting battle so soon, is attacked by Zeki Pasha’s Vardar Army north of Kumanovo.', move: { ov: [0.0, 0.3] }, arrows: [[0.0, -0.2, 0.0, 0.35, 'B']] },
      { title: 'The second day', time: '24 October', caption: 'The Serbs, bringing up their modern French artillery, counterattack in force.', move: { s1: [0.0, 0.3], sart: [0.2, 0.4] }, arrows: [[0.0, 0.7, 0.0, 0.3, 'A'], [0.2, 0.4, 0.05, 0.25, 'A']] },
      { title: 'Rout', time: '24 October 1912', caption: 'The Ottoman army breaks and retreats through Skopje, which the Serbs enter on 26 October. It was the decisive battle of the Serbian campaign in Macedonia.', move: { ov: [-0.4, -0.85], s1: [-0.2, -0.3] }, arrows: [[0.0, 0.3, -0.2, -0.3, 'A']], broken: ['ov'] },
    ],
  },

  'jerusalem-1917': {
    scaleKm: 30,
    features: [
      { type: 'town', at: [0.3, 0.1], label: 'Jerusalem' },
      { type: 'town', at: [-0.75, 0.0], label: 'From Jaffa' },
      { type: 'town', at: [0.1, -0.7], label: 'From Hebron' },
      { type: 'hill', at: [0.0, 0.25], r: 0.15, label: 'Nebi Samwil' },
      { type: 'ridge', points: [[-0.5, 0.2], [-0.2, 0.3], [0.1, 0.35]], label: 'Judaean hills' },
    ],
    units: [
      u('b20', 'A', 'British XX Corps', 'inf', -0.6, 0.15),
      u('b53', 'A', '53rd Division (from Hebron)', 'inf', 0.1, -0.8),
      u('anz', 'A', 'Australian & NZ mounted troops', 'cav', -0.6, 0.6),
      u('ot7', 'B', 'Ottoman 7th Army & Germans (Falkenhayn)', 'inf', 0.15, 0.2),
    ],
    phases: [
      { title: 'Into the hills', time: 'November 1917', caption: 'After Beersheba and Gaza, Allenby’s army turns into the Judaean hills towards Jerusalem along poor roads in winter rain.', move: { b20: [-0.25, 0.2] }, arrows: [[-0.6, 0.15, -0.25, 0.2, 'A']] },
      { title: 'Nebi Samwil', time: '21–24 November', caption: 'British troops take the heights of Nebi Samwil, north-west of the city, and hold them against strong counterattacks.', move: { b20: [0.0, 0.25] }, arrows: [[-0.25, 0.2, 0.0, 0.25, 'A'], [0.15, 0.2, 0.03, 0.25, 'B']] },
      { title: 'Closing in', time: '8 December', caption: 'A converging attack from the west and the south. Allenby forbids any shelling of the holy city.', move: { b20: [0.2, 0.3], b53: [0.3, -0.15] }, arrows: [[0.0, 0.25, 0.2, 0.3, 'A'], [0.1, -0.8, 0.3, -0.15, 'A']] },
      { title: 'The city surrenders', time: '9–11 December 1917', caption: 'The Ottomans withdraw at night and the mayor surrenders the city on 9 December. Two days later Allenby enters on foot through the Jaffa Gate.', move: { ot7: [0.7, 0.4], b20: [0.3, 0.12] }, arrows: [[0.15, 0.2, 0.7, 0.4, 'B']] },
    ],
  },

  'passchendaele-1917': {
    scaleKm: 15,
    features: [
      { type: 'town', at: [-0.7, -0.2], label: 'Ypres' },
      { type: 'town', at: [0.5, 0.45], label: 'Passchendaele' },
      { type: 'ridge', points: [[0.0, -0.9], [0.25, -0.3], [0.4, 0.2], [0.55, 0.9]], label: 'Passchendaele ridge' },
      { type: 'marsh', poly: [[-0.6, -0.6], [0.2, -0.6], [0.3, 0.4], [-0.5, 0.5]], label: 'Shell-torn mud' },
      { type: 'town', at: [0.15, -0.55], label: 'Gheluvelt plateau' },
    ],
    units: [
      u('b5', 'A', 'British 5th Army (Gough)', 'inf', -0.55, 0.15),
      u('b2', 'A', 'British 2nd Army (Plumer)', 'inf', -0.5, -0.5),
      u('can', 'A', 'Canadian Corps (Currie)', 'inf', -0.6, 0.55),
      u('g4', 'B', 'German 4th Army', 'inf', 0.35, 0.0),
      u('pill', 'B', 'Pillboxes & counterattack divisions', 'fort', 0.45, -0.3),
    ],
    phases: [
      { title: 'The opening attack', time: '31 July 1917', caption: 'After a ten-day bombardment, Haig’s offensive at Ypres begins. Gains are modest; then the heaviest August rain in years turns the shelled, drained-out ground into a swamp.', move: { b5: [-0.3, 0.15] }, arrows: [[-0.55, 0.15, -0.3, 0.15, 'A']] },
      { title: 'Plumer’s bite-and-hold', time: '20 September–4 October', caption: 'In drier weather, Plumer’s carefully limited attacks at Menin Road, Polygon Wood and Broodseinde take the Gheluvelt plateau.', move: { b2: [0.1, -0.35] }, arrows: [[-0.5, -0.5, 0.1, -0.35, 'A']] },
      { title: 'Into the mud', time: 'October', caption: 'Rain returns. Attacks at Poelcappelle and the first battle of Passchendaele bog down in deep mud under machine-gun fire from concrete pillboxes.', move: { b5: [-0.1, 0.25] }, arrows: [[-0.3, 0.15, -0.05, 0.25, 'A']] },
      { title: 'The village taken', time: '6–10 November 1917', caption: 'The Canadians take the ruins of Passchendaele. Losses for the campaign are fiercely disputed: roughly 240,000–300,000 on the British side and 220,000–400,000 German.', move: { can: [0.45, 0.45] }, arrows: [[-0.6, 0.55, 0.45, 0.45, 'A']], broken: ['pill'] },
    ],
  },

  'suomussalmi-1939': {
    scaleKm: 40,
    features: [
      { type: 'water', poly: [[-0.15, -0.6], [0.05, -0.6], [0.1, 0.6], [-0.05, 0.6]], label: 'Frozen lakes' },
      { type: 'town', at: [-0.15, 0.0], label: 'Suomussalmi' },
      { type: 'road', points: [[1, 0.6], [0.5, 0.35], [0.1, 0.1]], label: 'Juntusranta road' },
      { type: 'road', points: [[1, -0.3], [0.6, -0.25], [0.2, -0.15]], label: 'Raate road' },
      { type: 'woods', at: [0.4, 0.0], r: 0.5, label: 'Snowbound forest' },
    ],
    units: [
      u('s163', 'B', 'Soviet 163rd Division', 'inf', 0.1, 0.1),
      u('s44', 'B', 'Soviet 44th Division (Raate road)', 'armor', 0.75, -0.28),
      u('f9', 'A', 'Finnish 9th Division (Siilasvuo)', 'inf', -0.6, 0.0),
      u('fski', 'A', 'Finnish ski troops', 'inf', -0.3, -0.5),
    ],
    phases: [
      { title: 'To cut Finland in two', time: 'December 1939', caption: 'The Soviet 163rd Division takes Suomussalmi, aiming to drive on to Oulu and cut Finland in half at its narrow waist.', move: { s163: [-0.1, 0.05] }, arrows: [[0.5, 0.35, -0.1, 0.05, 'B']] },
      { title: 'Ski troops', time: 'Late December', caption: 'Finnish troops on skis, moving freely through the forest at −30 °C and below, cut the roads and surround the division, then destroy it.', move: { f9: [-0.25, 0.05], fski: [0.25, 0.25] }, arrows: [[-0.6, 0.0, -0.25, 0.05, 'A'], [-0.3, -0.5, 0.25, 0.25, 'A']], broken: ['s163'] },
      { title: 'The Raate road', time: '1–8 January 1940', caption: 'The 44th Division, road-bound and trying to help, is chopped into isolated pockets (mottis) along the Raate road and destroyed one by one.', move: { fski: [0.6, -0.15] }, arrows: [[0.25, 0.25, 0.6, -0.2, 'A']], broken: ['s44'] },
      { title: 'A famous victory', time: 'January 1940', caption: 'Soviet losses run into the tens of thousands, against a few hundred to about 900 Finnish dead, with large amounts of equipment captured. Finland still has to make peace in March.' },
    ],
  },

  'dunkirk-1940': {
    scaleKm: 60,
    features: [
      { type: 'water', poly: [[-1, 0.45], [1, 0.6], [1, 1], [-1, 1]], label: 'English Channel' },
      { type: 'town', at: [0.0, 0.5], label: 'Dunkirk' },
      { type: 'town', at: [-0.75, 0.4], label: 'Calais' },
      { type: 'front', points: [[-0.35, 0.45], [-0.3, 0.05], [0.1, -0.1], [0.5, 0.15], [0.6, 0.55]], label: 'Perimeter' },
      { type: 'town', at: [0.0, -0.6], label: 'Lille' },
    ],
    units: [
      u('bef', 'A', 'British Expeditionary Force', 'inf', 0.15, -0.3),
      u('fr1', 'A', 'French 1st Army', 'inf', 0.0, -0.6),
      u('rn', 'A', 'Royal Navy & the “little ships”', 'ship', -0.3, 0.85),
      u('pz', 'B', 'German panzer divisions', 'armor', -0.6, 0.0),
      u('gB', 'B', 'German Army Group B', 'inf', 0.8, -0.2),
      u('lw', 'B', 'Luftwaffe', 'air', 0.5, 0.85),
    ],
    phases: [
      { title: 'Trapped', time: 'Late May 1940', caption: 'German panzers have reached the Channel and cut off the British, French and Belgian armies in Flanders. On 24 May the panzers are halted short of Dunkirk for about three days.', move: { pz: [-0.45, 0.2], gB: [0.6, -0.1] }, arrows: [[0.8, -0.2, 0.6, -0.1, 'B']] },
      { title: 'Into the perimeter', time: '26–28 May', caption: 'Operation Dynamo begins on 26 May. The armies fall back into a defensive perimeter around the port; Belgium capitulates on 28 May. The French 1st Army holds at Lille, buying time.', move: { bef: [0.1, 0.25] }, arrows: [[0.15, -0.3, 0.1, 0.25, 'A']] },
      { title: 'The evacuation', time: '27 May–4 June', caption: 'Destroyers and hundreds of civilian boats take men off the mole and the beaches under air attack. The RAF fights over the coast; many ships are lost.', move: { rn: [0.0, 0.6], lw: [0.1, 0.6] }, arrows: [[-0.3, 0.85, 0.0, 0.6, 'A'], [0.5, 0.85, 0.1, 0.6, 'B']], broken: ['fr1'] },
      { title: '338,000 saved', time: '4 June 1940', caption: 'About 338,000 men, around a third of them French, are brought to Britain, but almost all heavy equipment is left behind and the French rearguard is captured. Churchill warns that “wars are not won by evacuations”.', move: { bef: [-0.1, 0.95], pz: [0.0, 0.45] }, arrows: [[0.1, 0.25, -0.1, 0.95, 'A']] },
    ],
  },

  'tobruk-1941': {
    scaleKm: 40,
    features: [
      { type: 'water', poly: [[-1, 0.5], [1, 0.45], [1, 1], [-1, 1]], label: 'Mediterranean' },
      { type: 'town', at: [0.0, 0.45], label: 'Tobruk harbour' },
      { type: 'front', points: [[-0.6, 0.48], [-0.6, 0.0], [-0.3, -0.35], [0.3, -0.35], [0.6, 0.0], [0.6, 0.45]], label: 'Red Line perimeter' },
      { type: 'town', at: [-0.4, -0.3], label: 'Ras el Medauuar' },
    ],
    units: [
      u('aus', 'A', '9th Australian Division (Morshead)', 'inf', 0.0, 0.0),
      u('pol', 'A', 'Polish & Czechoslovak troops (later)', 'inf', 0.3, 0.1),
      u('nav', 'A', 'Royal Navy supply runs', 'ship', 0.4, 0.8),
      u('dak', 'B', 'Afrika Korps (Rommel)', 'armor', -0.6, -0.6),
      u('ita', 'B', 'Italian divisions', 'inf', 0.5, -0.6),
    ],
    phases: [
      { title: 'Rommel arrives', time: 'April 1941', caption: 'Rommel’s first offensive sweeps the British out of Cyrenaica, but the Australians fall back into Tobruk and its pre-war Italian perimeter.', move: { dak: [-0.5, -0.45], ita: [0.45, -0.45] } },
      { title: 'The Easter battle and the Salient', time: '14 April–4 May', caption: 'German attacks break into the perimeter, but the defenders let the tanks through and stop the infantry behind them. A bulge is taken at Ras el Medauuar.', move: { dak: [-0.4, -0.2] }, arrows: [[-0.5, -0.45, -0.4, -0.2, 'B'], [0.0, 0.0, -0.35, -0.2, 'A']] },
      { title: '“The rats of Tobruk”', time: 'May–November', caption: 'Supplied by sea at night, the garrison holds for months under bombing and shelling and raids the besiegers. Fresh British, Polish and Czechoslovak troops replace most of the Australians.', move: { nav: [0.1, 0.5], pol: [0.35, -0.1] }, arrows: [[0.4, 0.8, 0.1, 0.5, 'A']] },
      { title: 'Relieved', time: '10 December 1941', caption: 'Operation Crusader drives Rommel back and ends the 241-day siege. Tobruk falls in a single day the following June.', move: { aus: [0.0, -0.6], dak: [-0.95, -0.7], ita: [0.0, -0.95] }, arrows: [[0.0, 0.0, 0.0, -0.6, 'A']] },
    ],
  },

  'torch-1942': {
    scaleKm: 900,
    features: [
      { type: 'water', poly: [[-1, 1], [1, 1], [1, 0.3], [0.2, 0.25], [-0.4, 0.3], [-0.6, 0.45]], label: 'Mediterranean' },
      { type: 'water', poly: [[-1, 0.55], [-0.75, 0.45], [-0.9, 0.1], [-1, -0.9]], label: 'Atlantic' },
      { type: 'town', at: [-0.83, 0.12], label: 'Casablanca' },
      { type: 'town', at: [-0.4, 0.27], label: 'Oran' },
      { type: 'town', at: [0.15, 0.25], label: 'Algiers' },
      { type: 'town', at: [0.85, 0.3], label: 'Tunis' },
    ],
    units: [
      u('wtf', 'A', 'Western Task Force (Patton)', 'ship', -0.98, 0.35),
      u('ctf', 'A', 'Centre Task Force', 'ship', -0.45, 0.4),
      u('etf', 'A', 'Eastern Task Force', 'ship', 0.15, 0.4),
      u('vmor', 'B', 'Vichy forces in Morocco', 'inf', -0.72, 0.0),
      u('valg', 'B', 'Vichy forces in Algeria', 'inf', -0.1, 0.15),
    ],
    phases: [
      { title: 'Three landings', time: '8 November 1942', caption: 'Over 100,000 Allied troops land at Casablanca, Oran and Algiers, the first large American operation in the European–African war.', move: { wtf: [-0.94, 0.2], ctf: [-0.4, 0.3], etf: [0.15, 0.27] }, arrows: [[-0.98, 0.35, -0.9, 0.2, 'A'], [-0.45, 0.4, -0.4, 0.3, 'A'], [0.15, 0.4, 0.15, 0.28, 'A']] },
      { title: 'Vichy resists', time: '8–10 November', caption: 'Vichy French forces fight, especially at Casablanca, where the battleship Jean Bart and French warships engage the US fleet, and at Oran. Algiers falls on the first day.', arrows: [[-0.85, 0.05, -0.9, 0.2, 'B']] },
      { title: 'The Darlan deal', time: '10–11 November', caption: 'Admiral Darlan, who happens to be in Algiers, orders a ceasefire. Germany occupies Vichy France in response and rushes troops into Tunisia.', broken: ['vmor', 'valg'] },
      { title: 'Race for Tunis', time: 'November–December 1942', caption: 'The Allies push east but are stopped short of Tunis by German and Italian troops flown in. The campaign lasts until May 1943.', move: { etf: [0.7, 0.25] }, arrows: [[0.15, 0.27, 0.7, 0.25, 'A']] },
    ],
  },

  'warsaw-uprising-1944': {
    scaleKm: 12,
    features: [
      { type: 'river', points: [[0.35, 1], [0.3, 0.3], [0.35, -0.3], [0.3, -1]], label: 'Vistula' },
      { type: 'town', at: [0.15, 0.25], label: 'Old Town' },
      { type: 'town', at: [-0.1, 0.0], label: 'City Centre' },
      { type: 'town', at: [-0.4, 0.05], label: 'Wola' },
      { type: 'town', at: [0.0, 0.7], label: 'Żoliborz' },
      { type: 'town', at: [0.0, -0.6], label: 'Mokotów' },
      { type: 'town', at: [0.7, 0.1], label: 'Praga (Red Army from mid-September)' },
    ],
    units: [
      u('ak', 'A', 'Home Army (Bór-Komorowski)', 'inf', -0.05, 0.05),
      u('akN', 'A', 'Old Town insurgents', 'inf', 0.15, 0.25),
      u('ger', 'B', 'German garrison & SS (von dem Bach)', 'inf', -0.75, 0.0),
      u('dir', 'B', 'Dirlewanger & Kaminski brigades', 'inf', -0.65, 0.2),
      u('lw', 'B', 'Luftwaffe & heavy artillery', 'air', -0.5, 0.75),
    ],
    phases: [
      { title: '“W” hour', time: '5 pm, 1 August 1944', caption: 'With the Red Army approaching, about 20,000–40,000 Home Army fighters, few of them well armed, rise against the German garrison. They take much of the city centre but not the Vistula bridges.', move: { ak: [-0.1, 0.0] } },
      { title: 'The Wola massacre', time: '5–7 August', caption: 'German reinforcements attack from the west. In Wola, SS and police units murder tens of thousands of civilians in a few days.', move: { dir: [-0.35, 0.1], ger: [-0.4, 0.0] }, arrows: [[-0.65, 0.2, -0.35, 0.1, 'B']] },
      { title: 'The Old Town falls', time: 'August–2 September', caption: 'The Old Town is pounded to rubble. Its defenders escape through the sewers to the city centre.', move: { ger: [0.1, 0.2], akN: [-0.05, 0.05] }, arrows: [[-0.4, 0.0, 0.1, 0.2, 'B'], [0.15, 0.25, -0.05, 0.05, 'A']], broken: ['akN'] },
      { title: 'Capitulation', time: '2 October 1944', caption: 'After 63 days, with the Soviets across the river doing little to help, the Home Army surrenders. About 150,000–200,000 civilians and some 16,000 insurgents have died. Hitler orders the city razed.', move: { ger: [-0.05, 0.0], lw: [-0.1, 0.3] }, arrows: [[-0.5, 0.75, -0.1, 0.1, 'B']], broken: ['ak'] },
    ],
  },
};
