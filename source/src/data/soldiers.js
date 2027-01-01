// The soldiers' gallery: one man of each people and time, built and photographed in Blender from the website's own figures
// (tools/blender/characters). Pictures: data/soldiers/<id>.webp (whole) and <id>-face.webp.
// year: the year his dress is taken from. Dress differed from man to man and place to place; each stands for a type, no one is a portrait.
import { ERAS } from './eras.js';
import { nationOf } from '../components/diorama/kits.js';

const S = (id, nation, people, year, name, text) => ({ id, nation, people, year, name, text, era: (ERAS.find((e) => year >= e.start && year < e.end) || ERAS[ERAS.length - 1]).id });
export const SOLDIERS = [
  S('legionary', 'rome', 'Roman', 120, 'Roman legionary', 'Iron helmet with cheek guards, armour of laced iron hoops over a woollen tunic, the curved scutum and a heavy javelin, the pilum. The short sword hangs at his side.'),
  S('late-roman', 'rome', 'Roman', 378, 'Late Roman infantryman', 'By the time of Adrianople the curved shield had given way to a large oval or round one, and the javelin to a spear. Long-sleeved tunic, close-fitting trousers, and a ridge helmet made in two halves.'),
  S('goth', 'germanic', 'Germanic', 378, 'Gothic warrior', 'Spear and round shield, as most Gothic foot carried them. Mail and a helmet like his were costly and belonged to the better-off fighters.'),
  S('byzantine-550', 'byzantine', 'Byzantine', 550, 'Eastern Roman infantryman', 'A soldier of Justinian’s wars in mail, with a crested ridge helmet, a spear and a big shield. Many of his comrades had only a tunic and a shield.'),
  S('sasanian', 'persian', 'Persian', 636, 'Sasanian Persian infantryman', 'Belted tunic over wide trousers, a tall felt cap, a spear and a large shield. The armoured horsemen were the elite; men like him filled the line.'),
  S('arab-636', 'arab', 'Arab', 636, 'Arab infantryman, seventh century', 'A well-equipped man: mail over a long tunic, a conical helmet with a mail curtain, a leather shield and a spear. Armour was prized, and often captured or bought.'),
  S('frank', 'france', 'French', 732, 'Frankish warrior', 'A well-equipped foot soldier of the age of Charles Martel: iron helmet, mail shirt, round wooden shield with an iron boss, and a spear.'),
  S('viking', 'viking', 'Norse', 878, 'Norse warrior', 'Wool tunic, leg wraps, round limewood shield and spear. Helmets were conical or rounded; no horned helmet of the period has ever been found.'),
  S('saxon', 'saxon', 'Anglo-Saxon', 878, 'West Saxon warrior', 'One of King Alfred’s men at the time of Edington. Shield and spear made the shield wall. Iron armour was for men of means; he has none.'),
  S('norman', 'france', 'French', 1066, 'Norman infantryman', 'Conical helmet with a nose guard, a mail shirt, and the long kite shield that also covers the leg, all shown on the Bayeux Tapestry.'),
  S('crusader', 'crusader', 'Crusader states', 1187, 'Crusader man-at-arms', 'A soldier of the Kingdom of Jerusalem in the year of Hattin. A cloth surcoat with the cross kept the sun off the hot mail beneath.'),
  S('ayyubid', 'arab', 'Arab', 1187, 'Ayyubid foot soldier', 'A man of Saladin’s armies: turban, loose tunic and trousers, a round shield and a spear.'),
  S('mongol', 'steppe', 'Steppe peoples', 1241, 'Mongol archer', 'A fur-trimmed cap against the cold, a belted coat, and the composite bow of horn and sinew, the weapon that decided most Mongol battles. Nearly all fought on horseback.'),
  S('teutonic', 'teutonic', 'Teutonic Order', 1242, 'Soldier of the Teutonic Order', 'A foot soldier of the Order in mail and an iron hat. The black cross on white was its sign; the knights themselves fought mounted.'),
  S('rus', 'russia', 'Russian', 1242, 'Rus warrior', 'A soldier of Novgorod at the time of Lake Peipus: pointed helmet with a mail curtain, armour of small iron plates, and a tall almond-shaped shield.'),
  S('mamluk', 'arab', 'Arab', 1260, 'Soldier of the Mamluk army', 'From the army that stopped the Mongols at Ain Jalut. The mamluks themselves fought on horseback; foot soldiers stood with them.'),
  S('swiss', 'swiss', 'Swiss', 1386, 'Swiss foot soldier', 'A man of the Confederation in the year of Sempach, in an iron hat and mail, holding a long spear. The halberd was the weapon the Swiss were known for.'),
  S('pole-1410', 'poland', 'Polish', 1410, 'Polish man-at-arms', 'Plate on arms and legs, a bascinet with a mail collar, and a coat in his lord’s colours over the body armour, as at Grunwald.'),
  S('english-archer', 'britain', 'British', 1415, 'English longbowman', 'The bow is as tall as the man. An archer wore little protection, here only a hood and a thick jacket, so that he could move and draw.'),
  S('french-knight', 'france', 'French', 1415, 'French man-at-arms', 'Plate on arms and legs and a bascinet, shown here without its visor, at the time of Agincourt. In the mud, the weight wore men out.'),
  S('hussite', 'bohemia', 'Bohemian', 1420, 'Hussite fighter', 'Townsmen and farmers with iron hats and plain clothes. They fought from behind a wall of war wagons, with flails, spears, crossbows and early handguns.'),
  S('janissary', 'ottoman', 'Ottoman', 1453, 'Janissary archer', 'The Sultan’s household infantry. The tall white felt cap, the börk, with its spoon-holder, marked them out from every other soldier.'),
  S('azab', 'azab', 'Ottoman', 1453, 'Azab', 'Light infantry raised for the campaign. They stood in front of the janissaries in their own clothes, with spear and shield, sword or bow.'),
  S('byzantine-1453', 'byzantine', 'Byzantine', 1453, 'Defender of Constantinople', 'Few men were left to hold the walls: about 7,000 by most estimates. This one has a hood, a western-style shield and a spear.'),
  S('landsknecht', 'germany', 'German', 1525, 'Landsknecht', 'A German mercenary of the year of Pavia, with broad hat and long pike. Only the front ranks usually had armour.'),
  S('spaniard', 'spain', 'Spanish', 1525, 'Spanish pikeman', 'Pikemen in breastplate and helmet covered the men with firearms. Together they made Spain’s infantry the most feared of the century.'),
  S('janissary-1526', 'ottoman', 'Ottoman', 1526, 'Janissary with handgun', 'By Mohács many janissaries carried matchlock guns. Cap, coat and sash had changed little since 1453.'),
  S('swede-1632', 'sweden', 'Swedish', 1632, 'Swedish infantryman', 'A pikeman of Gustavus Adolphus: iron helmet, breastplate, baggy breeches, and stockings tied below the knee.'),
  S('newmodel', 'britain', 'British', 1645, 'New Model Army pikeman', 'Parliament’s new army was the first in England to be clothed in red as a whole.'),
  S('french-1709', 'france', 'French', 1709, 'French infantryman', 'Grey-white coat with coloured cuffs, and the three-cornered hat. Musket and socket bayonet had replaced the pike.'),
  S('swede-1709', 'sweden', 'Swedish', 1709, 'Carolean infantryman', 'Blue and yellow, as the men of Charles XII wore at Poltava.'),
  S('russian-1709', 'russia', 'Russian', 1709, 'Infantryman of Peter the Great', 'Peter dressed his new regiments in western coats. Green became the usual colour, though cloth varied with supply.'),
  S('redcoat-1745', 'britain', 'British', 1745, 'British redcoat', 'The red coat with blue facings and lace, white gaiters and a flintlock musket, as at Fontenoy and Culloden.'),
  S('prussian-1757', 'prussia', 'Prussian', 1757, 'Prussian musketeer', 'Drilled to load and fire faster than his enemies. Blue coat with red facings, and black gaiters.'),
  S('austrian-1757', 'austria', 'Austrian', 1757, 'Austrian musketeer', 'Maria Theresa’s infantry wore white coats with coloured facings, here red.'),
  S('french-1812', 'france', 'French', 1812, 'French fusilier', 'Shako with the eagle plate, short blue coat with white front and crossed belts: the infantry that marched to Moscow.'),
  S('british-1815', 'britain', 'British', 1815, 'British infantryman', 'The 1812-pattern shako with its high front, and grey trousers, as worn at Waterloo.'),
  S('highlander', 'scotland', 'British', 1815, 'Highland infantryman', 'Kilt, hose and the feathered bonnet with the British red jacket. Three kilted regiments fought at Waterloo.'),
  S('russian-1812', 'russia', 'Russian', 1812, 'Russian infantryman', 'Dark green coat, white summer trousers and a shako, as at Borodino.'),
  S('prussian-1815', 'prussia', 'Prussian', 1815, 'Prussian infantryman', 'Dark blue coat and grey trousers. Many of Blücher’s men in 1815 were recently raised and far less evenly dressed.'),
  S('austrian-1809', 'austria', 'Austrian', 1809, 'Austrian infantryman', 'White coat and coloured facings, as at Aspern and Wagram.'),
  S('russian-1854', 'russia', 'Russian', 1854, 'Russian infantryman', 'The long grey-brown greatcoat and flat cap in which the army fought much of the Crimean War.'),
  S('redshirt', 'italy', 'Italian', 1860, 'Garibaldian redshirt', 'One of the volunteers who followed Garibaldi to Sicily. Many had little uniform beyond the red shirt.'),
  S('prussian-1870', 'prussia', 'Prussian', 1870, 'Prussian infantryman', 'Dark blue tunic, trousers tucked into boots, and the spiked leather helmet.'),
  S('french-1870', 'france', 'French', 1870, 'French infantryman', 'Blue greatcoat with the skirts buttoned back, red trousers, white gaiters and kepi. His Chassepot rifle outranged the Prussian one.'),
  S('ottoman-1877', 'ottoman', 'Ottoman', 1877, 'Ottoman infantryman', 'Dark blue uniform and fez, as worn by the defenders of Plevna.'),
  S('french-1914', 'france', 'French', 1914, 'French infantryman', 'He went to war in August 1914 in blue and bright red. The losses of the first months ended that.'),
  S('german-1916', 'germany', 'German', 1916, 'German infantryman', 'Field grey and the new steel helmet, which began to replace the spiked leather one in 1916.'),
  S('british-1916', 'britain', 'British', 1916, 'British “Tommy”', 'Khaki, puttees, webbing and the broad-brimmed steel helmet, as on the Somme.'),
  S('french-1916', 'france', 'French', 1916, 'French poilu', 'Horizon blue and the Adrian helmet, the first modern steel helmet issued to a whole army.'),
  S('ottoman-1915', 'ottoman', 'Ottoman', 1915, 'Ottoman infantryman', 'A defender of Gallipoli in khaki, with the cloth-wound sun helmet called the kabalak.'),
  S('russian-1916', 'russia', 'Russian', 1916, 'Russian infantryman', 'Khaki tunic, peaked cap and high boots, at the time of the Brusilov offensive.'),
  S('pole-1920', 'poland', 'Polish', 1920, 'Polish infantryman', 'The new Polish army wore what it could get; French helmets and equipment were common at Warsaw in 1920.'),
  S('republican', 'spain', 'Spanish', 1937, 'Spanish Republican soldier', 'The People’s Army of the Republic used mixed clothing and arms. This man has an Adrian-type helmet.'),
  S('finn', 'finland', 'Finnish', 1939, 'Finnish infantryman', 'Grey wool and a German-type helmet. In the Winter War many wore white covers over this.'),
  S('german-1943', 'germany', 'German', 1943, 'German infantryman', 'Field-grey wool, short boots with gaiters in place of the old high ones, and a bolt-action rifle.'),
  S('soviet', 'ussr', 'Soviet', 1943, 'Red Army infantryman', 'Khaki tunic with the stand collar brought back in 1943, high boots and a steel helmet.'),
  S('british-1944', 'britain', 'British', 1944, 'British infantryman', 'Battledress of thick wool with a short blouse, webbing and the helmet little changed since 1916.'),
  S('american', 'usa', 'American', 1944, 'American infantryman', 'Olive drab field jacket, canvas leggings and the M1 helmet, as in Normandy.'),
];
export const SOLDIER_BY_ID = Object.fromEntries(SOLDIERS.map((s) => [s.id, s]));
export const PEOPLES = [...new Set(SOLDIERS.map((s) => s.people))].sort();

const base = () => new URL('data/soldiers/', document.baseURI).href;
export const portrait = (s) => `${base()}${s.id}-face.webp`, fullPicture = (s) => `${base()}${s.id}.webp`;

// The years (and, where a people had more than one army, the side) for which each man can stand. Dress changed fast in later
// times: where nobody fits, a battle shows nobody.
const FITS = {
  legionary: [100, 200], 'late-roman': [290, 430], goth: [250, 490, /goth|thervingi|greuthungi/], 'byzantine-550': [490, 660], sasanian: [500, 651], 'arab-636': [620, 750], frank: [700, 900], viking: [790, 1070], saxon: [780, 1066, /engl|wessex|mercia/], norman: [1040, 1130, /norman/],
  crusader: [1099, 1250], ayyubid: [1171, 1250, /ayyub|saladin/], mongol: [1200, 1400, /mongol|horde|ilkhan|tatar/], teutonic: [1200, 1350], rus: [1150, 1380], mamluk: [1250, 1330, /mamluk/], swiss: [1330, 1400], 'pole-1410': [1380, 1430, /poland|polish/], 'english-archer': [1340, 1480, /engl|york|lancast/],
  'french-knight': [1380, 1440], hussite: [1419, 1436], janissary: [1389, 1499], azab: [0, 0], 'byzantine-1453': [1440, 1453], landsknecht: [1500, 1547], spaniard: [1500, 1545], 'janissary-1526': [1514, 1560], 'swede-1632': [1618, 1650], newmodel: [1645, 1651, /parliament|new model/],
  'french-1709': [1701, 1725], 'swede-1709': [1697, 1721], 'russian-1709': [1704, 1721], 'redcoat-1745': [1740, 1763, /^(?!.*jacobite)/], 'prussian-1757': [1740, 1763], 'austrian-1757': [1740, 1763], 'french-1812': [1806, 1815], 'british-1815': [1813, 1815], highlander: [0, 0], 'russian-1812': [1811, 1815], 'prussian-1815': [1809, 1815], 'austrian-1809': [1806, 1815],
  'russian-1854': [1853, 1856], redshirt: [1860, 1867, /garibald|redshirt|thousand/], 'prussian-1870': [1860, 1880], 'french-1870': [1867, 1871], 'ottoman-1877': [1870, 1890], 'french-1914': [1914, 1914], 'german-1916': [1916, 1918], 'british-1916': [1916, 1918], 'french-1916': [1916, 1918], 'ottoman-1915': [1914, 1918], 'russian-1916': [1914, 1917],
  'pole-1920': [1919, 1921], republican: [1936, 1939, /republic/], finn: [1939, 1944], 'german-1943': [1942, 1945], soviet: [1943, 1945], 'british-1944': [1944, 1945], american: [1942, 1945],
};
const NONE = new Set(['karbala-680']); // no picture stands beside the men of Karbala
/** A soldier like those of each side of a battle, or null. */
export function soldiersOf(b) {
  if (NONE.has(b.id)) return [null, null];
  return ['sideA', 'sideB'].map((side) => {
    const names = b.belligerents?.[side], nation = nationOf(names), said = (names || []).join(' ').toLowerCase();
    return SOLDIERS.filter((s) => { const [from, to, who] = FITS[s.id]; return (s.nation === nation || (s.id === 'saxon' && nation === 'britain')) && b.year >= from && b.year <= to && (!who || who.test(said)); }).sort((p, q) => Math.abs(p.year - b.year) - Math.abs(q.year - b.year))[0] || null;
  });
}
