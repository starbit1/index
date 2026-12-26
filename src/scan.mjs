import jsQR from 'jsqr'
export async function scan(file){
 const img=await createImageBitmap(file,{resizeWidth:800})
 try{
  if(img.height>3600)throw Error()
  const c=document.createElement('canvas')
  c.width=img.width;c.height=img.height
  const ctx=c.getContext('2d')
  ctx.drawImage(img,0,0)
  return jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data
 }finally{img.close()}
}
