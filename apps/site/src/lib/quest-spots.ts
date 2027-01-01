// Reviewed map spots of the quest directions. The deployment audit checks that the map shows each one.
export const questSpots = {
  baitStone: '33bf93ebaad1e5417d0ead1800e71281fe5b94b45838827015a5854dd7aa9997',
  castlePlate: 'ba5cb0eb7e8367c673b0b8e48ae00699196369154c1c5828c1ac3191605e936e',
  chamberGate: '5b102f6f427a773f17ca7bf94dbdc3cb98cbbd4e4f03573333e4a15f84d104eb',
  supplyCrate: '4591c6e9ebeb0961210913750d7f0f8e0f4806441ec5be00cee697d5a94e87bc',
  firstRunestone: '61892821d0300b86ffe92d3653e885467b94da9b5e4ea890eaf5354939374285',
  secondRunestone: '20edab05f6cb4fe46794ac6acbbf254bda6a5eefe1fc8a176fa1425dfe5b3638',
  thirdRunestone: '6bc0d99b190fd0be89fbcde1788466df3936a1fa5f6f316504628d1b1dd644cd',
  crateDelivery: 'ab54ae7ff7caef1c750ef9bde4d745e1dbeefe71ff25413236343126f885a9de',
};

/** What a quest spot is, for the map, because the game gives these objects no name. */
export const QUEST_SPOT_NOTES: Readonly<Record<string, { title: string; summary: string }>> = {
  [questSpots.castlePlate]: { title: 'Pressure Plate', summary: 'Step on it to open the gate one floor below. It looks like the rest of the floor.' },
  [questSpots.chamberGate]: { title: 'Chamber Gate', summary: 'With the quest The Sealed Chambers, walk over this spot to open the gate to the chamber.' },
};

/** What the objects do that the publication names, because the game gives them no name. By their label on the map. */
export const OBJECT_NOTES: Readonly<Record<string, string>> = {
  'Exploding Mushroom': 'It bursts when you come close and slows you by 40% for 6 seconds.',
  'Warm Fire': 'Stand beside it to get rid of Frostbite and Wet.',
  'World Quest Area': 'World Quests can appear here.',
  'Random Buffs': 'Three random buffs appear here.',
};
