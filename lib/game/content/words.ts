/** Passwords for word doors. Each riddle is two lines so it can be torn in half. */
export const WORDS: { word: string; riddle: [string, string] }[] = [
  { word: "ECHO", riddle: ["I answer every call, yet nobody asked me.", "I have no mouth, so I borrow yours."] },
  { word: "SHADOW", riddle: ["I follow you all day and never say a thing.", "At noon I hide beneath your feet."] },
  { word: "RIVER", riddle: ["I run all day and never tire.", "I have a bed and never sleep in it."] },
  { word: "BREATH", riddle: ["I am lighter than a feather,", "yet the strongest cannot hold me for long."] },
  { word: "SECRET", riddle: ["While you have me, you itch to share me.", "Once you share me, you have me no longer."] },
  { word: "CANDLE", riddle: ["I am tall when young and short when old.", "I weep the whole time I work."] },
  { word: "MIRROR", riddle: ["I greet every visitor and remember none.", "Your left hand is my right."] },
  { word: "SMOKE", riddle: ["I climb without legs from whatever you burn.", "Where I am thick, something orange is hungry."] },
  { word: "NEEDLE", riddle: ["I have one eye and cannot see.", "I drag a long tail through every tear I mend."] },
  { word: "SPONGE", riddle: ["I am riddled with holes,", "and still I hold water."] },
];

/** Opening lines for poems that spell a word down their edge. */
export const ACROSTIC: Record<string, string[]> = {
  A: ["All the clocks forgot their hour,", "A draught goes walking on the floor,"],
  B: ["Behind the glass the evening waits,", "Before the lamp was ever lit,"],
  C: ["Cold creeps along the window frame,", "Count nothing that you cannot keep,"],
  D: ["Dust settles where the quiet was,", "Down in the dark a timber sighs,"],
  E: ["Even the mice have gone to bed,", "Each shadow leans a little close,", "Evening arrives without a sound,"],
  G: ["Grey light lies folded on the sill,", "Gone are the footsteps on the stair,"],
  H: ["Here is the chair that no one takes,", "How long the night has held its tongue,"],
  I: ["In every corner something listens,", "It was not locked against the rain,"],
  K: ["Keep still and hear the timbers talk,", "Kindly the candle guards its ring,"],
  L: ["Low burns the wick beside the book,", "Long after everyone has left,"],
  M: ["Moths make their rounds about the flame,", "Morning is nowhere to be found,"],
  N: ["No letter came for me today,", "Night has a patience all its own,"],
  O: ["Over the roof the weather turns,", "Only the draught remembers you,"],
  P: ["Pale is the paper on the floor,", "Perhaps the house is wide awake,"],
  R: ["Rain writes its name and rubs it out,", "Round goes the hand that never stops,", "Rust keeps the hinges company,"],
  S: ["Some doors are patient as a stone,", "Softly the hinges hold their breath,"],
  T: ["The kettle cooled an age ago,", "Three knocks, and then the house is still,"],
  V: ["Very few footsteps reach this far,", "Velvet the dark behind the chair,"],
  W: ["Who wound the silence up so tight,", "Wax pools beneath a leaning flame,"],
};
