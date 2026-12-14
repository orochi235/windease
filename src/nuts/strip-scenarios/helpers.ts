export const w = (v: number) => ({ w: v, h: 0 });
export const h = (v: number) => ({ w: 0, h: v });

/** A 1366×768 laptop panel at 125% display scaling, in CSS pixels. */
export const DPR_125_LAPTOP = { w: 1366 / 1.25, h: 768 / 1.25 };
