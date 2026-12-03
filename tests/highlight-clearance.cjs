const fs=require('fs'),vm=require('vm'),assert=require('assert');const c=vm.createContext({console,Date,URL,localStorage:{getItem(){return null},setItem(){}},document:{getElementById(){return {textContent:'',classList:{toggle(){}}}}}});c.window=c;vm.runInContext(fs.readFileSync('fallback-auto.js','utf8'),c);vm.runInContext(fs.readFileSync('app.js','utf8').replace(/\tinit\(\);\s*\}\)\(\);\s*$/,'\n})();'),c);
const x=100,y=100,w=260,h=16;
for(const s of c.__rs3qh.highlightShapes(x,y,w,h)){
const r=s.lw/2;
if(s.kind==='rect'){assert(s.x+r<x);assert(s.y+r<y);assert(s.x+s.w-r>x+w);assert(s.y+s.h-r>y+h)}else{assert(Math.max(s.x1,s.x2)+r<x)}
}
console.log('PASS all highlight strokes stay outside the entire button, preserving detection anchors and glyphs');
