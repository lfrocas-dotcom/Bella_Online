import type { ClaimAttachment } from '../types/claims';

export async function prepareClaimImages(files:File[]):Promise<ClaimAttachment[]> {
  if(files.length>3) throw new Error('Puedes adjuntar hasta 3 imágenes.');
  return Promise.all(files.map(async file=>{
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024) {
      throw new Error('Elige imágenes JPG, PNG o WebP de hasta 10 MB cada una.');
    }
    const bitmap=await createImageBitmap(file);
    try {
      if(bitmap.width*bitmap.height>40_000_000) throw new Error('La imagen es demasiado grande. Elige una de menor resolución.');
      const scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const context=canvas.getContext('2d');
      if(!context) throw new Error('No se pudo preparar la imagen.');
      context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [0.85,0.7,0.5,0.3]) {
        const dataUrl=canvas.toDataURL('image/jpeg',quality);
        const size=Math.floor((dataUrl.length-dataUrl.indexOf(',')-1)*3/4);
        if(size<=180*1024) return {name:file.name.replace(/\.[^.]+$/,'').slice(0,110)+'.jpg',dataUrl};
      }
      throw new Error('No fue posible comprimir una imagen. Elige otra de menor tamaño.');
    } finally { bitmap.close(); }
  }));
}
