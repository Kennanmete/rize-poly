// Mirrored pairs: lower edge looks slightly down, upper edge lifts the chin.
// All four keep the approved front artwork visible.
const poses = [
  {dir:-1, upper:false, yaw:.09, pitch:.024},
  {dir:-1, upper:true,  yaw:.16, pitch:-.028},
  {dir: 1, upper:true,  yaw:.16, pitch:-.028},
  {dir: 1, upper:false, yaw:.09, pitch:.024}
];
export function piyonYonu(at) {
  return poses[at<0 ? 0 : Math.floor(at/8)%4];
}

// The board trajectory runs on real elapsed time, independent of pose timing.
export const ADIM_SURE=.5;
export function piyonKaresi(progress) {
  const u=Math.max(0,Math.min(1,progress));
  const distance=u*u*(3-2*u);
  const arc=4*distance*(1-distance);
  const tilt=Math.sin(2*Math.PI*u)*arc;
  return {distance,height:.26*arc,scale:1+.013*arc-.027*tilt*tilt,lean:.048*tilt};
}
