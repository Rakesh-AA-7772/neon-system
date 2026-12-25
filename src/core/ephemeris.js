/**
 * Date-driven Solar System ephemeris.
 * Planet positions use JPL approximate Keplerian elements. The 1800–2050 set
 * is used for the requested 2027 dates; the 3000 BC–3000 AD set is the fallback.
 * The Moon uses leading periodic terms from the Meeus lunar theory.
 *
 * JPL reference: https://ssd.jpl.nasa.gov/planets/approx_pos.html
 * High-precision reference: https://ssd.jpl.nasa.gov/horizons/
 */
const DAY_MS = 86400000;
const AU_KM = 149597870.7;
const TT_MINUS_UTC_SECONDS = 69.184;
const DEG = Math.PI / 180;

const E1 = Object.freeze({
  mercury:[.38709927,.20563593,7.00497902,252.25032350,77.45779628,48.33076593,.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081],
  venus:[.72333566,.00677672,3.39467605,181.97909950,131.60246718,76.67984255,.00000390,-.00004107,-.00078890,58517.81538729,.00268329,-.27769418],
  emb:[1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0,.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0],
  mars:[1.52371034,.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343],
  jupiter:[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106],
  saturn:[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-.00125060,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794],
  uranus:[19.18916464,.04725744,.77263783,313.23810451,170.95427630,74.01692503,-.00196176,-.00004397,-.00242939,428.48202785,.40805281,.04240589],
  neptune:[30.06992276,.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,.00026291,.00005105,.00035372,218.45945325,-.32241464,-.00508664]
});
const E2 = Object.freeze({
  mercury:[.38709843,.20563661,7.00559432,252.25166724,77.45771895,48.33961819,0,.00002123,-.00590158,149472.67486623,.15940013,-.12214182],
  venus:[.72332102,.00676399,3.39777545,181.97970850,131.76755713,76.67261496,-.00000026,-.00005107,.00043494,58517.81560260,.05679648,-.27274174],
  emb:[1.00000018,.01673163,-.00054346,100.46691572,102.93005885,-5.11260389,-.00000003,-.00003661,-.01337178,35999.37306329,.31795260,-.24123856],
  mars:[1.52371243,.09336511,1.85181869,-4.56813164,-23.91744784,49.71320984,.00000097,.00009149,-.00724757,19140.29934243,.45223625,-.26852431],
  jupiter:[5.20248019,.04853590,1.29861416,34.33479152,14.27495244,100.29282654,-.00002864,.00018026,-.00322699,3034.90371757,.18199196,.13024619],
  saturn:[9.54149883,.05550825,2.49424102,50.07571329,92.86136063,113.63998702,-.00003065,-.00032044,.00451969,1222.11494724,.54179478,-.25015002],
  uranus:[19.18797948,.04685740,.77298127,314.20276625,172.43404441,73.96250215,-.00020455,-.00001550,-.00180155,428.49512595,.09266985,.05739699],
  neptune:[30.06952752,.00895439,1.77005520,304.22289287,46.68158724,131.78635853,.00006447,.00000818,.00022400,218.46515314,.01009938,-.00606302]
});
const LONG_RANGE = Object.freeze({
  jupiter:[-.00012452,.06064060,-.35635438,38.35125],
  saturn:[.00025899,-.13434469,.87320147,38.35125],
  uranus:[.00058331,-.97731848,.17689245,7.67025],
  neptune:[-.00041348,.68346318,-.10162547,7.67025]
});

function jdTT(utcMs) {
  return Number(utcMs) / DAY_MS + 2440587.5 + TT_MINUS_UTC_SECONDS / 86400;
}
function centuries(utcMs) { return (jdTT(utcMs) - 2451545) / 36525; }
function wrapDegrees(value) { return ((value % 360) + 360) % 360; }

function getElements(id, utcMs) {
  const year = new Date(Number(utcMs)).getUTCFullYear();
  const extended = year < 1800 || year > 2050;
  const row = (extended ? E2 : E1)[id];
  if (!row) return null;
  const [a0,e0,i0,l0,p0,n0,da,de,di,dl,dp,dn] = row;
  const t = centuries(utcMs);
  const a=a0+da*t, e=e0+de*t, i=(i0+di*t)*DEG;
  const L=l0+dl*t, p=p0+dp*t, node=(n0+dn*t)*DEG;
  let M=L-p;
  if (extended && LONG_RANGE[id]) {
    const [b,c,s,f] = LONG_RANGE[id];
    M += b*t*t + c*Math.cos(f*t*DEG) + s*Math.sin(f*t*DEG);
  }
  return {a,e,i,omega:(p*DEG)-node,node,M:wrapDegrees(M)*DEG};
}

function solveKepler(M,e) {
  let E=M+e*Math.sin(M);
  for (let n=0;n<12;n+=1) {
    const delta=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
    E-=delta;
    if (Math.abs(delta)<1e-13) break;
  }
  return E;
}

function rotateOrbit(elements,E) {
  const {a,e,i,omega,node}=elements;
  const xp=a*(Math.cos(E)-e);
  const yp=a*Math.sqrt(1-e*e)*Math.sin(E);
  const cw=Math.cos(omega), sw=Math.sin(omega);
  const cn=Math.cos(node), sn=Math.sin(node);
  const ci=Math.cos(i), si=Math.sin(i);
  const x=(cw*cn-sw*sn*ci)*xp+(-sw*cn-cw*sn*ci)*yp;
  const y=(cw*sn+sw*cn*ci)*xp+(-sw*sn+cw*cn*ci)*yp;
  const z=sw*si*xp+cw*si*yp;
  return {x,y:z,z:y};
}

export function getPlanetOrbitPointAU(bodyId,eccentricAnomaly,utcMs=Date.now()) {
  const elements=getElements(bodyId==='earth'?'emb':bodyId,utcMs);
  return elements ? rotateOrbit(elements,Number(eccentricAnomaly)) : {x:0,y:0,z:0};
}
function planetPositionAU(bodyId,utcMs) {
  const elements=getElements(bodyId==='earth'?'emb':bodyId,utcMs);
  return elements ? rotateOrbit(elements,solveKepler(elements.M,elements.e)) : {x:0,y:0,z:0};
}

function moonPositionAU(utcMs) {
  const t=centuries(utcMs);
  const L=wrapDegrees(218.3164477+(481267.88123421+(-.0015786+(1/538841-t/65194000)*t)*t)*t);
  const D=wrapDegrees(297.8501921+(445267.1114034+(-.0018819+(1/545868-t/113065000)*t)*t)*t)*DEG;
  const Ms=wrapDegrees(357.5291092+(35999.0502909+(-.0001536+t/24490000)*t)*t)*DEG;
  const Mm=wrapDegrees(134.9633964+(477198.8675055+(.0087414+(1/69699-t/14712000)*t)*t)*t)*DEG;
  const F=wrapDegrees(93.2720950+(483202.0175233+(-.0036539+(-1/3526000+t/863310000)*t)*t)*t)*DEG;
  const Lr=L*DEG;
  const lambda=Lr+DEG*(6.289*Math.sin(Mm)+1.274*Math.sin(2*D-Mm)+.658*Math.sin(2*D)+.214*Math.sin(2*Mm)-.186*Math.sin(Ms)-.114*Math.sin(2*F)+.059*Math.sin(2*D-2*Mm)+.057*Math.sin(2*D-Ms-Mm)+.053*Math.sin(2*D+Mm));
  const beta=DEG*(5.128*Math.sin(F)+.280*Math.sin(Mm+F)+.277*Math.sin(Mm-F)+.173*Math.sin(2*D-F)+.055*Math.sin(2*D+F-Mm)+.046*Math.sin(2*D-F-Mm)+.033*Math.sin(2*D+F)+.017*Math.sin(2*Mm+F));
  const distanceKm=385001-20905*Math.cos(Mm)-3699*Math.cos(2*D-Mm)-2956*Math.cos(2*D)-570*Math.cos(2*Mm)-458*Math.cos(2*D-2*Mm)+246*Math.cos(2*D-Ms-2*Mm);
  const distanceAU=distanceKm/AU_KM, cb=Math.cos(beta);
  return {
    x:distanceAU*cb*Math.cos(lambda),
    y:distanceAU*Math.sin(beta),
    z:distanceAU*cb*Math.sin(lambda),
    longitudeDeg:wrapDegrees(lambda/DEG),
    latitudeDeg:beta/DEG,
    distanceKm
  };
}

export function calculateSolarSystemPositions(utcMs=Date.now()) {
  const emb=planetPositionAU('earth',utcMs);
  const moonGeo=moonPositionAU(utcMs);
  const earth={
    x:emb.x-moonGeo.x*.0121505856,
    y:emb.y-moonGeo.y*.0121505856,
    z:emb.z-moonGeo.z*.0121505856
  };
  const moon={x:earth.x+moonGeo.x,y:earth.y+moonGeo.y,z:earth.z+moonGeo.z};
  const positionsAU={
    sun:{x:0,y:0,z:0},
    mercury:planetPositionAU('mercury',utcMs),
    venus:planetPositionAU('venus',utcMs),
    earth,
    mars:planetPositionAU('mars',utcMs),
    jupiter:planetPositionAU('jupiter',utcMs),
    saturn:planetPositionAU('saturn',utcMs),
    uranus:planetPositionAU('uranus',utcMs),
    neptune:planetPositionAU('neptune',utcMs),
    moon
  };
  const sunLongitude=wrapDegrees(Math.atan2(-emb.z,-emb.x)/DEG);
  const elongation=wrapDegrees(moonGeo.longitudeDeg-sunLongitude);
  const year=new Date(Number(utcMs)).getUTCFullYear();
  return {
    positionsAU,moonRelativeAU:moonGeo,moonDistanceKm:moonGeo.distanceKm,
    moonLongitudeDeg:moonGeo.longitudeDeg,moonLatitudeDeg:moonGeo.latitudeDeg,
    moonElongationDeg:elongation,
    moonIlluminatedFraction:(1-Math.cos(elongation*DEG))/2,
    model:year>=1800&&year<=2050?'JPL approximate elements · 1800–2050':'JPL extended approximate elements · 3000 BC–3000 AD'
  };
}

export const ASTRONOMICAL_SCALE=Object.freeze({
  auKm:AU_KM,solarDiameterKm:1391400,
  mercuryPerihelionSolarDiameters:(.38709927*(1-.20563593)*AU_KM)/1391400,
  mercuryAphelionSolarDiameters:(.38709927*(1+.20563593)*AU_KM)/1391400
});
