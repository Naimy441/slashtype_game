// Story passages, biomes and boons.
// Tags like {goblin:2} spawn enemies when the typist reaches the next word.
// {chest} drops treasure. Tags are stripped from the visible text.

export type BiomeId = "forest" | "volcano" | "sea" | "ice" | "crypt" | "lair";

export interface BiomeDef {
  id: BiomeId;
  name: string;
  trip: string[]; // flavor text when the hero trips (typo)
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  forest: { id: "forest", name: "the whisperwood", trip: ["TRIPPED ON A ROOT!", "SNAGGED A VINE!", "MUDDY BOOTS!"] },
  volcano: { id: "volcano", name: "mount cinder", trip: ["HOT ROCK! OUCH!", "STUMBLED ON ASH!", "SINGED!"] },
  sea: { id: "sea", name: "the seven seas", trip: ["SLIPPED ON DECK!", "ROGUE WAVE!", "SEASICK!"] },
  ice: { id: "ice", name: "frostfang peaks", trip: ["SLID ON ICE!", "FROZEN TOES!", "WHOOPS! SNOW!"] },
  crypt: { id: "crypt", name: "the hollow crypt", trip: ["TRIPPED ON BONES!", "COBWEBS!", "LOOSE STONE!"] },
  lair: { id: "lair", name: "the dragon's lair", trip: ["SCORCHED!", "GOLD SLIDES!", "SHAKEN!"] },
};

export const PASSAGES: Record<BiomeId, string[]> = {
  forest: [
    "The hero strides into the Whisperwood, sword on his shoulder and a song on his lips. {goblin:3} Goblins burst from the ferns, shrieking and waving rusty knives. He spins through them, steel flashing. {archer:2} Arrows hiss from the treetops as goblin archers take aim. {arrows:4} He bats each shaft out of the air without breaking stride. {boar:2} {wolf:2} The ground shakes as wild boars and wolves charge from the thicket. {chest} A mossy chest glitters between the roots. {bomber:2} {goblin:2} Then the war drums begin. {boss} The Orc Warlord crashes through the trees, swinging an axe as big as a door, and the hero grins.",
    "Mist curls between the pines as the hero follows a narrow deer trail. Birds fall silent. {wolf:3} A wolf pack circles him in the fog, eyes glowing yellow. He plants his feet and lets them come. {bat:4} Bats pour from a rotten stump in a shrieking cloud. {archer:2} {bomber:1} Goblin raiders open fire from the ridge. {bombs:3} Bombs tumble through the branches and he swats them back at their owners. {chest} Beneath a fallen log he finds a pouch of silver. {boar:2} {goblin:3} The whole forest seems to rise against him. {boss} At last the Warlord himself steps from the shadows.",
  ],
  volcano: [
    "The ground grows hot as the hero climbs Mount Cinder in search of the burning crown. Rivers of lava glow below the path. {slime:3} Magma slimes ooze from the cracks, bubbling with fury. {imp:3} Fire imps dive from the smoke, cackling and clawing. {fireelem:2} Living flames rise from the lava and hurl fireballs at his head. {meteors:4} The volcano roars and burning rocks rain from the sky. He deflects them one by one. {chest} A blackened chest rests on a ledge. {shaman:1} {bomber:2} {imp:2} Cultists chant on the ridge above. {boss} The mountain rumbles, and a golem of molten stone rises to bar his way.",
    "Ash falls like snow over the obsidian fields. The hero wraps a cloth around his face and pushes onward. {imp:2} {slime:2} Imps and slimes swarm the narrow bridge. He holds the center. {rocks:4} The cliffs crack and boulders tumble toward him. {fireelem:2} {shaman:1} Fire spirits circle overhead, spitting flame. {chest} Treasure gleams inside a cooling crater. {golem:1} Two stone golems stomp across the lava, each step shaking the world. {boss} {meteors:5} The volcano erupts, and the sky itself is on fire. {imp:3} He laughs, raises his blade, and charges into the inferno.",
  ],
  sea: [
    "Salt spray stings his eyes as the hero sails the seven seas aboard a stolen sloop. A black flag rises on the horizon. {cannon:3} Cannonballs scream across the waves, and he knocks them into the sea. {pirate:3} Skeleton pirates swing across on ropes, sabers rattling. {cannoneer:2} {gull:3} Gunners load the deck guns while gulls dive at his face. {crab:2} Giant crabs climb over the rail, snapping their claws. {chest} A barrel splits open and gold coins spill everywhere. {pirate:2} {cannon:3} The ghost captain screams for one last broadside. {boss} Then the water boils, and the Kraken rises from the deep.",
    "A storm breaks over the ocean and the waves rise taller than the mast. The hero lashes himself to the wheel. {lightning:3} Lightning stabs at the deck, and he catches it on his blade. {crab:3} {gull:2} Crabs and screaming gulls crash aboard with every wave. {tentacle:2} Slimy tentacles slam across the planks. {pirate:3} {cannoneer:1} A cursed crew climbs from the deep, hungry for his treasure. {chest} A sunken chest bobs to the surface. {cannon:4} Cannon fire lights up the storm. {boss} The Kraken wraps the ship in its arms, and the hero swings for its eye.",
  ],
  ice: [
    "Wind howls across the Frostfang Peaks as the hero climbs toward the frozen shrine. Every breath turns to frost. {wolf:3} Snow wolves bound over the drifts, fur white as the storm. {wraith:2} Ice wraiths drift from the glacier, whispering his name. {icicles:5} Icicles snap from the cliffs and fall like spears. He shatters every one. {frostmage:2} Frost mages raise their staves on the ridge. {chest} A crystal chest sparkles in the cliff face. {knight:2} {wolf:2} Frozen knights march out of the shrine. {boss} The mountain trembles, and a great yeti beats its chest and charges down the slope.",
    "The hero crosses a frozen lake under a sky of dancing green lights. The ice groans beneath his boots. {wraith:2} {wolf:2} Spirits and snow wolves circle him in the cold silence. {frostmage:2} Shards of ice rain down from hooded mages. {icicles:4} He spins and the shards burst into glitter. {yeti:1} A yeti bursts through the ice, roaring loud enough to wake the dead. {chest} Frozen in the lake is a chest of ancient coins. {knight:2} {wraith:2} The storm returns, and with it, the knights of the peak. {boss} The Alpha Yeti leaps from the cliff above.",
  ],
  crypt: [
    "Torches flicker as the hero descends into the Hollow Crypt, where a lost king sleeps with his treasure. {skeleton:3} Skeletons rise from their coffins with a dry clatter of bones. {ghost:2} {bat:3} Pale ghosts and bats swirl through the walls. {archer:2} Bone archers loose arrows from the balcony. {arrows:4} He cuts every arrow in half. {chest} A golden urn rests on the altar. {knight:3} The honor guard of the dead marches out, shields raised high. {bolts:3} Dark magic crackles in the air. {boss} The Necromancer rises from the throne and the crypt begins to scream.",
    "Water drips from the vaulted ceiling as the hero follows the ancient map through endless halls of bones. Something follows him. {ghost:2} {bat:4} A ghost and a swarm of bats swirl out of the dark. {skeleton:3} {archer:1} Skeleton soldiers block the stairs. He breaks through their line. {bolts:4} Cursed bolts streak from the shadows. {chest} In a hidden alcove, jewels glitter in a skull. {knight:2} {skeleton:2} The dead keep coming. {boss} The lost king awakens, and he is not happy.",
  ],
  lair: [
    "At last the hero reaches the dragon's lair, a cavern of gold beneath the burning mountain. {boss} The great dragon uncurls from its hoard, eyes blazing like twin suns. Fire pours from its jaws and he raises his blade to split the flames. {imp:3} Imps swarm from the gold to defend their master. {meteors:4} The ceiling cracks and burning stones fall all around. {knight:2} {shaman:1} The bones of fallen heroes rise to fight once more. He remembers every forest, every sea, every frozen peak. {imp:2} {fireelem:2} With one final cry, he leaps into the smoke and drives his sword home. The dragon falls, and the legend is complete.",
  ],
};

/** Battle narration typed during a boss duel. Lines are shuffled and appended until the boss falls. */
export const BOSS_LINES: Record<BiomeId, string[]> = {
  forest: [
    "The Warlord roars and his axe bites deep into the earth where the hero stood a heartbeat ago.",
    "Goblins scatter as the giants clash, steel ringing like a temple bell through the trees.",
    "The hero ducks under a wild swing and carves a line of sparks across the orc's armor.",
    "Blood drums thunder from the hills, and the Warlord answers with a bellow that shakes the leaves.",
    "Back and forth they fight across the clearing, neither willing to give a single inch.",
    "The axe comes down again and again, and every blow is turned aside by a flick of the blade.",
    "Roots tear loose as the orc charges, but the hero holds his ground and laughs.",
    "The Warlord spits and grins, showing teeth like broken tombstones. He is not done yet.",
  ],
  volcano: [
    "The golem swings a fist of molten rock and the hero rolls beneath the blast of heat.",
    "Lava splashes across the ledge, hissing where it lands, as the giant stomps forward.",
    "Cracks of fire spread across its chest with every strike of the hero's sword.",
    "The mountain answers its champion, spitting burning stones into the sky.",
    "Sweat stings his eyes, but the hero keeps swinging, chipping the beast apart piece by piece.",
    "The golem slams both fists into the ground and a wave of flame rushes outward.",
    "Its core blazes white hot. One more good strike might shatter it for good.",
    "Smoke and ash swirl around them as the duel rages across the rim of the crater.",
  ],
  sea: [
    "A tentacle as thick as the mast smashes the deck and splinters fly in every direction.",
    "The hero leaps from rail to rope, slashing at the suckers that grab for his boots.",
    "Black ink bursts across the waves and the Kraken shrieks from somewhere below.",
    "The sloop tilts as the beast pulls, and loose cannonballs roll across the planks.",
    "Lightning splits the sky and lights up a great yellow eye staring from the deep.",
    "He drives his sword into a writhing arm and the whole ocean seems to scream.",
    "Wave after wave crashes over the bow, but the hero refuses to let go of the wheel.",
    "More arms rise from the water, curling around the ship like a fist.",
  ],
  ice: [
    "The Alpha Yeti pounds its chest and the snow shelf above them begins to crack.",
    "Claws like icicles rake the air an inch from the hero's face.",
    "He slides across the frozen lake, spins, and opens a cut across the beast's side.",
    "An avalanche thunders down the slope, and both fighters vanish in a cloud of white.",
    "The yeti hurls a boulder of ice that bursts into a thousand glittering shards.",
    "Frost creeps up his blade, but the hero's grip only tightens.",
    "The beast howls loud enough to wake every spirit on the mountain.",
    "Breath steaming, the hero circles, waiting for the moment the giant overreaches.",
  ],
  crypt: [
    "The Necromancer raises a bony hand, and the dead claw their way up through the floor.",
    "Green fire races along the walls as cursed bolts streak toward the hero.",
    "He cuts through a wall of skeletons to reach the throne, shattering bones with every step.",
    "The lost king laughs, a dry and hollow sound, and the torches gutter out one by one.",
    "Shadows twist into grasping hands, but the hero's blade burns them away.",
    "Coffins burst open along the hall as the Necromancer calls his honor guard once more.",
    "A curse wraps around the hero's arm like ice, and still he swings.",
    "The crown slips from the king's skull as the hero lands another furious blow.",
  ],
  lair: [
    "The dragon rears back and a river of fire floods the cavern from wall to wall.",
    "Gold coins melt into glowing puddles as the hero dashes through the inferno.",
    "Its tail sweeps the hoard, sending crowns and goblets crashing against the stone.",
    "The hero leaps onto a mound of treasure and slashes at the beast's armored throat.",
    "Wings beat like thunder, and a storm of embers whirls around the battlefield.",
    "The dragon roars his name, the name of every hero it has ever devoured.",
    "Scales crack and fall like red glass as the blade finds its mark again and again.",
    "The ceiling shakes, the lava rises, and still the hero will not fall.",
    "Its eyes burn brighter as its wounds grow deeper. The beast is desperate now.",
    "Every forest, every sea and every frozen peak has led him to this moment.",
  ],
};

/** split narration into typeable words (casual mode strips caps and punctuation) */
export function toWords(text: string, casual: boolean): string[] {
  return text.split(/\s+/).map((w) => (casual ? w.toLowerCase().replace(/[^a-z]/g, "") : w)).filter(Boolean);
}

export interface Boon {
  id: string;
  name: string;
  desc: string;
  icon: string;
}

export const BOONS: Boon[] = [
  { id: "whetstone", name: "Whetstone", desc: "Perfect words deal +1 damage.", icon: "🗡️" },
  { id: "ironskin", name: "Iron Skin", desc: "+12 max HP and heal 12.", icon: "🛡️" },
  { id: "surefoot", name: "Sure Footing", desc: "Trips only let enemies strike half the time.", icon: "🥾" },
  { id: "riposte", name: "Riposte", desc: "Parries strike back for 1 damage.", icon: "⚔️" },
  { id: "vampire", name: "Vampiric Blade", desc: "Every 6th kill heals 1 HP. Felling a boss heals 6.", icon: "🩸" },
  { id: "momentum", name: "Momentum", desc: "Combo bonus damage every 5 words instead of 10.", icon: "🔥" },
  { id: "whirlwind", name: "Whirlwind", desc: "Words of 6+ letters hit every nearby foe.", icon: "🌪️" },
  { id: "greed", name: "Greedy Pockets", desc: "+60% gold from all sources.", icon: "💰" },
  { id: "angel", name: "Guardian Angel", desc: "Once per run, revive at half HP.", icon: "👼" },
  { id: "hawkeye", name: "Hawk Eye", desc: "Enemies wind up attacks 30% slower.", icon: "🦅" },
  { id: "steady", name: "Steady Hands", desc: "Wider parry window, and guard breaks need one less word.", icon: "✋" },
  { id: "thorns", name: "Thorned Mail", desc: "Enemies that hit you take 2 damage.", icon: "🌵" },
];

export interface Tag { kind: string; count: number; mod?: string }

export interface ParsedPassage {
  words: string[];
  tags: Record<number, Tag[]>;
}

export function parsePassage(raw: string, casual: boolean): ParsedPassage {
  const tokens = raw.split(/\s+/).filter(Boolean);
  const words: string[] = [];
  const tags: ParsedPassage["tags"] = {};
  let pending: Tag[] = [];
  for (const t of tokens) {
    const m = t.match(/^\{(\w+)(?::(\d+))?(?::(\w+))?\}$/);
    if (m) {
      pending.push({ kind: m[1], count: m[2] ? parseInt(m[2], 10) : 1, mod: m[3] });
      continue;
    }
    let w = t;
    if (casual) w = w.toLowerCase().replace(/[^a-z]/g, "");
    if (!w) continue;
    if (pending.length) {
      tags[words.length] = pending;
      pending = [];
    }
    words.push(w);
  }
  return { words, tags };
}

export function shuffle<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export interface StageDef {
  biome: BiomeId;
  passage: string;
}

export function buildRun(): StageDef[] {
  const pool: BiomeId[] = shuffle(["forest", "volcano", "sea", "ice", "crypt"]);
  const picked = pool.slice(0, 4);
  const stages = picked.map((b) => ({ biome: b, passage: PASSAGES[b][Math.floor(Math.random() * PASSAGES[b].length)] }));
  stages.push({ biome: "lair", passage: PASSAGES.lair[0] });
  return stages;
}
