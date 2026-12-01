import { createContext, useContext } from 'react';

/** The equipped wardrobe ({ top, head, accessory }) shared by every Blåhaj on screen. */
export const OutfitContext = createContext({ top: null, head: null, accessory: null });
export const useOutfit = () => useContext(OutfitContext);
