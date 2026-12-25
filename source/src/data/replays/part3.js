// Tactical replays, part 3: 1380–1516. Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'kulikovo-1380': {
    scaleKm: 4,
    features: [
      { type: 'river', points: [[-1, 0.85], [-0.4, 0.75], [0.3, 0.8], [1, 0.95]], label: 'Don & Nepryadva (behind the Russians)' },
      { type: 'woods', at: [0.75, 0.45], r: 0.22, label: 'Green Oak wood' },
      { type: 'marsh', at: [-0.8, 0.1], r: 0.18 },
    ],
    units: [
      u('adv', 'A', 'Advance regiment', 'inf', 0.0, 0.0),
      u('great', 'A', 'Great regiment (Dmitry)', 'inf', 0.0, 0.3),
      u('rh', 'A', 'Right hand', 'inf', -0.5, 0.25),
      u('lh', 'A', 'Left hand', 'inf', 0.45, 0.25),
      u('amb', 'A', 'Ambush regiment (Vladimir, Bobrok)', 'cav', 0.75, 0.45),
      u('mamC', 'B', 'Mamai’s centre', 'inf', 0.0, -0.45),
      u('mamL', 'B', 'Tatar cavalry (east)', 'cav', 0.5, -0.45),
      u('mamR', 'B', 'Tatar cavalry (west)', 'cav', -0.5, -0.45),
    ],
    phases: [
      { title: 'Across the Don', time: '8 September 1380', caption: 'Dmitry of Moscow crosses the Don and burns the bridges behind him, leaving no retreat. The armies meet on Kulikovo Field, “the field of snipes”. By tradition, the monk Peresvet and the champion Chelubey kill each other in single combat before the battle.', move: {}, arrows: [] },
      { title: 'The left hand breaks', time: 'Midday', caption: 'The advance regiment is destroyed. The Tatars press the centre and break the Russian left, driving toward the river behind it.', move: { adv: [0.0, 0.15], mamC: [0.0, 0.05], mamL: [0.4, 0.35], lh: [0.25, 0.65] }, arrows: [[0.5, -0.4, 0.4, 0.3, 'B'], [0.0, -0.4, 0.0, 0.0, 'B']], broken: ['adv', 'lh'] },
      { title: 'The ambush regiment', time: 'Afternoon', caption: 'Bobrok holds the hidden reserve back until the Tatars have passed the wood, then Vladimir’s horsemen burst out into their flank and rear.', move: { amb: [0.35, 0.15] }, arrows: [[0.75, 0.45, 0.4, 0.2, 'A']] },
      { title: 'Mamai flees', time: 'Evening', caption: 'The Tatar army breaks and is pursued for many kilometres. Dmitry, found wounded beneath a tree, earns the name Donskoy. Moscow’s prestige soars, though the Horde sacks Moscow two years later.', move: { mamL: [0.4, -0.85], mamC: [0.0, -0.9], mamR: [-0.5, -0.9], great: [0.0, -0.1], rh: [-0.45, -0.1] }, arrows: [[0.35, 0.15, 0.3, -0.6, 'A'], [0.0, 0.3, 0.0, -0.1, 'A']], broken: ['adv', 'mamL', 'mamC', 'mamR'] },
    ],
  },

  'kosovo-1389': {
    scaleKm: 6,
    features: [
      { type: 'river', points: [[-1, -0.1], [-0.4, 0.0], [0.2, -0.05], [1, 0.05]], label: 'Lab (approx.)' },
      { type: 'town', at: [0.85, -0.85], label: 'Toward Priština' },
    ],
    units: [
      u('lazar', 'A', 'Prince Lazar (centre)', 'cav', 0.0, 0.45),
      u('vuk', 'A', 'Vuk Branković (right)', 'cav', -0.5, 0.45),
      u('vlatko', 'A', 'Vlatko Vuković (left)', 'cav', 0.5, 0.45),
      u('murad', 'B', 'Murad I (centre)', 'inf', 0.0, -0.45),
      u('yakub', 'B', 'Yakub Çelebi (left)', 'cav', -0.5, -0.4),
      u('bayez', 'B', 'Bayezid (right)', 'cav', 0.5, -0.4),
    ],
    phases: [
      { title: 'Vidovdan', time: '15 June 1389 (St Vitus’ Day)', caption: 'Prince Lazar’s Serbian army, with Bosnian troops under Vlatko Vuković, faces Sultan Murad I on the Field of Blackbirds.', move: {}, arrows: [] },
      { title: 'The Ottoman left pushed back', time: 'Morning', caption: 'Serbian heavy cavalry charges and drives back the Ottoman left under Yakub.', move: { vuk: [-0.5, -0.15], yakub: [-0.6, -0.65] }, arrows: [[-0.5, 0.4, -0.5, -0.15, 'A']] },
      { title: 'The sultan is killed', time: 'Midday', caption: 'Murad I is killed — by tradition by the knight Miloš Obilić, who reached his tent pretending to defect. Bayezid takes command, has his brother Yakub killed, and counterattacks from the right.', move: { bayez: [0.4, 0.15], vlatko: [0.5, 0.3], murad: [0.05, -0.3] }, arrows: [[0.5, -0.4, 0.4, 0.1, 'B']], broken: ['murad'] },
      { title: 'Both rulers dead', time: 'Afternoon', caption: 'The Serbian army is gradually overwhelmed; Lazar is captured and executed. Both armies are badly mauled and the Ottomans withdraw, but Serbia cannot replace its losses and soon becomes an Ottoman vassal.', move: { bayez: [0.15, 0.3], lazar: [0.0, 0.7], vuk: [-0.55, 0.85], vlatko: [0.65, 0.85] }, arrows: [[0.4, 0.15, 0.1, 0.35, 'B'], [-0.5, -0.1, -0.55, 0.8, 'A']], broken: ['murad', 'lazar', 'vuk', 'vlatko'] },
    ],
  },

  'nicopolis-1396': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[-1, 0.85], [0.0, 0.9], [1, 0.8]], label: 'Danube' },
      { type: 'fort', at: [0.1, 0.7], label: 'Nicopolis' },
      { type: 'ridge', points: [[-0.6, -0.3], [0.0, -0.35], [0.6, -0.3]], label: 'Ridge' },
      { type: 'wall', points: [[-0.35, -0.12], [0.35, -0.12]], label: 'Field of stakes', dashed: true },
    ],
    units: [
      u('fr', 'A', 'French knights (Nevers, Boucicaut)', 'cav', 0.0, 0.25),
      u('hun', 'A', 'Hungarians (Sigismund)', 'cav', 0.0, 0.5),
      u('wal', 'A', 'Wallachians (Mircea)', 'cav', -0.5, 0.45),
      u('tra', 'A', 'Transylvanians', 'cav', 0.5, 0.45),
      u('akinji', 'B', 'Light cavalry (akıncı)', 'cav', 0.0, 0.05),
      u('azab', 'B', 'Infantry behind stakes', 'inf', 0.0, -0.2),
      u('sip', 'B', 'Sipahis (Bayezid, beyond the crest)', 'cav', 0.0, -0.6),
      u('serb', 'B', 'Serbian heavy horse (Stefan Lazarević)', 'cav', -0.6, -0.65),
    ],
    phases: [
      { title: 'The French insist', time: '25 September 1396', caption: 'Bayezid arrives to relieve besieged Nicopolis. Against Sigismund’s advice to let infantry go first, the French knights demand the honour of leading the attack.', move: {}, arrows: [[0.0, 0.25, 0.0, 0.0, 'A']] },
      { title: 'Through the stakes', time: 'Morning', caption: 'The knights scatter the light cavalry and cut through the infantry behind its field of sharpened stakes, dismounting to get through. They press on uphill on foot.', move: { fr: [0.0, -0.3], akinji: [-0.75, 0.0], azab: [0.6, -0.15] }, arrows: [[0.0, 0.2, 0.0, -0.28, 'A']], broken: ['akinji', 'azab'] },
      { title: 'On the crest', time: 'Late morning', caption: 'Exhausted, the knights reach the ridge top — and find Bayezid’s fresh sipahis waiting. The Serbian heavy horse strikes their flank.', move: { sip: [0.0, -0.4], serb: [-0.25, -0.35] }, arrows: [[0.0, -0.6, 0.0, -0.38, 'B'], [-0.6, -0.65, -0.22, -0.35, 'B']] },
      { title: 'Destroyed piecemeal', time: 'Midday', caption: 'The French are surrounded and most are killed or captured, Nevers among them. Sigismund’s Hungarians come up too late and are beaten in turn; the Wallachians and Transylvanians withdraw. Sigismund escapes down the Danube by boat. Most prisoners are executed the next day.', move: { hun: [0.0, -0.05], wal: [-0.9, 0.7], tra: [0.9, 0.7], sip: [0.0, -0.1] }, arrows: [[0.0, -0.4, 0.0, -0.1, 'B'], [0.0, 0.45, 0.0, 0.0, 'A']], broken: ['akinji', 'azab', 'fr', 'hun'] },
    ],
  },

  'ankara-1402': {
    scaleKm: 15,
    features: [
      { type: 'river', points: [[0.3, 1], [0.25, 0.4], [0.15, -0.3], [0.2, -1]], label: 'Çubuk stream (diverted by Timur)' },
      { type: 'hill', at: [-0.5, -0.65], r: 0.15, label: 'Bayezid’s last stand' },
      { type: 'fort', at: [0.75, -0.85], label: 'Ankara' },
    ],
    units: [
      u('timC', 'A', 'Timur (centre & reserve)', 'cav', 0.55, 0.0),
      u('timL', 'A', 'Timurid left', 'cav', 0.5, -0.45),
      u('timR', 'A', 'Timurid right', 'cav', 0.5, 0.45),
      u('baye', 'B', 'Bayezid I & janissaries', 'inf', -0.35, 0.0),
      u('serb', 'B', 'Serbian knights (Stefan Lazarević)', 'cav', -0.3, 0.5),
      u('anat', 'B', 'Anatolian beyliks & Tatars', 'cav', -0.3, -0.5),
    ],
    phases: [
      { title: 'Water and heat', time: '20 July 1402', caption: 'Timur has outmanoeuvred Bayezid, camping on the Ottomans’ former ground and diverting their water. The thirsty Ottoman army must fight in the summer heat.', move: {}, arrows: [] },
      { title: 'Defections', time: 'Morning', caption: 'Seeing their former rulers in Timur’s ranks, Anatolian contingents and Tatar horsemen in Bayezid’s army change sides.', move: { anat: [0.3, -0.45] }, arrows: [[-0.3, -0.5, 0.3, -0.45, 'B']], broken: ['anat'] },
      { melee: [['serb', 'timR']], title: 'The Serbs fight on', time: 'Midday', caption: 'Stefan Lazarević’s Serbian knights fight hard and cut their way out, urging Bayezid’s son Süleyman to escape with them.', move: { serb: [-0.85, 0.9], timR: [0.0, 0.4] }, arrows: [[0.5, 0.45, 0.0, 0.4, 'A'], [-0.3, 0.5, -0.8, 0.85, 'B']] },
      { melee: [['timC', 'baye'], ['timL', 'baye']], title: 'The sultan captured', time: 'Evening', caption: 'Bayezid and his janissaries are surrounded on a hill and he is captured. He dies in captivity the next year, and the Ottoman state falls into a decade of civil war.', move: { baye: [-0.5, -0.6], timC: [-0.15, -0.35], timL: [-0.25, -0.75], timR: [-0.6, -0.25] }, arrows: [[0.55, 0.0, -0.15, -0.35, 'A'], [0.5, -0.45, -0.25, -0.7, 'A']], broken: ['anat', 'baye'] },
    ],
  },

  'grunwald-1410': {
    scaleKm: 4,
    features: [
      { type: 'town', at: [-0.4, 0.85], label: 'Grunwald' },
      { type: 'town', at: [0.55, 0.8], label: 'Stębark (Tannenberg)' },
      { type: 'woods', at: [-0.3, -0.85], r: 0.3 },
      { type: 'water', at: [0.3, -0.9], r: 0.18, label: 'Lake Łubień' },
      { type: 'marsh', at: [0.9, 0.1], r: 0.15 },
    ],
    units: [
      u('pol', 'A', 'Polish banners (Zyndram)', 'cav', -0.4, -0.3),
      u('jag', 'A', 'Jagiełło (reserve)', 'cav', -0.3, -0.7),
      u('lit', 'A', 'Lithuanians & Tatars (Vytautas)', 'cav', 0.45, -0.3),
      u('tL', 'B', 'Teutonic left (Lichtenstein)', 'cav', -0.4, 0.35),
      u('tR', 'B', 'Teutonic right (Wallenrode)', 'cav', 0.45, 0.35),
      u('ulr', 'B', 'Grand Master’s reserve banners', 'cav', 0.0, 0.65),
    ],
    phases: [
      { title: 'Waiting in the heat', time: '15 July 1410', caption: 'The Order’s army waits for hours in the July heat while Jagiełło hears Mass. Two swords are sent to him as a challenge.', move: {}, arrows: [] },
      { title: 'The Lithuanian withdrawal', time: 'Late morning', caption: 'Vytautas’ Lithuanians and Tatars attack first, then retreat — possibly a feigned withdrawal of the steppe kind. Much of the Teutonic right pursues them off the field.', move: { lit: [0.75, -0.85], tR: [0.6, -0.55] }, arrows: [[0.45, -0.25, 0.75, -0.8, 'A'], [0.45, 0.3, 0.6, -0.5, 'B']] },
      { title: 'The Polish centre holds', time: 'Afternoon', caption: 'The Polish banners fight on alone. The royal banner of Kraków falls and is recovered. The Lithuanians return to the field.', move: { pol: [-0.3, 0.05], tL: [-0.3, 0.15], lit: [0.35, -0.1], tR: [0.45, -0.25] }, arrows: [[-0.4, -0.25, -0.3, 0.05, 'A'], [0.75, -0.8, 0.35, -0.15, 'A']] },
      { title: 'The Grand Master falls', time: 'Evening', caption: 'Jagiełło commits his reserves. Ulrich von Jungingen leads his last banners in a charge toward the king and is killed with most of the Order’s leadership. The camp is stormed, but the Order’s castle at Marienburg holds out.', move: { jag: [-0.1, 0.0], ulr: [-0.05, 0.25], tL: [-0.3, 0.6], tR: [0.5, 0.65] }, arrows: [[0.0, 0.6, -0.05, 0.25, 'B'], [-0.3, -0.65, -0.1, 0.0, 'A'], [0.35, -0.1, 0.45, 0.55, 'A']], broken: ['ulr', 'tL', 'tR'] },
    ],
  },

  'varna-1444': {
    scaleKm: 5,
    features: [
      { type: 'water', poly: [[0.75, 1], [1, 1], [1, -1], [0.8, -1], [0.7, 0.0]], label: 'Black Sea' },
      { type: 'water', poly: [[-0.4, 0.75], [0.7, 0.7], [0.7, 0.95], [-0.4, 0.95]], label: 'Lake Varna' },
      { type: 'town', at: [0.6, 0.55], label: 'Varna' },
      { type: 'hill', at: [-0.5, -0.4], r: 0.18, label: 'Sultan’s hill' },
      { type: 'fort', at: [0.25, 0.4], label: 'Wagon fort' },
    ],
    units: [
      u('hun', 'A', 'Hunyadi', 'cav', 0.05, -0.05),
      u('king', 'A', 'Władysław III & royal guard', 'cav', 0.15, 0.2),
      u('cardL', 'A', 'Crusader left (Cesarini)', 'cav', 0.35, -0.35),
      u('wall', 'A', 'Wallachians & right wing', 'cav', -0.15, 0.4),
      u('rum', 'B', 'Rumelian sipahis', 'cav', -0.3, 0.3),
      u('ana', 'B', 'Anatolian sipahis', 'cav', 0.05, -0.55),
      u('jan', 'B', 'Janissaries around Murad II', 'inf', -0.5, -0.35),
    ],
    phases: [
      { title: 'Trapped against the sea', time: '10 November 1444', caption: 'The crusade’s fleet has failed to stop Murad II crossing the Bosporus. The much larger Ottoman army pins the crusaders between the lake, the sea and the hills.', move: {}, arrows: [] },
      { title: 'Both wings hold', time: 'Morning', caption: 'The Ottoman wings attack. Hunyadi rides from flank to flank, and the Anatolian and Rumelian sipahis are thrown back.', move: { ana: [-0.15, -0.8], rum: [-0.55, 0.55], hun: [-0.05, -0.3] }, arrows: [[0.05, -0.05, -0.1, -0.55, 'A'], [-0.15, 0.35, -0.45, 0.45, 'A']], broken: ['ana', 'rum'] },
      { title: 'The king’s charge', time: 'Afternoon', caption: 'The 20-year-old king, against Hunyadi’s advice to wait, charges with his guard straight at the janissaries around the sultan.', move: { king: [-0.42, -0.3] }, arrows: [[0.15, 0.2, -0.42, -0.3, 'A']] },
      { title: 'The king’s head', time: 'Evening', caption: 'Władysław is unhorsed and killed; his head is displayed on a spear. Crusader morale collapses; Cesarini is killed in the flight and Hunyadi escapes. It is the last crusade of its kind.', move: { hun: [-0.6, 0.9], cardL: [0.55, -0.85], wall: [-0.8, 0.85] }, arrows: [[-0.05, -0.3, -0.6, 0.85, 'A']], broken: ['king', 'cardL', 'wall'], hidden: ['king'] },
    ],
  },

  'belgrade-1456': {
    scaleKm: 5,
    features: [
      { type: 'river', points: [[-1, 0.75], [-0.3, 0.55], [0.15, 0.3], [0.5, 0.45], [1, 0.6]], label: 'Danube' },
      { type: 'river', points: [[-1, -0.35], [-0.5, -0.1], [-0.1, 0.15], [0.15, 0.3]], label: 'Sava' },
      { type: 'fort', at: [0.25, 0.1], label: 'Belgrade fortress' },
      { type: 'town', at: [-0.65, 0.4], label: 'Zemun' },
    ],
    units: [
      u('gar', 'A', 'Garrison', 'fort', 0.25, 0.05),
      u('hflot', 'A', 'Hunyadi’s river flotilla', 'ship', -0.6, 0.75),
      u('crus', 'A', 'Crusaders (Capistrano)', 'inf', -0.65, 0.25),
      u('ofleet', 'B', 'Ottoman river blockade', 'ship', 0.1, 0.5),
      u('guns', 'B', 'Ottoman siege guns', 'art', 0.4, -0.3),
      u('oarmy', 'B', 'Ottoman army (Mehmed II)', 'inf', 0.65, -0.55),
    ],
    phases: [
      { title: 'The river blockade broken', time: '14 July 1456', caption: 'Mehmed II, conqueror of Constantinople, besieges Belgrade with a great artillery train. Hunyadi’s flotilla smashes the Ottoman blockade on the Danube and brings reinforcements into the fortress.', move: { hflot: [0.1, 0.45], ofleet: [0.7, 0.75] }, arrows: [[-0.6, 0.75, 0.05, 0.45, 'A']], broken: ['ofleet'] },
      { title: 'The great assault', time: '21–22 July (night)', caption: 'After days of bombardment the Ottomans storm the breaches. Inside the town the defenders throw burning timber and tarred wood at them and drive them back out.', move: { oarmy: [0.35, -0.05] }, arrows: [[0.65, -0.5, 0.35, 0.0, 'B']] },
      { melee: [['crus', 'oarmy']], title: 'The unplanned battle', time: '22 July', caption: 'Peasant crusaders begin skirmishing beyond the walls without orders, and more pour out to join them. Hunyadi turns the brawl into an attack on the Ottoman camp and seizes the guns.', move: { crus: [0.4, -0.25], gar: [0.4, -0.1], oarmy: [0.75, -0.65] }, arrows: [[-0.65, 0.25, 0.35, -0.2, 'A'], [0.25, 0.05, 0.4, -0.25, 'A']], broken: ['guns'] },
      { title: 'The sultan withdraws', time: 'Night, 22–23 July', caption: 'Mehmed is wounded and the Ottomans withdraw in the night. Hunyadi dies of plague weeks later, but Belgrade holds for another 65 years. The papal noon bell is linked by tradition to this victory.', move: { oarmy: [0.95, -0.95] }, arrows: [[0.65, -0.55, 0.95, -0.95, 'B']], broken: ['guns', 'oarmy'] },
    ],
  },

  'towton-1461': {
    scaleKm: 2,
    features: [
      { type: 'river', points: [[-0.6, 1], [-0.75, 0.4], [-0.7, -0.2], [-0.8, -1]], label: 'Cock Beck' },
      { type: 'ridge', points: [[-0.5, 0.25], [0.0, 0.3], [0.5, 0.2]], label: 'Towton plateau' },
      { type: 'woods', at: [-0.65, 0.05], r: 0.12, label: 'Castle Hill Wood' },
      { type: 'marsh', at: [-0.65, 0.6], r: 0.12, label: 'Bloody Meadow' },
      { type: 'town', at: [0.1, 0.95], label: 'Towton' },
      { type: 'town', at: [0.1, -0.95], label: 'Saxton' },
    ],
    units: [
      u('fauc', 'A', 'Fauconberg’s archers', 'arch', 0.0, -0.1),
      u('york', 'A', 'Edward IV & Warwick', 'inf', 0.0, -0.3),
      u('norf', 'A', 'Norfolk’s division (late)', 'inf', 0.9, -0.95),
      u('lanarch', 'B', 'Lancastrian archers', 'arch', 0.0, 0.3),
      u('lan', 'B', 'Lancastrian army (Somerset)', 'inf', 0.0, 0.45),
      u('ambush', 'B', 'Lancastrian ambush', 'cav', -0.6, 0.05),
    ],
    phases: [
      { title: 'Snow on the wind', time: 'Palm Sunday, 29 March 1461', caption: 'Perhaps the largest and bloodiest battle fought on English soil. A snowstorm blows from the south into the Lancastrians’ faces.', move: {}, arrows: [] },
      { title: 'The arrow trick', time: 'Morning', caption: 'Fauconberg’s archers loose one volley with the wind, then step back. Blinded by snow, the Lancastrian archers shoot short until they run out of arrows; the Yorkists shoot them back.', move: { fauc: [0.0, 0.0] }, arrows: [[0.0, 0.0, 0.0, 0.28, 'A'], [0.0, 0.28, 0.0, 0.1, 'B']], broken: ['lanarch'] },
      { title: 'Hours of mêlée', time: 'Late morning to afternoon', caption: 'Provoked, the Lancastrians advance. Hours of hand-to-hand fighting follow over heaps of the dead. A Lancastrian ambush from Castle Hill Wood strikes the Yorkist left.', move: { lan: [0.0, 0.1], york: [0.0, -0.05], ambush: [-0.4, -0.05], fauc: [0.15, -0.25] }, arrows: [[0.0, 0.45, 0.0, 0.12, 'B'], [-0.6, 0.05, -0.4, -0.05, 'B']], broken: ['lanarch'] },
      { title: 'Norfolk arrives', time: 'Afternoon', caption: 'Norfolk’s fresh troops arrive on the Lancastrian left flank. The line breaks; fleeing men are cut down in Bloody Meadow and drown in the swollen Cock Beck. Edward IV’s throne is secured.', move: { norf: [0.45, 0.05], lan: [-0.6, 0.6], york: [-0.2, 0.3], ambush: [-0.7, 0.75] }, arrows: [[0.9, -0.9, 0.45, 0.05, 'A'], [0.0, 0.1, -0.6, 0.6, 'B']], broken: ['lanarch', 'lan', 'ambush'] },
    ],
  },

  'chaldiran-1514': {
    scaleKm: 6,
    features: [
      { type: 'wall', points: [[-0.35, 0.05], [0.35, 0.05]], label: 'Chained carts & guns' },
      { type: 'hill', at: [0.0, -0.75], r: 0.2 },
    ],
    units: [
      u('guns', 'A', 'Ottoman cannon', 'art', 0.0, 0.0),
      u('jan', 'A', 'Janissaries (Selim I)', 'inf', 0.0, -0.2),
      u('oL', 'A', 'Rumelian cavalry (left)', 'cav', -0.6, -0.05),
      u('oR', 'A', 'Anatolian cavalry (right)', 'cav', 0.6, -0.05),
      u('ism', 'B', 'Ismail I', 'cav', 0.0, 0.7),
      u('qL', 'B', 'Qizilbash right', 'cav', -0.55, 0.6),
      u('qR', 'B', 'Qizilbash left', 'cav', 0.55, 0.6),
    ],
    phases: [
      { title: 'The cart barrier', time: '23 August 1514', caption: 'Selim I forms his guns and janissaries behind a barrier of carts chained together, with cavalry on both wings.', move: {}, arrows: [] },
      { title: 'The Qizilbash charge', time: 'Morning', caption: 'Ismail’s Qizilbash cavalry charges both Ottoman wings rather than the guns. On the Ottoman left the Rumelian cavalry is broken.', move: { qL: [-0.6, 0.0], qR: [0.55, 0.15], oL: [-0.8, -0.45] }, arrows: [[-0.55, 0.55, -0.6, 0.05, 'B'], [0.55, 0.55, 0.55, 0.2, 'B']], broken: ['oL'] },
      { title: 'Guns and muskets', time: 'Midday', caption: 'The cannon swing to fire on the cavalry around the flanks, and janissary musketry cuts them down. Ismail is wounded.', move: { guns: [0.0, 0.05] }, arrows: [[-0.2, 0.0, -0.55, 0.05, 'A'], [0.2, 0.0, 0.55, 0.15, 'A']], broken: ['oL', 'qL', 'qR'] },
      { title: 'Tabriz falls', time: 'Afternoon', caption: 'Ismail flees and Selim enters the Safavid capital Tabriz. Eastern Anatolia passes to the Ottomans, and the defeat shakes the shah’s aura of invincibility.', move: { ism: [0.0, 0.95], qL: [-0.6, 0.95], qR: [0.6, 0.95], oR: [0.4, 0.55] }, arrows: [[0.6, -0.05, 0.4, 0.5, 'A']], broken: ['oL', 'qL', 'qR', 'ism'] },
    ],
  },

  'marj-dabiq-1516': {
    scaleKm: 6,
    features: [
      { type: 'town', at: [0.6, -0.95], label: 'Toward Aleppo' },
      { type: 'wall', points: [[-0.3, -0.05], [0.3, -0.05]], label: 'Ottoman guns', dashed: true },
    ],
    units: [
      u('selim', 'A', 'Selim I & janissaries', 'inf', 0.0, -0.25),
      u('guns', 'A', 'Ottoman guns', 'art', 0.0, -0.08),
      u('oL', 'A', 'Ottoman left', 'cav', -0.55, -0.2),
      u('oR', 'A', 'Ottoman right', 'cav', 0.55, -0.2),
      u('qan', 'B', 'Qansuh al-Ghawri (centre)', 'cav', 0.0, 0.55),
      u('mR', 'B', 'Mamluk right', 'cav', -0.55, 0.5),
      u('khayr', 'B', 'Mamluk left (Khayr Bey)', 'cav', 0.55, 0.5),
    ],
    phases: [
      { title: 'Two great empires', time: '24 August 1516', caption: 'North of Aleppo, the Mamluk sultan Qansuh al-Ghawri, in his seventies, meets Selim I.', move: {}, arrows: [] },
      { title: 'The Mamluk charge', time: 'Morning', caption: 'The famed Mamluk cavalry charges and at first presses the Ottoman wings back.', move: { mR: [-0.5, 0.0], oL: [-0.65, -0.4] }, arrows: [[-0.55, 0.45, -0.5, 0.0, 'B']] },
      { title: 'Guns and a withdrawal', time: 'Midday', caption: 'Ottoman guns and muskets cut down the charging horsemen. Khayr Bey, commanding the Mamluk left, withdraws from the battle; he later enters Ottoman service as governor of Egypt.', move: { khayr: [0.85, 0.95] }, arrows: [[0.0, -0.08, -0.45, 0.0, 'A'], [0.55, 0.5, 0.85, 0.9, 'B']], broken: ['mR'] },
      { title: 'The sultan dies', time: 'Afternoon', caption: 'Qansuh dies on the field, probably of a stroke. The Mamluk army collapses. Syria falls, and within five months the Ottomans take Cairo.', move: { oR: [0.35, 0.45], oL: [-0.4, 0.35], qan: [0.0, 0.9] }, arrows: [[0.55, -0.2, 0.35, 0.4, 'A'], [-0.65, -0.4, -0.4, 0.3, 'A']], broken: ['mR', 'qan'] },
    ],
  },
};
