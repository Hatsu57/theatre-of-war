// Tactical replays, part 10: major battles of 253–1854 added in v5. Same format as src/data/replays.js.
// Where the sources give little tactical detail (as for many ancient battles) the captions say so.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'edessa-260': {
    scaleKm: 40,
    features: [
      { type: 'town', at: [0.1, 0.3], label: 'Edessa' },
      { type: 'town', at: [0.05, -0.6], label: 'Carrhae' },
      { type: 'road', points: [[0.1, 0.3], [0.08, -0.15], [0.05, -0.6]] },
      { type: 'town', at: [-0.9, 0.6], label: 'To Samosata' },
    ],
    units: [
      u('val', 'B', 'Roman army (Valerian)', 'inf', -0.3, 0.45),
      u('rcav', 'B', 'Roman cavalry', 'cav', -0.5, 0.25),
      u('sh', 'A', 'Sasanian army (Shapur I)', 'cav', 0.3, -0.45),
      u('cat', 'A', 'Sasanian heavy cavalry', 'cav', 0.55, -0.25),
    ],
    phases: [
      { title: 'Shapur in Mesopotamia', time: 'Spring 260', caption: 'Shapur I besieges Edessa and Carrhae. Valerian marches to relieve them with an army weakened, the sources say, by plague.', move: { val: [-0.05, 0.3], sh: [0.15, -0.1] }, arrows: [[-0.3, 0.45, -0.05, 0.3, 'B']] },
      { title: 'The battle', time: '260', caption: 'Somewhere between Carrhae and Edessa the Roman army is defeated and surrounded. The ancient accounts give almost no detail of the fighting; Shapur’s own inscription claims an army of 70,000.', move: { sh: [0.0, 0.05], cat: [0.15, 0.25], rcav: [-0.25, 0.2] }, arrows: [[0.15, -0.1, 0.0, 0.1, 'A'], [0.55, -0.25, 0.15, 0.25, 'A']] },
      { title: 'An emperor captured', time: '260', caption: 'Valerian is taken prisoner, perhaps during negotiations: the first Roman emperor to be captured. He dies in captivity. Shapur’s rock reliefs at Naqsh-e Rostam show him kneeling before the king.', broken: ['val', 'rcav'] },
    ],
  },

  'emesa-272': {
    scaleKm: 10,
    features: [
      { type: 'town', at: [0.6, 0.1], label: 'Emesa' },
      { type: 'river', points: [[0.35, -1], [0.4, -0.3], [0.35, 0.4], [0.4, 1]], label: 'Orontes' },
      { type: 'town', at: [-0.9, -0.5], label: 'From Apamea' },
    ],
    units: [
      u('rcav', 'A', 'Roman cavalry (Dalmatian & Moorish)', 'cav', -0.45, 0.2),
      u('rinf', 'A', 'Roman legions & Palestinian club-men', 'inf', -0.55, -0.15),
      u('aur', 'A', 'Aurelian', 'cav', -0.75, 0.0),
      u('pcat', 'B', 'Palmyrene clibanarii', 'cav', 0.15, 0.15),
      u('parch', 'B', 'Palmyrene archers & infantry', 'arch', 0.25, -0.2),
    ],
    phases: [
      { title: 'Zenobia’s last field army', time: '272', caption: 'After defeat at Immae near Antioch, Zenobia’s general Zabdas makes a stand before Emesa with the Palmyrene heavy armoured cavalry and a large army.', move: { rcav: [-0.2, 0.2], rinf: [-0.3, -0.15] }, arrows: [[-0.45, 0.2, -0.2, 0.2, 'A']] },
      { title: 'The armoured charge', time: 'Battle', caption: 'Zosimus says the Roman cavalry gave way and fled before the clibanarii, who pursued them and lost their order.', move: { rcav: [-0.7, 0.35], pcat: [-0.45, 0.25] }, arrows: [[0.15, 0.15, -0.45, 0.25, 'B']] },
      { title: 'The infantry strikes', time: 'Battle', caption: 'The Roman infantry, among them men from Palestine with clubs and maces, turns on the scattered horsemen, whose armour protects them against swords but not against heavy blows.', move: { rinf: [-0.4, 0.1] }, arrows: [[-0.3, -0.15, -0.42, 0.18, 'A']], broken: ['pcat'] },
      { title: 'On to Palmyra', time: '272', caption: 'The Palmyrene army is routed. Aurelian marches across the desert to besiege Palmyra; Zenobia is captured trying to flee to Persia.', move: { aur: [0.5, 0.1], rinf: [0.3, 0.0], rcav: [0.4, 0.3], parch: [0.85, -0.2] }, arrows: [[-0.4, 0.1, 0.3, 0.0, 'A']], broken: ['parch'] },
    ],
  },

  'chrysopolis-324': {
    scaleKm: 12,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.25, 1], [-0.3, 0.3], [-0.2, -0.3], [-0.3, -1], [-1, -1]], label: 'Bosporus' },
      { type: 'town', at: [-0.65, 0.6], label: 'Byzantium' },
      { type: 'town', at: [-0.05, 0.1], label: 'Chrysopolis' },
      { type: 'town', at: [0.9, -0.5], label: 'To Nicomedia' },
      { type: 'hill', at: [0.35, 0.3], r: 0.18 },
    ],
    units: [
      u('con', 'A', 'Constantine’s army', 'inf', -0.1, 0.55),
      u('ccav', 'A', 'Constantine’s cavalry', 'cav', 0.05, 0.75),
      u('fleet', 'A', 'Crispus’s fleet', 'ship', -0.5, 0.2),
      u('lic', 'B', 'Licinius’s army', 'inf', 0.35, -0.1),
      u('lcav', 'B', 'Licinius’s cavalry', 'cav', 0.6, -0.3),
    ],
    phases: [
      { title: 'Crossing to Asia', time: 'September 324', caption: 'Crispus has destroyed Licinius’s fleet at the Hellespont. Constantine ferries his army across the Bosporus and lands near Chrysopolis.', move: { con: [0.0, 0.35], ccav: [0.15, 0.5] }, arrows: [[-0.5, 0.45, 0.0, 0.35, 'A']] },
      { title: 'Under the labarum', time: '18 September 324', caption: 'Licinius gives battle with a hastily gathered army. Constantine attacks with the Christian standard at the head of his men; the sources say little more of the fighting.', move: { con: [0.25, 0.05], ccav: [0.45, 0.15] }, arrows: [[0.0, 0.35, 0.3, 0.0, 'A'], [0.15, 0.5, 0.5, 0.1, 'A']] },
      { title: 'One emperor', time: '324', caption: 'Licinius’s army is routed with very heavy losses. He flees to Nicomedia and surrenders; he is executed the next year. Constantine is sole emperor and soon founds Constantinople on the site of Byzantium.', move: { lic: [0.8, -0.45], lcav: [0.95, -0.55] }, arrows: [[0.3, 0.0, 0.8, -0.45, 'A']], broken: ['lic', 'lcav'] },
    ],
  },

  'constantinople-626': {
    scaleKm: 14,
    features: [
      { type: 'water', poly: [[-0.35, 0.6], [0.76, 0.88], [0.76, 0.57], [0.2, 0.45], [-0.35, 0.5]], label: 'Golden Horn' },
      { type: 'water', poly: [[-1, -0.78], [1, -0.78], [1, -1], [-1, -1]], label: 'Sea of Marmara' },
      { type: 'water', poly: [[0.76, 1], [0.87, 1], [0.84, 0.4], [0.84, -0.78], [0.72, -0.78], [0.74, 0.55]], label: 'Bosporus' },
      { type: 'wall', points: [[-0.22, 0.52], [-0.2, 0.1], [-0.24, -0.3], [-0.22, -0.78]], label: 'Theodosian Land Walls' },
      { type: 'town', at: [0.4, 0.0], label: 'Constantinople' },
      { type: 'town', at: [0.93, -0.2], label: 'Persians at Chalcedon' },
      { type: 'town', at: [-0.25, 0.58], label: 'Blachernae' },
    ],
    units: [
      u('gar', 'A', 'Garrison (magister Bonus)', 'inf', -0.12, 0.0),
      u('fleet', 'A', 'Byzantine fleet', 'ship', 0.4, 0.55),
      u('avar', 'B', 'Avar khagan’s army', 'inf', -0.7, 0.0),
      u('acav', 'B', 'Avar cavalry', 'cav', -0.75, -0.45),
      u('slav', 'B', 'Slav monoxyla (dugout boats)', 'ship', -0.1, 0.62),
      u('pers', 'B', 'Persian army (Shahrbaraz)', 'inf', 0.93, -0.5),
    ],
    phases: [
      { title: 'Two empires at the walls', time: 'Late July 626', caption: 'With Heraclius campaigning far away in the east, an Avar–Slav host besieges the land walls while a Persian army camps across the Bosporus at Chalcedon. The city is defended by about 12,000 men, the patriarch Sergius and the magister Bonus.', move: { avar: [-0.4, 0.0], acav: [-0.45, -0.4] }, arrows: [[-0.7, 0.0, -0.35, 0.0, 'B']] },
      { title: 'Assault on the walls', time: 'Early August', caption: 'Siege towers and engines are brought up against the walls and assaults are thrown back. The Avars need the Persians across the strait, but the Byzantine fleet controls the water.', move: { avar: [-0.3, 0.05] }, arrows: [[-0.3, 0.05, -0.22, 0.05, 'B']] },
      { title: 'Massacre in the Golden Horn', time: '7 August 626', caption: 'Slav boats try to ferry Persian troops and attack the sea walls at Blachernae. The Byzantine ships destroy them in the Golden Horn and the land assault fails.', move: { slav: [0.0, 0.55], fleet: [0.05, 0.55] }, arrows: [[0.4, 0.55, 0.05, 0.55, 'A']], broken: ['slav'] },
      { title: 'The siege abandoned', time: 'August 626', caption: 'The khagan burns his siege engines and withdraws; the Persians leave too. The deliverance was credited to the Virgin, and the Akathist hymn has been linked with it ever since.', move: { avar: [-0.95, 0.1], acav: [-0.95, -0.4], pers: [0.93, -0.7] }, arrows: [[-0.3, 0.05, -0.95, 0.1, 'B']] },
    ],
  },

  'zab-750': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[-1, 0.2], [-0.4, 0.05], [0.1, 0.15], [0.6, -0.05], [1, 0.05]], label: 'Great Zab' },
      { type: 'road', points: [[-0.2, 0.2], [-0.2, -0.1]], label: 'Marwan’s bridge' },
      { type: 'town', at: [0.8, 0.75], label: 'To Mosul' },
    ],
    units: [
      u('ab', 'A', 'Abbasid infantry (Abdallah ibn Ali)', 'inf', 0.0, -0.45),
      u('abcav', 'A', 'Abbasid Khurasani horse', 'cav', 0.5, -0.5),
      u('um', 'B', 'Umayyad army (Marwan II)', 'inf', -0.2, 0.55),
      u('umcav', 'B', 'Umayyad Syrian cavalry', 'cav', 0.15, 0.6),
    ],
    phases: [
      { title: 'Marwan crosses', time: 'January 750', caption: 'The last Umayyad caliph, Marwan II, builds a bridge and crosses the Great Zab to attack the black-bannered Abbasid army.', move: { um: [-0.2, -0.05], umcav: [0.05, 0.0] }, arrows: [[-0.2, 0.55, -0.2, 0.0, 'B']] },
      { title: 'The spear hedge', time: 'Battle', caption: 'The Abbasid infantry kneels and sets its spears into a hedge. Charge after charge of Syrian cavalry breaks against it.', move: { umcav: [0.05, -0.3] }, arrows: [[0.05, 0.0, 0.03, -0.35, 'B']] },
      { title: 'Rout at the bridge', time: 'Battle', caption: 'The Abbasids advance and the Umayyad army breaks. Marwan has the bridge cut behind him and many fugitives drown in the river.', move: { ab: [-0.15, -0.05], abcav: [0.3, 0.0], um: [-0.25, 0.45], umcav: [0.1, 0.55] }, arrows: [[0.0, -0.45, -0.15, -0.05, 'A'], [0.5, -0.5, 0.3, 0.0, 'A']], broken: ['um', 'umcav'] },
      { title: 'The end of a dynasty', time: '750', caption: 'Marwan flees to Egypt and is killed in August. Most of the Umayyad family is massacred; one survivor, Abd al-Rahman, escapes to found the emirate of Córdoba. The Abbasids move the caliphate’s centre to Iraq.', move: { ab: [-0.2, 0.6], abcav: [0.6, 0.6] }, arrows: [[-0.15, -0.05, -0.2, 0.6, 'A']] },
    ],
  },

  'pliska-811': {
    scaleKm: 30,
    features: [
      { type: 'town', at: [0.4, 0.55], label: 'Pliska' },
      { type: 'ridge', points: [[-0.8, -0.2], [-0.3, -0.35], [0.2, -0.3], [0.8, -0.45]], label: 'Balkan mountains' },
      { type: 'wall', points: [[-0.25, -0.15], [-0.15, -0.45]], label: 'Bulgarian palisades' },
      { type: 'wall', points: [[-0.55, -0.25], [-0.5, -0.5]], label: 'Palisade' },
      { type: 'town', at: [-0.85, -0.85], label: 'To Adrianople' },
    ],
    units: [
      u('nik', 'B', 'Byzantine army (Nikephoros I)', 'inf', -0.7, -0.75),
      u('ncav', 'B', 'Tagmata cavalry', 'cav', -0.6, -0.65),
      u('kr', 'A', 'Bulgarian army (Krum)', 'inf', 0.6, 0.1),
      u('kcav', 'A', 'Bulgarian horsemen', 'cav', 0.0, 0.0),
    ],
    phases: [
      { title: 'Pliska burned', time: 'July 811', caption: 'Emperor Nikephoros I invades Bulgaria with a large army, takes and burns Krum’s capital Pliska, and rejects Krum’s offers of peace.', move: { nik: [0.3, 0.45], ncav: [0.45, 0.35], kr: [0.7, -0.1] }, arrows: [[-0.7, -0.75, 0.3, 0.45, 'B']] },
      { title: 'Into the pass', time: '24–25 July', caption: 'Marching back south through the mountains, the army enters a narrow pass. The Bulgarians block both ends with wooden palisades.', move: { nik: [-0.35, -0.3], ncav: [-0.3, -0.25] }, arrows: [[0.3, 0.45, -0.35, -0.3, 'B']] },
      { title: 'The night attack', time: 'Night, 26 July 811', caption: 'Bulgarians attack the trapped camp at dawn. Panic spreads; men drown in a river and burn in a fired moat while trying to break the palisades. Nikephoros is killed with much of his army.', move: { kcav: [-0.3, -0.2], kr: [-0.15, -0.3] }, arrows: [[0.0, 0.0, -0.3, -0.22, 'A'], [0.6, 0.1, -0.15, -0.3, 'A']], broken: ['nik', 'ncav'] },
      { title: 'A cup of the emperor’s skull', time: 'Aftermath', caption: 'Krum has the emperor’s skull lined with silver as a drinking cup. Nikephoros’s son Staurakios, gravely wounded, survives only a few months. It was one of Byzantium’s worst defeats.' },
    ],
  },

  'dorostolon-971': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[-1, 0.65], [-0.3, 0.6], [0.3, 0.68], [1, 0.62]], label: 'Danube' },
      { type: 'wall', points: [[-0.35, 0.58], [-0.4, 0.15], [0.0, 0.0], [0.35, 0.15], [0.35, 0.58]], label: 'Walls of Dorostolon' },
      { type: 'town', at: [0.0, 0.35], label: 'Dorostolon (Silistra)' },
    ],
    units: [
      u('rus', 'B', 'Rus’ army (Sviatoslav)', 'inf', 0.0, 0.25),
      u('jt', 'A', 'Byzantine army (John I Tzimiskes)', 'inf', 0.0, -0.55),
      u('cat', 'A', 'Byzantine kataphraktoi', 'cav', 0.45, -0.45),
      u('fleet', 'A', 'Byzantine fire-ships', 'ship', 0.6, 0.65),
    ],
    phases: [
      { title: 'Shut in', time: 'April 971', caption: 'After taking Preslav, John Tzimiskes besieges Sviatoslav of Kiev in Dorostolon. A Byzantine fleet carrying Greek fire closes the Danube behind the city.', move: { jt: [0.0, -0.3], fleet: [0.1, 0.66] }, arrows: [[0.6, 0.65, 0.15, 0.66, 'A']] },
      { title: 'Sorties', time: 'April–July', caption: 'For three months the Rus’ sally out on foot in great shield walls; the armoured Byzantine horsemen drive them back each time. Hunger grows in the city.', move: { rus: [0.0, -0.05] }, arrows: [[0.0, 0.25, 0.0, -0.1, 'B'], [0.45, -0.45, 0.1, -0.15, 'A']] },
      { title: 'The last battle', time: '21–22 July 971', caption: 'The Rus’ come out for a final battle. Tzimiskes feigns a retreat and outflanks them; a dust storm blows in the Rus’ faces, which the Byzantines credited to St Theodore. Sviatoslav is wounded.', move: { rus: [0.05, -0.25], cat: [0.3, -0.05] }, arrows: [[0.45, -0.45, 0.3, -0.05, 'A'], [0.0, -0.3, 0.05, -0.2, 'A']], broken: ['rus'] },
      { title: 'Terms', time: 'July 971', caption: 'Sviatoslav agrees to leave Bulgaria and never attack Byzantium again. On the way home he is ambushed and killed by the Pechenegs at the Dnieper rapids; eastern Bulgaria is annexed by the empire.', move: { rus: [0.0, 0.85] }, arrows: [[0.0, 0.25, 0.0, 0.85, 'B']] },
    ],
  },

  'kalka-1223': {
    scaleKm: 15,
    features: [
      { type: 'river', points: [[0.05, -1], [0.1, -0.3], [0.0, 0.3], [0.1, 1]], label: 'Kalka' },
      { type: 'hill', at: [-0.55, 0.4], r: 0.14, label: 'Kievan camp' },
      { type: 'town', at: [-0.9, -0.1], label: 'From the Dnieper' },
    ],
    units: [
      u('jebe', 'A', 'Mongols (Jebe & Subutai)', 'cav', 0.65, 0.1),
      u('mon2', 'A', 'Mongol flank', 'cav', 0.6, -0.5),
      u('cum', 'B', 'Cumans (Köten)', 'cav', -0.2, -0.3),
      u('gal', 'B', 'Galicians & Volhynians (Mstislav the Bold)', 'cav', -0.25, 0.05),
      u('kiev', 'B', 'Kievans (Mstislav Romanovich)', 'inf', -0.55, 0.4),
    ],
    phases: [
      { title: 'The feigned retreat', time: 'May 1223', caption: 'A Rus’–Cuman coalition crosses the Dnieper after a Mongol reconnaissance force. For about nine days the Mongols retreat, drawing the princes eastward and stretching out their columns.', move: { cum: [0.1, -0.25], gal: [0.1, 0.05], jebe: [0.75, 0.1] }, arrows: [[-0.2, -0.3, 0.1, -0.25, 'B'], [-0.25, 0.05, 0.1, 0.05, 'B']] },
      { title: 'Attack piecemeal', time: '31 May 1223', caption: 'At the Kalka, Mstislav the Bold and the Cumans cross and attack without waiting for the Kievans, who stay in their fortified camp.', move: { cum: [0.35, -0.25], gal: [0.35, 0.05] }, arrows: [[0.1, -0.25, 0.35, -0.25, 'B']] },
      { title: 'The Mongols turn', time: '31 May', caption: 'The Mongols turn and attack. The Cumans break and flee through the Rus’ ranks, throwing them into confusion; the princes’ army is cut down in the pursuit.', move: { jebe: [0.1, 0.0], mon2: [0.0, -0.35], cum: [-0.6, -0.35], gal: [-0.7, -0.05] }, arrows: [[0.65, 0.1, 0.1, 0.0, 'A'], [0.6, -0.5, 0.0, -0.35, 'A']], broken: ['cum', 'gal'] },
      { title: 'The Kievan camp', time: '31 May–2 June', caption: 'The Kievans hold their camp for three days, then surrender on a promise that no blood will be shed. The princes are crushed under boards on which the Mongols feast. The Mongols withdraw east, to return in 1237.', move: { jebe: [-0.4, 0.3], mon2: [-0.5, 0.15] }, arrows: [[0.1, 0.0, -0.45, 0.35, 'A']], broken: ['kiev'] },
    ],
  },

  'baghdad-1258': {
    scaleKm: 16,
    features: [
      { type: 'river', points: [[-0.2, 1], [-0.05, 0.4], [0.1, 0.0], [0.0, -0.45], [0.15, -1]], label: 'Tigris' },
      { type: 'wall', points: [[0.1, 0.55], [0.55, 0.45], [0.65, 0.0], [0.5, -0.4], [0.05, -0.45]], label: 'East walls (Ajami tower)' },
      { type: 'wall', points: [[-0.05, 0.4], [-0.45, 0.35], [-0.5, -0.1], [-0.1, -0.35]], label: 'West Baghdad walls' },
      { type: 'town', at: [0.3, 0.05], label: 'Baghdad (east, palaces)' },
      { type: 'town', at: [-0.25, 0.05], label: 'Karkh (west)' },
      { type: 'town', at: [-0.9, 0.6], label: 'Anbar dykes' },
    ],
    units: [
      u('hul', 'A', 'Hulagu’s main army', 'cav', 0.9, 0.1),
      u('kit', 'A', 'Kitbuqa', 'cav', 0.85, -0.6),
      u('bai', 'A', 'Baiju’s right wing (west bank)', 'cav', -0.85, 0.3),
      u('cat', 'A', 'Chinese engineers & catapults', 'art', 0.85, 0.35),
      u('ab', 'B', 'Abbasid army (Dawatdar)', 'cav', -0.6, 0.35),
      u('gar', 'B', 'Caliph al-Musta’sim & the garrison', 'fort', 0.3, 0.1),
    ],
    phases: [
      { title: 'The flood', time: '17 January 1258', caption: 'The Abbasid field army crosses to attack Baiju west of the Tigris. The Mongols break the dykes behind it and flood the plain; much of the army drowns or is cut down.', move: { ab: [-0.75, 0.55], bai: [-0.6, 0.3] }, arrows: [[-0.85, 0.3, -0.65, 0.45, 'A']], broken: ['ab'] },
      { title: 'The city surrounded', time: '22–29 January', caption: 'Mongol armies close in on both banks and build a palisade and ditch around the city. Pontoon bridges and boats are blocked to stop anyone escaping down the Tigris.', move: { hul: [0.8, 0.1], kit: [0.6, -0.55], bai: [-0.55, 0.0], cat: [0.75, 0.3] }, arrows: [[0.9, 0.1, 0.8, 0.1, 'A'], [-0.85, 0.3, -0.55, 0.0, 'A']] },
      { title: 'The eastern walls breached', time: '29 January–5 February', caption: 'Catapults and mangonels batter the east wall around the Ajami tower. By 5 February the Mongols hold the wall.', move: { hul: [0.6, 0.15], cat: [0.68, 0.2] }, arrows: [[0.75, 0.3, 0.6, 0.15, 'A']] },
      { title: 'The sack of Baghdad', time: '10–20 February 1258', caption: 'The caliph surrenders on 10 February. The city is sacked for days: estimates of the dead run from tens of thousands to the hundreds of thousands, and libraries including the House of Wisdom are destroyed. Al-Musta’sim is put to death, by tradition rolled in a carpet and trampled. The Abbasid caliphate of Baghdad is over.', move: { hul: [0.3, 0.1], kit: [0.25, -0.2], bai: [-0.25, 0.05] }, arrows: [[0.6, 0.15, 0.3, 0.1, 'A']], broken: ['gar'] },
    ],
  },

  'homs-1281': {
    scaleKm: 10,
    features: [
      { type: 'town', at: [-0.1, -0.85], label: 'Homs' },
      { type: 'river', points: [[-0.6, -1], [-0.55, -0.3], [-0.6, 0.4], [-0.5, 1]], label: 'Orontes' },
      { type: 'town', at: [0.8, 0.9], label: 'From Hama' },
    ],
    units: [
      u('mL', 'A', 'Mamluk left', 'cav', 0.45, -0.25),
      u('mC', 'A', 'Mamluk centre (Qalawun)', 'cav', 0.0, -0.35),
      u('mR', 'A', 'Mamluk right', 'cav', -0.4, -0.3),
      u('iR', 'B', 'Ilkhanid right (Georgians, Armenians)', 'cav', 0.45, 0.35),
      u('iC', 'B', 'Ilkhanid centre (Möngke Temür)', 'cav', 0.0, 0.4),
      u('iL', 'B', 'Ilkhanid left', 'cav', -0.4, 0.4),
    ],
    phases: [
      { title: 'Armies of Syria and Iran', time: '29 October 1281', caption: 'An Ilkhanid army under Möngke Temür, with Georgian, Armenian and other allies, meets Sultan Qalawun’s Mamluks north of Homs. Each side probably fielded several tens of thousands.', move: { iR: [0.4, 0.1], iC: [0.0, 0.15], iL: [-0.4, 0.15] }, arrows: [[0.45, 0.35, 0.4, 0.1, 'B']] },
      { title: 'The Mamluk left breaks', time: 'Battle', caption: 'The Ilkhanid right, with the Georgians and King Leo of Cilicia, routs the Mamluk left and chases it towards Homs and beyond.', move: { iR: [0.3, -0.85], mL: [0.25, -1.0] }, arrows: [[0.4, 0.1, 0.3, -0.85, 'B']], broken: ['mL'] },
      { title: 'The centre holds', time: 'Battle', caption: 'Qalawun’s centre and right hold firm and then attack. Möngke Temür is wounded and the Ilkhanid centre and left give way.', move: { mC: [0.0, 0.2], mR: [-0.35, 0.25] }, arrows: [[0.0, -0.35, 0.0, 0.15, 'A'], [-0.4, -0.3, -0.38, 0.2, 'A']], broken: ['iC', 'iL'] },
      { title: 'Retreat to the Euphrates', time: 'After the battle', caption: 'The victorious Ilkhanid right returns to find the battle lost and must retreat. The Ilkhanate’s army falls back across the Euphrates with heavy losses; Mamluk Syria is safe.', move: { iR: [0.8, 0.9], iC: [0.4, 0.95], iL: [0.0, 0.95] }, arrows: [[0.0, 0.2, 0.3, 0.7, 'A']] },
    ],
  },

  'acre-1291': {
    scaleKm: 2.5,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.45, 1], [-0.5, 0.2], [-0.25, -0.45], [0.2, -0.55], [1, -0.6], [1, -1], [-1, -1]], label: 'Mediterranean' },
      { type: 'wall', points: [[-0.45, 0.55], [-0.05, 0.6], [0.3, 0.45], [0.45, 0.05], [0.4, -0.5]], label: 'Double land walls' },
      { type: 'fort', at: [0.32, 0.42], label: 'Accursed Tower' },
      { type: 'fort', at: [0.42, 0.12], label: 'Tower of King Hugh / new tower' },
      { type: 'fort', at: [-0.3, -0.3], label: 'Templar fortress' },
      { type: 'town', at: [0.0, 0.1], label: 'Acre' },
    ],
    units: [
      u('ash', 'A', 'Mamluk army (al-Ashraf Khalil)', 'inf', 0.8, 0.55),
      u('eng', 'A', 'Mamluk siege engines', 'art', 0.75, 0.15),
      u('mine', 'A', 'Sappers', 'inf', 0.6, 0.3),
      u('tem', 'B', 'Templars', 'inf', 0.1, 0.5),
      u('hosp', 'B', 'Hospitallers', 'inf', 0.3, 0.3),
      u('cyp', 'B', 'King Henry II’s Cypriots & others', 'inf', 0.32, 0.0),
    ],
    phases: [
      { title: 'The last great crusader city', time: '6 April 1291', caption: 'Sultan al-Ashraf Khalil arrives with a huge army and around a hundred siege engines. Acre is defended by perhaps 15,000 men, the military orders among them, behind a double line of walls.', move: { ash: [0.65, 0.5], eng: [0.6, 0.15] }, arrows: [[0.6, 0.15, 0.42, 0.15, 'A'], [0.65, 0.5, 0.35, 0.42, 'A']] },
      { title: 'Mines and bombardment', time: 'April–May', caption: 'Engines pound the towers and sappers undermine them. A night sortie against the Mamluk camp fails. King Henry II arrives with reinforcements from Cyprus but negotiations go nowhere.', move: { mine: [0.45, 0.25] }, arrows: [[0.6, 0.3, 0.42, 0.2, 'A']] },
      { title: 'The general assault', time: '18 May 1291', caption: 'The Mamluks storm the breaches at the Accursed Tower. The defenders fight in the streets; the Master of the Temple is mortally wounded. Thousands try to escape by sea in the few ships available.', move: { ash: [0.15, 0.25], mine: [0.25, 0.15] }, arrows: [[0.45, 0.25, 0.15, 0.25, 'A']], broken: ['hosp', 'cyp'] },
      { title: 'The fall of the Temple', time: '28 May 1291', caption: 'The Templar fortress on the sea front holds out for ten more days until it is mined and collapses. Tyre, Sidon and the last Frankish strongholds are abandoned within weeks: the crusader states on the mainland are gone.', move: { ash: [-0.2, -0.2], tem: [-0.3, -0.3] }, arrows: [[0.15, 0.25, -0.25, -0.25, 'A']], broken: ['tem'] },
    ],
  },

  'rio-salado-1340': {
    scaleKm: 8,
    features: [
      { type: 'water', poly: [[-1, -0.65], [1, -0.5], [1, -1], [-1, -1]], label: 'Strait of Gibraltar' },
      { type: 'town', at: [0.5, -0.45], label: 'Tarifa' },
      { type: 'river', points: [[-0.35, 1], [-0.3, 0.3], [-0.2, -0.3], [-0.25, -0.65]], label: 'Salado' },
      { type: 'hill', at: [0.25, -0.1], r: 0.18, label: 'Marinid camp' },
    ],
    units: [
      u('cas', 'A', 'Castilians (Alfonso XI)', 'cav', -0.75, 0.0),
      u('por', 'A', 'Portuguese (Afonso IV)', 'cav', -0.7, 0.55),
      u('tar', 'A', 'Tarifa garrison', 'inf', 0.5, -0.45),
      u('mar', 'B', 'Marinids (Abu al-Hasan)', 'cav', 0.15, -0.05),
      u('gra', 'B', 'Granadans (Yusuf I)', 'cav', 0.1, 0.55),
    ],
    phases: [
      { title: 'Relief of Tarifa', time: 'October 1340', caption: 'The Marinid sultan Abu al-Hasan has crossed from Africa with a large army and, with Yusuf I of Granada, besieges Tarifa. Alfonso XI and his father-in-law Afonso IV of Portugal march to its relief.', move: { cas: [-0.45, 0.0], por: [-0.45, 0.55] }, arrows: [[-0.75, 0.0, -0.45, 0.0, 'A']] },
      { title: 'Across the Salado', time: '30 October 1340', caption: 'The Castilians force the crossings of the Salado. The Portuguese, with Castilian help, engage the Granadans to the north.', move: { cas: [-0.05, -0.05], por: [-0.1, 0.55] }, arrows: [[-0.45, 0.0, -0.05, -0.05, 'A'], [-0.45, 0.55, -0.1, 0.55, 'A']] },
      { title: 'The sally', time: 'Battle', caption: 'The Tarifa garrison sallies out and falls on the Marinid camp from behind. Attacked on two sides, the Marinid army breaks.', move: { tar: [0.3, -0.2] }, arrows: [[0.5, -0.45, 0.3, -0.15, 'A']], broken: ['mar'] },
      { title: 'The last African invasion', time: 'After the battle', caption: 'The Marinid and Granadan armies are routed and the sultan’s camp is plundered. No Moroccan army crosses into Iberia in force again; Algeciras falls to Castile in 1344.', move: { mar: [0.9, 0.2], gra: [0.6, 0.95] }, arrows: [[-0.1, 0.55, 0.6, 0.95, 'A'], [-0.05, -0.05, 0.6, 0.15, 'A']], broken: ['gra'] },
    ],
  },

  'otlukbeli-1473': {
    scaleKm: 12,
    features: [
      { type: 'hill', at: [-0.2, 0.55], r: 0.25, label: 'Otlukbeli heights' },
      { type: 'river', points: [[-1, -0.7], [-0.3, -0.6], [0.5, -0.75], [1, -0.7]], label: 'Upper Euphrates valley' },
      { type: 'town', at: [0.9, 0.4], label: 'To Erzincan' },
    ],
    units: [
      u('jan', 'A', 'Janissaries & guns (Mehmed II)', 'inf', -0.1, -0.3),
      u('ogun', 'A', 'Ottoman artillery', 'art', 0.05, -0.15),
      u('oL', 'A', 'Ottoman cavalry (Prince Mustafa)', 'cav', -0.55, -0.25),
      u('oR', 'A', 'Ottoman cavalry (Prince Bayezid)', 'cav', 0.35, -0.3),
      u('aq', 'B', 'Aq Qoyunlu army (Uzun Hasan)', 'cav', -0.1, 0.45),
      u('zey', 'B', 'Zeynel Bey', 'cav', -0.55, 0.4),
    ],
    phases: [
      { title: 'After Malatya', time: 'August 1473', caption: 'Days earlier, an Ottoman force under Has Murad Pasha has been destroyed on the Euphrates. Mehmed II now advances with the main army, arrayed with janissaries and guns in the centre.', move: { jan: [-0.1, -0.15] }, arrows: [[-0.1, -0.3, -0.1, -0.15, 'A']] },
      { title: 'The Turkmen charge', time: '11 August 1473', caption: 'Uzun Hasan’s Turkmen horsemen attack from the heights. Zeynel Bey, the Aq Qoyunlu ruler’s son, charges Prince Mustafa’s wing.', move: { zey: [-0.5, -0.05], aq: [-0.1, 0.15] }, arrows: [[-0.55, 0.4, -0.5, -0.1, 'B']] },
      { title: 'Guns and arquebuses', time: 'Battle', caption: 'Ottoman cannon and the janissaries’ firearms tear into the cavalry. Zeynel Bey is killed and the Turkmen attack falls apart.', move: { oL: [-0.45, 0.2], oR: [0.3, 0.2] }, arrows: [[0.05, -0.15, -0.1, 0.15, 'A'], [0.35, -0.3, 0.3, 0.2, 'A']], broken: ['zey', 'aq'] },
      { title: 'The east secured', time: 'After the battle', caption: 'Uzun Hasan flees. His alliance with Venice against the Ottomans comes to nothing and Ottoman control of eastern Anatolia is confirmed.', move: { aq: [0.6, 0.9], oL: [-0.2, 0.55] }, arrows: [[0.3, 0.2, 0.6, 0.8, 'A']] },
    ],
  },

  'rhodes-1480': {
    scaleKm: 3,
    features: [
      { type: 'water', poly: [[0.2, 1], [1, 1], [1, -1], [0.45, -1], [0.4, -0.2], [0.25, 0.35]], label: 'Aegean' },
      { type: 'wall', points: [[0.25, 0.4], [-0.15, 0.45], [-0.4, 0.15], [-0.35, -0.35], [0.0, -0.5], [0.4, -0.35]], label: 'Walls of Rhodes' },
      { type: 'fort', at: [0.6, 0.45], label: 'Tower of St Nicholas (mole)' },
      { type: 'town', at: [0.0, 0.0], label: 'Rhodes' },
      { type: 'town', at: [0.3, -0.3], label: 'Jewish quarter' },
    ],
    units: [
      u('kn', 'A', 'Knights & garrison (d’Aubusson)', 'inf', 0.05, 0.05),
      u('stn', 'A', 'St Nicholas garrison', 'fort', 0.6, 0.45),
      u('ot', 'B', 'Ottoman army (Mesih Pasha)', 'inf', -0.75, -0.5),
      u('ogun', 'B', 'Ottoman siege guns', 'art', -0.7, 0.1),
      u('ofl', 'B', 'Ottoman fleet', 'ship', 0.85, 0.0),
    ],
    phases: [
      { title: 'The landing', time: '23 May 1480', caption: 'An Ottoman fleet lands an army on Rhodes, home of the Knights Hospitaller. Grand Master Pierre d’Aubusson has strengthened the walls in expectation.', move: { ot: [-0.55, -0.45], ogun: [-0.55, 0.1] }, arrows: [[0.85, 0.0, 0.5, -0.6, 'B']] },
      { title: 'Tower of St Nicholas', time: 'June 1480', caption: 'Heavy guns batter the tower at the end of the harbour mole. Attacks by boat and over a floating bridge are thrown back with heavy losses.', move: { ofl: [0.75, 0.35] }, arrows: [[0.75, 0.35, 0.62, 0.45, 'B'], [-0.55, 0.1, 0.55, 0.45, 'B']] },
      { title: 'Assault on the Italian post', time: '27–28 July', caption: 'After weeks of bombardment of the walls by the Jewish quarter, the Ottomans storm the breach. They gain the wall, but the knights counterattack; d’Aubusson is wounded several times and the assault is beaten off with great slaughter.', move: { ot: [0.25, -0.3] }, arrows: [[-0.55, -0.45, 0.25, -0.33, 'B'], [0.05, 0.05, 0.25, -0.25, 'A']] },
      { title: 'The siege lifted', time: 'August 1480', caption: 'The Ottomans re-embark and leave. Mehmed II dies the next year. Suleiman takes Rhodes in 1522.', move: { ot: [-0.95, -0.8], ogun: [-0.95, 0.1] }, arrows: [[0.25, -0.3, -0.95, -0.8, 'B']], broken: ['ot'] },
    ],
  },

  'candia-1669': {
    scaleKm: 4,
    features: [
      { type: 'water', poly: [[-1, 0.55], [1, 0.5], [1, 1], [-1, 1]], label: 'Sea of Crete' },
      { type: 'wall', points: [[-0.7, 0.5], [-0.75, 0.0], [-0.45, -0.45], [0.0, -0.55], [0.45, -0.4], [0.7, 0.05], [0.65, 0.5]], label: 'Venetian bastions' },
      { type: 'fort', at: [-0.7, 0.35], label: 'Sant’Andrea bastion' },
      { type: 'fort', at: [0.68, 0.35], label: 'Sabbionera bastion' },
      { type: 'town', at: [0.0, 0.1], label: 'Candia (Heraklion)' },
    ],
    units: [
      u('ot', 'A', 'Ottoman army (Köprülü Fazıl Ahmed Pasha)', 'inf', -0.95, -0.2),
      u('osap', 'A', 'Ottoman sappers and trenches', 'inf', -0.85, 0.25),
      u('ogun', 'A', 'Ottoman batteries', 'art', 0.95, -0.2),
      u('ven', 'B', 'Venetian garrison (Morosini)', 'inf', 0.0, 0.0),
      { ...u('fr', 'B', 'French expedition (Beaufort)', 'inf', 0.2, 0.75), from: 2 },
    ],
    phases: [
      { title: 'A twenty-year siege', time: '1648–1667', caption: 'Ottoman troops have besieged Candia, Venice’s capital in Crete, since 1648. In 1667 Grand Vizier Köprülü Fazıl Ahmed Pasha arrives to finish it, with mines and trenches against the western bastions.', move: { osap: [-0.78, 0.3], ot: [-0.8, -0.1] }, arrows: [[-0.85, 0.25, -0.72, 0.35, 'A']] },
      { title: 'War underground', time: '1667–1669', caption: 'Mines and countermines are fired by the hundreds around the Sant’Andrea and Sabbionera bastions. Volunteers from across Christian Europe join the garrison.', move: { ogun: [0.8, -0.1] }, arrows: [[0.8, -0.1, 0.7, 0.3, 'A'], [-0.78, 0.3, -0.7, 0.35, 'A']] },
      { title: 'The French sortie', time: '25 June 1669', caption: 'A French relief force under the Duke of Beaufort makes a great sortie. A powder magazine explodes among the attackers, panic follows and Beaufort is killed. The French sail home in August.', move: { fr: [-0.55, 0.1] }, arrows: [[0.2, 0.75, -0.55, 0.05, 'B']], broken: ['fr'] },
      { title: 'Honourable surrender', time: '27 September 1669', caption: 'With barely a few thousand fit defenders left, Francesco Morosini surrenders on terms and the garrison sails away. Crete becomes Ottoman. The siege, among the longest in history, cost tens of thousands of lives on each side.', move: { ot: [-0.1, -0.1], osap: [-0.5, 0.2] }, arrows: [[-0.8, -0.1, -0.1, -0.1, 'A']], broken: ['ven'] },
    ],
  },

  'petrovaradin-1716': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[-1, 0.55], [-0.4, 0.45], [0.1, 0.55], [0.6, 0.35], [1, 0.45]], label: 'Danube' },
      { type: 'fort', at: [0.05, 0.3], label: 'Petrovaradin fortress' },
      { type: 'front', points: [[-0.55, 0.3], [-0.45, -0.05], [-0.05, -0.15], [0.35, -0.05], [0.55, 0.25]], label: 'Habsburg entrenched camp' },
      { type: 'town', at: [0.05, 0.75], label: 'Novi Sad (bridges)' },
    ],
    units: [
      u('hInf', 'A', 'Habsburg infantry', 'inf', 0.0, 0.0),
      u('hL', 'A', 'Habsburg cavalry (Pálffy), left', 'cav', -0.55, 0.05),
      u('hR', 'A', 'Habsburg cavalry, right', 'cav', 0.5, 0.05),
      u('eug', 'A', 'Prince Eugene', 'cav', 0.05, 0.15),
      u('jan', 'B', 'Janissaries in the trenches', 'inf', 0.0, -0.4),
      u('sip', 'B', 'Sipahi cavalry', 'cav', -0.5, -0.45),
      u('vz', 'B', 'Grand Vizier Silahdar Damat Ali Pasha', 'cav', 0.2, -0.8),
    ],
    phases: [
      { title: 'Siege works', time: 'Early August 1716', caption: 'A large Ottoman army under the grand vizier digs trenches towards Eugene’s fortified camp in front of Petrovaradin.', move: { jan: [0.0, -0.3] }, arrows: [[0.0, -0.4, 0.0, -0.25, 'B']] },
      { title: 'Eugene attacks', time: 'Morning, 5 August 1716', caption: 'Eugene attacks out of the camp at dawn. In the centre the janissaries throw back the imperial infantry.', move: { hInf: [0.0, -0.2], jan: [0.0, -0.1] }, arrows: [[0.0, 0.0, 0.0, -0.25, 'A'], [0.0, -0.3, 0.0, -0.1, 'B']] },
      { title: 'The cavalry wins', time: 'Battle', caption: 'Imperial cavalry on the left routs the Ottoman right and swings into the flank of the janissaries, while the infantry rallies and attacks again.', move: { hL: [-0.35, -0.45], hInf: [0.0, -0.35], sip: [-0.6, -0.8] }, arrows: [[-0.55, 0.05, -0.35, -0.45, 'A'], [-0.35, -0.45, -0.05, -0.4, 'A']], broken: ['sip', 'jan'] },
      { title: 'The vizier falls', time: 'Midday', caption: 'The grand vizier is mortally wounded and his army flees, leaving its camp and guns. Temesvár falls to Eugene that autumn and Belgrade the next year.', move: { hR: [0.4, -0.6], vz: [0.4, -0.95] }, arrows: [[0.5, 0.05, 0.4, -0.6, 'A']], broken: ['vz'] },
    ],
  },

  'belgrade-1717': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[-1, 0.2], [-0.4, 0.3], [0.0, 0.45]], label: 'Sava' },
      { type: 'river', points: [[-0.6, 1], [-0.1, 0.65], [0.0, 0.45], [0.5, 0.55], [1, 0.4]], label: 'Danube' },
      { type: 'fort', at: [-0.05, 0.35], label: 'Belgrade fortress' },
      { type: 'front', points: [[-0.55, 0.25], [-0.45, 0.0], [-0.05, -0.1], [0.35, 0.0], [0.5, 0.45]], label: 'Eugene’s lines' },
      { type: 'front', points: [[-0.6, -0.2], [-0.25, -0.45], [0.2, -0.45], [0.6, -0.2]], label: 'Ottoman relief army trenches' },
    ],
    units: [
      u('hab', 'A', 'Habsburg infantry', 'inf', -0.05, 0.0),
      u('hcav', 'A', 'Habsburg cavalry', 'cav', 0.35, 0.05),
      u('eug', 'A', 'Prince Eugene', 'cav', 0.1, 0.1),
      u('gar', 'B', 'Belgrade garrison', 'fort', -0.05, 0.35),
      u('rel', 'B', 'Ottoman relief army (Halil Pasha)', 'inf', 0.0, -0.6),
      u('ocav', 'B', 'Ottoman cavalry', 'cav', 0.5, -0.55),
    ],
    phases: [
      { title: 'Besiegers besieged', time: 'June–August 1717', caption: 'Eugene crosses the Danube and besieges Belgrade. A huge Ottoman relief army arrives and entrenches behind him; caught between the fortress and the relief army, with dysentery spreading, his position is desperate.', move: { rel: [0.0, -0.45], ocav: [0.5, -0.35] }, arrows: [[0.0, -0.6, 0.0, -0.45, 'B']] },
      { title: 'Attack in the fog', time: 'Before dawn, 16 August 1717', caption: 'Eugene decides to attack the relief army. His troops advance in thick fog, and part of the line loses its way.', move: { hab: [0.0, -0.3], hcav: [0.4, -0.25] }, arrows: [[-0.05, 0.0, 0.0, -0.3, 'A'], [0.35, 0.05, 0.4, -0.25, 'A']] },
      { title: 'The gap', time: 'Morning', caption: 'When the fog lifts, a gap has opened in the imperial line and the Ottomans pour into it. Eugene leads his second line into the breach and drives them back.', move: { eug: [0.1, -0.3], rel: [0.05, -0.3] }, arrows: [[0.1, 0.1, 0.1, -0.3, 'A'], [0.0, -0.45, 0.05, -0.32, 'B']] },
      { title: 'Belgrade falls', time: '16–22 August', caption: 'The relief army is routed and its camp taken. The garrison surrenders on 18 August and leaves on 22 August. The Peace of Passarowitz in 1718 gives Belgrade and northern Serbia to the Habsburgs.', move: { rel: [0.1, -0.95], ocav: [0.6, -0.95], hab: [0.05, -0.55] }, arrows: [[0.0, -0.3, 0.05, -0.55, 'A']], broken: ['rel', 'gar'] },
    ],
  },

  'nezib-1839': {
    scaleKm: 10,
    features: [
      { type: 'town', at: [0.1, 0.25], label: 'Nizip' },
      { type: 'ridge', points: [[-0.5, 0.35], [-0.1, 0.4], [0.35, 0.35]], label: 'Ottoman position' },
      { type: 'river', points: [[0.75, 1], [0.7, 0.0], [0.8, -1]], label: 'Towards the Euphrates' },
    ],
    units: [
      u('o', 'B', 'Ottoman army (Hafiz Osman Pasha)', 'inf', -0.1, 0.35),
      u('oart', 'B', 'Ottoman artillery', 'art', 0.1, 0.3),
      u('kurd', 'B', 'Irregular cavalry', 'cav', -0.55, 0.55),
      u('e', 'A', 'Egyptian army (Ibrahim Pasha)', 'inf', -0.1, -0.6),
      u('eart', 'A', 'Egyptian artillery', 'art', -0.2, -0.3),
      u('ecav', 'A', 'Egyptian cavalry', 'cav', 0.4, -0.55),
    ],
    phases: [
      { title: 'Advice ignored', time: 'June 1839', caption: 'The Ottoman army, with the Prussian Captain Helmuth von Moltke among its advisers, waits for the Egyptians at Nizip. Moltke urges a stronger position or an attack; Hafiz Pasha stays put.', move: { e: [-0.1, -0.4] } },
      { title: 'The flank march', time: '23 June', caption: 'Ibrahim Pasha marches round the Ottoman flank, forcing the army to turn its front to face him.', move: { e: [0.45, -0.1], ecav: [0.6, 0.15], eart: [0.3, -0.1] }, arrows: [[-0.1, -0.4, 0.45, -0.1, 'A']] },
      { title: 'The battle', time: '24 June 1839', caption: 'After an artillery duel in which the Egyptian guns get the better, the Ottoman army, which includes many recent and unwilling conscripts, falls apart. Much of it surrenders or deserts.', move: { e: [0.2, 0.2], ecav: [0.4, 0.45] }, arrows: [[0.3, -0.1, 0.12, 0.28, 'A'], [0.45, -0.1, 0.2, 0.2, 'A']], broken: ['o', 'oart', 'kurd'] },
      { title: 'A crisis for the Powers', time: 'June–July 1839', caption: 'Sultan Mahmud II dies before hearing the news and the Ottoman fleet defects to Egypt. The European powers intervene in 1840 and force Muhammad Ali to give up Syria.', move: { o: [-0.6, 0.9], oart: [-0.3, 0.9] } },
    ],
  },

  'sevastopol-1854': {
    scaleKm: 14,
    features: [
      { type: 'water', poly: [[-1, 0.4], [0.9, 0.42], [0.9, 0.55], [-1, 0.6]], label: 'Sevastopol harbour' },
      { type: 'water', poly: [[-1, 0.6], [-1, -1], [-0.85, -1], [-0.8, 0.0], [-0.7, 0.6]], label: 'Black Sea' },
      { type: 'town', at: [-0.15, 0.25], label: 'Sevastopol' },
      { type: 'fort', at: [0.25, 0.1], label: 'Malakoff' },
      { type: 'fort', at: [0.0, 0.0], label: 'Great Redan' },
      { type: 'fort', at: [-0.4, 0.0], label: 'Flagstaff bastion' },
      { type: 'town', at: [0.3, -0.85], label: 'Balaklava (British base)' },
      { type: 'town', at: [-0.7, -0.4], label: 'Kamiesch (French base)' },
      { type: 'town', at: [0.6, 0.15], label: 'Inkerman' },
    ],
    units: [
      u('fr', 'A', 'French army', 'inf', -0.45, -0.35),
      u('br', 'A', 'British army', 'inf', 0.05, -0.35),
      u('aart', 'A', 'Allied siege batteries', 'art', -0.15, -0.2),
      u('ot', 'A', 'Ottoman and Sardinian troops', 'inf', 0.4, -0.65),
      u('rgar', 'B', 'Russian garrison (Totleben’s defences)', 'fort', -0.1, 0.1),
      u('rf', 'B', 'Russian field army (Menshikov, Gorchakov)', 'inf', 0.85, -0.2),
    ],
    phases: [
      { title: 'The siege begins', time: 'October 1854', caption: 'After the Alma, the Allies march round to the south side of Sevastopol. Instead of attacking at once they open a siege, while the engineer Totleben throws up earthworks around the city. The first bombardment on 17 October fails.', move: { aart: [-0.15, -0.12] }, arrows: [[-0.15, -0.12, -0.1, 0.05, 'A']] },
      { title: 'Balaklava and Inkerman', time: '25 October and 5 November', caption: 'The Russian field army attacks the Allied flank and base: Balaklava, with the Charge of the Light Brigade, and the foggy soldiers’ battle of Inkerman. Both are beaten off. A terrible winter follows, with cholera and supply failure.', move: { rf: [0.55, -0.15] }, arrows: [[0.85, -0.2, 0.4, -0.75, 'B'], [0.85, -0.2, 0.55, 0.05, 'B']] },
      { title: 'Failed assaults', time: '18 June 1855', caption: 'French and British attacks on the Malakoff and the Redan are bloodily repulsed. Admiral Nakhimov is killed in July; in August the Russian field army is beaten on the Chernaya.', move: { fr: [0.1, -0.15], br: [0.0, -0.2] }, arrows: [[0.1, -0.15, 0.22, 0.05, 'A'], [0.0, -0.2, 0.0, -0.05, 'A']] },
      { title: '“J’y suis, j’y reste”', time: '8 September 1855', caption: 'After a huge bombardment, MacMahon’s French storm the Malakoff at midday and hold it; the British attack on the Redan fails. That night the Russians blow up their defences and cross to the north side on a floating bridge. The siege of nearly a year is over.', move: { fr: [0.25, 0.1], rgar: [-0.1, 0.75] }, arrows: [[0.1, -0.15, 0.25, 0.1, 'A'], [-0.1, 0.1, -0.1, 0.75, 'B']], broken: ['rgar'] },
    ],
  },
};
