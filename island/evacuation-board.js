// The posting surface fits in the bay between the two middle windows.
// Paper, pins and the ledge are separate from the single solid backboard.
export function evacuationBoard(k,x,y,z){
 const item=(u,v,t,w,h,d,color,finish=3)=>k.box(x+u,y+v,z+t,w,h,d,color,0,finish);
 const tack=(u,v,t,color)=>k.add('dial',x+u,y+v,z+t,.014,.014,.018,color);
 const oak=0x765037,edge=0x4d3626,green=0x394f47,red=0x963b26;
 item(0,1.632,-.048,2.20,1.568,.096,edge);
 k.lastRole('evacuation-frame');
 item(0,1.49,.009,2.09,1.182,.018,0x8f714e,2.7);
 for(const s of [-1,1]){
  item(s*1.068,1.632,.034,.064,1.568,.068,oak);
  item(0,1.632+s*.752,.034,2.08,.064,.068,oak);
  item(0,1.632+s*.715,.056,2.08,.011,.03,0xa78563);
 }
 item(0,.874,.082,2.24,.042,.17,oak);
 item(0,2.062,.028,2.08,.026,.052,edge);
 k.label({x,y:y+2.204,z:z+.027,w:2.05,h:.256,text:'EVACUATION BOARD',large:true,colour:green});

 // Mount a second print of the keeper's survey.
 const cx=-.286,cy=1.647,w=1.38,h=w/2;
 k.add('wall-chart',x+cx,y+cy,z+.023,w,h,.01,0xffffff);
 for(const u of [-1,1])for(const v of [-1,1])tack(cx+u*(w/2-.023),cy+v*(h/2-.023),.035,0xc79455);
 const notice=(u,v,width,height,paper,accent,rows)=>{
  item(u+.007,v-.009,.022,width,height,.008,0x493928,2.7);
  item(u,v,.027,width,height,.008,paper,2.8);
  const left=u-width*.39,top=v+height*.5;
  item(u,top-.061,.033,width*.77,.024,.004,accent,2.8);
  for(let n=0;n<rows;n++){
   const len=width*(n%3===2?.43:n%2?.62:.74);
   item(left+len/2,top-.106-n*.03,.033,len,.007,.004,0x595348,2.8);
  }
  tack(u,top-.025,.041,accent);
 };
 notice(.71,1.781,.446,.412,0xdccba6,red,8);
 notice(.602,1.394,.265,.282,0xb4c4b7,green,5);
 notice(.886,1.329,.203,.413,0xcfb087,red,7);
 notice(-.783,1.114,.34,.297,0xd6ceb1,green,5);
 notice(-.371,1.094,.352,.25,0xbba47f,red,4);
 notice(.093,1.12,.45,.309,0xdad3b3,green,6);
 notice(.536,1.086,.302,.248,0xbfc7b1,green,4);
}
