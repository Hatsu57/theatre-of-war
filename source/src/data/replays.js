// Tactical replays for flagship battles, keyed by battle id.
// Board coordinates are normalised: x from -1 (west) to 1 (east), y from -1 (south) to 1 (north).
// Each unit: { id, side: 'A' | 'B' (matches the battle's sideA / sideB), label, kind, at: [x, y] }
// kind: 'inf' | 'cav' | 'arch' | 'art' | 'ship' | 'armor' | 'air' | 'fort'
// Each phase: { title, time, caption, move: { unitId: [x, y] }, arrows: [[x1, y1, x2, y2, side]], broken: [unitIds], hidden: [unitIds] }
// Units keep their last position unless moved. "broken" units are drawn faded; "hidden" units are removed.
// Features: river/road/ridge/wall/front = polylines, woods/marsh/hill/water = circles or polygons, town = labelled point.

import { layRivers } from './rivers.js';
import part1 from './replays/part1.js';
import part2 from './replays/part2.js';
import part3 from './replays/part3.js';
import part4 from './replays/part4.js';
import part5 from './replays/part5.js';
import part6 from './replays/part6.js';
import part7 from './replays/part7.js';
import part8 from './replays/part8.js';
import part9 from './replays/part9.js';
import part10 from './replays/part10.js';
import part11 from './replays/part11.js';
import part12 from './replays/part12.js';
import part13 from './replays/part13.js';
import part14 from './replays/part14.js';

const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

const BASE = {
  'adrianople-378': {
    scaleKm: 6,
    features: [
      { type: 'hill', at: [0, 0.45], r: 0.32, label: 'Hill with Gothic laager' },
      { type: 'town', at: [-0.8, -0.85], label: 'To Adrianople' },
      { type: 'road', points: [[-0.85, -0.85], [-0.4, -0.45], [-0.1, -0.1]] },
    ],
    units: [
      u('laager', 'B', 'Gothic infantry & wagons', 'fort', 0, 0.45),
      u('gcav', 'B', 'Greuthungi & Alan cavalry', 'cav', -0.95, 0.95),
      u('rcl', 'A', 'Roman left cavalry', 'cav', -0.75, -0.75),
      u('rinf', 'A', 'Legions & auxilia', 'inf', -0.6, -0.65),
      u('rinf2', 'A', 'Palatine infantry', 'inf', -0.5, -0.8),
      u('rcr', 'A', 'Roman right cavalry', 'cav', -0.4, -0.85),
    ],
    phases: [
      { title: 'The march in the heat', time: 'Morning, 9 August 378', caption: 'Valens marches his army for hours under a scorching sun to the Gothic wagon laager, refusing to wait for the western army of Gratian.', move: {}, arrows: [[-0.7, -0.75, -0.25, -0.25, 'A']] },
      { title: 'Deployment and delay', time: 'Early afternoon', caption: 'The Romans deploy south of the laager while Fritigern spins out negotiations. The Goths light brush fires, adding smoke and heat to the parched, tired Roman troops.', move: { rcl: [-0.5, 0.05], rinf: [-0.15, -0.05], rinf2: [0.2, -0.05], rcr: [0.5, -0.05] }, arrows: [] },
      { title: 'Piecemeal attack', time: 'Mid-afternoon', caption: 'Roman units on the left press forward without orders, reaching the wagons. The attack goes in piecemeal rather than as a coordinated assault.', move: { rcl: [-0.35, 0.2], rinf: [-0.1, 0.15] }, arrows: [[-0.5, 0.05, -0.3, 0.3, 'A'], [-0.15, -0.05, -0.05, 0.25, 'A']] },
      { title: 'The thunderbolt', time: 'Late afternoon', caption: 'The Greuthungi and Alan cavalry return from foraging and strike the exposed Roman left "like a thunderbolt", routing its horsemen.', move: { gcav: [-0.55, 0.15] }, arrows: [[-0.95, 0.95, -0.55, 0.2, 'B']], broken: ['rcl'] },
      { title: 'Encirclement', time: 'Evening', caption: 'Gothic infantry pour out of the laager. The Roman infantry, packed so tightly they cannot swing their swords, are surrounded and cut down. Valens is killed and his body never found.', move: { laager: [0.05, 0.2], gcav: [-0.35, -0.3], rcr: [0.7, -0.5] }, arrows: [[0, 0.4, 0, 0.12, 'B'], [-0.55, 0.15, -0.2, -0.3, 'B']], broken: ['rinf', 'rinf2', 'rcr'] },
    ],
  },

  'hastings-1066': {
    scaleKm: 2,
    features: [
      { type: 'ridge', points: [[-0.6, 0.3], [0, 0.38], [0.6, 0.3]], label: 'Senlac ridge' },
      { type: 'marsh', at: [-0.65, -0.05], r: 0.2 },
      { type: 'marsh', at: [0.7, -0.05], r: 0.18 },
      { type: 'woods', at: [0, 0.85], r: 0.25, label: 'Andredsweald' },
      { type: 'road', points: [[0, 0.95], [0, -0.95]] },
    ],
    units: [
      u('ewall', 'B', 'English shield wall (centre, Harold)', 'inf', 0, 0.33),
      u('ewl', 'B', 'English right (fyrd)', 'inf', -0.42, 0.3),
      u('ewr', 'B', 'English left (fyrd)', 'inf', 0.42, 0.3),
      u('arch', 'A', 'Norman archers', 'arch', 0, -0.25),
      u('bret', 'A', 'Bretons', 'cav', -0.45, -0.45),
      u('norm', 'A', 'Normans (William)', 'cav', 0, -0.5),
      u('flem', 'A', 'French & Flemish', 'cav', 0.45, -0.45),
    ],
    phases: [
      { title: 'Battle lines', time: '9 a.m., 14 October 1066', caption: 'Harold’s army forms a dense shield wall along the ridge. William deploys in three divisions with archers in front.', move: {}, arrows: [] },
      { title: 'Assault up the slope', time: 'Morning', caption: 'Norman archers shoot uphill with little effect, and infantry and knights attack the wall repeatedly. The housecarls’ axes and the slope blunt every charge.', move: { arch: [0, -0.05], norm: [0, 0.1], bret: [-0.42, 0.05], flem: [0.42, 0.08] }, arrows: [[0, -0.4, 0, 0.25, 'A'], [-0.45, -0.35, -0.42, 0.22, 'A'], [0.45, -0.35, 0.42, 0.22, 'A']] },
      { title: 'The Breton flight', time: 'Late morning', caption: 'The Bretons break and flee downhill. Part of the English right pursues — and is surrounded on the low ground and destroyed. A rumour of William’s death spreads until he lifts his helmet to rally his men.', move: { bret: [-0.55, -0.6], ewl: [-0.5, -0.25], norm: [-0.3, -0.15] }, arrows: [[-0.42, 0.25, -0.5, -0.2, 'B'], [0, 0.05, -0.35, -0.15, 'A']], broken: ['ewl'] },
      { title: 'Feigned retreats', time: 'Afternoon', caption: 'The Normans repeat the trick with feigned retreats, drawing more Englishmen off the ridge. The wall shortens and thins as Harold’s brothers fall.', move: { bret: [-0.4, -0.1], norm: [0, -0.05], flem: [0.35, -0.1], ewr: [0.3, 0.32] }, arrows: [[0.42, 0.3, 0.45, 0.0, 'B'], [0.35, -0.2, 0.45, -0.02, 'A']], hidden: ['ewl'] },
      { title: 'Harold falls', time: 'Dusk', caption: 'A final combined assault with archers shooting high reaches the crest. Harold is killed near his standard and the English army collapses into the woods.', move: { norm: [0, 0.33], bret: [-0.3, 0.35], flem: [0.3, 0.35], ewall: [0, 0.7], ewr: [0.35, 0.7] }, arrows: [[0, -0.05, 0, 0.3, 'A'], [0, 0.4, 0, 0.75, 'B']], broken: ['ewall', 'ewr'] },
    ],
  },

  'crecy-1346': {
    scaleKm: 3,
    features: [
      { type: 'ridge', points: [[-0.6, 0.25], [0, 0.3], [0.6, 0.15]], label: 'English slope' },
      { type: 'town', at: [-0.7, 0.45], label: 'Crécy' },
      { type: 'town', at: [0.65, 0.45], label: 'Wadicourt' },
      { type: 'woods', at: [-0.85, 0.75], r: 0.2, label: 'Forest of Crécy' },
      { type: 'river', points: [[-0.95, 0.25], [-0.7, 0.3], [-0.6, 0.05], [-0.9, -0.5]], label: 'Maye' },
      { type: 'hill', at: [0, 0.6], r: 0.12, label: 'Windmill (Edward III)' },
    ],
    units: [
      u('prince', 'A', 'Black Prince’s division', 'inf', -0.35, 0.22),
      u('north', 'A', 'Northampton’s division', 'inf', 0.3, 0.2),
      u('king', 'A', 'Edward III (reserve)', 'inf', 0, 0.55),
      u('archL', 'A', 'Longbowmen', 'arch', -0.58, 0.18),
      u('archC', 'A', 'Longbowmen', 'arch', 0, 0.2),
      u('archR', 'A', 'Longbowmen', 'arch', 0.52, 0.12),
      u('genoa', 'B', 'Genoese crossbowmen', 'arch', 0.3, -0.55),
      u('fr1', 'B', 'Alençon’s knights', 'cav', 0.45, -0.75),
      u('fr2', 'B', 'Philip VI & main body', 'cav', 0.7, -0.85),
      u('boh', 'B', 'John of Bohemia', 'cav', 0.2, -0.85),
    ],
    phases: [
      { title: 'A strong position', time: 'Afternoon, 26 August 1346', caption: 'Edward III deploys dismounted men-at-arms in divisions with archers on the flanks, behind pits on a gentle slope. The French arrive in a long, disordered column. A brief thunderstorm soaks the field.', move: {}, arrows: [[0.9, -0.95, 0.5, -0.7, 'B']] },
      { title: 'The crossbow duel', time: 'About 6 p.m.', caption: 'The Genoese advance and shoot, but without their pavises and with the low sun in their eyes they are outshot by the longbows and fall back.', move: { genoa: [0, -0.15] }, arrows: [[-0.58, 0.18, -0.1, -0.1, 'A'], [0, 0.2, 0, -0.1, 'A'], [0.52, 0.12, 0.1, -0.1, 'A']], broken: ['genoa'] },
      { title: 'Riding down their own', time: 'Evening', caption: 'Impatient French knights charge straight through the retreating Genoese, trampling them, then labour up the slope into the arrow storm.', move: { fr1: [-0.15, -0.05], boh: [-0.3, -0.15], genoa: [0.2, -0.5] }, arrows: [[0.45, -0.7, -0.2, 0.05, 'B'], [0.2, -0.8, -0.32, 0.1, 'B']] },
      { title: 'Charge after charge', time: 'Into the night', caption: 'Up to fifteen French charges break against the English line. The Black Prince’s division is hard pressed, but Edward refuses to send help: “Let the boy win his spurs.” Blind King John of Bohemia dies in the melee.', move: { fr2: [0.2, -0.1], fr1: [-0.3, 0.05] }, arrows: [[0.7, -0.8, 0.25, 0.05, 'B']], broken: ['boh', 'fr1'] },
      { title: 'The French break', time: 'Midnight', caption: 'Philip VI, wounded, leaves the field. The French dead include the King of Bohemia, the Duke of Lorraine and the Count of Alençon; English losses are light.', move: { fr2: [0.8, -0.9] }, arrows: [[0.2, -0.1, 0.8, -0.9, 'B']], broken: ['fr2', 'genoa'], hidden: ['boh'] },
    ],
  },

  'agincourt-1415': {
    scaleKm: 1.5,
    features: [
      { type: 'woods', at: [-0.72, 0.15], r: 0.32, label: 'Agincourt wood' },
      { type: 'woods', at: [0.72, 0.15], r: 0.32, label: 'Tramecourt wood' },
      { type: 'marsh', poly: [[-0.4, -0.2], [0.4, -0.2], [0.4, 0.45], [-0.4, 0.45]], label: 'Ploughed field turned to mud' },
      { type: 'town', at: [-0.8, 0.65], label: 'Azincourt' },
      { type: 'town', at: [0.8, 0.65], label: 'Tramecourt' },
    ],
    units: [
      u('eng', 'A', 'Henry V & men-at-arms', 'inf', 0, -0.55),
      u('archL', 'A', 'Archers (stakes)', 'arch', -0.32, -0.55),
      u('archR', 'A', 'Archers (stakes)', 'arch', 0.32, -0.55),
      u('van', 'B', 'French vanguard (dismounted)', 'inf', 0, 0.45),
      u('cavL', 'B', 'Cavalry wing', 'cav', -0.32, 0.5),
      u('cavR', 'B', 'Cavalry wing', 'cav', 0.32, 0.5),
      u('main', 'B', 'Main battle', 'inf', 0, 0.68),
      u('rear', 'B', 'Rearguard (mounted)', 'cav', 0, 0.88),
    ],
    phases: [
      { title: 'Stand-off in the mud', time: 'Dawn, 25 October 1415', caption: 'After a night of rain the armies face each other across a narrow ploughed field between two woods. The French, far stronger, wait for the English to attack.', move: {}, arrows: [] },
      { title: 'Henry advances', time: 'About 11 a.m.', caption: 'Henry moves his whole army forward into extreme bowshot. The archers hammer their sharpened stakes into the ground and loose their first volleys.', move: { eng: [0, -0.22], archL: [-0.32, -0.2], archR: [0.32, -0.2] }, arrows: [[-0.32, -0.15, -0.3, 0.45, 'A'], [0.32, -0.15, 0.3, 0.45, 'A']] },
      { title: 'The cavalry fails', time: 'Late morning', caption: 'Understrength French cavalry charges on the wings run into the stakes and arrow storm. Wounded horses bolt back through the advancing vanguard, churning the mud.', move: { cavL: [-0.32, -0.05], cavR: [0.32, -0.05] }, arrows: [[-0.32, 0.5, -0.32, -0.1, 'B'], [0.32, 0.5, 0.32, -0.1, 'B']], broken: ['cavL', 'cavR'] },
      { title: 'Crushed in the funnel', time: 'Midday', caption: 'The dismounted French vanguard trudges through deep mud under arrow fire. Funnelled by the woods, the men-at-arms crowd together so tightly they cannot fight; archers drop their bows and join the melee with mallets and swords.', move: { van: [0, -0.08], main: [0, 0.15], cavL: [-0.4, 0.7], cavR: [0.4, 0.7] }, arrows: [[0, 0.45, 0, -0.05, 'B'], [-0.32, -0.2, -0.12, -0.08, 'A'], [0.32, -0.2, 0.12, -0.08, 'A']] },
      { title: 'Rout and massacre', time: 'Afternoon', caption: 'The French vanguard and main battle are piled up and destroyed. Fearing a renewed attack, Henry orders many prisoners killed. The rearguard rides away.', move: { rear: [0, 0.98], main: [0, 0.55] }, arrows: [[0, 0.88, 0, 0.98, 'B']], broken: ['van', 'main', 'rear'] },
    ],
  },

  'constantinople-1453': {
    scaleKm: 7,
    features: [
      { type: 'water', poly: [[-0.35, 0.6], [1, 0.95], [1, 0.6], [0.2, 0.45], [-0.35, 0.5]], label: 'Golden Horn' },
      { type: 'water', poly: [[-1, -0.78], [1, -0.78], [1, -1], [-1, -1]], label: 'Sea of Marmara' },
      { type: 'water', poly: [[0.85, 0.6], [1, 0.6], [1, -0.78], [0.85, -0.78]], label: 'Bosporus' },
      { type: 'wall', points: [[-0.22, 0.52], [-0.2, 0.1], [-0.24, -0.3], [-0.22, -0.78]], label: 'Theodosian Land Walls' },
      { type: 'wall', points: [[-0.35, 0.58], [0.55, 0.78]], label: 'Boom chain', dashed: true },
      { type: 'wall', points: [[-0.21, 0.51], [0.2, 0.43], [0.84, 0.57]], label: 'Golden Horn sea walls' },
      { type: 'wall', points: [[-0.22, -0.75], [0.3, -0.74], [0.84, -0.73]], label: 'Marmara sea walls' },
      { type: 'town', at: [0.5, -0.1], label: 'Hagia Sophia' },
      { type: 'road', points: [[0.05, 0.95], [-0.3, 0.7], [-0.15, 0.6]], label: 'Overland ship road (Galata)' },
    ],
    units: [
      u('dN', 'A', 'Venetian & Byzantine defenders', 'inf', -0.12, 0.35),
      u('dG', 'A', 'Giustiniani’s Genoese (St Romanus)', 'inf', -0.12, 0.0),
      u('dS', 'A', 'Southern wall defenders', 'inf', -0.13, -0.45),
      u('fleetA', 'A', 'Christian ships behind the boom', 'ship', 0.6, 0.65),
      u('bomb', 'B', 'Great bombards', 'art', -0.5, 0.05),
      u('bashi', 'B', 'Başıbozuk irregulars', 'inf', -0.55, 0.3),
      u('anat', 'B', 'Anatolian troops', 'inf', -0.55, -0.3),
      u('jan', 'B', 'Janissaries (Mehmed II)', 'inf', -0.75, 0.05),
      u('ofleet', 'B', 'Ottoman fleet', 'ship', 0.92, 0.3),
    ],
    phases: [
      { title: 'The bombardment', time: '6 April 1453', caption: 'Mehmed’s huge bombards, some cast by the Hungarian Orban, begin pounding the land walls. By night the defenders repair the breaches with earth, timber and rubble.', move: {}, arrows: [[-0.5, 0.05, -0.22, 0.02, 'B'], [-0.5, 0.05, -0.22, -0.2, 'B']] },
      { title: 'Ships over the hills', time: '22 April', caption: 'Unable to break the boom chain across the Golden Horn, Mehmed drags about 70 ships overland on greased logs behind Galata and launches them into the Horn, forcing the defenders to man the sea walls too.', move: { ofleet: [-0.05, 0.6] }, arrows: [[0.92, 0.6, 0.1, 0.92, 'B'], [0.05, 0.92, -0.05, 0.62, 'B']] },
      { title: 'The final assault', time: 'Before dawn, 29 May', caption: 'Wave after wave attacks the weakened Mesoteichion: first the irregulars, then the Anatolians. Both are thrown back at the stockade.', move: { bashi: [-0.27, 0.05], anat: [-0.28, -0.12] }, arrows: [[-0.55, 0.3, -0.25, 0.05, 'B'], [-0.55, -0.3, -0.25, -0.1, 'B']], broken: ['bashi'] },
      { title: 'The janissaries break in', time: 'Dawn', caption: 'Giustiniani is badly wounded and carried away; his men falter. The janissaries storm the breach, and Ottoman flags appear on a tower near the Kerkoporta.', move: { jan: [-0.15, 0.03], dG: [0.1, -0.05] }, arrows: [[-0.75, 0.05, -0.1, 0.05, 'B']], broken: ['dG', 'anat'] },
      { title: 'The City falls', time: 'Morning, 29 May', caption: 'Ottoman troops pour into the city. Constantine XI dies fighting. Venetian and Genoese ships escape from the Horn as the Byzantine Empire comes to an end.', move: { jan: [0.4, -0.05], dN: [0.15, 0.3], dS: [0.1, -0.5], fleetA: [0.92, -0.85] }, arrows: [[-0.1, 0.05, 0.45, -0.05, 'B'], [0.6, 0.65, 0.92, -0.85, 'A']], broken: ['dN', 'dS', 'dG'] },
    ],
  },

  'lepanto-1571': {
    scaleKm: 15,
    features: [
      { type: 'land', poly: [[-1, 0.8], [1, 0.75], [1, 1], [-1, 1]], label: 'Aetolian coast' },
      { type: 'land', poly: [[-1, -0.85], [1, -0.9], [1, -1], [-1, -1]], label: 'Peloponnese' },
      { type: 'town', at: [0.92, 0.85], label: 'Lepanto (Naupaktos)' },
    ],
    units: [
      u('barb', 'A', 'Left: Barbarigo (Venice)', 'ship', -0.45, 0.55),
      u('don', 'A', 'Centre: Don John (Real)', 'ship', -0.45, 0.05),
      u('doria', 'A', 'Right: Gianandrea Doria', 'ship', -0.45, -0.45),
      u('bazan', 'A', 'Reserve: Álvaro de Bazán', 'ship', -0.75, 0.05),
      u('galeass', 'A', 'Six galleasses', 'ship', -0.25, 0.05),
      u('sir', 'B', 'Right: Mehmed Şuluk', 'ship', 0.45, 0.6),
      u('ali', 'B', 'Centre: Ali Pasha (Sultana)', 'ship', 0.45, 0.05),
      u('uluc', 'B', 'Left: Uluç Ali', 'ship', 0.45, -0.5),
    ],
    phases: [
      { title: 'The fleets close', time: 'Morning, 7 October 1571', caption: 'Over 400 galleys meet in two long lines across the Gulf of Patras. The Holy League tows six heavily gunned Venetian galleasses out in front of its line.', move: {}, arrows: [[-0.45, 0.05, -0.2, 0.05, 'A'], [0.45, 0.05, 0.2, 0.05, 'B']] },
      { melee: [['barb', 'sir']], title: 'The galleasses open fire', time: 'About 10.30 a.m.', caption: 'The galleasses’ broadsides smash Ottoman galleys and break up their formation. On the northern flank, Şuluk tries to slip between Barbarigo and the shallows.', move: { sir: [-0.15, 0.68], barb: [-0.25, 0.55], ali: [0.1, 0.05] }, arrows: [[0.45, 0.6, -0.15, 0.7, 'B'], [-0.25, 0.05, 0.05, 0.05, 'A']] },
      { melee: [['don', 'ali']], title: 'Collision in the centre', time: 'Midday', caption: 'The flagships Real and Sultana crash together. Spanish arquebusiers and tercio infantry fight across the decks; Ali Pasha is killed and his banner is taken. In the south, Uluç Ali draws Doria away and opens a gap.', move: { don: [-0.02, 0.05], ali: [0.03, 0.05], uluc: [0.1, -0.75], doria: [-0.2, -0.75] }, arrows: [[-0.45, 0.05, -0.05, 0.05, 'A'], [0.45, -0.5, 0.1, -0.75, 'B'], [-0.45, -0.45, -0.2, -0.75, 'A']], broken: ['sir'] },
      { melee: [['uluc', 'don'], ['bazan', 'uluc']], title: 'The gap and the reserve', time: 'Early afternoon', caption: 'Uluç Ali turns into the gap and attacks the right of the League centre, seizing the Maltese flagship. Bazán’s reserve plugs the hole.', move: { uluc: [-0.15, -0.3], bazan: [-0.25, -0.2] }, arrows: [[0.1, -0.75, -0.15, -0.35, 'B'], [-0.75, 0.05, -0.28, -0.2, 'A']], broken: ['ali'] },
      { title: 'Victory', time: 'Afternoon', caption: 'The Ottoman centre and right are destroyed or driven ashore. Uluç Ali escapes with part of his squadron. About 12,000 Christian galley slaves are freed.', move: { uluc: [0.85, -0.6] }, arrows: [[-0.15, -0.3, 0.85, -0.6, 'B']], broken: ['ali', 'sir'] },
    ],
  },

  'breitenfeld-1631': {
    scaleKm: 5,
    features: [
      { type: 'ridge', points: [[-0.6, 0.38], [0, 0.45], [0.6, 0.38]], label: 'Imperial ridge' },
      { type: 'town', at: [0.05, 0.85], label: 'Breitenfeld' },
      { type: 'town', at: [0.4, -0.9], label: 'Podelwitz' },
    ],
    units: [
      u('ifl', 'B', 'Fürstenberg’s cavalry', 'cav', -0.55, 0.35),
      u('iter', 'B', 'Tilly’s tercios', 'inf', 0, 0.35),
      u('iart', 'B', 'Imperial guns', 'art', 0.05, 0.55),
      u('ipap', 'B', 'Pappenheim’s cuirassiers', 'cav', 0.55, 0.35),
      u('sax', 'A', 'Saxon army', 'inf', -0.55, -0.3),
      u('horn', 'A', 'Horn’s Swedish left', 'cav', -0.2, -0.3),
      u('swe', 'A', 'Swedish brigades', 'inf', 0.15, -0.3),
      u('gus', 'A', 'Gustavus & Banér’s cavalry', 'cav', 0.55, -0.3),
    ],
    phases: [
      { title: 'Two armies, two systems', time: 'Noon, 17 September 1631', caption: 'Tilly’s deep tercios stand on rising ground. Gustavus deploys his smaller, linear brigades with light regimental guns and musketeers mixed among the cavalry. Saxons hold the left.', move: {}, arrows: [] },
      { title: 'Pappenheim attacks', time: 'Early afternoon', caption: 'Pappenheim’s cuirassiers charge the Swedish right seven times. Each time, musket volleys from detachments among the Swedish horse break the charge before Banér’s cavalry counterattack.', move: { ipap: [0.65, -0.1] }, arrows: [[0.55, 0.3, 0.6, -0.15, 'B'], [0.55, -0.3, 0.65, -0.05, 'A']], broken: ['ipap'] },
      { title: 'The Saxons flee', time: 'Mid-afternoon', caption: 'Tilly’s tercios and Fürstenberg’s horse fall on the inexperienced Saxons, who flee within hours. The tercios begin a slow wheel to take the Swedes in the flank.', move: { sax: [-0.7, -0.9], ifl: [-0.5, -0.4], iter: [-0.4, -0.05] }, arrows: [[0, 0.35, -0.4, -0.1, 'B'], [-0.55, 0.3, -0.5, -0.35, 'B']], broken: ['sax'] },
      { title: 'Horn turns to face them', time: 'Late afternoon', caption: 'Gustav Horn swings the Swedish left round to form a new front. The flexible brigades redeploy far faster than the massive tercios can turn.', move: { horn: [-0.25, -0.45], swe: [-0.15, -0.2] }, arrows: [[-0.2, -0.3, -0.3, -0.45, 'A'], [0.15, -0.3, -0.12, -0.22, 'A']] },
      { title: 'Capturing the guns', time: 'Evening', caption: 'Gustavus leads his cavalry across the field and seizes the Imperial guns on the ridge, turning them on Tilly’s tercios. The Imperial army is shattered.', move: { gus: [0.05, 0.52] }, arrows: [[0.55, -0.3, 0.05, 0.5, 'A'], [0.05, 0.5, -0.35, -0.02, 'A']], broken: ['iter', 'ifl', 'ipap'], hidden: ['iart'] },
    ],
  },

  'blenheim-1704': {
    scaleKm: 6,
    features: [
      { type: 'water', poly: [[-1, -0.78], [1, -0.72], [1, -1], [-1, -1]], label: 'Danube' },
      { type: 'river', points: [[0.05, 0.95], [0, 0.4], [0.05, 0], [0, -0.75]], label: 'Nebel stream' },
      { type: 'marsh', poly: [[-0.08, 0.4], [0.12, 0.4], [0.12, -0.7], [-0.08, -0.7]] },
      { type: 'town', at: [-0.25, -0.55], label: 'Blindheim' },
      { type: 'town', at: [-0.25, 0.15], label: 'Oberglauheim' },
      { type: 'town', at: [-0.3, 0.72], label: 'Lutzingen' },
      { type: 'woods', at: [-0.1, 0.92], r: 0.18 },
    ],
    units: [
      u('fblin', 'B', 'French infantry in Blindheim', 'inf', -0.3, -0.5),
      u('fcav', 'B', 'Tallard’s cavalry', 'cav', -0.4, -0.15),
      u('fober', 'B', 'Marsin in Oberglauheim', 'inf', -0.32, 0.15),
      u('fbav', 'B', 'Bavarians (Elector)', 'inf', -0.4, 0.62),
      u('cutts', 'A', 'Cutts (British column)', 'inf', 0.35, -0.55),
      u('marl', 'A', 'Marlborough’s centre', 'cav', 0.35, -0.15),
      u('marlI', 'A', 'Centre infantry', 'inf', 0.35, 0.05),
      u('eug', 'A', 'Prince Eugene', 'cav', 0.35, 0.65),
    ],
    phases: [
      { title: 'Surprise across the Danube plain', time: 'Morning, 13 August 1704', caption: 'The Allies appear out of the morning haze. Tallard and Marsin hurriedly form up behind the marshy Nebel, anchoring their line on three villages.', move: {}, arrows: [] },
      { title: 'Pinning Blindheim', time: '1 p.m.', caption: 'Cutts storms Blindheim and is repulsed, but the French commander there pulls in reserve battalions until 27 are crammed in the village. Eugene attacks the Bavarians in the north.', move: { cutts: [-0.05, -0.55], eug: [-0.1, 0.65] }, arrows: [[0.35, -0.55, -0.15, -0.53, 'A'], [0.35, 0.65, -0.2, 0.65, 'A']] },
      { title: 'Crossing the Nebel', time: 'Afternoon', caption: 'Marlborough crosses the stream in the centre in strength. French cavalry counterattacks are beaten off with help from Eugene’s cavalry; Oberglauheim is contained.', move: { marl: [-0.12, -0.15], marlI: [-0.1, 0.05] }, arrows: [[0.35, -0.15, -0.1, -0.15, 'A'], [-0.4, -0.15, -0.18, -0.15, 'B']] },
      { title: 'Breakthrough', time: '5.30 p.m.', caption: 'Marlborough’s massed cavalry, supported by infantry and guns, charges the thin French centre and breaks it. French squadrons are driven into the Danube.', move: { marl: [-0.5, -0.35], fcav: [-0.6, -0.72] }, arrows: [[-0.12, -0.15, -0.55, -0.4, 'A'], [-0.4, -0.15, -0.6, -0.7, 'B']], broken: ['fcav'] },
      { title: 'Surrender of Blindheim', time: 'Evening', caption: 'Tallard is captured. Surrounded, the 10,000+ French troops in Blindheim surrender. Marsin and the Elector retreat from the north.', move: { cutts: [-0.15, -0.45], fbav: [-0.8, 0.75], fober: [-0.8, 0.35] }, arrows: [[-0.4, 0.62, -0.8, 0.75, 'B']], broken: ['fblin', 'fbav', 'fober'] },
    ],
  },

  'austerlitz-1805': {
    scaleKm: 8,
    features: [
      { type: 'hill', at: [0.05, 0.1], r: 0.3, label: 'Pratzen Heights' },
      { type: 'river', points: [[-0.2, 0.8], [-0.22, 0.3], [-0.25, -0.2], [-0.25, -0.75]], label: 'Goldbach' },
      { type: 'water', at: [0.0, -0.82], r: 0.14, label: 'Satschan ponds (frozen)' },
      { type: 'town', at: [-0.3, -0.62], label: 'Telnitz' },
      { type: 'town', at: [-0.3, -0.35], label: 'Sokolnitz' },
      { type: 'hill', at: [-0.45, 0.62], r: 0.1, label: 'Santon' },
      { type: 'town', at: [0.85, 0.0], label: 'Austerlitz' },
      { type: 'road', points: [[-0.95, 0.62], [0.95, 0.62]], label: 'Brünn–Olmütz road' },
    ],
    units: [
      u('lannes', 'A', 'Lannes & Murat', 'cav', -0.45, 0.55),
      u('soult', 'A', 'Soult (hidden in fog)', 'inf', -0.4, 0.05),
      u('guard', 'A', 'Imperial Guard', 'inf', -0.6, 0.25),
      u('davout', 'A', 'Davout (force-marched)', 'inf', -0.85, -0.75),
      u('bag', 'B', 'Bagration', 'inf', 0.15, 0.68),
      u('prat', 'B', 'Allied centre (Kolowrat)', 'inf', 0.1, 0.15),
      u('bux', 'B', 'Buxhoeveden’s columns', 'inf', 0.3, -0.15),
      u('rguard', 'B', 'Russian Imperial Guard', 'cav', 0.45, 0.35),
    ],
    phases: [
      { title: 'The bait', time: 'Dawn, 2 December 1805', caption: 'Napoleon has given up the Pratzen Heights and weakened his right to lure the Allies into attacking it. Allied columns stream down from the heights toward Telnitz and Sokolnitz.', move: { bux: [-0.05, -0.5], prat: [0.1, 0.05] }, arrows: [[0.3, -0.15, -0.15, -0.55, 'B']] },
      { title: 'Davout holds the right', time: '8–9 a.m.', caption: 'Davout’s corps, after a forced march from Vienna, arrives just in time to hold the villages along the Goldbach against greatly superior numbers.', move: { davout: [-0.4, -0.5], bux: [-0.15, -0.5] }, arrows: [[-0.85, -0.75, -0.38, -0.52, 'A']] },
      { title: 'The sun of Austerlitz', time: '9 a.m.', caption: 'As the fog lifts, Soult’s divisions climb out of the valley and storm the half-empty Pratzen Heights, splitting the Allied army in two.', move: { soult: [0.05, 0.12], prat: [0.4, 0.05] }, arrows: [[-0.4, 0.05, 0.02, 0.12, 'A']], broken: ['prat'] },
      { title: 'Guard against Guard', time: 'Midday', caption: 'The Russian Imperial Guard counterattacks on the heights and is beaten off by the French Guard cavalry. In the north, Lannes and Murat push back Bagration.', move: { rguard: [0.25, 0.25], guard: [-0.05, 0.3], lannes: [-0.1, 0.62], bag: [0.45, 0.75] }, arrows: [[0.45, 0.35, 0.25, 0.25, 'B'], [-0.6, 0.25, -0.05, 0.3, 'A'], [-0.45, 0.55, -0.1, 0.62, 'A']], broken: ['rguard', 'bag'] },
      { title: 'Trapped at the ponds', time: 'Afternoon', caption: 'Soult wheels south into the rear of the Allied left. Caught between Davout and Soult, the Allied columns break; some flee across the frozen ponds as French artillery shatters the ice.', move: { soult: [0.05, -0.45], bux: [0.0, -0.78] }, arrows: [[0.05, 0.1, 0.05, -0.42, 'A'], [-0.15, -0.5, 0.0, -0.78, 'B']], broken: ['bux'] },
    ],
  },

  'trafalgar-1805': {
    scaleKm: 12,
    features: [
      { type: 'land', poly: [[0.75, 1], [1, 1], [1, -1], [0.9, -1], [0.85, -0.3], [0.8, 0.4]], label: 'Spanish coast (Cape Trafalgar)' },
    ],
    units: [
      u('van', 'B', 'Allied van (Dumanoir)', 'ship', 0.25, 0.65),
      u('cen', 'B', 'Centre: Bucentaure (Villeneuve)', 'ship', 0.22, 0.15),
      u('rear', 'B', 'Rear: Santa Ana (Álava)', 'ship', 0.18, -0.35),
      u('grav', 'B', 'Squadron of Gravina', 'ship', 0.12, -0.72),
      u('nel', 'A', 'Weather column: Victory (Nelson)', 'ship', -0.85, 0.35),
      u('col', 'A', 'Lee column: Royal Sovereign (Collingwood)', 'ship', -0.85, -0.3),
    ],
    phases: [
      { title: 'England expects', time: 'Morning, 21 October 1805', caption: 'The Franco-Spanish fleet, wearing round to head back to Cádiz, forms a ragged crescent. Nelson approaches in two columns at right angles to it, signalling “England expects that every man will do his duty.”', move: {}, arrows: [[-0.85, 0.35, -0.2, 0.25, 'A'], [-0.85, -0.3, -0.2, -0.32, 'A']] },
      { title: 'Royal Sovereign breaks the line', time: 'About noon', caption: 'Collingwood’s flagship cuts through the allied rear astern of the Santa Ana, raking her stern. The rest of the lee column follows into a close-range melee.', move: { col: [0.18, -0.4] }, arrows: [[-0.4, -0.32, 0.18, -0.38, 'A']] },
      { title: 'Victory breaks the line', time: '12.45 p.m.', caption: 'After a punishing approach under fire, HMS Victory passes astern of Bucentaure and fires a devastating raking broadside into her stern, then engages Redoutable.', move: { nel: [0.22, 0.1] }, arrows: [[-0.3, 0.25, 0.22, 0.12, 'A']], broken: ['cen'] },
      { title: 'Nelson falls', time: '1.15 p.m.', caption: 'A marksman in Redoutable’s rigging shoots Nelson on Victory’s quarterdeck. The melee continues; the allied van turns back too late to help.', move: { van: [0.4, 0.3] }, arrows: [[0.25, 0.65, 0.4, 0.3, 'B']], broken: ['rear'] },
      { title: 'Annihilation', time: '4.30 p.m.', caption: 'Twenty-two allied ships are captured or destroyed without the loss of a British ship. Nelson dies hearing of the victory. Gravina’s survivors and Dumanoir’s van escape.', move: { grav: [0.7, -0.9], van: [0.65, 0.9] }, arrows: [[0.12, -0.72, 0.7, -0.9, 'B'], [0.4, 0.3, 0.65, 0.9, 'B']], broken: ['cen', 'rear', 'grav', 'van'] },
    ],
  },

  'borodino-1812': {
    scaleKm: 8,
    features: [
      { type: 'river', points: [[-0.3, 0.95], [-0.05, 0.6], [0.1, 0.4], [0.35, 0.25], [0.8, 0.35]], label: 'Kolocha' },
      { type: 'town', at: [0.0, 0.55], label: 'Borodino' },
      { type: 'fort', at: [0.2, 0.08], label: 'Raevsky Redoubt' },
      { type: 'fort', at: [0.2, -0.3], label: 'Bagration flèches' },
      { type: 'town', at: [0.3, -0.42], label: 'Semyonovskaya' },
      { type: 'town', at: [0.12, -0.78], label: 'Utitsa' },
      { type: 'woods', at: [-0.15, -0.6], r: 0.25, label: 'Utitsa woods' },
      { type: 'road', points: [[-0.95, 0.4], [0.0, 0.55], [0.95, 0.7]], label: 'New Smolensk road to Moscow' },
    ],
    units: [
      u('eug', 'A', 'Eugène (IV Corps)', 'inf', -0.35, 0.55),
      u('dav', 'A', 'Davout (I Corps)', 'inf', -0.4, -0.3),
      u('ney', 'A', 'Ney (III Corps)', 'inf', -0.5, -0.1),
      u('pon', 'A', 'Poniatowski (Poles)', 'inf', -0.5, -0.75),
      u('mur', 'A', 'Murat’s cavalry', 'cav', -0.55, 0.12),
      u('gard', 'A', 'Imperial Guard (held back)', 'inf', -0.8, 0.0),
      u('art', 'A', 'Grand batteries', 'art', -0.2, -0.05),
      u('barc', 'B', 'Barclay (1st Army)', 'inf', 0.3, 0.5),
      u('rae', 'B', 'Raevsky redoubt garrison', 'fort', 0.2, 0.08),
      u('bag', 'B', 'Bagration (2nd Army)', 'inf', 0.25, -0.28),
      u('tuch', 'B', 'Tuchkov at Utitsa', 'inf', 0.15, -0.75),
      u('res', 'B', 'Reserves & Cossacks', 'cav', 0.65, 0.05),
    ],
    phases: [
      { title: 'Napoleon’s frontal plan', time: '6 a.m., 7 September 1812', caption: 'Over 100 French guns open fire. Eugène storms the village of Borodino in the north as Davout and Ney prepare to assault the Bagration flèches.', move: { eug: [-0.05, 0.52] }, arrows: [[-0.35, 0.55, -0.05, 0.53, 'A'], [-0.2, -0.05, 0.15, -0.25, 'A']] },
      { title: 'The flèches', time: '7 a.m.–noon', caption: 'The flèches change hands repeatedly in savage fighting. Bagration is mortally wounded and the Russian left falls back behind the Semyonovskaya ravine. Poniatowski pushes through the Utitsa woods.', move: { dav: [0.12, -0.32], ney: [0.08, -0.18], bag: [0.45, -0.38], pon: [0.0, -0.75] }, arrows: [[-0.4, -0.3, 0.12, -0.32, 'A'], [-0.5, -0.1, 0.08, -0.18, 'A'], [-0.5, -0.75, 0.0, -0.75, 'A']], broken: ['bag'] },
      { title: 'The great redoubt', time: '2–3 p.m.', caption: 'After a massive bombardment, Eugène’s infantry assaults the Raevsky Redoubt while Caulaincourt’s cuirassiers ride in through its rear. The redoubt falls in a bloodbath.', move: { mur: [0.18, 0.15], eug: [0.1, 0.1] }, arrows: [[-0.55, 0.12, 0.2, 0.15, 'A'], [-0.05, 0.5, 0.15, 0.12, 'A']], broken: ['rae'] },
      { title: 'No Guard', time: 'Evening', caption: 'The Russians re-form a kilometre to the east. Napoleon refuses to commit the Imperial Guard so far from France. The Russians withdraw toward Moscow in order the next day.', move: { barc: [0.6, 0.45], bag: [0.6, -0.3], tuch: [0.55, -0.7], res: [0.8, 0.05] }, arrows: [[0.3, 0.5, 0.6, 0.45, 'B'], [0.45, -0.38, 0.6, -0.3, 'B']], broken: ['rae'] },
    ],
  },

  'waterloo-1815': {
    scaleKm: 4,
    features: [
      { type: 'ridge', points: [[-0.75, 0.22], [0, 0.28], [0.7, 0.22]], label: 'Mont-Saint-Jean ridge' },
      { type: 'fort', at: [-0.45, 0.0], label: 'Hougoumont' },
      { type: 'fort', at: [0.0, 0.08], label: 'La Haye Sainte' },
      { type: 'town', at: [0.52, 0.08], label: 'Papelotte' },
      { type: 'town', at: [0.0, -0.55], label: 'La Belle Alliance' },
      { type: 'town', at: [0.62, -0.62], label: 'Plancenoit' },
      { type: 'road', points: [[0, 0.95], [0, -0.95]], label: 'Brussels road' },
      { type: 'woods', at: [-0.5, 0.0], r: 0.14 },
    ],
    units: [
      u('wr', 'A', 'Wellington’s right', 'inf', -0.4, 0.3),
      u('wc', 'A', 'Allied centre', 'inf', 0.0, 0.3),
      u('wl', 'A', 'Allied left (Picton)', 'inf', 0.4, 0.3),
      u('hc', 'A', 'Household & Union brigades', 'cav', 0.15, 0.5),
      u('hg', 'A', 'Hougoumont garrison', 'fort', -0.45, 0.02),
      u('lhs', 'A', 'La Haye Sainte (KGL)', 'fort', 0.0, 0.09),
      u('pru', 'A', 'Prussians (Bülow, Blücher)', 'inf', 0.95, 0.2),
      u('rei', 'B', 'Reille (II Corps)', 'inf', -0.4, -0.35),
      u('der', 'B', 'D’Erlon (I Corps)', 'inf', 0.2, -0.35),
      u('ney', 'B', 'Ney’s cavalry', 'cav', -0.15, -0.45),
      u('lob', 'B', 'Lobau (VI Corps)', 'inf', 0.4, -0.55),
      u('gd', 'B', 'Imperial Guard', 'inf', 0.0, -0.7),
      u('fart', 'B', 'Grand battery', 'art', 0.1, -0.2),
    ],
    phases: [
      { title: 'Hougoumont', time: '11.30 a.m., 18 June 1815', caption: 'After waiting for the sodden ground to dry, Napoleon opens with an attack on the walled farm of Hougoumont. It becomes a battle within the battle that absorbs a whole French corps.', move: { rei: [-0.5, -0.1] }, arrows: [[-0.4, -0.35, -0.47, -0.05, 'B']] },
      { title: 'D’Erlon and the heavy cavalry', time: '1.30 p.m.', caption: 'Behind a grand battery, D’Erlon’s corps advances in huge columns against the Allied left. It is broken by Picton’s infantry and a charge of the Union and Household cavalry brigades, which then overreach and are cut up.', move: { der: [0.25, 0.15], hc: [0.25, -0.15] }, arrows: [[0.2, -0.35, 0.3, 0.18, 'B'], [0.15, 0.5, 0.25, -0.15, 'A']], broken: ['der'] },
      { title: 'Cavalry against squares', time: '4–6 p.m.', caption: 'Ney launches massed cavalry charges against the Allied centre, which forms infantry squares. The squares hold. La Haye Sainte falls at about 6.30 p.m. Prussians attack Plancenoit on the French right.', move: { ney: [-0.15, 0.25], pru: [0.62, -0.5], lob: [0.55, -0.45], lhs: [0.05, 0.35], hc: [0.15, 0.5] }, arrows: [[-0.15, -0.45, -0.15, 0.2, 'B'], [0.95, 0.2, 0.62, -0.48, 'A']], broken: ['ney', 'lhs'] },
      { title: 'La Garde recule!', time: '7.30 p.m.', caption: 'Napoleon sends in the Imperial Guard. As it climbs the slope, Maitland’s Foot Guards rise from the corn and fire, and the 52nd Foot wheels into its flank. The Guard falls back.', move: { gd: [-0.12, 0.15] }, arrows: [[0.0, -0.7, -0.12, 0.12, 'B'], [-0.4, 0.3, -0.18, 0.18, 'A']], broken: ['gd'] },
      { title: 'General advance', time: 'Dusk', caption: 'Wellington waves his whole line forward as the Prussians break through at Plancenoit. The French army dissolves into rout; Wellington and Blücher meet near La Belle Alliance.', move: { wr: [-0.3, -0.3], wc: [0.0, -0.35], wl: [0.3, -0.35], pru: [0.35, -0.6], gd: [-0.1, -0.85] }, arrows: [[0, 0.3, 0, -0.35, 'A'], [0.62, -0.5, 0.3, -0.6, 'A']], broken: ['gd', 'rei', 'der', 'lob', 'ney'] },
    ],
  },

  'sedan-1870': {
    scaleKm: 10,
    features: [
      { type: 'river', points: [[-0.95, -0.1], [-0.5, -0.05], [-0.35, 0.3], [-0.15, 0.1], [-0.05, -0.2], [0.3, -0.3], [0.95, -0.5]], label: 'Meuse' },
      { type: 'fort', at: [0.03, 0.03], label: 'Sedan fortress' },
      { type: 'town', at: [-0.25, 0.32], label: 'Floing' },
      { type: 'town', at: [0.02, 0.62], label: 'Illy' },
      { type: 'town', at: [0.32, -0.32], label: 'Bazeilles' },
      { type: 'river', points: [[0.4, 0.9], [0.38, 0.3], [0.32, -0.25]], label: 'Givonne' },
      { type: 'town', at: [-0.8, -0.2], label: 'Donchery' },
      { type: 'woods', at: [0.15, 0.75], r: 0.2, label: 'Bois de la Garenne' },
    ],
    units: [
      u('f1', 'B', 'French I Corps', 'inf', 0.25, 0.2),
      u('f12', 'B', 'French XII Corps (marines)', 'inf', 0.25, -0.25),
      u('f7', 'B', 'French VII Corps', 'inf', -0.2, 0.3),
      u('f5', 'B', 'French V Corps & reserve', 'inf', 0.0, 0.3),
      u('fcav', 'B', 'Margueritte’s cavalry', 'cav', -0.05, 0.45),
      u('bav', 'A', 'I Bavarian Corps', 'inf', 0.65, -0.55),
      u('sax', 'A', 'Saxon XII Corps', 'inf', 0.75, 0.1),
      u('gua', 'A', 'Prussian Guard', 'inf', 0.75, 0.55),
      u('xi', 'A', 'XI Corps', 'inf', -0.85, -0.3),
      u('v', 'A', 'V Corps', 'inf', -0.75, -0.45),
      u('gart', 'A', 'German artillery', 'art', 0.6, 0.35),
    ],
    phases: [
      { title: 'Bazeilles', time: 'Dawn, 1 September 1870', caption: 'MacMahon’s army is trapped in a bowl around Sedan. Bavarian troops attack across the Meuse into Bazeilles, defended house by house by French marine infantry.', move: { bav: [0.4, -0.4] }, arrows: [[0.65, -0.55, 0.38, -0.35, 'A']] },
      { title: 'Closing the east', time: 'Morning', caption: 'MacMahon is wounded; command passes between Ducrot and Wimpffen amid confusion. The Saxons and Prussian Guard push along the Givonne valley on the east side.', move: { sax: [0.5, 0.05], gua: [0.45, 0.55] }, arrows: [[0.75, 0.1, 0.48, 0.05, 'A'], [0.75, 0.55, 0.45, 0.55, 'A']] },
      { title: 'The ring closes', time: 'Midday', caption: 'Crossing at Donchery, the XI and V Corps march around the north of the loop. They meet the Prussian Guard near Illy, closing the encirclement. Over 500 German guns ring the heights.', move: { xi: [-0.35, 0.6], v: [-0.1, 0.82], gart: [0.2, 0.8] }, arrows: [[-0.85, -0.3, -0.35, 0.55, 'A'], [-0.75, -0.45, -0.1, 0.78, 'A']] },
      { title: 'The cavalry charges of Floing', time: 'Afternoon', caption: 'General Margueritte’s cavalry charges again and again at Floing to break out westward. Each charge is shot down. King Wilhelm watches: “Ah, the brave fellows!”', move: { fcav: [-0.35, 0.45] }, arrows: [[-0.05, 0.45, -0.38, 0.5, 'B']], broken: ['fcav', 'f7'] },
      { title: 'The white flag', time: 'Evening–2 September', caption: 'Under constant shelling the French crowd into the fortress. Napoleon III orders the white flag raised and surrenders himself and over 100,000 men.', move: { f1: [0.07, 0.07], f5: [-0.01, 0.07], f12: [0.07, -0.01], f7: [-0.01, 0.0] }, arrows: [], broken: ['f1', 'f5', 'f12', 'f7', 'fcav'] },
    ],
  },

  'tannenberg-1914': {
    scaleKm: 120,
    features: [
      { type: 'water', at: [0.75, 0.2], r: 0.18, label: 'Masurian Lakes' },
      { type: 'water', at: [-0.1, 0.35], r: 0.08 },
      { type: 'water', at: [0.25, -0.05], r: 0.07 },
      { type: 'woods', at: [0.1, -0.35], r: 0.28 },
      { type: 'town', at: [-0.05, 0.12], label: 'Hohenstein' },
      { type: 'town', at: [0.3, 0.5], label: 'Allenstein' },
      { type: 'town', at: [-0.3, -0.62], label: 'Neidenburg' },
      { type: 'town', at: [-0.65, -0.35], label: 'Usdau' },
      { type: 'town', at: [0.4, -0.7], label: 'Willenberg' },
      { type: 'front', points: [[-1, -0.9], [1, -0.9]], label: 'Russian border' },
    ],
    units: [
      u('xx', 'A', 'XX Corps (Scholtz)', 'inf', 0.0, 0.2),
      u('i', 'A', 'I Corps (François)', 'inf', -0.85, 0.15),
      u('xvii', 'A', 'XVII Corps (Mackensen)', 'inf', 0.6, 0.85),
      u('ir', 'A', 'I Reserve Corps (Below)', 'inf', 0.4, 0.85),
      u('rc', 'B', 'Russian XIII & XV Corps', 'inf', 0.0, -0.45),
      u('rl', 'B', 'Russian I Corps', 'inf', -0.55, -0.6),
      u('rr', 'B', 'Russian VI Corps', 'inf', 0.55, -0.45),
      u('renn', 'B', 'Rennenkampf (First Army, far away)', 'inf', 0.95, 0.95),
    ],
    phases: [
      { title: 'Into East Prussia', time: '20–25 August 1914', caption: 'Samsonov’s Second Army marches north into East Prussia, exhausted and poorly supplied. Reading uncoded Russian radio traffic, the Germans leave only a screen facing Rennenkampf and shift corps south by rail.', move: { rc: [0.0, -0.05], rl: [-0.55, -0.4], rr: [0.6, 0.0], i: [-0.75, -0.15] }, arrows: [[0, -0.45, 0, -0.08, 'B'], [-0.85, 0.15, -0.75, -0.12, 'A'], [0.6, 0.85, 0.55, 0.4, 'A']] },
      { title: 'The right flank collapses', time: '26 August', caption: 'Mackensen’s XVII Corps and Below’s I Reserve Corps, hurried south from the Rennenkampf front, rout the isolated Russian VI Corps near Bischofsburg.', move: { xvii: [0.55, 0.15], ir: [0.35, 0.35], rr: [0.7, -0.55] }, arrows: [[0.6, 0.85, 0.55, 0.18, 'A'], [0.6, 0.0, 0.7, -0.5, 'B']], broken: ['rr'] },
      { title: 'Usdau', time: '27 August', caption: 'François’ I Corps, supported by heavy artillery, breaks the Russian I Corps at Usdau on the other flank. The Russian centre keeps pushing north into the trap.', move: { i: [-0.6, -0.35], rl: [-0.75, -0.8], rc: [0.0, 0.05] }, arrows: [[-0.75, -0.15, -0.6, -0.33, 'A']], broken: ['rl'] },
      { title: 'The ring closes', time: '28–29 August', caption: 'François races east to Neidenburg and Willenberg, across the Russian line of retreat, while Mackensen drives south. The two pincers meet; the Russian centre is trapped in the forests.', move: { i: [0.3, -0.65], xvii: [0.35, -0.5], rc: [0.05, -0.3] }, arrows: [[-0.6, -0.35, 0.3, -0.65, 'A'], [0.55, 0.15, 0.35, -0.48, 'A']] },
      { title: 'Destruction of an army', time: '30 August', caption: 'Over 90,000 Russians surrender. Samsonov, unable to face the Tsar, shoots himself in the forest. Rennenkampf never arrives.', move: { xx: [0.0, -0.1] }, arrows: [[0, 0.2, 0, -0.1, 'A']], broken: ['rc', 'rl', 'rr'] },
    ],
  },

  'verdun-1916': {
    scaleKm: 20,
    features: [
      { type: 'river', points: [[-0.2, 0.95], [-0.1, 0.4], [-0.12, -0.2], [-0.05, -0.95]], label: 'Meuse' },
      { type: 'fort', at: [0.0, -0.4], label: 'Verdun' },
      { type: 'fort', at: [0.32, 0.25], label: 'Fort Douaumont' },
      { type: 'fort', at: [0.55, 0.05], label: 'Fort Vaux' },
      { type: 'town', at: [0.25, 0.0], label: 'Fleury' },
      { type: 'hill', at: [-0.55, 0.35], r: 0.13, label: 'Mort-Homme / Hill 304' },
      { type: 'road', points: [[-0.95, -0.95], [-0.5, -0.65], [-0.02, -0.42]], label: 'Voie Sacrée (to Bar-le-Duc)' },
      { type: 'woods', at: [0.25, 0.65], r: 0.2, label: 'Bois des Caures' },
      { type: 'front', points: [[-0.9, 0.7], [0, 0.8], [0.9, 0.6]], label: 'Front, 20 Feb 1916' },
    ],
    units: [
      u('ger1', 'B', 'German 5th Army (east bank)', 'inf', 0.3, 0.85),
      u('ger2', 'B', 'German VI Reserve Corps (west bank)', 'inf', -0.55, 0.8),
      u('gart', 'B', '1,200+ German guns', 'art', 0.15, 0.95),
      u('fr1', 'A', 'French XXX Corps (Driant)', 'inf', 0.25, 0.62),
      u('fr2', 'A', 'French west-bank divisions', 'inf', -0.5, 0.5),
      u('fres', 'A', 'Pétain’s rotated divisions', 'inf', -0.6, -0.75),
      u('fart', 'A', 'French artillery', 'art', -0.3, 0.0),
    ],
    phases: [
      { title: 'Operation Gericht', time: '21 February 1916', caption: 'After a nine-hour bombardment by over 1,200 guns, German infantry with flamethrowers advance on the east bank. Colonel Driant’s chasseurs die defending the Bois des Caures.', move: { ger1: [0.3, 0.55] }, arrows: [[0.15, 0.95, 0.25, 0.6, 'B'], [0.3, 0.85, 0.3, 0.55, 'B']], broken: ['fr1'] },
      { title: 'Douaumont falls; Pétain arrives', time: '25 February', caption: 'Fort Douaumont, almost ungarrisoned, is taken by a handful of Germans. Pétain takes command, rotating divisions through the battle and feeding them along the Voie Sacrée — one truck every few seconds.', move: { ger1: [0.32, 0.3], fr1: [0.15, 0.15], fres: [-0.1, -0.35] }, arrows: [[0.3, 0.55, 0.32, 0.3, 'B'], [-0.9, -0.9, -0.08, -0.38, 'A']] },
      { title: 'Mort-Homme and Vaux', time: 'March–June', caption: 'The Germans widen the attack to the west bank to silence French guns on Mort-Homme and Hill 304. Fort Vaux falls in June after its garrison runs out of water.', move: { ger2: [-0.55, 0.38], fr2: [-0.5, 0.15], ger1: [0.5, 0.08] }, arrows: [[-0.55, 0.8, -0.55, 0.42, 'B'], [0.32, 0.3, 0.52, 0.08, 'B']] },
      { title: 'High-water mark', time: 'June–July', caption: 'German attacks reach Fleury, within 5 km of Verdun, using phosgene gas. Then the Brusilov Offensive and the Somme draw German reserves away. “They shall not pass.”', move: { ger1: [0.25, 0.02], fr1: [0.15, -0.12] }, arrows: [[0.32, 0.25, 0.25, 0.03, 'B']] },
      { title: 'The French counteroffensive', time: '24 October–December', caption: 'Nivelle and Mangin use creeping barrages and heavy guns to retake Douaumont on 24 October and Vaux in November. By December most lost ground has been recovered at enormous cost.', move: { fr1: [0.35, 0.35], fres: [0.55, 0.15], ger1: [0.35, 0.55] }, arrows: [[0.15, -0.1, 0.32, 0.28, 'A'], [-0.1, -0.35, 0.55, 0.1, 'A']], broken: ['ger1'] },
    ],
  },

  'somme-1916': {
    scaleKm: 30,
    features: [
      { type: 'river', points: [[-0.95, -0.55], [-0.2, -0.5], [0.4, -0.6], [0.95, -0.55]], label: 'Somme' },
      { type: 'river', points: [[-0.4, 0.95], [-0.15, 0.4], [-0.1, -0.5]], label: 'Ancre' },
      { type: 'front', points: [[-0.05, 0.95], [0.0, 0.45], [0.05, 0.0], [0.15, -0.3], [0.1, -0.95]], label: 'Front line, 1 July' },
      { type: 'town', at: [0.0, 0.78], label: 'Beaumont-Hamel' },
      { type: 'town', at: [0.08, 0.45], label: 'Thiepval' },
      { type: 'town', at: [0.12, 0.02], label: 'Fricourt' },
      { type: 'town', at: [0.25, -0.22], label: 'Montauban' },
      { type: 'town', at: [0.4, 0.35], label: 'Pozières' },
      { type: 'town', at: [0.6, 0.15], label: 'Flers' },
      { type: 'town', at: [-0.7, -0.2], label: 'Albert' },
    ],
    units: [
      u('b8', 'A', 'British VIII & X Corps', 'inf', -0.2, 0.6),
      u('b15', 'A', 'British XV & XIII Corps', 'inf', -0.1, -0.15),
      u('fr6', 'A', 'French Sixth Army', 'inf', -0.05, -0.75),
      u('bart', 'A', '1,500 Allied guns', 'art', -0.5, 0.15),
      u('tank', 'A', 'First tanks (Mark I)', 'armor', -0.3, 0.1),
      u('g2', 'B', 'German 2nd Army (Below)', 'inf', 0.25, 0.55),
      u('g2s', 'B', 'German southern sector', 'inf', 0.3, -0.35),
      u('g1', 'B', 'German reserves', 'inf', 0.75, 0.3),
    ],
    phases: [
      { title: 'The great bombardment', time: '24 June–1 July 1916', caption: 'Allied guns fire about 1.5 million shells over a week, meant to destroy the German wire and trenches. But many shells are duds or shrapnel, and German troops shelter in dugouts up to 12 m deep.', move: {}, arrows: [[-0.5, 0.15, 0.2, 0.5, 'A'], [-0.5, 0.15, 0.25, -0.3, 'A']] },
      { title: '1 July: zero hour', time: '7.30 a.m., 1 July', caption: 'British battalions advance at walking pace. In the north, at Beaumont-Hamel and Thiepval, German machine-gunners emerge in time and the attack is massacred: 57,470 British casualties in a day. In the south, British and French troops take their objectives.', move: { b8: [-0.08, 0.6], b15: [0.2, -0.15], fr6: [0.25, -0.75] }, arrows: [[-0.2, 0.6, -0.05, 0.6, 'A'], [-0.1, -0.15, 0.22, -0.18, 'A'], [-0.05, -0.75, 0.25, -0.75, 'A']], broken: ['b8'] },
      { title: 'Attrition', time: 'July–August', caption: 'The battle becomes a grinding struggle for woods and villages: Mametz Wood, Delville Wood, High Wood. Australians take Pozières at heavy cost.', move: { b15: [0.35, 0.15], g2s: [0.5, -0.25], b8: [0.0, 0.55] }, arrows: [[0.2, -0.15, 0.38, 0.32, 'A']] },
      { title: 'Tanks at Flers', time: '15 September', caption: 'Tanks go into action for the first time at Flers–Courcelette. They cause shock but too few work for a breakthrough.', move: { tank: [0.55, 0.15], b15: [0.55, 0.2] }, arrows: [[-0.3, 0.1, 0.55, 0.15, 'A']] },
      { title: 'Mud and stalemate', time: 'November 1916', caption: 'Autumn rain turns the battlefield to mud. The offensive ends in mid-November with the Allies about 10 km forward. Over one million men have been killed or wounded.', move: { b8: [0.15, 0.7], g2: [0.4, 0.65], g1: [0.75, 0.4] }, arrows: [[0.0, 0.6, 0.15, 0.7, 'A']], broken: ['b8', 'b15', 'g2', 'g2s'] },
    ],
  },

  'stalingrad-1942': {
    scaleKm: 220,
    features: [
      { type: 'river', points: [[0.42, 0.95], [0.54, 0.4], [0.61, 0.0], [0.74, -0.5], [0.92, -0.95]], label: 'Volga' },
      { type: 'river', points: [[-0.9, 0.85], [-0.5, 0.5], [-0.35, 0.1], [-0.4, -0.3], [-0.85, -0.6]], label: 'Don' },
      { type: 'fort', at: [0.42, 0.02], label: 'Stalingrad' },
      { type: 'town', at: [-0.35, 0.02], label: 'Kalach' },
      { type: 'town', at: [-0.85, -0.9], label: 'Kotelnikovo' },
    ],
    units: [
      u('six', 'B', 'German 6th Army (Paulus)', 'inf', -0.25, 0.25),
      u('four', 'B', '4th Panzer Army', 'armor', 0.05, -0.5),
      u('rom3', 'B', 'Romanian 3rd Army', 'inf', -0.55, 0.55),
      u('rom4', 'B', 'Romanian 4th Army', 'inf', 0.25, -0.6),
      u('man', 'B', 'Manstein’s relief (Hoth)', 'armor', -0.85, -0.95),
      u('62a', 'A', '62nd Army (Chuikov)', 'inf', 0.5, 0.0),
      u('swf', 'A', 'Southwestern Front (Vatutin)', 'armor', -0.6, 0.92),
      u('stf', 'A', 'Stalingrad Front (Yeryomenko)', 'armor', 0.65, -0.65),
      u('donf', 'A', 'Don Front (Rokossovsky)', 'inf', 0.0, 0.85),
    ],
    phases: [
      { title: 'To the Volga', time: '23 August–September 1942', caption: 'After a massive Luftwaffe raid, the German 6th Army and 4th Panzer Army reach the Volga and fight their way into the city. Chuikov’s 62nd Army is pressed into a narrow strip along the river.', move: { six: [0.38, 0.05], four: [0.35, -0.2] }, arrows: [[-0.25, 0.25, 0.35, 0.05, 'B'], [0.05, -0.5, 0.33, -0.18, 'B']] },
      { title: 'Rattenkrieg', time: 'October–November', caption: 'House-to-house fighting in the tractor factory, the grain elevator and Pavlov’s House. Soviet troops stay close to the Germans to blunt their air power. Romanian armies guard the long flanks.', move: { '62a': [0.51, 0.0] }, arrows: [[0.45, -0.1, 0.42, 0.05, 'B'], [0.55, 0.0, 0.45, 0.02, 'A']] },
      { title: 'Operation Uranus', time: '19–20 November', caption: 'Soviet tank armies smash through the Romanian 3rd Army north-west of the city and the Romanian 4th Army to the south.', move: { swf: [-0.45, 0.35], stf: [0.1, -0.35], rom3: [-0.7, 0.3], rom4: [0.15, -0.8] }, arrows: [[-0.6, 0.92, -0.45, 0.38, 'A'], [0.65, -0.65, 0.12, -0.38, 'A']], broken: ['rom3', 'rom4'] },
      { title: 'The pocket closes', time: '23 November', caption: 'The two pincers meet at Kalach on the Don. About 300,000 Axis troops are trapped. Hitler forbids a breakout and promises an air supply that never comes close to what is needed.', move: { swf: [-0.33, 0.06], stf: [-0.22, -0.06], four: [0.25, 0.0], donf: [0.05, 0.45] }, arrows: [[-0.45, 0.35, -0.35, 0.08, 'A'], [0.1, -0.35, -0.24, -0.06, 'A']] },
      { title: 'Surrender', time: 'December 1942–2 February 1943', caption: 'Manstein’s relief attempt stalls about 50 km from the pocket. Operation Ring splits the starving 6th Army; Paulus surrenders on 31 January and the last troops on 2 February.', move: { man: [-0.45, -0.55], six: [0.35, 0.05] }, arrows: [[-0.85, -0.95, -0.45, -0.58, 'B'], [0.05, 0.45, 0.3, 0.1, 'A']], broken: ['six', 'four', 'man'] },
    ],
  },

  'kursk-1943': {
    scaleKm: 250,
    features: [
      { type: 'front', points: [[0.15, 0.95], [-0.05, 0.55], [-0.6, 0.45], [-0.7, 0.0], [-0.55, -0.45], [-0.05, -0.55], [0.15, -0.95]], label: 'Kursk salient, July 1943' },
      { type: 'fort', at: [0.05, 0.0], label: 'Kursk' },
      { type: 'town', at: [0.0, 0.85], label: 'Oryol' },
      { type: 'town', at: [0.0, -0.78], label: 'Belgorod' },
      { type: 'town', at: [0.3, -0.35], label: 'Prokhorovka' },
      { type: 'town', at: [0.0, 0.45], label: 'Ponyri' },
      { type: 'town', at: [0.05, -0.97], label: 'Kharkov' },
    ],
    units: [
      u('ninth', 'B', '9th Army (Model)', 'armor', 0.0, 0.72),
      u('hoth', 'B', '4th Panzer Army (Hoth)', 'armor', -0.15, -0.7),
      u('ss', 'B', 'II SS Panzer Corps', 'armor', 0.12, -0.68),
      u('kemp', 'B', 'Army Detachment Kempf', 'armor', 0.35, -0.78),
      u('cen', 'A', 'Central Front (Rokossovsky)', 'inf', 0.0, 0.38),
      u('vor', 'A', 'Voronezh Front (Vatutin)', 'inf', 0.0, -0.35),
      u('steppe', 'A', 'Steppe Front (Konev)', 'inf', 0.7, 0.0),
      u('5gta', 'A', '5th Guards Tank Army (Rotmistrov)', 'armor', 0.7, -0.25),
      u('bryansk', 'A', 'Bryansk & Western Fronts', 'armor', 0.5, 0.85),
    ],
    phases: [
      { title: 'Operation Citadel', time: '5 July 1943', caption: 'German armies attack both shoulders of the Kursk salient with new Tiger and Panther tanks. They run into deep minefields and anti-tank strongpoints built over three months.', move: { ninth: [0.0, 0.52], hoth: [-0.1, -0.5], ss: [0.12, -0.5] }, arrows: [[0, 0.72, 0, 0.5, 'B'], [-0.15, -0.7, -0.1, -0.48, 'B'], [0.12, -0.68, 0.14, -0.48, 'B']] },
      { title: 'Stalled in the north', time: '5–10 July', caption: 'Model’s 9th Army gains only about 12 km against Rokossovsky’s defences around Ponyri and Olkhovatka before grinding to a halt.', move: { ninth: [0.0, 0.47] }, arrows: [[0, 0.3, 0, 0.45, 'A']], broken: ['ninth'] },
      { title: 'Prokhorovka', time: '12 July', caption: 'In the south, the II SS Panzer Corps nears Prokhorovka. Rotmistrov’s 5th Guards Tank Army counterattacks head-on in one of the largest tank battles ever fought, suffering heavy losses but stopping the advance.', move: { ss: [0.25, -0.35], '5gta': [0.33, -0.3], hoth: [-0.05, -0.3], vor: [0.05, -0.2] }, arrows: [[0.12, -0.5, 0.25, -0.36, 'B'], [0.7, -0.25, 0.35, -0.3, 'A']] },
      { title: 'Citadel cancelled; Kutuzov', time: '12–13 July', caption: 'The Soviets launch Operation Kutuzov against the Oryol bulge behind Model. With the Allies landing in Sicily, Hitler calls off Citadel.', move: { bryansk: [0.15, 0.75], ninth: [-0.1, 0.8] }, arrows: [[0.5, 0.85, 0.15, 0.78, 'A']], broken: ['ss', 'hoth'] },
      { title: 'Rumyantsev', time: '3–23 August', caption: 'Operation Rumyantsev retakes Belgorod and then Kharkov on 23 August. The strategic initiative in the east passes permanently to the Red Army.', move: { steppe: [0.1, -0.85], vor: [-0.05, -0.75], hoth: [-0.2, -0.95], kemp: [0.35, -0.98], ss: [0.2, -0.95] }, arrows: [[0.7, 0.0, 0.12, -0.82, 'A'], [0.05, -0.2, -0.05, -0.72, 'A']], broken: ['hoth', 'ss', 'kemp', 'ninth'] },
    ],
  },

  'normandy-1944': {
    scaleKm: 110,
    features: [
      { type: 'water', poly: [[-1, 0.4], [-0.82, 0.38], [-0.82, 0.95], [-0.62, 0.95], [-0.6, 0.38], [0.0, 0.48], [0.5, 0.45], [1, 0.5], [1, 1], [-1, 1]], label: 'English Channel' },
      { type: 'town', at: [-0.72, 0.38], label: 'Utah' },
      { type: 'town', at: [-0.38, 0.44], label: 'Omaha' },
      { type: 'town', at: [0.0, 0.48], label: 'Gold' },
      { type: 'town', at: [0.18, 0.48], label: 'Juno' },
      { type: 'town', at: [0.38, 0.47], label: 'Sword' },
      { type: 'fort', at: [0.38, 0.05], label: 'Caen' },
      { type: 'town', at: [-0.45, -0.25], label: 'Saint-Lô' },
      { type: 'town', at: [0.4, -0.55], label: 'Falaise' },
      { type: 'woods', at: [-0.2, -0.15], r: 0.3, label: 'Bocage' },
    ],
    units: [
      u('usab', 'A', 'US 82nd & 101st Airborne', 'air', -0.95, 0.9),
      u('ukab', 'A', 'British 6th Airborne', 'air', 0.6, 0.95),
      u('utah', 'A', 'US VII Corps (Utah)', 'inf', -0.48, 0.64),
      u('omaha', 'A', 'US V Corps (Omaha)', 'inf', -0.28, 0.82),
      u('gold', 'A', 'British XXX Corps (Gold)', 'inf', 0.0, 0.8),
      u('juno', 'A', '3rd Canadian Division (Juno)', 'inf', 0.18, 0.8),
      u('sword', 'A', 'British 3rd Division (Sword)', 'inf', 0.38, 0.8),
      u('g709', 'B', '709th & 91st Divisions', 'inf', -0.75, 0.15),
      u('g352', 'B', '352nd Division', 'inf', -0.35, 0.28),
      u('g716', 'B', '716th Division', 'inf', 0.15, 0.3),
      u('pz21', 'B', '21st Panzer Division', 'armor', 0.45, -0.1),
      u('pzres', 'B', 'Panzer reserves (Panzer Lehr, 12th SS)', 'armor', 0.05, -0.45),
    ],
    phases: [
      { title: 'Night drop', time: 'Night of 5–6 June 1944', caption: 'Over 13,000 American paratroopers drop behind Utah Beach and British 6th Airborne seizes bridges east of Sword. Scattered drops cause chaos on both sides.', move: { usab: [-0.7, 0.2], ukab: [0.55, 0.3] }, arrows: [[-0.95, 0.9, -0.7, 0.22, 'A'], [0.6, 0.95, 0.55, 0.32, 'A']] },
      { title: 'D-Day', time: '6.30 a.m., 6 June', caption: 'After naval and air bombardment, about 156,000 troops land on five beaches. Utah, Gold, Juno and Sword go well; at Omaha, the 352nd Division pins the Americans on the beach for hours until small groups climb the bluffs.', move: { utah: [-0.72, 0.3], omaha: [-0.38, 0.4], gold: [0.0, 0.38], juno: [0.18, 0.35], sword: [0.38, 0.38] }, arrows: [[-0.48, 0.64, -0.7, 0.36, 'A'], [-0.28, 0.82, -0.37, 0.42, 'A'], [0, 0.8, 0, 0.4, 'A'], [0.18, 0.8, 0.18, 0.37, 'A'], [0.38, 0.8, 0.38, 0.4, 'A']], broken: ['g716'] },
      { title: 'Battle of the bocage', time: 'June–July', caption: 'The beachheads link up. The British and Canadians are held around Caen by panzer divisions, while Americans fight hedge by hedge through the bocage toward Saint-Lô and take Cherbourg.', move: { utah: [-0.65, 0.0], omaha: [-0.4, -0.1], gold: [0.05, 0.1], juno: [0.25, 0.1], sword: [0.4, 0.15], pzres: [0.25, -0.05], g352: [-0.4, -0.3] }, arrows: [[-0.38, 0.4, -0.4, -0.08, 'A'], [0.4, 0.38, 0.38, 0.12, 'A'], [0.05, -0.45, 0.25, -0.08, 'B']], broken: ['g709'] },
      { title: 'Operation Cobra', time: '25 July', caption: 'After carpet bombing, US forces break through west of Saint-Lô. Patton’s Third Army pours into Brittany and swings east.', move: { omaha: [-0.2, -0.7], utah: [-0.55, -0.85] }, arrows: [[-0.4, -0.1, -0.2, -0.68, 'A'], [-0.65, 0.0, -0.55, -0.82, 'A']], broken: ['g352'] },
      { title: 'The Falaise Pocket', time: '12–21 August', caption: 'A German counterattack at Mortain fails. American, Canadian and Polish forces close the Falaise Pocket, trapping much of two German armies. Paris is liberated on 25 August.', move: { juno: [0.35, -0.45], omaha: [0.2, -0.7], pzres: [0.15, -0.55], pz21: [0.3, -0.5] }, arrows: [[0.25, 0.1, 0.35, -0.43, 'A'], [-0.2, -0.7, 0.18, -0.68, 'A']], broken: ['pzres', 'pz21'] },
    ],
  },

  'berlin-1945': {
    scaleKm: 160,
    features: [
      { type: 'river', points: [[0.65, 0.95], [0.6, 0.4], [0.6, 0.0], [0.62, -0.4], [0.5, -0.95]], label: 'Oder & Neisse' },
      { type: 'ridge', points: [[0.42, 0.35], [0.4, 0.05]], label: 'Seelow Heights' },
      { type: 'fort', at: [-0.2, 0.1], label: 'Berlin' },
      { type: 'river', points: [[-0.95, 0.3], [-0.5, 0.2], [-0.2, 0.1]], label: 'Havel/Spree' },
      { type: 'town', at: [-0.05, -0.45], label: 'Halbe' },
      { type: 'town', at: [-0.55, 0.15], label: 'Ketzin' },
      { type: 'river', points: [[-0.95, -0.5], [-0.85, 0.2], [-0.8, 0.95]], label: 'Elbe' },
    ],
    units: [
      u('zhu', 'A', '1st Belorussian Front (Zhukov)', 'armor', 0.72, 0.2),
      u('kon', 'A', '1st Ukrainian Front (Konev)', 'armor', 0.65, -0.7),
      u('rok', 'A', '2nd Belorussian Front (Rokossovsky)', 'inf', 0.75, 0.85),
      u('chu', 'A', '8th Guards Army (Chuikov)', 'inf', 0.55, 0.25),
      u('g9', 'B', '9th Army (Busse)', 'inf', 0.38, 0.2),
      u('g4', 'B', '4th Panzer Army', 'armor', 0.35, -0.6),
      u('gber', 'B', 'Berlin garrison (Weidling)', 'fort', -0.17, 0.17),
      u('wenck', 'B', '12th Army (Wenck)', 'inf', -0.85, -0.05),
    ],
    phases: [
      { title: 'Seelow Heights', time: '16 April 1945', caption: 'Zhukov attacks from the Küstrin bridgehead with a huge bombardment and searchlights meant to blind the defenders. Dug in on the Seelow Heights, the 9th Army inflicts heavy losses.', move: { chu: [0.45, 0.22] }, arrows: [[0.72, 0.2, 0.46, 0.22, 'A']] },
      { title: 'Breakthrough', time: '17–20 April', caption: 'The heights fall after three days. To the south, Konev crosses the Neisse and his tank armies race north toward Berlin, competing with Zhukov.', move: { zhu: [0.15, 0.3], chu: [0.2, 0.2], kon: [0.1, -0.35], g4: [0.35, -0.85] }, arrows: [[0.45, 0.22, 0.18, 0.25, 'A'], [0.65, -0.7, 0.1, -0.35, 'A']], broken: ['g4'] },
      { title: 'Encirclement', time: '25 April', caption: 'Soviet fronts meet at Ketzin, west of Berlin, encircling the city. On the Elbe at Torgau, Soviet and American troops meet. The 9th Army is trapped in the Halbe pocket; Wenck’s relief cannot get through.', move: { zhu: [-0.3, 0.3], kon: [-0.45, -0.05], g9: [-0.05, -0.42], rok: [0.3, 0.75], wenck: [-0.65, -0.25] }, arrows: [[0.15, 0.3, -0.5, 0.18, 'A'], [0.1, -0.35, -0.5, 0.1, 'A'], [-0.85, -0.05, -0.65, -0.25, 'B']], broken: ['g9'] },
      { title: 'Storming the Reichstag', time: '28 April–2 May', caption: 'Soviet assault groups fight street by street into the city centre. Hitler kills himself on 30 April; the Red Banner is raised over the Reichstag. General Weidling surrenders Berlin on 2 May.', move: { chu: [-0.18, 0.08], zhu: [-0.22, 0.2], kon: [-0.25, -0.02] }, arrows: [[0.2, 0.2, -0.15, 0.1, 'A'], [-0.45, -0.05, -0.25, 0.05, 'A']], broken: ['gber', 'g9', 'wenck'] },
    ],
  },
};

export const REPLAYS = layRivers({ ...BASE, ...part1, ...part2, ...part3, ...part4, ...part5, ...part6, ...part7, ...part8, ...part9, ...part10, ...part11, ...part12, ...part13, ...part14 });

export const hasReplay = (id) => Boolean(REPLAYS[id]);
