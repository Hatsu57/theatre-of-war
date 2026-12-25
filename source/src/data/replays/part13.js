// Tactical replays, part 13: the battles of the Prophet's lifetime and of the first civil wars (624–680).
// No unit stands for the Prophet, his family or the Imams: bodies of men are named by their tribe, arm or
// officer. Positions follow the early accounts where these give them; the rest is a plausible reconstruction.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'badr-624': {
    scaleKm: 3,
    features: [
      { type: 'woods', at: [-0.05, 0.22], r: 0.09, label: 'Wells of Badr' },
      { type: 'hill', at: [-0.75, 0.62], r: 0.2, label: 'Near slope' },
      { type: 'hill', at: [0.62, -0.72], r: 0.26, label: 'Dune of al-Aqanqal' },
      { type: 'road', points: [[-0.95, 0.95], [-0.45, 0.45], [-0.2, 0.1], [-0.35, -0.4], [-0.5, -0.95]], label: 'Caravan road' },
    ],
    units: [
      u('emi', 'A', 'Emigrants from Mecca', 'inf', -0.2, 0.5),
      u('ans', 'A', 'Medinans (Aws and Khazraj)', 'inf', 0.12, 0.52),
      u('bow', 'A', 'Archers', 'arch', -0.45, 0.42),
      u('qc', 'B', 'Quraysh, centre', 'inf', 0.1, -0.62),
      u('qr', 'B', 'Makhzum and allies', 'inf', 0.45, -0.55),
      u('ql', 'B', 'Quraysh, left', 'inf', -0.25, -0.62),
      u('qh', 'B', 'Meccan horse', 'cav', 0.68, -0.4),
    ],
    phases: [
      { title: 'The wells', time: 'Night before 13 March', caption: 'Rain falls in the night. The Muslims, a little over three hundred, reach the wells first. On the advice of al-Hubab they hold the nearest well and stop up the others. The Meccans camp behind the dune, without water.', move: { emi: [-0.2, 0.36], ans: [0.12, 0.38], bow: [-0.42, 0.34] } },
      { title: 'Three against three', time: 'Morning', caption: 'Utba, his brother Shayba and his son al-Walid step out and ask for opponents of their own rank. Hamza, Ali and Ubayda go to meet them. All three Meccans are killed. Ubayda, badly wounded, dies on the way home.', move: { qc: [0.1, -0.3], ql: [-0.25, -0.32], qr: [0.42, -0.28], qh: [0.68, -0.18] }, arrows: [[0.0, 0.28, 0.02, 0.06, 'A'], [0.08, -0.22, 0.05, -0.02, 'B']] },
      { title: 'Close ranks', time: 'Late morning', caption: 'The Meccans attack in groups. The Muslims stand shoulder to shoulder, with orders to keep the enemy off with arrows and to draw swords only when he is close.', move: { qc: [0.08, 0.1], ql: [-0.24, 0.08], qr: [0.4, 0.1] }, arrows: [[0.1, -0.3, 0.08, 0.1, 'B'], [-0.25, -0.32, -0.24, 0.06, 'B']], melee: [['emi', 'ql'], ['ans', 'qc']] },
      { title: 'The advance', time: 'Noon', caption: 'The word is given to charge. Abu Jahl, the leader of the Meccans, is cut down among his own clan, and their line breaks.', move: { emi: [-0.2, 0.05], ans: [0.12, 0.05], bow: [-0.42, 0.1], ql: [-0.22, -0.15], qc: [0.12, -0.18], qr: [0.42, -0.12] }, arrows: [[-0.2, 0.3, -0.2, -0.05, 'A'], [0.12, 0.3, 0.12, -0.05, 'A']], broken: ['ql'], melee: [['ans', 'qc']] },
      { title: 'Flight to Mecca', time: 'Afternoon', caption: 'Mecca’s army streams away to the south. About seventy are dead and about seventy captured, among them the Prophet’s uncle al-Abbas. Fourteen Muslims have fallen.', move: { emi: [-0.15, -0.3], ans: [0.15, -0.32], qc: [0.0, -0.88], qr: [0.35, -0.9], ql: [-0.4, -0.88], qh: [0.8, -0.85] }, arrows: [[0.12, 0.0, 0.1, -0.4, 'A']], broken: ['ql', 'qc', 'qr', 'qh'] },
    ],
  },

  'uhud-625': {
    scaleKm: 3,
    features: [
      { type: 'ridge', points: [[-0.75, 0.85], [-0.2, 0.8], [0.3, 0.82], [0.9, 0.7]], label: 'Mount Uhud', rock: 'granite' },
      { type: 'hill', at: [-0.42, 0.02], r: 0.1, label: 'Aynayn, the Archers’ Hill' },
      { type: 'river', points: [[0.95, -0.1], [0.4, -0.22], [-0.1, -0.2], [-0.6, -0.15], [-0.95, 0.1]], label: 'Wadi Qanat', half: 0.006 },
      { type: 'road', points: [[0.05, -0.95], [0.05, -0.5], [0.0, 0.1]], label: 'To Medina' },
    ],
    units: [
      u('emi', 'A', 'Emigrants', 'inf', -0.12, 0.42),
      u('aws', 'A', 'Aws and Khazraj', 'inf', 0.22, 0.42),
      u('bow', 'A', 'Fifty archers (Abdallah ibn Jubayr)', 'arch', -0.42, 0.02),
      u('foot', 'B', 'Quraysh foot and standard', 'inf', 0.05, -0.42),
      u('foot2', 'B', 'Kinana and Ahabish allies', 'inf', 0.4, -0.45),
      u('kha', 'B', 'Horse, right (Khalid ibn al-Walid)', 'cav', -0.62, -0.45),
      u('ikr', 'B', 'Horse, left (Ikrima)', 'cav', 0.75, -0.38),
    ],
    phases: [
      { title: 'With the mountain behind', time: '23 March 625, morning', caption: 'About seven hundred Muslims form up below Mount Uhud, facing Medina. Fifty archers hold the small hill on the open flank, with orders not to leave it, whether they see victory or defeat.', move: { foot: [0.02, -0.12], foot2: [0.34, -0.14], kha: [-0.7, -0.25] } },
      { title: 'The standard-bearers', time: 'Morning', caption: 'Talha ibn Abi Talha, bearer of the Meccan standard, calls for a duel and is killed by Ali. His kinsmen take up the standard one after another and die beside it. Khalid’s horsemen try the flank and are turned back by arrows.', move: { emi: [-0.1, 0.12], aws: [0.24, 0.12], kha: [-0.62, -0.12] }, arrows: [[-0.7, -0.25, -0.56, -0.06, 'B'], [-0.42, 0.0, -0.58, -0.1, 'A']], melee: [['emi', 'foot'], ['aws', 'foot2']] },
      { title: 'The hill is left', time: 'Late morning', caption: 'The Meccans give way, and the Muslims reach their camp. Most of the archers think the day is won and run down to the spoils. Their commander stays with fewer than a dozen men.', move: { foot: [0.05, -0.62], foot2: [0.42, -0.62], emi: [-0.02, -0.38], aws: [0.32, -0.38], bow: [-0.25, -0.25], kha: [-0.8, -0.1], ikr: [0.85, -0.2] }, arrows: [[-0.1, 0.1, -0.02, -0.3, 'A'], [-0.4, 0.0, -0.26, -0.2, 'A']], broken: ['foot'] },
      { title: 'Khalid behind the line', time: 'Noon', caption: 'Khalid sees the empty hill, rides round it, kills the last archers and falls on the Muslims from behind. Ikrima follows from the other side, and the Meccan foot turns to fight again.', move: { kha: [-0.2, 0.02], ikr: [0.6, -0.05], foot: [0.0, -0.6], bow: [-0.3, -0.42], emi: [-0.05, -0.2], aws: [0.3, -0.22] }, arrows: [[-0.8, -0.1, -0.5, 0.2, 'B'], [-0.5, 0.2, -0.22, 0.05, 'B'], [0.85, -0.2, 0.6, -0.05, 'B']], broken: ['bow'], melee: [['kha', 'emi'], ['ikr', 'aws']] },
      { title: 'Up the mountain', time: 'Early afternoon', caption: 'Hamza is dead, struck by a javelin, and a cry says that the Prophet has been killed. He is wounded but alive. A few men, Ali among them, hold off attack after attack while he is brought up to a ravine in the mountain.', move: { emi: [-0.05, 0.62], aws: [0.3, 0.6], kha: [-0.05, 0.3], ikr: [0.45, 0.25], foot: [0.1, 0.12], foot2: [0.4, -0.1] }, arrows: [[-0.05, -0.1, -0.05, 0.5, 'A'], [-0.2, 0.05, -0.08, 0.35, 'B']], broken: ['aws'] },
      { title: 'A day for a day', time: 'Afternoon', caption: 'Abu Sufyan calls up the slope: a day for the day of Badr. Then the Meccans mount their camels and leave without attacking Medina. About seventy Muslims lie dead.', move: { foot: [0.05, -0.8], foot2: [0.4, -0.82], kha: [-0.5, -0.75], ikr: [0.75, -0.75] }, arrows: [[0.1, 0.1, 0.05, -0.65, 'B']] },
    ],
  },

  'khandaq-627': {
    scaleKm: 5,
    features: [
      { type: 'town', at: [0.12, -0.55], label: 'Medina' },
      { type: 'hill', at: [-0.12, -0.05], r: 0.14, label: 'Mount Sal’' },
      { type: 'front', points: [[-0.72, 0.02], [-0.45, 0.24], [-0.1, 0.33], [0.3, 0.3], [0.62, 0.12]], label: 'The trench', ditch: true },
      { type: 'ridge', points: [[0.88, 0.45], [0.86, 0.0], [0.88, -0.6]], label: 'Eastern lava field', rock: 'lava' },
      { type: 'ridge', points: [[-0.9, 0.2], [-0.9, -0.3], [-0.86, -0.75]], label: 'Western lava field', rock: 'lava' },
      { type: 'woods', at: [-0.45, -0.68], r: 0.14, label: 'Palm groves' },
      { type: 'fort', at: [0.5, -0.85], label: 'Banu Qurayza' },
    ],
    units: [
      u('mL', 'A', 'Emigrants', 'inf', -0.4, 0.08),
      u('mR', 'A', 'Medinans', 'inf', 0.28, 0.12),
      u('mB', 'A', 'Archers at the trench', 'arch', -0.06, 0.2),
      u('grd', 'A', 'Guard of the town', 'inf', 0.3, -0.38),
      u('qur', 'B', 'Quraysh and allies', 'inf', -0.4, 0.75),
      u('gha', 'B', 'Ghatafan (Uyayna ibn Hisn)', 'inf', 0.32, 0.78),
      u('sul', 'B', 'Sulaym and Asad', 'inf', 0.0, 0.85),
      u('amr', 'B', 'Riders of Amr ibn Abd Wudd', 'cav', -0.72, 0.6),
    ],
    phases: [
      { title: 'A trench across the plain', time: 'Before the siege', caption: 'Lava fields, groves and houses cover Medina on three sides. On the advice of Salman the Persian the open north is closed with a trench, dug in about six days, every ten men taking forty cubits.', move: { mL: [-0.4, 0.05] } },
      { title: 'The confederates arrive', time: '31 March 627', caption: 'Quraysh, Ghatafan, Asad and Sulaym come up, perhaps ten thousand in all, and stop in surprise before the ditch. Arabs have not met such a thing before. For weeks there is little but arrows.', move: { qur: [-0.38, 0.52], gha: [0.3, 0.56], sul: [-0.02, 0.62], amr: [-0.62, 0.42] }, arrows: [[-0.4, 0.75, -0.38, 0.55, 'B'], [0.32, 0.78, 0.3, 0.6, 'B']] },
      { title: 'Danger from the south', time: 'During the siege', caption: 'The Banu Qurayza, south of the town, break with the Muslims. Men have to be sent back to guard the houses. It is cold, food is short, and fear is great.', move: { grd: [0.36, -0.62] }, arrows: [[0.3, -0.38, 0.36, -0.6, 'A']] },
      { title: 'Ali and Amr', time: 'During the siege', caption: 'Amr ibn Abd Wudd and a few riders jump the trench where it is narrow. He calls for an opponent, and Ali goes out to him. Dust hides the two, until the cry “God is great” is heard. Amr is dead, and his companions flee back across the ditch.', move: { amr: [-0.5, 0.12], mL: [-0.34, 0.02] }, arrows: [[-0.62, 0.42, -0.5, 0.14, 'B'], [-0.32, 0.02, -0.44, 0.08, 'A']], melee: [['mL', 'amr']] },
      { title: 'Mistrust', time: 'Third week', caption: 'Nu’aym ibn Mas’ud, who has secretly become a Muslim, goes from camp to camp and makes the Quraysh and the Qurayza suspect each other. The common attack never comes.', move: { amr: [-0.7, 0.62] }, arrows: [[-0.5, 0.14, -0.68, 0.55, 'B']], broken: ['amr'] },
      { title: 'The wind', time: 'About 14 April', caption: 'On a night of bitter wind tents fall and fires go out. Abu Sufyan mounts his camel and orders the march home. By morning the plain is empty. The Prophet says: from now on we shall march against them, not they against us.', move: { qur: [-0.45, 0.92], gha: [0.55, 0.92], sul: [0.05, 0.95], amr: [-0.85, 0.9], mL: [-0.4, 0.05] }, arrows: [[-0.38, 0.55, -0.45, 0.88, 'B'], [0.3, 0.6, 0.55, 0.88, 'B']], broken: ['qur', 'gha', 'sul', 'amr'] },
    ],
  },

  'khaybar-628': {
    scaleKm: 6,
    features: [
      { type: 'fort', at: [0.42, 0.42], label: 'Na’im' },
      { type: 'fort', at: [0.12, 0.62], label: 'al-Sa’b' },
      { type: 'fort', at: [-0.08, 0.2], label: 'al-Shiqq' },
      { type: 'fort', at: [-0.42, -0.12], label: 'al-Qamus' },
      { type: 'fort', at: [-0.62, -0.6], label: 'al-Watih' },
      { type: 'woods', at: [0.2, 0.05], r: 0.13, label: 'Palm groves' },
      { type: 'woods', at: [-0.2, -0.5], r: 0.13 },
      { type: 'ridge', points: [[-0.95, 0.35], [-0.6, 0.45], [-0.3, 0.75]], label: 'Lava field', rock: 'lava' },
      { type: 'road', points: [[0.95, -0.9], [0.75, -0.2], [0.7, 0.35], [0.9, 0.9]], label: 'To Medina' },
    ],
    units: [
      u('emi', 'A', 'Emigrants', 'inf', 0.78, 0.3),
      u('ans', 'A', 'Medinans', 'inf', 0.78, 0.05),
      u('bow', 'A', 'Archers', 'arch', 0.78, 0.52),
      u('hor', 'A', 'Horsemen', 'cav', 0.85, -0.25),
      u('nat', 'B', 'Men of al-Natat', 'inf', 0.3, 0.44),
      u('shi', 'B', 'Men of al-Shiqq', 'arch', -0.08, 0.36),
      u('mar', 'B', 'Men of al-Qamus (Marhab)', 'inf', -0.4, 0.04),
      u('kat', 'B', 'Men of al-Katiba', 'arch', -0.55, -0.45),
    ],
    phases: [
      { title: 'Dawn over the oasis', time: 'Early summer 628', caption: 'After a night march the Muslims stand between Khaybar and its allies of Ghatafan. Farmers on the way to their fields see them and run back to the strongholds.', move: { hor: [0.82, 0.78] }, arrows: [[0.85, -0.25, 0.84, 0.7, 'A']] },
      { title: 'Na’im', time: 'First days', caption: 'The strongholds stand apart, and are attacked one at a time. Na’im falls after days of arrows and sorties. A millstone thrown from its wall kills Mahmud ibn Maslama.', move: { emi: [0.56, 0.36], bow: [0.6, 0.55], ans: [0.62, 0.15] }, arrows: [[0.78, 0.3, 0.55, 0.38, 'A']], melee: [['emi', 'nat']] },
      { title: 'Food and engines', time: 'Following days', caption: 'The fort of al-Sa’b opens its stores to the hungry besiegers, and siege gear is found as well. The defenders fall back from al-Natat to al-Shiqq, and then to al-Qamus.', move: { nat: [-0.22, 0.0], emi: [0.16, 0.42], ans: [0.14, 0.2], bow: [0.32, 0.55], shi: [-0.3, 0.16] }, arrows: [[0.3, 0.44, -0.18, 0.05, 'B'], [0.56, 0.36, 0.2, 0.42, 'A']], broken: ['nat'] },
      { title: 'Al-Qamus holds', time: 'Second week', caption: 'Al-Qamus stands on a rock. Abu Bakr leads one attack and Umar another, and both come back without success. That evening the Prophet says that tomorrow he will give the standard to a man who loves God and His Messenger, and whom they love.', move: { ans: [-0.14, -0.16], emi: [-0.02, 0.05], bow: [0.08, 0.22] }, arrows: [[0.14, 0.2, -0.12, -0.12, 'A']], melee: [['ans', 'mar']] },
      { title: 'The standard is given to Ali', time: 'The next morning', caption: 'Ali, cured of an eye inflammation, takes the standard. Marhab, the champion of the fort, comes out with a verse on his lips and is killed; most sources say by Ali, Ibn Ishaq says by Muhammad ibn Maslama. The fort is taken.', move: { emi: [-0.28, -0.06], mar: [-0.56, 0.0], nat: [-0.62, -0.3], shi: [-0.7, -0.2], ans: [-0.24, -0.24] }, arrows: [[-0.02, 0.05, -0.3, -0.05, 'A']], broken: ['mar'], melee: [['emi', 'mar']] },
      { title: 'Half of the harvest', time: 'After about a month', caption: 'Al-Watih and al-Sulalim surrender on terms. The people of Khaybar keep their groves and give half of the crop. Fadak, to the east, submits without a blow.', move: { ans: [-0.42, -0.6], hor: [-0.1, -0.75], bow: [-0.2, -0.32] }, arrows: [[-0.24, -0.24, -0.4, -0.52, 'A']], broken: ['kat', 'mar', 'nat', 'shi'] },
    ],
  },

  'mutah-629': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [-0.2, -0.45], label: 'Mu’tah' },
      { type: 'town', at: [0.5, 0.82], label: 'Musharif' },
      { type: 'road', points: [[0.35, -0.95], [0.2, -0.4], [0.3, 0.3], [0.45, 0.95]], label: 'King’s Highway' },
      { type: 'hill', at: [-0.72, 0.2], r: 0.16 },
    ],
    units: [
      u('mc', 'A', 'Muslim centre', 'inf', 0.28, 0.1),
      u('mr', 'A', 'Right wing (Qutba ibn Qatada)', 'inf', 0.58, 0.05),
      u('ml', 'A', 'Left wing (Ubaya ibn Malik)', 'inf', -0.02, 0.08),
      u('rom', 'B', 'Roman infantry', 'inf', 0.25, 0.75),
      u('rcv', 'B', 'Roman horse', 'cav', -0.2, 0.78),
      u('gha', 'B', 'Arab lancers of Lakhm, Judham and Bali', 'cav', 0.68, 0.72),
    ],
    phases: [
      { title: 'Three thousand from Medina', time: 'September 629', caption: 'At Ma’an the Muslims hear that a great force is waiting. Abdallah ibn Rawaha persuades them to go on. Near Musharif they see the Roman and Arab army, and fall back towards the village of Mu’tah.', move: { mc: [0.12, -0.22], mr: [0.42, -0.25], ml: [-0.18, -0.2] }, arrows: [[0.28, 0.1, 0.12, -0.16, 'A']] },
      { title: 'Zayd falls', time: 'The battle', caption: 'The armies meet. Zayd ibn Haritha carries the standard into the enemy’s spears and is killed.', move: { rom: [0.12, 0.08], rcv: [-0.25, 0.12], gha: [0.48, 0.08] }, arrows: [[0.25, 0.75, 0.12, 0.12, 'B'], [0.68, 0.72, 0.48, 0.12, 'B']], melee: [['mc', 'rom'], ['mr', 'gha']] },
      { title: 'Ja’far', time: 'The battle', caption: 'Ja’far ibn Abi Talib takes the standard, leaves his horse and fights on foot. When his right hand is cut off he holds it with the left, and then with both arms, until he falls. Some fifty wounds are counted on him.', move: { rcv: [-0.42, -0.12] }, arrows: [[-0.25, 0.12, -0.4, -0.08, 'B']], melee: [['mc', 'rom'], ['ml', 'rcv']] },
      { title: 'The third commander', time: 'The battle', caption: 'Abdallah ibn Rawaha dies too, and the Muslims begin to scatter. Thabit ibn Aqram lifts the standard and gives it to Khalid ibn al-Walid.', move: { ml: [-0.12, -0.4], mr: [0.44, -0.42], mc: [0.14, -0.36], rom: [0.13, -0.08] }, arrows: [[0.12, 0.05, 0.13, -0.12, 'B']], broken: ['ml'], melee: [['mc', 'rom']] },
      { title: 'Khalid brings them out', time: 'Evening and next day', caption: 'Khalid gathers the army and draws it off to the south. Later tradition says that he changed the wings round, so that the enemy thought of reinforcements. The Romans do not follow. In Medina some call the men runaways; the Prophet says that they will return to the fight.', move: { mc: [0.3, -0.82], mr: [0.55, -0.78], ml: [0.05, -0.85], rom: [0.12, 0.05], rcv: [-0.3, 0.08], gha: [0.5, 0.1] }, arrows: [[0.14, -0.4, 0.28, -0.75, 'A']] },
    ],
  },

  'mecca-630': {
    scaleKm: 5,
    features: [
      { type: 'town', at: [0.0, -0.05], label: 'Mecca' },
      { type: 'ridge', points: [[-0.35, 0.55], [-0.42, 0.1], [-0.35, -0.35]], label: 'Mount Qu’ayqi’an', rock: 'granite', high: 0.6 },
      { type: 'ridge', points: [[0.35, 0.3], [0.38, -0.05], [0.3, -0.28]], label: 'Mount Abu Qubays', rock: 'granite', high: 0.6 },
      { type: 'hill', at: [0.36, -0.5], r: 0.14, label: 'al-Khandama' },
      { type: 'road', points: [[-0.85, 0.95], [-0.3, 0.8], [0.02, 0.55], [0.0, 0.1]], label: 'Upper road (Kada)' },
      { type: 'road', points: [[0.0, -0.2], [-0.05, -0.55], [-0.4, -0.9]], label: 'Lower road' },
      { type: 'road', points: [[-0.95, 0.15], [-0.6, 0.0], [-0.2, -0.05]] },
    ],
    units: [
      u('zub', 'A', 'Left column (al-Zubayr)', 'cav', -0.55, 0.85),
      u('ubd', 'A', 'Foot (Abu Ubayda)', 'inf', -0.25, 0.88),
      u('ans', 'A', 'Medinans', 'inf', -0.85, 0.7),
      u('kha', 'A', 'Right column (Khalid ibn al-Walid)', 'cav', -0.85, -0.55),
      u('trb', 'A', 'Aslam, Ghifar, Juhayna and other tribes', 'inf', -0.88, -0.8),
      u('ikr', 'B', 'Men of Ikrima, Safwan and Suhayl', 'inf', 0.12, -0.5),
    ],
    phases: [
      { title: 'Ten thousand fires', time: 'Night, January 630', caption: 'At Marr al-Zahran every man lights a fire. Abu Sufyan comes out to look, is brought to the Prophet by al-Abbas, and accepts Islam. He goes home with a promise: whoever closes his door is safe.', move: { zub: [-0.42, 0.82] } },
      { title: 'Four roads', time: '11 January 630, morning', caption: 'The army divides. Al-Zubayr enters by the upper road, Abu Ubayda’s foot beside him, the Medinans from the west, Khalid with the tribes from the south. All have orders to fight only if they are attacked.', move: { zub: [-0.02, 0.58], ubd: [0.1, 0.8], ans: [-0.62, 0.02], kha: [-0.32, -0.78], trb: [-0.55, -0.92] }, arrows: [[-0.42, 0.82, -0.05, 0.62, 'A'], [-0.85, -0.55, -0.36, -0.76, 'A']] },
      { title: 'A day of mercy', time: 'Morning', caption: 'Sa’d ibn Ubada, with the standard of the Medinans, shouts that today is a day of slaughter. The standard is taken from him. Shia sources say that it was given to Ali, others name al-Zubayr or Sa’d’s son Qays.', move: { ans: [-0.5, 0.0] } },
      { title: 'Al-Khandama', time: 'Morning', caption: 'In the south Ikrima, Safwan and Suhayl have gathered men who shoot at Khalid’s column. He charges. Twelve or more Meccans and two or three Muslims are killed before the rest run for their houses.', move: { kha: [-0.1, -0.52], trb: [-0.3, -0.75], ikr: [0.14, -0.48] }, arrows: [[-0.32, -0.78, -0.12, -0.55, 'A']], melee: [['kha', 'ikr']] },
      { title: 'Truth has come', time: 'Noon', caption: 'The columns meet at the sanctuary. The idols are thrown down, and Bilal calls to prayer from the roof of the Ka’ba. To the people of Mecca the Prophet says: “Go, for you are free.”', move: { ikr: [0.6, -0.8], kha: [-0.12, -0.36], zub: [0.02, 0.32], ubd: [0.08, 0.58], ans: [-0.3, -0.06] }, arrows: [[-0.02, 0.55, 0.0, 0.3, 'A'], [-0.1, -0.5, -0.08, -0.34, 'A']], broken: ['ikr'] },
    ],
  },

  'hunayn-630': {
    scaleKm: 4,
    features: [
      { type: 'ridge', points: [[-0.9, 0.5], [-0.4, 0.42], [0.1, 0.45], [0.55, 0.35], [0.9, 0.45]], label: 'Northern slopes', rock: 'granite', high: 0.6 },
      { type: 'ridge', points: [[-0.9, -0.42], [-0.4, -0.45], [0.1, -0.38], [0.55, -0.48], [0.9, -0.4]], label: 'Southern slopes', rock: 'granite', high: 0.6 },
      { type: 'road', points: [[-0.95, 0.0], [-0.4, 0.05], [0.1, 0.0], [0.6, -0.05], [0.95, 0.05]], label: 'Valley of Hunayn' },
    ],
    units: [
      u('sul', 'A', 'Vanguard: Banu Sulaym (Khalid ibn al-Walid)', 'cav', -0.5, 0.05),
      u('emi', 'A', 'Emigrants and Medinans', 'inf', -0.75, 0.04),
      u('mec', 'A', 'Two thousand Meccans', 'inf', -0.92, 0.0),
      u('mal', 'B', 'Hawazin (Malik ibn Awf)', 'cav', 0.55, -0.02),
      u('hawN', 'B', 'Hawazin in the northern ravines', 'arch', 0.1, 0.32),
      u('hawS', 'B', 'Thaqif in the southern ravines', 'arch', 0.05, -0.28),
      u('cmp', 'B', 'Families, herds and guard', 'inf', 0.88, 0.02),
    ],
    phases: [
      { title: 'Down into the valley', time: 'Before dawn, about 31 January', caption: 'Twelve thousand men, more than ever before, ride down in the half-dark. One of them has said that they will not be beaten today for want of numbers. On both sides the Hawazin lie hidden.', move: { sul: [0.02, 0.02], emi: [-0.35, 0.05], mec: [-0.65, 0.03] }, arrows: [[-0.5, 0.05, -0.05, 0.02, 'A']] },
      { title: 'The ambush', time: 'First light', caption: 'Arrows and stones come down from the ravines, and Malik’s horsemen charge up the valley. The Banu Sulaym turn and gallop back into the men behind them. The whole column breaks.', move: { mal: [0.2, 0.0], hawN: [-0.05, 0.2], hawS: [-0.08, -0.18], sul: [-0.6, 0.18], mec: [-0.92, -0.1] }, arrows: [[0.55, -0.02, 0.22, 0.0, 'B'], [0.02, 0.02, -0.5, 0.16, 'A']], broken: ['sul', 'mec'], melee: [['emi', 'mal']] },
      { title: 'Those who stayed', time: 'Early morning', caption: 'The Prophet stays where he is, with a handful of men. Al-Mufid names nine of his family, with Ali fighting in front; Ibn Ishaq’s list has Abu Bakr and Umar as well. Al-Abbas, whose voice carries far, calls back the men of the pledge.', move: { emi: [-0.42, 0.04], mal: [-0.12, 0.02] }, arrows: [[0.2, 0.0, -0.08, 0.02, 'B']], melee: [['emi', 'mal']] },
      { title: 'The oven is hot', time: 'Morning', caption: 'First a hundred men come back, then hundreds. Abu Jarwal, who carries the black flag on a red camel, is killed by Ali, and the Hawazin begin to give way.', move: { emi: [-0.2, 0.04], sul: [-0.32, 0.2], mec: [-0.52, -0.1], mal: [0.12, 0.0] }, arrows: [[-0.6, 0.18, -0.34, 0.2, 'A'], [-0.42, 0.04, -0.2, 0.04, 'A']], melee: [['emi', 'mal'], ['sul', 'hawN']] },
      { title: 'The camp is taken', time: 'Midday', caption: 'The Hawazin flee, some to Awtas and Nakhla, Malik to Ta’if. Their camp falls, with about six thousand women and children, herds and silver. The captives are later given back.', move: { emi: [0.4, 0.0], sul: [0.45, 0.16], mec: [0.1, -0.05], mal: [0.88, -0.25], hawN: [0.72, 0.22], hawS: [0.62, -0.3] }, arrows: [[-0.2, 0.04, 0.38, 0.0, 'A']], broken: ['mal', 'hawN', 'hawS', 'cmp'] },
    ],
  },

  'taif-630': {
    scaleKm: 2,
    features: [
      { type: 'town', at: [0.35, 0.3], label: 'Ta’if' },
      { type: 'wall', points: [[-0.1, 0.9], [-0.12, 0.35], [-0.02, 0.0], [0.3, -0.12], [0.9, -0.1]], label: 'Wall of the Thaqif' },
      { type: 'woods', at: [-0.7, 0.55], r: 0.16, label: 'Vineyards' },
      { type: 'woods', at: [0.65, -0.62], r: 0.14 },
      { type: 'road', points: [[-0.95, -0.75], [-0.5, -0.4], [-0.08, 0.02]], label: 'To Mecca' },
    ],
    units: [
      u('emi', 'A', 'Emigrants', 'inf', -0.55, 0.0),
      u('ans', 'A', 'Medinans', 'inf', -0.2, -0.5),
      u('bow', 'A', 'Archers', 'arch', -0.45, -0.25),
      u('eng', 'A', 'Stone-thrower', 'art', -0.62, -0.3),
      u('tha', 'B', 'Thaqif on the wall', 'arch', -0.02, 0.35),
      u('haw', 'B', 'Hawazin fugitives', 'inf', 0.3, 0.02),
    ],
    phases: [
      { title: 'Too near the wall', time: 'February 630', caption: 'The army of Hunayn comes up to the town, where a year’s food has been stored. The first camp lies within reach of the archers on the wall, and men are hit in their tents.', move: { emi: [-0.36, 0.1], ans: [-0.05, -0.36] }, arrows: [[-0.04, 0.3, -0.3, 0.12, 'B']] },
      { title: 'The camp moves back', time: 'Following days', caption: 'The besiegers draw back out of range. Ali is sent with horsemen against the shrines and the tribes of the country around. A stone-thrower is set up; al-Waqidi gives the idea to Salman the Persian.', move: { emi: [-0.62, 0.1], ans: [-0.2, -0.62], bow: [-0.42, -0.18] }, arrows: [[-0.36, 0.1, -0.58, 0.1, 'A']] },
      { title: 'Red-hot iron', time: 'Second week', caption: 'Men go forward under a roof of cowhide to dig at the wall. The Thaqif throw down heated iron. The roof burns, and those who run out from under it are shot.', move: { ans: [-0.16, -0.14], bow: [-0.36, -0.1] }, arrows: [[-0.2, -0.62, -0.16, -0.2, 'A'], [0.0, 0.1, -0.12, -0.08, 'B']], melee: [['ans', 'haw']] },
      { title: 'Vines and slaves', time: 'Second and third week', caption: 'The Prophet threatens the vineyards, and stops when their owners plead. A herald promises freedom to every slave who comes out. Some twenty come over the wall, one of them on a pulley.', move: { ans: [-0.25, -0.55], bow: [-0.45, -0.25] }, arrows: [[-0.16, -0.14, -0.24, -0.5, 'A']], broken: ['ans'] },
      { title: 'A fox in its hole', time: 'After some weeks', caption: 'Nawfal ibn Mu’awiya says that a fox in its hole can be caught by waiting, and does no harm if it is left. The army goes. Asked to curse the town, the Prophet prays that God may guide it. Within about a year the Thaqif accept Islam.', move: { emi: [-0.88, -0.45], ans: [-0.55, -0.85], bow: [-0.8, -0.72], eng: [-0.9, -0.88] }, arrows: [[-0.6, 0.05, -0.85, -0.4, 'A']] },
    ],
  },

  'camel-656': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [0.62, 0.62], label: 'Basra' },
      { type: 'town', at: [0.0, 0.88], label: 'al-Khurayba' },
      { type: 'road', points: [[-0.95, -0.85], [-0.3, -0.35], [0.2, 0.2], [0.55, 0.55]], label: 'To Kufa' },
    ],
    units: [
      u('ash', 'A', 'Right wing (Malik al-Ashtar)', 'cav', 0.4, -0.6),
      u('kuf', 'A', 'Men of Kufa', 'inf', 0.0, -0.62),
      u('amm', 'A', 'Left wing (Ammar ibn Yasir)', 'cav', -0.42, -0.6),
      u('med', 'A', 'Medinans and companions', 'inf', 0.0, -0.82),
      u('cam', 'B', 'Dabba and Azd around the camel', 'inf', 0.0, 0.42),
      u('tal', 'B', 'Right wing of Basra', 'cav', -0.45, 0.4),
      u('zub', 'B', 'Left wing of Basra', 'cav', 0.42, 0.38),
      u('bow', 'B', 'Archers of Basra', 'arch', 0.02, 0.25),
    ],
    phases: [
      { title: 'Three days of talk', time: 'Early December 656', caption: 'Two armies of Muslims camp opposite each other, full of kinsmen and old comrades. Ali reminds al-Zubayr of a word of the Prophet, and al-Zubayr leaves the field. He is murdered on the way.', move: { kuf: [0.0, -0.35], ash: [0.4, -0.36], amm: [-0.42, -0.36], med: [0.0, -0.6] } },
      { title: 'The bearer of the Qur’an', time: '8 December, noon', caption: 'Ali forbids his men to strike first, to pursue, to kill the wounded or to plunder. A young man walks forward with the Qur’an in his hands, and falls under arrows. Now Ali gives the order to attack.', move: { bow: [0.02, 0.18] }, arrows: [[0.02, 0.14, 0.0, -0.15, 'B']] },
      { title: 'The wings', time: 'Afternoon', caption: 'Al-Ashtar on the right and Ammar on the left drive in the wings of the Basrans. Talha is hit by an arrow and bleeds to death. Shia and Sunni sources both say that it came from Marwan, on his own side.', move: { ash: [0.4, 0.1], amm: [-0.42, 0.12], tal: [-0.44, 0.34], zub: [0.42, 0.32], kuf: [0.0, -0.05], bow: [0.05, 0.62] }, arrows: [[0.4, -0.36, 0.4, 0.05, 'A'], [-0.42, -0.36, -0.42, 0.06, 'A']], broken: ['tal', 'zub'], melee: [['ash', 'zub'], ['amm', 'tal']] },
      { title: 'Around the camel', time: 'Late afternoon', caption: 'A’isha sits in an armoured litter on the camel Askar, and the men of Basra will not leave her. One after another they take hold of the halter and are cut down, some seventy of the Quraysh among them.', move: { kuf: [0.0, 0.22], tal: [-0.75, 0.75], zub: [0.8, 0.85], ash: [0.24, 0.36], amm: [-0.26, 0.38] }, arrows: [[0.0, -0.05, 0.0, 0.2, 'A'], [0.4, 0.1, 0.26, 0.34, 'A'], [-0.42, 0.12, -0.28, 0.36, 'A']], broken: ['tal', 'zub', 'bow'], melee: [['kuf', 'cam'], ['ash', 'cam']] },
      { title: 'The camel falls', time: 'Evening', caption: 'Ali has the camel brought down, and the fighting stops. A’isha’s own brother, Muhammad ibn Abi Bakr, lifts her litter clear. Nobody is hunted, no house is plundered, and she is sent home to Medina with an escort.', move: { cam: [0.3, 0.72], kuf: [0.0, 0.3], med: [0.0, -0.1] }, arrows: [[0.0, 0.42, 0.26, 0.66, 'B']], broken: ['cam', 'tal', 'zub', 'bow'] },
    ],
  },

  'siffin-657': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[-0.95, 0.72], [-0.45, 0.62], [0.05, 0.7], [0.5, 0.58], [0.95, 0.66]], label: 'Euphrates' },
      { type: 'town', at: [-0.05, 0.42], label: 'Ruins of Siffin' },
      { type: 'marsh', at: [0.3, 0.48], r: 0.12, label: 'Thickets and marsh' },
      { type: 'road', points: [[-0.12, 0.6], [-0.1, 0.2], [-0.2, -0.3]], label: 'Path to the water' },
    ],
    units: [
      u('bud', 'A', 'Right wing (Ibn Budayl)', 'inf', 0.55, 0.18),
      u('med', 'A', 'Centre: Medinans', 'inf', 0.58, -0.12),
      u('abb', 'A', 'Left wing (Ibn Abbas)', 'inf', 0.55, -0.45),
      u('ash', 'A', 'Horse (Malik al-Ashtar)', 'cav', 0.8, 0.02),
      u('hab', 'B', 'Left wing (Habib ibn Maslama)', 'inf', -0.55, 0.18),
      u('mua', 'B', 'Mu’awiya’s guard in white', 'inf', -0.62, -0.12),
      u('uba', 'B', 'Right wing (Ubayd Allah ibn Umar)', 'cav', -0.55, -0.45),
      u('awr', 'B', 'Guard of the water (Abu l-A’war)', 'arch', -0.12, 0.22),
    ],
    phases: [
      { title: 'The water', time: 'Early June 657', caption: 'The Syrians are first at Siffin and close the only easy way down to the river. Ali’s men, mad with thirst, take it by force. Ali then lets the Syrians drink like his own.', move: { ash: [0.08, 0.24], awr: [-0.42, 0.42] }, arrows: [[0.8, 0.02, 0.12, 0.22, 'A']], broken: ['awr'], melee: [['ash', 'awr']] },
      { title: 'Letters and skirmishes', time: 'June and July', caption: 'For weeks single troops fight and envoys go to and fro. The sacred month of Muharram brings a truce. When it ends without agreement, Ali draws up his whole army.', move: { ash: [0.72, 0.02], bud: [0.28, 0.16], med: [0.3, -0.12], abb: [0.28, -0.45], hab: [-0.25, 0.16], mua: [-0.32, -0.12], uba: [-0.28, -0.45] }, arrows: [[0.55, 0.18, 0.3, 0.16, 'A'], [-0.55, 0.18, -0.28, 0.16, 'B']] },
      { title: 'Ibn Budayl', time: '26 July', caption: 'Ibn Budayl on Ali’s right pushes far in, towards the tent of Mu’awiya, and is surrounded and killed. His wing gives way.', move: { bud: [0.42, 0.24], hab: [0.12, 0.2] }, arrows: [[0.28, 0.16, -0.2, 0.02, 'A'], [-0.25, 0.16, 0.08, 0.2, 'B']], broken: ['bud'], melee: [['bud', 'hab'], ['med', 'mua'], ['abb', 'uba']] },
      { title: 'Al-Ashtar turns the day', time: '27 July', caption: 'Al-Ashtar rides among the fleeing men, turns them round and drives the Syrians back line by line. Ammar ibn Yasir, very old, is killed on Ali’s side. The Prophet had said that a rebellious party would kill him.', move: { ash: [0.12, 0.05], bud: [0.2, 0.26], hab: [-0.18, 0.2], mua: [-0.4, -0.1] }, arrows: [[0.72, 0.02, 0.18, 0.06, 'A']], melee: [['ash', 'mua'], ['bud', 'hab'], ['abb', 'uba']] },
      { title: 'The night of clamour', time: 'Night to 28 July', caption: 'They fight through the night, until lances are broken and swords bent. By morning al-Ashtar can see Mu’awiya’s tent. Mu’awiya is said to have had his foot in the stirrup.', move: { ash: [-0.12, 0.02], med: [0.05, -0.14], abb: [0.05, -0.45], bud: [0.0, 0.22], hab: [-0.4, 0.2], mua: [-0.55, -0.1], uba: [-0.42, -0.42] }, arrows: [[0.12, 0.05, -0.12, 0.02, 'A'], [0.3, -0.12, 0.08, -0.14, 'A']], melee: [['ash', 'mua'], ['bud', 'hab']] },
      { title: 'Qur’ans on the lances', time: '28 July, morning', caption: 'On the advice of Amr ibn al-As the Syrians raise copies of the Qur’an on their lances. Ali calls it a trick, but many of his men refuse to fight against the Book, and he has to call al-Ashtar back. The battle ends without a victor, and Ali’s army goes home divided.', move: { ash: [0.4, 0.0], med: [0.42, -0.14], abb: [0.42, -0.45], bud: [0.4, 0.22], uba: [-0.52, -0.42], hab: [-0.5, 0.2] }, arrows: [[-0.12, 0.02, 0.36, 0.0, 'A']] },
    ],
  },

  'nahrawan-658': {
    scaleKm: 3,
    features: [
      { type: 'river', points: [[0.55, 0.95], [0.48, 0.4], [0.58, -0.1], [0.5, -0.95]], label: 'Nahrawan canal' },
      { type: 'woods', at: [0.78, 0.5], r: 0.12, label: 'Palm groves' },
      { type: 'road', points: [[-0.95, 0.1], [-0.3, 0.02], [0.3, 0.05], [0.95, 0.0]], label: 'Road to the bridge' },
    ],
    units: [
      u('cav', 'A', 'Cavalry (Abu Ayyub al-Ansari)', 'cav', -0.5, 0.05),
      u('bow', 'A', 'Archers', 'arch', -0.66, 0.02),
      u('inf1', 'A', 'Men of Kufa', 'inf', -0.82, 0.22),
      u('inf2', 'A', 'Medinans (Qays ibn Sa’d)', 'inf', -0.82, -0.22),
      u('kc', 'B', 'Kharijites (Abdallah ibn Wahb)', 'inf', 0.22, 0.05),
      u('kl', 'B', 'Kharijites, left', 'inf', 0.24, -0.25),
      u('go', 'B', 'Those who accept safety', 'inf', 0.24, 0.35),
    ],
    phases: [
      { title: 'Give us the murderers', time: '17 July 658, morning', caption: 'The Kharijites have killed Abdallah ibn Khabbab, his wife and an envoy of Ali. He asks for those who did it. They answer that all of them did.', move: { cav: [-0.32, 0.05], bow: [-0.5, 0.03], inf1: [-0.68, 0.22], inf2: [-0.68, -0.22] } },
      { title: 'The banner of safety', time: 'Morning', caption: 'Ali reasons with them himself, and Abu Ayyub raises a banner: whoever comes to it, or goes home, is safe. More than a thousand men leave. About 2,800 stay with Abdallah ibn Wahb.', move: { go: [-0.05, 0.88] }, arrows: [[0.24, 0.35, 0.0, 0.82, 'B']] },
      { title: 'Hasten to Paradise', time: 'Midday', caption: 'Ali’s men are not to strike first. With the cry that judgment belongs to God alone, the Kharijites charge. The horsemen open to the right and the left, and the archers behind them shoot into the crowd.', move: { cav: [-0.2, 0.42], kc: [-0.26, 0.04], kl: [-0.24, -0.18], go: [-0.1, 0.95] }, arrows: [[0.22, 0.05, -0.2, 0.04, 'B'], [-0.32, 0.05, -0.2, 0.36, 'A']], hidden: ['go'] },
      { title: 'Surrounded', time: 'Early afternoon', caption: 'The foot comes up in front and the cavalry closes in from the sides. It is over in a short time. Nearly all who stayed are killed, with fewer than fifteen of Ali’s men.', move: { cav: [0.0, 0.08], inf1: [-0.44, 0.16], inf2: [-0.42, -0.26], bow: [-0.62, 0.0] }, arrows: [[-0.2, 0.42, 0.0, 0.14, 'A'], [-0.68, 0.22, -0.46, 0.16, 'A'], [-0.68, -0.22, -0.44, -0.24, 'A']], hidden: ['go'], broken: ['kl'], melee: [['inf1', 'kc'], ['inf2', 'kl'], ['cav', 'kc']] },
      { title: 'The price', time: 'Evening', caption: 'Four hundred wounded are given back to their families. Ali wants to go on to Syria, but his men are tired of killing and slip away to Kufa. Three years later a Kharijite murders him.', move: { inf1: [-0.8, 0.2], inf2: [-0.8, -0.24], cav: [-0.5, 0.05], bow: [-0.7, 0.0] }, arrows: [[-0.4, 0.0, -0.75, 0.05, 'A']], hidden: ['go'], broken: ['kc', 'kl'] },
    ],
  },

  'karbala-680': {
    scaleKm: 2,
    features: [
      { type: 'river', points: [[0.72, 0.95], [0.8, 0.45], [0.7, 0.0], [0.82, -0.5], [0.75, -0.95]], label: 'Branch of the Euphrates' },
      { type: 'woods', at: [0.9, 0.15], r: 0.09, label: 'Palms' },
      { type: 'fort', at: [-0.32, -0.12], label: 'Camp of Husayn' },
      { type: 'front', points: [[-0.52, 0.02], [-0.56, -0.15], [-0.48, -0.3], [-0.3, -0.34]], label: 'Ditch with burning wood' },
      { type: 'road', points: [[0.95, -0.7], [0.4, -0.4], [0.1, 0.2], [-0.1, 0.95]], label: 'To Kufa' },
    ],
    units: [
      u('cen', 'A', 'Foot of Kufa (Shabath ibn Rib’i)', 'inf', 0.32, 0.1),
      u('rig', 'A', 'Right wing (Amr ibn al-Hajjaj)', 'cav', 0.3, 0.45),
      u('lef', 'A', 'Left wing (Shimr ibn Dhi al-Jawshan)', 'cav', 0.28, -0.3),
      u('arc', 'A', 'Archers', 'arch', 0.18, 0.1),
      u('wat', 'A', 'Guard of the river', 'cav', 0.6, 0.62),
      u('hus', 'B', 'Companions and kinsmen of Husayn', 'inf', -0.14, -0.04),
    ],
    phases: [
      { title: 'Without water', time: '2 to 9 Muharram', caption: 'Stopped by al-Hurr’s horsemen, Husayn camps on the bare plain with his family and some seventy men. Umar ibn Sa’d comes up with thousands. From the seventh day the way to the river is closed.', move: { wat: [0.6, 0.2] }, arrows: [[0.6, 0.62, 0.6, 0.25, 'A']] },
      { title: 'The night of Ashura', time: 'Night to 10 October', caption: 'Husayn releases his companions from their pledge and tells them to use the dark and leave. They stay. The tents are tied together, and a ditch behind them is filled with wood to burn.', move: { hus: [-0.16, -0.06] } },
      { title: 'The first arrow', time: '10 October 680, morning', caption: 'Al-Hurr leaves his command and crosses over to Husayn. Umar ibn Sa’d shoots the first arrow. Charges on the right and the left are stopped by men kneeling with levelled spears.', move: { rig: [0.04, 0.18], lef: [0.02, -0.3], arc: [0.16, 0.06] }, arrows: [[0.3, 0.45, 0.06, 0.18, 'A'], [0.28, -0.3, 0.04, -0.28, 'A']], melee: [['rig', 'hus']] },
      { title: 'The noon prayer', time: 'Midday', caption: 'Archers shoot down the horses of Husayn’s men. At noon he leads the prayer while companions shield him with their bodies. By early afternoon nearly all of them have fallen, Habib ibn Muzahir and Zuhayr among them.', move: { rig: [0.12, 0.3], lef: [0.1, -0.34], arc: [0.08, 0.04], cen: [0.24, 0.06] }, arrows: [[0.08, 0.02, -0.08, -0.04, 'A']] },
      { title: 'The family', time: 'Afternoon', caption: 'Now the family of the Prophet goes out: Ali al-Akbar first, then the sons of Aqil, Ja’far and al-Hasan. Al-Abbas, the standard-bearer, is killed trying to bring water. An infant is shot in his father’s arms.', move: { cen: [0.06, 0.04], rig: [-0.06, 0.26], lef: [-0.04, -0.34] }, arrows: [[0.24, 0.06, 0.06, 0.02, 'A'], [0.12, 0.3, -0.04, 0.24, 'A']], melee: [['cen', 'hus']] },
      { title: 'Husayn alone', time: 'Late afternoon', caption: 'Husayn is left alone, covered with wounds, and is killed. The oldest account names Sinan ibn Anas, others Shimr. The tents are plundered, and the women and children are led away as captives, with his son Ali Zayn al-Abidin and his sister Zaynab.', move: { cen: [-0.08, -0.02], arc: [0.12, 0.05] }, hidden: ['hus'] },
    ],
  },
};
