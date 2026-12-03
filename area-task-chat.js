/* Local OCR of visible system-chat completion messages. No network player data. */
(function(root){
    'use strict';
    function normalise(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
    function completions(text){
        var names=[],lines=String(text||'').split(/\r?\n/);
        for(var i=0;i<lines.length;i++){
            // Anchor to the system-message beginning, not a player's quoted text.
            if(!/^\s*(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)?Congratulations!\s*You have completed\s*:/i.test(lines[i]))continue;
            var message=lines.slice(i,i+3).join(' '),m=/^\s*(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)?Congratulations!\s*You have completed\s*:\s*['"‘’“”](.+?)['"‘’“”]\s*(?:[-–—]|$)/i.exec(message);
            if(m)names.push(m[1].replace(/\s+/g,' ').trim());
        }
        return names;
    }
    function Reader(){this.worker=null;this.busy=false;this.lastHash=null;this.error=null;this.lastText='';}
    Reader.prototype.getWorker=function(){
        if(!this.worker){var base=location.protocol==='file:'?'https://mcgowanandrew1993.github.io/rs3-quest-helper-assist-fix/':location.href;
            this.worker=Tesseract.createWorker('eng',1,{workerPath:new URL('ocr/worker.min.js',base).href,corePath:new URL('ocr/core/',base).href,langPath:new URL('ocr/lang/',base).href,gzip:false,cacheMethod:'none',workerBlobURL:true}).then(function(w){return w.setParameters({tessedit_pageseg_mode:'6'}).then(function(){return w;});});
        }return this.worker;
    };
    Reader.prototype.scan=function(img,side,callback){
        if(this.busy||!img)return;
        var width=Math.min(img.width,Math.max(350,Math.min(680,Math.round(img.width*.28)))),height=Math.min(img.height,Math.max(180,Math.min(320,Math.round(img.height*.24))));
        var x=side==='right'?img.x+img.width-width:img.x,y=img.y+img.height-height,data=img.toData(x,y,width,height),hash=2166136261;
        for(var i=0;i<data.data.length;i+=4)hash=Math.imul(hash^data.data[i]^data.data[i+1]^data.data[i+2],16777619);
        hash=width+':'+height+':'+(hash>>>0);if(hash===this.lastHash)return;
        var source=document.createElement('canvas');source.width=width;source.height=height;
        // Preserve all text colours (including player names) so a player-chat
        // prefix cannot disappear and masquerade as a system completion.
        for(var j=0;j<data.data.length;j+=4){var v=255-Math.max(data.data[j],data.data[j+1],data.data[j+2]);data.data[j]=data.data[j+1]=data.data[j+2]=v;data.data[j+3]=255;}
        source.getContext('2d').putImageData(data,0,0);
        var canvas=document.createElement('canvas');canvas.width=width*2;canvas.height=height*2;canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
        var self=this;this.busy=true;
        Promise.resolve().then(function(){return self.getWorker();}).then(function(w){return w.recognize(canvas);}).then(function(result){self.lastHash=hash;self.error=null;self.lastText=result.data.text;callback(completions(result.data.text));}).catch(function(error){self.error=error.message||String(error);}).then(function(){self.busy=false;});
    };
    root.AreaTaskChatReader=Reader;Reader.completions=completions;Reader.normalise=normalise;
})(window);
