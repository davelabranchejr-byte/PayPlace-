// Entrance rectangles are measured on the shipped 1536 × 1024 street JPEG.
// Doors and readable signs are separate targets when artwork lies between them.
const W = 1536;
const H = 1024;
const entrances = {
  Lighthouse: [[995,205,1057,276]],
  Spa: [[1260,305,1340,420]],
  Billiam: [[855,531,934,603]],
  Calm: [[953,519,1048,631],[908,406,1040,489]],
  Westley: [[408,430,480,507]],
  Tate: [[311,102,385,185]],
  Chapo: [[492,437,570,529]],
  Annie: [[671,467,785,627]],
  Bobbie: [[1382,569,1485,756],[1393,449,1536,555]],
  Cabaret: [[1203,572,1316,740],[1135,462,1380,552]],
  Daddy: [[133,405,245,728],[403,632,549,729]],
};

export function streetEntranceBoxes(id, width, height) {
  return (entrances[id] ?? []).map(([l,t,r,b]) => {
    const boxWidth = Math.min(width, Math.max(44,(r-l)*width/W));
    const boxHeight = Math.min(height, Math.max(44,(b-t)*height/H));
    const left = Math.max(0,Math.min(width-boxWidth,(l+r)*width/(2*W)-boxWidth/2));
    const top = Math.max(0,Math.min(height-boxHeight,(t+b)*height/(2*H)-boxHeight/2));
    return {left,top,width:boxWidth,height:boxHeight};
  });
}
