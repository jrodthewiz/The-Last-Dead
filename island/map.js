import {PLACES,TRAILS} from './places.js';
import {LANDMARKS,ROADS,terrainHeight} from './data.js';
const compass=['N','NE','E','SE','S','SW','W','NW'];
export function targetBearing(state,target){
  const dx=target.x-state.x,dz=target.z-state.z;
  const meters=Math.round(Math.hypot(dx,dz));
  if(!meters)return '0 m';
  const heading=compass[(Math.round(Math.atan2(dx,-dz)*4/Math.PI)+8)%8];
  return heading+' · '+(meters>999?(meters/1000).toFixed(1)+' km':meters+' m');
}
export class FieldMap {
  constructor(canvas,data,onPin){this.canvas=canvas;this.data=data;this.onPin=onPin;this.base=document.createElement('canvas');this.base.width=1000;this.base.height=700;this.scale=.35;this.offset={x:440,y:355};this.drawBase();canvas.addEventListener('click',event=>{const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*1000,z=(event.clientY-rect.top)/rect.height*700;onPin({x:(x-this.offset.x)/this.scale,z:(z-this.offset.y)/this.scale,name:'Your waypoint'});});}
  point(x,z){return [x*this.scale+this.offset.x,z*this.scale+this.offset.y];}
  // Hand-drawn survey contours sampled from the island's own heightfield.
  // Marching squares over one cached grid keeps this a one-time base-layer cost.
  drawContours(c){
    const step=18,x0=-1300,x1=1500,z0=-1000,z1=1000,cols=Math.round((x1-x0)/step)+1,rows=Math.round((z1-z0)/step)+1,h=[];
    for(let r=0;r<rows;r++)for(let q=0;q<cols;q++)h.push(terrainHeight(x0+q*step,z0+r*step));
    const at=(q,r)=>h[r*cols+q];
    for(const [level,color,width]of[[-6,'rgba(38,66,76,.4)',.8],[-2,'rgba(38,66,76,.3)',.7],[5,'rgba(94,105,74,.5)',.7],[15,'rgba(94,105,74,.55)',.8],[30,'rgba(80,92,62,.6)',.9],[50,'rgba(64,76,52,.65)',1],[75,'rgba(52,64,44,.7)',1.1]]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();
      for(let r=0;r<rows-1;r++)for(let q=0;q<cols-1;q++){
        const h00=at(q,r),h10=at(q+1,r),h01=at(q,r+1),h11=at(q+1,r+1);
        if(level<=Math.min(h00,h10,h01,h11)||level>Math.max(h00,h10,h01,h11))continue;
        const pts=[],cross=(ha,hb,xa,za,xb,zb)=>{if((ha<level)===(hb<level))return;const t=(level-ha)/(hb-ha);pts.push([xa+(xb-xa)*t,za+(zb-za)*t]);};
        const x=x0+q*step,z=z0+r*step;
        cross(h00,h10,x,z,x+step,z);cross(h10,h11,x+step,z,x+step,z+step);cross(h01,h11,x,z+step,x+step,z+step);cross(h00,h01,x,z,x,z+step);
        for(let i=0;i+1<pts.length;i+=2){const a=this.point(...pts[i]),b=this.point(...pts[i+1]);c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);}
      }
      c.stroke();
    }
  }
  drawBase(){const c=this.base.getContext('2d');c.fillStyle='#486981';c.fillRect(0,0,1000,700);const s=6;for(let z=-1000;z<1000;z+=s)for(let x=-1300;x<1500;x+=s){const h=terrainHeight(x,z);if(h<0)continue;const p=this.point(x,z);c.fillStyle=h<5?'#dad4bc':h>60?'#698377':h>30?'#91aaa0':'#b6c6b5';c.fillRect(p[0],p[1],s*this.scale+1,s*this.scale+1);}
    this.drawContours(c);
    c.lineCap='round';
    for(const road of ROADS){
      c.beginPath();
      road.points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...this.point(...p)));
      c.lineWidth=Math.max(2,road.width*this.scale)+2;
      c.strokeStyle='#6a7155';c.stroke();
      c.lineWidth-=2;
      c.strokeStyle='#eadbb3';c.stroke();
    }
    c.beginPath();c.moveTo(...this.point(70,0));c.lineTo(...this.point(370,0));
    c.lineWidth=8;c.strokeStyle='#3d5a53';c.stroke();
    c.lineWidth=4;c.strokeStyle='#eadbb3';c.stroke();
    c.strokeStyle='#8d7053';c.lineWidth=.8;for(const path of this.data.accessPaths||[]){c.beginPath();path.points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...this.point(...p)));c.stroke();}c.lineWidth=1.4;c.setLineDash([3,4]);for(const trail of TRAILS){c.beginPath();trail.points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...this.point(...p)));c.stroke();}c.setLineDash([]);
    // Lettering follows each road's middle segment, like an inked survey chart.
    c.font='italic 11px Georgia';c.textAlign='center';c.textBaseline='bottom';
    for(const road of ROADS){
      const i=Math.floor((road.points.length-1)/2),[ax,az]=road.points[i],[bx,bz]=road.points[i+1]||road.points[i];
      const [mx,mz]=[(ax+bx)/2,(az+bz)/2],[px,py]=this.point(mx,mz);let angle=Math.atan2((bz-az)*this.scale,(bx-ax)*this.scale);
      if(angle>Math.PI/2||angle<-Math.PI/2)angle+=Math.PI;
      c.save();c.translate(px,py);c.rotate(angle);
      c.lineWidth=3;c.strokeStyle='rgba(234,219,179,.85)';c.strokeText(road.name,0,-4);
      c.fillStyle='#4a5540';c.fillText(road.name,0,-4);c.restore();
    }
    c.textAlign='start';c.textBaseline='alphabetic';
    c.fillStyle='#6d7d70';for(const b of this.data.buildings){const p=this.point(b.x-b.w/2,b.z-b.d/2);c.fillRect(p[0],p[1],b.w*this.scale,b.d*this.scale);}
    c.strokeStyle='#b2bca6';c.lineWidth=.6;for(let x=0;x<1000;x+=70){c.beginPath();c.moveTo(x,0);c.lineTo(x,700);c.stroke();}for(let y=0;y<700;y+=70){c.beginPath();c.moveTo(0,y);c.lineTo(1000,y);c.stroke();}
    c.save();
    c.fillStyle='#10283cde';c.fillRect(23,638,216,44);
    c.fillStyle='#f0f5f6';c.font='600 15px Bahnschrift, Arial';
    c.fillText('0',38,657);c.fillText('500 m',168,657);
    for(let i=0;i<4;i++){
      c.fillStyle=i%2?'#f0f5f6':'#ff9759';
      c.fillRect(40+i*125*this.scale,665,125*this.scale,5);
    }
    c.restore();
    c.fillStyle='#d9e7ee';c.font='bold 23px Georgia';c.fillText('Blackwater Island',135,550);c.fillText('Saint Orin',690,570);c.font='bold 16px Georgia';c.fillStyle='#d8dfc9';c.fillText('The Orin Strait',398,195);c.font='bold 18px Georgia';c.fillText('N',36,38);c.beginPath();c.moveTo(42,49);c.lineTo(42,85);c.stroke();c.fillText('↑',35,64);
  }
  // Direct bearing only. The dotted link does not imply a walkable path.
  drawBearing(c,player,target){
    const [x,y]=player,[tx,ty]=this.point(target.x,target.z);
    const d=Math.hypot(tx-x,ty-y);
    if(d<38)return;
    c.save();
    c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x));
    c.lineCap='round';c.setLineDash([2,7]);
    c.beginPath();c.moveTo(18,0);c.lineTo(d-14,0);
    c.strokeStyle='#112937bb';c.lineWidth=4;c.stroke();
    c.strokeStyle='#ffab67';c.lineWidth=2;c.stroke();
    c.restore();
  }
  draw(state,pin,target){const {canvas}=this;canvas.width=1000;canvas.height=700;const c=canvas.getContext('2d');c.drawImage(this.base,0,0);
    const p=this.point(state.x,state.z);
    if(target)this.drawBearing(c,p,target);
    c.textAlign='center';
    c.font='700 20px Trebuchet MS, Arial';
    c.lineJoin='round';
    const labels=[[23,638,216,44],[24,14,48,88],[392,175,124,28]];
    const markers=[[...p,19]];
    if(target)markers.push([...this.point(target.x,target.z),13]);
    for(const p of LANDMARKS){
      const [x,y]=this.point(p.x,p.z),relay=p.type==='relay';
      c.fillStyle=state.relays.includes(p.id)?'#f3e2a7':relay?'#b74a1d':'#142c3b';
      c.strokeStyle='#f5ebc7';c.lineWidth=2;
      c.beginPath();c.arc(x,y,relay?7:5,0,Math.PI*2);c.fill();c.stroke();
      if(p.name===target?.name)continue;
      // Keep town names legible when a player or pin sits over the usual caption.
      const w=c.measureText(p.name).width+6;
      const [cx,base]=[[x,y-13],[x,y+30],[x,y-45],[x-w/2-17,y+6],[x+w/2+17,y+6]].find(([cx,base])=>{
        const l=cx-w/2,t=base-21;
        return l>4&&l+w<996&&!markers.some(([mx,my,r])=>mx+r>l&&mx-r<l+w&&my+r>t&&my-r<t+26)
          &&!labels.some(([a,b,width,height])=>l<a+width&&l+w>a&&t<b+height&&t+26>b);
      })??[x,y-13];
      c.lineWidth=5;c.strokeText(p.name,cx,base);
      c.fillStyle='#132b39';c.fillText(p.name,cx,base);
      labels.push([cx-w/2,base-21,w,26]);
    }
    for(const place of PLACES){if(!state.discovered.includes(place.id))continue;const [x,y]=this.point(place.x,place.z);c.fillStyle=state.records.includes(place.id)?'#617047':'#a46540';c.fillRect(x-4,y-4,8,8);c.font='11px Trebuchet MS, Arial';c.textAlign='center';c.fillText(place.name,x,y+17);const w=c.measureText(place.name).width;labels.push([x-w/2-3,y+5,w+6,15]);}
    if(target){
      const [x,y]=this.point(target.x,target.z);
      c.beginPath();c.moveTo(x,y-10);c.lineTo(x+10,y);c.lineTo(x,y+10);c.lineTo(x-10,y);c.closePath();
      c.lineWidth=4;c.strokeStyle='#f9f6e9';c.stroke();
      c.fillStyle=pin?'#803d2a':'#142c3b';c.fill();
      if(!pin){
        c.beginPath();c.moveTo(x,y-4);c.lineTo(x+4,y);c.lineTo(x,y+4);c.lineTo(x-4,y);c.closePath();
        c.fillStyle='#f9f6e9';c.fill();
      }
    }
    c.save();c.translate(...p);c.rotate(state.yaw);
    c.fillStyle='#18344b38';c.beginPath();c.moveTo(0,0);c.arc(0,0,40,-2.16,-.98);c.closePath();c.fill();
    c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.fillStyle='#152c40';c.fill();
    c.lineWidth=2;c.strokeStyle='#f6fcff';c.stroke();c.fillStyle='#fff4ca';c.strokeStyle='#142c3b';c.lineWidth=2;c.beginPath();c.moveTo(0,-13);c.lineTo(-8,9);c.lineTo(0,5);c.lineTo(8,9);c.closePath();c.fill();c.stroke();c.restore();
    if(target)this.drawTargetLabel(c,target,!!pin,[...labels,[p[0]-15,p[1]-15,30,30]]);
  }
  drawTargetLabel(c,target,waypoint,labels){
    const [x,y]=this.point(target.x,target.z);
    c.font='700 26px Trebuchet MS, Arial';
    const textWidth=Math.min(c.measureText(target.name).width,340);
    const w=textWidth+24,h=38,gap=27;
    const candidates=[
      [x+w/2+gap,y-h/2],[x-w/2-gap,y-h/2],
      [x,y-h-gap],[x,y+gap],
      // In a dense group of landmarks, look above and beside the marker.
      [x+w/2,y-h-gap],[x-w/2,y-h-gap],[x,y-h-gap-48],
      [x+w/2,y+gap],[x-w/2,y+gap],[x,y+gap+48],
    ].map(([cx,top])=>[
      Math.max(8,Math.min(this.canvas.width-w-8,cx-w/2)),
      Math.max(8,Math.min(this.canvas.height-h-8,top)),
    ]);
    const [left,top]=candidates.find(([l,t])=>(
      (x<l-12||x>l+w+12||y<t-12||y>t+h+12) &&
      !labels.some(([lx,ly,lw,lh])=>l<lx+lw&&l+w>lx&&t<ly+lh&&t+h>ly)
    ))??candidates[0];
    const endX=Math.max(left,Math.min(left+w,x));
    const endY=Math.max(top,Math.min(top+h,y));
    const distance=Math.hypot(endX-x,endY-y);
    if(distance>10){
      c.beginPath();
      c.moveTo(x+(endX-x)*10/distance,y+(endY-y)*10/distance);
      c.lineTo(endX,endY);
      c.lineWidth=6;c.strokeStyle='#f9f6e9';c.stroke();
      c.lineWidth=2.5;c.strokeStyle='#142c3b';c.stroke();
    }
    c.fillStyle=waypoint?'#783717':'#132c41';
    c.fillRect(left,top,w,h);
    c.lineWidth=2;c.strokeStyle='#f9f6e9';c.strokeRect(left,top,w,h);
    c.fillStyle='#f9f6e9';c.textAlign='center';c.textBaseline='middle';
    c.fillText(target.name,left+w/2,top+h/2,textWidth);
  }
}
