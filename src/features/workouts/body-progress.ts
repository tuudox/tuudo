export const measureFields=[['weightKg','Peso (kg)'],['waistCm','Cintura (cm)'],['chestCm','Peito (cm)'],['hipsCm','Quadril (cm)'],['armCm','Braço (cm)'],['thighCm','Coxa (cm)']] as const;
export const bodyPhotoAngles=[['front','Frente'],['back','Costas'],['left','Lateral esquerda'],['right','Lateral direita']] as const;
export type BodyPhotoAngle=typeof bodyPhotoAngles[number][0];
export type BodyPhotos=Partial<Record<BodyPhotoAngle,string>>;
export type BodyMeasure={id:string;date:string;weightKg?:number;waistCm?:number;chestCm?:number;hipsCm?:number;armCm?:number;thighCm?:number;photo?:string;photos?:BodyPhotos};
export function validateBodyMeasures(value:unknown):asserts value is BodyMeasure[]{
  if(!Array.isArray(value)||value.length>2000)throw new Error('Histórico de medidas inválido.');
  const ids=new Set<string>();let photos=0;
  for(const item of value as BodyMeasure[]){
    if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(item.date)||!Number.isFinite(Date.parse(item.date+'T12:00:00Z'))||new Date(item.date+'T12:00:00Z').toISOString().slice(0,10)!==item.date)throw new Error('Confira a data da medição.');
    let numbers=0;
    for(const [key] of measureFields)if(item[key]!==undefined){numbers++;if(!Number.isFinite(item[key])||item[key]!<=0||item[key]!>700)throw new Error('As medidas devem ser positivas e até 700.');}
    const photoValues=[item.photo,...Object.values(item.photos||{})].filter((photo):photo is string=>photo!==undefined);
    if(item.photos!==undefined&&(!item.photos||typeof item.photos!=='object'||Array.isArray(item.photos)||Object.keys(item.photos).some(angle=>!bodyPhotoAngles.some(([key])=>key===angle))||Object.keys(item.photos).length<3||Object.keys(item.photos).length>4))throw new Error('Cada registro precisa ter três ou quatro posições de foto.');
    for(const photo of photoValues){photos++;if(typeof photo!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo)||photo.length>180000)throw new Error('Foto inválida ou muito grande.');}
    if(!numbers&&!photoValues.length)throw new Error('Informe ao menos uma medida ou foto.');
    ids.add(item.id);
  }
  if(photos>40)throw new Error('Mantenha até 40 fotos no histórico. Exporte uma cópia antes de remover fotos antigas.');
}

export async function prepareProgressPhoto(file:File):Promise<string>{
  if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type.toLowerCase())||file.size>15000000)throw new Error('Escolha uma foto JPEG, PNG, WebP ou HEIC com até 15 MB.');
  let source:ImageBitmap|HTMLImageElement;let objectUrl:string|undefined;
  try{source=await createImageBitmap(file);}catch{const image=new Image();objectUrl=URL.createObjectURL(file);image.src=objectUrl;try{await image.decode();source=image;}catch{URL.revokeObjectURL(objectUrl);throw new Error('Este navegador não conseguiu abrir a foto. Exporte uma cópia em JPEG e tente novamente.');}}
  try{let scale=Math.min(1,800/Math.max(source.width,source.height));const canvas=document.createElement('canvas');const context=canvas.getContext('2d');if(!context)throw new Error('Não foi possível preparar a foto.');let result='';for(const [maxDimension,quality] of [[800,0.55],[700,0.4],[560,0.3]] as const){scale=Math.min(1,maxDimension/Math.max(source.width,source.height));canvas.width=Math.round(source.width*scale);canvas.height=Math.round(source.height*scale);context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(source,0,0,canvas.width,canvas.height);result=canvas.toDataURL('image/jpeg',quality);if(result.length<=120000)return result;}throw new Error('A foto permanece muito grande. Escolha uma imagem menor.');}finally{if('close' in source)source.close();if(objectUrl)URL.revokeObjectURL(objectUrl);}
}
