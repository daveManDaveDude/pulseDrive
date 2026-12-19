// Common arterial pattern in an anterior view. Short stretches and smaller
// branches are compressed. Paths share a trunk, so backtracking is explicit.
const vessels={
  arch:[null,'Aortic arch',107,99,'The arch feeds branches to the head and arms before it continues as the descending aorta.'],
  chest:['arch','Thoracic aorta',109,107,'Our crew entered just beyond the arch. Blood normally travels down this artery towards the abdomen.'],
  abdomen:['chest','Abdominal aorta',104,161,'The aorta passes through the diaphragm at about vertebra T12 and continues into the abdomen.'],
  coeliac:['abdomen','Coeliac trunk',104,165,'Its three main branches are the left gastric, splenic and common hepatic arteries.'],
  common:['coeliac','Common hepatic artery',92,166,'The common hepatic artery travels towards the patient’s right and also supplies the gastroduodenal branch.'],
  proper:['common','Proper hepatic artery',83,163,'After the gastroduodenal branch leaves, the proper hepatic artery carries blood towards the liver.'],
  hepatic:['proper','Right hepatic artery',76,156,'The right hepatic artery usually supplies the right lobe. On this front view the patient’s right is on your left.'],
  liver:['hepatic','Liver',65,154,'The liver receives blood from both the portal vein and the hepatic artery. Many liver tumours rely heavily on arterial blood.'],
  gastric:['coeliac','Left gastric artery',111,157,'The left gastric artery runs along the shorter, inner curve of the stomach.'],
  stomach:['gastric','Stomach',122,164,'Muscles in the stomach mix food with acid and digestive enzymes before it enters the small intestine.'],
  splenic:['coeliac','Splenic artery',125,169,'This winding artery follows the upper border of the pancreas towards the spleen.'],
  spleen:['splenic','Spleen',136,158,'The spleen filters blood, removes ageing red cells and helps the body respond to infection.'],
  gastro:['common','Gastroduodenal artery',91,171,'This vessel descends behind the first part of the small intestine.'],
  arcade:['gastro','Pancreatic arcade',94,175,'Small arterial arches connect the blood supplies of the pancreas and the duodenum.'],
  pancreas:['arcade','Pancreas',99,172,'The pancreas produces digestive enzymes and hormones including insulin. This target lies in its head.'],
  sub:['arch','Left subclavian artery',132,87,'The left subclavian artery branches from the arch and passes beneath the collarbone.'],
  axilla:['sub','Axillary artery',155,98,'Beyond the first rib, the subclavian artery is called the axillary artery.'],
  brachial:['axilla','Brachial artery',160,122,'The main artery of the upper arm divides into the radial and ulnar arteries near the elbow.'],
  arm:['brachial','Upper arm',163,140,'Branches of the brachial artery supply muscles that move the elbow.'],
  radial:['brachial','Radial artery',172,168,'The radial artery runs along the thumb side of the forearm. A pulse can often be felt here near the wrist.'],
  forearm:['radial','Forearm',181,201,'Forearm muscles move the wrist and fingers. Many of their tendons cross into the hand.'],
  carotid:['arch','Left common carotid',110,76,'The left common carotid comes directly from the arch. It divides into external and internal carotid arteries.'],
  external:['carotid','External carotid',111,58,'The external carotid system supplies much of the face and scalp. The internal carotid takes a different route to the brain.'],
  facial:['external','Facial artery',119,51,'The facial artery crosses the lower jaw and follows a winding course across the face.'],
  cheek:['facial','Cheek',114,44,'The facial artery supplies parts of the lips, nose and cheek. Its winding path accommodates movement.'],
  temporal:['external','Superficial temporal',123,33,'The superficial temporal artery passes in front of the ear and divides on the side of the head.'],
  scalp:['temporal','Scalp',113,14,'Several arteries feed the scalp. Their branches connect to form a rich network.'],
  superior:['external','Superior thyroid artery',107,65,'This branch usually leaves the external carotid and descends towards the upper pole of the thyroid.'],
  thyroid:['superior','Thyroid',104,72,'This gland sits at the front of the neck. Its hormones help regulate how the body uses energy.'],
  mesenteric:['abdomen','Superior mesenteric',103,172,'The superior mesenteric artery supplies much of the small intestine and part of the large intestine.'],
  jejunal:['mesenteric','Jejunal arteries',114,183,'These branches form arches before smaller straight vessels reach the bowel wall.'],
  jejunum:['jejunal','Jejunum',126,191,'The jejunum is the middle section of the small intestine. It absorbs nutrients from digested food.'],
  ileal:['mesenteric','Ileal arteries',97,190,'The ileal branches form networks of arterial arches in the mesentery.'],
  ileum:['ileal','Ileum',82,204,'The ileum is the last part of the small intestine. It absorbs vitamin B12 and recycles bile salts.'],
  inferior:['abdomen','Inferior mesenteric',102,189,'The inferior mesenteric artery supplies the last part of the transverse colon and much of the remaining large bowel.'],
  colic:['inferior','Left colic artery',122,186,'The left colic artery branches from the inferior mesenteric artery towards the descending colon.'],
  colon:['colic','Descending colon',134,196,'The colon absorbs water and salts from the material that remains after digestion.'],
  iliac:['abdomen','Right common iliac',89,207,'The aorta splits into the two common iliac arteries. Each divides into an internal and an external branch.'],
  leg:['iliac','External iliac artery',79,222,'The external iliac artery passes beneath the inguinal ligament and becomes the femoral artery.'],
  femoral:['leg','Femoral artery',75,234,'The femoral artery is the main arterial route into the thigh.'],
  thigh:['femoral','Thigh',72,251,'The quadriceps muscles at the front of the thigh straighten the knee.'],
  pelvis:['iliac','Internal iliac artery',93,219,'The internal iliac artery supplies the pelvis and sends branches to the buttock.'],
  gluteal:['pelvis','Superior gluteal artery',79,218,'The superior gluteal artery runs from the pelvis to muscles around the hip.'],
  hip:['gluteal','Hip',64,221,'The gluteal muscles help stabilise the pelvis when you stand on one leg.'],
  renal:['abdomen','Right renal artery',93,179,'This artery carries blood from the aorta to the right kidney. The urine formed there travels through a separate tube.'],
  kidney:['renal','Right kidney',77,188,'A kidney contains about a million filtering units called nephrons. The crew will shrink again to enter the filtrate.']
}
const sites=[
  // Site, arcade course length, colour shift, special feature
  [['liver',520,0,'First flight']],
  [['stomach',530,.16,'Extra repair'],['spleen',475,-.32,'Microbe swarms']],
  [['pancreas',560,.26,'Crosscurrents']],
  [['arm',685,-.13,'Extra repair'],['forearm',760,.31,'Fast current']],
  [['cheek',640,.25,'Extra repair'],['scalp',705,-.39,'Microbe swarms']],
  [['thyroid',570,-.24,'Crosscurrents']],
  [['jejunum',710,.23,'Extra repair'],['ileum',785,-.29,'Fast current']],
  [['colon',670,-.16,'Microbe swarms']],
  [['hip',710,.34,'Extra repair'],['thigh',805,-.31,'Crosscurrents']],
  [['kidney',820,-.45,'Final defence']]
]
export const TOTAL=sites.length
export const STRETCH=1.3
export function options(level){
  return (sites[level-1]||[]).map(([id,length,tone,feature],index)=>({
    id,length:Math.round(length*STRETCH),tone,feature,name:vessels[id][1],index,bonus:index?600:0,
    via:vessels[vessels[id][0]][1],point:vessels[id].slice(2,4)
  }))
}
function chain(id){
  const path=[]
  for(let step=id;step;step=vessels[step][0])path.unshift(step)
  return path
}
function node(id){
  const [,name,x,y,fact]=vessels[id]
  return {id,name,point:[x,y],fact}
}
function escapeRoute(){
  // After the tenth tumour the mission changes environment, not level number.
  const path=[
    [0,'Right kidney',77,188,'The miniature crew has cleared the final tumour and is moving to a nearby nephron.'],
    [48,'Glomerulus',74,185,'A real kidney filter retains blood cells and most proteins. The Kestrel needs a fictional second shrink to pass.'],
    [91,'Bowman’s capsule',73,183,'Water and small dissolved substances enter this cup around the glomerulus as filtrate.'],
    [132,'Renal tubule',79,192,'The tubule reclaims needed water and substances. The crew is staying with the remaining fluid.'],
    [185,'Collecting duct',81,188,'Here the kidney adjusts how much water remains in the urine.'],
    [222,'Renal calyces',82,187,'Urine drains from papillae into small cups called calyces, then into larger calyces.'],
    [253,'Renal pelvis',84,188,'This funnel collects urine and directs it into the ureter.'],
    [285,'Right ureter',86,193,'Muscular contractions move urine from the kidney to the bladder.'],
    [388,'Bladder',99,222,'The bladder stores urine. As it empties, muscle in its wall contracts and the outlet opens.'],
    [505,'Urethra',100,234,'The urethra carries urine out of the body. It is separate from the ureters that enter the bladder.'],
    [608,'Outside the body',100,251,'You left the body in the flow of urine. The crew is safe.']
  ]
  return path.map(([at,name,x,y,fact])=>({at,name,point:[x,y],fact}))
}
export function itinerary(level,previous='chest',choice=0,escape=false){
  if(escape)return {id:'escape',route:escapeRoute(),length:608,tone:.3,feature:'Extraction',name:'Urinary tract',index:0,bonus:0,turnAt:0}
  const site=options(level)[choice]
  const from=chain(previous),to=chain(site.id)
  let split=0
  while(split<Math.min(from.length,to.length)&&from[split]===to[split])split++
  const back=from.slice(split).reverse(),ids=[...back,...to.slice(split-1)]
  // The aortic arch is upstream of the initial injection site.
  const route=ids.map(node)
  let length=0
  route.forEach((n,i)=>{
    if(i){
      const last=route[i-1].point
      length+=12+Math.sqrt(Math.hypot(n.point[0]-last[0],n.point[1]-last[1]))*5
    }
    n.at=length
  })
  route.forEach(n=>n.at=Math.round(n.at/length*site.length))
  return {...site,route,turnAt:route[back.length].at}
}
export function location(d,route){
  let i=0
  while(i+1<route.length&&d>=route[i+1].at)i++
  return i
}
export function mapPosition(d,route){
  const i=location(d,route),a=route[i],b=route[i+1]
  if(!b)return a.point
  return a.point.map((v,j)=>v+(b.point[j]-v)*(d-a.at)/(b.at-a.at))
}
export function messages(level,site){
  if(site.id==='escape')return [
    [0,'Final shrink','We’re shrinking again. A real kidney filter would stop a craft this size.'],
    [92,'Filtrate','We’re through the filter. Blood cells stay behind in the capillaries.'],
    [190,'Collecting duct','The kidney recovers water. We’re following the fluid that becomes urine.'],
    [285,'Ureter','Waves of muscle carry urine down to the bladder. Ride the flow.'],
    [388,'Bladder','The bladder is emptying. Head for the bright outlet.'],
    [505,'Urethra','Final stretch. The flow of urine will carry us outside.']
  ]
  const lessons=[
    'Dodge blood cells. Hold fire on microbes. Steer right for the bonus tunnel.',
    'White blood cells defend against infection. Give them room. Our lasers only hit marked threats.',
    'Side currents push the Kestrel. Countersteer when you see the arrows.',
    'We’re reversing up the aorta to the arch. Our engines let us travel against the flow.',
    'Keep to the external carotid. The internal carotid leads towards the brain.',
    'Viruses need a host cell to make copies. Bacteria are cells in their own right.',
    'The small intestine absorbs nutrients. The arteries in this region branch into arches.',
    'Look ahead for fast groups of microbes. Use the brake to give yourself more time to aim.',
    'The common iliac arteries branch below the navel. We’re heading down the right side.',
    'Last tumour. Clear the kidney and the crew can begin the escape through the urinary tract.'
  ]
  const list=[[1,'Pilot · Mara',lessons[level-1]]]
  if(level===1)list.push([100,'Engineer · Sol','Purple viruses take one hit, green bacteria take three. A cyan medical cross repairs the hull.'])
  const middle=site.route[Math.floor(site.route.length/2)]
  list.push([Math.round(site.length*.44),middle.name,middle.fact],[site.length-136,site.name,site.route.at(-1).fact])
  return list
}

// Side trips follow an adjacent branch and use the engines to retrace it.
// Each branch is reachable from the named junction on BOTH incoming routes.
export function sideTrip(level,previous,route){
  const links=[
    ['coeliac','splenic'],['common','gastro'],
    ['coeliac',previous==='spleen'?'gastric':'splenic'],['abdomen','renal'],
    ['arch','chest'],['external',previous==='cheek'?'temporal':'facial'],
    ['arch','sub'],['mesenteric',previous==='jejunum'?'ileal':'jejunal'],
    ['abdomen','renal'],['iliac',previous==='hip'?'leg':'pelvis']
  ]
  const [junction,spur]=links[level-1]
  const start=route.find(o=>o.id===junction)
  return {at:start.at,start,spur:node(spur),dir:level%2?1:-1}
}
export const CHOOSE_AT=84, RETURN_AT=280, TRIP=362, EXTENSION=216
export function replan(site,trip,extended){
  const {at,start,spur}=trip,extra=extended?EXTENSION:0
  const out=TRIP+extra
  const turn={...spur,turnaround:true,name:'Return · '+spur.name,at:at+RETURN_AT+extra,
    fact:'Engines reversed. We are retracing the side vessel to '+start.name.toLowerCase()+'.'}
  const branch=[
    {...start,at,exit:true},
    {...spur,at:at+10,point:start.point.map((v,i)=>v+.10*(spur.point[i]-v))},
    ...(extended?[{...spur,name:'Deep sweep',at:at+RETURN_AT,point:start.point.map((v,i)=>v+.77*(spur.point[i]-v))}]:[]),
    turn,{...start,at:at+out}
  ]
  const route=[...site.route.filter(o=>o.at<at),...branch,...site.route.filter(o=>o.at>at).map(o=>({...o,at:o.at+out}))]
  return {...site,length:site.length+out,turnAt:site.turnAt+(site.turnAt>at?out:0),route}
}
