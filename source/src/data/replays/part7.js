// Tactical replays, part 7: 1870–1920. Same format as src/data/replays.js.
const u = (id, side, label, kind, x, y) => ({ id, side, label, kind, at: [x, y] });

export default {
  'gravelotte-1870': {
    scaleKm: 16,
    features: [
      { type: 'ridge', points: [[0.15, 0.95], [0.2, 0.5], [0.15, 0.0], [0.2, -0.55], [0.15, -0.9]], label: 'French ridge line' },
      { type: 'town', at: [0.2, 0.6], label: 'St Privat' },
      { type: 'town', at: [0.25, 0.9], label: 'Roncourt' },
      { type: 'town', at: [-0.15, -0.55], label: 'Gravelotte' },
      { type: 'river', points: [[0.0, -0.3], [0.05, -0.6], [0.0, -0.95]], label: 'Mance ravine' },
      { type: 'fort', at: [0.85, -0.6], label: 'Metz' },
    ],
    units: [
      u('canr', 'B', 'Canrobert (St Privat)', 'inf', 0.3, 0.6),
      u('fC', 'B', 'French centre', 'inf', 0.3, 0.05),
      u('fS', 'B', 'French left (Point du Jour)', 'inf', 0.3, -0.55),
      u('baz', 'B', 'Bazaine & reserve (Imperial Guard)', 'inf', 0.65, -0.45),
      u('stein', 'A', 'First Army (Steinmetz)', 'inf', -0.5, -0.55),
      u('guard', 'A', 'Prussian Guard', 'inf', -0.45, 0.55),
      u('sax', 'A', 'Saxon corps', 'inf', -0.5, 0.9),
      u('art', 'A', 'Krupp batteries', 'art', -0.2, 0.3),
    ],
    phases: [
      { title: 'Facing east, toward Metz', time: '18 August 1870', caption: 'After Mars-la-Tour, Bazaine’s army stands on a strong ridge west of Metz. The Prussians and their allies attack from the west, so each army has its back to its enemy’s homeland.', move: {}, arrows: [] },
      { title: 'The Mance ravine', time: 'Afternoon', caption: 'Steinmetz’s First Army attacks again and again across the Mance ravine into Chassepot fire and is slaughtered.', move: { stein: [-0.05, -0.55] }, arrows: [[-0.5, -0.55, 0.05, -0.55, 'A']], broken: ['stein'] },
      { title: 'The Guard at St Privat', time: 'About 5 p.m.', caption: 'The Prussian Guard advances up the open slopes toward St Privat in close formation. It loses about 8,000 men in roughly twenty minutes.', move: { guard: [-0.05, 0.55], art: [-0.05, 0.4] }, arrows: [[-0.45, 0.55, -0.05, 0.55, 'A']], broken: ['stein', 'guard'] },
      { title: 'The Saxons turn the flank', time: 'Evening', caption: 'The Saxons swing around Roncourt onto the French right. Krupp guns set St Privat ablaze, and Canrobert’s corps gives way; Bazaine never commits his reserve. He withdraws into Metz, where his army is besieged and surrenders in October.', move: { sax: [0.35, 0.9], canr: [0.6, 0.35], fC: [0.6, -0.1], fS: [0.65, -0.55], guard: [0.15, 0.55] }, arrows: [[-0.5, 0.9, 0.35, 0.9, 'A'], [0.3, 0.6, 0.6, 0.35, 'B']], broken: ['stein', 'canr'] },
    ],
  },

  'plevna-1877': {
    scaleKm: 14,
    features: [
      { type: 'river', points: [[-0.75, 1], [-0.65, 0.3], [-0.75, -0.4], [-0.65, -1]], label: 'Vit' },
      { type: 'town', at: [-0.2, 0.0], label: 'Pleven' },
      { type: 'fort', at: [0.25, 0.35], label: 'Grivitsa redoubts' },
      { type: 'fort', at: [-0.15, -0.45], label: 'Southern redoubts' },
      { type: 'hill', at: [-0.4, -0.65], r: 0.12, label: 'Green Hills' },
    ],
    units: [
      u('osman', 'B', 'Osman Pasha’s army', 'fort', -0.15, 0.05),
      u('rE', 'A', 'Russian assault columns (east)', 'inf', 0.75, 0.3),
      u('rom', 'A', 'Romanian army (Carol I)', 'inf', 0.6, 0.75),
      u('skob', 'A', 'Skobelev’s detachment', 'inf', -0.1, -0.95),
      u('ring', 'A', 'Blockading army (Totleben)', 'inf', -0.95, 0.0),
    ],
    phases: [
      { title: 'A town fortified', time: 'July 1877', caption: 'Osman Pasha reaches Pleven just ahead of the Russians and turns it into a ring of earthwork redoubts and trenches. The first two Russian assaults, on 20 and 30 July, are shattered by Ottoman rifle fire.', move: { rE: [0.4, 0.3] }, arrows: [[0.75, 0.3, 0.35, 0.3, 'A']], broken: ['rE'] },
      { title: 'The third assault', time: '11–12 September', caption: 'Russians and Romanians attack together. The Romanians take a Grivitsa redoubt; Skobelev, the “White General”, seizes two southern redoubts but is driven out after receiving no reinforcements.', move: { rom: [0.3, 0.45], skob: [-0.2, -0.5] }, arrows: [[0.6, 0.75, 0.3, 0.42, 'A'], [-0.1, -0.9, -0.2, -0.5, 'A']] },
      { title: 'Blockade', time: 'October–November', caption: 'Totleben, the engineer who had defended Sevastopol, replaces assaults with a full blockade. The ring is closed and the garrison begins to starve.', move: { ring: [-0.85, 0.0], skob: [-0.3, -0.75], rE: [0.55, 0.15] }, arrows: [[-0.95, 0.0, -0.85, 0.0, 'A']] },
      { title: 'The breakout fails', time: '10 December', caption: 'Osman tries to break out westward across the Vit. He is wounded and the attempt fails; he surrenders his army. The way over the Balkan mountains lies open.', move: { osman: [-0.7, 0.05] }, arrows: [[-0.15, 0.05, -0.65, 0.05, 'B']], broken: ['osman'] },
    ],
  },

  'first-marne-1914': {
    scaleKm: 260,
    features: [
      { type: 'river', points: [[-1, -0.35], [-0.5, -0.25], [0.0, -0.3], [0.5, -0.2], [1, -0.3]], label: 'Marne' },
      { type: 'river', points: [[-0.45, 0.4], [-0.45, -0.25]], label: 'Ourcq' },
      { type: 'river', points: [[-1, 0.55], [-0.3, 0.6], [0.4, 0.55], [1, 0.6]], label: 'Aisne' },
      { type: 'town', at: [-0.8, -0.35], label: 'Paris' },
      { type: 'marsh', at: [0.15, -0.5], r: 0.12, label: 'St Gond marshes' },
      { type: 'town', at: [0.85, -0.05], label: 'Verdun' },
    ],
    units: [
      u('kluck', 'B', 'German First Army (Kluck)', 'inf', -0.35, -0.2),
      u('bulow', 'B', 'German Second Army (Bülow)', 'inf', 0.05, -0.35),
      u('hausen', 'B', 'Third Army & beyond', 'inf', 0.45, -0.3),
      u('maun', 'A', 'French Sixth Army (Maunoury)', 'inf', -0.75, -0.15),
      u('bef', 'A', 'British Expeditionary Force', 'inf', -0.35, -0.6),
      u('fde', 'A', 'French Fifth Army (Franchet d’Espèrey)', 'inf', -0.05, -0.65),
      u('foch', 'A', 'French Ninth Army (Foch)', 'inf', 0.2, -0.6),
    ],
    phases: [
      { title: 'East of Paris', time: '3–4 September 1914', caption: 'After a month of advance, Kluck’s First Army turns to pass east of Paris in pursuit of the retreating French, exposing its flank to the new Sixth Army gathering around the capital.', move: {}, arrows: [[-0.35, 0.1, -0.35, -0.2, 'B']] },
      { title: 'The counteroffensive', time: '5–6 September', caption: 'Joffre orders the whole line to turn and attack. Maunoury’s Sixth Army strikes Kluck’s flank on the Ourcq; Gallieni rushes reinforcements from Paris, some of them in requisitioned taxis.', move: { maun: [-0.55, -0.1], kluck: [-0.5, 0.0] }, arrows: [[-0.75, -0.15, -0.55, -0.1, 'A'], [-0.35, -0.2, -0.5, 0.0, 'B']] },
      { title: 'The gap', time: '7–8 September', caption: 'Kluck turns his whole army west to face Maunoury, opening a gap of about 50 km between himself and Bülow. The BEF and Franchet d’Espèrey advance into it. Foch holds at the St Gond marshes.', move: { bef: [-0.25, -0.2], fde: [-0.05, -0.25], bulow: [0.1, -0.25] }, arrows: [[-0.35, -0.6, -0.25, -0.22, 'A'], [-0.05, -0.65, -0.05, -0.28, 'A']] },
      { title: 'Back to the Aisne', time: '9–12 September', caption: 'Fearing encirclement, the German armies retreat to the Aisne and dig in. Paris is saved, the plan for a quick victory in the west has failed, and the war of trenches begins. Moltke is replaced.', move: { kluck: [-0.4, 0.55], bulow: [0.0, 0.5], hausen: [0.4, 0.45], maun: [-0.5, 0.35], bef: [-0.25, 0.35], fde: [0.0, 0.3], foch: [0.25, 0.2] }, arrows: [[-0.25, -0.2, -0.25, 0.3, 'A'], [0.1, -0.25, 0.0, 0.45, 'B']], broken: [] },
    ],
  },

  'first-ypres-1914': {
    scaleKm: 30,
    features: [
      { type: 'town', at: [-0.2, 0.0], label: 'Ypres' },
      { type: 'town', at: [0.35, -0.05], label: 'Gheluvelt' },
      { type: 'town', at: [0.0, 0.6], label: 'Langemarck' },
      { type: 'town', at: [-0.05, -0.65], label: 'Messines' },
      { type: 'woods', at: [0.2, 0.1], r: 0.08, label: 'Nonne Bosschen' },
      { type: 'front', points: [[-0.2, 0.95], [0.05, 0.55], [0.3, 0.2], [0.38, -0.05], [0.2, -0.4], [0.0, -0.7], [-0.1, -0.95]] },
    ],
    units: [
      u('bef', 'A', 'British I Corps (Haig)', 'inf', 0.25, 0.0),
      u('worc', 'A', '2nd Worcestershires', 'inf', 0.0, 0.0),
      u('frN', 'A', 'French (north)', 'inf', -0.05, 0.6),
      u('frS', 'A', 'British & French (south)', 'inf', -0.05, -0.55),
      u('gRes', 'B', 'German reserve corps (young volunteers)', 'inf', 0.4, 0.65),
      u('gGrp', 'B', 'Army Group Fabeck', 'inf', 0.65, -0.2),
      u('pguard', 'B', 'Prussian Guard', 'inf', 0.75, 0.15),
    ],
    phases: [
      { title: 'The race to the sea ends', time: 'Late October 1914', caption: 'German reserve corps, many of them young student volunteers, attack around Langemarck to break through to the Channel ports. Rapid, accurate rifle fire from the British regulars cuts them down.', move: { gRes: [0.15, 0.6] }, arrows: [[0.4, 0.65, 0.12, 0.58, 'B']], broken: ['gRes'] },
      { title: 'Gheluvelt', time: '31 October', caption: 'A new German attack takes Gheluvelt and the line is nearly broken. The 2nd Worcesters counterattack across open ground and close the breach.', move: { gGrp: [0.35, -0.05], worc: [0.3, 0.0] }, arrows: [[0.65, -0.2, 0.38, -0.05, 'B'], [0.0, 0.0, 0.3, 0.0, 'A']] },
      { title: 'Nonne Bosschen', time: '11 November', caption: 'The Prussian Guard attacks along the Menin Road and breaks into the Nonne Bosschen wood, where it is stopped and driven out by scratch forces, including cooks and orderlies.', move: { pguard: [0.22, 0.1] }, arrows: [[0.75, 0.15, 0.25, 0.1, 'B']], broken: ['gRes', 'pguard'] },
      { title: 'The salient', time: '22 November', caption: 'Fighting dies down in winter weather. The Allies hold Ypres in a salient that will be fought over for four years. The old British regular army has been largely destroyed.', move: { gGrp: [0.55, -0.15], pguard: [0.6, 0.15] }, arrows: [], broken: ['gRes', 'pguard'] },
    ],
  },

  'gallipoli-1915': {
    scaleKm: 50,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.55, 1], [-0.3, 0.35], [-0.25, 0.0], [-0.45, -0.6], [-0.55, -1], [-1, -1]], label: 'Aegean' },
      { type: 'water', poly: [[-0.35, -1], [-0.2, -0.65], [0.15, -0.3], [0.25, -0.1], [0.55, 0.2], [1, 0.4], [1, -1]], label: 'Dardanelles' },
      { type: 'ridge', points: [[-0.15, 0.45], [-0.05, 0.25], [-0.05, 0.05]], label: 'Sari Bair ridge' },
      { type: 'town', at: [-0.22, 0.2], label: 'Anzac Cove' },
      { type: 'town', at: [-0.3, 0.55], label: 'Suvla Bay' },
      { type: 'town', at: [-0.45, -0.8], label: 'Cape Helles' },
      { type: 'fort', at: [0.25, -0.15], label: 'The Narrows' },
    ],
    units: [
      u('fleet', 'A', 'Allied fleet (de Robeck)', 'ship', -0.15, -0.9),
      { ...u('anzac', 'A', 'ANZAC (Birdwood)', 'inf', -0.5, 0.2), from: 1 },
      { ...u('helles', 'A', 'British 29th Division & French', 'inf', -0.6, -0.8), from: 1 },
      { ...u('suvla', 'A', 'IX Corps (Suvla landing)', 'inf', -0.65, 0.65), from: 2 },
      u('kemal', 'B', '19th Division (Mustafa Kemal)', 'inf', 0.05, 0.25),
      u('oS', 'B', 'Ottoman troops (south)', 'inf', -0.15, -0.5),
      u('forts', 'B', 'Forts & minefields', 'fort', 0.1, -0.14),
    ],
    phases: [
      { title: 'The naval attack', time: '18 March 1915', caption: 'An Anglo-French fleet tries to force the Dardanelles. Mines in an uncharted line sink three battleships and cripple others, and the attack is called off.', move: { fleet: [0.05, -0.4] }, arrows: [[-0.15, -0.9, 0.05, -0.4, 'A']] },
      { title: 'The landings', time: '25 April', caption: 'Troops land at Cape Helles and Anzac Cove. At Anzac, Mustafa Kemal rushes his regiment to the heights: “I don’t order you to fight, I order you to die.” Both landings gain only shallow footholds.', move: { fleet: [-0.82, -0.3], anzac: [-0.18, 0.2], helles: [-0.4, -0.65], kemal: [-0.08, 0.25] }, arrows: [[-0.5, 0.2, -0.2, 0.2, 'A'], [-0.6, -0.8, -0.4, -0.65, 'A'], [0.05, 0.25, -0.08, 0.25, 'B']] },
      { title: 'Suvla and Sari Bair', time: '6–10 August', caption: 'A new landing at Suvla Bay and night attacks on the Sari Bair ridge aim to break the deadlock. New Zealanders briefly hold Chunuk Bair, but Kemal’s counterattack retakes it and the Suvla force stalls on the beaches.', move: { suvla: [-0.3, 0.55], anzac: [-0.08, 0.3] }, arrows: [[-0.65, 0.65, -0.3, 0.55, 'A'], [-0.18, 0.2, -0.08, 0.32, 'A'], [0.05, 0.25, -0.06, 0.32, 'B']] },
      { title: 'Evacuation', time: 'December 1915–January 1916', caption: 'After months of trench warfare, heat, dysentery and winter storms, the Allies evacuate — the only phase of the campaign that goes to plan, with almost no losses. The Ottoman victory makes Mustafa Kemal a national hero.', move: { anzac: [-0.6, 0.25], suvla: [-0.7, 0.7], helles: [-0.7, -0.85] }, arrows: [[-0.2, 0.2, -0.6, 0.25, 'A'], [-0.4, -0.65, -0.7, -0.85, 'A']] },
    ],
  },

  'jutland-1916': {
    scaleKm: 150,
    features: [
      { type: 'land', poly: [[0.75, 1], [1, 1], [1, -1], [0.85, -1], [0.8, 0.0]], label: 'Jutland coast' },
    ],
    units: [
      u('beatty', 'A', 'Battlecruisers (Beatty)', 'ship', -0.15, -0.1),
      u('jell', 'A', 'Grand Fleet (Jellicoe)', 'ship', -0.3, 0.85),
      u('hipper', 'B', 'Battlecruisers (Hipper)', 'ship', 0.25, 0.1),
      u('scheer', 'B', 'High Seas Fleet (Scheer)', 'ship', 0.35, -0.85),
    ],
    phases: [
      { title: 'The run to the south', time: 'Afternoon, 31 May 1916', caption: 'Beatty’s battlecruisers meet Hipper’s and chase them south — straight toward the German battle fleet. Indefatigable and Queen Mary blow up. “There seems to be something wrong with our bloody ships today.”', move: { beatty: [0.05, -0.55], hipper: [0.3, -0.45], scheer: [0.3, -0.7] }, arrows: [[-0.15, -0.1, 0.05, -0.5, 'A'], [0.25, 0.1, 0.3, -0.4, 'B']], broken: ['beatty'] },
      { title: 'The run to the north', time: 'About 4.45 p.m.', caption: 'Sighting the High Seas Fleet, Beatty turns north and draws the whole German fleet after him toward Jellicoe, who has not yet been seen.', move: { beatty: [0.05, 0.4], hipper: [0.3, 0.25], scheer: [0.35, 0.05] }, arrows: [[0.05, -0.5, 0.05, 0.35, 'A'], [0.35, -0.65, 0.35, 0.05, 'B']] },
      { title: 'Crossing the T', time: '6.15–7.30 p.m.', caption: 'Jellicoe deploys his 24 dreadnoughts in a single line across the German line of advance — twice “crossing the T”. Invincible blows up; Hipper’s flagship Lützow is crippled. Scheer escapes each time with a sudden turn-away.', move: { jell: [0.0, 0.35], scheer: [0.15, 0.15] }, arrows: [[-0.3, 0.85, 0.0, 0.4, 'A'], [0.35, 0.05, 0.6, 0.0, 'B']] },
      { title: 'Through the night', time: '31 May–1 June', caption: 'In the dark, Scheer cuts across the rear of the British fleet and reaches Horns Reef and home. Britain loses more ships and men, but the German fleet never seriously challenges British control of the North Sea again.', move: { scheer: [0.65, -0.75], hipper: [0.6, -0.6], jell: [0.05, -0.2] }, arrows: [[0.15, 0.15, 0.65, -0.7, 'B']], broken: ['beatty'] },
    ],
  },

  'caporetto-1917': {
    scaleKm: 170,
    features: [
      { type: 'river', points: [[0.75, 1], [0.7, 0.4], [0.8, -0.2], [0.85, -0.7]], label: 'Isonzo' },
      { type: 'river', points: [[0.1, 1], [0.15, 0.3], [0.1, -0.7]], label: 'Tagliamento' },
      { type: 'river', points: [[-0.7, 1], [-0.65, 0.3], [-0.6, -0.7]], label: 'Piave' },
      { type: 'water', poly: [[-1, -0.75], [1, -0.85], [1, -1], [-1, -1]], label: 'Adriatic' },
      { type: 'town', at: [0.65, 0.6], label: 'Caporetto (Kobarid)' },
      { type: 'hill', at: [0.55, 0.45], r: 0.06, label: 'Monte Matajur' },
      { type: 'town', at: [0.82, 0.45], label: 'Tolmin' },
    ],
    units: [
      u('below', 'A', 'German 14th Army (Below)', 'inf', 0.9, 0.55),
      u('boro', 'A', 'Austro-Hungarian armies (Boroević)', 'inf', 0.95, -0.4),
      u('it2', 'B', 'Italian Second Army (Capello)', 'inf', 0.68, 0.35),
      u('it3', 'B', 'Italian Third Army', 'inf', 0.7, -0.5),
      u('itc', 'B', 'Italian reserves (Cadorna)', 'inf', 0.3, 0.0),
    ],
    phases: [
      { title: 'Gas and a short bombardment', time: '24 October 1917', caption: 'After a short, intense bombardment with gas shells, German and Austro-Hungarian assault troops attack from the Tolmin bridgehead in fog and rain.', move: { below: [0.75, 0.5] }, arrows: [[0.9, 0.55, 0.72, 0.52, 'A']] },
      { title: 'Down the valleys', time: '24–26 October', caption: 'Instead of attacking the heights, small assault groups push along the valley floors, bypass strongpoints and reach Caporetto within hours. A young Erwin Rommel captures Monte Matajur and thousands of prisoners.', move: { below: [0.5, 0.45], it2: [0.45, 0.25] }, arrows: [[0.75, 0.5, 0.5, 0.45, 'A']], broken: ['it2'] },
      { title: 'The great retreat', time: 'Late October–early November', caption: 'The Italian Second Army collapses. The whole front falls back past the Tagliamento, with hundreds of thousands of soldiers captured or straggling, and refugees on every road.', move: { below: [0.05, 0.3], boro: [0.1, -0.5], it2: [-0.25, 0.2], it3: [-0.3, -0.5], itc: [-0.4, 0.0] }, arrows: [[0.5, 0.45, 0.05, 0.3, 'A'], [0.7, -0.5, -0.3, -0.5, 'B']], broken: ['it2'] },
      { title: 'The Piave line', time: 'November 1917', caption: 'The Italians stop the advance on the Piave, about 100 km from where they began. Cadorna is replaced by Diaz, and British and French divisions are rushed to Italy.', move: { it3: [-0.6, -0.5], itc: [-0.65, 0.05], it2: [-0.65, 0.4], below: [-0.45, 0.3], boro: [-0.45, -0.45] }, arrows: [[0.05, 0.3, -0.45, 0.3, 'A']], broken: ['it2'] },
    ],
  },

  'amiens-1918': {
    scaleKm: 40,
    features: [
      { type: 'river', points: [[-1, 0.25], [-0.4, 0.2], [0.2, 0.3], [1, 0.25]], label: 'Somme' },
      { type: 'town', at: [-0.85, 0.1], label: 'Amiens' },
      { type: 'town', at: [-0.4, 0.05], label: 'Villers-Bretonneux' },
      { type: 'road', points: [[-0.85, 0.05], [0.95, -0.15]], label: 'Roman road' },
      { type: 'front', points: [[-0.3, 0.95], [-0.32, 0.3], [-0.3, -0.3], [-0.35, -0.95]] },
    ],
    units: [
      u('brIII', 'A', 'British III Corps', 'inf', -0.5, 0.55),
      u('aus', 'A', 'Australian Corps (Monash)', 'inf', -0.45, 0.0),
      u('can', 'A', 'Canadian Corps (Currie)', 'inf', -0.45, -0.4),
      u('tanks', 'A', 'Tanks (over 500)', 'armor', -0.4, -0.15),
      u('fr', 'A', 'French First Army (Debeney)', 'inf', -0.5, -0.8),
      u('g2', 'B', 'German Second Army (Marwitz)', 'inf', 0.0, 0.0),
      u('g18', 'B', 'German Eighteenth Army (Hutier)', 'inf', 0.0, -0.7),
    ],
    phases: [
      { title: 'Secrecy', time: 'Night, 7–8 August 1918', caption: 'The Canadian Corps is moved south in great secrecy. There is no preliminary bombardment; the guns have been registered by map.', move: {}, arrows: [] },
      { title: 'Out of the fog', time: '4.20 a.m., 8 August', caption: 'Over 2,000 guns open fire at once and the infantry advance with hundreds of tanks out of a thick morning mist, achieving complete surprise.', move: { aus: [0.0, 0.0], can: [0.0, -0.4], tanks: [0.05, -0.15], g2: [0.4, 0.05] }, arrows: [[-0.45, 0.0, 0.0, 0.0, 'A'], [-0.45, -0.4, 0.0, -0.4, 'A']], broken: ['g2'] },
      { title: '“The black day”', time: '8 August', caption: 'The Australians and Canadians advance up to 11 km in a day, overrunning German batteries and taking thousands of prisoners. Ludendorff calls it “the black day of the German Army”.', move: { aus: [0.4, 0.05], can: [0.45, -0.4], tanks: [0.35, -0.2], fr: [0.1, -0.75], g18: [0.45, -0.75] }, arrows: [[0.0, 0.0, 0.4, 0.05, 'A'], [0.0, -0.4, 0.45, -0.4, 'A']], broken: ['g2', 'g18'] },
      { title: 'The Hundred Days begin', time: '9–12 August', caption: 'Resistance stiffens and most tanks are knocked out or broken down, so the attack is halted. But the Allied offensives that will end the war have begun.', move: { brIII: [0.0, 0.5], aus: [0.5, 0.05], can: [0.55, -0.35] }, arrows: [[-0.5, 0.55, 0.0, 0.5, 'A']], broken: ['g2', 'g18'] },
    ],
  },

  'megiddo-1918': {
    scaleKm: 150,
    features: [
      { type: 'water', poly: [[-1, 1], [-0.6, 1], [-0.75, -1], [-1, -1]], label: 'Mediterranean' },
      { type: 'river', points: [[0.45, 1], [0.4, 0.3], [0.45, -0.4], [0.5, -1]], label: 'Jordan' },
      { type: 'hill', at: [-0.2, 0.5], r: 0.08, label: 'Musmus pass' },
      { type: 'town', at: [0.05, 0.6], label: 'Megiddo / Afula' },
      { type: 'town', at: [0.35, 0.55], label: 'Beisan' },
      { type: 'road', points: [[0.0, -0.1], [0.3, 0.1]], label: 'Wadi Fara road' },
      { type: 'town', at: [0.9, 0.75], label: 'Deraa' },
    ],
    units: [
      u('xxi', 'A', 'XXI Corps infantry', 'inf', -0.55, -0.35),
      u('dmc', 'A', 'Desert Mounted Corps (Chauvel)', 'cav', -0.65, -0.6),
      u('raf', 'A', 'RAF & Australian Flying Corps', 'air', -0.35, -0.7),
      u('arab', 'A', 'Arab Northern Army (Faisal)', 'cav', 0.9, 0.4),
      u('o8', 'B', 'Ottoman Eighth Army', 'inf', -0.5, -0.15),
      u('o7', 'B', 'Ottoman Seventh Army (Kemal)', 'inf', -0.05, -0.2),
      u('o4', 'B', 'Ottoman Fourth Army', 'inf', 0.7, -0.2),
    ],
    phases: [
      { title: 'Deception', time: 'September 1918', caption: 'Allenby builds dummy camps and horse lines in the Jordan valley to convince the Ottomans that the blow will fall there, while secretly massing his cavalry behind the coastal sector.', move: {}, arrows: [] },
      { title: 'The coastal breakthrough', time: '19 September', caption: 'After a short, heavy bombardment, the infantry breaks the Ottoman line on the coastal plain within hours. Aircraft bomb the enemy’s headquarters and telephone exchanges.', move: { xxi: [-0.4, -0.1], o8: [-0.35, 0.25], raf: [-0.2, 0.2] }, arrows: [[-0.55, -0.35, -0.42, -0.1, 'A']], broken: ['o8'] },
      { title: 'Through the pass', time: '19–20 September', caption: 'The cavalry pours through the gap, rides north up the coast, then turns inland through the Musmus pass into the plain of Megiddo, reaching Afula and Beisan in the Ottoman rear. Liman von Sanders barely escapes capture at Nazareth.', move: { dmc: [0.3, 0.55] }, arrows: [[-0.65, -0.6, -0.55, 0.4, 'A'], [-0.55, 0.4, 0.05, 0.6, 'A'], [0.05, 0.6, 0.3, 0.55, 'A']] },
      { title: 'The armies destroyed', time: '21–25 September', caption: 'Aircraft trap and wreck the retreating Seventh Army in the Wadi Fara gorge. The Eighth and Seventh Armies are destroyed; the Arab army cuts the railway at Deraa. Damascus falls on 1 October, and the Ottomans sign an armistice on 30 October.', move: { raf: [0.15, 0.0], o7: [0.15, 0.1], arab: [0.75, 0.6], o4: [0.85, 0.85] }, arrows: [[-0.2, 0.2, 0.15, 0.05, 'A'], [0.9, 0.4, 0.8, 0.65, 'A']], broken: ['o8', 'o7', 'o4'] },
    ],
  },

  'warsaw-1920': {
    scaleKm: 280,
    features: [
      { type: 'river', points: [[-0.3, -1], [-0.2, -0.3], [-0.15, 0.1], [-0.45, 0.45], [-1, 0.6]], label: 'Vistula' },
      { type: 'river', points: [[-0.55, 0.85], [-0.4, 0.5], [-0.3, 0.3]], label: 'Wkra' },
      { type: 'river', points: [[0.05, -0.75], [0.25, -0.55], [0.35, -0.4]], label: 'Wieprz' },
      { type: 'town', at: [-0.1, 0.05], label: 'Warsaw' },
      { type: 'town', at: [0.05, 0.2], label: 'Radzymin' },
      { type: 'front', points: [[-0.85, 0.6], [-0.4, 0.4], [0.0, 0.25], [0.15, 0.0], [0.3, -0.35]] },
    ],
    units: [
      u('tuk', 'B', 'Western Front armies (Tukhachevsky)', 'inf', 0.25, 0.4),
      u('tuk4', 'B', 'Soviet 4th Army & Gai’s cavalry', 'cav', -0.55, 0.8),
      u('mozyr', 'B', 'Mozyr Group (weak southern flank)', 'inf', 0.4, -0.15),
      u('war', 'A', 'Warsaw bridgehead', 'inf', 0.0, 0.1),
      u('sik', 'A', 'Fifth Army (Sikorski)', 'inf', -0.4, 0.5),
      u('pil', 'A', 'Strike group (Piłsudski)', 'inf', 0.15, -0.6),
    ],
    phases: [
      { title: 'At the gates', time: '12–15 August 1920', caption: 'The Red Army reaches the outskirts of Warsaw. At Radzymin the bridgehead is lost and retaken in desperate fighting. Radio intercepts reveal the Soviet plans and a weak link to the south-east.', move: { tuk: [0.08, 0.22] }, arrows: [[0.25, 0.4, 0.08, 0.22, 'B']] },
      { title: 'Sikorski on the Wkra', time: '14–15 August', caption: 'Sikorski’s Fifth Army attacks north of the city along the Wkra, pinning Soviet forces that are swinging around to the west.', move: { sik: [-0.3, 0.6] }, arrows: [[-0.4, 0.5, -0.3, 0.62, 'A']] },
      { title: 'The blow from the Wieprz', time: '16 August', caption: 'Piłsudski strikes north from the Wieprz into the gap between the Soviet fronts, scattering the thin Mozyr Group and driving deep into the rear of Tukhachevsky’s armies.', move: { pil: [0.35, 0.2], mozyr: [0.75, 0.0] }, arrows: [[0.15, -0.6, 0.35, 0.15, 'A']], broken: ['mozyr'] },
      { title: 'The Miracle on the Vistula', time: '17–25 August', caption: 'The Soviet armies fall back in disorder; the 4th Army is cut off and crosses into East Prussia, where it is interned. The Polish victory halts the Soviet advance into Europe and leads to the Peace of Riga.', move: { tuk: [0.7, 0.85], tuk4: [-0.2, 0.95], pil: [0.45, 0.55], war: [0.25, 0.35], sik: [-0.1, 0.75] }, arrows: [[0.35, 0.2, 0.45, 0.55, 'A'], [0.08, 0.22, 0.7, 0.8, 'B']], broken: ['mozyr', 'tuk', 'tuk4'] },
    ],
  },
};
