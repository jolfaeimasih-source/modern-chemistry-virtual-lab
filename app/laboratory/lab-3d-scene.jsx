'use client';
import { useEffect, useRef } from 'react';

const vertexShader = "attribute vec3 aPosition;\nattribute vec3 aNormal;\nuniform mat4 uMvp;\nuniform mat4 uModel;\nvarying vec3 vNormal;\nvarying vec3 vPosition;\nvoid main(){vec4 world=uModel*vec4(aPosition,1.0);vPosition=world.xyz;vNormal=normalize(mat3(uModel)*aNormal);gl_Position=uMvp*vec4(aPosition,1.0);}";
const fragmentShader = "precision mediump float;\nuniform vec3 uColor;\nvarying vec3 vNormal;\nvarying vec3 vPosition;\nvoid main(){vec3 lightDir=normalize(vec3(-0.45,0.9,0.55));float diffuse=max(dot(normalize(vNormal),lightDir),0.0);float ambient=0.42;float floorGlow=0.06*max(0.0,1.0-abs(vPosition.y));vec3 color=uColor*(ambient+diffuse*0.58+floorGlow);gl_FragColor=vec4(color,1.0);}";

function compile(gl,type,source){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error(message||'خطا در ساخت سایه‌زن سه‌بعدی');}return shader;}
function multiply(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return out;}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),nf=1/(near-far),out=new Float32Array(16);out[0]=f/aspect;out[5]=f;out[10]=(far+near)*nf;out[11]=-1;out[14]=2*far*near*nf;return out;}
function lookAt(eye,center,up){let zx=eye[0]-center[0],zy=eye[1]-center[1],zz=eye[2]-center[2],len=Math.hypot(zx,zy,zz)||1;zx/=len;zy/=len;zz/=len;let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;len=Math.hypot(xx,xy,xz)||1;xx/=len;xy/=len;xz/=len;const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;return new Float32Array([xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0,-(xx*eye[0]+xy*eye[1]+xz*eye[2]),-(yx*eye[0]+yy*eye[1]+yz*eye[2]),-(zx*eye[0]+zy*eye[1]+zz*eye[2]),1]);}
function modelMatrix(item){const[x,y,z]=item.position,[sx,sy,sz]=item.scale,a=item.rotation||0,c=Math.cos(a),s=Math.sin(a),t=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]),r=new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]),k=new Float32Array([sx,0,0,0,0,sy,0,0,0,0,sz,0,0,0,0,1]);return multiply(multiply(t,r),k);}
function cubeVertices(){const faces=[{n:[0,0,1],p:[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]},{n:[0,0,-1],p:[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]},{n:[1,0,0],p:[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,-.5,.5],[.5,.5,-.5],[.5,.5,.5]]},{n:[-1,0,0],p:[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,-.5,-.5],[-.5,.5,.5],[-.5,.5,-.5]]},{n:[0,1,0],p:[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]},{n:[0,-1,0],p:[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]}];const v=[];for(const f of faces)for(const p of f.p)v.push(...p,...f.n);return new Float32Array(v);}
const objects=[
{position:[0,-.12,0],scale:[8,.22,7],color:[.12,.24,.29]},{position:[0,2.25,-3.52],scale:[8,4.7,.18],color:[.16,.29,.34]},{position:[-4,2.25,0],scale:[.18,4.7,7],color:[.12,.25,.3]},{position:[0,4.58,0],scale:[8,.12,7],color:[.1,.2,.25]},
{position:[0,1.02,.25],scale:[3.35,.18,1.45],color:[.2,.43,.45]},{position:[-1.42,.5,.78],scale:[.14,.9,.14],color:[.12,.3,.34]},{position:[1.42,.5,.78],scale:[.14,.9,.14],color:[.12,.3,.34]},{position:[-1.42,.5,-.28],scale:[.14,.9,.14],color:[.12,.3,.34]},{position:[1.42,.5,-.28],scale:[.14,.9,.14],color:[.12,.3,.34]},
{position:[2.95,1.48,-2.9],scale:[1.35,2.8,.42],color:[.19,.39,.42]},{position:[2.95,2.25,-2.64],scale:[1.4,.08,.08],color:[.34,.66,.63]},{position:[2.95,1.42,-2.64],scale:[1.4,.08,.08],color:[.34,.66,.63]},{position:[2.95,.58,-2.64],scale:[1.4,.08,.08],color:[.34,.66,.63]},
{position:[-2.85,1.5,-2.9],scale:[1.55,2.8,.55],color:[.2,.37,.41]},{position:[-2.85,2.95,-2.58],scale:[1.62,.12,.12],color:[.32,.62,.61]},{position:[-2.85,1.9,-2.58],scale:[1.62,.12,.12],color:[.32,.62,.61]},{position:[-2.85,.85,-2.58],scale:[1.62,.12,.12],color:[.32,.62,.61]},
{position:[-2.85,2.25,-2.55],scale:[1.05,.48,.12],color:[.17,.54,.56]},{position:[-2.85,1.2,-2.55],scale:[1.05,.48,.12],color:[.17,.54,.56]},
{position:[1.45,1.38,1.72],scale:[1.05,.72,.72],color:[.25,.48,.52]},{position:[1.45,1.82,1.72],scale:[.82,.12,.58],color:[.37,.7,.68]},
{position:[-.8,1.28,.2],scale:[.2,.52,.2],color:[.35,.79,.72]},{position:[-.28,1.3,.22],scale:[.24,.56,.24],color:[.29,.62,.78]},{position:[.35,1.26,.2],scale:[.22,.48,.22],color:[.75,.65,.34]},
{position:[2.95,2.82,-2.58],scale:[.22,.42,.18],color:[.43,.78,.74]},{position:[3.3,2.82,-2.58],scale:[.22,.42,.18],color:[.36,.62,.83]},{position:[2.6,2.82,-2.58],scale:[.22,.42,.18],color:[.78,.67,.4]},
{position:[-3.1,3.55,-2.58],scale:[.3,.12,.22],color:[.52,.8,.76]},{position:[-2.7,3.55,-2.58],scale:[.3,.12,.22],color:[.44,.68,.85]},{position:[-2.3,3.55,-2.58],scale:[.3,.12,.22],color:[.8,.68,.4]},
{position:[0,4.45,0],scale:[2.2,.06,.65],color:[.45,.76,.72]},{position:[0,2.35,-3.39],scale:[2.2,.62,.05],color:[.12,.23,.29]},{position:[0,2.35,-3.34],scale:[1.7,.12,.04],color:[.24,.52,.53]}
];

export default function Lab3DScene(){
 const canvasRef=useRef(null),cameraRef=useRef({yaw:.58,pitch:.36,distance:10.8});
 useEffect(()=>{
  const canvas=canvasRef.current,gl=canvas?.getContext('webgl',{antialias:true,alpha:false});if(!gl)return;
  let program,buffer,observer;
  try{
   const vs=compile(gl,gl.VERTEX_SHADER,vertexShader),fs=compile(gl,gl.FRAGMENT_SHADER,fragmentShader);
   program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,cubeVertices(),gl.STATIC_DRAW);
   const p=gl.getAttribLocation(program,'aPosition'),n=gl.getAttribLocation(program,'aNormal');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(n);gl.vertexAttribPointer(n,3,gl.FLOAT,false,24,12);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.clearColor(.035,.09,.12,1);
   const ml=gl.getUniformLocation(program,'uMvp'),modl=gl.getUniformLocation(program,'uModel'),cl=gl.getUniformLocation(program,'uColor');
   const draw=()=>{if(!canvas.width||!canvas.height)return;const cam=cameraRef.current,cp=Math.cos(cam.pitch),eye=[Math.sin(cam.yaw)*cp*cam.distance,1.35+Math.sin(cam.pitch)*cam.distance,Math.cos(cam.yaw)*cp*cam.distance],view=lookAt(eye,[0,1.25,-.15],[0,1,0]),proj=perspective(Math.PI/3.2,canvas.width/canvas.height,.1,80),vp=multiply(proj,view);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);for(const item of objects){const model=modelMatrix(item);gl.uniformMatrix4fv(modl,false,model);gl.uniformMatrix4fv(ml,false,multiply(vp,model));gl.uniform3fv(cl,item.color);gl.drawArrays(gl.TRIANGLES,0,36);}};
   const resize=()=>{const ratio=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.floor(canvas.clientWidth*ratio)),h=Math.max(1,Math.floor(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);draw();};
   let dragging=false,lastX=0,lastY=0;
   const down=e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);};
   const move=e=>{if(!dragging)return;const cam=cameraRef.current;cam.yaw-=(e.clientX-lastX)*.008;cam.pitch=Math.max(.08,Math.min(.95,cam.pitch+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY;draw();};
   const up=()=>{dragging=false;};
   const wheel=e=>{e.preventDefault();cameraRef.current.distance=Math.max(7,Math.min(17,cameraRef.current.distance+e.deltaY*.012));draw();};
   canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});
   observer=new ResizeObserver(resize);observer.observe(canvas);window.addEventListener('resize',resize);resize();
  }catch(error){console.error('3D laboratory renderer:',error);}
  return()=>{observer?.disconnect();window.removeEventListener('resize',resize);if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);};
 },[]);
 function resetCamera(){cameraRef.current={yaw:.58,pitch:.36,distance:10.8};const canvas=canvasRef.current;if(canvas){canvas.dispatchEvent(new Event('resize'));window.dispatchEvent(new Event('resize'));}}
 return <div className="lab-3d-viewport"><canvas ref={canvasRef} className="lab-3d-canvas" aria-label="مدل سه‌بعدی تعاملی فضای آزمایشگاه؛ با کشیدن تصویر زاویه دید را تغییر دهید"/><div className="lab-3d-overlay"><span className="lab-3d-scene-label">نمای سه‌بعدی · محیط آزمایشگاه</span><button type="button" onClick={resetCamera}>بازنشانی زاویه دید</button></div><div className="lab-3d-help">برای چرخش، تصویر را بکشید · برای نزدیک‌نمایی، اسکرول کنید</div></div>;
}
