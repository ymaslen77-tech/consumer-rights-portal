export const MODES:Record<string,{rate:number;denominator:number;label:string;source:string;unit:string}>;
export function calculatePenalty(mode:string,base:string,units:string):{amount:number;uncapped:number;cap:number;rate:number;units:number}|null;
export function sumClaim(amounts:string[]):number|null;
