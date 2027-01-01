// The soldiers' gallery: one man of each people and time, built and photographed in Blender from the website's own figures
// (tools/blender/characters). Pictures: data/soldiers/<id>.webp (whole) and <id>-face.webp.
// year: the year his dress is taken from. Dress differed from man to man and place to place; each stands for a type, no one is a portrait.
import { ERAS } from './eras.js';
import { REPLAYS } from './replays.js';
import { nationOf } from '../components/diorama/kits.js';

const S = (id, nation, people, year, name, text) => ({ id, nation, people, year, name, text, type: 'foot', era: (ERAS.find((e) => year >= e.start && year < e.end) || ERAS[ERAS.length - 1]).id });
const H = (...a) => ({ ...S(...a), type: 'horse' }), O = (...a) => ({ ...S(...a), type: 'officer' });
export const TYPES = [['foot', 'On foot'], ['horse', 'Horsemen'], ['officer', 'Officers']];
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
  // ---- horsemen ----
  H('roman-horse', 'rome', 'Roman', 120, 'Roman auxiliary horseman', 'Most of Rome’s cavalry came from the provinces. He rides in mail with a spear and a flat shield, held in the saddle by its four horns: nobody in Europe had stirrups yet.'),
  H('hun', 'steppe', 'Steppe peoples', 451, 'Hunnic horse archer', 'A rider of Attila’s army in the year of the Catalaunian Plains. He shoots a short composite bow from the saddle. It was long thought that the Huns brought the stirrup to Europe, but none has been found from their time.'),
  H('savaran', 'persian', 'Persian', 636, 'Sasanian armoured horseman', 'The nobles’ cavalry was the heart of the Persian army: helmet with a mail curtain, body armour of small plates, and a long lance. Whether these riders already used stirrups is not certain; he is shown without.'),
  H('arab-horse', 'arab', 'Arab', 636, 'Arab horseman of the early conquests', 'The early Arab armies had few horses and used them for the blow that decides a battle. On the march men rode camels and led the horses, to keep them fresh.'),
  H('norman-knight', 'france', 'French', 1066, 'Norman knight', 'Conical helmet, long mail shirt and kite shield. On the Bayeux Tapestry some Norman riders throw their spears, others stab overarm, and a few hold them under the arm.'),
  H('crusader-knight', 'crusader', 'Crusader states', 1187, 'Crusader knight', 'By the time of Hattin knights charged with the lance clamped under the arm, in close ranks. Their great weakness was the horse: when it fell, the knight’s charge was over.'),
  H('mongol-horse', 'steppe', 'Steppe peoples', 1241, 'Mongol horse archer', 'Each rider brought several horses and changed mounts on the way. With short stirrups he could stand, turn and shoot in any direction, even backwards at the men chasing him.'),
  H('teutonic-knight', 'teutonic', 'Teutonic Order', 1242, 'Teutonic knight', 'A brother of the Order with the black cross on white. Knights were few: the sources for Lake Peipus disagree widely on how many fought there.'),
  H('mamluk-horse', 'arab', 'Arab', 1260, 'Mamluk horseman', 'Bought as boys, mostly on the steppe north of the Black Sea, the mamluks were trained for years with lance, bow and sword. At Ain Jalut they beat the Mongols at their own kind of war.'),
  H('french-horse', 'france', 'French', 1415, 'French knight on horseback', 'Armour of plate from head to foot and a closed visor. At Agincourt only a few hundred rode against the archers; most French men-at-arms fought on foot.'),
  H('sipahi', 'ottoman', 'Ottoman', 1453, 'Ottoman sipahi', 'Sipahis held land from the sultan and owed him service on horseback in return. Mail, a tall helmet, lance, sabre and a round shield of cane and silk.'),
  H('cuirassier-1632', 'germany', 'German', 1632, 'Imperial cuirassier', 'Blackened armour down the arms and body over a leather coat, and a sword. Full suits were hot and costly, and during the Thirty Years’ War most riders gave up all but helmet, breastplate and backplate.'),
  H('ironside', 'britain', 'British', 1645, 'New Model Army horseman', 'Buff coat of thick leather, breastplate, and the helmet later called the lobster-tailed pot. Cromwell’s horse were known for keeping their ranks after a charge, ready for the next one.'),
  H('winged-hussar', 'poland', 'Polish', 1683, 'Polish winged hussar', 'The heavy lancers of Poland and Lithuania, with a striped hollow lance about five metres long. The wings are real, but historians do not agree whether they were worn in battle or only on parade.'),
  H('dragoon-1757', 'prussia', 'Prussian', 1757, 'Prussian dragoon', 'Dragoons began as foot soldiers who rode to the fight. By the time of Frederick the Great they charged like other cavalry, in light blue coats, with a straight heavy sword.'),
  H('cuirassier-1812', 'france', 'French', 1812, 'French cuirassier', 'Steel breastplate and backplate, a steel helmet with a horsehair crest, and a long straight sword. The plates stopped a sword and a tired bullet, but not a musket ball fired close by.'),
  H('cossack', 'russia', 'Russian', 1812, 'Don Cossack', 'Cossacks served the Tsar with their own horses and clothes. They seldom charged formed troops; they cut off stragglers and wagons, and gave Napoleon’s retreating army no rest.'),
  H('scots-grey', 'britain', 'British', 1815, 'Trooper of the Scots Greys', 'The 2nd Dragoons rode grey horses and wore the bearskin, unlike any other British cavalry. At Waterloo they broke a French attack, rode on too far, and lost many men and horses.'),
  H('uhlan', 'prussia', 'Prussian', 1870, 'Prussian uhlan', 'Lancers took their name, their square-topped cap and their weapon from Poland. In 1870 they rode far ahead of the army as scouts, and the French feared them everywhere.'),
  H('cuirassier-1914', 'france', 'French', 1914, 'French cuirassier of 1914', 'He went to war much as his great-grandfather had, with sword and breastplate, now hidden under brown cloth covers so that it would not flash in the sun. The plates were given up in 1915.'),
  H('red-cavalry', 'ussr', 'Soviet', 1920, 'Red cavalryman', 'In the wide spaces of the Russian Civil War and the war with Poland the horse still counted. Pointed cloth cap with a star, sabre, and a carbine when it was needed.'),
  // ---- officers ----
  O('centurion', 'rome', 'Roman', 120, 'Roman centurion', 'He led about eighty men. The stick of vine wood was his badge and his punishment rod. He wore his sword on the left, unlike his men. The crest from ear to ear is known mostly from gravestones of the first century.'),
  O('aga', 'ottoman', 'Ottoman', 1453, 'Ottoman officer', 'A commander at the siege of Constantinople, known by his large turban, silk coat and fine sabre rather than by any uniform.'),
  O('landsknecht-captain', 'germany', 'German', 1525, 'Landsknecht captain', 'Captains hired their own companies and led them from the front. Feathered cap, breastplate, and a partisan, half weapon and half sign of rank. No uniforms yet: a sash in the lord’s colours told friend from foe.'),
  O('swedish-officer', 'sweden', 'Swedish', 1632, 'Swedish officer', 'An officer of Gustavus Adolphus in a buff coat, whose thick leather turned a sword cut. The coloured sash was the sign of an officer and of his side.'),
  O('spanish-captain', 'spain', 'Spanish', 1643, 'Spanish captain', 'A captain of a tercio at the time of Rocroi: dark clothes, breastplate, rapier, and the red sash worn by the officers of Spain.'),
  O('parliament-officer', 'britain', 'British', 1645, 'Officer of Parliament', 'In the English Civil War both sides dressed alike. Tawny orange, the colour of the Earl of Essex, marked many of Parliament’s officers in the early years of the war.'),
  O('french-officer-1745', 'france', 'French', 1745, 'French officer', 'An infantry officer in the year of Fontenoy. The gilt gorget at his throat is the last piece of a knight’s armour, worn on duty. He carries a spontoon, a light half-pike.'),
  O('british-officer-1745', 'britain', 'British', 1745, 'British officer', 'Gold lace, a gorget, and a crimson silk sash over the right shoulder. The sash was wide and strong; it is often said that it could carry a wounded man.'),
  O('prussian-officer-1757', 'prussia', 'Prussian', 1757, 'Prussian officer', 'The sash of silver thread and black silk was the mark of a Prussian officer. With the spontoon he kept his line straight and gave it the time to fire.'),
  O('austrian-officer', 'austria', 'Austrian', 1809, 'Austrian officer', 'A white coat like his men’s, without epaulettes. The Habsburg officer was known by his sash of gold and black.'),
  O('french-officer-1812', 'france', 'French', 1812, 'French officer', 'Gold epaulettes with a fringe and a gorget show his rank. Many of Napoleon’s officers had risen from the ranks, and they fell in great numbers because they led from the front.'),
  O('russian-officer', 'russia', 'Russian', 1812, 'Russian officer', 'Dark green coat, a silver sash flecked with black and orange, epaulettes and a gorget, at the time of Borodino.'),
  O('british-officer-1815', 'britain', 'British', 1815, 'British officer', 'Crimson sash round the waist, gold epaulettes, and a light straight sword. Officers bought their own uniforms, and in Spain and Belgium much of it was worn until it fell apart.'),
  O('prussian-officer-1870', 'prussia', 'Prussian', 1870, 'Prussian officer', 'Spiked helmet, silver sash and sword. Prussian officers were taught to act on their own within the plan. In the first battles of 1870 very many of them were shot down in front of their men.'),
  O('french-officer-1870', 'france', 'French', 1870, 'French officer', 'Dark blue tunic, red trousers and a red cap, with gold epaulettes. The French rifle was the better one in 1870; the command and the artillery were not.'),
  O('ottoman-officer', 'ottoman', 'Ottoman', 1877, 'Ottoman officer', 'Fez, dark blue tunic and medals, at the time of the siege of Plevna. The army was trained and armed on European lines.'),
  O('french-officer-1914', 'france', 'French', 1914, 'French officer', 'Red cap and trousers, field glasses, pistol and sword. This was the dress of August 1914. Within months the red was covered, and in 1915 replaced by horizon blue.'),
  O('british-officer-1916', 'britain', 'British', 1916, 'British officer', 'Collar and tie, the belt with a shoulder strap named after Sam Browne, and a Webley revolver. Officers were so easy to pick out that many wore a private’s jacket and helmet in the attack.'),
  O('german-officer', 'germany', 'German', 1916, 'German officer', 'Field-grey tunic, peaked cap, field glasses and a Luger pistol. In the trenches he wore the same steel helmet as his men.'),
  O('soviet-officer', 'ussr', 'Soviet', 1943, 'Red Army officer', 'Shoulder boards, hated as a sign of the Tsar’s army since 1917, came back in January 1943 together with the word officer. He carries a Tokarev pistol.'),
  O('american-officer', 'usa', 'American', 1944, 'American officer', 'A lieutenant: one bar on the front of the helmet. It made him a target, so many rubbed mud over it or took it off. He carries the Colt .45 pistol.'),
].sort((p, q) => p.year - q.year);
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
const FITS_HORSE = {
  'roman-horse': [100, 250], hun: [375, 469, /hun/], savaran: [500, 651], 'arab-horse': [634, 651], 'norman-knight': [1040, 1130, /norman/], 'crusader-knight': [1099, 1200], 'mongol-horse': [1200, 1400, /mongol|horde|ilkhan|tatar/], 'teutonic-knight': [1200, 1350], 'mamluk-horse': [1250, 1400, /mamluk/], 'french-horse': [1390, 1440],
  sipahi: [1389, 1530], 'cuirassier-1632': [1618, 1650, /empire|league/, 'austria'], ironside: [1643, 1651, /parliament|new model/], 'winged-hussar': [1576, 1690], 'dragoon-1757': [1745, 1763], 'cuirassier-1812': [1804, 1815], cossack: [1805, 1815], 'scots-grey': [1815, 1815], uhlan: [1860, 1880], 'cuirassier-1914': [1914, 1914], 'red-cavalry': [1919, 1922],
};
const FITS_OFFICER = {
  centurion: [100, 200], aga: [1430, 1481], 'landsknecht-captain': [1500, 1547], 'swedish-officer': [1618, 1650], 'spanish-captain': [1620, 1660], 'parliament-officer': [1642, 1651, /parliament|new model/], 'french-officer-1745': [1740, 1758], 'british-officer-1745': [1740, 1763, /^(?!.*jacobite)/], 'prussian-officer-1757': [1740, 1763], 'austrian-officer': [1806, 1815],
  'french-officer-1812': [1806, 1815], 'russian-officer': [1811, 1815], 'british-officer-1815': [1812, 1815], 'prussian-officer-1870': [1866, 1880], 'french-officer-1870': [1859, 1871], 'ottoman-officer': [1870, 1890], 'french-officer-1914': [1914, 1914], 'british-officer-1916': [1915, 1918], 'german-officer': [1915, 1918], 'soviet-officer': [1943, 1945], 'american-officer': [1942, 1945],
};
/** Whether a side fought with cavalry, as the replay has it. */
const rode = (b, side) => { const u = REPLAYS[b.id]?.units; return b.id === 'lake-peipus-1242' || Boolean(u?.some((x) => x.side === side && x.kind === 'cav')); }; // (the knights of Lake Peipus have no replay)
const NONE = new Set(['karbala-680']); // no picture stands beside the men of Karbala
const pick = (b, side, type, fits) => {
  const names = b.belligerents?.[side], nation = nationOf(names), said = (names || []).join(' ').toLowerCase();
  return SOLDIERS.filter((s) => { if (s.type !== type || !fits[s.id]) return false; const [from, to, who, also] = fits[s.id]; return (s.nation === nation || also === nation || (s.id === 'saxon' && nation === 'britain')) && b.year >= from && b.year <= to && (!who || who.test(said)); }).sort((p, q) => Math.abs(p.year - b.year) - Math.abs(q.year - b.year))[0] || null;
};
const both = ['sideA', 'sideB'];
/** A soldier like those of each side of a battle, or null. */
export const soldiersOf = (b) => (NONE.has(b.id) ? [null, null] : both.map((side) => pick(b, side, 'foot', FITS)));
/** And a horseman (where a side is known to have had cavalry there) and an officer of each. */
export const othersOf = (b) => (NONE.has(b.id) ? [] : [...both.map((side) => (b.type !== 'siege' && rode(b, side === 'sideA' ? 'A' : 'B') ? pick(b, side, 'horse', FITS_HORSE) : null)), ...both.map((side) => pick(b, side, 'officer', FITS_OFFICER))].filter((s, i, a) => s && a.indexOf(s) === i));
