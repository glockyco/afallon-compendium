const beast = "A Hunter's tamed beast uses it.";

/**
 * Who uses an ability that only a player's pet has, by the key of the ability. The game sets the two abilities of a
 * tamed beast in its Hunter definition (`HunterClassDefinition.PetStrikeID` and `PetThreatID`), which no scan reads.
 */
export const PET_ABILITIES: Readonly<Record<string, string>> = { 'abilities:381': beast, 'abilities:382': beast };
