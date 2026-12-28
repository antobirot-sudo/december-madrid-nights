import React, { createContext, useContext } from 'react';
import { TONES, Tone, ToneName } from '../theme';
const Ctx = createContext<Tone>(TONES.health);
export const useTone = () => useContext(Ctx);
export function ToneProvider({ name, children }: { name: ToneName; children: React.ReactNode }) { return <Ctx.Provider value={TONES[name]}>{children}</Ctx.Provider>; }
